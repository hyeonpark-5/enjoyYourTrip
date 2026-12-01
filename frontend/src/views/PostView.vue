<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api, errorText } from "@/api/client";
import { useAuthStore } from "@/stores/auth";
import { useNoticeStore } from "@/stores/notice";
import { formatDateTime } from "@/utils/format";

const TYPE_NAMES = { NOTICE: "공지사항", POST: "공유게시판" };

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const notice = useNoticeStore();
const id = route.params.id;

const post = ref(null);
const message = ref("");

const updatedText = computed(() => {
    const value = post.value;
    if (!value || !value.updatedAt || formatDateTime(value.updatedAt) === formatDateTime(value.createdAt)) return "";
    return "수정 " + formatDateTime(value.updatedAt);
});
// 작성자 본인 또는 관리자에게만 수정·삭제 버튼을 보여준다. (서버에서도 다시 검사한다.)
const canModify = computed(() => Boolean(auth.user && post.value)
    && (auth.user.id === post.value.authorId || auth.isAdmin));

async function remove() {
    if (!confirm("정말 삭제하시겠습니까?")) return;
    try {
        await api("/api/v1/posts/" + post.value.id, { method: "DELETE" });
        notice.show("게시글을 삭제했습니다.");
        router.push({ path: "/board", query: { type: post.value.type } });
    } catch (error) {
        message.value = errorText(error);
    }
}

onMounted(async () => {
    try {
        post.value = await api("/api/v1/posts/" + encodeURIComponent(id));
        document.title = post.value.title + " | EnjoyTrip";
    } catch (error) {
        message.value = errorText(error);
    }
});
</script>

<template>
    <article class="feature-card post-card" :hidden="!post">
        <template v-if="post">
            <header class="post-header">
                <span class="filter-chip">{{ TYPE_NAMES[post.type] }}</span>
                <h1>{{ post.title }}</h1>
                <p class="post-meta">
                    <span>{{ post.authorName }}</span>
                    <span>{{ formatDateTime(post.createdAt) }}</span>
                    <span :hidden="!updatedText">{{ updatedText }}</span>
                    <span>조회 {{ post.viewCount }}</span>
                </p>
            </header>
            <!-- 본문은 텍스트로만 넣는다(사용자 입력이 HTML로 해석되지 않게). -->
            <div class="post-content">{{ post.content }}</div>
            <div class="member-actions post-actions">
                <RouterLink class="btn-link member-secondary" :to="{ path: '/board', query: { type: post.type } }">목록</RouterLink>
                <RouterLink class="btn-link member-primary" :to="'/posts/' + post.id + '/edit'" :hidden="!canModify">수정</RouterLink>
                <button type="button" class="member-danger btn-link" :hidden="!canModify" @click="remove">삭제</button>
            </div>
        </template>
    </article>
    <p class="alert-msg" role="alert">{{ message }}</p>
</template>
