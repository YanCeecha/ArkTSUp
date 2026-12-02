# ArkTS 1.2（ets-static）规则溯源（Rule Sources: arkts12）

> 版本：2.0.0-alpha（C1 双模式引擎） · 编制日期：2026-12-01
> 启用方式：`arktsup check <path> --lang arkts12`（别名 `1.2` / `ets-static`），
> 或 `.arktsuprc` 配置 `"lang": "arkts12"`。规则全表：`arktsup check --list-rules --lang arkts12`。

## 权威来源

1. **OpenHarmony 官方文档 · ArkTS1.2 语法规则**（[PR 88467](https://gitee.com/openharmony/docs/pulls/88467/files)，
   含 `arkts-no-extends-expression`、`arkts-no-tagged-templates` 等，及 ArkTS1.2 互操作规范/类型映射）
2. **OpenHarmony 官方文档 · ArkTS 1.1→1.2 语法/并发规则**（[PR 93900](https://gitee.com/openharmony/docs/pulls/93900/files)，
   含 `arkts-enum-no-props-by-index`、`arkts-obj-no-constructor`、`arkts-subclass-must-call-super-constructor-with-args`、
   `arkts-no-optional-tuple`、`arkts-no-sparse-array`、`arkts-default-args-behind-required-args`、并发闭包约束）
3. **1.1 共享规则**：77 条全部继续生效（判定语义冻结，出处见 [RULES.md](RULES.md) 逐条溯源表）——
   1.2 为更严格的静态方言，官方文档明确"ArkTS1.2 的文件按照 ArkTS1.2 的类型检查规则"，
   且 TS→ArkTS 适配约束在 1.2 中继续适用。

实现原则（延续 1.1 防水 PR 纪律）：跨文件类型信息不可用时保守跳过（宁漏报不误报）；
需 TypeChecker 的规则进「未覆盖清单」，不硬凑语法近似（spec §5.1.3-4）。

## 1.2 专属规则（9 条，逐条溯源）

| 规则 ID | 官方规则 | 级别 | 说明 | 来源 |
| --- | --- | --- | --- | --- |
| noEnumPropsByIndex | arkts-enum-no-props-by-index | error | 枚举是静态类型（有运行时类型），不能索引访问成员（`Color['A']` / `Color[0]`） | PR 93900 |
| noObjConstructor | arkts-obj-no-constructor | error | 1.2 不再基于原型（基于 class），对象没有 `constructor`；用 `Type.of(obj)` | PR 93900 |
| subclassMustCallSuper | arkts-subclass-must-call-super-constructor-with-args | error | 继承有参构造父类时，子类必须显式定义构造函数并 `super(...)` 传参 | PR 93900 |
| noOptionalTuple | arkts-no-optional-tuple | error | 不支持可选元组类型（`[number, boolean?]`、命名可选成员） | PR 93900 |
| noSparseArray | arkts-no-sparse-array | error | 不支持稀疏数组空洞（`[1, , 2]`）；空数组由 1.1 共享规则 nonInferrableArray 覆盖 | PR 93900 |
| defaultArgsBehindRequired | arkts-default-args-behind-required-args | error | 默认参数必须放在必选参数之后 | PR 93900 |
| concurrentNoClosure | @Concurrent 闭包/装饰对象约束 | error | 并发函数不能访问闭包（仅参数与 import 符号）；不能标注 generator/类方法 | PR 93900 + 官方 taskpool 文档 |
| noTaggedTemplates | arkts-no-tagged-templates | error | 不支持标签模板字符串（`tag\`x\``）；普通模板字符串合法 | PR 88467 |
| noExtendsExpression | arkts-no-extends-expression | error | 禁止 extends/implements 表达式（变量/调用/new/内联类） | PR 88467 |

### 保守实现边界（诚实披露）

- **noEnumPropsByIndex**：仅识别本文件声明的枚举名；import 的枚举索引访问不报（跨文件保守）
- **subclassMustCallSuper**：仅父类在本文件时可判定（必选参数 = 无 `?` 无默认值无 rest）；
  import 的父类跳过
- **noExtendsExpression**：extends/implements 目标不在本文件声明时跳过；限定名（`NS.A`）保守跳过；
  本文件类名的 implements 交给 1.1 共享规则 implementsOnlyIface（recipe51），不重复报告
- **concurrentNoClosure**：import 的符号不算闭包（官方 taskpool 语义：并发函数可用传入参数与
  import 的变量）；函数内局部声明遮蔽顶层名字时不报

## 未覆盖的官方规则（coverage: partial，诚实清单）

| 官方规则 | 原因 | 接入计划 |
| --- | --- | --- |
| arkts-method-inherit-rule（方法覆写参数逆变/返回协变） | 需 TypeChecker 类型比较 | C2 语义引擎 v2 |
| arkts-array-type-immutable（数组/元组继承不变性） | 需 TypeChecker | C2 |
| arkts-no-ts-like-smart-type（并发 smart type 推导） | 需并发语义模型 | C2 后评估 |
| arkts-class-lazy-import（class 懒加载约束） | 官方文档规则细节待补全 | 文档齐备后 |
| ArkTS1.2 互操作类型映射场景检查（1.2 使用 1.1/TS 对象） | 需跨文件 import 图 | C2（recipe147 同批） |

## 验证

- **单测**：`test/lang-mode.test.ts`（19 用例）——每条规则正反例、1.1 冻结等价性、模式选择链、
  级别覆盖、元数据完整性、官方 samples 实测回归（struct 幽灵签名守卫 / @Concurrent 参数遮蔽）
- **冻结等价（500 文件基准语料）**：默认模式与 `--lang arkts11` 的 findings 哈希与 1.0 基线
  逐字节一致（`docs/perf-baseline-1.0.json`）

### 官方 samples 回归（2026-12-02，4585 文件）

语料：sparse clone `openharmony/applications_app_samples`（仅 .ets，剔除 test/ohosTest 后 4585 文件，与 1.x 历史基线同规模）。

| 模式 | 结果 |
| --- | --- |
| arkts11（默认） | findings 哈希与 **1.0.0 构建逐字节一致**（`b7dbdca7…`，414 处存量基线，C1 零扰动） |
| arkts12 | 9 条专属规则命中 **0 处**；1.1 子集哈希与基线逐字节一致 |

误报甄别与修复记录（112 → 0）：

1. **struct 幽灵签名**（111 处）：`struct` 非 TS 关键字，TS 错误恢复把 struct 体内的
   `for (let i = 0; ...)` 等语句恢复成幽灵 MethodDeclaration（方法名 `for`，参数列表为
   语句片段：`['let','i = 0','i','',...]`），`i = 0` 被当成默认参数 → 后续片段成"必选参数"。
   守卫：参数含空名 / 保留字名（let/this 等）/ 空文本名的签名整体跳过——正常语法零可能，零误拦。
2. **@Concurrent 参数遮蔽**（1 处，`arkts-sendable-module.ets`）：参数不属于 body 子树，
   参数名与顶层变量同名时被误判为闭包引用。修复：收集名单显式覆盖 parameters。
   官方该示例为合法 taskpool 模式（`new taskpool.Task(test2, sig)`），修复后不再报。

已知解析层边界（诚实披露）：struct 幽灵签名同样影响 **1.1 共享规则**——1.x 历史基线 414 处
errors 中含此类产物（如 noCtorPropDecls 54 处均为 struct 字段被恢复成 ctor 参数属性）。
守卫只收严 1.2 专属规则，1.1 冻结面不变；根治路径为 C2 语义引擎 v2（struct 预处理/专用解析）。
