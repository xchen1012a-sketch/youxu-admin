import type { App } from 'vue';

import { createApp, nextTick } from 'vue';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import PushForm from './push-form.vue';

interface Handlers {
  onConfirm: () => Promise<void>;
  onOpenChange: (open: boolean) => Promise<void>;
}

const { api, getSseConfig, pushNotice } = vi.hoisted(() => ({
  api: {
    close: vi.fn(),
    getData: () => ({ id: 9, title: '公告' }),
    lock: vi.fn(),
    unlock: vi.fn(),
  },
  getSseConfig: vi.fn(),
  pushNotice: vi.fn(),
}));
let handlers: Handlers;
vi.mock('@youxu/common-ui', () => ({
  useVbenModal: (options: Handlers) => {
    handlers = options;
    return [
      {
        props: ['confirmDisabled'],
        template:
          '<div><slot /><button :disabled="confirmDisabled">推送</button></div>',
      },
      api,
    ];
  },
}));
vi.mock('#/locales', () => ({ $t: (key: string) => key }));
vi.mock('#/api/infra/sse', () => ({ getSseConfig }));
vi.mock('#/api/system/notice', () => ({ pushNotice }));
vi.mock('ant-design-vue', async (original) => ({
  ...(await original<typeof import('ant-design-vue')>()),
  message: { success: vi.fn() },
}));

let app: App;
let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  app = createApp(PushForm);
  app.mount(host);
});
afterEach(() => {
  app.unmount();
  localStorage.removeItem('youxu.push.mode');
  vi.clearAllMocks();
});

it('上次通道关闭时改选可用通道，点击已关闭通道的卡片也不会切回', async () => {
  localStorage.setItem('youxu.push.mode', 'SSE');
  getSseConfig.mockResolvedValueOnce({
    sseEnabled: false,
    websocketEnabled: true,
  });
  await handlers.onOpenChange(true);
  await nextTick();
  const radios = host.querySelectorAll('input');
  expect(radios[0]?.checked).toBe(true);
  expect(radios[1]?.disabled).toBe(true);
  const disabledCard = [...host.querySelectorAll('span')].find(
    (el) => el.textContent === 'SSE 推送',
  );
  expect(disabledCard).toBeDefined();
  disabledCard?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await handlers.onConfirm();
  expect(pushNotice).toHaveBeenCalledWith(9, 'WEBSOCKET');
  expect(api.close).toHaveBeenCalledOnce();
});

it('两个通道均关闭时禁止推送', async () => {
  getSseConfig.mockResolvedValueOnce({
    sseEnabled: false,
    websocketEnabled: false,
  });
  await handlers.onOpenChange(true);
  await nextTick();
  expect(host.textContent).toContain('暂无可用的推送通道');
  expect(host.querySelector('button')?.disabled).toBe(true);
  await handlers.onConfirm();
  expect(pushNotice).not.toHaveBeenCalled();
});

it('重新打开时若配置加载失败，不复用上一次选择', async () => {
  getSseConfig.mockResolvedValueOnce({
    sseEnabled: true,
    websocketEnabled: false,
  });
  await handlers.onOpenChange(true);
  await handlers.onOpenChange(false);
  getSseConfig.mockRejectedValueOnce(new Error('offline'));
  await handlers.onOpenChange(true);
  await nextTick();
  expect(host.textContent).toContain('推送配置加载失败');
  await handlers.onConfirm();
  expect(pushNotice).not.toHaveBeenCalled();
});

it('推送接口失败时不保存偏好或关闭弹窗', async () => {
  getSseConfig.mockResolvedValueOnce({
    sseEnabled: true,
    websocketEnabled: false,
  });
  pushNotice.mockRejectedValueOnce(new Error('disabled'));
  await handlers.onOpenChange(true);
  await handlers.onConfirm();
  expect(pushNotice).toHaveBeenCalledWith(9, 'SSE');
  expect(api.close).not.toHaveBeenCalled();
  expect(localStorage.getItem('youxu.push.mode')).toBeNull();
});

it('重新打开弹窗后忽略上次延迟返回的配置', async () => {
  let finish!: () => void;
  getSseConfig.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () => resolve({ sseEnabled: true, websocketEnabled: false });
    }),
  );
  const first = handlers.onOpenChange(true);
  await handlers.onOpenChange(false);
  getSseConfig.mockResolvedValueOnce({
    sseEnabled: false,
    websocketEnabled: true,
  });
  await handlers.onOpenChange(true);
  finish();
  await first;
  await handlers.onConfirm();
  expect(pushNotice).toHaveBeenCalledWith(9, 'WEBSOCKET');
});
