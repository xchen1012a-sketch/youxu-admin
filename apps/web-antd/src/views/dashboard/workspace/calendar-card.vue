<script lang="ts" setup>
import type { Dayjs } from 'dayjs';

import { computed, ref } from 'vue';

import { IconifyIcon } from '@youxu/icons';

const props = defineProps<{ now: Dayjs }>();
const offset = ref(0);
const month = computed(() =>
  props.now.startOf('month').add(offset.value, 'month'),
);
const start = computed(() => (month.value.day() + 6) % 7);
</script>

<template>
  <section>
    <header>
      <h2><IconifyIcon icon="lucide:calendar-days" />日历</h2>
      <button class="action" @click="offset = 0">今天</button>
    </header>
    <div class="actions justify-between">
      <button class="action" aria-label="上个月" @click="offset--">
        <IconifyIcon icon="lucide:chevron-left" />
      </button>
      <strong>{{ month.format('YYYY年M月') }}</strong>
      <button class="action" aria-label="下个月" @click="offset++">
        <IconifyIcon icon="lucide:chevron-right" />
      </button>
    </div>
    <div class="days">
      <small v-for="name in '一二三四五六日'" :key="name">{{ name }}</small>
      <span v-for="n in start" :key="`blank${n}`"></span>
      <span
        v-for="day in month.daysInMonth()"
        :key="day"
        :aria-current="offset === 0 && day === now.date() ? 'date' : undefined"
        >{{ day }}</span>
    </div>
  </section>
</template>

<style scoped>
.days {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(7, 1fr);
  grid-auto-rows: minmax(28px, 1fr);
  place-items: center;
  margin-top: 6px;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}

.days :nth-child(7n),
.days :nth-child(7n - 1) {
  color: var(--secondary-text);
}

.days span[aria-current] {
  width: 28px;
  line-height: 28px;
  color: hsl(var(--primary-foreground));
  text-align: center;
  background: var(--accent-color);
  border-radius: 50%;
}
</style>
