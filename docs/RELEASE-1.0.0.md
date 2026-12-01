# ArkTSUp v1.0.0 — 首个稳定版

v1.0.0 是**稳定性版本**：不新增功能，专注语义层在 Windows 平台的修复与健壮性，并给出 API 与规则集的稳定承诺。规则 **77 条**、测试 **137 个用例全绿**、真实工程回归 **0 误报**。

## 修复（本版核心）

全部集中在语义分析层（D3）与启动健壮性，均为 Windows 平台实际可触发的问题：

1. **影子工程路径规范化** — TypeScript 5.x 的 `normalizePath` 会把路径分隔符统一为 `/`，导致 Windows 上 `getSourceFiles()` 返回的 `fileName` 与影子映射 key（`\` 形式）永远不匹配，语义层**静默退化为纯语法模式**（跨文件类型判定、Record 豁免、自定义 utility 豁免全部失效）。映射 key 现已统一为 TS 内部形式。
2. **位置键切分修复** — `posKey`（`file:line:col`）的切分使用 `indexOf(':')`，在 Windows 盘符（`C:`）处提前截断，豁免/升级位置映射永远 miss，结果以 shadow 路径泄漏。现从右侧切分，映射恢复正确。
3. **类型别名穿透** — `type T1 = Record<string, number>` 实例化后 `aliasSymbol` 为 `T1`（覆盖内置名），索引访问被误升级为 error。现向下展开别名声明的 RHS 判定，真实工程常见别名写法不再误报。
4. **版本号读取多布局降级** — `check` 命令的版本号原为模块加载期裸 `require`（绝对路径），在 VS Code 插件等打包布局下会让整个 CLI 崩溃。现与 `--help` 一致采用多布局尝试 + 降级，任何布局下都能启动。

## 验证

- **测试**：137/137 通过（含此前失败的 3 个 D3 语义用例）
- **真实工程回归**：KTMStudio（23 文件）0 error / 0 warning，与历史基线一致
- TypeScript 5.9.3 环境下验证（含版本行为变化适配）

## 稳定承诺

- `check` / `json2ts` / `migrate` / `resource` / `template` 五个命令的参数、输出格式、退出码在 1.x 内保持兼容
- `src/index.ts` 与 `src/lib/*` 的公共导出 API（VS Code 插件等库调用方依赖）不删除、不改名、不改签名
- 77 条规则的判定语义冻结；后续新规则以 `1.x` 小版本追加

## 数字

- 规则 **77 条**，逐条溯源官方文档与官方样本（[RULES.md](RULES.md)、[ARKTS-PITFALLS.md](ARKTS-PITFALLS.md)）
- 测试 **137 个用例**，含 fuzz、回归脚本与真实工程基线（9 个开源鸿蒙工程）
- `@ohos` 模块最低版本表 **527 个**（数据源 `interface_sdk-js`）
- 随附 DevEco Studio 插件与 VS Code 扩展

## 安装

```bash
npm install -g arktsup
arktsup check src/main/ets              # 扫描
arktsup check src/main/ets --fix        # 自动修复可修的项
arktsup check src/main/ets --report out/report.html
```

> **npm 已同步**：`arktsup@1.0.0` 已通过 Trusted Publishing（GitHub OIDC，带 provenance）发布到 npm registry，`latest` 指向本版本。

**Full Changelog**: https://github.com/YanCeecha/ArkTSUp/compare/v0.9.0...v1.0.0
