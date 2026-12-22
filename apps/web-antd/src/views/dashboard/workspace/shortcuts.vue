<script lang="ts" setup>
import type { MenuRecordRaw } from '@youxu/types';

import { computed, ref } from 'vue';

import { IconifyIcon } from '@youxu/icons';

import { useLocalStorage } from '@vueuse/core';
import { message } from 'ant-design-vue';
import Draggable from 'vuedraggable';

const props = defineProps<{
  menus: Map<string, MenuRecordRaw>;
  scope: string;
}>();
const editing = ref(false);
const defaults = [
  '/system/user',
  '/system/role',
  '/system/menu',
  '/infra/config',
  '/infra/file/file',
  '/infra/codegen',
  '/system/log/operate-log',
];
const preferences = useLocalStorage<{ paths?: string[] }>(
  `${props.scope}:links`,
  {},
  {
    writeDefaults: false,
    onError: () => message.warning('快捷入口无法保存到本机'),
  },
);
const selected = computed({
  get() {
    const saved = preferences.value?.paths;
    const paths = Array.isArray(saved)
      ? saved
      : new Set([...defaults, ...props.menus.keys()]);
    return [...paths]
      .flatMap((path) => {
        const menu = props.menus.get(path);
        return menu ? [menu] : [];
      })
      .slice(0, 8 - Number(!saved));
  },
  set(items: MenuRecordRaw[]) {
    preferences.value = { paths: items.map((menu) => menu.path) };
  },
});
const available = computed(() =>
  [...props.menus.values()].filter((menu) => !selected.value.includes(menu)),
);
</script>

<template>
  <section>
    <header>
      <h2><IconifyIcon icon="lucide:layout-grid" />快捷入口</h2>
      <button class="action" @click="editing = !editing">
        <IconifyIcon :icon="editing ? 'lucide:check' : 'lucide:settings-2'" />
        {{ editing ? '完成' : '编辑快捷入口' }}
      </button>
    </header>
    <template v-if="editing">
      <small>拖动调整顺序，点击移除（{{ selected.length }}/8）</small>
      <Draggable
        v-model="selected"
        item-key="path"
        class="choices"
        :animation="160"
      >
        <template #item="{ element }">
          <button
            class="action"
            :aria-label="`移除${element.name}`"
            @click="
              selected = selected.filter((item) => item.path !== element.path)
            "
          >
            <IconifyIcon icon="lucide:grip-vertical" />{{ element.name
            }}<IconifyIcon icon="lucide:x" />
          </button>
        </template>
      </Draggable>
      <small>{{
        available.length ? '可添加的菜单' : '没有更多可添加的菜单'
      }}</small>
      <div class="choices overflow-y-auto">
        <button
          v-for="item in available"
          :key="item.path"
          class="action"
          :disabled="selected.length >= 8"
          @click="selected = [...selected, item]"
        >
          <IconifyIcon icon="lucide:plus" />{{ item.name }}
        </button>
      </div>
    </template>
    <div v-else class="tiles">
      <RouterLink
        v-for="item in selected"
        :key="item.path"
        :to="{ path: item.path, query: item.query }"
      >
        <span><IconifyIcon
            :icon="
              typeof item.icon === 'string' ? item.icon : 'lucide:layout-grid'
            "
        /></span>
        {{ item.name }}
      </RouterLink>
      <button
        v-if="selected.length < 8 && available.length"
        @click="editing = true"
      >
        <span><IconifyIcon icon="lucide:plus" /></span>添加入口
      </button>
      <div v-if="!menus.size" class="empty col-span-full">
        <IconifyIcon icon="lucide:layout-grid" />暂无可用菜单
      </div>
    </div>
  </section>
</template>

<style scoped>
.tiles {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-auto-rows: minmax(100px, 1fr);
  gap: 8px;
}

.tiles a,
.tiles button {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: center;
  justify-content: center;
  text-align: center;
  overflow-wrap: anywhere;
  border-radius: 12px;
}

.tiles a:hover,
.tiles button:hover {
  color: var(--accent-color);
  background: var(--tint);
  transform: translateY(-2px);
}

.tiles span {
  display: grid;
  place-items: center;
  width: 50px;
  height: 50px;
  font-size: 24px;
  color: var(--tone, var(--accent-color));
  background: color-mix(in srgb, currentcolor 11%, transparent);
  border-radius: 15px;
}

a:nth-child(2) {
  --tone: #9064db;
}

a:nth-child(3) {
  --tone: #e18a22;
}

a:nth-child(4) {
  --tone: #22a676;
}

a:nth-child(5) {
  --tone: #13a0b6;
}

a:nth-child(6) {
  --tone: #6976dc;
}

a:nth-child(7) {
  --tone: #df6294;
}

.tiles button span {
  background: none;
  border: 1px dashed currentcolor;
}

.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 10px 0;
}

.choices:last-child {
  max-height: 180px;
}

.choices button {
  background: var(--tint);
}

@media (max-width: 540px) {
  .tiles {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    font-size: 13px;
  }
}
</style>
