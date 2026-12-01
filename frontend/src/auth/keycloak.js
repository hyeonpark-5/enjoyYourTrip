// Keycloak(keycloak-js) 인스턴스. 로그인·회원가입·비밀번호 변경 화면은 Keycloak이 제공한다.
// Access Token은 이 인스턴스가 메모리에만 들고 있다가 만료 전에 갱신한다(브라우저 저장소·Pinia에 두지 않는다).
import Keycloak from "keycloak-js";
import { setTokenSource } from "@/api/client";

const env = import.meta.env;

export const keycloak = env.VITE_KEYCLOAK_URL && env.VITE_KEYCLOAK_REALM && env.VITE_KEYCLOAK_CLIENT_ID
    ? new Keycloak({ url: env.VITE_KEYCLOAK_URL, realm: env.VITE_KEYCLOAK_REALM, clientId: env.VITE_KEYCLOAK_CLIENT_ID })
    : null;

setTokenSource({
    get: async () => {
        if (!keycloak || !keycloak.authenticated) return null;
        try {
            await keycloak.updateToken(30); // 30초 안에 만료되면 미리 갱신
        } catch (e) {
            return null; // Keycloak 세션이 끝남 → 비로그인으로 요청
        }
        return keycloak.token;
    },
    forceRefresh: async () => {
        if (!keycloak || !keycloak.authenticated) return false;
        try {
            return await keycloak.updateToken(-1);
        } catch (e) {
            return false;
        }
    }
});

/** Keycloak 로그인 세션이 있으면 조용히 토큰을 받아온다(check-sso). 로그인 후 돌아온 주소의 #code도 여기서 처리하고 지운다. */
export function initKeycloak() {
    return keycloak.init({
        onLoad: "check-sso",
        pkceMethod: "S256",
        checkLoginIframe: false,
        silentCheckSsoRedirectUri: location.origin + "/silent-check-sso.html"
    });
}
