<script lang="ts" setup>
import { computed } from 'vue';

import { Page } from '@youxu/common-ui';

import { useIntervalFn, useNow } from '@vueuse/core';
import dayjs from 'dayjs';

import { workspaceMenus, workspaceScope } from '../../../utils/workspace';
import CalendarCard from './calendar-card.vue';
import Overview from './overview.vue';
import Shortcuts from './shortcuts.vue';

const scope = computed(workspaceScope);
const menus = computed(workspaceMenus);
const clock = useNow({ scheduler: (tick) => useIntervalFn(tick, 1000) });
const minute = computed(() => Math.floor(clock.value.getTime() / 60_000));
const now = computed(() => dayjs(minute.value * 60_000));
</script>

<template>
  <Page>
    <div v-if="scope" :key="scope" class="youxu-workspace">
      <Overview :now :scope />
      <Shortcuts :menus :scope />
      <CalendarCard :now />
    </div>
  </Page>
</template>

<style lang="scss">
.youxu-workspace {
  --accent-color: hsl(var(--primary));
  --tint: hsl(var(--primary) / 8%);
  --line: hsl(var(--foreground) / 8%);
  --secondary-text: hsl(var(--foreground) / 65%);

  display: grid;
  grid-template-columns: minmax(0, 1.85fr) minmax(300px, 1fr);
  gap: 16px;
  color: hsl(var(--card-foreground));

  > section {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 20px;
    background: hsl(var(--card));
    border: 1px solid var(--line);
    border-radius: 14px;
    box-shadow: 0 3px 10px rgb(23 47 82 / 3%);
  }

  header,
  h2,
  .actions {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  header {
    justify-content: space-between;
    margin-bottom: 14px;
  }

  h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;

    svg {
      font-size: 19px;
      color: var(--accent-color);
    }
  }

  button,
  a {
    transition: color 0.18s, background 0.18s, transform 0.18s;
  }

  button {
    cursor: pointer;
  }

  button:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  .action {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    padding: 4px 8px;
    font-size: 13px;
    color: var(--accent-color);
    border-radius: 6px;

    &:hover {
      background: var(--tint);
    }
  }

  small {
    font-size: 12px;
    color: var(--secondary-text);
  }

  .empty {
    display: flex;
    flex-direction: column;
    gap: 10px;
    align-items: center;
    justify-content: center;
    font-size: 13px;
    color: var(--secondary-text);

    svg {
      font-size: 28px;
      color: var(--accent-color);
    }
  }

  input {
    min-width: 0;
    padding: 7px 10px;
    color: inherit;
    background: hsl(var(--card));
    border: 1px solid var(--line);
    border-radius: 8px;

    &:focus {
      outline: 1px solid var(--accent-color);
    }
  }
}

@media (max-width: 1000px) {
  .youxu-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 540px) {
  .youxu-workspace {
    gap: 12px;

    > section {
      padding: 16px;
    }
  }
}
</style>
