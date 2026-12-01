import { createPinia } from "pinia";
import { createApp } from "vue";
import App from "./App.vue";
import { router } from "./router";
import { useAuthStore } from "./stores/auth";
import "./assets/css/style.css";
import "./assets/css/app.css";

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);

// Keycloak 세션 확인(check-sso)을 라우터보다 먼저 끝낸다.
// 로그인 후 돌아온 주소의 #state=&code= 를 keycloak-js가 처리·삭제한 뒤에 라우터가 주소를 읽게 하기 위해서다.
useAuthStore(pinia).init().finally(() => {
    app.use(router);
    app.mount("#app");
});
