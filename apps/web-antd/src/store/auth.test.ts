import type { AuthRegisterReqVO } from '#/api';

import { createMemoryHistory, createRouter } from 'vue-router';

import { LOGIN_PATH } from '@youxu/constants';
import { useAccessStore, useUserStore } from '@youxu/stores';

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import { createRouterGuard } from '#/router/guard';

import { useAuthStore } from './auth';

const { permissions, push, refreshDicts, logoutApi } = vi.hoisted(() => ({
  logoutApi: vi.fn(),
  permissions: vi.fn(),
  push: vi.fn(),
  refreshDicts: vi.fn(),
}));

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push }),
}));
vi.mock('@youxu/hooks', () => ({
  isTenantEnable: () => true,
  preloadDicts: vi.fn(),
  setupDictHandler: vi.fn(),
  refreshDicts,
}));
vi.mock('@youxu/preferences', () => ({
  preferences: {
    app: { defaultHomePath: '/workspace' },
    transition: { progress: false },
  },
}));
vi.mock('ant-design-vue', () => ({
  notification: { success: vi.fn() },
  message: { loading: () => vi.fn() },
}));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('@youxu/locales', () => ({ $t: (key: string) => key }));
vi.mock('#/router/routes', () => ({
  accessRoutes: [],
  coreRouteNames: ['Login'],
}));
vi.mock('#/router/access', () => ({ generateAccess: vi.fn() }));
vi.mock('#/api/system/dict/data', () => ({ getSimpleDictDataList: vi.fn() }));
vi.mock('#/api', () => ({
  getAuthPermissionInfoApi: permissions,
  logoutApi,
  loginApi: async () => ({
    accessToken: 'provisional',
    refreshToken: 'refresh',
  }),
}));

describe('login bootstrap', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it('requires a nickname on registration', () => {
    expectTypeOf<AuthRegisterReqVO>().toMatchTypeOf<{ nickname: string }>();
  });

  it('clears failed credentials but keeps the selected tenant for retry', async () => {
    const auth = useAuthStore();
    const access = useAccessStore();
    permissions.mockRejectedValueOnce(new Error('permission lookup failed'));
    await expect(auth.authLogin('username', { tenantId: 1 })).rejects.toThrow(
      'permission lookup failed',
    );
    expect(access.accessToken).toBeNull();
    expect(access.refreshToken).toBeNull();
    expect(access.tenantId).toBe(1);
    expect(auth.loginLoading).toBe(false);
    expect(push).not.toHaveBeenCalled();
    expect(refreshDicts).not.toHaveBeenCalled();

    permissions.mockResolvedValueOnce({
      user: { homePath: '/workspace' },
      roles: ['admin'],
      menus: [],
      permissions: ['example:list'],
    });
    await auth.authLogin('username', {});
    expect(useUserStore().userRoles).toEqual(['admin']);
    expect(access.accessCodes).toEqual(['example:list']);
    expect(push).toHaveBeenCalledWith('/workspace');
    expect(refreshDicts).toHaveBeenCalledOnce();
  });

  it('discards invalid restored permissions instead of leaving a half-login', async () => {
    const access = useAccessStore();
    access.setAccessToken('restored');
    access.setRefreshToken('refresh');
    access.setAccessCodes(['previous']);
    permissions.mockResolvedValueOnce(null);
    await expect(useAuthStore().fetchUserInfo()).rejects.toThrow();
    expect(access.accessToken).toBeNull();
    expect(access.refreshToken).toBeNull();
    expect(access.accessCodes).toEqual([]);
  });

  it('recovers to login on failed permission bootstrap after page reload', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/profile', component: {} },
        { name: 'Login', path: LOGIN_PATH, component: {} },
      ],
    });
    createRouterGuard(router);
    useAccessStore().setAccessToken('restored');
    permissions.mockRejectedValueOnce(new Error('permission lookup failed'));
    await router.push('/profile');
    expect(router.currentRoute.value.path).toBe(LOGIN_PATH);
    expect(router.currentRoute.value.query.redirect).toBe(
      encodeURIComponent('/profile'),
    );
    expect(permissions).toHaveBeenCalledTimes(1);
  });

  it('invalidates local credentials before the server answers logout', async () => {
    const access = useAccessStore();
    access.setAccessToken('old');
    access.setRefreshToken('refresh');
    let finish!: () => void;
    logoutApi.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const pending = useAuthStore().logout();
    expect(logoutApi).toHaveBeenCalledWith('old');
    expect(access.accessToken).toBeNull();
    expect(access.refreshToken).toBeNull();
    access.setAccessToken('next');
    access.setRefreshToken('next-refresh');
    finish();
    await pending;
    expect(access.accessToken).toBe('next');
  });

  it('never clears the new account if an older login fails late', async () => {
    const access = useAccessStore();
    permissions.mockImplementationOnce(async () => {
      access.$reset();
      access.setAccessToken('next');
      access.setRefreshToken('next-refresh');
      throw new Error('superseded');
    });
    await expect(
      useAuthStore().authLogin('username', { tenantId: 1 }),
    ).rejects.toThrow('superseded');
    expect(access.accessToken).toBe('next');
    expect(access.refreshToken).toBe('next-refresh');
  });
});
