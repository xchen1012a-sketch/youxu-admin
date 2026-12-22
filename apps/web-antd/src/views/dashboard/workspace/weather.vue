<script lang="ts" setup>
import { computed, ref, watch } from 'vue';

import { IconifyIcon } from '@youxu/icons';

import { useStorage } from '@vueuse/core';

const props = defineProps<{ scope: string }>();
interface Weather {
  temperature: number;
  condition: string;
  low: number;
  high: number;
}
const endpoint = import.meta.env.VITE_WORKSPACE_WEATHER_URL;
const city = useStorage(`${props.scope}:city`, '');
const draft = ref('');
const editing = ref(false);
const weather = ref<Weather>();
const failed = ref(false);
const icon = computed(() => {
  const text = weather.value?.condition ?? '';
  if (text.includes('雨')) return 'lucide:cloud-rain';
  if (text.includes('雪')) return 'lucide:cloud-snow';
  return text.includes('晴') ? 'lucide:sun' : 'lucide:cloud';
});
watch(
  city,
  async (name, _, onCleanup) => {
    weather.value = undefined;
    failed.value = false;
    if (!name) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    onCleanup(() => controller.abort());
    try {
      const url = new URL(endpoint, location.href);
      if (url.origin !== location.origin) throw new Error('仅支持同源天气接口');
      url.searchParams.set('city', name);
      const res = await fetch(url.href, {
        redirect: 'error',
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('天气服务不可用');
      const data: Weather = await res.json();
      if (
        ![data.temperature, data.high, data.low].every(Number.isFinite) ||
        typeof data.condition !== 'string'
      )
        throw new Error('天气数据不完整');
      if (!controller.signal.aborted) weather.value = data;
    } catch {
      if (city.value === name) failed.value = true;
    } finally {
      clearTimeout(timer);
    }
  },
  { immediate: true },
);
</script>

<template>
  <form
    v-if="editing"
    class="actions"
    @submit.prevent="
      city = draft.trim();
      editing = false;
    "
  >
    <input
      v-model="draft"
      class="w-24"
      aria-label="城市"
      placeholder="输入城市"
      maxlength="24"
      @keydown.esc="editing = false"
    />
    <button class="action">确定</button>
    <button type="button" class="action" @click="editing = false">取消</button>
  </form>
  <button
    v-else
    class="weather"
    aria-label="设置城市"
    title="设置城市"
    @click="
      draft = city;
      editing = true;
    "
  >
    <template v-if="weather">
      <b><IconifyIcon :icon />{{ weather.temperature }}°C</b>
      {{ city }} · {{ weather.condition }}
      <small>{{ weather.low }}° ~ {{ weather.high }}°</small>
    </template>
    <template v-else>
{{
      failed ? '天气暂不可用' : city ? '正在获取天气' : '设置城市'
    }}
</template>
  </button>
</template>

<style scoped>
.weather {
  display: grid;
  max-width: 145px;
  padding-left: 20px;
  overflow-wrap: anywhere;
  border-left: 1px solid var(--line);
}

b {
  display: flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  color: hsl(var(--card-foreground));
}

svg {
  color: #df9824;
}
</style>
