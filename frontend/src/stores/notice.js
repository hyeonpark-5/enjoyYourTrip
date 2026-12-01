// 화면 상단 알림. 다른 화면으로 이동해도 남아 있으므로 "저장 후 목록으로 이동 + 알림"에도 그대로 쓴다.
import { defineStore } from "pinia";
import { ref } from "vue";

export const useNoticeStore = defineStore("notice", () => {
    const message = ref("");
    const state = ref(null); // null | "error" | "success"
    const visible = ref(false);
    let timer = null;

    function show(text, stateName) {
        if (!text) return;
        window.clearTimeout(timer);
        message.value = text;
        state.value = stateName || null;
        visible.value = true;
        timer = window.setTimeout(() => { visible.value = false; }, 3600);
    }

    return { message, state, visible, show };
});
