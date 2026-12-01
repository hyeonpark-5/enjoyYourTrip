<script setup>
// 지도 위 관광지 상세 패널. detail: { placeId, title, category, address, tel, overview, image }
import { RouterLink } from "vue-router";
import { backgroundUrl } from "@/utils/format";

defineProps({ detail: { type: Object, default: null } });
defineEmits(["close", "open-description"]);
</script>

<template>
    <aside class="detail-panel" aria-labelledby="detail-title" :hidden="!detail">
        <button class="detail-close" type="button" aria-label="상세정보 닫기" @click="$emit('close')">×</button>
        <div class="detail-media" aria-hidden="true" :style="{ backgroundImage: backgroundUrl(detail && detail.image) }"></div>
        <div class="detail-copy">
            <span class="detail-category">{{ detail && detail.category }}</span>
            <h3 id="detail-title">{{ detail ? detail.title : "여행지 상세정보" }}</h3>
            <p class="detail-address">{{ detail && detail.address }}</p>
            <p class="detail-tel" :hidden="!(detail && detail.tel)">{{ detail && detail.tel }}</p>
            <p class="detail-overview" aria-live="polite">{{ detail && detail.overview }}</p>
            <div class="detail-actions">
                <button class="detail-description-button" type="button" @click="$emit('open-description')">설명 보기</button>
                <!-- 등록 화면이 관광지 정보를 다시 조회하므로 장소 id만 넘긴다. 로그인하지 않았으면 로그인 화면을 거친다. -->
                <RouterLink
                    class="detail-hotplace-button"
                    :to="{ path: '/hotplaces/new', query: { placeId: detail ? detail.placeId : '' } }"
                    :hidden="!detail"
                >📸 핫플레이스로 등록</RouterLink>
            </div>
        </div>
    </aside>
</template>
