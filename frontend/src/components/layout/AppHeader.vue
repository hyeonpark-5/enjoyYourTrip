<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { RouterLink, useRoute } from "vue-router";
import BrandLogo from "./BrandLogo.vue";
import { NAV_ITEMS } from "./navItems";
import ThemeToggle from "./ThemeToggle.vue";
import { useAuthStore } from "@/stores/auth";
import { useNoticeStore } from "@/stores/notice";

const route = useRoute();
const auth = useAuthStore();
const notice = useNoticeStore();
const navEl = ref(null);

const navItems = computed(() => NAV_ITEMS.filter((item) => !item.adminOnly || auth.isAdmin));

// 현재 메뉴 아래 밑줄 위치
function placeNavUnderline() {
    const nav = navEl.value;
    if (!nav) return;
    const active = nav.querySelector("a.active");
    nav.style.setProperty("--nav-underline-left", (active ? active.offsetLeft : 0) + "px");
    nav.style.setProperty("--nav-underline-width", (active ? active.offsetWidth : 0) + "px");
}

watch(() => [route.meta.nav, navItems.value.length], () => nextTick(placeNavUnderline));
onMounted(() => {
    placeNavUnderline();
    document.fonts?.ready.then(placeNavUnderline); // 웹 폰트가 늦게 적용되면 글자 폭이 바뀐다.
    window.addEventListener("resize", placeNavUnderline);
});
onBeforeUnmount(() => window.removeEventListener("resize", placeNavUnderline));
</script>

<template>
    <a class="skip-link" href="#main">본문 바로가기</a>
    <header class="site-header">
        <div class="header-inner">
            <RouterLink class="brand" to="/" aria-label="EnjoyTrip 홈"><BrandLogo /></RouterLink>
            <nav ref="navEl" class="main-nav" aria-label="주요 메뉴">
                <RouterLink
                    v-for="item in navItems"
                    :key="item.nav"
                    :to="item.to"
                    :class="{ active: item.nav === route.meta.nav }"
                >{{ item.label }}</RouterLink>
            </nav>
            <div class="account-actions">
                <ThemeToggle />
                <template v-if="auth.user">
                    <RouterLink class="account-button" to="/me">내 정보 · {{ auth.user.name }}</RouterLink>
                    <button class="account-button account-button-primary" type="button" @click="auth.logout()">로그아웃</button>
                </template>
                <template v-else>
                    <button class="account-button" type="button" @click="auth.register()">회원가입</button>
                    <button class="account-button account-button-primary" type="button" @click="auth.login()">로그인</button>
                </template>
            </div>
        </div>
    </header>
    <div
        id="app-notice"
        class="app-notice"
        role="status"
        aria-live="assertive"
        :hidden="!notice.visible"
        :data-state="notice.state || undefined"
    >{{ notice.message }}</div>
</template>
