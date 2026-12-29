import type { PluginOption } from 'vite';

import { readFileSync } from 'node:fs';
import { EOL } from 'node:os';
import { join } from 'node:path';

import { dateUtil, findMonorepoRoot, readPackageJSON } from '@youxu/node-utils';

/**
 * 用于注入版权信息
 * @returns
 */
async function viteLicensePlugin(
  root = process.cwd(),
): Promise<PluginOption | undefined> {
  const {
    description = '',
    name = 'youxu',
    version = '',
  } = await readPackageJSON(root);

  return {
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      handler(_options, bundle) {
        const workspace = findMonorepoRoot(root);
        const license = readFileSync(join(workspace, 'LICENSE'), 'utf8');
        const copyright = license.match(/^Copyright .+$/m)?.[0];
        if (!copyright) throw new Error('LICENSE 中缺少项目版权声明');
        this.emitFile({ type: 'asset', fileName: 'LICENSE', source: license });
        this.emitFile({
          type: 'asset',
          fileName: 'THIRD_PARTY_NOTICES',
          source: readFileSync(join(workspace, 'THIRD_PARTY_NOTICES'), 'utf8'),
        });
        const date = dateUtil().format('YYYY-MM-DD ');
        const copyrightText = `/*!
  * ${name}
  * Version: ${version}
  * Description: ${description}
  * Date Created: ${date}
  * ${copyright}
  * MIT License. See LICENSE and THIRD_PARTY_NOTICES.
*/
              `.trim();

        for (const [, fileContent] of Object.entries(bundle)) {
          if (fileContent.type === 'chunk' && fileContent.isEntry) {
            // 插入版权信息
            const content = fileContent.code;
            const updatedContent = `${copyrightText}${EOL}${content}`;
            // 更新bundle
            fileContent.code = updatedContent;
          }
        }
      },
      order: 'post',
    },
    name: 'vite:license',
  };
}

export { viteLicensePlugin };
