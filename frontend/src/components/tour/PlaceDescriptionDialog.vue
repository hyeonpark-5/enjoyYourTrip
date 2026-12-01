<script setup>
// 여행지 상세 설명 모달: 상세 패널의 "설명 보기"로 연다. 열린 동안 상세 정보가 도착하면 바로 반영된다.
import { ref } from "vue";
import { backgroundUrl } from "@/utils/format";

defineProps({ detail: { type: Object, default: null } });

const dialogEl = ref(null);

function open() {
    if (dialogEl.value && !dialogEl.value.open) dialogEl.value.showModal();
}
function close() {
    if (dialogEl.value && dialogEl.value.open) dialogEl.value.close();
}
// 모달 바깥(배경)을 누르면 닫는다.
function onBackdropClick(event) {
    if (event.target === dialogEl.value) close();
}

defineExpose({ open, close });
</script>

<template>
    <dialog ref="dialogEl" class="member-dialog place-description-dialog" aria-labelledby="place-description-title" @click="onBackdropClick">
        <div class="member-modal">
            <header class="member-modal-header">
                <div>
                    <p class="eyebrow">PLACE STORY</p>
                    <h2 id="place-description-title">{{ detail ? detail.title : "여행지 설명" }}</h2>
                </div>
                <button class="member-close" type="button" aria-label="여행지 설명 닫기" @click="close">×</button>
            </header>
            <div class="place-description-image" aria-hidden="true" :style="{ backgroundImage: backgroundUrl(detail && detail.image) }"></div>
            <span class="detail-category">{{ detail && detail.category }}</span>
            <p class="place-description-address">{{ detail && detail.address }}</p>
            <p class="place-description-address" :hidden="!(detail && detail.tel)">{{ detail && detail.tel }}</p>
            <p class="place-description-overview">{{ detail && detail.overview }}</p>
            <div class="member-actions">
                <button class="member-primary" type="button" @click="close">확인</button>
            </div>
        </div>
    </dialog>
</template>
