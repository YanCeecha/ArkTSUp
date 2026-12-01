# ArkTSUp 2.0（arktsup_v2）需求规格

> 调研与编制日期：2026-12-01 · 前置版本：v1.0.0（已发布，[RELEASE-1.0.0.md](RELEASE-1.0.0.md)）
> 竞品依据：[COMPETITOR-ANALYSIS.md](COMPETITOR-ANALYSIS.md) §6（2026-12-01 复核版）
> 防水 PR 门禁延续：每个能力必须有竞品空白依据（本 spec 引用）+ 单测 + 官方样本回归 + 真实工程验证 + 文档，缺一不可。

# **1. 组件定位**

## **1.1 核心职责**

本组件是 ArkTSUp CLI 工具集（npm 包 arktsup，v1.0.0 → v2.0.0）的**大版本演进**：将产品定位从「语法级 ArkTS linter + 提效工具集」升级为「**语义精确 + 双模式（ArkTS 1.1 / 1.2）+ 迁移全流程**的 ArkTS 工具链平台」。

一句话：在 1.x 稳定承诺的兼容面之上，用 2.0（major）落地竞品分析 §6.4 收敛的三大壁垒——**语义层精确度、迁移全流程工具链、规则可信度体系**，并以 ArkTS 1.2（ets-static）支持回应 oxc-ark 已落地的硬需求。

## **1.2 核心输入**

1. **v1.0.0 代码基线**：`src/` 下 21 个 TypeScript 源文件（约 5800 行），5 个命令（check / json2ts / migrate / resource / template）、14 个库模块；语义分析为「影子 .ts 临时目录 + createProgram」实现（`src/lib/semantic.ts`）；
2. **1.x 稳定承诺**（docs/RELEASE-1.0.0.md「稳定承诺」节）：五个命令参数/输出/退出码 1.x 兼容；公共导出 API 不删除/不改名/不改签名；77 条规则判定语义冻结（1.x 内新规则仅以小版本追加）——2.0 的破坏性变更只能发生在本 spec §8 明确列出的清单内；
3. **竞品复核证据**（COMPETITOR-ANALYSIS.md §6，2026-12-01）：
   - §6.1 codelinter CLI 已补齐独立 CLI / `--fix` / `--format json,xml,html` / `--incremental` / `--exit-on` 门禁——D2/D5 表层差异被官方追平；
   - §6.2 oxk（oxc-ark）：`system-api-version` 对齐 API 26、`--lang ets-static` 支持 ArkTS 1.2、oxfmt + LSP 进入工具面；
   - §6.3 HapCheck（ACM 2026-07）：ArkTS 语义级规则 DSL 成为学术方向；
   - §6.4 壁垒收敛与 1.x 优先级建议（语义规则扩容 > oxk 交叉验证 > 报告形态差异化）；
4. **既有资产**：77 条规则溯源文档（docs/RULES.md）、4585 官方样本回归基线（scripts/regress-samples.sh）、9 个真实工程基线、527 模块版本表（`src/lib/api-versions.ts`）、`.arktsuprc` v1 配置 DSL（`src/lib/config.ts` + `src/lib/custom-rules.ts`）、增量缓存（`src/lib/cache.ts`，mtime+size 指纹）。

## **1.3 核心输出**

1. **双模式检查引擎**：同一 CLI 按 ArkTS 1.1（现状 77 条，语义冻结）与 ArkTS 1.2 / ets-static（新规则集，逐条官方溯源）双模式判定；
2. **语义引擎 v2**：以内存 CompilerHost（`.ets` → 虚拟 `.ts` sourceFile）替换影子 .ts 临时目录方案，解锁 recipe30（结构化类型）与 recipe147（`.ts` 依赖 `.ets` 的 import 图分析），并精确化 `noImplicitReturnTypes` / `untypedObjectLiteral`；
3. **迁移全流程命令**：新增 `arktsup upgrade`，串联 api-version 检查 + @ohos→@kit 迁移 + 废弃 API 升级路径，输出风险分级、可修复标注与 HTML/JSON 升级计划报告；
4. **规则可信度体系**：customRules DSL v2（语义条件选择器）、与 oxk 的同语料交叉验证基准、规则元数据（source / 误报率 / 适用 mode）随包发布；
5. **LSP 服务（stretch）**：`arktsup lsp` stdio 模式，VS Code 插件切换为 LSP 消费；
6. **性能提升**：worker_threads 并行扫描 + 缓存 v2（内容哈希指纹、语义结果缓存、TS program 复用），全量扫描耗时 ≤ 1.0 基线的 50%；
7. **全绿的测试套件**：1.x 既有 137 用例不改语义全数通过；新增用例覆盖全部 2.0 能力；1.1 语料误报基线（错误级 1/3327）不破。

## **1.4 职责边界**

本组件**不做**以下事项：

1. **不破坏 1.x 兼容承诺**：五个既有命令的既有参数/输出/退出码在 2.0 默认行为下保持兼容；公共导出 API 只增不改；ArkTS 1.1 模式下 77 条规则语义不变（变更仅限 §8 清单）；
2. **不更换构建工具链**：保持 tsc + node:test，不引入打包器/格式化器/新测试框架；
3. **不引入 Rust/NAPI 重写**：性能目标靠并行 + 缓存 + program 复用达成，不做 native 化；
4. **不重写竞品已追平的表层能力**：`--fix`、HTML/JSON 报告、增量门禁已在 1.x 具备且 codelinter 追平，2.0 只做「修复统计 + 升级路径推荐」的报告深化，不再以表层能力为卖点立项；
5. **不触碰 DevEco 插件工程**：`deveco-plugin/` 维持骨架现状（1.x 遗留项，仅在 C5 stretch 中评估是否折叠进 2.0 发布范围）；
6. **不做 rules 调优以外的规则重构**：77 条规则的判定逻辑实现可不改动；仅 C2 列名的四条规则按 spec 精确化（精确化只减误报/升精度，判定方向不变）。

# **2. 领域术语**

**语言模式（Lang Mode / LangProfile）**
: 检查引擎按 ArkTS 语言版本区分的判定配置集。`arkts11`（默认，等价现状 77 条规则）、`arkts12`（ets-static，按官方 ArkTS 1.2 静态语法文档定义的新规则集）。规则可标注适用模式；同一规则在两个模式下可有不同判定语义（这是模式差异，不是对 1.1 的破坏）。

**ets-static（ArkTS 1.2）**
: HarmonyOS NEXT 后续版本的静态 ArkTS 方言（oxc-ark 以 `--lang ets-static` 支持，见 §6.2）。2.0 通过 `--lang` / 配置 / 工程标记三种入口启用（§5.1）。

**语义引擎 v2（In-memory CompilerHost）**
: 用 TypeScript CompilerHost 在内存中把 `.ets` 源码包装为虚拟 `.ts` sourceFile 并 `createProgram` 的实现，取代 1.x 的「影子 .ts 临时目录」方案。对外判定结果与 1.x 一致，但根除 Windows 路径规范化类缺陷（CHANGELOG 1.0.0 修复项的根因），并使跨文件/跨语言（`.ts` 依赖 `.ets`）分析成为可能。

**升级计划（UpgradePlan）**
: `arktsup upgrade` 的输出物：当前 API 版本 → 目标 API 版本的变更项清单，每项含类型（@ohos→@kit 迁移 / 废弃 API / minApiVersion 不兼容）、风险分级、是否可自动修复（--fix）、修复动作与官方文档出处。

**语义条件选择器（Semantic Selector，DSL v2）**
: customRules 选择器在 1.x 语法层条件（类型名 + name/text/kind 属性 + `>` 祖先链 + 正则）之上新增的语义谓词：`typeOf`（表达式静态类型判定）、`baseType`（符号基类型判定）。语法层条件不变、全部向后兼容。

**交叉验证基准（Cross-Validation Benchmark）**
: 固定语料（官方样本子集 + 合成用例）上，ArkTSUp 与 oxk 的规则判定分歧报告。分歧不是缺陷清单，是「语义精确度 vs 保守启发式」的差异证据，用于规则元数据与路线校准（§6.4 优先级 2）。

**缓存 v2（CacheV2）**
: 以内容哈希（替换 mtime+size 指纹）为主键的增量缓存，新增 per-mode 结果隔离与语义结果缓存条目；命中语义与 1.x 相同（全文件未变秒出、变更文件重扫），额外支持 git 无关的内容级失效。

**规则元数据（Rule Metadata）**
: 随 npm 包发布的结构化规则清单：ruleId、名称、级别、适用 mode、官方来源（recipe/文档链接）、误报率证据（样本回归数据）、可用 fix 动作。供给报告渲染与交叉验证脚本消费。

**破坏性变更清单（§8）**
: 2.0（major）允许发生的全部行为变更的封闭清单。清单之外任何用户可感知差异均视为缺陷。

# **3. 角色与边界**

## **3.1 核心角色**

1. **ArkTS 1.1 开发者（存量 CLI 用户）**：升级 2.0 后默认行为与 1.x 完全一致（mode 默认 arkts11）；感知的变化仅限速度（变快）与新增可选命令；
2. **ArkTS 1.2 / ets-static 先行者**：通过 `--lang` 或工程配置启用新模式，获得 1.2 规则集与语义引擎 v2 的完整判定；
3. **工程升级负责人**：使用 `arktsup upgrade` 制定 API 升级计划，在 CI 中以退出码门禁；
4. **规则贡献者**：通过 `.arktsuprc` DSL v2 编写带语义条件的自定义规则，无需写代码；
5. **CI 流水线维护者**：依赖既有退出码契约（0 / 1 / 2）与 `--format json`；2.0 新增字段只增不改（§6.1）。

## **3.2 外部系统**

1. **npm 仓库**：2.0 发布目标；`arktsup@2.x` 与 `arktsup@1.x` 并行维护窗口（1.x 仅接收关键修复）；
2. **VS Code 插件（plugin/）**：C5 完成前继续走公共导出 API；C5 完成后切换 LSP，插件侧升级与 CLI 版本解耦；
3. **oxc-ark / oxk**：交叉验证基准的外部参照（只读其 npm 分发物与公开规则定义，无运行时依赖）；
4. **interface_sdk-js**：527 模块版本表的数据源，C3 扩展时按官方仓库刷新（沿用 1.x 的溯源约定，见 `src/lib/deprecations.ts` doc 字段模式）；
5. **git**：`--staged` 工作流不变；CacheV2 使缓存对「无 git 环境」也可失效正确。

## **3.3 交互上下文**

```plantuml
@startuml
skinparam backgroundColor #FFFFFF
actor "ArkTS 1.1 开发者\n（存量，默认兼容）" as Dev11
actor "ArkTS 1.2 先行者\n（--lang / 工程标记）" as Dev12
actor "工程升级负责人\n（upgrade 报告）" as Upgrader
actor "规则贡献者\n（DSL v2）" as RuleAuthor
actor "CI 流水线\n维护者" as CI

package "arktsup 2.0" {
  [CLI 入口\n（五个命令 + upgrade + lsp）] as CLI
  [双模式检查引擎\nLangProfile: arkts11 / arkts12] as Engine
  [语义引擎 v2\nIn-memory CompilerHost] as Sem
  [迁移全流程\nmigrate + api-check + UpgradePlan] as Mig
  [规则可信度\nDSL v2 / 交叉验证 / 元数据] as Trust
  [缓存 v2 / 并行扫描] as Perf
}

Dev11 --> CLI : 默认 arkts11，行为同 1.x
Dev12 --> CLI : --lang arkts12
Upgrader --> CLI : arktsup upgrade --to API
RuleAuthor --> CLI : .arktsuprc customRules v2
CI --> CLI : check --format json（退出码门禁）

CLI --> Engine
Engine --> Sem : 精确豁免/升级判定
Engine --> Perf
Mig --> Engine : 复用 api-check / migrate 引擎
Trust --> Engine : 元数据 + 分歧证据
@enduml
```

# **4. DFX约束**

## **4.1 性能**

1. **基线先行**：2.0 开工前先固化 1.0 基线——500 文件合成基准工程（沿用 refactor_opt spec §2 的确定性生成规则）与 4585 官方样本回归子集，记录全量扫描耗时与内存峰值，基线数据写入 docs/QUALITY-REPORT.md 2.0 节；
2. **全量目标**：同硬件下 2.0 全量扫描（含语义分析）耗时 ≤ 基线 50%；对标 oxk 的 Rust 速度（D4 重表述结论：以缓存 + 并行追平体验，见 §6.2）；
3. **增量目标**：维持 1.x 语义（全文件未变秒出）；CacheV2 命中时语义结果直接复用，变更文件重扫不劣化于 1.x；
4. **并行约束**：worker_threads 并行度默认 = CPU 核数 - 1（上限 8），`--no-parallel` 可关；并行调度只改变耗时，结果集与串行逐条一致（以快照回归验证）；
5. **内存约束**：语义引擎 v2 的内存 program 峰值在 500 文件工程 ≤ 1.5 GB；超出时降级为分批 program 并在报告中标注降级（§5.2.3）。

## **4.2 可靠性**

1. **0 误报基线不破**：1.1 模式下 4585 官方样本错误级误报维持 1/3327（NDK 互操作边界案例）不变；任何 2.0 改动导致基线破位即阻断合入；
2. **真实工程回归**：9 个开源鸿蒙工程 1.1 基线 findings 逐条一致；新增 ≥ 1 个 ArkTS 1.2 真实工程验证 1.2 模式；
3. **Windows 优先**：语义引擎 v2 在内存中完成路径映射，从根上消除 1.0.0 修复的四类 Windows 缺陷（影子路径规范化、posKey 盘符切分）的复发面；CI 覆盖 windows-latest；
4. **启动健壮性**：沿用 1.0.0 的多布局尝试 + 降级模式，任何打包布局（全局 npm / npx 缓存 / VS Code 插件自包含）下可启动；
5. **LSP 可靠性**（若纳入 C5）：单请求异常不杀 server 进程，回复 Diagnostic 错误并继续服务。

## **4.3 安全性**

1. 无网络请求（沿用 1.x：版本表与规则数据随包发布，本地静态数据）；
2. LSP stdio 模式仅处理 stdin/stdout 消息，不开放端口；消息大小上限 16 MB（超过即回错）；
3. 升级计划报告 HTML 沿用 1.x `--report` 的转义约定（finding 文本全部 HTML escape，防注入）；
4. CacheV2 文件写入沿用 `.arktsup-cache.json` 的原子写（临时文件 + rename）约定。

## **4.4 可维护性**

1. **模式即数据**：LangProfile 以声明式结构定义（规则清单 + 模式判定差异 + 官方来源），新增 1.3/1.4 模式不改引擎核心；
2. **规则元数据单一事实源**：`src/lib/rule-metadata.ts` 生成 docs/RULES.md 表格与 `rules-meta.json` 发布物，杜绝文档与代码漂移；
3. 语义引擎 v2 独立模块（`src/lib/semantic-v2.ts` 与 1.x 影子实现并存至 beta 结束，回归等价后删除影子路径）；
4. 交叉验证脚本（`scripts/cross-oxk.mjs`）输出结构化 JSON，分歧结论人工评审后入库，禁止脚本自动改规则。

## **4.5 兼容性**

1. **1.x 承诺兑现面**：五个命令既有参数/输出/退出码默认行为不变；公共导出 API 只增不改（plugin/ 零改动升级）；77 条规则 1.1 模式语义冻结；
2. **配置兼容**：`.arktsuprc` v1 文件在 2.0 下自动兼容读取（行为等同现状），打印一次 deprecation 提示（含 v2 迁移指引）；不强制迁移；
3. **退出码契约**：0（无 error）/ 1（存在 error）/ 2（用法或配置错误）不变；`upgrade` 新命令遵循同一约定；
4. **JSON 输出**：`--format json` 既有字段不删除不改名；2.0 新增字段只增（§6.1）；
5. **Node 版本**：engines.node 从 >=18 调整为 >=20（§8 清单项；Node 18 官方 EOL 后不再占用测试矩阵）。

# **5. 核心能力**

## **5.1 C1 双模式检查引擎（ArkTS 1.1 / 1.2）**

> 竞品依据：oxc-ark 已支持 `--lang ets-static`（ArkTS 1.2 静态 ETS），ArkTSUp 当前仅覆盖 ArkTS 1.1——§6.2 定性为「硬需求」，§6.4 优先级 1。

### **5.1.1 业务规则**

1. **模式选择链（优先级从高到低）**：
   1. CLI 显式 `--lang arkts11 | arkts12`（别名 `1.1` / `1.2` / `ets-static`）；
   2. `.arktsuprc` v2 的 `lang` 字段；
   3. 工程配置标记：实现期对照官方 1.2 文档核实可编程读取的字段（候选：build-profile/module.json5 中的语言版本声明），能可靠读取则启用，核实失败则该入口降级为「不生效并提示」；
   4. 默认 `arkts11`（等价 1.x 现状）；
2. **LangProfile 结构**：每模式声明——规则启用清单（ruleId → 级别）、模式专属判定差异、官方文档来源；`arkts11` profile 必须等价 1.x 77 条现状（以快照回归证明）；
3. **arkts12 规则集**：对官方 ArkTS 1.2（ets-static）文档逐条溯源，产出 docs/RULES-1.2.md；规则命名沿用 recipe/官方条目溯源约定；1.1 与 1.2 共有的写法（如无 any）在两模式下判定一致，模式差异仅限官方语义不同处（如 1.2 对对象字面量/解构更严格或部分语法放开，以官方文档为准）；
4. **模式可见性**：check 输出头部显示生效模式（`lang: arkts11` / `arkts12`）；`--format json` 顶层新增 `lang` 字段；
5. **规则元数据**标注每条规则的适用 mode（§5.4）。

### **5.1.2 交互流程**

1. `arktsup check src/main/ets --lang arkts12` → 按 1.2 profile 扫描并输出；
2. `.arktsuprc` v2（新增字段，v1 字段全部保留有效）：

```jsonc
{
  "lang": "arkts12",                    // 新增：默认模式
  "rules": { "propsByIndex": "off" },   // 按 lang 隔离：v2 支持 rules12 / rules11 命名空间
  "rules12": { "noUntypedLiteral": "error" },
  "customRules": [ /* 语法不变，新增语义条件字段 */ ]
}
```

3. `arktsup check --list-rules [--lang arkts12]`：列出规则元数据表（ruleId / 级别 / mode / 来源 / 误报率），供 CI 与文档消费；
4. CI 场景：`npx arktsup check src/main/ets --lang arkts12 --min-severity error` 退出码语义不变。

### **5.1.3 异常场景**

1. `--lang` 取值非法 → exit 2，错误信息列出合法取值；
2. `.arktsuprc` 中 `lang` 与 `rules12` 同时存在但 `lang=arkts11` → `rules12` 不生效，打印 info 级提示（不算配置错误）；
3. 工程标记读取失败（字段缺失/解析失败）→ 静默回退默认模式，`--debug` 下输出原因；**不得**因此 exit 2；
4. 1.2 模式遇到官方文档尚未覆盖的语法 → 按元数据的 `coverage: partial` 标注跳过并在报告尾部汇总「未覆盖面清单」（防静默漏报）。

## **5.2 C2 语义引擎 v2（In-memory CompilerHost，解锁 recipe30 / recipe147）**

> 竞品依据：codelinter 为 ESLint 语法层架构、无 TypeChecker 语义判定；oxk 明言类型敏感规则采用保守启发式——跨文件语义判定是 §6.4 对照表中 ArkTSUp 独有的 ✅ 项，2.0 将其从「三类规则精确化」扩展为「完整语义判定层」。

### **5.2.1 业务规则**

1. **实现替换**：删除「影子 .ts 临时目录」实现，改为内存 CompilerHost：读取 `.ets` → `ts.createSourceFile(virtualTsPath, content, ...)` → `createProgram`。虚拟路径映射在内存完成，物理盘零写入；
2. **判定结果等价**：对 1.x 已精确化的三类判定（propsByIndex 豁免/升级、untypedObjectLiteral 类上下文豁免、utilityType 自定义类型豁免），v2 输出与 1.x 逐条一致（快照回归，含 1.0.0 修复的别名穿透用例）；
3. **recipe30（结构化类型）解锁**：interface 实现处 `implements` / 赋值兼容判定接入语义层，`extendsOnlyClass` / `implementsOnlyIface` / `noClassesAsObj` 等结构相关规则的误报面收敛（RULES.md 中标注「静态推断边界」的项）；
4. **recipe147（`.ts` 依赖 `.ets`）解锁**：目录级跨文件 import 图分析——`.ts` 文件 import `.ets` 导出符号时给出官方限制判定（RULES.md「暂不实现」清单移除该项）；
5. **noImplicitReturnTypes 精确化**：由保守 warning 升级为语义判定——返回类型可通过 TypeChecker 推断时维持现状判定，不可推断时精确定位（这是 1.x 唯一标 warning 的保守推断项，精确化只减误报）；实现期若发现无法全量精确，保留 warning 并在 RULES.md 记录边界（不许静默变更语义）；
6. **untypedObjectLiteral 上下文全覆盖**：从「类上下文豁免」扩展到函数参数上下文类型（已知调用目标的参数声明类型），其余保守行为不变；
7. **大工程降级**：内存 program 超出 §4.1-5 阈值时按目录分批建 program，跨批类型信息按保守处理并在报告标注 `semantic: partial`。

### **5.2.2 交互流程**

1. 用户无感知：默认路径行为不变，仅速度与精确度提升；
2. `--debug` 输出语义层状态：`semantic: full | partial | off`、program 构建耗时、降级原因；
3. `--no-semantic` 语义沿用（跳过 v2，纯语法模式）。

### **5.2.3 异常场景**

1. 单文件解析失败（畸形输入）→ 该文件跳过语义判定、保留语法判定结果，报告标注（fuzz 测试已覆盖的容错路径，v2 不得回退）；
2. program 构建抛异常 → 整体降级为纯语法模式并打印 warning，退出码仍按 findings 判定；
3. 循环 import / 自引用类型 → 判定有界（深度上限沿用 1.x 的 depth 约定），不爆栈不挂起。

## **5.3 C3 迁移全流程：新增 `arktsup upgrade`**

> 竞品依据：oxk 的 `system-api-version` 成熟（API 26）但无 migrate 升级路径联动；codelinter 的 apiCompatibilityCheck 仅 IDE 内——「API 版本检查 + migrate 升级路径联动」在 §6.4 对照表中仅 ArkTSUp 为 ✅，2.0 把该优势做成独立命令闭环（§6.4 优先级 3 的报告深化落点）。

### **5.3.1 业务规则**

1. **输入**：`--to <api>`（目标 API 版本，如 `--to 18`）；`--from` 缺省时自动读取 module.json5/app.json5（沿用 `--api-version` 的读取逻辑）；`--from` 也无法确定时按「仅报告不兼容项」降级；
2. **计划项聚合**（三类来源合并去重，同一位置只出一条 UpgradeItem）：
   - @ohos.* → @kit.* 迁移项（复用 migrate 引擎映射表，约 60 模块）；
   - 废弃 API 项（复用 deprecations 表 + 官方 doc 出处）；
   - minApiVersion 不兼容项（复用 api-check + 527 模块版本表）；
3. **风险分级**：`auto`（有 fix 动作，引擎已验证）/ `assisted`（给出改写模板，需人工套用）/ `manual`（仅标注 + 官方文档链接）；分级依据写入规则元数据，禁止拍脑袋；
4. **输出**：终端表格（默认）+ `--report upgrade.html|upgrade.json`（复用 1.x report 渲染骨架，含修复统计）；JSON 结构见 §6.4；
5. **修复动作**：`upgrade --fix` 只执行 `auto` 级项；执行前打印计划摘要，`--yes` 跳过确认；修复范围与 migrate --fix 一致（import 改写 + 调用点替换）。

### **5.3.2 交互流程**

```bash
# 升级计划（不修改文件）
arktsup upgrade src/main/ets --to 18
# 输出：当前 API 12 → 目标 18：3 项 auto / 5 项 assisted / 2 项 manual
#       upgrade.html 已生成（含逐项文档出处与改写模板）

# 执行可自动修复项
arktsup upgrade src/main/ets --to 18 --fix

# CI 门禁：目标版本存在 manual 级不兼容项时非零退出
arktsup upgrade src/main/ets --to 18 --min-risk manual --exit-on-block
```

1. `upgrade` 输出头部显示 from/to 版本与三类计数；
2. 报告中每项含：位置、类型、风险级、可否 --fix、修复动作/模板、官方文档出处（溯源约定与 migrate doc 字段一致）。

### **5.3.3 异常场景**

1. `--to` 版本超出版本表覆盖（> 表内最大版本）→ exit 2，提示当前版本表上限与数据源刷新方式；
2. module.json5 缺失且未传 `--from` → 降级模式（见 5.3.1-1），报告标注 `from: unknown`；
3. `--fix` 遇到 `assisted`/`manual` 项 → 跳过并计数，不部分改写导致半成品状态（与 migrate --fix 的原子性约定一致）；
4. 版本表数据与 deprecations 表冲突（同模块同位置双来源）→ 保留两来源各自证据，UpgradeItem 合并为一条并标注双出处，**不静默丢弃**。

## **5.4 C4 规则可信度体系**

> 竞品依据：codelinter ruleSet 封闭（仅可开关）；oxk 自定义规则需写 Rust/JS 插件——「免写代码自定义规则」是 ArkTSUp 独有项；§6.3 HapCheck 表明「ArkTS 语义级规则 DSL」是方向；§6.4 优先级 2（oxk 交叉验证）。

### **5.4.1 业务规则**

1. **customRules DSL v2**（1.x 语法全部保留，新增可选字段）：

```jsonc
{
  "name": "noDirectToast",
  "message": "统一使用 ToastUtils.show",
  "severity": "warning",
  "selector": "CallExpression > Identifier[name~/^promptAction\\.showToast$/]",
  "semantic": {
    "typeOf": "promptAction.ShowToastOptions"   // 新增：表达式静态类型判定
  },
  "fix": "替换为 ToastUtils.show(...)"
}
```

   - `typeOf`：命中节点的静态类型全等判定（含别名展开，复用 v2 引擎）；
   - `baseType`：命中符号的基类型/归属接口判定（如要求 `extends BaseComponent`）；
   - 语义条件在 `--no-semantic` 或语义降级（partial）时：规则跳过并计数标注（防静默漏报与静默误报）；
2. **交叉验证基准**：`scripts/cross-oxk.mjs`——固定语料（官方样本可复现子集 + 每规则 ≥2 合成正例/反例）上分别跑 ArkTSUp 与 oxk（其 npm 分发物，通过 npx 调用，仅开发链路依赖），产出 docs/CROSS-VALIDATION-2.0.md：逐规则分歧表 + 分歧定性（语义精确 vs 启发式保守 / 规则缺失 / 判定错误）；脚本结果人工评审入库，不自动改规则；
3. **规则元数据发布**：`rules-meta.json` 随 npm 包发布 + `--list-rules` 消费；字段见 §6.5；docs/RULES.md 与 RULES-1.2.md 的对照表由同一数据源生成（§4.4-2）；
4. **误报率证据链延续**：每条 1.2 新规则入库时同步登记样本回归数据（语料规模 / 误报数），元数据可查。

### **5.4.2 交互流程**

1. `arktsup check --list-rules` 输出元数据表（人类可读）；`--list-rules --format json` 输出 rules-meta.json 内容；
2. 交叉验证：`node scripts/cross-oxk.mjs --out docs/CROSS-VALIDATION-2.0.md`（本地/CI 手动触发，不进默认 test）；
3. `.arktsuprc` 校验失败（语义条件字段非法）→ exit 2，错误信息指明字段与合法取值（沿用 1.x 配置校验约定）。

### **5.4.3 异常场景**

1. 交叉验证时 oxk 未安装/版本不兼容 → 脚本报告环境问题并跳过该轮，不影响 check 主流程；
2. 语义条件引用的类型在工程中不存在（typo）→ 该自定义规则跳过 + warning（不 exit 2，区别于语法字段非法）；
3. rules-meta.json 与代码实际规则数不一致（构建期校验）→ 构建失败，防文档漂移（§4.4-2 的强制面）。

## **5.5 C5 LSP 服务与插件生态（stretch：时间不足整体移至 2.1，不阻塞 2.0 正式版）**

> 竞品依据：oxk 的 LSP 集成进入工具面（§6.2）；VS Code 插件切换 LSP 消费后与 CLI 版本解耦，同时折叠 1.x 遗留的 Marketplace 上架与 DevEco 插件构建事项。

### **5.5.1 业务规则**

1. `arktsup lsp`：stdio JSON-RPC LSP server，实现最小面——`initialize`、`textDocument/didOpen|didChange|didSave`、`textDocument/publishDiagnostics`、`shutdown`；
2. 诊断 = check 引擎单文件模式（语法规则全集 + 语义判定按打开文件的工程上下文尽力而为，降级不报错）；
3. VS Code 插件（plugin/）切换：spawn `arktsup lsp`，丢弃直接进程内 API 调用路径；插件对外行为不变（诊断级别/消息一致）；
4. DevEco 插件事项在 2.0 发布说明中明确状态：骨架保留（deveco-plugin/），构建验证仍需 DevEco 机器，按 docs/DEVECO-PLUGIN.md 执行——不作为 2.0 验收项。

### **5.5.2 交互流程**

1. `arktsup lsp --lang arkts12` 支持语言模式透传（check 同款选择链，仅 CLI 与配置两级）；
2. 插件设置 `arktsup.lang` 映射为 LSP 初始化参数。

### **5.5.3 异常场景**

1. server 进程崩溃 → 插件侧自动重启（间隔 2s，连续 3 次失败后停止并提示查看输出面板）；
2. 单条消息解析失败 → 回 JSON-RPC error，进程继续服务（§4.2-5）；
3. 超大文件（>2 MB）→ 语法规则 only（跳过语义），诊断头部标注降级。

## **5.6 C6 性能：并行扫描 + 缓存 v2（归入 DFX 落地，不作为独立卖点）**

> 竞品依据：oxk 以 Rust 实现（§6.2）速度领先；D4 重表述结论——以缓存 + 并行追平体验（§6.1）。

### **5.6.1 业务规则**

1. **worker_threads 并行**：文件级任务分片（默认每片 ≤ 200 文件），主进程汇总 findings 并排序（输出顺序与串行逐条一致）；`--no-parallel` 回退串行；
2. **CacheV2**：指纹从 mtime+size 升级为内容哈希（sha256 前 16 位）+ mode + 配置指纹 + 工具版本；per-mode 结果隔离（1.1 与 1.2 结果互不污染）；新增语义结果缓存条目（豁免/升级集合），语义降级时该条目作废；
3. **TS program 复用**：同一目录的多次 check（watch / CI 多配置）复用已构建 program 的 sourceFile 缓存；
4. **缓存迁移**：读取到 v1 缓存文件时整体作废重建（一次性全量重扫），打印 info 提示；不作格式转换。

### **5.6.2 交互流程**

用户无感知；`--debug` 输出并行度、缓存命中率、program 复用次数。

### **5.6.3 异常场景**

1. worker 异常退出 → 主进程对该分片串行重扫（结果不受影响），报告标注；
2. 缓存文件损坏/半写（原子写失败残留）→ 作废重建，不报错；
3. 内容相同但 mtime 变化 → CacheV2 命中（相对 1.x 的行为改进，属 §8 清单项）。

# **6. 数据约束**

## **6.1 Finding（v2）**

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| file / line / column / severity / rule / message / fix / snippet | 同 1.x | 七字段语义与取值规则不变（refactor_opt §6.1 延续） |
| mode | `"arkts11" \| "arkts12"` | 新增：产生该 finding 的语言模式 |
| ruleId | string | 新增：稳定规则标识（跨版本不变，供 CI 抑制清单与元数据引用；`rule` 字段继续输出展示名，两者并存） |

`--format json` 顶层新增 `lang`、`semantic`（`full/partial/off`）、`version` 字段；既有字段不删不改。

## **6.2 LangProfile**

```ts
interface LangProfile {
  id: 'arkts11' | 'arkts12';
  aliases: string[];              // '1.1' | 'ets-static' 等
  rules: Record<string, 'off' | 'error' | 'warning' | 'info'>;  // ruleId → 级别
  overrides: SemanticOverride[];  // 模式专属判定差异（声明式）
  source: string;                 // 官方文档出处
  coverage: 'full' | 'partial';   // partial 时报告尾输出未覆盖面清单
}
```

## **6.3 ConfigSchema v2（.arktsuprc）**

新增顶层字段：`lang`、`rules11` / `rules12`（按模式隔离的级别覆盖；裸 `rules` 继续有效并作用于当前生效模式）、`customRules[].semantic`（`typeOf` / `baseType`，均可选）。既有 v1 字段（`ignore` / `rules` / `customRules`）全部保留有效。校验失败 exit 2 约定不变。

## **6.4 UpgradePlan / UpgradeItem**

```ts
interface UpgradePlan {
  from: string;                   // 'unknown' 允许
  to: string;
  counts: { auto: number; assisted: number; manual: number };
  items: UpgradeItem[];
}
interface UpgradeItem {
  file: string; line: number; column: number;
  kind: 'kit-migration' | 'deprecated-api' | 'min-api-incompatible';
  risk: 'auto' | 'assisted' | 'manual';
  fixable: boolean;
  action?: string;                // auto：具体修复动作
  template?: string;              // assisted：改写模板
  refs: string[];                 // 官方文档出处（≥1 条）
  ruleId: string;
}
```

## **6.5 RuleMeta（rules-meta.json）**

```ts
interface RuleMeta {
  ruleId: string; name: string; defaultSeverity: 'off'|'error'|'warning'|'info';
  modes: Array<'arkts11'|'arkts12'>;
  source: string;                 // 官方 recipe / 文档链接
  falsePositiveEvidence: { corpus: string; files: number; fps: number };
  fix?: string;                   // 支持的 fix 动作名
  coverage?: 'full' | 'partial';  // arkts12 规则专用
}
```

## **6.6 CacheV2 条目**

```ts
interface CacheEntryV2 {
  contentHash: string;            // sha256[:16]
  mode: 'arkts11' | 'arkts12';
  configFingerprint: string;      // 沿用 1.x 配置指纹 + 语义条件参与
  toolVersion: string;
  findings: Finding[];
  semantic: {                     // 语义结果缓存（降级时作废）
    propsByIndexExempt: string[]; propsByIndexErrors: string[];
    literalExempt: string[]; utilityExempt: string[];
  };
}
```

## **6.7 基线快照**

延续 refactor_opt 的快照纪律：2.0 开工前冻结 1.0 基线（findings + CLI 输出 + 性能数据），随后不得重新生成；1.1 模式等价性、C2 等价性、并行一致性均以该基线比对。

# **7. 里程碑与验收门禁**

| 里程碑 | 范围 | 验收门禁 |
| --- | --- | --- |
| **2.0.0-alpha** | C1 双模式引擎 + C2 语义引擎 v2 | 1.1 快照回归逐条一致；137 用例全绿；4585 样本 0 新误报；RULES-1.2.md 初版（≥20 条溯源规则）；500 文件基准工程性能数据入 QUALITY-REPORT |
| **2.0.0-beta** | C3 upgrade + C4 可信度体系 + C6 并行/缓存 | upgrade 三类计划项聚合与风险分级正确；交叉验证报告初版；全量耗时 ≤ 基线 50%；并行/串行快照一致 |
| **2.0.0** | C5（若纳入）+ 全量回归 + 发布 | LSP 插件端到端验证（若纳入）；9 工程 1.1 基线不变 + ≥1 个 1.2 工程；§8 清单外零行为差异审查；npm 发布（Trusted Publishing + provenance，沿用 1.0 流程） |

每个能力的五件套门禁（缺一不可，延续防水 PR 纪律）：

1. **竞品空白依据**：指向 COMPETITOR-ANALYSIS.md §6 具体小节；
2. **单测**：新能力用例 + 异常场景用例；
3. **官方样本回归**：1.1 语料基线不破 + 新增 ArkTS 1.2 语料子集；
4. **真实工程验证**：9 工程 1.1 不变 + ≥1 个 1.2 工程；
5. **文档**：RULES.md / RULES-1.2.md / README / CHANGELOG 同步。

# **8. 破坏性变更封闭清单（2.0 允许的全部）**

1. `engines.node` 由 `>=18` 调整为 `>=20`；
2. `.arktsuprc` schema 扩展（`lang` / `rules11` / `rules12` / `customRules[].semantic`）；v1 配置自动兼容读取 + 一次性 deprecation 提示；
3. CacheV2 替换 v1 缓存（v1 缓存文件作废重建 + info 提示；内容哈希使「mtime 变但内容同」命中）；
4. `noImplicitReturnTypes` 在语义判定可精确时的判定精确化（只减误报；若实现期证实无法全量精确，保持现状并在 RULES.md 记录——此时本项从清单中撤销）；
5. recipe147 解锁带来的 `.ts` 依赖 `.ets` 新增判定（1.x 明示「暂不实现」项，属补齐而非破坏）；
6. `--format json` 顶层与 Finding 新增字段（只增）；
7. 新命令 `upgrade` / `lsp` / 新参数 `--lang` / `--list-rules` / `--parallel`（只增）。

清单之外：五个既有命令的既有参数、输出文案、退出码、公共导出 API（不删除/不改名/不改签名）、ArkTS 1.1 模式 77 条规则语义——全部冻结。

# **9. 明确不做（2.0 范围外）**

1. 不引入 Rust/NAPI 重写、不更换构建工具链（保持 tsc + node:test）；
2. 不做 ArkTS 1.2 之外的第三模式（1.3+ 等 LangProfile 机制就绪后按 2.x 迭代）；
3. 不做格式化器（oxfmt 对位能力，非 ArkTSUp 卖点）；
4. 不删除/改名任何 1.x CLI 命令与公共导出；
5. 不在 2.0 内重写 DevEco 插件（骨架维持，构建验证按 docs/DEVECO-PLUGIN.md 于 DevEco 机器执行）；
6. 不自动消费交叉验证分歧结果改规则（人工评审入库）。

# **10. 风险与开放问题**

| # | 风险/开放问题 | 影响 | 缓解 |
| --- | --- | --- | --- |
| R1 | ArkTS 1.2（ets-static）官方规则面文档可得性：部分限制可能仅有编译器行为、无成文规则清单 | RULES-1.2 覆盖度 | coverage: partial 机制 + 未覆盖面清单输出（§5.1.3-4）；alpha 期先收敛 ≥20 条成文规则 |
| R2 | oxk 规则 ID 与语义映射差异大，交叉验证分歧定性耗时 | C4 进度 | 分歧报告允许定性为「规则缺失」直接归档；评审节奏按里程碑裁剪 |
| R3 | 超大工程内存 program 开销（§4.1-5 阈值） | C2 体验 | 分批 program 降级路径（§5.2.1-7）+ 500 文件基准工程实测先行 |
| R4 | LSP 复杂度（增量诊断、工程上下文）超出预期 | C5 排期 | C5 已定位 stretch，整体移 2.1 不阻塞正式版 |
| R5 | 1.2 真实工程样本获取（验证门禁需要 ≥1 个） | 验收门禁 | alpha 期启动寻找/构建合成 1.2 工程；实在无真实工程则以官方 1.2 示例工程替代并在报告注明 |
| R6 | 工程配置标记（模式入口 3）官方字段核实失败 | C1 入口完整性 | 该入口降级为不生效 + 提示，不影响 CLI 与配置两级入口（§5.1.1-1） |

---

**变更记录**

- 2026-12-01：初版。依据 v1.0.0 发布状态与 COMPETITOR-ANALYSIS.md §6 竞品复核编制。
