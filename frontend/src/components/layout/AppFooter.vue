<script setup>
import { RouterLink } from "vue-router";
import BrandLogo from "./BrandLogo.vue";
import { NAV_ITEMS } from "./navItems";

const footerItems = NAV_ITEMS.filter((item) => !item.adminOnly);
</script>

<template>
    <footer class="site-footer">
        <div class="footer-inner footer-top">
            <div class="footer-brand">
                <span class="footer-logo"><BrandLogo /></span>
                <p>지역과 테마로 국내 관광지를 찾고, 다녀온 여행을 기록하고 나누는 여행 탐색 서비스</p>
            </div>
            <nav class="footer-nav" aria-label="하단 메뉴">
                <RouterLink v-for="item in footerItems" :key="item.nav" :to="item.to">{{ item.label }}</RouterLink>
            </nav>
        </div>
        <div class="footer-inner footer-bottom">
            <span>관광 정보: 한국관광공사 TourAPI · 지도: Kakao Maps</span>
            <span>© 2026 enjoytrip</span>
        </div>
    </footer>
</template>
