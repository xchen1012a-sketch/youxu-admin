import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { findMonorepoRoot } from '@youxu/node-utils';

import { build } from 'vite';
import { expect, it } from 'vitest';

import { viteLicensePlugin } from './license';

it('入口标注有序版权，随构建产物单独提供主许可和第三方声明', async () => {
  const root = findMonorepoRoot();
  const result = await build({
    build: { rolldownOptions: { input: 'virtual:license-test' }, write: false },
    configFile: false,
    logLevel: 'silent',
    plugins: [
      await viteLicensePlugin(join(root, 'apps/web-antd')),
      {
        name: 'license-test',
        resolveId: (id) => (id === 'virtual:license-test' ? id : null),
        load: (id) =>
          id === 'virtual:license-test' ? 'globalThis.value = 1;' : null,
      },
    ],
  });
  const output = Array.isArray(result)
    ? result[0]?.output
    : 'output' in result
      ? result.output
      : [];
  const entry = output?.find((file) => file.type === 'chunk' && file.isEntry);
  expect(entry?.type === 'chunk' && entry.code).toContain(
    'Copyright (c) 2026 Youxu（有序）',
  );
  for (const fileName of ['LICENSE', 'THIRD_PARTY_NOTICES']) {
    const file = output?.find((item) => item.fileName === fileName);
    expect(file?.type === 'asset' && file.source).toBe(
      readFileSync(join(root, fileName), 'utf8'),
    );
  }
});
