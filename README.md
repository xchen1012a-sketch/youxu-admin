# 有序 Youxu · Web 管理端

## 项目简介

Vue 3 + TypeScript + Ant Design Vue，主应用为 `@youxu/web-antd`。
可单独安装、启动、测试和构建。登录与业务操作需要兼容的 `/admin-api`，不依赖 UniApp 或后端源码。

## 快速启动

在本仓根目录执行，已有代码跳过克隆。Node.js 用 `22.18+`（22.x）或 `24.12+`（24.x），
pnpm 用 [packageManager](package.json) 指定的 `11.16.0`，不要沿用移动端版本。

```sh
git clone https://github.com/xchen1012a-sketch/youxu-admin.git
cd youxu-admin
node -v
pnpm -v
pnpm install --frozen-lockfile
```

### 连接后端

- **已有 API**：直接使用团队提供的地址，无需创建数据库或拉取服务端。
- **自建后端**：按 `youxu-server` 的 README 准备 MySQL、Redis 并启动服务。仅新库执行一次服务端 `sql/youxu.sql`。
- **没有 API**：仍可检查页面入口和构建；登录、菜单、真实数据标为未联调。

默认 `/admin-api` 通过 [Vite 代理](apps/web-antd/vite.config.ts) 指向本机 48080。
如需直连其他环境，在 `apps/web-antd/.env.development.local` 中按需覆盖，替换示例域名并确认跨域设置：

```dotenv
VITE_GLOB_API_URL=https://dev.example.com/admin-api
VITE_BASE_URL=https://dev.example.com
```

单改 `VITE_BASE_URL` 不会切换代理。保持代理模式时，核对 `target` 与路径重写，避免重复拼接前缀。
修改后重启。客户端变量公开；`VITE_APP_DEFAULT_USERNAME`、`VITE_APP_DEFAULT_PASSWORD` 只限本机开发覆盖。

### 启动

以下命令二选一，默认登录页 `http://127.0.0.1:5666/auth/login`。

```bash
bash scripts/dev.sh
```

```powershell
$env:BROWSER = 'none'
pnpm --dir apps/web-antd exec vite --mode development --host 127.0.0.1 --port 5666 --strictPort
```

### 联调验收

另开终端（PowerShell 使用 `curl.exe`）。默认代理模式下，比较下面两个请求的租户列表；直连时改测实际 API 地址。

```sh
curl -fsS http://127.0.0.1:48080/admin-api/system/tenant/simple-list
curl -fsS http://127.0.0.1:5666/admin-api/system/tenant/simple-list
```

预期业务码 `code=0` 且包含目标租户。使用授权账号验证登录、本人权限、动态菜单及退出。
管理员应能选择三种菜单类型和五种数据范围；缺项时先核对服务端字典，不能只看首页是否返回 200。

## 新项目初始化（AI）

1. 先确认组合：通常为后端 + Web，也可只接现有 API。未选 UniApp 时不拉取、不建目录、不要求移动端验收。
2. 收集项目名、英文标识、品牌和 Logo、API 基址、租户与登录方式、目标仓库。复用已有答案，缺失资源先标明。
3. 在独立副本修改 `apps/web-antd/.env` 的 `VITE_APP_TITLE`、`VITE_APP_NAMESPACE`，检查缓存隔离。保留 `@youxu/web-antd` 和共享包名；确需改名再同步工作区引用、脚本与锁文件。
4. 替换 [public](apps/web-antd/public/) 下的 Logo、favicon 和多尺寸图标，核对 [HTML](apps/web-antd/index.html) 与 [偏好配置](apps/web-antd/src/preferences.ts)。保留框架、主题、许可和第三方声明。
5. 按后端能力设置 `VITE_APP_TENANT_ENABLE`、`VITE_APP_CAPTCHA_ENABLE`。短信、找回、社交、扫码、注册开关见 `apps/web-antd/.env`，例如 `VITE_APP_SMS_LOGIN_ENABLE=false`。隐藏入口不等于关闭接口。
6. 对照 [API](apps/web-antd/src/api/) 和 [视图](apps/web-antd/src/views/) 核对菜单组件路径与权限码。构建后查标题、图标、接口地址和旧品牌残留。授权后再绑定新仓库。

## 测试与构建

```sh
pnpm run check
bash scripts/check.sh
```

第一条检查依赖、类型与拼写；第二条运行应用类型检查、工作区测试及生产构建。
无 Bash 时依次执行以下命令替代第二条，遇错停止：

```sh
pnpm --dir apps/web-antd run typecheck
pnpm exec vitest run
pnpm --dir apps/web-antd run build
```

产物在 `apps/web-antd/dist/`。生产基址核对注入的运行时配置，不依赖开发代理。
[GitHub](.github/workflows/ci.yml) / [Gitea](.gitea/workflows/ci.yml) 主分支检查通过后归档，不自动部署。

## 开发规范

AI 从 [AGENTS.md](AGENTS.md) 或 [CLAUDE.md](CLAUDE.md) 进入[工程规范](.ai-spec/README.md)。
Copyright (c) 2026 Youxu（有序） · [MIT](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES)
