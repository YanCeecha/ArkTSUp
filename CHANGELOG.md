# Changelog

所有显著变更记录于此。格式参考 [Keep a Changelog](https://keepachangelog.com/)，版本号遵循 [SemVer](https://semver.org/)。

## [Unreleased] — 2.0.0-alpha（开发中，spec 见 `docs/SPEC-2.0.md`）

### 新增

- **C1 双模式引擎**：`check --lang arkts12`（ArkTS 1.2 / ets-static 静态方言；别名 `1.2` / `ets-static`；
  模式选择链 CLI > `.arktsuprc lang` > 默认 `arkts11`）。新增 **9 条 1.2 专属规则**
  （枚举索引访问 / `constructor` 访问 / 子类显式 super / 可选元组 / 稀疏数组 / 默认参数次序 /
  @Concurrent 闭包 / tagged templates / extends 表达式），逐条溯源 OpenHarmony 官方文档
  （docs PR 88467 / 93900），见 [docs/RULES-1.2.md](docs/RULES-1.2.md)（含诚实未覆盖清单）
- `check --list-rules [--lang] [--format json]`：规则元数据全表（ruleId / 级别 / 适用模式 / 来源 / 覆盖度）
- `.arktsuprc` schema v2：`lang` + 模式作用域级别覆盖 `rules11` / `rules12`（v1 配置全兼容，
  裸 `rules` 作用于当前生效模式；配置指纹接入增量缓存）
- `--format json` 顶层新增 `lang` / `semantic` / `version` 字段（只增不改）
- 公共导出 API 扩展（只增）：`LangMode` / `LANG_PROFILES` / `normalizeLang` / `resolveLangMode` /
  `listRuleMetadata` / `listUncovered` / `runArkTs12Extras` / `builtinRuleEntries`
- **1.0 性能基线固化**（2.0 优化锚点）：500 文件确定性语料（`scripts/bench.mjs`，seed=42 可复现），
  CLI 冷跑中位 **2973ms** / 增量缓存命中 **280ms** / 进程内检查流 **3446ms**；
  findings 稳定哈希锚点见 [docs/perf-baseline-1.0.json](docs/perf-baseline-1.0.json) 与 [docs/QUALITY-REPORT.md](docs/QUALITY-REPORT.md) §7

### 兼容性

- 默认行为（arkts11）与 1.0.0 完全一致：500 文件语料 findings 哈希逐字节复现 1.0 基线
  （`b7d8ea9e…`）；测试 **154/154** 全绿（137 原有 + 17 新增）
- 配置指纹新增 lang/rules11/rules12 输入——升级后首次目录检查全量重扫一次（缓存重建），属预期行为

## [1.0.0] — 2026-12-01

首个稳定版：不新增功能，专注语义层 Windows 修复与启动健壮性，给出 1.x 兼容承诺（命令参数/输出/退出码、公共导出 API、77 条规则语义冻结）。

### 修复

- **语义层（D3）Windows 全量失效**：TS 5.x 将影子工程路径规范化为 `/`，与映射 key（`\`）永不匹配，语义分析静默退化为纯语法模式；映射 key 统一为 TS 内部形式（`src/lib/semantic.ts`）
- **位置键盘符截断**：`posKey` 切分误用 `indexOf(':')`，Windows 盘符 `C:` 导致豁免/升级位置映射永远 miss；改从右侧切分
- **类型别名误报**：`type T1 = Record<...>` 实例化后 `aliasSymbol` 为 `T1`，索引访问被误升级 error；现穿透别名声明 RHS 判定
- **版本号读取崩溃**：`check` 模块加载期裸 `require` 在插件布局下崩溃整个 CLI；改多布局尝试 + 降级

### 验证

- 137/137 测试通过（含此前失败的 3 个 D3 用例）
- KTMStudio 真实工程回归 0 误报（与历史基线一致）

## [0.9.0] — 2026-11-19

规则 65 → **77 条**；语义级分析与工程级报告能力补齐。

- `check --report`：HTML / JSON 工程迁移报告（含 `--fix` 修复统计）
- 语义分析（TypeChecker）：`propsByIndex` 类型感知；跨文件 `import` 类型（影子 `.ts` 方案）；用户自定义 `Omit` / `Pick` 识别
- `check --api-version`：527 个 `@ohos` 模块最低版本表（数据源 `interface_sdk-js`）
- 增量缓存 `.arktsup-cache.json`；`.arktsuprc` 声明式规则自定义（级别覆盖 + `customRules` AST 选择器 DSL）
- `--fix` 扩展：解构拆分、索引转点号、`catch` 去类型标注；`--watch` / `--staged` / `--format markdown` / `gen-comments` / `preview`
- fuzz 测试；DevEco Studio 插件（0.2.1）与 VS Code 扩展

## [0.8.0]

- 增量扫描/缓存（D4）：全文件未变秒出，配置指纹接入缓存失效
- `--fix` 全面化（D5）：`obj['k']→obj.k`、`catch (e:T)→catch (e)`

## [0.7.0]

- TypeChecker 语义分析（D3）：`propsByIndex` 豁免/升级、`untypedObjectLiteral` 类上下文豁免、`utilityType` 自定义类型识别

## [0.6.0]

- API 版本兼容检查（D1）：`check --api-version`
- 工程迁移报告（D2）：`check --report`（HTML/JSON）

## [0.5.0]

- migrate / resource / template 命令集；CI 一键接入（GitHub Action + pre-commit）

## [0.1.5 – 0.1.7]

- check 命令起步：规则 27 → 49 → 61 条（逐条对照官方 recipe）
- json2ts 命令；npm 首发与 Trusted Publishing 接入
