# 有序 Youxu Web 管理端 · youxu-admin

Vue 3 / TypeScript / 经典 Ant Design Vue。主应用 `@youxu/web-antd`，默认登录页 `http://127.0.0.1:5666/auth/login`，通过开发代理访问 `youxu-server`。

## 接手前先判断

- **AI 入口**：先读 [AGENTS.md](AGENTS.md) 或 [CLAUDE.md](CLAUDE.md)，再按[工程规范索引](.ai-spec/README.md)读必读项。只做文档或静态审查时，不启动服务、不操作数据库。
- **本地联调**：MySQL + Redis → `youxu-server:48080` → Web（`5666`）或 H5（`9000`）。三仓独立，两个前端互不依赖。用不同终端运行各服务，默认只监听回环地址。
- **已有环境**：先核对目录、分支、工作区和端口归属。默认用命令行和接口验证，不启动浏览器。服务已就绪就复用；不确定目标库、凭据来源或操作授权时先确认，不终止其他项目的进程，不重置他人的改动。

## 本地运行

### 1. 获取代码

仅首次检出时，在父目录把 `<ADMIN_REPO_URL>` 替换为团队提供的仓库地址。已有代码直接进入仓库根目录，跳过 `clone`。不要把令牌拼进地址。

```sh
git clone "<ADMIN_REPO_URL>" youxu-admin
cd youxu-admin
git status --short --branch
```

需要更新已有检出时，先确认正确的远端和目标分支；工作区干净且获准更新后才执行 `git pull --ff-only`。

以下命令均在 `youxu-admin/` 运行。只需要开发 Web 时，不安装移动端依赖。

### 2. 准备环境

需要 Git、Node.js `^22.18.0` 或 `^24.12.0`。按[项目清单](package.json)在本仓根目录核对版本；**Web 使用 pnpm 11.16.0**，不是移动端的 10.10.0。若版本不符，用团队的版本管理器切换；已安装 Corepack 时可用 `corepack pnpm --version` 检查，后续统一用 `corepack pnpm` 代替 `pnpm`。

```sh
node -v
pnpm -v
pnpm install --frozen-lockfile
```

从工作区根目录安装，不进入 `apps/web-antd` 单独安装。保留安装脚本，让 `postinstall` 构建内部工具。如果找不到 `@youxu/vite-config` 的入口，先看安装日志和 `stub` 阶段。锁文件不匹配时先核对目录、版本、分支及锁文件，不删除锁文件重装。

### 3. 连接后端

**本仓不建库。** 有可用的 `youxu-server` 时直接复用。全新环境先按服务端仓库 README 的「本地运行」启动 MySQL 8 和 Redis，**只执行一次服务端 `sql/youxu.sql`**，再启动后端。已有数据库跳过全量脚本，升级由服务端单独处理。两端共用管理账号和 `/admin-api`，不是 `/app-api`。

先在终端执行下面的探测。仅联调远程环境时将地址换成实际后端。预期输出非空租户数量；失败时先排查后端，不要重建数据库。

```sh
node -e "fetch('http://127.0.0.1:48080/admin-api/system/tenant/simple-list').then(r=>r.json()).then(b=>{if(b.code===0 && Array.isArray(b.data) && b.data.length>0)console.log('tenants',b.data.length);else process.exitCode=1})"
```

**默认无需新建配置文件。** [开发环境](apps/web-antd/.env.development)的 `VITE_GLOB_API_URL=/admin-api` 走 [Vite 代理](apps/web-antd/vite.config.ts)，转到 `http://localhost:48080/admin-api`。`VITE_BASE_URL` 用于监控、接口文档等地址，**单改它不会改变 API 代理目标**。

如需直连其他开发后端，可在已忽略的 `apps/web-antd/.env.development.local` 中覆盖以下变量；替换成实际地址并确认服务端允许该开发来源。若仍用代理，应核对代理目标和改写规则，避免重复拼接 `/admin-api`。

```dotenv
VITE_GLOB_API_URL=https://dev.example.com/admin-api
VITE_BASE_URL=https://dev.example.com
```

[公共配置](apps/web-antd/.env)默认开启租户、关闭验证码，与后端 `local` 对齐。可在本地覆盖文件按需关闭未配置的入口：

```dotenv
VITE_APP_SMS_LOGIN_ENABLE=false
VITE_APP_SMS_RESET_ENABLE=false
VITE_APP_SOCIAL_LOGIN_ENABLE=false
```

`VITE_APP_QRCODE_LOGIN_ENABLE` 和 `VITE_APP_REGISTER_ENABLE` 分别控制扫码与注册。开关只控制入口，服务端仍决定是否允许操作。环境文件修改后重启；`VITE_*` 会进入客户端，不放数据库密码、令牌或私钥。

### 4. 启动服务

以下命令二选一。使用 [开发脚本](scripts/dev.sh) 或等价的 PowerShell 命令，固定监听 `127.0.0.1:5666`；端口占用时直接报错，不自动换端口。

```bash
bash scripts/dev.sh
```

```powershell
$env:BROWSER = 'none'
pnpm --dir apps/web-antd exec vite --mode development --host 127.0.0.1 --port 5666 --strictPort
```

## 联调验收

服务运行后，另开终端执行。以下按默认代理配置检查；若用了绝对 API 地址，业务探测改用该地址。

```sh
node -e "fetch('http://127.0.0.1:5666/').then(r=>{console.log('Web',r.status);if(r.status!=200)process.exitCode=1})"
node -e "fetch('http://127.0.0.1:5666/admin-api/system/tenant/simple-list').then(r=>r.json()).then(b=>{if(b.code===0 && b.data?.length)console.log('proxy tenants',b.data.length);else process.exitCode=1})"
```

1. 首页应返回 HTTP 200，代理返回的租户应与直连一致。只拿到 HTML 首页不代表 API 正常。
2. 有测试授权时，用团队提供的账号和租户，通过同一 API 基址调用 `POST /system/auth/login`（`tenant-id` 请求头，JSON 传 `username`、`password`）。启用验证码时走正常验证流程。
3. 携带相同租户与 `Authorization: Bearer <accessToken>`，检查 `GET /system/auth/get-permission-info` 的用户、角色和菜单；管理员再查 `GET /system/dict-data/simple-list`，确认 `system_menu_type` 有 3 项、`system_data_scope` 有 5 项。
4. 检查 `GET /system/notify-message/get-unread-count` 返回非负数。使用后调用 `POST /system/auth/logout` 注销本次测试会话。每步检查 JSON `code=0`。无测试凭据时停在匿名探测。

## 开发定位与排障

| 现象或任务 | 从这里查 |
| --- | --- |
| 后端直连通、Web 报 502 或返回 HTML | 核对代理目标、端口、`localhost` 解析、环境覆盖和路径重写。确认 Vite 使用本仓 [配置](apps/web-antd/vite.config.ts) |
| 401、菜单缺失或按钮不可见 | [请求拦截器](apps/web-antd/src/api/request.ts) → [登录状态](apps/web-antd/src/store/auth.ts) → [路由守卫](apps/web-antd/src/router/guard.ts)。核对租户、权限和动态菜单，字典升级后重新登录 |
| 公告未即时显示 | 管理端每两分钟轮询未读数，打开面板时重新拉取。推送只允许选择后端已启用的通道 |
| 新增页面或接入生成代码 | [API 封装](apps/web-antd/src/api/) → [页面](apps/web-antd/src/views/) → [路由](apps/web-antd/src/router/)。后端菜单组件路径对应 `views` 下的相对路径；生成器选 `41` 经典 Ant Design 标准模板 |
| 修改共享能力 | 应用专属逻辑留在 `apps/web-antd/src`。跨应用复用才进入 [packages](packages/)，通过公开导出消费。工具链在 [internal](internal/) |

## 验证与交付

服务停稳或使用独立副本后执行 `bash scripts/check.sh`。无 Bash 时依次执行 `pnpm --dir apps/web-antd run typecheck`、`pnpm exec vitest run`、`pnpm --dir apps/web-antd run build`，失败即停。产物在 `apps/web-antd/dist/`。脚本不含静态检查；改动脚本和 Vue 文件另跑 ESLint，Vue 和样式另跑 Stylelint。共享包改动还要执行 `pnpm run check:type`。

AI 汇报时说明：实际目录和版本、启动或复用的服务、执行的检查及结果、未验证项。接口成功不代表页面已验收。不要回显凭据、令牌或完整请求头。只停止本次启动且确认应停止的进程（前台服务用 Ctrl+C）。

详细门禁见[验证要求](.ai-spec/verification.md)。

## 许可

Copyright (c) 2026 Youxu（有序）。本项目自有代码采用 [MIT License](LICENSE)。第三方代码和资源保留各自的许可，见 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES) 及组件附带声明。
