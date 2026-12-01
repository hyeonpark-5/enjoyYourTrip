<script setup>
// 지도 키가 없거나 SDK를 불러오지 못했을 때 지도 자리에 보여주는 안내
defineProps({ message: { type: String, required: true } });
</script>

<template>
    <div class="setup-card">
        <span class="setup-icon" aria-hidden="true">⌖</span>
        <strong>Kakao Map 연결 준비가 필요해요</strong>
        <p>{{ message }}</p>
    </div>
</template>
