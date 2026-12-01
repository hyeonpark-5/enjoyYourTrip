<script setup>
// 멤버 목록 (관리자). 검색 조건과 페이지는 주소(?key=&word=&page=)에 남겨 새로고침·뒤로가기에도 유지한다.
import { onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api } from "@/api/client";
import PagerNav from "@/components/common/PagerNav.vue";
import { useNoticeStore } from "@/stores/notice";

const route = useRoute();
const router = useRouter();
const notice = useNoticeStore();

const query = route.query;
const key = ref(query.key || "");
const word = ref(query.word || "");
const result = ref(null);

function go(page) {
    const next = {};
    if (key.value) next.key = key.value;
    if (word.value.trim()) next.word = word.value.trim();
    if (page > 0) next.page = String(page);
    router.push({ path: "/members", query: next });
}

onMounted(async () => {
    try {
        result.value = await api("/api/v1/members", {
            query: { key: query.key, word: query.word, page: query.page || 0, size: 10 }
        });
    } catch (error) {
        notice.show(error.firstMessage || error.message, "error");
    }
});
</script>

<template>
    <div class="page-head">
        <p class="eyebrow">MEMBERS</p>
        <h1>멤버 목록</h1>
        <p>총 <strong>{{ result ? result.totalElements : 0 }}</strong>명의 회원이 있습니다.</p>
    </div>
    <form class="list-search" @submit.prevent="go(0)">
        <select v-model="key" aria-label="검색항목">
            <option value="">검색항목 선택</option>
            <option value="name">이름</option>
            <option value="email">이메일</option>
        </select>
        <input v-model="word" type="text" placeholder="검색어를 입력하세요" />
        <button type="submit" class="search-button">검색</button>
    </form>
    <div class="data-table-wrap">
        <table class="data-table">
            <thead>
                <tr><th>no</th><th>이름</th><th>이메일</th><th>권한</th></tr>
            </thead>
            <tbody v-if="result">
                <template v-if="result.content.length">
                    <tr v-for="member in result.content" :key="member.id">
                        <td>{{ member.id }}</td>
                        <td>{{ member.name }}</td>
                        <td><RouterLink :to="'/members/' + member.id">{{ member.email }}</RouterLink></td>
                        <td>{{ member.role }}</td>
                    </tr>
                </template>
                <tr v-else><td colspan="4">조건에 맞는 회원이 없습니다.</td></tr>
            </tbody>
            <tbody v-else></tbody>
        </table>
    </div>
    <PagerNav :page="result ? result.page : 0" :total-pages="result ? result.totalPages : 0" @select="go" />
</template>
