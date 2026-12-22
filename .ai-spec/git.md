# 管理端 Git 交付

1. 在本仓核对 `git rev-parse --show-toplevel`、`git status --short` 和 `git diff`。未跟踪文件需单独检查，不以空差异认定没有改动。
2. 获准提交时按文件选择同一目的的更改。核对 `git diff --cached` 和 `git diff --cached --check`，包括依赖声明、锁文件和新增文件，按[验证要求](verification.md)检查后再提交。
3. 提交说明遵循 [Commitlint 配置](../.commitlintrc.js)，说明目的、兼容范围和验证结果。检查 [Lefthook](../lefthook.yml) 自动修复后的暂存内容；钩子失败要修复后重试，不关闭规则或绕过钩子。
4. 独立维护本仓历史。配套交付时核对两端目标提交、标签和兼容关系；执行权限见[依据与授权](principles.md#依据与授权)。
