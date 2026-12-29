import type { Recordable, UserInfo } from '@youxu/types';

import type {
  AuthLoginRespVO,
  AuthRegisterReqVO,
  AuthSmsLoginReqVO,
  AuthSocialLoginReqVO,
} from '#/api';

import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { LOGIN_PATH } from '@youxu/constants';
import { isTenantEnable, refreshDicts } from '@youxu/hooks';
import { preferences } from '@youxu/preferences';
import {
  resetAllStores,
  useAccessStore,
  useDictStore,
  useUserStore,
} from '@youxu/stores';
import { isPositiveId, parseId } from '@youxu/utils';

import { notification } from 'ant-design-vue';
import { defineStore } from 'pinia';

import {
  getAuthPermissionInfoApi,
  loginApi,
  logoutApi,
  register,
  smsLogin,
  socialLogin,
} from '#/api';
import { $t } from '#/locales';

export const useAuthStore = defineStore('auth', () => {
  const accessStore = useAccessStore();
  const userStore = useUserStore();
  const router = useRouter();

  const loginLoading = ref(false);

  /**
   * 异步处理登录操作
   * Asynchronously handle the login process
   * @param type 登录类型
   * @param params 登录表单数据
   * @param onSuccess 登录成功后的回调函数
   */
  async function authLogin(
    type: 'mobile' | 'register' | 'social' | 'username',
    params: Recordable<any>,
    onSuccess?: () => Promise<void> | void,
  ) {
    if (isTenantEnable()) {
      const tenantId = parseId(params.tenantId ?? accessStore.tenantId);
      if (!isPositiveId(tenantId)) {
        accessStore.setTenantId(null);
        notification.warning({ message: '请选择有效租户' });
        return {
          userInfo: null,
        };
      }
      accessStore.setTenantId(tenantId);
    }
    // 异步处理用户登录操作并获取 accessToken
    let userInfo: null | UserInfo = null;
    try {
      let loginResult: AuthLoginRespVO;
      loginLoading.value = true;
      switch (type) {
        case 'mobile': {
          loginResult = await smsLogin(params as AuthSmsLoginReqVO);
          break;
        }
        case 'register': {
          loginResult = await register(params as AuthRegisterReqVO);
          break;
        }
        case 'social': {
          loginResult = await socialLogin(params as AuthSocialLoginReqVO);
          break;
        }
        default: {
          loginResult = await loginApi(params);
        }
      }
      const { accessToken, refreshToken } = loginResult;

      // 如果成功获取到 accessToken
      if (accessToken) {
        accessStore.setAccessToken(accessToken);
        accessStore.setRefreshToken(refreshToken);
        const result = await fetchUserInfo();
        userInfo = result.user;
        // 权限确认后再刷新字典，避免失败的登录留下半初始化的缓存。
        void refreshDicts();

        if (accessStore.loginExpired) {
          accessStore.setLoginExpired(false);
        } else {
          // oxlint-disable-next-line no-unused-expressions
          onSuccess
            ? await onSuccess?.()
            : await router.push(
                userInfo.homePath || preferences.app.defaultHomePath,
              );
        }

        if (userInfo?.nickname) {
          notification.success({
            description: `${$t('authentication.loginSuccessDesc')}:${userInfo?.nickname}`,
            duration: 3,
            message: $t('authentication.loginSuccess'),
          });
        }
      }
    } finally {
      loginLoading.value = false;
    }

    return {
      userInfo,
    };
  }

  async function logout(redirect: boolean = true) {
    const { accessToken } = accessStore;
    // 立即废弃原会话和等待续期的请求，不让迟到的登出响应清空新账号。
    accessStore.setAccessToken(null);
    accessStore.setRefreshToken(null);
    const { sessionVersion } = accessStore;
    try {
      if (accessToken) {
        await logoutApi(accessToken);
      }
    } catch {
      // 不做任何处理
    }
    if (accessStore.sessionVersion !== sessionVersion) {
      return;
    }
    resetAllStores();
    accessStore.setLoginExpired(false);

    // 已经在登录页时不能再带 redirect：此时 currentRoute.fullPath 就是登录页本身，
    // 再编码一层会得到「登录页?redirect=编码后的登录页」，下一次又在这个基础上再包一层，
    // 反复登出会让 URL 逐跳变长，且没有上限。
    // On the login page the current route is the login page itself, so carrying it as
    // `redirect` would nest one more encoded layer on every repeat.
    const currentRoute = router.currentRoute.value;
    const alreadyOnLogin = currentRoute.path === LOGIN_PATH;

    // 回登录页带上当前路由地址
    await router.replace({
      path: LOGIN_PATH,
      query:
        redirect && !alreadyOnLogin
          ? { redirect: encodeURIComponent(currentRoute.fullPath) }
          : {},
    });
  }

  async function fetchUserInfo() {
    const { sessionVersion, tenantId } = accessStore;
    let authPermissionInfo;
    try {
      authPermissionInfo = await getAuthPermissionInfoApi();
      if (accessStore.sessionVersion !== sessionVersion) {
        throw new Error('登录上下文已变更');
      }
      if (!authPermissionInfo?.user) {
        throw new Error('未获取到当前用户权限信息');
      }
    } catch (error) {
      if (accessStore.sessionVersion === sessionVersion) {
        // 只撤销本轮临时凭据；弹窗重登保留原页面，普通登录保留租户供重试。
        if (accessStore.loginExpired) {
          accessStore.setAccessToken(null);
          accessStore.setRefreshToken(null);
        } else {
          accessStore.$reset();
          accessStore.setTenantId(tenantId);
          userStore.$reset();
          useDictStore().$reset();
        }
      }
      throw error;
    }
    // userStore
    userStore.setUserInfo(authPermissionInfo.user);
    userStore.setUserRoles(authPermissionInfo.roles);
    // accessStore
    accessStore.setAccessMenus(authPermissionInfo.menus);
    accessStore.setAccessCodes(authPermissionInfo.permissions);
    return authPermissionInfo;
  }

  function $reset() {
    loginLoading.value = false;
  }

  return {
    $reset,
    authLogin,
    fetchUserInfo,
    loginLoading,
    logout,
  };
});
