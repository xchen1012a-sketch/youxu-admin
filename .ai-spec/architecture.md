# 管理端架构

## 代码归属

- [应用](../apps/web-antd/package.json)为 `@youxu/web-antd`，使用 Vue、TypeScript 和经典 Ant Design Vue。页面及应用特有的路由、状态和适配代码留在 `apps/web-antd/src`；技术栈替换需独立评估。
- 跨页面不等于跨包。只有可独立使用的能力才放入 `packages`，通过包的公开导出使用。共享包不得反向引用应用源码。构建和检查配置在 `internal` 及仓根工具配置中维护。
- 依赖由使用它的包声明，工作区范围与集中版本看 [pnpm-workspace.yaml](../pnpm-workspace.yaml)。依赖调整核对[锁文件](../pnpm-lock.yaml)，不引用外层文件、另一仓源码或个人绝对路径。

## 接口消费

HTTP 定义以 `youxu-server` 仓对应模块的 `src/main/java` 下 Controller、请求和响应类型及实际序列化配置为准。本端消费 `/admin-api`，无需移动端参与；管理端在 [应用 API](../apps/web-antd/src/api/) 维护消费类型与调用封装；通用传输行为先查[请求入口](../apps/web-antd/src/api/request.ts)。页面复用这些定义，避免在组件中另写协议或复制拦截器。

调整共享导出前查包清单、直接导入和间接使用方。接口变化按[契约先行](principles.md#契约先行)处理，注明核对的服务端或契约版本；本仓检查不启动或拉取其他仓库。

## 会话与请求

- [认证 API](../apps/web-antd/src/api/core/auth.ts) → [登录状态](../apps/web-antd/src/store/auth.ts) → [路由守卫](../apps/web-antd/src/router/guard.ts)。登录取得凭据后加载本人权限，成功才进入工作区。普通登录失败撤销本次凭据并保留所选租户；失效弹窗、刷新恢复和[扫码登录](../apps/web-antd/src/views/_core/authentication/qrcode-login.vue)分别核对，不把临时凭据视作权限就绪。
- [访问状态](../packages/stores/src/modules/access.ts)管理会话版本。请求发起时绑定账号、登录租户和访问租户上下文；退出、切换及重置后，旧响应、旧队列和迟到的登出不得影响新会话。同一会话正常续期不是换号。
- 应用请求层负责身份头、租户和响应适配，[公共拦截器](../packages/effects/request/src/request-client/preset-interceptors.ts)负责重试与排队。只有同一会话才共享续期并重放一次；续期失败按 Web 原策略重新认证，不照搬移动端弱网保留策略。
- 区分 HTTP 状态与响应体业务码。二进制下载先区分附件和错误响应，再交给统一异常处理。新增例外应在 API 封装表达，不在页面接管刷新令牌。

## 页面与状态

- [后端菜单转换](../apps/web-antd/src/router/access.ts)对照 [路由](../apps/web-antd/src/router/routes/)和 [视图](../apps/web-antd/src/views/)。服务端菜单组件路径与页面、按钮权限一起核对。新增生成页使用经典 Ant Design 模板，核对 `#/` 别名与共享包公开导出。
- [工作台作用域](../apps/web-antd/src/utils/workspace.ts)区分应用、用户、所属与访问租户。切换上下文时核对 [字典加载](../packages/effects/hooks/src/use-dict.ts)、可见菜单、标签页和旧异步任务；工作台快捷入口不是移动偏好表的镜像。
- [顶栏](../apps/web-antd/src/layouts/basic.vue)轮询未读数，打开面板再取列表。[个人站内信](../apps/web-antd/src/views/system/notify/my/index.vue)标记已读后重新取本人详情，处理撤回和乱序；不要用管理员消息查询替代。推送方式按[通道配置](../apps/web-antd/src/views/system/notice/modules/push-form.vue)选择，加载失败或无可用通道时不得发起推送。
