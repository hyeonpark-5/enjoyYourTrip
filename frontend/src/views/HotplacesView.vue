<script setup>
// 나만의 핫플레이스: 지도 마커와 가로 카드 목록이 서로 연동된다.
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { api } from "@/api/client";
import MapSetupCard from "@/components/common/MapSetupCard.vue";
import HotplaceCard from "@/components/hotplace/HotplaceCard.vue";
import { useNoticeStore } from "@/stores/notice";
import { h } from "@/utils/dom";
import { loadKakaoMaps } from "@/utils/kakao";

const notice = useNoticeStore();

const hotplaces = ref([]);
const loaded = ref(false);
const selectedId = ref(null);
const mapError = ref("");
const mapWrapEl = ref(null);
const mapEl = ref(null);
const listEl = ref(null);
const prevHidden = ref(true);
const nextHidden = ref(true);

// Kakao 지도 객체는 Vue 반응형으로 감싸지 않는다.
const mapState = { map: null, maps: null, markers: new Map() };

async function load() {
    try {
        hotplaces.value = await api("/api/v1/hotplaces");
    } catch (error) {
        notice.show(error.message, "error");
    }
    loaded.value = true;
    if (!hotplaces.value.length) return;
    await nextTick(); // 지도 영역이 보이게 된 뒤에 지도를 만든다(숨은 영역에서는 크기가 0).
    updateCarousel();
    await renderMap();
}

async function deleteHotplace(spot) {
    if (!confirm(spot.placeName + " 핫플레이스 기록을 삭제할까요?")) return;
    try {
        await api("/api/v1/hotplaces/" + spot.id, { method: "DELETE" });
        if (selectedId.value === spot.id) selectedId.value = null;
        await load();
        notice.show(spot.placeName + " 기록을 삭제했습니다.");
    } catch (error) {
        notice.show(error.message, "error");
    }
}

// ---- 카드 목록 가로 스크롤 버튼 ----
function updateCarousel() {
    const list = listEl.value;
    if (!list) return;
    const hasOverflow = list.scrollWidth > list.clientWidth + 2;
    prevHidden.value = !hasOverflow || list.scrollLeft <= 2;
    nextHidden.value = !hasOverflow || list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
}
const scrollList = (direction) => listEl.value.scrollBy({
    left: direction * Math.max(260, listEl.value.clientWidth * 0.72), behavior: "smooth"
});

// ---- 카드와 지도 연동 ----
function selectHotplace(id, { fromMarker }) {
    selectedId.value = id;
    mapState.markers.forEach(({ overlay, content }, key) => {
        content.classList.toggle("selected", key === id);
        overlay.setZIndex(key === id ? 5 : 2);
    });
    const spot = hotplaces.value.find((item) => item.id === id);
    const { map, maps } = mapState;
    if (map && spot) {
        if (!fromMarker && map.getLevel() > 6) map.setLevel(6, { animate: false });
        map.setCenter(new maps.LatLng(spot.lat, spot.lng));
    }
    const card = listEl.value && listEl.value.querySelector('.hotplace-card[data-id="' + id + '"]');
    if (fromMarker && card) card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    if (!fromMarker && mapWrapEl.value) mapWrapEl.value.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function makeMarker(spot) {
    const { maps, map } = mapState;
    const content = h("button", {
        type: "button", class: "hotplace-marker" + (spot.id === selectedId.value ? " selected" : ""),
        "aria-label": spot.placeName + " 핫플레이스 기록 보기",
        onclick: () => selectHotplace(spot.id, { fromMarker: true })
    }, h("span", { text: "📸" }));
    const position = new maps.LatLng(spot.lat, spot.lng);
    const overlay = new maps.CustomOverlay({ map, position, content, yAnchor: 1.15, zIndex: spot.id === selectedId.value ? 5 : 2 });

    // 마커에 마우스를 올리면 장소 이름과 주소를 말풍선으로 보여준다.
    const info = h("div", { class: "custom-overlay" }, h("strong", { text: spot.placeName }), h("span", { text: spot.address }));
    const infoOverlay = new maps.CustomOverlay({ position, content: info, yAnchor: 2.4, zIndex: 6 });
    content.addEventListener("mouseenter", () => infoOverlay.setMap(map));
    content.addEventListener("mouseleave", () => infoOverlay.setMap(null));
    mapState.markers.set(spot.id, { overlay, content, infoOverlay });
}

async function renderMap() {
    try {
        if (!mapState.map) {
            const maps = await loadKakaoMaps();
            mapState.maps = maps;
            mapState.map = new maps.Map(mapEl.value, { center: new maps.LatLng(36.5, 127.8), level: 13 });
        } else {
            mapState.map.relayout();
        }
        const { map, maps } = mapState;
        mapState.markers.forEach(({ overlay, infoOverlay }) => {
            overlay.setMap(null);
            infoOverlay.setMap(null);
        });
        mapState.markers.clear();
        const spots = hotplaces.value;
        spots.forEach(makeMarker);
        if (spots.length === 1) {
            map.setCenter(new maps.LatLng(spots[0].lat, spots[0].lng));
            map.setLevel(5);
        } else {
            const bounds = new maps.LatLngBounds();
            spots.forEach((spot) => bounds.extend(new maps.LatLng(spot.lat, spot.lng)));
            map.setBounds(bounds, 56, 56, 56, 56);
        }
    } catch (error) {
        mapError.value = error.message;
    }
}

onMounted(() => {
    window.addEventListener("resize", updateCarousel);
    load();
});
onBeforeUnmount(() => window.removeEventListener("resize", updateCarousel));
</script>

<template>
    <div class="page-head">
        <p class="eyebrow">MY HOT PLACES</p>
        <h1>나만의 핫플레이스</h1>
        <p>다녀온 여행지의 사진과 추억을 기록하고 지도에서 다시 확인해 보세요. 관광지 찾기에서 관광지를 고른 뒤 "핫플레이스로 등록"을 눌러 기록을 남길 수 있어요.</p>
    </div>

    <div ref="mapWrapEl" class="hotplace-map-wrap" :hidden="hotplaces.length === 0">
        <div id="map" ref="mapEl" :class="{ 'map-setup': mapError }" aria-label="내 핫플레이스 위치 지도">
            <MapSetupCard v-if="mapError" :message="mapError" />
        </div>
    </div>

    <section class="hotplace-section" aria-labelledby="hotplace-title">
        <header class="hotplace-heading">
            <div>
                <p class="eyebrow">MY HOT PLACES</p>
                <h2 id="hotplace-title">내가 남긴 기록</h2>
            </div>
            <div class="hotplace-heading-actions">
                <span><strong>{{ hotplaces.length }}</strong>개의 기록</span>
                <RouterLink class="hotplace-add-button" to="/tour">+ 관광지에서 등록하기</RouterLink>
            </div>
        </header>

        <div class="hotplace-carousel" :hidden="hotplaces.length === 0">
            <button class="hotplace-scroll-button hotplace-scroll-prev" type="button" aria-label="이전 핫플레이스 보기"
                :hidden="prevHidden" @click="scrollList(-1)"></button>
            <div ref="listEl" class="hotplace-list" @scroll.passive="updateCarousel">
                <HotplaceCard
                    v-for="spot in hotplaces"
                    :key="spot.id"
                    :spot="spot"
                    :active="spot.id === selectedId"
                    @select="selectHotplace($event, { fromMarker: false })"
                    @delete="deleteHotplace"
                />
            </div>
            <button class="hotplace-scroll-button hotplace-scroll-next" type="button" aria-label="다음 핫플레이스 보기"
                :hidden="nextHidden" @click="scrollList(1)"></button>
        </div>

        <div class="hotplace-empty" :hidden="!loaded || hotplaces.length > 0">
            <span aria-hidden="true">📷</span>
            <strong>아직 등록한 핫플레이스가 없어요.</strong>
            <p>관광지를 선택하고 사진과 여행 기록을 남겨보세요.</p>
            <RouterLink class="btn-link member-primary" to="/tour">관광지 찾으러 가기</RouterLink>
        </div>
    </section>
</template>
