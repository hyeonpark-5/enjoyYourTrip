<script setup>
import { computed, onMounted } from "vue";
import { RouterView, useRoute } from "vue-router";
import AppFooter from "@/components/layout/AppFooter.vue";
import AppHeader from "@/components/layout/AppHeader.vue";
import { useAuthStore } from "@/stores/auth";
import { useNoticeStore } from "@/stores/notice";

const route = useRoute();
const auth = useAuthStore();
const notice = useNoticeStore();

// 로그인이 필요한데 안 했으면(로그인 화면으로 이동 중) 본문을 그리지 않는다.
const canView = computed(() => !(route.meta.requiresAuth || route.meta.requiresAdmin) || Boolean(auth.user));
const adminDenied = computed(() => Boolean(route.meta.requiresAdmin && auth.user && !auth.isAdmin));

// 같은 화면이라도 주소(쿼리 포함)가 바뀌면 새로 그린다. 기존 페이지 이동과 같은 동작이다. (#main 같은 해시는 제외)
const viewKey = computed(() => route.fullPath.split("#")[0]);

onMounted(() => {
    if (!auth.configured) {
        notice.show(".env.local 설정이 비어 있습니다. .env.example을 참고해 VITE_API_BASE_URL과 VITE_KEYCLOAK_* 값을 채우세요.", "error");
    }
});
</script>

<template>
    <AppHeader />
    <main id="main">
        <p v-if="adminDenied" class="data-status" data-state="error">관리자만 볼 수 있는 화면입니다.</p>
        <RouterView v-else-if="canView" :key="viewKey" />
    </main>
    <AppFooter />
</template>
