<script setup>
// 관광지 찾기 목록의 카드 (지역 카드 또는 관광지 카드)
import { computed } from "vue";
import { placeTypeOf } from "@/constants/placeTypes";

const props = defineProps({
    place: { type: Object, required: true },
    active: { type: Boolean, default: false }
});
defineEmits(["select"]);

const view = computed(() => {
    const place = props.place;
    if (place.isRegion) return { color: place.color, icon: place.icon, category: "지역 여행지 보기" };
    const [typeName, typeIcon, typeColor] = placeTypeOf(place.contentTypeId);
    return { color: typeColor, icon: typeIcon, category: typeIcon + " " + typeName }; // 지도 마커와 같은 색
});
</script>

<template>
    <button
        type="button"
        class="place-card"
        :class="{ 'region-card': place.isRegion, active }"
        :data-id="place.id"
        @click="$emit('select', place)"
    >
        <span v-if="!place.isRegion && place.image" class="place-thumb"><img :src="place.image" alt="" loading="lazy" /></span>
        <span v-else class="place-number" :style="{ background: view.color }">{{ view.icon }}</span>
        <span class="place-copy">
            <strong>{{ place.name }}</strong>
            <span>{{ place.address }}</span>
            <small>{{ view.category }}</small>
        </span>
    </button>
</template>
