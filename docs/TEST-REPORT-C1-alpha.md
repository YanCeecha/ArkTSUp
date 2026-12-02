# ArkTSUp 2.0.0-alpha C1 双模式引擎 · 测试报告

> 测试日期：2026-12-01 ~ 2026-12-02 · 被测版本：arktsup 1.0.0 + C1（提交 d1ce603 + 9074a2d）
> 环境：Node v24.12.0 / TypeScript 5.9.3 / win32 x64 / 24 CPU
> 对拍基准：1.0.0 构建独立编译（worktree @ 089e525）

## 1. 结论

| # | 验证项 | 结论 |
| --- | --- | --- |
| 1 | 单元测试 | **156/156 全绿**（137 存量语义未动 + 19 新增 lang-mode 用例） |
| 2 | arkts11 语义冻结（500 文件基准语料） | 默认模式与 `--lang arkts11` findings 哈希 = 1.0 基线（`b7d8ea9e…`，549 findings）**逐字节一致** |
| 3 | arkts11 语义冻结（官方 samples 4585 文件） | findings 哈希 = 1.0.0 独立构建对拍（`b7dbdca7…`，414 findings）**逐字节一致** |
| 4 | arkts12 误报率（官方 samples 4585 文件） | 9 条专属规则命中 **0 处**（首轮 112 处误报全部甄别修复） |
| 5 | CLI 端到端 | 模式选择链/头部输出/JSON 新字段/退出码/--list-rules 全部符合 spec §5.1 |

## 2. arkts11 模式（默认，冻结承诺验证）

### 2.1 基准语料（500 文件，seed=42 确定性生成）

| 运行 | findings | sha256（路径归一化+排序） |
| --- | --- | --- |
| 1.0 基线（冻结于 docs/perf-baseline-1.0.json） | 549 | `b7d8ea9e776de5eb…` |
| C1 默认模式 | 549 | `b7d8ea9e776de5eb…` ✅ |
| C1 `--lang arkts11` | 549 | `b7d8ea9e776de5eb…` ✅ |

### 2.2 官方 samples（openharmony/applications_app_samples，仅 .ets，剔除 test/ohosTest 后 4585 文件）

| 运行 | findings | sha256 |
| --- | --- | --- |
| 1.0.0 独立构建（worktree 对拍） | 414 | `b7dbdca784e18ac0…` |
| C1 默认模式 | 414 | `b7dbdca784e18ac0…` ✅ |

存量 414 处按规则分布（历史基线构成，与 C1 无关）：
noCtorPropDecls 54 · noAny 49 · untypedObjectLiteral 46 · noCommaOutsideLoops 45 · objectDestructuring 27 · angleCast 25 · noGlobalThis 24 · objLiteralAsType 24 · varDecl 23 · nonInferrableArray 29 · noDestructParams 25 · noStandaloneThis 10 · destructuringAssignment 6 · noFuncExpressions 5 · catchWithType 4 · forIn 4 · stdlibRestricted 3 · tsSuppress 3 · noFuncApplyCall 3 · noMisplacedImports 1 · arrayDestructuring 1 · inOperator 1 · deleteOp 2

> 说明：其中 noCtorPropDecls 54 处等为 struct（ArkUI）幽灵签名产物（见 §4 边界披露），属 1.x 时代已接受的存量基线，本轮对拍证明 C1 未改变其任何一条。

## 3. arkts12 模式（1.2 / ets-static，误报率首测）

同一 4585 文件语料，`--lang arkts12`：

| 阶段 | 9 条专属规则命中 | 说明 |
| --- | --- | --- |
| 首轮 | 112 处 | defaultArgsBehindRequired 111 + concurrentNoClosure 1 |
| 甄别 | 112 处全部为误报 | 两个根因（见 §4），官方 samples 为合法 1.1 代码 |
| 修复后 | **0 处** | 1.1 子集哈希仍与基线逐字节一致 |

修复项（均已入单测回归用例）：
1. **struct 幽灵签名守卫**：参数含空名/保留字名（let/this 等）/空文本名的签名整体跳过（TS 错误恢复产物，正常语法零可能）
2. **@Concurrent 参数收集**：名字收集显式覆盖 parameters（参数不属于 body 子树）

## 4. 已知边界（诚实披露）

- **struct 幽灵签名同样影响 1.1 共享规则**：`struct` 非 TS 关键字，TS 错误恢复把 struct 体内
  `for (let i = 0; …)` 恢复成幽灵 MethodDeclaration（方法名 `for`，参数为语句片段）。存量 414 处中
  noCtorPropDecls 54 处即 struct 字段被恢复成 ctor 参数属性的同类产物——1.x 历史已接受。
  C1 守卫只收严 1.2 专属规则，1.1 冻结面零改动；根治归入 C2 语义引擎 v2（struct 预解析）。
- arkts12 未覆盖的官方规则 5 条（方法覆写逆变/数组不变性/smart type/class 懒加载/互操作映射），
  见 docs/RULES-1.2.md「未覆盖清单」，靠 `--list-rules` 与 coverage: partial 输出诚实可见。

## 5. CLI 端到端抽查（真实进程）

- 同一含 9 类 1.2 违规的文件：arkts11 报 1 处（存量规则），arkts12 报 1+8 处（新规则全命中），
  arkts12 头部行 `语言模式: arkts12（ArkTS 1.2 / ets-static）` 出现，arkts11 输出无此行（逐字不变）
- `check --list-rules`：arkts11=77 条 / arkts12=86 条 + uncovered 5；`--format json` 机器可读
- `--format json` 顶层新增 `lang` / `semantic` / `version`（只增）
- 非法 `--lang nope` → exit 2；`.arktsuprc lang/rules11/rules12` 校验 → exit 2（沿用 D6 约定）

## 6. 方法（复现步骤）

### 6.1 单元测试
```bash
npm test                      # 构建 + node --test dist/test/*.test.js（156 用例）
node --test dist/test/lang-mode.test.js   # 仅 C1 用例（19 个）
```

### 6.2 等价性锚定（findings 哈希对拍）
```bash
npm run build
node scripts/bench.mjs        # 生成 500 文件确定性语料（seed=42）+ 重测基线到 docs/perf-baseline-1.0.json
# 语料哈希比对（方法）：
node dist/src/cli.js check <corpus> --no-cache --format json        # 默认/arkts11
node .review-tmp/verify-c1.js                                       # 自动比对 1.0 基线哈希
```
哈希方法：findings 取 `file:line:column:severity:rule:message`，路径剥离语料前缀，排序后 JSON 序列化，sha256。
**任何 2.0 改动必须复现 1.1 模式哈希（1.1 冻结门禁）**。

### 6.3 官方 samples 回归（4585 文件）
```bash
# 语料准备（Windows 需 longpaths；代理失效时按需 -c http.proxy= 直连）
git -c http.proxy= -c https.proxy= clone --depth 1 --filter=blob:none --sparse \
  https://github.com/openharmony/applications_app_samples.git .review-tmp/app-samples
git -C .review-tmp/app-samples config core.longpaths true
git -C .review-tmp/app-samples sparse-checkout set --no-cone '*.ets'

# 双模式回归（--no-cache 避免缓存串扰）
node dist/src/cli.js check .review-tmp/app-samples --exclude test,ohosTest --min-severity error --no-cache --format json           # arkts11
node dist/src/cli.js check .review-tmp/app-samples --exclude test,ohosTest --min-severity error --no-cache --lang arkts12 --format json  # arkts12

# 对拍（可选）：用 git worktree 编译 1.0.0 构建跑同命令，比 findings 哈希
```

### 6.4 真实违规演示（人工抽查）
```bash
node dist/src/cli.js check .review-tmp/c1-demo --no-cache --lang arkts12
```

> 判定纪律（防水 PR 门禁延续）：1.1 模式哈希必须与 1.0.0 构建逐字节一致（任一差异 = 阻断合入）；
> arkts12 新规则在官方 samples 上目标 0 误报；每处命中需人工甄别真伪后才允许进基线。
