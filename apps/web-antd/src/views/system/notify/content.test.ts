import { createApp, h, isVNode } from 'vue';

import { describe, expect, it, vi } from 'vitest';

import * as records from './message/data';
import * as inbox from './my/data';

vi.mock('#/components/dict-tag', () => ({ DictTag: () => null }));
vi.mock('#/utils', () => ({ getRangePickerDefaultProps: () => ({}) }));
vi.mock('@youxu/hooks', () => ({}));

const notice = {
  templateCode: 'notice:123',
  templateContent:
    '<p>第<strong>一</strong>行 &amp; 内容</p><p>第二行</p><script>hidden</script><a href="javascript:void(0)" onclick="bad()">测试</a>',
  templateId: 0,
};

describe.each([inbox, records])(
  '公告展示 %#',
  ({ useDetailSchema, useGridColumns }) => {
    const column = useGridColumns()?.find(
      (item) => item.field === 'templateContent',
    );
    const item = useDetailSchema().find(
      (field) => field.field === 'templateContent',
    );

    function preview(row: typeof notice) {
      const formatter = column?.formatter;
      return typeof formatter === 'function'
        ? formatter({ row, cellValue: row.templateContent } as Parameters<
            typeof formatter
          >[0])
        : row.templateContent;
    }
    function detail(row: typeof notice) {
      const host = document.createElement('div');
      const app = createApp(() => {
        const result =
          item?.render?.(row.templateContent, row) ?? row.templateContent;
        return isVNode(result) ? result : h('div', String(result));
      });
      app.mount(host);
      const result = host.cloneNode(true) as HTMLElement;
      app.unmount();
      return result;
    }

    it('摘要解码实体、分隔段落、过滤隐藏内容', () => {
      expect(preview(notice)).toBe('第一行 & 内容 第二行 测试');
    });

    it('详情保留基础格式，去掉脚本、事件和危险链接', () => {
      const host = detail(notice);
      expect(host.querySelector('strong')?.textContent).toBe('一');
      expect(host.querySelector('script, [onclick], [href]')).toBeNull();
    });

    it('普通站内信仍按原文显示', () => {
      const plain = {
        ...notice,
        templateId: 4,
        templateContent: '<strong>非公告</strong>',
      };
      expect(preview(plain)).toBe(plain.templateContent);
      const host = detail(plain);
      expect(host.textContent).toBe(plain.templateContent);
      expect(host.querySelector('strong')).toBeNull();
    });

    it('保留正常链接与图片，不复制事件和内联样式', () => {
      const host = detail({
        ...notice,
        templateContent:
          '<a href="https://example.com/page">查看</a><img src="https://example.com/logo.png" onerror="bad()" style="position:fixed" />',
      });
      expect(host.querySelector('a')?.href).toBe('https://example.com/page');
      expect(host.querySelector('img')?.src).toBe(
        'https://example.com/logo.png',
      );
      expect(host.querySelector('[style],[onerror]')).toBeNull();
    });
  },
);
