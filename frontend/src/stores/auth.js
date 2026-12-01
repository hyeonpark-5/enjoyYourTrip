// 로그인 상태. 회원 정보({ id, email, name, role })만 들고 있고 토큰은 keycloak 인스턴스에 둔다.
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { API_BASE_URL, api } from "@/api/client";
import { initKeycloak, keycloak } from "@/auth/keycloak";

const home = () => location.origin + "/";
const here = () => location.href.split("#")[0];

export const useAuthStore = defineStore("auth", () => {
    const user = ref(null);
    /** .env.local에 API 주소와 Keycloak 설정이 모두 있는지 */
    const configured = Boolean(API_BASE_URL && keycloak);
    const isAdmin = computed(() => Boolean(user.value && user.value.role === "ADMIN"));

    /**
     * 앱을 띄우기 전에 한 번 호출한다. Keycloak 로그인 세션이 있으면 내 정보를 확인한다.
     * 처음 로그인한 사용자는 이때(/members/me) 회원으로 등록된다.
     */
    async function init() {
        if (!configured) return;
        try {
            const authenticated = await initKeycloak();
            user.value = authenticated ? await api("/api/v1/members/me") : null;
        } catch (error) {
            user.value = null;
            if (error && error.code === "MEMBER_WITHDRAWN") {
                // 탈퇴한 계정으로 남아 있는 Keycloak 세션은 정리한다.
                await keycloak.logout({ redirectUri: home() });
            }
        }
    }

    /** Keycloak 로그인 화면으로 이동했다가 redirectUri(기본: 지금 주소)로 돌아온다. */
    function login(redirectUri = here()) {
        if (!keycloak) return Promise.resolve();
        return keycloak.login({ redirectUri });
    }

    function register() {
        if (!keycloak) return Promise.resolve();
        return keycloak.register({ redirectUri: home() });
    }

    function logout() {
        user.value = null;
        if (!keycloak) return Promise.resolve();
        return keycloak.logout({ redirectUri: home() });
    }

    /** Keycloak 계정 관리 화면 (비밀번호·이메일 변경) */
    function accountManagement() {
        return keycloak.accountManagement();
    }

    /** 내 정보가 바뀌었을 때(이름 수정 등) 헤더에 반영되도록 갱신한다. */
    async function refreshMe() {
        user.value = await api("/api/v1/members/me");
        return user.value;
    }

    return { user, configured, isAdmin, init, login, register, logout, accountManagement, refreshMe };
});
