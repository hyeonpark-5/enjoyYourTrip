<script setup>
// 글쓰기(/posts/new?type=POST) / 글 수정(/posts/3/edit)
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api, errorText } from "@/api/client";
import { useAuthStore } from "@/stores/auth";
import { useNoticeStore } from "@/stores/notice";

const TYPE_NAMES = { NOTICE: "공지사항", POST: "공유게시판" };

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const notice = useNoticeStore();

const id = route.params.id;
const type = ref(route.query.type === "NOTICE" ? "NOTICE" : "POST");
const title = ref("");
const content = ref("");
const message = ref("");
const ready = ref(false);
const saving = ref(false);

const formTitle = computed(() => (ready.value ? TYPE_NAMES[type.value] + (id ? " 글 수정" : " 글쓰기") : "글쓰기"));
const cancelTo = computed(() => (id ? "/posts/" + id : { path: "/board", query: { type: type.value } }));

onMounted(async () => {
    try {
        if (id) {
            const post = await api("/api/v1/posts/" + encodeURIComponent(id));
            type.value = post.type;
            title.value = post.title;
            content.value = post.content;
        }
    } catch (error) {
        message.value = errorText(error);
    }
    ready.value = true;
});

async function submit() {
    saving.value = true; // 같은 요청이 두 번 전송되지 않게 한다.
    const body = { title: title.value.trim(), content: content.value.trim() };
    try {
        const saved = id
            ? await api("/api/v1/posts/" + encodeURIComponent(id), { method: "PATCH", json: body })
            : await api("/api/v1/posts", { method: "POST", json: { ...body, type: type.value } });
        notice.show(id ? "글을 수정했습니다." : "글을 등록했습니다.");
        router.push("/posts/" + saved.id);
    } catch (error) {
        message.value = errorText(error);
        saving.value = false;
    }
}
</script>

<template>
    <section class="auth-card wide member-modal">
        <header class="member-modal-header">
            <div>
                <p class="eyebrow">COMMUNITY</p>
                <h2>{{ formTitle }}</h2>
            </div>
        </header>
        <form class="member-form" :hidden="!ready" @submit.prevent="submit">
            <p class="member-form-description">작성자는 로그인한 회원 이름(<span>{{ auth.user.name }}</span>)으로 표시됩니다.</p>
            <div class="member-field">
                <label for="title">제목</label>
                <input id="title" v-model="title" type="text" maxlength="80" required placeholder="제목을 입력하세요" />
            </div>
            <div class="member-field">
                <label for="content">내용</label>
                <textarea id="content" v-model="content" rows="12" maxlength="2000" required placeholder="내용을 입력하세요"></textarea>
                <small><span>{{ content.length }}</span>/2000자</small>
            </div>
            <p class="alert-msg" role="alert">{{ message }}</p>
            <div class="member-actions">
                <RouterLink class="btn-link member-secondary" :to="cancelTo">취소</RouterLink>
                <button type="submit" class="member-primary" :disabled="saving">{{ id ? "수정" : "등록" }}</button>
            </div>
        </form>
    </section>
</template>
