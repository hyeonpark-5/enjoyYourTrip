/** 관광지 테마별 이름·아이콘·색 (contentTypeId 기준) */
export const PLACE_TYPES = {
    "12": ["관광지", "📍", "#178f70"], "14": ["문화시설", "🏛️", "#7259b5"], "15": ["축제·공연·행사", "🎉", "#e98335"],
    "25": ["여행코스", "🗺️", "#377fca"], "28": ["레포츠", "🚲", "#138e96"], "32": ["숙박", "🛏️", "#435f91"],
    "38": ["쇼핑", "🛍️", "#d65b8c"], "39": ["음식점", "🍽️", "#d9574f"]
};
export const DEFAULT_PLACE_TYPE = ["기타", "✨", "#607d78"];
export const placeTypeOf = (contentTypeId) => PLACE_TYPES[contentTypeId] || DEFAULT_PLACE_TYPE;
