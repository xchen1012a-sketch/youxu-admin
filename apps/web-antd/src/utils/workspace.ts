import type { MenuRecordRaw } from '@youxu/types';

import { useAccessStore, useUserStore } from '@youxu/stores';

import { useLocalStorage } from '@vueuse/core';

export const defaultSubtitle = '愿今天的每件事，都井然有序';

export function useWorkspaceSubtitle() {
  return useLocalStorage(() => `${workspaceScope()}:subtitle`, '', {
    writeDefaults: false,
  });
}

export function workspaceScope() {
  const { tenantId, visitTenantId } = useAccessStore();
  const user = useUserStore().userInfo;
  const id = user?.id ?? user?.userId;
  if (!id) return '';
  return `${import.meta.env.VITE_APP_NAMESPACE || 'youxu-admin'}:workspace:${tenantId}:${id}:${visitTenantId ?? tenantId}`;
}

export function workspaceMenus() {
  const items = new Map<string, MenuRecordRaw>();
  function collect(menus: MenuRecordRaw[]) {
    for (const menu of menus) {
      if (menu.disabled || menu.show === false) continue;
      if (menu.children?.length) {
        collect(menu.children);
      } else if (
        /^\/(?!\/)[^:?#\\]+$/.test(menu.path) &&
        menu.path !== '/dashboard/workspace'
      ) {
        items.set(menu.path, menu);
      }
    }
  }
  collect(useAccessStore().accessMenus);
  return items;
}
