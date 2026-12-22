# 有序 Youxu 管理端

独立 pnpm 工作区，使用 Vue 3、TypeScript 和经典 Ant Design Vue。使用 Node.js 22.18+（22.x）或 24.12+（24.x）、pnpm 11.16.0。命令从本仓库根目录执行。

## 本地运行

```sh
pnpm install --frozen-lockfile
./scripts/dev.sh
```

访问 `http://127.0.0.1:5666/`。开发服务器只监听本机，`/admin-api` 代理到本机 48080 端口，可单独启动服务端，无需固定两个仓库的相对位置。按 Ctrl+C 停止。

## 工程规范

开发和审查从[管理端工程规范索引](.ai-spec/README.md)开始。静态检查、测试和构建命令见[验证要求](.ai-spec/verification.md)。

第三方许可见 [THIRD_PARTY_NOTICES](THIRD_PARTY_NOTICES)。
