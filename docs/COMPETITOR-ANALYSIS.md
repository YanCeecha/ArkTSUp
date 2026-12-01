# ArkTS 开发工具竞品对比与 ArkTSUp 1.0.0 差异化路线

> 调研日期：2026-08-16 · 目的：为 v1.0.0 落地前确定差异化功能（避免水 PR——每个功能需有竞品空白依据 + 测试 + 回归证据）

## 1. 竞品地图

| 竞品 | 类型 | 规则引擎 | 自动修复 | 迁移工具 | API 版本检查 | 生态/分发 | 证据 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **CodeLinter**（华为官方） | DevEco Studio 内置 + 命令行 | 内置规则集（可配置） | 有限 | 无 | ✅ apiCompatibilityCheck | IDE 内置 / 命令行 codelinter | [官方文档](https://developer.huawei.com/consumer/en/doc/harmonyos-guides-V2/hos-code-linter-0000001363071681-V2) |
| **ets2panda**（OpenHarmony 官方） | 编译器内置 linter | 80 recipe（ArkTSUp 规则来源） | 无 | 无 | 无 | 编译器组件，不可独立分发 | [arkcompiler_ets_frontend](https://github.com/openharmony/arkcompiler_ets_frontend) |
| **oxc-ark / oxk**（ohos-rs） | Rust CLI + NAPI | oxlint + arkts 插件规则（需配置启用） | 无 | 无 | ✅ system-api-version | npm @ohos-rs/oxk / cargo | [oxc-ark](https://github.com/ohos-rs/oxc-ark) |
| **ohosvscode/arkTS** | VSCode 插件 | 集成 codelinter（非自研） | 无 | 无 | 无 | VSCode 市场 | [arkTS](https://github.com/ohosvscode/arkTS) |
| **ArkTSUp**（本项目） | npm CLI + CI Action + pre-commit | **77 条（全部官方溯源 + 误报率验证）** | ✅ 多规则（any/var/断言/解构拆分） | ✅ migrate @ohos→@kit | ❌ 缺 | npm + GitHub Action + VS Code 插件 | 本仓库 docs/QUALITY-REPORT.md |

## 2. 逐竞品要点

### CodeLinter（华为官方，最强 IDE 集成）
- 内置规则集 + 可配置（json 规则文件），含 API 兼容性检查（apiCompatibilityCheck）与 @kit 迁移建议
- 命令行 codelinter 可脱离 IDE，但依赖 DevEco 工具链；修复能力有限（多为手动确认）
- 定位：IDE 内实时体验。**弱项：无独立 CLI 一键修复、无工程级迁移、无 CI 友好输出**

### ets2panda（官方编译器 linter）
- 80 个 recipe 是 ArkTS 限制的权威来源（ArkTSUp 规则全部溯源到它）
- 不可独立分发：随编译器运行，仅 IDE 构建链路可见；无 CLI/无修复/无 CI 集成

### oxc-ark / oxk（Rust/OXC 超快 lint）
- 基于 oxlint（Rust），arkts 插件注册 ArkTS 迁移规则；规则需在配置中显式启用
- **system-api-version**：检查 @ohos.*/@kit.* 导入 API 的 minApiVersion 兼容（ArkTSUp 缺失）
- 明确声明类型敏感规则采用保守实现（与 ArkTSUp 当前一致）
- 弱项：规则少、需自建配置、无修复/迁移/资源工具、16★ 生态早期

### ohosvscode/arkTS（VSCode 生态插件）
- 补全/跳转/代码浏览 + 集成 codelinter 检测；861★，VSCode 鸿蒙体验先行者
- 不自研规则引擎；无 CLI

## 3. ArkTSUp 现状优势（已确立）

1. **规则可信度**：77 条全部官方 recipe 溯源 + 4585 官方样本 0 误报 + 9 真实工程基线（竞品均无此证据文化）
2. **自动修复**：any→Object / var→let / 断言改写 / 解构拆分——竞品无
3. **工程工具链**：migrate（@ohos→@kit 一键）/ resource / template / json2ts——竞品无
4. **CI/DevOps 生态**：npm CLI + 可复用 GitHub Action + pre-commit 一键——CodeLinter 需 DevEco 工具链

## 4. 竞品空白 → 1.0.0 差异化功能（按优先级）

| # | 差异化功能 | 竞品依据（空白点） | 1.0.0 前落地版本 |
| --- | --- | --- | --- |
| D1 | **API 版本兼容检查**（check --api-version，结合 migrate 给升级路径） | oxc-ark system-api-version 有但规则少；CodeLinter 仅 IDE 内 | ✅ v0.6 已完成（527 模块版本表，数据源 interface_sdk-js） |
| D2 | **工程迁移报告**（--fix 后生成 HTML/JSON 迁移前后 diff 报告） | 全部竞品只检查不修、无报告 | ✅ v0.6 已完成（--report，HTML/JSON + 修复统计） |
| D3 | **TypeChecker 语义分析**（propsByIndex 豁免/升级 / untypedObjectLiteral 防御性豁免 / utilityType 自定义类型；影子 .ts + createProgram，跨文件类型信息可用） | oxc-ark 明言保守启发式；这是技术壁垒 | ✅ v0.7 已完成（112 测试全绿，官方样本回归见 QUALITY-REPORT §3.8） |
| D4 | **增量扫描/缓存**（大工程只扫变更文件，性能对标 oxc-ark 的 Rust 速度） | oxc-ark 快但无缓存语义；ArkTSUp 用缓存追平体验 | ✅ v0.8 已完成（.arktsup-cache.json，全文件未变秒出，命中/失效一致性验证） |
| D5 | **--fix 全面化**（索引访问转点号 / catch 去类型标注） | 竞品修复能力为零 | ✅ v0.8 已完成（obj['k']→obj.k、catch (e:T)→catch (e)，114+ 测试） |
| D6 | **规则自定义**（.arktsuprc 声明式自定义规则） | 竞品规则集均封闭 | ✅ v0.9 已完成（内置规则级别覆盖 rules + customRules AST 选择器 DSL；配置指纹接入 D4 缓存，--watch/--staged 全链路生效，见 docs/RULES.md「规则自定义」） |

## 5. 1.0.0 版本路线

- **v0.6.0**：D1 API 版本兼容检查 + D2 工程迁移报告 ✅
- **v0.7.0**：D3 TypeChecker 语义分析（三大局限修复）✅
- **v0.8.0**：D4 增量缓存 + D5 --fix 全面化 ✅
- **v0.9.0**：D6 规则自定义 + 生态完善 ✅
- **v1.0.0**：稳定性打磨、全量回归、官方文档、正式发布

> 防"水 PR"门禁（延续）：每个功能必须有竞品依据（本报告）+ 单测 + 官方 samples 回归 + 真实工程验证，缺一不可。

## 6. 竞品复核（2026-12-01，v1.0.0 发布时）

> 距首次调研 4 个半月，两个竞品均有实质演进。本节修正 §1–§3 中已过时的表述，为传播物料与 1.x 路线提供最新依据。

### 6.1 codelinter CLI（官方）——能力大幅补齐

依据：[codelinter 命令行文档](https://developer.huawei.com/consumer/cn/doc/doccenter-deveco-studio/ide-command-line-codelinter)（更新至 2026-09/10）。

| 能力 | 8 月调研结论 | 2026-12 实测（文档） | 影响 |
| --- | --- | --- | --- |
| 独立 CLI | "依赖 DevEco 工具链" | 独立分发，配置环境变量即可用 | §3-4 优势表述过时 |
| 自动修复 | "修复能力有限" | **`--fix` 执行 QuickFix** | D5 的"竞品修复为零"不再成立 |
| 检查报告 | 无 | **`--format default/json/xml/html`** + `--output` | D2 的报告差异化被部分追平 |
| 增量检查 | 无 | **`--incremental/-i`**（Git 增量文件） | D4 需重新表述（见下） |
| CI 门禁 | 无 | **`--exit-on error,warn`** 非零退出码 | 门禁能力追平 |

**仍然成立的差异**：规则集封闭（官方 ruleSet 仅可开关，不支持自定义规则逻辑）；ESLint 语法层架构，无 TypeChecker 语义判定；无 json2ts/template/resource 工具链；安装需单独下载解压（npm 一行 vs 手动配置）。

**D4 需重新表述**：codelinter 的 `--incremental` 是 Git 文件级增量（对变更文件重扫），ArkTSUp 的指纹缓存是"全量未变直接复用结果 + 变更文件重扫"，语义不同且缓存对二次扫描更快（秒出 vs 重扫变更集），但"竞品无增量"的说法废止。

### 6.2 oxk（oxc-ark）——上游跟进与 API 26 对齐

依据：[oxc-ark README](https://github.com/ohos-rs/oxc-ark)（更新至 2025-12/2026）。

- 上游跟进：OXC 0.153.0 / oxlint 1.87.0 / oxfmt 0.72.0，Rust 1.99 构建
- `system-api-version` 规则成熟：minApiVersion 可配置，**版本表对齐 HarmonyOS API 26 SDK**（数据源官方化）——D1 的"规则少"表述收敛为"有，但无 migrate 升级路径联动"
- **ets-static 模式**：支持 ArkTS 1.2 静态 ETS（显式 `--lang ets-static`）——ArkTSUp 当前覆盖 ArkTS 1.1
- oxfmt 格式化器与 LSP 集成进入工具面

### 6.3 新信号：学术阵营入场

[HapCheck](https://dl.acm.org/doi/10.1145/3786583.3786895)（2026-07，ACM）：面向 OpenHarmony 的 DSL 静态缺陷检测框架，内嵌 DSL 定义 ArkTS 语义规则。学术原型暂无分发生态，但说明"ArkTS 语义级规则定义"正在成为方向——与 ArkTSUp 的 customRules DSL 思路同向。

### 6.4 修正后的差异化坐标（传播物料以此为准）

| 能力 | ArkTSUp | codelinter CLI | oxk |
| --- | --- | --- | --- |
| TypeChecker 语义判定（跨文件） | ✅ | ❌（ESLint 语法层） | ❌（保守启发式） |
| 逐条规则溯源文档 | ✅ | ❌ | ❌ |
| 免写代码自定义规则（AST 选择器 DSL） | ✅ | ❌（ruleSet 封闭） | 插件级（需写 Rust/JS） |
| json2ts / template / resource | ✅ | ❌ | ❌ |
| API 版本检查 + migrate 升级路径联动 | ✅（527 模块） | ❌（有 apiCompatibilityCheck，IDE 内） | ✅（API 26） |
| `--fix` 自动修复 | ✅ | ✅（已追平表层） | ❌ |
| HTML/JSON 报告 | ✅（含修复统计） | ✅（已追平表层） | JSON |
| 增量 | ✅ 指纹缓存 | ✅ Git 增量 | ❌ |
| 分发 | npm 一行 | 下载解压配环境变量 | npm/cargo |

**1.x 启示**：D2/D5 的表层差异已被官方追平，壁垒收敛为三件事——**语义层精确度、迁移全流程工具链、规则可信度体系**。1.x 优先级建议：语义规则扩容（对齐 ets-static/ArkTS 1.2 是硬需求）> 与 oxk 的兼容基准（借用其 oxlint 生态做交叉验证）> 报告形态差异化（修复统计 + 升级路径推荐）。
