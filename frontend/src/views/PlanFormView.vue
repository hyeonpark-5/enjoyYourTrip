<script setup>
// 여행 계획 만들기(/plans/new) / 수정(/plans/3/edit)
// 관광지를 검색해 동선에 담고, 순서를 바꾸고, 지도에 경로와 총 직선거리를 표시한다. 저장 시 서버가 다시 검증한다.
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api, errorText } from "@/api/client";
import { useNoticeStore } from "@/stores/notice";
import { h } from "@/utils/dom";
import { formatDistance } from "@/utils/format";
import { loadKakaoMaps } from "@/utils/kakao";

const EARTH_RADIUS_KM = 6371;
const DEFAULT_CENTER = { lat: 36.35, lng: 127.75 };
const SEARCH_LIMIT = 12;

const route = useRoute();
const router = useRouter();
const notice = useNoticeStore();
const editId = route.params.id;

// stops: 방문 순서대로 나열한 장소 [{ placeId, name, address, lat, lng, contentTypeId }]
const stops = ref([]);
const searchKeyword = ref("");
const searchResults = ref([]);
const searchStatus = ref("관광지를 검색해 일정에 추가하세요.");
const searching = ref(false);
const draggingIndex = ref(null);

const form = ref({ name: "", budget: "", startDate: "", endDate: "", notes: "" });
const formMessage = ref("");
const saving = ref(false);
const pageTitle = ref("나만의 여행 계획");

const mapEl = ref(null);
const mapReady = ref(false);
const mapMessage = ref("여행지를 추가하면 지도에 경로가 표시됩니다.");

// Kakao 지도 객체는 Vue 반응형으로 감싸지 않는다.
let map = null;
let maps = null;
let mapObjects = []; // 지도의 번호 마커와 경로선
let draggedIndex = null;
let searchSeq = 0;

function toStop(source) {
    return {
        placeId: String(source.placeId),
        name: String(source.name),
        address: String(source.address || ""),
        lat: Number(source.lat),
        lng: Number(source.lng),
        contentTypeId: String(source.contentTypeId || "")
    };
}

// ---- 거리 (하버사인 공식, 서버의 TripPlan.distanceKm과 같은 방식) ----
function distanceKm(list) {
    const rad = (degrees) => degrees * Math.PI / 180;
    let total = 0;
    for (let i = 1; i < list.length; i++) {
        const lat1 = rad(list[i - 1].lat);
        const lat2 = rad(list[i].lat);
        const deltaLat = lat2 - lat1;
        const deltaLng = rad(list[i].lng - list[i - 1].lng);
        const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2;
        total += EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
    return total;
}
const distanceText = computed(() => "총 직선거리 " + formatDistance(distanceKm(stops.value)));

// ---- 동선 편집 ----
const hasStop = (placeId) => stops.value.some((stop) => stop.placeId === String(placeId));

function addStop(place) {
    if (hasStop(place.id)) {
        searchStatus.value = place.name + "은(는) 이미 여행 동선에 추가되어 있습니다.";
        return;
    }
    stops.value.push(toStop({ ...place, placeId: place.id }));
    searchStatus.value = place.name + "을(를) 여행 동선에 추가했습니다.";
}

function removeStop(index) {
    stops.value.splice(index, 1);
}

function moveStop(from, to) {
    const list = stops.value;
    if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
}

// 드래그가 어려운 화면(터치 등)을 위해 위/아래 버튼으로도 순서를 바꿀 수 있다.
function onDragStart(index) {
    draggedIndex = index;
    draggingIndex.value = index;
}
function onDrop(index) {
    const from = draggedIndex;
    draggedIndex = null;
    if (from !== null) moveStop(from, index);
}

// ---- 관광지 검색 ----
async function searchPlaces() {
    const keyword = searchKeyword.value.trim();
    if (!keyword) {
        searchStatus.value = "검색할 관광지명을 입력해 주세요.";
        return;
    }
    const seq = ++searchSeq;
    searching.value = true;
    searchStatus.value = "“" + keyword + "” 검색 중입니다.";
    try {
        const data = await api("/api/v1/tours/places", { query: { keyword } });
        if (seq !== searchSeq) return; // 더 최근 검색이 있으면 이전 응답은 버린다.
        searchResults.value = data.slice(0, SEARCH_LIMIT);
        searchStatus.value = searchResults.value.length
            ? searchResults.value.length + "곳을 찾았습니다. 원하는 장소를 추가하세요."
            : "검색 결과가 없습니다.";
    } catch (error) {
        if (seq !== searchSeq) return;
        searchStatus.value = "여행지를 검색하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    } finally {
        if (seq === searchSeq) searching.value = false;
    }
}

// ---- 지도 ----
function renderMap() {
    if (!map) return;
    mapObjects.forEach((object) => object.setMap(null));
    mapObjects = [];
    const list = stops.value;
    if (!list.length) {
        map.setCenter(new maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng));
        map.setLevel(13);
        return;
    }
    const bounds = new maps.LatLngBounds();
    const path = list.map((stop, index) => {
        const position = new maps.LatLng(stop.lat, stop.lng);
        bounds.extend(position);
        const marker = h("span", {
            class: "route-map-marker", title: stop.name, text: index + 1,
            "aria-label": (index + 1) + "번째 장소: " + stop.name
        });
        mapObjects.push(new maps.CustomOverlay({ map, position, content: marker, yAnchor: 1.1 }));
        return position;
    });
    if (path.length > 1) {
        mapObjects.push(new maps.Polyline({
            map, path, strokeWeight: 4, strokeColor: "#0a6fb5", strokeOpacity: 0.85, strokeStyle: "solid"
        }));
        map.setBounds(bounds, 48, 48, 48, 48);
    } else {
        map.setCenter(path[0]);
        map.setLevel(6);
    }
}

async function initMap() {
    try {
        maps = await loadKakaoMaps();
        mapReady.value = true; // 안내 문구를 치운 뒤 지도를 만든다.
        await nextTick();
        map = new maps.Map(mapEl.value, { center: new maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng), level: 13 });
        map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT);
        renderMap();
    } catch (error) {
        mapMessage.value = error.message + " (동선 편집과 저장은 지도 없이도 가능합니다.)";
    }
}

watch(stops, renderMap, { deep: true });

// ---- 일정 ----
// 도착일은 출발일보다 빠를 수 없으므로, 출발일이 바뀌면 최소값을 맞추고 필요하면 도착일을 보정한다.
const endMin = computed(() => form.value.startDate || undefined);
function syncDateRange() {
    const { startDate, endDate } = form.value;
    if (!startDate || !endDate || endDate >= startDate) return;
    form.value.endDate = startDate;
    formMessage.value = "도착일을 출발일과 같은 날짜로 조정했습니다.";
}

async function loadPlan() {
    try {
        const plan = await api("/api/v1/plans/" + encodeURIComponent(editId));
        document.title = "여행 계획 수정 | EnjoyTrip";
        pageTitle.value = "여행 계획 수정";
        form.value = {
            name: plan.name,
            budget: plan.budget > 0 ? plan.budget : "",
            startDate: plan.startDate,
            endDate: plan.endDate,
            notes: plan.notes
        };
        stops.value = plan.stops.map(toStop);
    } catch (error) {
        formMessage.value = errorText(error);
    }
}

async function submit() {
    if (!stops.value.length) {
        formMessage.value = "여행 동선에 관광지를 한 곳 이상 추가해 주세요.";
        return;
    }
    saving.value = true; // 같은 요청이 두 번 전송되지 않게 한다.
    const { budget } = form.value;
    const body = {
        name: form.value.name.trim(),
        budget: budget === "" || budget === null ? null : Number(budget),
        startDate: form.value.startDate,
        endDate: form.value.endDate,
        notes: (form.value.notes || "").trim(),
        stops: stops.value
    };
    try {
        if (editId) {
            await api("/api/v1/plans/" + encodeURIComponent(editId), { method: "PUT", json: body });
            notice.show("여행 계획을 수정했습니다.");
        } else {
            await api("/api/v1/plans", { method: "POST", json: body });
            notice.show("여행 계획을 저장했습니다.");
        }
        router.push("/plans");
    } catch (error) {
        formMessage.value = errorText(error);
        saving.value = false;
    }
}

onMounted(async () => {
    if (editId) await loadPlan();
    initMap();
});
</script>

<template>
    <div class="page-head">
        <p class="eyebrow">TRIP PLANNER</p>
        <h1>{{ pageTitle }}</h1>
        <p>관광지를 찾아 경로에 담고, 일정과 예상 경비를 한 번에 정리해 보세요.</p>
    </div>

    <div class="plan-layout plan-edit">
        <section class="feature-card plan-route-card" aria-labelledby="plan-route-title">
            <div class="feature-card-heading">
                <div><span>STEP 1</span><h2 id="plan-route-title">여행 동선</h2></div>
                <span class="filter-chip">{{ stops.length }}곳</span>
            </div>
            <div class="plan-search-row">
                <input
                    v-model="searchKeyword"
                    type="search"
                    placeholder="관광지명 검색"
                    autocomplete="off"
                    maxlength="30"
                    @keydown.enter.prevent="searchPlaces"
                />
                <button class="search-button" type="button" :disabled="searching" @click="searchPlaces">찾기</button>
            </div>
            <p class="data-status" aria-live="polite">{{ searchStatus }}</p>
            <div class="plan-search-results">
                <div
                    v-for="place in searchResults"
                    :key="place.id"
                    class="plan-search-item"
                    :class="{ selected: hasStop(place.id) }"
                >
                    <div><strong>{{ place.name }}</strong><span>{{ place.address }}</span></div>
                    <button
                        type="button"
                        :aria-label="place.name + ' 동선에 추가'"
                        :disabled="hasStop(place.id)"
                        @click="addStop(place)"
                    >{{ hasStop(place.id) ? "✓ 추가됨" : "+ 추가" }}</button>
                </div>
            </div>
            <p class="drag-help">아래 장소를 드래그하거나 ↑↓ 버튼으로 방문 순서를 바꿀 수 있어요.</p>
            <ol class="plan-route-list">
                <li
                    v-for="(stop, index) in stops"
                    :key="stop.placeId"
                    class="plan-route-item"
                    :class="{ dragging: draggingIndex === index }"
                    draggable="true"
                    :data-index="index"
                    @dragstart="onDragStart(index)"
                    @dragend="draggingIndex = null"
                    @dragover.prevent
                    @drop.prevent="onDrop(index)"
                >
                    <span class="route-order">{{ index + 1 }}</span>
                    <div class="route-copy"><strong>{{ stop.name }}</strong><span>{{ stop.address }}</span></div>
                    <div class="route-actions">
                        <button type="button" class="route-move" :aria-label="stop.name + ' 위로 이동'"
                            :disabled="index === 0" @click="moveStop(index, index - 1)">↑</button>
                        <button type="button" class="route-move" :aria-label="stop.name + ' 아래로 이동'"
                            :disabled="index === stops.length - 1" @click="moveStop(index, index + 1)">↓</button>
                        <button type="button" class="route-remove" :aria-label="stop.name + ' 삭제'"
                            @click="removeStop(index)">삭제</button>
                    </div>
                </li>
            </ol>
        </section>

        <section class="feature-card plan-map-card" aria-labelledby="plan-map-title">
            <div class="feature-card-heading">
                <div><span>ROUTE MAP</span><h2 id="plan-map-title">경로 미리보기</h2></div>
                <span class="filter-chip">{{ distanceText }}</span>
            </div>
            <div ref="mapEl" class="plan-map" aria-label="여행 계획 경로 지도">
                <div v-if="!mapReady" class="plan-map-placeholder"><p>{{ mapMessage }}</p></div>
            </div>
        </section>

        <section class="feature-card plan-editor" aria-labelledby="plan-editor-title">
            <div class="feature-card-heading">
                <div><span>STEP 2</span><h2 id="plan-editor-title">계획 정보</h2></div>
            </div>
            <form class="feature-form" @submit.prevent="submit">
                <div class="plan-field-row">
                    <label>계획 이름<input v-model="form.name" maxlength="40" required placeholder="예: 가을 서울 1박 2일" /></label>
                    <label>예상 경비<input v-model="form.budget" type="number" min="0" max="10000000000" step="1000" placeholder="원 단위" /></label>
                </div>
                <div class="plan-field-row">
                    <label>출발일<input v-model="form.startDate" type="date" required @change="syncDateRange" /></label>
                    <label>도착일<input v-model="form.endDate" type="date" required :min="endMin" @change="syncDateRange" /></label>
                </div>
                <label>상세 계획<textarea v-model="form.notes" rows="4" maxlength="800"
                    placeholder="준비물, 이동 방법, 예약 정보 등을 적어주세요."></textarea></label>

                <p class="member-form-message" role="alert">{{ formMessage }}</p>
                <div class="feature-actions">
                    <RouterLink class="btn-link member-secondary" to="/plans">취소</RouterLink>
                    <button class="member-primary" type="submit" :disabled="saving">{{ editId ? "수정사항 저장" : "계획 저장" }}</button>
                </div>
            </form>
        </section>
    </div>
</template>
