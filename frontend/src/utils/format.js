// 날짜·금액·거리 표시 형식
const pad = (n) => String(n).padStart(2, "0");

/** "2026-11-27T12:34:56.789" → "2026-11-27" */
export const formatDate = (value) => (value ? String(value).slice(0, 10) : "");

/** "2026-11-27T12:34:56.789" → "2026-11-27 12:34" */
export function formatDateTime(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate())
        + " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
}

/** "2026-10-30" → "2026. 10. 30." */
export function formatLongDate(value) {
    const date = new Date(value + "T00:00:00");
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium" }).format(date);
}

export const formatBudget = (won) => (won > 0 ? Number(won).toLocaleString("ko-KR") + "원" : "경비 미정");

export function formatDistance(km) {
    if (!km) return "0 km";
    return km < 10 ? km.toFixed(1) + " km" : Math.round(km) + " km";
}

/** 오늘 날짜 "yyyy-MM-dd" (브라우저 시간대) */
export function today() {
    const now = new Date();
    return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
}

/** style.backgroundImage 값 */
export const backgroundUrl = (url) => (url ? 'url("' + url.replaceAll('"', "%22") + '")' : "");
