import type { VNodeChild } from 'vue';

import type { NotifyMessageRespVO } from '#/api/system/notify/message';

import { h } from 'vue';

type Message = Pick<
  NotifyMessageRespVO,
  'templateCode' | 'templateContent' | 'templateId'
>;

// 与服务端的公告专用模板约定一致。普通站内信（包括自定义通知模板）只按文本处理。
function isNotice(row?: Partial<Message>) {
  return row?.templateId === 0 && /^notice:\d+$/.test(row.templateCode ?? '');
}

// 模板内容不挂载到文档；只读取文本和允许的排版信息。
function parseNotice(html: string) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const body = template.content;
  body
    .querySelectorAll('script,style,template,iframe,object,svg,math,[hidden]')
    .forEach((el) => el.remove());
  return body;
}

export function messagePreview(row: Message) {
  if (!isNotice(row)) return row.templateContent;
  const body = parseNotice(row.templateContent);
  body
    .querySelectorAll('br,p,div,li,h1,h2,h3,h4,h5,h6,tr,td,th,blockquote,pre')
    .forEach((el) => el.after(' '));
  return body.textContent?.replaceAll(/\s+/g, ' ').trim() || '【公告】';
}

const formatting = new Set([
  'b',
  'blockquote',
  'br',
  'code',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
]);

function httpUrl(value: null | string) {
  if (!value) return;
  try {
    const url = new URL(value, location.href);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch {
    // 无效地址只展示文本。
  }
}

// 使用 Vue 节点重新构造详情，不复制源元素的样式、事件或其他属性。
function renderNodes(parent: ParentNode, depth = 0): VNodeChild[] {
  return Array.from(parent.childNodes, (node): VNodeChild => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof HTMLElement)) return null;
    if (depth > 32) return node.textContent;
    const tag = node.localName;
    if (tag === 'img') {
      const src = httpUrl(node.getAttribute('src'));
      const alt = node.getAttribute('alt') || '图片';
      return src ? h('img', { src, alt, referrerpolicy: 'no-referrer' }) : alt;
    }
    const children = renderNodes(node, depth + 1);
    if (tag === 'a') {
      const href = httpUrl(node.getAttribute('href'));
      if (href)
        return h(
          'a',
          { href, target: '_blank', rel: 'noopener noreferrer' },
          children,
        );
    }
    return formatting.has(tag) ? h(tag, children) : children;
  });
}

export function renderMessageContent(content: string, row?: Partial<Message>) {
  if (!isNotice(row)) return content;
  return h(
    'div',
    {
      class:
        'max-w-full overflow-x-auto break-words [&_a]:text-primary [&_a]:underline [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5',
    },
    renderNodes(parseNotice(content)),
  );
}
