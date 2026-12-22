import type { App } from 'vue';

import { createApp, nextTick, reactive } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Workspace from './src/views/dashboard/workspace/index.vue';

const user = reactive({
  userInfo: { id: 10, nickname: '小林', avatar: '' },
  userRoles: ['super_admin'],
});
const menus = [
  { name: '用户管理', path: '/system/user' },
  { name: '角色管理', path: '/system/role' },
  { name: '禁止', path: '/system/private', disabled: true },
  { name: '隐藏', path: '/system/hidden', show: false },
  { name: '外部', path: 'https://example.org' },
];
const access = reactive({
  tenantId: 1,
  visitTenantId: null as null | number,
  accessMenus: [{ name: '系统管理', path: '/system', children: [...menus] }],
});
vi.mock('@youxu/stores', () => ({
  useUserStore: () => user,
  useAccessStore: () => access,
}));
vi.mock('@youxu/preferences', () => ({
  preferences: { app: { defaultAvatar: '/default.png' } },
}));
vi.mock('@youxu/common-ui', () => ({
  Page: { template: '<main><slot /></main>' },
}));
vi.mock('@youxu/icons', () => ({ IconifyIcon: { template: '<i />' } }));
vi.mock('#/api/core/auth', () => ({
  getTenantSimpleList: async () => [
    { id: 1, name: '一号租户' },
    { id: 2, name: '二号租户' },
  ],
}));
let app: App;
const root = document.createElement('div');
const get = (selector: string) => {
  const el = root.querySelector<HTMLElement>(selector);
  expect(el, selector).not.toBeNull();
  return el!;
};
async function click(label: string) {
  const button = [...root.querySelectorAll('button')].find(
    (el) =>
      el.textContent?.trim() === label ||
      el.getAttribute('aria-label') === label,
  );
  expect(button, label).toBeDefined();
  button!.click();
  await nextTick();
}
async function fill(label: string, value: string) {
  const el = get(`[aria-label="${label}"]`) as HTMLInputElement;
  el.value = value;
  el.dispatchEvent(new Event('input'));
  await nextTick();
}
async function mount() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      '/',
      '/profile',
      '/system/user',
      '/system/role',
      '/system/notify-message',
    ].map((path) => ({
      path,
      name: path.endsWith('message') ? 'MyNotifyMessage' : path,
      component: {},
    })),
  });
  await router.push('/');
  app = createApp(Workspace).use(router);
  app.mount(root);
  await nextTick();
  await nextTick();
}
beforeEach(() => {
  document.body.append(root);
  localStorage.clear();
  user.userInfo.id = 10;
  access.visitTenantId = null;
  access.accessMenus[0]!.children = [...menus];
  vi.setSystemTime(new Date(2026, 11, 22, 14, 36));
});
afterEach(() => {
  app?.unmount();
  root.remove();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('显示本地时间、问候和真实租户，未配置天气不发起定位或天气请求', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await mount();
  expect(root.textContent).toContain('下午好，小林');
  expect(root.textContent).toContain('14:36');
  expect(root.textContent).toContain('一号租户');
  expect(get('a[href="/profile"] img').getAttribute('src')).toBe(
    '/default.png',
  );
  expect(fetch).not.toHaveBeenCalled();
});
it('精简工作台仅展示个人概览、快捷入口与日历', async () => {
  await mount();
  expect([...root.querySelectorAll('h2')].map((el) => el.textContent?.trim())).toEqual(['快捷入口', '日历']);
  expect(root.querySelectorAll('section')).toHaveLength(3);
});
it.each([6, 10, 13, 16, 20, 23])('在 %i 时仍显示固定副标题', async (hour) => {
  vi.setSystemTime(new Date(2026, 11, 22, hour));
  await mount();
  expect(get('section p').textContent).toBe('愿今天的每件事，都井然有序');
});

it('个人概览保留租户但不再重复显示角色', async () => {
  await mount();
  expect(get('section').textContent).toContain('一号租户');
  expect(get('section').textContent).not.toContain('超级管理员');
});

vi.mock('@youxu/hooks', () => ({ getIntDictOptions: () => [] }));
vi.mock('@youxu/locales', () => ({ $t: (key: string) => key }));
vi.mock('#/api/system/user/profile', () => ({ updateUserProfile: vi.fn() }));
vi.mock('#/adapter/form', () => ({
  useVbenForm: () => [() => null, {}],
  z: { number: vi.fn(), string: () => ({ email: vi.fn() }) },
}));

it('个人中心可修改工作台副标题，按用户和租户隔离，清空恢复默认', async () => {
  const { default: BaseInfo } = await import('./src/views/_core/profile/modules/base-info.vue');
  await mount();
  const target = document.createElement('div');
  root.append(target);
  const profile = createApp(BaseInfo);
  profile.mount(target);
  try {
    await fill('工作台副标题', '  今天先做最重要的事  ');
    expect(get('section p').textContent).toBe('今天先做最重要的事');
    access.visitTenantId = 2;
    await nextTick();
    expect(get('section p').textContent).toBe('愿今天的每件事，都井然有序');
    access.visitTenantId = null;
    user.userInfo.id = 11;
    await nextTick();
    expect(get('section p').textContent).toBe('愿今天的每件事，都井然有序');
    user.userInfo.id = 10;
    await nextTick();
    expect(get('section p').textContent).toBe('今天先做最重要的事');
    await fill('工作台副标题', '');
    expect(get('section p').textContent).toBe('愿今天的每件事，都井然有序');
  } finally {
    profile.unmount();
  }
});

it('日历跨年切换并回到今天', async () => {
  await mount();
  await click('下个月');
  expect(root.textContent).toContain('2027年1月');
  await click('今天');
  expect(get('[aria-current="date"]').textContent).toBe('22');
});
it('快捷入口只能从可用菜单添加，移除后持久化并响应撤权', async () => {
  await mount();
  get('a[href="/system/user"]');
  await click('编辑快捷入口');
  expect(root.textContent).not.toMatch(/禁止|隐藏|外部/);
  await click('移除用户管理');
  await click('完成');
  app.unmount();
  await mount();
  expect(root.textContent).not.toContain('用户管理');
  get('a[href="/system/role"]');
  access.accessMenus[0]!.children = [];
  await nextTick();
  expect(root.textContent).not.toContain('角色管理');
});
it('快捷入口偏好不跨访问租户或用户，切回后恢复', async () => {
  await mount();
  await click('编辑快捷入口');
  await click('移除用户管理');
  await click('完成');
  access.visitTenantId = 2;
  await nextTick();
  get('a[href="/system/user"]');
  access.visitTenantId = null;
  user.userInfo.id = 11;
  await nextTick();
  get('a[href="/system/user"]');
  user.userInfo.id = 10;
  await nextTick();
  expect(root.textContent).not.toContain('用户管理');
});
it('配置同源天气接口后手动选择城市', async () => {
  vi.stubEnv('VITE_WORKSPACE_WEATHER_URL', '/weather');
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json({
      city: new URL(url, location.href).searchParams.get('city'),
      temperature: 19,
      condition: '晴',
      low: 12,
      high: 23,
    }),
  );
  await mount();
  await click('设置城市');
  await fill('城市', '杭州');
  await click('确定');
  await vi.waitFor(() => expect(root.textContent).toContain('19°C'));
  expect(root.textContent).toContain('杭州');
});
