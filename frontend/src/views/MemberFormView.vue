<script setup>
// 회원정보 수정 (/me/edit = 내 정보, /members/3/edit = 관리자가 다른 회원 수정)
import { onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { api, errorText } from "@/api/client";
import { useAuthStore } from "@/stores/auth";
import { useNoticeStore } from "@/stores/notice";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const notice = useNoticeStore();

const id = route.params.id || String(auth.user.id);
const detailTo = id === String(auth.user.id) ? "/me" : "/members/" + id;

const member = ref(null);
const name = ref("");
const role = ref("USER");
const message = ref("");
const saving = ref(false);

onMounted(async () => {
    try {
        member.value = await api("/api/v1/members/" + encodeURIComponent(id));
        name.value = member.value.name;
        role.value = member.value.role;
    } catch (error) {
        message.value = errorText(error);
    }
});

async function submit() {
    const target = member.value;
    saving.value = true;
    try {
        await api("/api/v1/members/" + target.id, { method: "PATCH", json: { name: name.value.trim() } });
        if (auth.isAdmin && role.value !== target.role) {
            await api("/api/v1/members/" + target.id + "/role", { method: "PATCH", json: { role: role.value } });
        }
        if (target.id === auth.user.id) await auth.refreshMe();
        notice.show("회원 정보를 수정했습니다.");
        router.push(detailTo);
    } catch (error) {
        message.value = errorText(error);
        saving.value = false;
    }
}
</script>

<template>
    <section class="auth-card member-modal">
        <header class="member-modal-header">
            <div>
                <p class="eyebrow">MEMBER</p>
                <h2>회원정보 수정</h2>
            </div>
        </header>
        <form class="member-form" :hidden="!member" @submit.prevent="submit">
            <div class="member-field">
                <label for="name">이름</label>
                <input id="name" v-model="name" type="text" maxlength="50" required />
            </div>
            <div class="member-field">
                <label for="email">이메일</label>
                <input id="email" type="email" :value="member ? member.email : ''" readonly />
            </div>
            <p class="member-form-description">비밀번호·이메일은 회원 정보 화면의 "비밀번호·이메일 변경"(Keycloak 계정 관리)에서 바꿉니다.</p>
            <div class="member-field" :hidden="!auth.isAdmin">
                <label for="role">권한 (관리자만 변경)</label>
                <select id="role" v-model="role">
                    <option value="USER">USER</option>
                    <option value="ADMIN">ADMIN</option>
                </select>
            </div>
            <p class="alert-msg" role="alert">{{ message }}</p>
            <div class="member-actions">
                <RouterLink class="btn-link member-secondary" :to="detailTo">취소</RouterLink>
                <button type="submit" class="member-primary" :disabled="saving">수정</button>
            </div>
        </form>
        <p v-if="!member" class="alert-msg" role="alert">{{ message }}</p>
    </section>
</template>
