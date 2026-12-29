import { afterEach, expect, it, vi } from 'vitest';

import { useAppConfig } from './use-app-config';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('生产使用打包时注入的 Youxu 配置，开发使用当前环境', () => {
  vi.stubGlobal('_YOUXU_ADMIN_APP_CONF_', {
    VITE_GLOB_API_URL: '/production-api',
  });
  const env = { VITE_GLOB_API_URL: '/development-api' };
  expect(useAppConfig(env, true).apiURL).toBe('/production-api');
  expect(useAppConfig(env, false).apiURL).toBe('/development-api');
});
