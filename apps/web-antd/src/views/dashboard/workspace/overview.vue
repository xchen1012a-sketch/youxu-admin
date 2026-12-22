<script lang="ts" setup>
import type { Dayjs } from 'dayjs';

import { computed, onMounted, ref } from 'vue';

import { IconifyIcon } from '@youxu/icons';
import { preferences } from '@youxu/preferences';
import { useAccessStore, useUserStore } from '@youxu/stores';

import { getTenantSimpleList } from '#/api/core/auth';

import { defaultSubtitle, useWorkspaceSubtitle } from '../../../utils/workspace';
import Weather from './weather.vue';

const props = defineProps<{ now: Dayjs; scope: string }>();

const subtitle = useWorkspaceSubtitle();

const weatherEnabled = Boolean(import.meta.env.VITE_WORKSPACE_WEATHER_URL);
const user = useUserStore();
const access = useAccessStore();
const tenant = ref('');
const tenantId = access.visitTenantId ?? access.tenantId;
onMounted(async () => {
  if (!tenantId) return;
  try {
    const tenants = await getTenantSimpleList();
    tenant.value = tenants.find((item) => item.id === tenantId)?.name ?? '';
  } catch {
    tenant.value = '';
  }
});
const greeting = computed(() => {
  const hour = props.now.hour();
  if (hour < 5 || hour >= 23) return '夜深了';
  if (hour < 9) return '早上好';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
});
</script>

<template>
  <section class="overview">
    <div class="identity">
      <RouterLink to="/profile" class="portrait" aria-label="个人中心">
        <img
          :src="user.userInfo?.avatar || preferences.app.defaultAvatar"
          alt="用户头像"
        />
      </RouterLink>
      <div class="min-w-0">
        <h1>{{ greeting }}，{{ user.userInfo?.nickname || user.userInfo?.username }}</h1>
        <p>{{ subtitle.trim() || defaultSubtitle }}</p>
        <small v-if="tenant" class="inline-flex items-center gap-1">
          <IconifyIcon icon="lucide:building-2" />{{ tenant }}
        </small>
      </div>
    </div>
    <div class="clock">
      <div>
        <strong>{{ now.format('HH:mm') }}</strong>
        {{ now.format('M月D日') }} 星期{{ '日一二三四五六'[now.day()] }}
      </div>
      <Weather v-if="weatherEnabled" :scope />
    </div>
  </section>
</template>

<style scoped>
.youxu-workspace .overview {
  flex-flow: row wrap;
  grid-column: 1 / -1;
  gap: 22px;
  align-items: center;
  justify-content: space-between;
  padding: 26px 32px;
  background:
    radial-gradient(
      circle at 86% 140%,
      transparent 155px,
      hsl(var(--primary) / 7%) 156px,
      transparent 158px 186px,
      hsl(var(--primary) / 6%) 187px,
      transparent 189px
    ),
    linear-gradient(105deg, var(--tint), transparent 48%, var(--tint)),
    hsl(var(--card));
}

.identity,
.clock {
  display: flex;
  gap: 22px;
  align-items: center;
  min-width: 0;
}

.portrait {
  flex: none;
  padding: 3px;
  background: white;
  border-radius: 50%;
  box-shadow:
    0 0 0 2px hsl(var(--primary) / 25%),
    0 6px 18px hsl(var(--primary) / 16%);
}

.portrait:hover {
  box-shadow: 0 0 0 3px hsl(var(--primary) / 45%);
  transform: scale(1.04);
}

img {
  width: 80px;
  height: 80px;
  object-fit: cover;
  border-radius: 50%;
}

h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

p {
  max-width: 36em;
  margin: 4px 0 10px;
  color: var(--secondary-text);
  overflow-wrap: anywhere;
}

.clock {
  flex-wrap: wrap;
  color: var(--secondary-text);
  text-align: center;
}

strong {
  display: block;
  font-size: 36px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
  color: hsl(var(--card-foreground));
}

@media (max-width: 740px) {
  .youxu-workspace .overview {
    padding: 20px;
  }

  img {
    width: 60px;
    height: 60px;
  }

  h1 {
    font-size: 19px;
  }

  .identity {
    gap: 14px;
  }

  .clock {
    justify-content: center;
    width: 100%;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }

  strong {
    font-size: 28px;
  }
}
</style>
