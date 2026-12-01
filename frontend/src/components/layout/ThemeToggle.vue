<script setup>
import { useTheme } from "@/composables/useTheme";

const { isDark, toggle } = useTheme();
</script>

<template>
    <button
        id="theme-toggle"
        class="theme-toggle"
        type="button"
        :aria-pressed="String(isDark)"
        :aria-label="isDark ? '라이트 모드로 전환' : '다크 모드로 전환'"
        @click="toggle"
    >
        <span class="theme-toggle-track" aria-hidden="true">
            <span class="theme-sun">☀</span>
            <span class="theme-moon">☾</span>
            <span class="theme-toggle-thumb"></span>
        </span>
    </button>
</template>
