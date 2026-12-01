<script setup>
// 관광지 찾기: 지역 선택 보기 → 지역/키워드 조회 결과 → 지도 확대·이동 시 주변 관광지 자동 조회.
// 주소 파라미터: areaCode, contentTypeId, keyword, focus(메인 화면 카드에서 넘어온 장소 id)
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api } from "@/api/client";
import MapSetupCard from "@/components/common/MapSetupCard.vue";
import PlaceCard from "@/components/tour/PlaceCard.vue";
import PlaceDescriptionDialog from "@/components/tour/PlaceDescriptionDialog.vue";
import PlaceDetailPanel from "@/components/tour/PlaceDetailPanel.vue";
import ThemeLegend from "@/components/tour/ThemeLegend.vue";
import { PLACE_TYPES, placeTypeOf } from "@/constants/placeTypes";
import { REGIONS } from "@/constants/regions";
import { h } from "@/utils/dom";
import { loadKakaoMaps } from "@/utils/kakao";

// 지도 확대 수준(Kakao level)이 이 값 이하일 때만 주변 관광지를 불러온다(작을수록 확대). 더 넓게 보면 지역 선택 보기로 돌아간다.
const NEARBY_LEVEL = 10;
const NEARBY_DELAY = 550;
const DEFAULT_EMPTY = { title: "조건에 맞는 여행지가 없어요.", message: "다른 지역이나 테마를 선택해 보세요." };

const route = useRoute();
const router = useRouter();

// 주소가 바뀌면 이 화면을 새로 그리므로(App.vue의 key) 처음 한 번만 읽는다.
const AREA = String(route.query.areaCode || "all");
const TYPE = String(route.query.contentTypeId || "all");
const KEYWORD = String(route.query.keyword || "").trim();
const FOCUS_ID = String(route.query.focus || "");
const SEARCHED = AREA !== "all" || KEYWORD !== "";

const REGION_ITEMS = REGIONS.map((region) => ({
    id: "region-" + region.code, isRegion: true, code: region.code, name: region.name,
    address: region.name + "의 관광지를 확인해 보세요", icon: region.icon, color: region.color,
    lat: region.lat, lng: region.lng
}));

// ---- 검색 조건 ----
const areaCode = ref(REGIONS.some((region) => region.code === AREA) ? AREA : "all");
const contentTypeId = ref(PLACE_TYPES[TYPE] ? TYPE : "all");
const keyword = ref(KEYWORD);
// "all"은 API에 보내지 않는다.
const typeParam = () => (contentTypeId.value === "all" ? undefined : contentTypeId.value);

// ---- 화면 상태 ----
const mode = ref(SEARCHED ? "places" : "regions"); // regions: 지역 선택 보기, places: 조회 결과, nearby: 지도 주변 조회 결과
const places = ref([]);
const selectedId = ref(null);
const selectedPlace = ref(null);
const detail = ref(null); // 상세 패널·설명 모달에 표시 중인 정보
const status = ref({ text: "지역을 선택하거나, 지도를 확대하면 현재 위치 주변 여행지를 불러옵니다.", state: null });
const empty = ref(DEFAULT_EMPTY);
const listReady = ref(!SEARCHED); // 첫 조회가 끝나기 전에는 개수·빈 목록 안내를 숨긴다.
const mapError = ref("");
const mapEl = ref(null);
const descriptionDialog = ref(null);

// 지도 관련 값은 Vue 반응형으로 감싸지 않는다.
const mapState = {
    markers: [], // 지도에 표시 중인 오버레이(마커, 이름 말풍선)
    markerById: new Map(), // 장소 id -> { overlay, content }
    nearbySeq: 0,
    lastNearbyQuery: "",
    idleTimer: null,
    ignoreIdleUntil: 0,
    map: null,
    kakao: null,
    idleListener: null
};

const setStatus = (text, state) => { status.value = { text, state: state || null }; };

// 지역 선택 보기에서는 선택한 관광지를 목록 맨 위에 함께 보여준다.
const listItems = computed(() => (mode.value === "regions"
    ? [...(selectedPlace.value ? [selectedPlace.value] : []), ...REGION_ITEMS]
    : places.value));
const countText = computed(() => (mode.value === "regions" ? REGIONS.length + "개 지역" : listItems.value.length + "곳"));
// 전국 지역 선택 화면으로 돌아갈 때는 지금 고른 테마를 유지한다.
const overviewTo = computed(() => ({ path: "/tour", query: { contentTypeId: contentTypeId.value } }));

// 지역을 고르면 해당 지역의 관광지를 조회한다. 테마 선택은 유지하고 검색어는 비운다.
const selectRegion = (code) => router.push({ path: "/tour", query: { areaCode: code, contentTypeId: contentTypeId.value } });

function search() {
    router.push({ path: "/tour", query: { areaCode: areaCode.value, contentTypeId: contentTypeId.value, keyword: keyword.value } });
}

function onCardSelect(place) {
    if (place.isRegion) selectRegion(place.code);
    else selectPlace(place.id);
}

// ---- 지도 마커 ----
// 테마(관광지, 문화시설, 음식점 등)마다 다른 색과 아이콘의 마커
const makeThemeMarker = (place) => {
    const [typeName, typeIcon, typeColor] = placeTypeOf(place.contentTypeId);
    return h("button", {
        type: "button", class: "theme-marker", title: place.name + " · " + typeName,
        "aria-label": place.name + ", " + typeName,
        style: { background: typeColor, borderColor: "#fff" },
        onclick: () => selectPlace(place.id)
    }, h("span", { text: typeIcon }));
};

// 지역 선택 보기의 지역 마커 (아이콘 + 지역 이름)
const makeRegionMarker = (region) => h("button", {
    type: "button", class: "region-marker", style: { background: region.color },
    "aria-label": region.name + " 지역 여행지 보기",
    onclick: () => selectRegion(region.code)
}, h("span", { text: region.icon }), region.name);

// 선택한 장소의 마커를 강조하고 다른 마커 위로 올린다.
function updateSelectedMarker() {
    mapState.markerById.forEach(({ overlay, content }, id) => {
        const selected = id === selectedId.value;
        content.classList.toggle("selected", selected);
        overlay.setZIndex(selected ? 5 : 2);
    });
}

function addPlaceMarker(place) {
    const maps = mapState.kakao;
    const map = mapState.map;
    const position = new maps.LatLng(place.lat, place.lng);
    const content = makeThemeMarker(place);
    const overlay = new maps.CustomOverlay({ map, position, content, yAnchor: 1.15, zIndex: 2 });

    // 마커에 마우스를 올리면 이름과 테마를 말풍선으로 보여준다.
    const [typeName, typeIcon] = placeTypeOf(place.contentTypeId);
    const info = h("div", { class: "custom-overlay" },
        h("strong", { text: place.name }), h("span", { text: typeIcon + " " + typeName }));
    const infoOverlay = new maps.CustomOverlay({ position, content: info, yAnchor: 2.25, zIndex: 6 });
    content.addEventListener("mouseenter", () => infoOverlay.setMap(map));
    content.addEventListener("mouseleave", () => infoOverlay.setMap(null));

    mapState.markers.push(overlay, infoOverlay);
    mapState.markerById.set(place.id, { overlay, content });
}

function renderMarkers({ fitBounds }) {
    const maps = mapState.kakao;
    const map = mapState.map;
    if (!map) return;
    mapState.markers.forEach((overlay) => overlay.setMap(null));
    mapState.markers = [];
    mapState.markerById.clear();

    const targets = [];
    if (mode.value === "regions") {
        REGIONS.forEach((region) => {
            const position = new maps.LatLng(region.lat, region.lng);
            mapState.markers.push(new maps.CustomOverlay({ map, position, content: makeRegionMarker(region), yAnchor: 0.5 }));
            targets.push(position);
        });
        if (selectedPlace.value) addPlaceMarker(selectedPlace.value);
    } else {
        places.value.forEach((place) => {
            addPlaceMarker(place);
            targets.push(new maps.LatLng(place.lat, place.lng));
        });
    }
    updateSelectedMarker();

    if (fitBounds && targets.length) {
        const bounds = new maps.LatLngBounds();
        targets.forEach((position) => bounds.extend(position));
        // 지도 범위 조정으로 생기는 idle 이벤트가 주변 조회로 이어지지 않도록 잠시 무시한다.
        mapState.ignoreIdleUntil = Date.now() + 1200;
        map.setBounds(bounds);
    }
}

// ---- 상세 ----
function showDetail(place, overview) {
    const [name, icon] = placeTypeOf(place.contentTypeId);
    detail.value = {
        placeId: place.id, title: place.name, category: icon + " " + name, address: place.address,
        tel: place.tel || "", overview, image: place.image || ""
    };
}

function openDescription() {
    if (detail.value) descriptionDialog.value.open();
}

const findPlace = (id) => places.value.find((place) => place.id === id)
    || (selectedPlace.value && selectedPlace.value.id === id ? selectedPlace.value : null);

async function selectPlace(id) {
    const place = findPlace(id);
    if (!place) return;
    selectedId.value = id;
    selectedPlace.value = place;
    updateSelectedMarker();
    if (mapState.map) {
        mapState.ignoreIdleUntil = Date.now() + 700; // 이동 애니메이션 중 생기는 idle은 무시
        mapState.map.panTo(new mapState.kakao.LatLng(place.lat, place.lng));
    }

    showDetail(place, "상세 정보를 불러오는 중입니다.");
    try {
        const found = await api("/api/v1/tours/places/" + encodeURIComponent(id));
        if (selectedId.value !== id) return; // 그 사이 다른 장소를 선택한 경우
        place.image = found.image || place.image;
        place.tel = found.tel || place.tel;
        showDetail(place, found.overview || "상세 소개가 등록되지 않았습니다.");
    } catch (error) {
        if (selectedId.value === id) showDetail(place, error.message || "상세 정보를 불러오지 못했습니다.");
    }
}

function closeDetail() {
    selectedId.value = null;
    selectedPlace.value = null;
    detail.value = null;
    descriptionDialog.value.close();
    if (mode.value === "regions") { // 지역 보기에서는 선택한 장소를 목록/지도에서도 치운다.
        empty.value = DEFAULT_EMPTY;
        renderMarkers({ fitBounds: false });
    } else {
        updateSelectedMarker();
    }
}

// ---- 지도 이동/확대에 따른 주변 관광지, 축소 시 지역 선택 보기 ----
const radiusForLevel = (level) => (level <= 4 ? 3000 : level <= 6 ? 10000 : 20000);

function showRegionOverview() {
    mode.value = "regions";
    mapState.nearbySeq++; // 진행 중인 주변 조회 응답은 버린다.
    mapState.lastNearbyQuery = "";
    empty.value = DEFAULT_EMPTY;
    renderMarkers({ fitBounds: false });
    setStatus("전국 지역 선택 보기로 전환했습니다. 지역을 선택하거나 다시 확대해 보세요.", "success");
}

async function loadNearby() {
    const map = mapState.map;
    const level = map.getLevel();
    const center = map.getCenter();
    const radius = radiusForLevel(level);
    const type = typeParam();
    const key = center.getLat().toFixed(3) + ":" + center.getLng().toFixed(3) + ":" + level + ":" + type;
    if (key === mapState.lastNearbyQuery && mode.value === "nearby") return;
    mapState.lastNearbyQuery = key;

    const seq = ++mapState.nearbySeq;
    setStatus("현재 지도 주변의 여행지를 찾는 중입니다.");
    try {
        const data = await api("/api/v1/tours/places/nearby", {
            query: { lat: center.getLat(), lng: center.getLng(), radius, contentTypeId: type }
        });
        if (seq !== mapState.nearbySeq) return; // 더 최근 요청이 있으면 이전 응답은 버린다.
        // 선택한 장소는 지도를 움직여도 목록에 유지한다.
        const selected = selectedPlace.value;
        mode.value = "nearby";
        places.value = selected && !data.some((place) => place.id === selected.id) ? [selected, ...data] : data;
        empty.value = { title: "주변에 여행지가 없어요.", message: "지도를 이동하거나 다른 테마를 선택해 보세요." };
        renderMarkers({ fitBounds: false });
        setStatus("지도 중심 반경 " + (radius / 1000) + "km의 여행지를 불러왔습니다.", "success");
    } catch (error) {
        if (seq !== mapState.nearbySeq) return;
        mapState.lastNearbyQuery = ""; // 실패한 위치는 다시 시도할 수 있게 한다.
        setStatus("지도 주변 데이터를 불러오지 못했습니다 (" + error.message + ").", "error");
    }
}

function onMapIdle() {
    window.clearTimeout(mapState.idleTimer);
    if (keyword.value.trim()) return; // 검색어로 찾은 결과는 지도 이동으로 바꾸지 않는다.
    if (Date.now() < mapState.ignoreIdleUntil) return;
    if (mapState.map.getLevel() > NEARBY_LEVEL) { // 너무 넓게 보고 있으면 지역 선택 보기로 돌아간다.
        if (mode.value !== "regions") showRegionOverview();
        return;
    }
    mapState.idleTimer = window.setTimeout(loadNearby, NEARBY_DELAY);
}

function focusInitialPlace() {
    if (!FOCUS_ID || !findPlace(FOCUS_ID)) return;
    if (mapState.map) {
        mapState.ignoreIdleUntil = Date.now() + 1200;
        mapState.map.setLevel(7);
    }
    selectPlace(FOCUS_ID);
}

// ---- 초기화 ----
onMounted(async () => {
    if (SEARCHED) {
        setStatus("한국관광공사 데이터를 불러오는 중입니다.");
        try {
            places.value = await api("/api/v1/tours/places", {
                query: { areaCode: AREA, contentTypeId: typeParam(), keyword: KEYWORD || undefined }
            });
            setStatus("한국관광공사 데이터를 불러왔습니다. 지도를 확대하거나 이동하면 주변 여행지가 갱신됩니다.", "success");
        } catch (error) {
            setStatus(error.firstMessage || error.message, "error");
        }
        listReady.value = true;
    }

    try {
        const maps = await loadKakaoMaps();
        if (!mapEl.value) return; // 그 사이 다른 화면으로 이동한 경우
        mapState.kakao = maps;
        mapState.ignoreIdleUntil = Date.now() + 1500; // 최초 지도 생성·범위 조정으로 인한 idle 무시
        mapState.map = new maps.Map(mapEl.value, { center: new maps.LatLng(36.5, 127.8), level: 13 });
        mapState.idleListener = onMapIdle;
        maps.event.addListener(mapState.map, "idle", onMapIdle);
        renderMarkers({ fitBounds: true });
    } catch (error) {
        mapError.value = error.message;
    }
    focusInitialPlace();
});

onBeforeUnmount(() => {
    window.clearTimeout(mapState.idleTimer);
    mapState.nearbySeq++; // 화면을 떠난 뒤 도착하는 응답은 버린다.
    if (mapState.map && mapState.idleListener) {
        mapState.kakao.event.removeListener(mapState.map, "idle", mapState.idleListener);
    }
});
</script>

<template>
    <div class="page-head">
        <p class="eyebrow">EXPLORE KOREA</p>
        <h1>관광지 찾기</h1>
        <p>지역과 테마를 골라 국내 관광지를 지도에서 살펴보세요. 지도를 확대하거나 이동하면 주변 관광지를 다시 불러옵니다.</p>
    </div>

    <form class="search-panel tour-search" aria-label="관광지 검색 조건" @submit.prevent="search">
        <div class="field-group">
            <label for="areaCode">지역</label>
            <select id="areaCode" v-model="areaCode" name="areaCode">
                <option value="all">전국</option>
                <option v-for="region in REGIONS" :key="region.code" :value="region.code">{{ region.name }}</option>
            </select>
        </div>
        <div class="field-group">
            <label for="contentTypeId">테마</label>
            <select id="contentTypeId" v-model="contentTypeId" name="contentTypeId">
                <option value="all">전체 테마</option>
                <option v-for="(type, code) in PLACE_TYPES" :key="code" :value="code">{{ type[0] }}</option>
            </select>
        </div>
        <div class="field-group search-field">
            <label for="keyword">여행지 검색</label>
            <input id="keyword" v-model="keyword" name="keyword" type="search" maxlength="30" placeholder="여행지명을 입력하세요" autocomplete="off" />
        </div>
        <button type="submit" class="search-button"><span aria-hidden="true">⌕</span>찾기</button>
    </form>

    <section class="explorer" aria-label="관광지 지도와 목록">
        <aside class="place-panel" aria-labelledby="place-list-title">
            <div class="panel-heading">
                <div>
                    <p class="eyebrow">PLACES</p>
                    <h2 id="place-list-title">추천 여행지</h2>
                </div>
                <span class="filter-chip" :hidden="!listReady || listItems.length === 0">{{ countText }}</span>
            </div>
            <RouterLink class="region-overview-button" :to="overviewTo" :hidden="mode === 'regions'">
                <span aria-hidden="true">←</span> 전국 지역 선택으로 돌아가기
            </RouterLink>
            <p class="data-status" :data-state="status.state || undefined">{{ status.text }}</p>
            <div class="place-list">
                <PlaceCard
                    v-for="place in listItems"
                    :key="place.id"
                    :place="place"
                    :active="place.id === selectedId"
                    @select="onCardSelect"
                />
            </div>
            <div class="empty-state" :hidden="!listReady || listItems.length > 0">
                <span aria-hidden="true">⌖</span>
                <strong>{{ empty.title }}</strong>
                <p>{{ empty.message }}</p>
            </div>
        </aside>

        <div class="map-wrap">
            <div id="map" ref="mapEl" :class="{ 'map-setup': mapError }" aria-label="관광지 위치 지도">
                <MapSetupCard v-if="mapError" :message="mapError" />
            </div>
            <ThemeLegend v-if="!mapError" />
            <PlaceDetailPanel :detail="detail" @close="closeDetail" @open-description="openDescription" />
        </div>
    </section>

    <PlaceDescriptionDialog ref="descriptionDialog" :detail="detail" />
</template>
