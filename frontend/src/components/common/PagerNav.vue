<script setup>
// 페이지 번호 (10개 단위 묶음, page는 0부터)
import { computed } from "vue";

const props = defineProps({
    page: { type: Number, required: true },
    totalPages: { type: Number, required: true }
});
const emit = defineEmits(["select"]);

const items = computed(() => {
    if (!props.totalPages) return [];
    const groupStart = Math.floor(props.page / 10) * 10;
    const groupEnd = Math.min(groupStart + 9, props.totalPages - 1);
    const list = [];
    if (groupStart > 0) list.push({ label: "이전", target: groupStart - 1 });
    for (let i = groupStart; i <= groupEnd; i++) list.push({ label: String(i + 1), target: i, active: i === props.page });
    if (groupEnd < props.totalPages - 1) list.push({ label: "다음", target: groupEnd + 1 });
    return list;
});
</script>

<template>
    <nav aria-label="페이지 이동">
        <ul class="pager">
            <li v-for="item in items" :key="item.label" :class="{ active: item.active }">
                <a href="#" @click.prevent="emit('select', item.target)">{{ item.label }}</a>
            </li>
        </ul>
    </nav>
</template>
