<script setup>
import { onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import { api } from "@/api/client";
import { useNoticeStore } from "@/stores/notice";
import { formatBudget, formatDistance } from "@/utils/format";

const notice = useNoticeStore();
const plans = ref(null);

async function load() {
    try {
        plans.value = await api("/api/v1/plans");
    } catch (error) {
        notice.show(error.message, "error");
    }
}

async function deletePlan(plan) {
    if (!confirm("“" + plan.name + "” 여행 계획을 삭제할까요?")) return;
    try {
        await api("/api/v1/plans/" + plan.id, { method: "DELETE" });
        await load();
        notice.show("“" + plan.name + "” 계획을 삭제했습니다.");
    } catch (error) {
        notice.show(error.message, "error");
    }
}

onMounted(load);
</script>

<template>
    <div class="page-head">
        <p class="eyebrow">TRIP PLANNER</p>
        <h1>나만의 여행 계획</h1>
        <p>관광지를 찾아 경로에 담고, 일정과 예상 경비를 한 번에 정리해 보세요.</p>
    </div>
    <section class="feature-card saved-plan-card" aria-labelledby="saved-plan-title">
        <div class="feature-card-heading">
            <div><span>SAVED</span><h2 id="saved-plan-title">저장한 여행 계획</h2></div>
            <RouterLink class="btn-link member-primary" to="/plans/new">+ 새 여행 계획 만들기</RouterLink>
        </div>
        <div class="saved-plan-list">
            <template v-if="plans">
                <article v-for="plan in plans" :key="plan.id" class="saved-plan-item">
                    <div class="saved-plan-top">
                        <strong>{{ plan.name }}</strong>
                        <span class="filter-chip">{{ plan.startDate }} ~ {{ plan.endDate }}</span>
                    </div>
                    <p>{{ plan.stopCount }}곳 · 직선거리 {{ formatDistance(plan.distanceKm) }} · {{ formatBudget(plan.budget) }}</p>
                    <p class="saved-plan-route">{{ plan.routeSummary }}</p>
                    <div class="saved-plan-actions">
                        <RouterLink class="text-action" :to="'/plans/' + plan.id + '/edit'">수정</RouterLink>
                        <button type="button" class="text-action" @click="deletePlan(plan)">삭제</button>
                    </div>
                </article>
                <p v-if="!plans.length" class="data-status">아직 저장한 여행 계획이 없습니다. 위의 "새 여행 계획 만들기"로 첫 계획을 만들어 보세요.</p>
            </template>
        </div>
    </section>
</template>
