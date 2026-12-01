<script setup>
// 지도 마커 테마 범례
import { DEFAULT_PLACE_TYPE, PLACE_TYPES } from "@/constants/placeTypes";

const items = [...Object.values(PLACE_TYPES), DEFAULT_PLACE_TYPE];
</script>

<template>
    <div class="map-legend theme-legend" aria-label="마커 테마 범례">
        <span v-for="[name, icon, color] in items" :key="name" class="legend-item">
            <span class="legend-pin" :style="{ background: color }">{{ icon }}</span>{{ name }}
        </span>
    </div>
</template>
