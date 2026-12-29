<script lang="ts" setup>
import type { SseConfigRespVO } from '#/api/infra/sse';
import type { NoticeRespVO } from '#/api/system/notice';

import { computed, ref } from 'vue';

import { useVbenModal } from '@youxu/common-ui';

import { message, Radio, RadioGroup } from 'ant-design-vue';

import { getSseConfig } from '#/api/infra/sse';
import { pushNotice } from '#/api/system/notice';
import { $t } from '#/locales';

const PUSH_MODE_KEY = 'youxu.push.mode'; // 记住上次选择的推送方式

type PushTransport = 'SSE' | 'WEBSOCKET';

const PUSH_MODES: {
  description: string;
  label: string;
  value: PushTransport;
}[] = [
  {
    description:
      '全双工长连接，适合双向通信和在线交互，使用 ping/pong 保持连接。',
    label: 'WebSocket 推送',
    value: 'WEBSOCKET',
  },
  {
    description:
      '基于 HTTP 的服务端单向推送，适合通知类消息，EventSource 按 retry 自动重连。',
    label: 'SSE 推送',
    value: 'SSE',
  },
];

const notice = ref<NoticeRespVO>();
const transport = ref<PushTransport>();
const config = ref<SseConfigRespVO>();
const configFailed = ref(false);
let configVersion = 0;
const enabled = computed(() => ({
  SSE: config.value?.sseEnabled === true,
  WEBSOCKET: config.value?.websocketEnabled === true,
}));
const title = computed(() => `推送公告：${notice.value?.title ?? ''}`);

function resolveDefaultTransport() {
  const available = PUSH_MODES.filter((item) => enabled.value[item.value]);
  try {
    const last = localStorage.getItem(PUSH_MODE_KEY);
    return (available.find((item) => item.value === last) ?? available[0])
      ?.value;
  } catch {
    return available[0]?.value;
  }
}

const [Modal, modalApi] = useVbenModal<NoticeRespVO>({
  async onConfirm() {
    const selected = transport.value;
    if (!notice.value?.id || !selected || !enabled.value[selected]) {
      return;
    }
    modalApi.lock();
    try {
      await pushNotice(notice.value.id, selected);
      try {
        localStorage.setItem(PUSH_MODE_KEY, selected);
      } catch {
        // 浏览器禁用本地存储时，仍按实际推送结果反馈。
      }
      await modalApi.close();
      message.success($t('ui.actionMessage.operationSuccess'));
    } catch {
      // 推送失败时，错误提示由 requestClient 统一处理，保持弹窗打开以便重试
    } finally {
      modalApi.unlock();
    }
  },
  async onOpenChange(isOpen: boolean) {
    const version = ++configVersion;
    transport.value = undefined;
    config.value = undefined;
    configFailed.value = false;
    if (!isOpen) {
      notice.value = undefined;
      return;
    }
    notice.value = modalApi.getData();
    modalApi.lock();
    try {
      const current = await getSseConfig();
      if (version !== configVersion) return;
      config.value = current;
      transport.value = resolveDefaultTransport();
    } catch {
      if (version === configVersion) configFailed.value = true;
    } finally {
      if (version === configVersion) modalApi.unlock();
    }
  },
});
</script>

<template>
  <Modal :title="title" class="w-[520px]" :confirm-disabled="!transport">
    <div class="mx-4 mb-3 mt-2 text-sm text-gray-500">
      <div v-if="configFailed" role="alert">
        推送配置加载失败，请重新打开后重试。
      </div>
      <div v-else-if="config && !transport" role="alert">
        暂无可用的推送通道，请先启用 WebSocket 或 SSE。
      </div>
      <div v-else>
        推送方式只影响本次通知的接收通道，客户端需要已建立对应协议的连接。
      </div>
    </div>
    <RadioGroup v-model:value="transport" class="mx-4 flex flex-col gap-3">
      <div
        v-for="item in PUSH_MODES"
        :key="item.value"
        class="rounded-md border p-3"
        :class="[
          transport === item.value ? 'border-primary' : 'border-border',
          enabled[item.value]
            ? 'cursor-pointer'
            : 'cursor-not-allowed opacity-60',
        ]"
        @click="enabled[item.value] && (transport = item.value)"
      >
        <div class="flex items-center justify-between gap-3">
          <Radio :value="item.value" :disabled="!enabled[item.value]">
            <span class="font-medium">{{ item.label }}</span>
          </Radio>
        </div>
        <div class="ml-6 mt-1 text-xs text-gray-500">
          {{ item.description }}
        </div>
      </div>
    </RadioGroup>
  </Modal>
</template>
