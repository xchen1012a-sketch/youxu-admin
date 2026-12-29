<script lang="ts" setup>
import type { VbenFormSchema } from '@youxu/common-ui';

import type { TenantRespVO } from '#/api/system/tenant';

import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { AuthenticationLogin, Verification, z } from '@youxu/common-ui';
import { isCaptchaEnable, isTenantEnable } from '@youxu/hooks';
import { $t } from '@youxu/locales';
import { useAccessStore } from '@youxu/stores';
import { buildSocialRedirectUri, isPositiveId, parseId } from '@youxu/utils';

import {
  checkCaptcha,
  getCaptcha,
  getTenantByWebsite,
  getTenantSimpleList,
  socialAuthRedirect,
} from '#/api/core/auth';
import { useAuthStore } from '#/store';

defineOptions({ name: 'Login' });

const { query } = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const accessStore = useAccessStore();
const tenantEnable = isTenantEnable();
const captchaEnable = isCaptchaEnable();
const loginEntries = {
  showCodeLogin: import.meta.env.VITE_APP_SMS_LOGIN_ENABLE !== 'false',
  showForgetPassword: import.meta.env.VITE_APP_SMS_RESET_ENABLE !== 'false',
  showQrcodeLogin: import.meta.env.VITE_APP_QRCODE_LOGIN_ENABLE !== 'false',
  showRegister: import.meta.env.VITE_APP_REGISTER_ENABLE !== 'false',
  showThirdPartyLogin: import.meta.env.VITE_APP_SOCIAL_LOGIN_ENABLE !== 'false',
};

const loginRef = ref<InstanceType<typeof AuthenticationLogin>>();
const verifyRef = ref<InstanceType<typeof Verification>>();

const captchaType = 'blockPuzzle'; // 验证码类型：'blockPuzzle' | 'clickWord' | 'pictureWord'

const tenantList = ref<TenantRespVO[]>([]); // 租户列表
/** 获取租户列表，并默认选中 */
async function fetchTenantList() {
  if (!tenantEnable) {
    return;
  }
  try {
    const [tenants, websiteTenant] = await Promise.all([
      getTenantSimpleList(),
      getTenantByWebsite(window.location.hostname),
    ]);
    tenantList.value = tenants.filter(({ id }) => isPositiveId(id));
    const tenantId =
      tenantList.value.find(({ id }) => id === websiteTenant?.id)?.id ??
      tenantList.value.find(({ id }) => id === accessStore.tenantId)?.id ??
      tenantList.value.find(({ name }) => name === '有序')?.id ??
      tenantList.value[0]?.id ??
      null;

    // 设置选中的租户编号
    accessStore.setTenantId(tenantId);
    loginRef.value
      ?.getFormApi()
      .setFieldValue('tenantId', tenantId?.toString());
  } catch (error) {
    console.error('获取租户列表失败:', error);
  }
}

/** 处理登录 */
async function handleLogin(values: any) {
  // 如果开启验证码，则先验证验证码
  if (captchaEnable) {
    verifyRef.value?.show();
    return;
  }
  // 无验证码，直接登录
  await authStore.authLogin('username', values);
}

/** 验证码通过，执行登录 */
async function handleVerifySuccess({ captchaVerification }: any) {
  if (!loginRef.value) {
    return;
  }
  try {
    await authStore.authLogin('username', {
      ...(await loginRef.value.getFormApi().getValues()),
      captchaVerification,
    });
  } catch (error) {
    console.error('Error in handleLogin:', error);
  }
}

const redirect = query?.redirect;
/** 处理第三方登录 */
async function handleThirdLogin(type: number) {
  if (type <= 0) {
    return;
  }
  if (tenantEnable && !isPositiveId(accessStore.tenantId)) {
    await loginRef.value
      ?.getFormApi()
      .setFieldError('tenantId', '请选择有效租户');
    return;
  }
  try {
    // 计算 redirectUri
    // tricky: type、redirect 需要先 encode 一次，否则钉钉回调会丢失。配合 social-login.vue#getQueryParam() 使用
    const redirectUri = buildSocialRedirectUri(
      router.resolve('/auth/social-login').href,
      { type, redirect: (redirect as string) || '/' },
    );

    // 进行跳转
    window.location.href = await socialAuthRedirect(type, redirectUri);
  } catch (error) {
    console.error('第三方登录处理失败:', error);
  }
}

const formSchema = computed((): VbenFormSchema[] => {
  return [
    {
      component: 'VbenSelect',
      componentProps: {
        options: tenantList.value.map((item) => ({
          label: item.name,
          value: item.id.toString(),
        })),
        placeholder: $t('authentication.tenantTip'),
      },
      fieldName: 'tenantId',
      label: $t('authentication.tenant'),
      rules: z
        .string()
        .min(1, { message: $t('authentication.tenantTip') })
        .refine(isPositiveId, '请选择有效租户'),
      dependencies: {
        triggerFields: ['tenantId'],
        if: tenantEnable,
        trigger(values) {
          if (values.tenantId) {
            accessStore.setTenantId(parseId(values.tenantId) ?? null);
          }
        },
      },
    },
    {
      component: 'VbenInput',
      componentProps: {
        placeholder: $t('authentication.usernameTip'),
      },
      fieldName: 'username',
      label: $t('authentication.username'),
      rules: z
        .string()
        .min(1, { message: $t('authentication.usernameTip') })
        .default(import.meta.env.VITE_APP_DEFAULT_USERNAME),
    },
    {
      component: 'VbenInputPassword',
      componentProps: {
        placeholder: $t('authentication.passwordTip'),
      },
      fieldName: 'password',
      label: $t('authentication.password'),
      rules: z
        .string()
        .min(1, { message: $t('authentication.passwordTip') })
        .default(import.meta.env.VITE_APP_DEFAULT_PASSWORD),
    },
  ];
});

/** 初始化 */
onMounted(fetchTenantList);
</script>

<template>
  <div>
    <AuthenticationLogin
      ref="loginRef"
      v-bind="loginEntries"
      :form-schema="formSchema"
      :loading="authStore.loginLoading"
      :qr-code-login-path="
        router.resolve({ path: '/auth/qrcode-login', query }).fullPath
      "
      @submit="handleLogin"
      @third-login="handleThirdLogin"
    />
    <Verification
      ref="verifyRef"
      v-if="captchaEnable"
      :captcha-type="captchaType"
      :check-captcha-api="checkCaptcha"
      :get-captcha-api="getCaptcha"
      :img-size="{ width: '400px', height: '200px' }"
      mode="pop"
      @on-success="handleVerifySuccess"
    />
  </div>
</template>
