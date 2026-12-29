import type { App } from 'vue';

import { createApp, h } from 'vue';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Inbox from './index.vue';

const { get, open, put, query, setData, warning } = vi.hoisted(() => ({
  get: vi.fn(),
  open: vi.fn(),
  put: vi.fn(),
  query: vi.fn(),
  setData: vi.fn().mockReturnThis(),
  warning: vi.fn(),
}));

vi.mock('#/api/request', () => ({ requestClient: { get, put } }));
vi.mock('./data', () => ({
  useGridColumns: () => [],
  useGridFormSchema: () => [],
}));
vi.mock('./modules/detail.vue', () => ({ default: {} }));
vi.mock('@youxu/common-ui', () => ({
  Page: { template: '<div><slot /></div>' },
  useVbenModal: () => [() => null, { open, setData }],
}));
vi.mock('ant-design-vue', () => ({
  message: { loading: () => vi.fn(), success: vi.fn(), warning },
}));
vi.mock('#/adapter/vxe-table', () => ({
  ACTION_ICON: {},
  TableAction: {
    props: ['actions'],
    template:
      '<button v-for="item in actions" v-show="item.ifShow" @click="item.onClick()">{{ item.label }}</button>',
  },
  useVbenVxeGrid: () => [
    {
      template:
        '<div><slot name="actions" :row="{ id: 7, readStatus: false }" /></div>',
    },
    { query },
  ],
}));

let app: App;
let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  app = createApp(() => h(Inbox));
  app.mount(host);
});

afterEach(() => {
  app.unmount();
  vi.clearAllMocks();
});

it('标记已读后用本人详情返回的阅读状态和时间打开弹窗', async () => {
  const current = { id: 7, readStatus: true, readTime: '2026-01-07 12:30:00' };
  get.mockResolvedValueOnce(current);
  host.querySelectorAll('button')[1]!.click();
  await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
  expect(put).toHaveBeenCalledWith(
    '/system/notify-message/update-read',
    {},
    { params: { ids: [7] } },
  );
  expect(query).toHaveBeenCalledOnce();
  expect(get).toHaveBeenCalledWith('/system/notify-message/my-get', {
    params: { id: 7 },
  });
  expect(setData).toHaveBeenCalledWith(current);
});

it('已撤回的消息不回退显示旧内容', async () => {
  get.mockResolvedValueOnce(null);
  host.querySelectorAll('button')[1]!.click();
  await vi.waitFor(() => expect(warning).toHaveBeenCalledOnce());
  expect(open).not.toHaveBeenCalled();
});

it('重新点开消息后忽略上次迟到的详情', async () => {
  let finish!: () => void;
  get.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = () => resolve({ id: 7, readStatus: false });
    }),
  );
  host.querySelectorAll('button')[1]!.click();
  await vi.waitFor(() => expect(get).toHaveBeenCalledOnce());
  const latest = { id: 7, readStatus: true };
  get.mockResolvedValueOnce(latest);
  host.querySelectorAll('button')[1]!.click();
  await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
  finish();
  await Promise.resolve();
  expect(setData).toHaveBeenCalledOnce();
  expect(setData).toHaveBeenCalledWith(latest);
});
