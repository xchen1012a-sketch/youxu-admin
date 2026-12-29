import type { AxiosResponse, InternalAxiosRequestConfig } from '@youxu/request';

import { useAccessStore } from '@youxu/stores';

import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { refreshTokenApi } from '../core';
import { createQrcode, getAuthPermissionInfoApi } from '../core/auth';
import { requestClient } from '../request';

const logout = vi.hoisted(() => vi.fn());
const messageError = vi.hoisted(() => vi.fn());

vi.mock('@youxu/hooks', () => ({
  isTenantEnable: () => true,
  useAppConfig: () => ({ apiURL: '/admin-api' }),
}));
vi.mock('@youxu/locales', () => ({
  $t: (key: string) => key,
  i18n: { global: { locale: { value: 'zh-CN' } } },
}));
vi.mock('@youxu/preferences', () => ({
  preferences: {
    app: {
      enableRefreshToken: true,
      locale: 'zh-CN',
      loginExpiredMode: 'page',
    },
  },
}));
vi.mock('@youxu/utils', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@youxu/utils')>()),
  createApiEncrypt: () => ({
    decryptResponse: (data: string) => data,
    encryptRequest: (data: unknown) => data,
    getEncryptHeader: () => 'X-Api-Encrypt',
  }),
}));
vi.mock('ant-design-vue', () => ({ message: { error: messageError } }));
vi.mock('#/store', () => ({ useAuthStore: () => ({ logout }) }));
vi.mock('../core', () => ({ refreshTokenApi: vi.fn() }));

type MockResponse = { body: string; headers: Record<string, string> };

const JSON_UTF8 = 'application/json;charset=UTF-8';
const adapter = vi.fn();

function mockResponses(...responses: MockResponse[]) {
  for (const { body, headers } of responses) {
    adapter.mockImplementationOnce(
      async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => ({
        config,
        data: new Blob([body], { type: headers['content-type'] }),
        headers,
        status: 200,
        statusText: 'OK',
      }),
    );
  }
}

async function downloadText() {
  const blob = await requestClient.download('/infra/file/export');
  expect(blob).toBeInstanceOf(Blob);
  return blob.text();
}

beforeEach(() => {
  vi.clearAllMocks();
  adapter.mockReset();
  vi.mocked(refreshTokenApi).mockReset();
  setActivePinia(createPinia());
  const access = useAccessStore();
  access.setAccessToken('old-token');
  access.setRefreshToken('refresh-token');
  access.setTenantId(1);
  requestClient.instance.defaults.adapter = adapter;
});

describe('session isolation', () => {
  it('区分普通请求、本人权限和匿名扫码的租户及身份', async () => {
    useAccessStore().setVisitTenantId(22);
    const sent: Record<string, unknown>[] = [];
    adapter.mockImplementation(async (config: InternalAxiosRequestConfig) => {
      sent.push(config.headers.toJSON());
      return { config, data: { code: 0, data: {} }, headers: {}, status: 200 };
    });

    await requestClient.get('/system/user/simple-list');
    await getAuthPermissionInfoApi();
    await createQrcode();

    expect(sent[0]).toMatchObject({
      'tenant-id': '1',
      'visit-tenant-id': '22',
      Authorization: 'Bearer old-token',
    });
    expect(sent[1]).toMatchObject({
      'tenant-id': '1',
      Authorization: 'Bearer old-token',
    });
    expect(sent[1]).not.toHaveProperty('visit-tenant-id');
    expect(sent[2]).toHaveProperty('tenant-id', '1');
    expect(sent[2]).not.toHaveProperty('visit-tenant-id');
    expect(sent[2]).not.toHaveProperty('Authorization');
  });

  it.each(['success', 'failure'])(
    'isolates late refresh %s and its queue from the new session',
    async (outcome) => {
      const access = useAccessStore();
      let finish!: () => void;
      vi.mocked(refreshTokenApi).mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finish = () => {
              if (outcome === 'failure') {
                reject(new Error('expired'));
              } else {
                resolve({ data: { data: { accessToken: 'stale' } } } as any);
              }
            };
          }),
      );
      adapter.mockImplementation(
        async (config: InternalAxiosRequestConfig) => ({
          config,
          data:
            config.headers.Authorization === 'Bearer fresh'
              ? { code: 0, data: true }
              : { code: 401 },
          headers: {},
          status: 200,
        }),
      );

      const first = requestClient.post('/first');
      const queued = requestClient.post('/queued');
      await vi.waitFor(() => expect(refreshTokenApi).toHaveBeenCalledTimes(1));
      access.$reset();
      access.setAccessToken('second-token');
      access.setRefreshToken('second-refresh');
      vi.mocked(refreshTokenApi).mockResolvedValueOnce({
        data: { data: { accessToken: 'fresh' } },
      } as any);
      const second = requestClient.post('/second');
      const results = Promise.allSettled([first, queued, second]);
      await new Promise((resolve) => setTimeout(resolve, 0));
      finish();
      expect(await results).toMatchObject([
        { status: 'rejected', reason: { name: 'CanceledError' } },
        { status: 'rejected', reason: { name: 'CanceledError' } },
        { status: 'fulfilled', value: true },
      ]);
      expect(access.accessToken).toBe('fresh');
      expect(adapter.mock.calls.map(([config]) => config.url)).toEqual([
        '/first',
        '/queued',
        '/second',
        '/second',
      ]);
      expect(refreshTokenApi).toHaveBeenCalledTimes(2);
      expect(logout).not.toHaveBeenCalled();
      expect(messageError).not.toHaveBeenCalled();
    },
  );

  it.each(['account', 'tenant', 'visitTenant'])(
    'discards a late 401 after changing %s',
    async (change) => {
      const access = useAccessStore();
      adapter.mockImplementationOnce((config: InternalAxiosRequestConfig) => {
        if (change === 'account') {
          access.$reset();
          access.setAccessToken('second-token');
          access.setRefreshToken('second-refresh');
        } else if (change === 'tenant') {
          access.setTenantId(2);
        } else {
          access.setVisitTenantId(2);
        }
        return Promise.resolve({
          config,
          data: { code: 401 },
          headers: {},
          status: 200,
        });
      });
      adapter.mockResolvedValueOnce({
        config: {},
        data: { code: 0, data: true },
        headers: {},
        status: 200,
      });
      vi.mocked(refreshTokenApi).mockResolvedValue({
        data: { data: { accessToken: 'new-token' } },
      } as any);
      await expect(
        requestClient.put('/save', { name: 'old' }),
      ).rejects.toMatchObject({
        name: 'CanceledError',
      });
      expect(adapter).toHaveBeenCalledTimes(1);
      expect(refreshTokenApi).not.toHaveBeenCalled();
      expect(logout).not.toHaveBeenCalled();
      expect(messageError).not.toHaveBeenCalled();
    },
  );
});

describe('download json response', () => {
  it('keeps json with charset as original bytes', async () => {
    const body = '{\n  "name": "demo"\n}';
    mockResponses({ body, headers: { 'content-type': JSON_UTF8 } });

    await expect(downloadText()).resolves.toBe(body);
    expect(messageError).not.toHaveBeenCalled();
  });

  it('keeps json with business code field', async () => {
    const body = '{"code":1,"name":"demo"}';
    mockResponses({ body, headers: { 'content-type': 'application/json' } });

    await expect(downloadText()).resolves.toBe(body);
  });

  it('keeps json file with only numeric code', async () => {
    const body = '{"code":123}';
    mockResponses({ body, headers: { 'content-type': JSON_UTF8 } });

    await expect(downloadText()).resolves.toBe(body);
    expect(messageError).not.toHaveBeenCalled();
  });

  it('keeps explicit attachment even if it looks like a failure', async () => {
    const body = '{"code":500,"msg":"demo"}';
    mockResponses({
      body,
      headers: {
        'content-disposition': 'attachment;filename=result.json',
        'content-type': JSON_UTF8,
      },
    });

    await expect(downloadText()).resolves.toBe(body);
  });

  it('refreshes token on 401 and replays the download', async () => {
    vi.mocked(refreshTokenApi).mockResolvedValue({
      data: { data: { accessToken: 'new-token' } },
    } as any);
    mockResponses(
      {
        body: '{"code":401,"msg":"账号未登录"}',
        headers: { 'content-type': JSON_UTF8 },
      },
      { body: 'file', headers: { 'content-type': 'application/octet-stream' } },
    );

    await expect(downloadText()).resolves.toBe('file');
    expect(refreshTokenApi).toHaveBeenCalledWith('refresh-token');
    expect(adapter.mock.calls[1]?.[0].headers.Authorization).toBe(
      'Bearer new-token',
    );
    expect(messageError).not.toHaveBeenCalled();
  });

  it.each([
    ['{"code":500,"msg":"系统异常"}'],
    ['{"code":1002000000,"msg":"导出失败","data":null}'],
  ])('rejects failure result %s with message', async (body) => {
    mockResponses({ body, headers: { 'content-type': JSON_UTF8 } });

    await expect(downloadText()).rejects.toBeTruthy();
    expect(messageError).toHaveBeenCalledWith(JSON.parse(body).msg);
  });

  it('rejects canceled download without message', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      requestClient.download('/infra/file/export', {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: 'CanceledError' });
    expect(adapter).not.toHaveBeenCalled();
    expect(messageError).not.toHaveBeenCalled();
  });
});
