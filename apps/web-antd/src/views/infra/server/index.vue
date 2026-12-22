<!-- 服务监控页 -->
<script setup lang="ts">
import { onMounted, ref } from 'vue';

import { IFrame, Page } from '@youxu/common-ui';

import { getConfigValueByKey } from '#/api/infra/config';

const loading = ref(true);
const src = ref(`${import.meta.env.VITE_BASE_URL}/admin/applications`);

/** 初始化 */
onMounted(async () => {
  try {
    // 友情提示：如果访问出现 404 问题：


    const data = await getConfigValueByKey('url.spring-boot-admin');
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
