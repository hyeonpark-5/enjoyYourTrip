<script setup>
// 핫플레이스 등록(/hotplaces/new?placeId=126508) / 수정(/hotplaces/3/edit)
// 사진은 브라우저에서 960x720 이하 JPEG로 줄여 업로드한다. 서버도 다시 검증·변환하므로 이 처리는 업로드 용량을 줄이고 WebP를 지원하기 위한 것이다.
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api, errorText } from "@/api/client";
import { usePhotoUrl } from "@/composables/usePhotoUrl";
import { useNoticeStore } from "@/stores/notice";
import { backgroundUrl, today } from "@/utils/format";

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_WIDTH = 960;
const MAX_HEIGHT = 720;
const NO_FILE_TEXT = "선택된 파일 없음";

const route = useRoute();
const router = useRouter();
const notice = useNoticeStore();
const { loadPhotoUrl, track } = usePhotoUrl();

const editId = route.params.id;
const placeId = route.query.placeId;

const ready = ref(false);
const loadError = ref("");
const types = ref([]);
const place = ref({ name: "", address: "" });
const visitedDate = ref("");
const placeType = ref("");
const description = ref("");
const removePhoto = ref(false);
const hasUploadedPhoto = ref(false);
const photoName = ref(NO_FILE_TEXT);
const previewUrl = ref("");
const message = ref("");
const busy = ref(false);
const photoInput = ref(null);
const maxDate = today();

let compressedPhoto = null; // 업로드할 사진(Blob). null이면 사진을 보내지 않는다.
let initialImage = ""; // 사진을 새로 고르지 않았을 때 보여줄 사진 (수정: 올린 사진, 등록: 관광지 기본 사진)
let placeImage = "";
let selectSeq = 0;

const photoHelp = computed(() => (hasUploadedPhoto.value
    ? "선택하지 않으면 기존 사진을 유지합니다. JPG, PNG, WebP · 최대 8MB"
    : "선택하지 않으면 관광지 기본 사진을 사용합니다. JPG, PNG, WebP · 최대 8MB"));

async function load() {
    types.value = await api("/api/v1/hotplaces/place-types");

    if (editId) {
        const spot = await api("/api/v1/hotplaces/" + encodeURIComponent(editId));
        document.title = "핫플레이스 수정 | EnjoyTrip";
        place.value = { name: spot.placeName, address: spot.address };
        visitedDate.value = spot.visitedDate;
        placeType.value = spot.placeType;
        description.value = spot.description;
        placeImage = spot.placeImage;
        initialImage = spot.photoUrl ? await loadPhotoUrl(spot.photoUrl) : spot.placeImage;
        hasUploadedPhoto.value = Boolean(spot.photoUrl);
    } else {
        if (!placeId) throw new Error("관광지 찾기에서 관광지를 고른 뒤 등록해 주세요.");
        const found = await api("/api/v1/tours/places/" + encodeURIComponent(placeId));
        place.value = { name: found.name, address: found.address };
        // 관광지 종류에 맞는 유형을 미리 고른다. (서버도 비어 있으면 같은 규칙으로 정한다)
        const matched = types.value.find((type) => type.contentTypeId === found.contentTypeId);
        placeType.value = matched ? matched.code : "ETC";
        visitedDate.value = today();
        placeImage = found.image;
        initialImage = found.image;
    }
    previewUrl.value = initialImage;
}

function resetPhoto() {
    compressedPhoto = null;
    if (photoInput.value) photoInput.value.value = "";
    photoName.value = NO_FILE_TEXT;
}

async function onPhotoChange() {
    const file = photoInput.value.files && photoInput.value.files[0];
    const seq = ++selectSeq;
    if (!file) { // 파일 선택을 취소한 경우
        resetPhoto();
        previewUrl.value = removePhoto.value ? placeImage : initialImage;
        return;
    }
    message.value = "사진을 준비하는 중입니다.";
    busy.value = true;
    try {
        const blob = await compress(file);
        if (seq !== selectSeq) return; // 그 사이 다른 파일을 고른 경우
        compressedPhoto = blob;
        photoName.value = file.name;
        previewUrl.value = track(URL.createObjectURL(blob));
        removePhoto.value = false;
        message.value = "";
    } catch (error) {
        if (seq !== selectSeq) return;
        resetPhoto();
        previewUrl.value = removePhoto.value ? placeImage : initialImage;
        message.value = error.message;
    } finally {
        if (seq === selectSeq) busy.value = false;
    }
}

function onRemoveChange() {
    if (removePhoto.value) {
        selectSeq++;
        busy.value = false;
        resetPhoto();
        previewUrl.value = placeImage;
    } else if (!compressedPhoto) {
        previewUrl.value = initialImage;
    }
}

async function submit() {
    busy.value = true; // 같은 요청이 두 번 전송되지 않게 한다.
    const form = new FormData();
    form.append("placeType", placeType.value);
    form.append("visitedDate", visitedDate.value);
    form.append("description", description.value.trim());
    if (compressedPhoto) form.append("photo", new File([compressedPhoto], "photo.jpg", { type: "image/jpeg" }));
    try {
        if (editId) {
            form.append("removePhoto", String(removePhoto.value));
            await api("/api/v1/hotplaces/" + encodeURIComponent(editId), { method: "PATCH", form });
            notice.show("핫플레이스를 수정했습니다.");
        } else {
            form.append("placeId", placeId);
            await api("/api/v1/hotplaces", { method: "POST", form });
            notice.show("핫플레이스를 등록했습니다.");
        }
        router.push("/hotplaces");
    } catch (error) {
        message.value = errorText(error);
        busy.value = false;
    }
}

function compress(file) {
    return new Promise((resolve, reject) => {
        if (!file.type.startsWith("image/")) {
            reject(new Error("이미지 파일만 등록할 수 있습니다."));
            return;
        }
        if (file.size > MAX_BYTES) {
            reject(new Error("사진은 8MB 이하 파일을 선택해 주세요."));
            return;
        }
        const image = new Image();
        const url = URL.createObjectURL(file);
        image.addEventListener("error", () => {
            URL.revokeObjectURL(url);
            reject(new Error("지원하지 않는 이미지입니다."));
        });
        image.addEventListener("load", () => {
            URL.revokeObjectURL(url);
            const scale = Math.min(1, MAX_WIDTH / image.width, MAX_HEIGHT / image.height);
            const canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(image.width * scale));
            canvas.height = Math.max(1, Math.round(image.height * scale));
            const context = canvas.getContext("2d");
            context.fillStyle = "#fff"; // 투명 배경은 흰색으로 채워 JPEG로 변환한다.
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("사진을 변환하지 못했습니다."))), "image/jpeg", 0.78);
        });
        image.src = url;
    });
}

onMounted(async () => {
    try {
        await load();
        ready.value = true;
    } catch (error) {
        loadError.value = errorText(error);
    }
});
</script>

<template>
    <section class="auth-card wide member-modal">
        <header class="member-modal-header">
            <div>
                <p class="eyebrow">{{ editId ? "EDIT HOT PLACE" : "NEW HOT PLACE" }}</p>
                <h2>{{ editId ? "핫플레이스 내용 수정" : "핫플레이스 등록" }}</h2>
            </div>
        </header>

        <form class="member-form" :hidden="!ready" @submit.prevent="submit">
            <!-- 관광지 정보는 서버가 조회한 값이며 수정할 수 없다. -->
            <div class="hotplace-place-summary">
                <strong>{{ place.name }}</strong>
                <span>{{ place.address }}</span>
            </div>

            <div class="hotplace-photo-field">
                <div
                    class="hotplace-photo-preview"
                    :class="{ 'has-image': Boolean(previewUrl) }"
                    :style="{ backgroundImage: backgroundUrl(previewUrl) }"
                    aria-label="사진 미리보기"
                >
                    <!-- 사진이 없을 때만 안내 표시 -->
                    <span aria-hidden="true" :hidden="Boolean(previewUrl)">📷</span>
                    <small :hidden="Boolean(previewUrl)">여행 사진을 선택해 주세요.</small>
                </div>
                <div class="member-field hotplace-photo-control">
                    <label for="hotplace-photo">여행 사진</label>
                    <div class="hotplace-file-picker">
                        <label class="hotplace-file-button" for="hotplace-photo">사진 파일 선택</label>
                        <span>{{ photoName }}</span>
                    </div>
                    <input id="hotplace-photo" ref="photoInput" class="visually-hidden" type="file"
                        accept="image/jpeg,image/png,image/webp" @change="onPhotoChange" />
                    <small>{{ photoHelp }}</small>
                    <label class="remove-photo" :hidden="!hasUploadedPhoto"><input v-model="removePhoto" type="checkbox"
                        @change="onRemoveChange" />
                        올린 사진 삭제 (관광지 기본 사진 사용)</label>
                </div>
            </div>

            <div class="hotplace-field-row">
                <div class="member-field">
                    <label for="hotplace-visited-date">다녀온 날짜</label>
                    <input id="hotplace-visited-date" v-model="visitedDate" type="date" :max="maxDate" required />
                </div>
                <div class="member-field">
                    <label for="hotplace-type">장소 유형</label>
                    <select id="hotplace-type" v-model="placeType" required>
                        <option v-for="type in types" :key="type.code" :value="type.code">{{ type.label }}</option>
                    </select>
                </div>
            </div>

            <div class="member-field">
                <label for="hotplace-description">상세 설명</label>
                <textarea id="hotplace-description" v-model="description" rows="6" maxlength="500" required
                    placeholder="이 장소에서의 기억과 추천 포인트를 적어주세요."></textarea>
                <small><span>{{ description.length }}</span>/500자</small>
            </div>

            <p class="member-form-message" role="alert">{{ message }}</p>

            <div class="member-actions">
                <RouterLink class="btn-link member-secondary" :to="editId ? '/hotplaces' : '/tour'">취소</RouterLink>
                <button type="submit" class="member-primary" :disabled="busy">{{ editId ? "수정사항 저장" : "핫플레이스 저장" }}</button>
            </div>
        </form>
        <p class="alert-msg" role="alert">{{ loadError }}</p>
    </section>
</template>
