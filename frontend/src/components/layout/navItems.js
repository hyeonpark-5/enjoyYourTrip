// 헤더·푸터 메뉴 (nav는 router meta.nav와 맞춘다)
export const NAV_ITEMS = [
    { nav: "tour", to: "/tour", label: "관광지 찾기" },
    { nav: "hotplace", to: "/hotplaces", label: "핫플레이스" },
    { nav: "plan", to: "/plans", label: "여행 계획" },
    { nav: "board", to: { path: "/board", query: { type: "NOTICE" } }, label: "커뮤니티" },
    { nav: "members", to: "/members", label: "멤버 목록", adminOnly: true }
];
