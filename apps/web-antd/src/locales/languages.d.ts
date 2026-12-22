import type { AppLocale } from './index';

import '@youxu-core/typings';

declare module '@youxu-core/typings' {
  // Declaration merging adds the keys inferred from this application's menu.
  // oxlint-disable-next-line typescript/no-empty-object-type
  interface SupportedLanguages extends Record<AppLocale, string> {}
}
