// 핫플레이스 사진은 본인만 볼 수 있어 <img src>로 바로 쓸 수 없다(토큰 헤더 필요).
// fetch로 받아 Blob URL을 만들고, 컴포넌트가 사라질 때 해제한다.
import { onBeforeUnmount } from "vue";
import { api } from "@/api/client";

export function usePhotoUrl() {
    const created = [];

    /** @param {string} photoUrl HotplaceResponse.photoUrl (예: /api/v1/hotplaces/3/photo) */
    async function loadPhotoUrl(photoUrl) {
        const response = await api(photoUrl, { raw: true });
        const url = URL.createObjectURL(await response.blob());
        created.push(url);
        return url;
    }

    /** 직접 만든 Blob URL(사진 미리보기 등)도 함께 해제되도록 등록한다. */
    function track(url) {
        created.push(url);
        return url;
    }

    onBeforeUnmount(() => created.forEach((url) => URL.revokeObjectURL(url)));

    return { loadPhotoUrl, track };
}
