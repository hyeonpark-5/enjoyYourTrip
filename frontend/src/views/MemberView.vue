<script setup>
// 회원 정보 (/me = 내 정보, /members/3 = 관리자가 보는 다른 회원)
import { computed, onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api, errorText } from "@/api/client";
import { useAuthStore } from "@/stores/auth";
import { useNoticeStore } from "@/stores/notice";
import { formatDate } from "@/utils/format";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const notice = useNoticeStore();
const id = route.params.id;

const member = ref(null);
const message = ref("");
const isSelf = computed(() => Boolean(member.value) && member.value.id === auth.user.id);
const editTo = computed(() => (isSelf.value ? "/me/edit" : "/members/" + member.value.id + "/edit"));

async function remove() {
    const target = member.value;
    const self = isSelf.value;
    const question = self ? "정말 탈퇴하시겠습니까? 작성한 글은 남습니다." : target.name + " 회원을 탈퇴시킬까요?";
    if (!confirm(question)) return;
    try {
        await api("/api/v1/members/" + target.id, { method: "DELETE" });
        if (self) {
            await auth.logout(); // Keycloak 로그아웃 후 메인으로 돌아간다.
        } else {
            notice.show(target.name + " 회원을 탈퇴시켰습니다.");
            router.push(auth.isAdmin ? "/members" : "/");
        }
    } catch (error) {
        message.value = errorText(error);
    }
}

onMounted(async () => {
    try {
        member.value = await api(id ? "/api/v1/members/" + encodeURIComponent(id) : "/api/v1/members/me");
    } catch (error) {
        message.value = errorText(error);
    }
});
</script>

<template>
    <section class="auth-card member-modal">
        <header class="member-modal-header">
            <div>
                <p class="eyebrow">MEMBER</p>
                <h2>회원 정보</h2>
            </div>
        </header>
        <div class="member-profile" :hidden="!member">
            <template v-if="member">
                <div class="member-avatar" aria-hidden="true">{{ member.name.slice(0, 1) }}</div>
                <div>
                    <strong>{{ member.name }}</strong>
                    <span>{{ member.email }}</span>
                </div>
                <dl>
                    <div><dt>회원번호</dt><dd>{{ member.id }}</dd></div>
                    <div><dt>이메일</dt><dd>{{ member.email }}</dd></div>
                    <div><dt>권한</dt><dd>{{ member.role }}</dd></div>
                    <div><dt>가입일</dt><dd>{{ formatDate(member.createdAt) }}</dd></div>
                </dl>
                <div class="member-actions">
                    <!-- 비밀번호·이메일은 Keycloak 계정 관리 화면에서 바꾼다 (본인만). -->
                    <button type="button" class="member-secondary" :hidden="!isSelf" @click="auth.accountManagement()">비밀번호·이메일 변경</button>
                    <RouterLink class="btn-link member-primary" :to="editTo">이름 수정</RouterLink>
                    <button type="button" class="member-danger" @click="remove">탈퇴</button>
                </div>
            </template>
        </div>
        <p class="alert-msg" role="alert">{{ message }}</p>
    </section>
</template>
