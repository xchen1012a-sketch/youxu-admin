# 管理端测试

行为变化附回归用例。先写能在旧实现上失败的断言，确认失败原因后实现并重跑。断言可观察的输出或交互，不以模拟依赖自身的返回值作为通过依据。

- 测试发现范围和模拟 DOM 环境见 [Vitest 配置](../vitest.config.ts)。按应用或共享包归属放置测试，核实目标文件和用例确实被选中。
- 组件测试通过渲染、输入和事件检查结果。按影响覆盖空值、失败、重复触发、请求乱序及卸载；每例恢复时间、存储、监听器和模拟依赖。
- 共享组件改动核对消费者、窄屏、长文本及明暗主题。模拟 DOM 适合验证状态与事件，不能证明像素布局、拖拽手感或浏览器兼容。需要视觉验收时列明人工检查项和未验证范围。
- 接口适配改动区分模拟响应和真实联调。报告使用的环境及未覆盖项；执行命令见[验证要求](verification.md)。

## 选用回归用例

- 认证与切租户：组合[登录与路由](../apps/web-antd/src/store/auth.test.ts)、[真实请求头与下载](../apps/web-antd/src/api/__tests__/request.test.ts)和[队列行为](../packages/effects/request/src/request-client/preset-interceptors.test.ts)。既验证同会话正常重试，也验证旧会话迟到时没有重放、覆盖或误登出。
- 工作台与菜单：核对[工作台交互](../apps/web-antd/workspace.test.ts)和[字典缓存](../packages/effects/hooks/src/__tests__/use-dict.test.ts)。涉及后端菜单时另用目标角色验证动态路由和按钮。
- 公告与消息：检查[推送可用性](../apps/web-antd/src/views/system/notice/modules/push-form.test.ts)、[本人消息详情](../apps/web-antd/src/views/system/notify/my/index.test.ts)和[富文本边界](../apps/web-antd/src/views/system/notify/content.test.ts)。配置关闭、接口失败和无数据是三种结果。
