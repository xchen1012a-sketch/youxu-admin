import { createApp } from 'vue';

import { afterEach, expect, it, vi } from 'vitest';

import Login from './login.vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ resolve: () => ({ fullPath: '/auth/qrcode-login' }) }),
}));
vi.mock('@youxu/hooks', () => ({
  isCaptchaEnable: () => false,
  isTenantEnable: () => false,
}));
vi.mock('@youxu/stores', () => ({ useAccessStore: () => ({}) }));
vi.mock('@youxu/locales', () => ({ $t: (key: string) => key }));
vi.mock('#/store', () => ({ useAuthStore: () => ({}) }));
vi.mock('#/api/core/auth', () => ({}));
vi.mock('@youxu/common-ui', () => {
  const rule = { default: vi.fn(), min: () => rule, refine: vi.fn() };
  return {
    AuthenticationLogin: {
      props: {
        showCodeLogin: { default: true },
        showForgetPassword: { default: true },
        showQrcodeLogin: { default: true },
        showRegister: { default: true },
        showThirdPartyLogin: { default: true },
      },
      template: `<div>账号
        <span v-if="showCodeLogin">短信</span>
        <span v-if="showForgetPassword">找回</span>
        <span v-if="showQrcodeLogin">扫码</span>
        <span v-if="showRegister">注册</span>
        <span v-if="showThirdPartyLogin">社交</span>
      </div>`,
    },
    Verification: {},
    z: { string: () => rule },
  };
});

afterEach(() => vi.unstubAllEnvs());

function loginEntries() {
  const root = document.createElement('div');
  const app = createApp(Login);
  app.mount(root);
  try {
    return root.textContent?.replaceAll(/\s/g, '');
  } finally {
    app.unmount();
  }
}

it('关闭外部渠道时保留账号、扫码和注册', () => {
  vi.stubEnv('VITE_APP_SMS_LOGIN_ENABLE', 'false');
  vi.stubEnv('VITE_APP_SMS_RESET_ENABLE', 'false');
  vi.stubEnv('VITE_APP_SOCIAL_LOGIN_ENABLE', 'false');
  expect(loginEntries()).toBe('账号扫码注册');
});

it('短信登录和找回密码可单独启用', () => {
  vi.stubEnv('VITE_APP_QRCODE_LOGIN_ENABLE', 'false');
  vi.stubEnv('VITE_APP_REGISTER_ENABLE', 'false');
  vi.stubEnv('VITE_APP_SMS_RESET_ENABLE', 'false');
  expect(loginEntries()).toBe('账号短信社交');
});
