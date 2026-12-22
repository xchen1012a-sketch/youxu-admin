<!-- SkyWalking 链路追踪页 -->
<script setup lang="ts">
import { onMounted, ref } from 'vue';

import { IFrame, Page } from '@youxu/common-ui';

import { getConfigValueByKey } from '#/api/infra/config';

const loading = ref(true);
const src = ref('');

/** 初始化 */
onMounted(async () => {
  try {
    const data = await getConfigValueByKey('url.skywalking');
    if (data && data.length > 0) {
      src.value = data;
    }
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <Page auto-content-height>

    <p v-if="!loading && !src">请先配置链路追踪地址（url.skywalking）</p>
    <IFrame v-if="src" :src="src" />
  </Page>
</template>
