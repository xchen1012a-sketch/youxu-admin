<script lang="ts" setup>
import type { NotifyMessageRespVO } from '#/api/system/notify/message';

import { ref } from 'vue';

import { useVbenModal } from '@youxu/common-ui';

import { useDescription } from '#/components/description';

import { useDetailSchema } from '../data';

const detailData = ref<NotifyMessageRespVO>();

const [Descriptions] = useDescription({
  bordered: true,
  column: 1,
  schema: useDetailSchema(),
});

const [Modal, modalApi] = useVbenModal<NotifyMessageRespVO>({
  onOpenChange(isOpen: boolean) {
    if (!isOpen) {
      detailData.value = undefined;
      return;
    }
    // 已读列表或标记已读后获取的最新详情
    const data = modalApi.getData();
    if (!data?.id) {
      return;
    }
    detailData.value = data;
  },
});
</script>

<template>
  <Modal
    title="站内信详情"
    class="w-1/3"
    :show-cancel-button="false"
    :show-confirm-button="false"
  >
    <Descriptions :data="detailData" />
  </Modal>
</template>
