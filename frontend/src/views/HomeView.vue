<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { api } from "@/api/client";
import { placeTypeOf } from "@/constants/placeTypes";
import { useAuthStore } from "@/stores/auth";

const auth = useAuthStore();

// 테마 바로가기 타일 (아이콘은 고정 SVG 경로)
const TILES = [
    ["12", "관광지", "#178f70", '<path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" />'],
    ["32", "숙박", "#435f91", '<path d="M4 11l8-7 8 7v9H4Z" /><path d="M10 20v-5h4v5" />'],
    ["39", "음식점", "#d9574f", '<path d="M4 11h16a8 8 0 0 1-16 0Z" /><path d="M9 3.5c0 2 1 2 1 4M13 3.5c0 2 1 2 1 4" />'],
    ["14", "문화시설", "#7259b5", '<path d="M3 9l9-5 9 5M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3 20h18" />'],
    ["15", "축제·공연·행사", "#e98335", '<path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" />'],
    ["25", "여행코스", "#377fca", '<path d="M12 3v18M6 5.5h11L19.5 8 17 10.5H6ZM18 13H8l-2.5 2.5L8 18h10Z" />'],
    ["28", "레포츠", "#138e96", '<circle cx="6" cy="16" r="3.5" /><circle cx="18" cy="16" r="3.5" /><path d="M6 16l4-7h5l3 7M10 9l2.5 7M13 6h3" />'],
    ["38", "쇼핑", "#d65b8c", '<path d="M5 8h14l-1 12H6Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" />']
].map(([code, name, color, icon]) => ({ code, name, color, icon }));

// ---- 지금 떠나기 좋은 곳 ----
// 카드를 누르면 관광지 찾기에서 이름으로 검색하고, 같은 장소(focus)를 바로 선택해 보여준다.
const featuredHidden = ref(false);
const featuredLoop = ref([]); // 화면 폭을 채우도록 반복한 목록 (clone: 스크린리더·탭 이동에서 제외)
const featuredDuration = computed(() => (featuredLoop.value.length / 2) * 6 + "s");

const featuredCard = (place, clone) => {
    const [typeName, typeIcon, typeColor] = placeTypeOf(place.contentTypeId);
    return { place, clone, typeName, typeIcon, typeColor };
};

async function loadFeatured() {
    try {
        const places = await api("/api/v1/tours/places/featured");
        if (!Array.isArray(places) || places.length === 0) throw new Error("no places");
        // 화면 폭보다 짧으면 비어 보이므로 최소 10장이 되도록 반복하고, 같은 묶음을 두 번 이어 붙여 끊김 없이 흐르게 한다.
        let loop = places;
        while (loop.length < 10) loop = loop.concat(places);
        featuredLoop.value = [
            ...loop.map((place, index) => featuredCard(place, index >= places.length)),
            ...loop.map((place) => featuredCard(place, true))
        ];
    } catch (e) {
        featuredHidden.value = true;
    }
}

onMounted(loadFeatured);
</script>

<template>
    <section class="intro travel-banner" aria-labelledby="page-title">
        <div class="travel-banner-copy">
            <p class="eyebrow">EXPLORE KOREA</p>
            <h1 id="page-title">어디로 떠나볼까요?</h1>
            <p>도시의 설렘부터 자연 속 쉼까지, 오늘의 기분에 맞는 국내 여행지를 발견해 보세요.</p>
            <div class="travel-concepts" aria-label="추천 여행 콘셉트">
                <span>🏙️ 도심 산책</span><span>🌊 바다 여행</span><span>⛰️ 자연 힐링</span>
            </div>
            <div class="member-actions" style="justify-content: flex-start; margin-top: 1.4rem;">
                <RouterLink class="btn-link member-primary" to="/tour">관광지 찾기</RouterLink>
                <button class="btn-link member-secondary" type="button" :hidden="Boolean(auth.user)" @click="auth.register()">회원가입</button>
            </div>
        </div>
    </section>

    <!-- 지금 떠나기 좋은 곳: 서버에서 받은 관광지 카드가 옆으로 흐른다. 불러오지 못하면 구역을 숨긴다. -->
    <section class="home-section featured-section" aria-labelledby="featured-title" :hidden="featuredHidden">
        <header class="home-section-heading">
            <h2 id="featured-title">지금 떠나기 좋은 곳</h2>
            <p>전국의 관광지를 둘러보세요. 카드에 마우스를 올리면 멈춥니다.</p>
        </header>
        <div class="featured-marquee">
            <div class="featured-track" :style="featuredLoop.length ? { '--featured-duration': featuredDuration } : undefined">
                <RouterLink
                    v-for="(card, index) in featuredLoop"
                    :key="index"
                    class="featured-card"
                    :to="{ path: '/tour', query: { keyword: card.place.name, focus: card.place.id } }"
                    :tabindex="card.clone ? -1 : 0"
                    :aria-hidden="card.clone ? 'true' : undefined"
                    :aria-label="card.clone ? undefined : card.place.name + ', 지도에서 보기'"
                >
                    <span class="featured-media" :style="card.place.image ? undefined : { background: card.typeColor }">
                        <img v-if="card.place.image" :src="card.place.image" alt="" loading="lazy" />
                        <template v-else>{{ card.typeIcon }}</template>
                    </span>
                    <span class="featured-copy">
                        <span class="featured-badge" :style="{ background: card.typeColor }">{{ card.typeName }}</span>
                        <strong>{{ card.place.name }}</strong>
                        <small>{{ card.place.address }}</small>
                    </span>
                </RouterLink>
            </div>
        </div>
    </section>

    <section class="home-section" aria-labelledby="theme-pick-title">
        <header class="home-section-heading">
            <h2 id="theme-pick-title">어떤 여행을 찾으시나요?</h2>
            <p>유형을 고르면 지역별 조회 화면으로 이동합니다.</p>
        </header>
        <div class="theme-tile-grid">
            <RouterLink
                v-for="tile in TILES"
                :key="tile.code"
                class="theme-tile"
                :to="{ path: '/tour', query: { contentTypeId: tile.code } }"
                :style="{ '--tile-color': tile.color }"
            >
                <!-- 아이콘은 위 TILES의 고정 SVG 경로(사용자 입력 아님) -->
                <span class="theme-tile-icon" aria-hidden="true"><svg viewBox="0 0 24 24" v-html="tile.icon"></svg></span>{{ tile.name }}
            </RouterLink>
        </div>
    </section>

    <section class="home-section" aria-labelledby="home-feature-title">
        <header class="home-section-heading">
            <h2 id="home-feature-title">EnjoyTrip으로 할 수 있는 일</h2>
            <p>원하는 메뉴를 눌러 바로 이동해 보세요.</p>
        </header>
        <div class="home-feature-grid">
            <RouterLink class="home-feature-card" to="/tour">
                <span class="home-feature-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5Z" /><path d="M9 4v13.5M15 6.5V20" /></svg></span>
                <strong>관광지 찾기</strong>
                <p>지역과 테마를 골라 지도에서 관광지와 주변 여행지를 살펴봅니다.</p>
                <span class="home-feature-link" aria-hidden="true">바로가기 →</span>
            </RouterLink>
            <RouterLink class="home-feature-card" to="/hotplaces">
                <span class="home-feature-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></svg></span>
                <strong>나만의 핫플레이스</strong>
                <p>다녀온 곳의 사진과 이야기를 지도 위에 남기고 다시 꺼내 봅니다.</p>
                <span class="home-feature-link" aria-hidden="true">바로가기 →</span>
            </RouterLink>
            <RouterLink class="home-feature-card" to="/plans">
                <span class="home-feature-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v18M6 5.5h11L19.5 8 17 10.5H6ZM18 13H8l-2.5 2.5L8 18h10Z" /></svg></span>
                <strong>나의 여행계획</strong>
                <p>관광지를 검색해 담고, 끌어서 동선을 바꾸며 일정과 경비를 정리합니다.</p>
                <span class="home-feature-link" aria-hidden="true">바로가기 →</span>
            </RouterLink>
            <RouterLink class="home-feature-card" :to="{ path: '/board', query: { type: 'NOTICE' } }">
                <span class="home-feature-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 15a4 4 0 0 1-4 4H8l-5 3v-7.5A4 4 0 0 1 2 12V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" /><path d="M7.5 10.5h.01M11.5 10.5h.01M15.5 10.5h.01" /></svg></span>
                <strong>여행자 커뮤니티</strong>
                <p>여행 후기와 궁금한 점을 게시판에서 자유롭게 나눕니다.</p>
                <span class="home-feature-link" aria-hidden="true">바로가기 →</span>
            </RouterLink>
        </div>
    </section>
</template>
