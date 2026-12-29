import { createApp, h, nextTick } from 'vue';

import { expect, it, vi } from 'vitest';

import QrcodeLogin from './qrcode-login.vue';

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@youxu/locales', () => ({ $t: (key: string) => key }));
vi.mock('@youxu-core/shadcn-ui', () => ({
  VbenButton: { template: '<button><slot /></button>' },
}));

it('未收到登录票据时不展示预置二维码，应用可传入自己的登录码', async () => {
  for (const ready of [false, true]) {
    const root = document.createElement('div');
    const slots = ready
      ? { qrcode: () => h('img', { alt: '登录票据' }) }
      : {};
    const app = createApp(() => h(QrcodeLogin, {}, slots));
    app.mount(root);
    try {
      await nextTick();
      expect(root.querySelectorAll('img')).toHaveLength(ready ? 1 : 0);
      if (ready) expect(root.querySelector('img')?.alt).toBe('登录票据');
    } finally {
      app.unmount();
    }
  }
});
