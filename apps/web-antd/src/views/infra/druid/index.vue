<!-- Druid 数据库监控页 -->
<script lang="ts" setup>
import { onMounted, ref } from 'vue';

import { IFrame, Page } from '@youxu/common-ui';

import { getConfigValueByKey } from '#/api/infra/config';

const loading = ref(true);
const src = ref(`${import.meta.env.VITE_BASE_URL}/druid/index.html`);

/** 初始化 */
onMounted(async () => {
  try {
    const data = await getConfigValueByKey('url.druid');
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

    <IFrame v-if="!loading" v-loading="loading" :src="src" />
  </Page>
</template>
