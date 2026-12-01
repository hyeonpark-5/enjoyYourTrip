import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

// Keycloak 클라이언트(redirect URI, webOrigins), Kakao 지도 Web 플랫폼 도메인, 백엔드 CORS가 모두
// http://localhost:5500 기준이므로 개발 서버도 5500에서만 띄운다. 포트가 사용 중이면 다른 포트로 바꾸지 않고 실패한다.
export default defineConfig({
    plugins: [vue()],
    resolve: {
        alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) }
    },
    server: { port: 5500, strictPort: true },
    preview: { port: 5500, strictPort: true }
});
