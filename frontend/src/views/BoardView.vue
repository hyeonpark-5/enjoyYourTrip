<script setup>
// 게시글 목록. 게시판 종류·검색 조건·페이지는 주소(?type=&key=&word=&page=)에 남겨 새로고침·뒤로가기에도 유지한다.
import { onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api } from "@/api/client";
import PagerNav from "@/components/common/PagerNav.vue";
import { useAuthStore } from "@/stores/auth";
import { useNoticeStore } from "@/stores/notice";
import { formatDate } from "@/utils/format";

const SIZE = 10;
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const notice = useNoticeStore();

const query = route.query;
const type = query.type === "POST" ? "POST" : "NOTICE";
const key = ref(query.key || "");
const word = ref(query.word || "");
const result = ref(null);

// 공지는 관리자만, 공유게시판은 로그인한 회원 누구나 쓸 수 있다.
const canWrite = Boolean(auth.user) && (type === "POST" || auth.isAdmin);

function go(page) {
    const next = { type };
    if (key.value) next.key = key.value;
    if (word.value.trim()) next.word = word.value.trim();
    if (page > 0) next.page = String(page);
    router.push({ path: "/board", query: next });
}

onMounted(async () => {
    try {
        result.value = await api("/api/v1/posts", {
            query: { type, key: query.key, word: query.word, page: query.page || 0, size: SIZE }
        });
    } catch (error) {
        notice.show(error.firstMessage || error.message, "error");
    }
});
</script>

<template>
    <div class="page-head">
        <p class="eyebrow">COMMUNITY</p>
        <h1>여행자 커뮤니티</h1>
        <p>공지사항을 확인하고 여행 정보와 경험을 자유롭게 공유해 보세요.</p>
    </div>
    <div class="community-tabs" role="tablist" aria-label="커뮤니티 게시판 선택">
        <RouterLink
            v-for="tab in [{ type: 'NOTICE', label: '공지사항' }, { type: 'POST', label: '공유게시판' }]"
            :key="tab.type"
            class="community-tab"
            :class="{ active: tab.type === type }"
            role="tab"
            :aria-selected="tab.type === type ? 'true' : undefined"
            :to="{ path: '/board', query: { type: tab.type } }"
        >{{ tab.label }}</RouterLink>
    </div>
    <form class="list-search" @submit.prevent="go(0)">
        <select v-model="key" aria-label="검색항목">
            <option value="">검색항목 선택</option>
            <option value="title">제목</option>
            <option value="content">내용</option>
            <option value="author">작성자</option>
        </select>
        <input v-model="word" type="text" placeholder="검색어를 입력하세요" />
        <button type="submit" class="search-button">검색</button>
    </form>
    <div class="board-toolbar">
        <span class="filter-chip">총 {{ result ? result.totalElements : 0 }}건</span>
        <RouterLink
            class="btn-link member-primary"
            :to="{ path: '/posts/new', query: { type } }"
            :hidden="!canWrite"
        >글쓰기</RouterLink>
    </div>
    <div class="data-table-wrap">
        <table class="data-table board-table">
            <thead>
                <tr>
                    <th class="col-no">no</th>
                    <th>제목</th>
                    <th class="col-author">작성자</th>
                    <th class="col-date">작성일</th>
                    <th class="col-views">조회</th>
                </tr>
            </thead>
            <tbody v-if="result">
                <template v-if="result.content.length">
                    <tr v-for="(post, index) in result.content" :key="post.id">
                        <td class="col-no">{{ result.totalElements - result.page * result.size - index }}</td>
                        <td><RouterLink :to="'/posts/' + post.id">{{ post.title }}</RouterLink></td>
                        <td class="col-author">{{ post.authorName }}</td>
                        <td class="col-date">{{ formatDate(post.createdAt) }}</td>
                        <td class="col-views">{{ post.viewCount }}</td>
                    </tr>
                </template>
                <tr v-else><td colspan="5" class="board-empty">등록된 글이 없습니다.</td></tr>
            </tbody>
            <tbody v-else></tbody>
        </table>
    </div>
    <PagerNav :page="result ? result.page : 0" :total-pages="result ? result.totalPages : 0" @select="go" />
</template>
