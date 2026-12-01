// 라이트/다크 테마 전환. 선택은 브라우저에 저장하고, index.html의 인라인 스크립트가 렌더링 전에 먼저 적용한다.
import { ref } from "vue";

const isDark = ref(document.documentElement.dataset.theme === "dark");

export function useTheme() {
    function toggle() {
        isDark.value = !isDark.value;
        document.documentElement.dataset.theme = isDark.value ? "dark" : "light";
        try {
            localStorage.setItem("enjoyTripTheme", isDark.value ? "dark" : "light");
        } catch (e) { /* 무시 */ }
    }
    return { isDark, toggle };
}
