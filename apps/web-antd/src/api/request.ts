/**
 * 该文件可自行根据业务逻辑进行调整
 */
import type { RequestClientOptions } from '@youxu/request';

import { isTenantEnable, useAppConfig } from '@youxu/hooks';
import { i18n } from '@youxu/locales';
import { preferences } from '@youxu/preferences';
import {
  authenticateResponseInterceptor,
  CanceledError,
  defaultResponseInterceptor,
  errorMessageResponseInterceptor,
  RequestClient,
} from '@youxu/request';
import { useAccessStore } from '@youxu/stores';
import { createApiEncrypt } from '@youxu/utils';

import { message } from 'ant-design-vue';

import { useAuthStore } from '#/store';

import { refreshTokenApi } from './core';

const { apiURL } = useAppConfig(import.meta.env, import.meta.env.PROD);
const tenantEnable = isTenantEnable();
const apiEncrypt = createApiEncrypt(import.meta.env);

/** 是否为 CommonResult 失败响应：code 为非 0 整数，msg 为字符串，只含 code、msg、空 data */
function isErrorResult(result: any) {
  return (
    Number.isInteger(result?.code) &&
    result.code !== 0 &&
    typeof result.msg === 'string' &&
    (result.data === null || result.data === undefined) &&
    Object.keys(result).every((key) => ['code', 'data', 'msg'].includes(key))
  );
}

/** 创建请求客户端，挂载请求头、响应解密、令牌刷新和错误处理拦截器 */
function createRequestClient(baseURL: string, options?: RequestClientOptions) {
  const client = new RequestClient({
    ...options,
    baseURL,
  });

  /**
   * 重新认证逻辑
   */
  async function doReAuthenticate() {
    console.warn('Access token or refresh token is invalid or expired. ');
    const accessStore = useAccessStore();
    const authStore = useAuthStore();
    accessStore.setAccessToken(null);
    if (
      preferences.app.loginExpiredMode === 'modal' &&
      accessStore.isAccessChecked
    ) {
      accessStore.setLoginExpired(true);
    } else {
      await authStore.logout();
    }
  }

  /**
   * 刷新token逻辑
   */
  async function doRefreshToken() {
    const accessStore = useAccessStore();
    const { refreshToken, sessionVersion } = accessStore;
    if (!refreshToken) {
      throw new Error('Refresh token is null!');
    }
    const resp = await refreshTokenApi(refreshToken);
    checkSession(sessionVersion);
    const newToken = resp?.data?.data?.accessToken;
    // add by 示例用户：这里一定要抛出 resp.data，从而触发 authenticateResponseInterceptor 中，刷新令牌失败！！！
    if (!newToken) {
      throw resp.data;
    }
    accessStore.setAccessToken(newToken);
    return newToken;
  }

  function formatToken(token: null | string) {
    return token ? `Bearer ${token}` : null;
  }

  function checkSession(version?: number) {
    if (version !== undefined && version !== useAccessStore().sessionVersion) {
      throw new CanceledError('登录或租户上下文已变更');
    }
  }

  // 同步捕获调用时的身份，避免异步拦截器执行前已切换账号。
  client.instance.interceptors.request.use(
    (config) => {
      const accessStore = useAccessStore();
      const request = config as typeof config & { sessionVersion?: number };
      checkSession(request.sessionVersion);
      request.sessionVersion = accessStore.sessionVersion;
      // 是否需要设置访问租户；该配置仅供前端请求拦截器使用，Axios 不会发送值为 false 的请求头
      // 保留 false，刷新令牌后重新发起的请求，仍不设置访问租户
      const isVisitTenant = config.headers.get('isVisitTenant') !== false;
      config.headers.set('isVisitTenant', isVisitTenant ? undefined : false);

      const isToken = config.headers.get('isToken') !== false;
      // 保留 false 供响应拦截器判断匿名请求；Axios 不会发送值为 false 的请求头。
      config.headers.set('isToken', isToken ? undefined : false);
      config.headers.Authorization = isToken
        ? formatToken(accessStore.accessToken)
        : null;
      config.headers['Accept-Language'] =
        i18n.global.locale.value || preferences.app.locale;
      // 添加租户编号
      config.headers['tenant-id'] = tenantEnable
        ? accessStore.tenantId
        : undefined;
      // 只有登录时，才设置 visit-tenant-id 访问租户
      config.headers['visit-tenant-id'] =
        tenantEnable && isVisitTenant ? accessStore.visitTenantId : undefined;

      // 是否 API 加密
      if ((config.headers || {}).isEncrypt) {
        try {
          // 加密请求数据
          if (config.data) {
            config.data = apiEncrypt.encryptRequest(config.data);
            // 设置加密标识头
            config.headers[apiEncrypt.getEncryptHeader()] = 'true';
          }
        } catch (error) {
          console.error('请求数据加密失败:', error);
          throw error;
        }
      }
      return config;
    },
    (error) => {
      throw error;
    },
    { synchronous: true },
  );

  // API 解密响应拦截器
  client.addResponseInterceptor({
    fulfilled: (response) => {
      // 检查是否需要解密响应数据
      const encryptHeader = apiEncrypt.getEncryptHeader();
      const isEncryptResponse =
        response.headers[encryptHeader] === 'true' ||
        response.headers[encryptHeader.toLowerCase()] === 'true';
      if (isEncryptResponse && typeof response.data === 'string') {
        try {
          // 解密响应数据
          response.data = apiEncrypt.decryptResponse(response.data);
        } catch (error) {
          console.error('响应数据解密失败:', error);
          throw new Error(`响应数据解密失败: ${(error as Error).message}`, {
            cause: error,
          });
        }
      }
      return response;
    },
  });

  // 处理 Blob 响应中的业务错误（如 401）：后端把「账号未登录」包成 HTTP 200 + body {code: 401, msg: ...}，
  // download 强制 responseType: 'blob' 后被 axios 包成 application/json 的 Blob，defaultResponseInterceptor 走
  // responseReturn === 'body' 分支直接返回，绕过了 authenticateResponseInterceptor 的 401 token 刷新；
  // 这里把这种 Blob 解析回 JSON，再以 axios 风格抛出，让后续拦截器接管
  client.addResponseInterceptor({
    fulfilled: async (response) => {
      const blob = response.data;
      if (!(blob instanceof Blob)) {
        return response;
      }
      // Blob.type 在部分环境可能为空或大小写不一，叠加 response header 一起判断更稳
      const blobType = (blob.type || '').toLowerCase();
      const headerType = String(
        response.headers?.['content-type'] ??
          response.headers?.['Content-Type'] ??
          '',
      ).toLowerCase();
      const disposition = String(
        response.headers?.['content-disposition'] ?? '',
      );
      if (
        /^\s*attachment/i.test(disposition) ||
        (!blobType.includes('application/json') &&
          !headerType.includes('application/json'))
      ) {
        return response;
      }
      let parsed: any;
      try {
        parsed = JSON.parse(await blob.text());
      } catch {
        return response;
      }
      if (isErrorResult(parsed)) {
        response.data = parsed;
        throw Object.assign(new Error(parsed.msg), {
          config: response.config,
          response,
          data: parsed,
          isAxiosError: true,
        });
      }
      return response;
    },
  });

  client.addResponseInterceptor({
    fulfilled: (response) => {
      checkSession(response.config.sessionVersion);
      return response;
    },
  });

  // 处理返回的响应数据格式
  client.addResponseInterceptor(
    defaultResponseInterceptor({
      codeField: 'code',
      dataField: 'data',
      successCode: 0,
    }),
  );

  // token过期的处理
  const authInterceptor = authenticateResponseInterceptor({
    client,
    doReAuthenticate,
    doRefreshToken,
    enableRefreshToken: preferences.app.enableRefreshToken,
    formatToken,
    getSessionVersion: () => useAccessStore().sessionVersion,
  });
  client.addResponseInterceptor({
    rejected: (error) => {
      checkSession(error.config?.sessionVersion);
      // 匿名扫码请求失败时重新扫码，不刷新或重试旧账号的登录态。
      if (error.config?.headers?.get('isToken') === false) {
        throw error;
      }
      return authInterceptor.rejected?.(error);
    },
  });

  // 通用的错误处理,如果没有进入上面的错误处理逻辑，就会进入这里
  client.addResponseInterceptor(
    errorMessageResponseInterceptor((msg: string, error) => {
      // 这里可以根据业务进行定制,你可以拿到 error 内的信息进行定制化处理，根据不同的 code 做不同的提示，而不是直接使用 message.error 提示 msg
      // 当前mock接口返回的错误字段是 error 或者 message
      const responseData = error?.response?.data ?? {};
      const errorMessage =
        responseData?.error ?? responseData?.message ?? responseData.msg ?? '';
      // add by 示例用户：特殊：避免 401 “账号未登录”，重复提示。因为，此时会跳转到登录界面，只需提示一次！！！
      if (error?.data?.code === 401) {
        return;
      }
      if (error?.data?.code === 901 || responseData.code === 901) {
        message.error(
          `${errorMessage || msg}`,
        );
        return;
      }
      // 如果没有错误信息，则会根据状态码进行提示
      message.error(errorMessage || msg);
    }),
  );

  return client;
}

export const requestClient = createRequestClient(apiURL, {
  responseReturn: 'data',
});

export const baseRequestClient = new RequestClient({ baseURL: apiURL });
baseRequestClient.addRequestInterceptor({
  fulfilled: (config) => {
    const accessStore = useAccessStore();
    // 添加租户编号
    config.headers['tenant-id'] = tenantEnable
      ? accessStore.tenantId
      : undefined;
    // 只有登录时，才设置 visit-tenant-id 访问租户
    config.headers['visit-tenant-id'] = tenantEnable
      ? accessStore.visitTenantId
      : undefined;
    return config;
  },
});
