# 管理端验证要求

## 三道门禁

1. 动手前：按[工作准则](principles.md)核对授权、依赖和契约，按[实际影响分级](change-levels.md)，明确要验收的结果。
2. 改动中：每次行为变化运行对应测试并复核使用方。失败时先定位原因，停止依赖失败结果的步骤，修正后重跑。
3. 完成前：核查最终差异和全部适用证据；按下方清单逐项判断，不以构建成功替代验收。

## 代码质量检查

在本仓根目录执行。Node 与 pnpm 以本仓 [package.json](../package.json) 的 `engines` 和 `packageManager` 为准，不套用另一端版本。环境及安装见[快速启动](../README.md#快速启动)，应用脚本见[应用清单](../apps/web-antd/package.json)。

| 触发 | 入口与范围 | 判断方式 |
| --- | --- | --- |
| 文档、规范变更 | 从 [AGENTS.md](../AGENTS.md)、[CLAUDE.md](../CLAUDE.md) 和[仓根 README](../README.md) 跟读[索引](README.md)，核对本仓链接、锚点和引用命令 | 规则按任务可达，命令与脚本一致；生效约束变更用正例和受控反例核对选择范围、失败原因及退出状态 |
| 源码或样式变更 | 对变化的脚本和 Vue 文件执行 `pnpm exec eslint <文件>`，对 Vue 和样式执行 `pnpm exec stylelint <文件>`，替换为实际路径 | 依据 [ESLint](../eslint.config.mjs) 和 [Stylelint](../stylelint.config.mjs)，核对文件未被忽略、无错误 |
| 行为变化 | `pnpm exec vitest run <测试文件>`，核对[测试选择范围](../vitest.config.ts) | 目标用例被选中并通过；按[测试规范](testing.md)补足环境差异 |
| 接口、代理或登录路径变化 | 结合[本端用例](testing.md#选用回归用例)，按[联调验收](../README.md#联调验收)按实际接入方式检查 API；使用代理时再对比后端直连 | 区分代理错误、HTTP 状态、业务码及合法空值；HTML 首页成功不等于 API 可用 |
| 提交前 | 从仓根运行 `bash scripts/check.sh`，不是仓根的 `pnpm check` | [检查脚本](../scripts/check.sh)依次执行应用类型检查、工作区测试、应用生产构建，产物位于 `apps/web-antd/dist`。无 Bash 时按[等价命令](../README.md#测试与构建)依次执行 |
| 共享包或工具链影响多处 | `pnpm run check:type`，核对 [Turbo 任务](../turbo.json)实际覆盖的包；必要时验证干净安装 | 影响的消费者均可编译；未定义任务的包另列证据 |

工作区安装使用 `pnpm install --frozen-lockfile`。修改内部构建插件后先确认对应工具包已重新生成，再验证消费应用。检查脚本遇非零退出即停止，修复后从失败项复测，再重跑完整入口。脚本不包含 ESLint 或 Stylelint。

[Lefthook](../lefthook.yml) 安装生效后在提交前检查匹配的暂存文件，自动修复可能回填暂存区，需复查差异；提交消息阶段执行 Commitlint、推送前检查类型。未触发的钩子不算通过；不为验证钩子而推送。

人工复核[可读性](principles.md#代码质量)、组件职责、异步失败处理及主题适配。工具检查无法证明交互或实际呈现；不可执行的检查标为未验证。

## 自动检查与交付

- [GitHub Actions](../.github/workflows/ci.yml) 和 [Gitea Actions](../.gitea/workflows/ci.yml) 的 `admin-check` 只检出本仓。分支推送、目标为 `main` 的 PR 和手动触发均运行检查，失败即停。只有 `main` 推送成功后归档[构建产物](../README.md#测试与构建)，不自动部署、合并或发布。
- Node 版本取 [.node-version](../.node-version)，pnpm 取 [packageManager](../package.json)。冻结安装后先执行 `pnpm run check`，再执行[应用检查](../scripts/check.sh)。确认 Web 入口及两份许可文件存在。变更文件仍按上表单独做静态检查；循环依赖扫描的警告不等于阻断。
- 修改入口时同步两个平台。用独立检出验证正常构建和失败阻断；确认产物路径、权限及目标分支。Gitea 须启用 Actions 并提供匹配 `ubuntu-latest` 的隔离 Linux Runner，含 Git、Bash、Node 动作运行环境及本端所需工具。不得将业务凭据、个人配置或宿主 Docker 套接字交给 PR。

## 阶段完成检查

对照[阶段清单](principles.md#阶段清单)确认：

- 所有目标和子任务各有验收证据，正常、异常及受影响的组合路径均覆盖。
- 组件、调用方与契约一致，按[组合边界](principles.md#组合边界)确认适用测试和联调通过；高影响变更另核对兼容与恢复方案。
- 已审查新增和修改内容，问题经复核关闭。本任务临时文件、进程和测试数据已按授权回收，保留共享资源。

报告实际命令、工作目录、目标、结果、未验证项及残留位置。区分命令已声明、已运行、失败、跳过与通过；本地通过不代表远端已有强制检查。不适用项写明理由；任何必要项缺证据或失败，阶段未完成。
