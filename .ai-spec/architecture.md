# 管理端架构

## 代码归属

- [应用](../apps/web-antd/package.json)使用 Vue、TypeScript 和经典 Ant Design Vue。页面及应用特有的路由、状态和适配代码留在 `apps/web-antd/src`；技术栈替换需独立评估。
- 跨页面不等于跨包。只有可独立使用的能力才放入 `packages`，通过包的公开导出使用。共享包不得反向引用应用源码。构建和检查配置在 `internal` 及仓根工具配置中维护。
- 依赖由使用它的包声明，工作区范围与集中版本看 [pnpm-workspace.yaml](../pnpm-workspace.yaml)。依赖调整核对[锁文件](../pnpm-lock.yaml)，不引用外层文件、另一仓源码或个人绝对路径。

## 接口消费

HTTP 定义以 `youxu-server` 仓对应模块的 `src/main/java` 下 Controller、请求和响应类型及实际序列化配置为准。管理端在 `apps/web-antd/src/api` 维护消费类型与调用封装；通用传输行为先查[请求入口](../apps/web-antd/src/api/request.ts)。页面复用这些定义，避免在组件中另写协议或复制拦截器。

调整共享导出前查包清单、直接导入和间接使用方。接口变化按[契约先行](principles.md#契约先行)处理，注明核对的服务端版本。
