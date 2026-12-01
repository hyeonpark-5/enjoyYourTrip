// 화면 라우트. meta.nav: 헤더에서 강조할 메뉴, meta.requiresAuth/requiresAdmin: 로그인·관리자 전용 화면
import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";

const DEFAULT_TITLE = "EnjoyTrip | 우리 동네부터 시작하는 여행";

const routes = [
    { path: "/", name: "home", component: () => import("@/views/HomeView.vue"), meta: { nav: "home" } },
    { path: "/tour", name: "tour", component: () => import("@/views/TourView.vue"), meta: { nav: "tour", title: "관광지 찾기" } },

    { path: "/hotplaces", name: "hotplaces", component: () => import("@/views/HotplacesView.vue"),
        meta: { nav: "hotplace", title: "나만의 핫플레이스", requiresAuth: true } },
    { path: "/hotplaces/new", name: "hotplace-new", component: () => import("@/views/HotplaceFormView.vue"),
        meta: { nav: "hotplace", title: "핫플레이스 등록", requiresAuth: true } },
    { path: "/hotplaces/:id/edit", name: "hotplace-edit", component: () => import("@/views/HotplaceFormView.vue"),
        meta: { nav: "hotplace", title: "핫플레이스 수정", requiresAuth: true } },

    { path: "/plans", name: "plans", component: () => import("@/views/PlansView.vue"),
        meta: { nav: "plan", title: "나만의 여행 계획", requiresAuth: true } },
    { path: "/plans/new", name: "plan-new", component: () => import("@/views/PlanFormView.vue"),
        meta: { nav: "plan", title: "새 여행 계획", requiresAuth: true } },
    { path: "/plans/:id/edit", name: "plan-edit", component: () => import("@/views/PlanFormView.vue"),
        meta: { nav: "plan", title: "여행 계획 수정", requiresAuth: true } },

    { path: "/board", name: "board", component: () => import("@/views/BoardView.vue"), meta: { nav: "board", title: "커뮤니티" } },
    { path: "/posts/new", name: "post-new", component: () => import("@/views/PostFormView.vue"),
        meta: { nav: "board", title: "글쓰기", requiresAuth: true } },
    { path: "/posts/:id", name: "post", component: () => import("@/views/PostView.vue"), meta: { nav: "board", title: "게시글" } },
    { path: "/posts/:id/edit", name: "post-edit", component: () => import("@/views/PostFormView.vue"),
        meta: { nav: "board", title: "글 수정", requiresAuth: true } },

    { path: "/me", name: "me", component: () => import("@/views/MemberView.vue"),
        meta: { nav: "member", title: "회원 정보", requiresAuth: true } },
    { path: "/me/edit", name: "me-edit", component: () => import("@/views/MemberFormView.vue"),
        meta: { nav: "member", title: "회원정보 수정", requiresAuth: true } },
    { path: "/members", name: "members", component: () => import("@/views/MembersView.vue"),
        meta: { nav: "members", title: "멤버 목록", requiresAdmin: true } },
    { path: "/members/:id", name: "member", component: () => import("@/views/MemberView.vue"),
        meta: { nav: "member", title: "회원 정보", requiresAuth: true } },
    { path: "/members/:id/edit", name: "member-edit", component: () => import("@/views/MemberFormView.vue"),
        meta: { nav: "member", title: "회원정보 수정", requiresAuth: true } },

    { path: "/:pathMatch(.*)*", redirect: "/" }
];

export const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes,
    scrollBehavior: (to, from, saved) => saved || { top: 0 }
});

// 로그인이 필요한 화면에 비로그인으로 오면 Keycloak 로그인 화면으로 보내고, 로그인 후 그 화면으로 돌아온다.
// (화면 자체는 App.vue가 로그인·권한을 확인한 뒤에만 그린다.)
router.beforeEach((to) => {
    const auth = useAuthStore();
    if ((to.meta.requiresAuth || to.meta.requiresAdmin) && !auth.user && auth.configured) {
        auth.login(location.origin + router.resolve(to).href);
    }
    return true;
});

router.afterEach((to) => {
    document.title = to.meta.title ? to.meta.title + " | EnjoyTrip" : DEFAULT_TITLE;
});
