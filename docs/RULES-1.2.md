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

- **单测**：`test/lang-mode.test.ts`（17 用例）——每条规则正反例、1.1 冻结等价性、
  模式选择链、级别覆盖、元数据完整性
- **冻结等价**：500 文件基准语料上，默认模式与 `--lang arkts11` 的 findings 哈希与
  1.0 基线逐字节一致（`docs/perf-baseline-1.0.json`）
- **误报控制**：9 条规则全部为语法层可精确定位项；正反例覆盖存疑边界（尾逗号 vs 真空洞、
  遮蔽声明、import 豁免、可选参数）
