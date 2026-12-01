// Kakao 지도 SDK를 필요할 때 한 번만 불러온다.
const KEY = import.meta.env.VITE_KAKAO_APP_KEY || "";
let loading = null;

/** @returns Promise<kakao.maps> — 키가 없거나 불러오지 못하면 Error */
export function loadKakaoMaps() {
    if (!KEY) {
        return Promise.reject(new Error(
            ".env.local의 VITE_KAKAO_APP_KEY에 Kakao JavaScript 키를 입력하면 지도가 표시됩니다."));
    }
    if (!loading) {
        loading = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=" + encodeURIComponent(KEY);
            script.onload = () => window.kakao.maps.load(() => resolve(window.kakao.maps));
            script.onerror = () => {
                loading = null; // 다음 화면에서 다시 시도할 수 있게 한다.
                script.remove();
                reject(new Error(
                    "Kakao 지도 SDK를 불러오지 못했습니다. JavaScript 키와 Web 플랫폼 도메인(" + location.origin + ") 등록을 확인하세요."));
            };
            document.head.append(script);
        });
    }
    return loading;
}
