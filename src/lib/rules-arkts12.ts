/**
 * rules-arkts12 — ArkTS 1.2（ets-static）专属规则（C1，2.0.0-alpha）。
 *
 * 仅在 lang='arkts12' 时由 scanSource 追加调用（src/lib/arkts-check.ts）；
 * 1.1 模式的 77 条规则语义冻结不受本模块影响。
 *
 * 每条规则溯源 OpenHarmony 官方文档（完整对照与示例见 docs/RULES-1.2.md）：
 *  - PR 88467：ArkTS1.2 语法规则（arkts-no-extends-expression / arkts-no-tagged-templates）
 *  - PR 93900：ArkTS 1.1→1.2 语法/并发规则（arkts-enum-no-props-by-index /
 *    arkts-obj-no-constructor / arkts-subclass-must-call-super-constructor-with-args /
 *    arkts-no-optional-tuple / arkts-no-sparse-array / arkts-default-args-behind-required-args /
 *    @Concurrent 闭包与装饰对象约束）
 *
 * 实现原则（延续 1.1 的防水 PR 纪律）：
 *  - 无跨文件类型信息时一律保守跳过（宁漏报不误报）：extends/implements 目标不在本文件
 *    声明时跳过；父类不在本文件时跳过；import 的符号不算闭包
 *  - 语法层可精确定位的规则才实现；需 TypeChecker 的规则进 uncovered 清单（C2 路线图）
 */
import * as ts from 'typescript';
import type { Finding, Severity } from './arkts-check';

export interface ArkTs12RuleMeta {
  severity: Severity;
  message: string;
  fix: string;
  /** 官方文档出处 */
  source: string;
}

export const ARKTS12_RULE_INFO: Record<string, ArkTs12RuleMeta> = {
  noEnumPropsByIndex: {
    severity: 'error',
    message: 'ArkTS 1.2 中枚举是静态类型（具有运行时类型），不能通过索引访问枚举成员（arkts-enum-no-props-by-index）',
    fix: '使用枚举成员访问（Enum.MEMBER），或用 Record<string, T> 显式建立映射',
    source: 'gitee openharmony/docs PR 93900（ArkTS1.1→1.2 语法规则）',
  },
  noObjConstructor: {
    severity: 'error',
    message: 'ArkTS 1.2 不再是基于原型的语言（基于 class），对象没有 constructor 属性（arkts-obj-no-constructor）',
    fix: '用 Type.of(obj) 获取类型信息',
    source: 'gitee openharmony/docs PR 93900（ArkTS1.1→1.2 语法规则）',
  },
  subclassMustCallSuper: {
    severity: 'error',
    message: 'ArkTS 1.2 中子类继承有参构造函数的父类时，必须显式定义构造函数并调用 super(...) 传入参数（arkts-subclass-must-call-super-constructor-with-args）',
    fix: '在子类中显式定义 constructor，并调用 super(...) 传入父类构造函数所需参数',
    source: 'gitee openharmony/docs PR 93900（ArkTS1.1→1.2 语法规则）',
  },
  noOptionalTuple: {
    severity: 'error',
    message: 'ArkTS 1.2 不支持可选元组类型（[number, boolean?]）（arkts-no-optional-tuple）',
    fix: '去掉元素 ? 改为 T | undefined 显式标注，或拆分数据结构',
    source: 'gitee openharmony/docs PR 93900（ArkTS1.1→1.2 语法规则）',
  },
  noSparseArray: {
    severity: 'error',
    message: 'ArkTS 1.2 不支持稀疏数组（数组空洞，如 [1, , 2]）（arkts-no-sparse-array）',
    fix: '用 undefined 显式填充（[1, undefined, 2]），或重构为连续数组',
    source: 'gitee openharmony/docs PR 93900（ArkTS1.1→1.2 语法规则）',
  },
  defaultArgsBehindRequired: {
    severity: 'error',
    message: 'ArkTS 1.2 要求默认参数必须放在必选参数之后（arkts-default-args-behind-required-args）',
    fix: '调整参数顺序，把带默认值的参数移到必选参数之后',
    source: 'gitee openharmony/docs PR 93900（ArkTS1.1→1.2 语法规则）',
  },
  concurrentNoClosure: {
    severity: 'error',
    message: '@Concurrent 并发函数不能访问闭包中的变量/函数（仅可使用传入参数与 import 的符号）；且只能标注普通或 async 函数，不能标注 generator / 类方法（arkts-concurrent-no-closure）',
    fix: '把需要的值作为参数传入 taskpool.Task，跨文件工具函数改为 import；类方法/generator 改为模块级函数',
    source: 'gitee openharmony/docs PR 93900（ArkTS1.1→1.2 并发规则）+ 官方 taskpool/@Concurrent 文档',
  },
  noTaggedTemplates: {
    severity: 'error',
    message: 'ArkTS 1.2 不支持标签模板字符串（tagged templates，如 tag`x${v}`）（arkts-no-tagged-templates）',
    fix: '改为普通模板字符串或字符串拼接',
    source: 'gitee openharmony/docs PR 88467（ArkTS1.2 语法规则）',
  },
  noExtendsExpression: {
    severity: 'error',
    message: 'ArkTS 1.2 禁止 extends/implements 使用表达式（变量/调用/new/内联类），只能继承具名类、实现具名接口（arkts-no-extends-expression）',
    fix: '直接继承具名类（class B extends A）或实现具名接口（class B implements I）',
    source: 'gitee openharmony/docs PR 88467（ArkTS1.2 语法规则）',
  },
};

/** 非属性位置的标识符引用（值引用） */
function isValueReference(n: ts.Identifier): boolean {
  const p = n.parent;
  if (!p) return true;
  // 属性访问的名字 / 属性赋值的键 / 各种声明与签名命名不是"值引用"
  if (ts.isPropertyAccessExpression(p) && p.name === n) return false;
  if (ts.isPropertyAssignment(p) && p.name === n) return false;
  if (ts.isQualifiedName(p) && p.right === n) return false;
  if (ts.isBindingElement(p) && p.propertyName === n) return false;
  if ((ts.isPropertySignature(p) || ts.isMethodSignature(p) || ts.isPropertyDeclaration(p) ||
       ts.isMethodDeclaration(p) || ts.isEnumMember(p) || ts.isImportSpecifier(p) ||
       ts.isExportSpecifier(p) || ts.isNamedTupleMember(p)) && (p as { name?: ts.Node }).name === n) return false;
  return true;
}

/** 是否 @Concurrent 装饰器 */
function isConcurrentDecorator(m: ts.ModifierLike): boolean {
  if (!ts.isDecorator(m)) return false;
  const e = m.expression;
  return ts.isIdentifier(e) && e.text === 'Concurrent';
}

export function runArkTs12Extras(
  file: string,
  sf: ts.SourceFile,
  _sourceText: string,
  minSeverity: Severity,
  overrides: Record<string, Severity | 'off'>,
): Finding[] {
  const findings: Finding[] = [];
  const add = (rule: string, node: ts.Node): void => {
    const meta = ARKTS12_RULE_INFO[rule];
    if (!meta) return;
    const sev = overrides[rule] ?? meta.severity;
    if (sev === 'off') return;
    if (minSeverity === 'error' && sev !== 'error') return;
    if (minSeverity === 'warning' && sev === 'info') return;
    const pos = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    findings.push({
      file,
      line: pos.line + 1,
      column: pos.character + 1,
      severity: sev,
      rule,
      message: meta.message,
      fix: meta.fix,
      snippet: node.getText(sf).replace(/\s+/g, ' ').trim().slice(0, 120),
    });
  };

  // ---- 顶层符号收集（保守判定的基础：只认本文件内可见信息） ----
  const enumNames = new Set<string>();
  const classDecls = new Map<string, ts.ClassDeclaration>();
  /** 顶层名字 -> 'value'（类/枚举/函数/变量） | 'type'（接口/类型别名） | 'import'（import 进来的绑定） */
  const topLevelNames = new Map<string, 'value' | 'type' | 'import'>();

  const addVariableNames = (decl: ts.VariableDeclarationList): void => {
    for (const d of decl.declarations) {
      if (ts.isIdentifier(d.name)) topLevelNames.set(d.name.text, 'value');
    }
  };
  for (const st of sf.statements) {
    if (ts.isEnumDeclaration(st)) { enumNames.add(st.name.text); topLevelNames.set(st.name.text, 'value'); }
    else if (ts.isClassDeclaration(st) && st.name) { classDecls.set(st.name.text, st); topLevelNames.set(st.name.text, 'value'); }
    else if (ts.isFunctionDeclaration(st) && st.name) topLevelNames.set(st.name.text, 'value');
    else if (ts.isVariableStatement(st)) addVariableNames(st.declarationList);
    else if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) topLevelNames.set(st.name.text, 'type');
    else if (ts.isImportDeclaration(st)) {
      const ic = st.importClause;
      if (!ic) continue;
      if (ic.name) topLevelNames.set(ic.name.text, 'import');
      const nb = ic.namedBindings;
      if (nb && ts.isNamedImports(nb)) {
        for (const el of nb.elements) topLevelNames.set((el.propertyName ?? el.name).text, 'import');
      } else if (nb && ts.isNamespaceImport(nb)) {
        topLevelNames.set(nb.name.text, 'import');
      }
    }
  }

  // ---- 规则 1：枚举索引访问（arkts-enum-no-props-by-index） ----
  const checkElementAccess = (n: ts.ElementAccessExpression): void => {
    const arg = n.argumentExpression;
    if (!ts.isStringLiteral(arg) && !ts.isNoSubstitutionTemplateLiteral(arg) && !ts.isNumericLiteral(arg)) return;
    if (!ts.isIdentifier(n.expression)) return;
    if (enumNames.has(n.expression.text)) add('noEnumPropsByIndex', n);
  };

  // ---- 规则 2：constructor 属性访问（arkts-obj-no-constructor） ----
  const checkPropertyAccess = (n: ts.PropertyAccessExpression): void => {
    if (n.name.text === 'constructor') add('noObjConstructor', n);
  };

  // ---- 规则 4：可选元组（arkts-no-optional-tuple） ----
  const checkTupleType = (n: ts.TupleTypeNode): void => {
    for (const el of n.elements) {
      if (ts.isOptionalTypeNode(el) || (ts.isNamedTupleMember(el) && !!el.questionToken)) {
        add('noOptionalTuple', n);
        return;
      }
    }
  };

  // ---- 规则 5：稀疏数组（arkts-no-sparse-array） ----
  // 探针验证：尾逗号 [1, 2,] 不产生 OmittedExpression；只有真实空洞会产生
  const checkArrayLiteral = (n: ts.ArrayLiteralExpression): void => {
    if (n.elements.some((e) => ts.isOmittedExpression(e))) add('noSparseArray', n);
  };

  // ---- 规则 6：默认参数在必选参数之后（arkts-default-args-behind-required-args） ----
  /**
   * TS 错误恢复守卫：ArkUI `struct` 体内（struct 非 TS 关键字）的语句可能被解析成
   * 幽灵方法签名（方法名 for/while 等关键字，参数列表为语句片段，含空参数名或
   * 保留字参数名，如 `for (let i = 0; ...)` → params ['let','i = 0','i','',...]）。
   * 此类签名的参数列表不可信，整体跳过；正常语法下参数名不可能为空或以下保留字，
   * 守卫零误拦。（1.1 共享规则历史上同样暴露于此类幽灵节点，属解析层已知边界；
   * 1.2 专属规则在此收严，1.1 冻结面不受影响。）
   */
  const INVALID_PARAM_NAMES = new Set(['let', 'var', 'const', 'this', 'function', 'class', 'enum', 'interface', 'namespace', 'declare']);
  const isGhostSignature = (node: ts.SignatureDeclaration): boolean => {
    for (const p of node.parameters) {
      if (!p.name) return true;
      if (!ts.isIdentifier(p.name) && !ts.isObjectBindingPattern(p.name) && !ts.isArrayBindingPattern(p.name)) return true;
      // 空文本 Identifier（错误恢复产物，如 `let i: number = 0` 无分号 + `.opacity(...)` 非法语句）
      if (ts.isIdentifier(p.name) && (p.name.text === '' || INVALID_PARAM_NAMES.has(p.name.text))) return true;
    }
    return false;
  };
  const checkParams = (node: ts.SignatureDeclaration): void => {
    if (isGhostSignature(node)) return;
    const params = node.parameters;
    let seenDefault = false;
    for (const p of params) {
      const isRest = !!p.dotDotDotToken;
      const isOptional = !!p.questionToken || !!p.initializer;
      if (!seenDefault && !!p.initializer) { seenDefault = true; continue; }
      if (seenDefault && !isRest && !isOptional && !p.questionToken) {
        add('defaultArgsBehindRequired', p);
      }
    }
  };

  // ---- 规则 3 + 9：类声明（super 构造 / extends-implements 表达式） ----
  const checkClassDeclaration = (n: ts.ClassDeclaration): void => {
    if (!n.heritageClauses) return;
    for (const hc of n.heritageClauses) {
      for (const h of hc.types) {
        const t = h.expression;
        if (ts.isIdentifier(t)) {
          const kind = topLevelNames.get(t.text);
          if (hc.token === ts.SyntaxKind.ExtendsKeyword) {
            // extends 变量（let a = A; class B extends a）违规；extends 本文件类/枚举名合法；
            // 不在本文件（import/外部类）保守跳过
            if (kind === 'value' && !classDecls.has(t.text) && !enumNames.has(t.text)) add('noExtendsExpression', h);
          } else {
            // implements 变量违规；implements 本文件类名由 1.1 共享规则 implementsOnlyIface 处理
            if (kind === 'value' && !classDecls.has(t.text)) add('noExtendsExpression', h);
          }
        } else if (!ts.isPropertyAccessExpression(t)) {
          // extends/implements 调用、new、内联类等表达式（限定名 NS.A 保守跳过）
          add('noExtendsExpression', h);
        }
      }
    }
    // 子类必须显式调用父类构造函数（仅父类在本文件时可判定）
    const ext = n.heritageClauses?.find((c) => c.token === ts.SyntaxKind.ExtendsKeyword);
    if (!ext || !n.name) return;
    const base = ext.types[0]?.expression;
    if (!ts.isIdentifier(base) || !classDecls.has(base.text)) return;
    const baseCls = classDecls.get(base.text)!;
    const baseCtor = baseCls.members.find((m) => ts.isConstructorDeclaration(m)) as ts.ConstructorDeclaration | undefined;
    if (!baseCtor) return;
    // 有参 = 存在必选参数（无 ? 无默认值无 rest）
    const hasRequired = baseCtor.parameters.some((p) => !p.questionToken && !p.initializer && !p.dotDotDotToken);
    if (!hasRequired) return;
    const subCtor = n.members.find((m) => ts.isConstructorDeclaration(m)) as ts.ConstructorDeclaration | undefined;
    if (!subCtor) { add('subclassMustCallSuper', n); return; }
    let ok = false;
    const walkSuper = (x: ts.Node): void => {
      if (ts.isCallExpression(x) && x.expression.kind === ts.SyntaxKind.SuperKeyword) {
        if (x.arguments.length > 0) ok = true;
        return;
      }
      ts.forEachChild(x, walkSuper);
    };
    if (subCtor.body) walkSuper(subCtor.body);
    if (!ok) add('subclassMustCallSuper', n);
  };

  // ---- 规则 7：@Concurrent 约束 ----
  const checkConcurrent = (n: ts.Node): void => {
    const mods = (n as { modifiers?: ts.ModifierLike[] }).modifiers ?? [];
    const isConcurrent = mods.some(isConcurrentDecorator);
    if (!isConcurrent) return;
    if (ts.isMethodDeclaration(n) || ts.isPropertyDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n)) {
      add('concurrentNoClosure', n);
      return;
    }
    if (ts.isFunctionDeclaration(n)) {
      if (n.asteriskToken) { add('concurrentNoClosure', n); return; }
      if (!n.body || !n.name) return;
      // 收集函数内声明的名字（参数 + 函数体；遮蔽顶层名字的局部声明不算闭包引用）。
      // 注意：参数不属于 body 子树，必须单独遍历，否则 `function f(sig: T) { sig.x }`
      // 会把参数 sig 误判为闭包引用（官方 samples 实测踩坑）。
      const declaredInFn = new Set<string>();
      const collectDeclared = (x: ts.Node): void => {
        if ((ts.isVariableDeclaration(x) || ts.isParameter(x) || ts.isBindingElement(x)) && ts.isIdentifier(x.name)) {
          declaredInFn.add(x.name.text);
        } else if (ts.isFunctionDeclaration(x) && x.name) {
          declaredInFn.add(x.name.text);
        } else if (ts.isClassDeclaration(x) && x.name) {
          declaredInFn.add(x.name.text);
        }
        ts.forEachChild(x, collectDeclared);
      };
      for (const p of n.parameters) collectDeclared(p);
      collectDeclared(n.body);
      const checkRef = (x: ts.Node): void => {
        // 类型位置（类型标注/类型引用/泛型实参）不是值引用，不算闭包访问
        if (ts.isTypeNode(x)) return;
        if (ts.isIdentifier(x) && isValueReference(x) && !declaredInFn.has(x.text)) {
          const kind = topLevelNames.get(x.text);
          // 顶层 value（本文件函数/类/枚举/变量）= 闭包访问，违规；import 与 type 不算
          if (kind === 'value') add('concurrentNoClosure', x);
        }
        ts.forEachChild(x, checkRef);
      };
      checkRef(n.body);
    }
  };

  // ---- 主遍历（规则 1/2/4/5/6/7/9 逐节点；规则 3 在类声明节点内） ----
  const walk = (n: ts.Node): void => {
    if (ts.isElementAccessExpression(n)) checkElementAccess(n);
    else if (ts.isPropertyAccessExpression(n)) checkPropertyAccess(n);
    else if (ts.isTupleTypeNode(n)) checkTupleType(n);
    else if (ts.isArrayLiteralExpression(n)) checkArrayLiteral(n);
    else if (ts.isTaggedTemplateExpression(n)) add('noTaggedTemplates', n);
    else if (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) ||
             ts.isArrowFunction(n) || ts.isFunctionExpression(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n)) {
      checkParams(n);
    }
    if (ts.isClassDeclaration(n)) checkClassDeclaration(n);
    checkConcurrent(n);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return findings;
}
