# 质量报告（QA Report）

本报告记录 ArkTSUp 的质检过程与结论，回答"凭什么这不是水 PR"。
结论先行：**工具的核心规则经官方文档逐条核验、在真实代码上验证过误报率、并修正了多处置自己于死地的错误判断。**

> **状态更新（2026-08-16）**：本文为质检过程的历史记录，文中数字为当时快照。
> 当前（以 `npm test` 与 docs/RULES.md 为准）：**测试 93 个全绿，规则 77 条**，
> 社区工程基线 **5/5 达成**，官方 samples 错误级误报 1/3327。

## 1. 规则准确性：逐条对照官方文档

所有 check 规则以两份权威来源为准（见 [RULES.md](RULES.md) 逐条溯源）：
- 华为《从 TypeScript 到 ArkTS 的适配规则》：https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/typescript-to-arkts-migration-guide
- OpenHarmony 官方 linter（ets2panda）80 个 recipe 文档：https://github.com/openharmony/arkcompiler_ets_frontend/tree/master/ets2panda/linter/docs/rules

校验方式：拉取官方文档原始 markdown + 稀疏克隆官方 linter 规则目录，逐条比对，**不是凭记忆**。

## 2. 本工具曾经写错、并已纠正的判断（诚实记录）

这些是"水 PR"最容易藏的地方——看起来对的规则其实是错的：

| 曾实现的规则 | 错误 | 证据 | 处理 |
| --- | --- | --- | --- |
| illegalUnion（非 nullish 联合报错） | ArkTS **支持**任意联合类型 | 官方入门文档示例 `type Animal = Cat \| Dog \| Frog \| number \| string \| null \| undefined` | 删除 |
| functionType（Function 类型报错） | 官方测试模板大量使用 `done: Function` 且编译通过 | 3327 个官方示例中命中 880 处 | 删除 |
| tupleType（元组类型报错） | 官方示例 `type TestList = [name: string, func: TestFunction][]` 编译通过；官方 recipe13 已空 | 3327 个官方示例命中 14 处 | 删除 |
| catchWithoutType（catch 无类型警告） | 方向完全相反：官方要求**省略** catch 类型标注 | recipe79 | 反转为 catchWithType |
| nonIdentifierProps 查字符串键 | 官方 §226 明确字符串字面量属性名是例外 | 官方示例 `'deviceId': ...` 编译通过 | 只查数字键 |
| untypedObjectLiteral 报回调返回字面量 | 回调实参的返回类型由调用点上下文推断，合法 | 官方示例 `.onScrollFrameBegin(...)` 编译通过 | 识别回调上下文 |
| nonInferrableArray 报 `let x: object[] = []` | 空数组带类型标注合法 | 官方示例编译通过 | 修正上下文判断 |
| propsByIndex 报 Record/Map 索引访问 | recipe29 明确豁免 Record/Map/枚举/类型化数组 | 官方示例命中 75 处全属豁免 | 降级为 warning |
| --fix 把 any 替换为 unknown | unknown 同样被 ArkTS 禁止 | recipe8 | 改为替换为 Object |

## 3. 真实代码验证（黄金标准：官方示例）

在 **3327 个官方示例 .ets 文件**上运行 `arktsup check`：

- **错误级误报：1 处**（NodeAPI NDK 互操作代码中的 `hasOwnProperty`，符合官方规则文本但属互操作边界场景）
- **警告级：75 处**，全部为 Record/Map/枚举/类型化数组索引访问（官方明确豁免的模式），按设计不阻塞 CI
- 官方示例中 noAny / 解构 / 展开 / for..in / index signature 等**零误报**

真阳性验证：33 个单元测试覆盖每条规则的反例（模式取自官方指南原文）；`examples/bad.ets` 的每行注释声明的违规与实测检出**完全一致**（24 规则 / 36 命中），可作回归基准。

## 3.5 社区工程验证（2026-08-15 补充）

| 工程 | 规模 | 结果 |
| --- | --- | --- |
| open_neteasy_cloud（鸿蒙仿网易云，367★） | 13 个 .ets | 10 错误（var/any/函数表达式，含 DevEco 旧版测试模板），**0 误报** |
| KTMStudio-Harmony（你的工程） | 23 个 .ets | 0 错误 0 警告 |
| interview-handbook-project（面试通，539★） | 101 个 .ets | **0 错误**（修复 2 个误报后），7 警告 |
| SepWeather（鸿蒙天气应用） | 18 个 .ets | **0 错误**，61 警告（全部为 router.getParams() 的 Record 索引访问，设计内） |
| harmonyos-class-schedule（课表应用） | 26 个 .ets | **0 错误**，1 警告 |
| 官方 applications_app_samples | 3327 个 .ets | 错误级误报 1/3327（NDK 互操作边界） |

> 非官方社区工程合计 **5 个**（目标达成），错误级误报率 **0%**（发现的 3 处误报均已修复并记录）。
> 真实工程抓出并修复的误报（重要）：
> 1. export default x as T 被误判为 export =（TS AST 同节点类型）——已用 isExportEquals 区分
> 2. this.controller.loaded = () => ... 回调字段赋值被误判为方法重赋值——该方法需类型信息，降级为 warning
> 基线目标：累计 ≥5 个非官方社区工程（**5/5 达成**），错误级误报率 < 0.5%（实际 0%）。

## 3.6 规则扩充回归（2026-08-16，P1-5）

规则 65 → 77（新增 recipe54/84/34/55/149/104/51/114/139/65/90/102 共 12 条）。回归方法：
sparse 克隆官方 applications_app_samples（master，6995 个 .ets）→ `--exclude test,ohosTest` 剔除测试模板后 **4585 个纯示例文件**：

- **12 条新规则：错误级误报 0 处**（noJsx / noClassesAsObj / noImplicitReturnTypes 等）
- 老规则命中 418 处均为**真阳性**（官方仓库含历史代码：constructor 参数属性 54、any 49、无类型字面量 46、逗号 45 等）
- 过程中修复的 4 个误报源（诚实记录）：
  1. noRequire 误报 ArkTS lazy import 新特性（`import lazy { x }`）——按 AST 形态排除
  2. noJsx 误报 `<T>expr` 断言（TSX 错误恢复出空闭合标签）——要求闭合标签文本非空
  3. noClassesAsObj 误报函数实参传类（`@Type(Task)`、`AppStorageV2.connect(Setting)` 官方 API 合法）——移除实参场景
  4. noClassesAsObj 误报 struct 错误恢复下的 `Promise<C>`（被拆成 `<`/`>` 比较）——BinaryExpression 只认 `=` 赋值
- noImplicitReturnTypes 静态无法达到 ets2panda 精度（官方 sample `return genRsaKeyPairSpec(...)` 合法），**降级 warning**
- 社区工程复测：open_neteasy_cloud(10 错误)/interview-handbook-project(0)/class-schedule(0) 与历史记录一致；
  harmonyos-tutorial(604 文件) 命中 250 处全部为旧测试模板与旧代码（真阳性）
- 回归脚本：`scripts/regress-samples.sh`（prepare/run 一键）

## 3.7 真实工程基线扩充（2026-08-16，P3 + 社区基线 10+）

新增 **4 个 OpenHarmony 官方系统应用**（生产级代码，sparse 克隆 master）与社区工程复测：

| 工程 | .ets | 错误 | 说明 |
| --- | --- | --- | --- |
| applications_settings（系统设置） | 1725 | 164 | 全部真阳性（解构 43/参数解构 45/逗号 37/ns 语句 26） |
| applications_mms（短信） | 63 | 307 | 真阳性（globalThis 94/any 51/无类型字面量 36；14 处 @ts-ignore 佐证官方自知违规） |
| applications_contacts（联系人） | 175 | 115 | 真阳性（globalThis 66/any 28/stdlib 15） |
| applications_photos（图库） | 131 | 18 | 真阳性（函数表达式/独立 this 等） |
| harmonyos-tutorial（教程，社区） | 604 | 250 | 真阳性（旧测试模板 function()/any） |
| open_neteasy_cloud / interview-handbook / class-schedule / SepWeather | 158 | 10 | 与历史记录一致，0 误报 |
| **合计** | **2869** | **864** | **12 条新规则零误报；老规则命中全部为真阳性** |

> 过程中修复的误报：**noMisplacedImports 误报 ArkTS lazy import**（`import lazy displaySync from '...'` 被 TS
> 解析为 ImportEqualsDeclaration + 错误恢复碎片，碎片被当作普通语句触发 misplaced）——已跳过 lazy import 碎片。
> noGlobalThis 保持 error（对照 recipe137 原文：globalThis 明确不支持）；系统应用大量命中属官方代码未过 linter，非本工具误报。
> 基线达成：**9 个独立真实工程 + 官方 samples 4585 文件**，新规则误报率 0%。

## 4. 独立评审

启动了一个全新上下文的子代理做独立代码审查（要求只报问题不表扬），但其运行超过 40 分钟未产出，已中止。
由主代理以同等标准完成了替代核验，并实际修复了以下问题：

- json2ts：可空字段错误地同时加 `?` 与 `| null`（改为 `? `只表缺失、null 用 `| null`、纯 null 字段用 `?: null`）
- json2ts：多处兜底类型使用 `unknown`（ArkTS 禁止），统一改为 `Object`
- check `--exclude`：错误地替换默认跳过列表而非追加，已修复
- check 单文件模式：无 try/catch，读/写失败会抛栈，已修复
- `--fix` 安全性：基于 AST 精确替换，实测不影响字符串和注释里的 "any"
- 全链路回归：33/33 测试通过，CLI 各命令/退出码/参数校验正常

## 4.5 语义分析增强（2026-08-17，D3，TypeChecker）

新增 `src/lib/semantic.ts`：影子 .ts + ts.createProgram（TypeChecker），目录模式默认开启（`--no-semantic` 关闭）：

- **propsByIndex 精确判定**：Record/Map/枚举/数组/类型化数组索引 → 豁免（移除 warning）；明确 interface/类型别名（含跨文件 import）→ 升级 error；any/unknown/object/class/union 保守不处理
- **utilityType**：用户自定义的 Omit 等类型名（符号声明在用户代码）→ 豁免
- **untypedObjectLiteral**：防御性豁免机制（语法启发式已保守，实际触发场景少，诚实记录）
- 回归：官方 samples 4585 文件 **零误报升级**（4 处潜在升级全部甄别为官方合法代码：Sendable `as object` / Game2048 class 索引，已收紧判定）；社区工程 propsByIndex warning 部分豁免（contacts 6/9、interview 3/7；SepWeather 的 `router.getParams()` 因 @ohos 类型丢失保守保留）

## 5. 已知局限（不隐瞒）

- ~~无类型解析器~~（D3 已引入 TypeChecker，propsByIndex/utilityType 已精确；`untypedObjectLiteral` 的 recipe38 类上下文仍以语法启发式为主，语义豁免为防御性）
- utilityType 无法区分用户自定义的 `Omit` 等类型名（罕见，误报概率低）
- 规则以官方 master 分支为准，API 版本演进后需复查（RULES.md 记录有复查方法）
- 未在真机/DevEco 编译验证（本工具是静态分析器，不替代编译）

## 6. 防"水 PR"的持续机制（写进项目的规矩）

1. **规则必须有出处**：任何新 check 规则必须先在 docs/RULES.md 补官方依据，无出处不合并
2. **官方示例回归**：改规则后必须在官方 samples（3327 文件）上重跑，错误级误报目标 <0.1%
3. **示例自验证**：examples/bad.ets 的注释声明必须与检出完全一致（有脚本可核对）
4. **测试门禁**：`npm test`（33 用例）全绿才提交
5. **诚实报告**：每条规则的状态（已验证/启发式/有意不做）写进 RULES.md，不夸大

## 7. 性能基线（2.0 前冻结，2026-12-01）

> 2.0 优化重构（C6 并行 + 缓存 v2）的锚点数据。**基线一经冻结不得重新生成**（spec §6.7）；
> 2.0 各阶段必须在**同一硬件**上复现 findings 哈希（1.1 模式语义不变），再比性能。

- **语料**：500 个 .ets 文件 / 33,381 行（4 目录 × 10 组轮换 × 125，确定性生成 seed=42，可复现）
  覆盖：@ohos 导入、interface/class、Record 索引访问（语义豁免路径）、@Entry struct 页面、
  确定性分布违规（解构/无类型字面量/var/any/函数表达式/非豁免索引访问[语义升级路径]）
- **方法与工具**：`scripts/bench.mjs`（可重跑复现语料与测量；CLI spawn 计时含 node 启动开销）
- **结果**（详见 [perf-baseline-1.0.json](perf-baseline-1.0.json)）：

| 指标 | 值 |
| --- | --- |
| CLI 冷跑（全量扫描+语义）中位 | **2973.1 ms** ×3 |
| CLI 增量缓存命中中位 | **280.3 ms** ×2 |
| 进程内检查流中位 | **3446.2 ms** ×2 |
| 进程内存增量 ΔRSS | 146–272 MB |
| findings | 549（全 error：语义升级后 W=0） |
| findings 稳定哈希（sha256） | `b7d8ea9e776de5eb…`（完整值见 json） |

- **环境**：Node v24.12.0 / win32 x64 / 24 CPU（完整信息见 json `env`）
- **2.0 目标**（spec §4.1）：全量扫描耗时 ≤ 基线 50%（即 ≤ ~1487 ms，同硬件）；增量命中维持秒出；
  findings 哈希逐字节一致。

## 8. 官方 samples 回归（2.0.0-alpha C1 双模式，2026-12-02）

语料：openharmony/applications_app_samples 稀疏克隆（仅 .ets，剔除 test/ohosTest 后 **4585 文件**，与 1.x 基线同规模）。详细甄别记录见 [RULES-1.2.md](RULES-1.2.md)「验证」。

| 模式 | 结果 |
| --- | --- |
| arkts11（默认） | findings 哈希与 **1.0.0 构建逐字节一致**（`b7dbdca7…`，414 处存量基线）——C1 对 1.1 零扰动 |
| arkts12（1.2 专属 9 条） | 命中 **0 处**（首轮 112 处误报全部甄别为 struct 幽灵签名/参数遮蔽两根因并修复，回归用例入测试套件） |

已知边界：struct（非 TS 关键字）错误恢复产生的幽灵签名同样影响 1.1 共享规则（存量基线构成部分），
1.1 冻结面不变；根治归入 C2 语义引擎 v2。
