<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { usePhotoUrl } from "@/composables/usePhotoUrl";
import { formatLongDate } from "@/utils/format";

const props = defineProps({
    spot: { type: Object, required: true },
    active: { type: Boolean, default: false }
});
const emit = defineEmits(["select", "delete"]);

const { loadPhotoUrl } = usePhotoUrl();
const photo = ref(""); // 직접 올린 사진(Blob URL). 받기 전에는 관광지 대표 사진을 보여준다.

onMounted(async () => {
    if (!props.spot.photoUrl) return;
    try {
        photo.value = await loadPhotoUrl(props.spot.photoUrl);
    } catch (e) { /* 대표 사진 유지 */ }
});
</script>

<template>
    <article class="hotplace-card" :class="{ active }" :data-id="spot.id">
        <button type="button" class="hotplace-card-main" @click="emit('select', spot.id)">
            <img v-if="photo" class="hotplace-card-image" :src="photo" :alt="spot.placeName + '에서 찍은 여행 사진'" />
            <img v-else-if="spot.placeImage" class="hotplace-card-image" :src="spot.placeImage"
                :alt="spot.placeName + ' 대표 사진'" loading="lazy" />
            <div v-else class="hotplace-card-image hotplace-card-placeholder" aria-hidden="true">📷</div>
            <span class="hotplace-card-copy">
                <span class="hotplace-card-meta">
                    <span>{{ spot.placeTypeLabel }}</span>
                    <time :datetime="spot.visitedDate">{{ formatLongDate(spot.visitedDate) }}</time>
                </span>
                <strong>{{ spot.placeName }}</strong>
                <small>{{ spot.address }}</small>
                <p>{{ spot.description }}</p>
            </span>
        </button>
        <div class="hotplace-card-actions">
            <RouterLink class="hotplace-edit" :to="'/hotplaces/' + spot.id + '/edit'">내용 수정</RouterLink>
            <button type="button" class="hotplace-delete" @click="emit('delete', spot)">기록 삭제</button>
        </div>
    </article>
</template>
