import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanSource, Finding } from '../src/lib/arkts-check';
import { normalizeLang, resolveLangMode, LANG_PROFILES } from '../src/lib/lang-profiles';
import { listRuleMetadata, listUncovered } from '../src/lib/rule-metadata';
import { ARKTS12_RULE_INFO } from '../src/lib/rules-arkts12';
import { validateConfig } from '../src/lib/config';

const rulesOf = (src: string, rule: string, opts?: { lang?: 'arkts11' | 'arkts12'; overrides?: Record<string, 'off' | 'error' | 'warning' | 'info'> }): Finding[] =>
  scanSource('t.ets', src, 'warning', opts ? { lang: opts.lang, ruleOverrides: opts.overrides } : undefined).filter((f) => f.rule === rule);

// ---------- 模式选择链 ----------

test('normalizeLang: 别名与非法值', () => {
  assert.equal(normalizeLang('arkts11'), 'arkts11');
  assert.equal(normalizeLang('1.1'), 'arkts11');
  assert.equal(normalizeLang('arkts12'), 'arkts12');
  assert.equal(normalizeLang('1.2'), 'arkts12');
  assert.equal(normalizeLang('ets-static'), 'arkts12');
  assert.equal(normalizeLang('ETS-STATIC'), 'arkts12');
  assert.equal(normalizeLang('  arkts12  '), 'arkts12');
  assert.equal(normalizeLang('foo'), null);
  assert.equal(normalizeLang(''), null);
});

test('resolveLangMode: CLI > 配置 > 默认，非法返回 error', () => {
  assert.deepEqual(resolveLangMode(undefined, undefined), { mode: 'arkts11', origin: 'default' });
  assert.deepEqual(resolveLangMode('arkts12', 'arkts11'), { mode: 'arkts12', origin: 'cli' });
  assert.deepEqual(resolveLangMode(undefined, 'arkts12'), { mode: 'arkts12', origin: 'config' });
  assert.deepEqual(resolveLangMode('1.2', undefined), { mode: 'arkts12', origin: 'cli' });
  const bad = resolveLangMode('bogus');
  assert.ok('error' in bad);
  assert.ok(bad.error.includes('bogus'));
});

// ---------- 1.1 语义冻结等价性 ----------

const FROZEN_SAMPLE = [
  'var v = 1;',
  'let u: any = null;',
  'const lit = { x: 1 };',
  'enum E { X }',
  'let viaEnum = E.X;',
  'class B { constructor(p: number) {} }',
  'class S extends B { constructor(p: number) { super(p); } }',
  'function d(a: number, b = 1) { return a + b; }',
  'let arr: number[] = [1, 2];',
  'let tup: [number, boolean] = [1, true];',
  'function tag2(s: string): string { return s; }',
  'const r2 = tag2("x");',
  'class A2 { v: number = 0; }',
  'function topFn(): number { return 1; }',
  'class E2 extends A2 {}',
].join('\n');

test('1.1 冻结：lang 缺省与 lang=arkts11 的 findings 逐条一致', () => {
  const def = scanSource('t.ets', FROZEN_SAMPLE, 'warning');
  const withLang = scanSource('t.ets', FROZEN_SAMPLE, 'warning', { lang: 'arkts11' });
  assert.deepEqual(withLang, def);
});

test('1.1 冻结：1.2 专属规则不在 arkts11 模式触发', () => {
  const sample = [
    'enum Color { A }',
    "const x = Color['A'];",
    'class A {}',
    'const c = new A().constructor;',
    'class Base { constructor(q: number) {} }',
    'class Sub extends Base {}',
    'let t: [number, boolean?] = [1];',
    'let sparse = [1, , 2];',
    'function dd(a = 1, b: number) { return a + b; }',
    'function bar(): number { return 1; }',
    '@Concurrent',
    'function foo(x: number): number { return bar() + x; }',
    'function tag(s: string): string { return s; }',
    'const tagged = tag`x`;',
    'let a = A;',
    'class EE extends a {}',
  ].join('\n');
  const f11 = scanSource('t.ets', sample, 'warning');
  const extraIds = new Set(Object.keys(ARKTS12_RULE_INFO));
  assert.ok(f11.every((x) => !extraIds.has(x.rule)), '1.1 模式不应出现 1.2 专属规则');
  // 同一输入在 1.2 模式下全部 9 类专属规则命中
  const f12 = scanSource('t.ets', sample, 'warning', { lang: 'arkts12' });
  const hit12 = new Set(f12.filter((x) => extraIds.has(x.rule)).map((x) => x.rule));
  assert.deepEqual([...hit12].sort(), [...extraIds].sort());
});

// ---------- 1.2 专属规则逐条 ----------

test('noEnumPropsByIndex: 枚举索引访问报错，成员访问与 Record 索引不报', () => {
  const pos = rulesOf("enum Color { A, B }\nconst x = Color['A'];", 'noEnumPropsByIndex', { lang: 'arkts12' });
  const pos2 = rulesOf('enum Color { A, B }\nconst y = Color[0];', 'noEnumPropsByIndex', { lang: 'arkts12' });
  assert.equal(pos.length, 1);
  assert.equal(pos2.length, 1);
  assert.equal(pos[0].severity, 'error');
  assert.equal(rulesOf('enum Color { A, B }\nconst z = Color.A;', 'noEnumPropsByIndex', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf("const bag: Record<string, number> = {};\nconst w = bag['k'];", 'noEnumPropsByIndex', { lang: 'arkts12' }).length, 0);
});

test('noObjConstructor: constructor 属性访问报错，类声明构造器不报', () => {
  const pos = rulesOf('class A {}\nconst c = new A().constructor;', 'noObjConstructor', { lang: 'arkts12' });
  assert.equal(pos.length, 1);
  assert.equal(rulesOf('class A { constructor(v: number) { } }', 'noObjConstructor', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('const obj = { constructor: 1 };', 'noObjConstructor', { lang: 'arkts12' }).length, 0);
});

test('subclassMustCallSuper: 有参父类要求子类显式 super(带参)', () => {
  const missing = rulesOf('class Base { constructor(q: number) {} }\nclass Sub extends Base {}', 'subclassMustCallSuper', { lang: 'arkts12' });
  assert.equal(missing.length, 1);
  const emptySuper = rulesOf('class Base { constructor(q: number) {} }\nclass Sub extends Base { constructor(q: number) { super(); } }', 'subclassMustCallSuper', { lang: 'arkts12' });
  assert.equal(emptySuper.length, 1);
  assert.equal(rulesOf('class Base { constructor(q: number) {} }\nclass Sub extends Base { constructor(q: number) { super(q); } }', 'subclassMustCallSuper', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('class Base2 { constructor() {} }\nclass Sub2 extends Base2 {}', 'subclassMustCallSuper', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('class Base3 { constructor(q?: number) {} }\nclass Sub3 extends Base3 {}', 'subclassMustCallSuper', { lang: 'arkts12' }).length, 0);
  // 父类不在本文件（import/外部）保守跳过
  assert.equal(rulesOf('class SubX extends ExternalBase {}', 'subclassMustCallSuper', { lang: 'arkts12' }).length, 0);
});

test('noOptionalTuple: 可选元组元素与命名可选元组成员均报', () => {
  assert.equal(rulesOf('let t: [number, boolean?] = [1];', 'noOptionalTuple', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf("let t2: [a: number, b?: string] = [1, 'x'];", 'noOptionalTuple', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('let ok: [number, boolean] = [1, true];', 'noOptionalTuple', { lang: 'arkts12' }).length, 0);
});

test('noSparseArray: 空洞报错，尾逗号与空数组不报', () => {
  assert.equal(rulesOf('let a = [1, , , 2];', 'noSparseArray', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('let b = [, 1];', 'noSparseArray', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('let c = [1, 2,];', 'noSparseArray', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('let d: number[] = [];', 'noSparseArray', { lang: 'arkts12' }).length, 0);
});

test('defaultArgsBehindRequired: 默认参数后跟必选参数报错', () => {
  assert.equal(rulesOf('function f(a = 1, b: number): number { return a + b; }', 'defaultArgsBehindRequired', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('const k = (a = 1, b: number): number => a + b;', 'defaultArgsBehindRequired', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('function g(a: number, b = 1): number { return a + b; }', 'defaultArgsBehindRequired', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('function h(a: number, b?: number): number { return a + (b ?? 0); }', 'defaultArgsBehindRequired', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('function r(a = 1, ...rest: number[]): number { return a + rest.length; }', 'defaultArgsBehindRequired', { lang: 'arkts12' }).length, 0);
});

test('concurrentNoClosure: 闭包访问/generator/类方法报错；import 与参数不报', () => {
  const closure = rulesOf(
    "import { taskpool } from '@kit.ArkTS';\nfunction bar(): number { return 1; }\n@Concurrent\nfunction foo(x: number): number { return bar() + x; }",
    'concurrentNoClosure', { lang: 'arkts12' });
  assert.equal(closure.length, 1);
  assert.equal(rulesOf(
    "import { helper } from './helper';\n@Concurrent\nfunction foo2(x: number): number { return helper(x); }",
    'concurrentNoClosure', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf(
    'class C { @Concurrent m(): void {} }',
    'concurrentNoClosure', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf(
    '@Concurrent\nfunction* gen(x: number): void {}',
    'concurrentNoClosure', { lang: 'arkts12' }).length, 1);
  // 局部声明遮蔽顶层名字不算闭包引用
  assert.equal(rulesOf(
    'function shadow(): number { return 1; }\n@Concurrent\nfunction okFn(x: number): number { const shadow = x; return shadow + 1; }',
    'concurrentNoClosure', { lang: 'arkts12' }).length, 0);
});

test('noTaggedTemplates: 标签模板报错，普通模板不报', () => {
  assert.equal(rulesOf('function tag(s: string): string { return s; }\nconst r = tag`x${1}`;', 'noTaggedTemplates', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('const s = `x${1}`;', 'noTaggedTemplates', { lang: 'arkts12' }).length, 0);
});

test('noExtendsExpression: extends/implements 表达式报错，具名类/外部名不报', () => {
  assert.equal(rulesOf('class A { v: number = 0; }\nlet a = A;\nclass B extends a { u: number = 0; }', 'noExtendsExpression', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('function getBase() { return 1; }\nclass B2 extends getBase() { u: number = 0; }', 'noExtendsExpression', { lang: 'arkts12' }).length, 1);
  assert.equal(rulesOf('class A2 { v: number = 0; }\nclass B3 extends A2 { u: number = 0; }', 'noExtendsExpression', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('class B4 extends ExternalClass { u: number = 0; }', 'noExtendsExpression', { lang: 'arkts12' }).length, 0);
  assert.equal(rulesOf('interface I { w: number }\nlet i = I;\nclass B5 implements i { w: number = 0; }', 'noExtendsExpression', { lang: 'arkts12' }).length, 1);
});

// ---------- 级别覆盖（作用域 plumbing） ----------

test('ruleOverrides 可调整 1.2 专属规则级别（含 off）', () => {
  const src = 'function tag(s: string): string { return s; }\nconst r = tag`x`;';
  const warn = rulesOf(src, 'noTaggedTemplates', { lang: 'arkts12', overrides: { noTaggedTemplates: 'warning' } });
  assert.equal(warn.length, 1);
  assert.equal(warn[0].severity, 'warning');
  const off = rulesOf(src, 'noTaggedTemplates', { lang: 'arkts12', overrides: { noTaggedTemplates: 'off' } });
  assert.equal(off.length, 0);
});

// ---------- 官方 samples 实测回归（struct 幽灵签名 / 参数遮蔽） ----------

test('samples 回归: struct 幽灵签名不触发 defaultArgsBehindRequired', () => {
  // TS 解析器把 struct 体内的 for 头错误恢复成幽灵 MethodDeclaration（方法名 for，
  // 参数 ['let','i = 0','i','',...]）；守卫必须整体跳过此类签名（官方 samples 4585 文件实测 112 处误报的根因）
  const structSample = [
    '@Entry',
    '@Component',
    'struct Page {',
    "  @State msg: string = '';",
    '  m(): void {',
    '    for (let i = 0; i < 10; i++) { }',
    '    for (let tmp = 0; tmp < this.list.length; tmp++) { }',
    '  }',
    '}',
  ].join('\n');
  assert.equal(rulesOf(structSample, 'defaultArgsBehindRequired', { lang: 'arkts12' }).length, 0);
  // 正常（非幽灵）签名的真违规仍然要报
  const real = rulesOf('function f(a = 1, b: number): number { return a + b; }', 'defaultArgsBehindRequired', { lang: 'arkts12' });
  assert.equal(real.length, 1);
});

test('samples 回归: @Concurrent 参数名遮蔽顶层名字不算闭包', () => {
  // 参数不属于 body 子树；参数名与顶层变量同名时引用的是参数（官方 sendable 示例形态）
  const src = [
    "import { SingletonA } from './sharedModule';",
    'let sig: SingletonA = SingletonA.getInstance();',
    '@Concurrent',
    'async function test2(sig: SingletonA): Promise<void> {',
    "  console.info('sendable: ' + String(await sig.getCount()));",
    '}',
  ].join('\n');
  assert.equal(rulesOf(src, 'concurrentNoClosure', { lang: 'arkts12' }).length, 0);
  // 对照：非参数的顶层引用仍要报
  const closure = rulesOf(
    "let sig2: number = 0;\n@Concurrent\nasync function t3(x: number): Promise<void> { await Promise.resolve(String(sig2 + x)); }",
    'concurrentNoClosure', { lang: 'arkts12' });
  assert.equal(closure.length, 1);
});

// ---------- 规则元数据 ----------

test('listRuleMetadata: arkts11 77 条 / arkts12 86 条，来源与模式齐全', () => {
  const m11 = listRuleMetadata('arkts11');
  assert.equal(m11.length, 77);
  assert.ok(m11.every((r) => r.source.length > 0 && r.modes.length > 0 && r.ruleId.length > 0));
  const m12 = listRuleMetadata('arkts12');
  assert.equal(m12.length, 86);
  const extras = m12.filter((r) => r.ruleId in ARKTS12_RULE_INFO);
  assert.equal(extras.length, 9);
  assert.ok(extras.every((r) => r.modes.length === 1 && r.modes[0] === 'arkts12'));
  assert.ok(extras.every((r) => r.source.includes('openharmony')));
  const shared = m12.filter((r) => !(r.ruleId in ARKTS12_RULE_INFO));
  assert.ok(shared.every((r) => r.modes.includes('arkts11') && r.modes.includes('arkts12')));
});

test('listUncovered: arkts12 partial 披露未覆盖清单，arkts11 为空', () => {
  assert.equal(listUncovered('arkts11').length, 0);
  const unc = listUncovered('arkts12');
  assert.ok(unc.length >= 4);
  assert.equal(LANG_PROFILES.arkts12.coverage, 'partial');
  assert.equal(LANG_PROFILES.arkts11.coverage, 'full');
});

// ---------- 配置 v2 ----------

test('validateConfig: lang 与 rules11/rules12 校验', () => {
  assert.deepEqual(validateConfig({ lang: 'arkts12', rules12: { noObjConstructor: 'warning' }, rules11: { noAny: 'off' } }), []);
  const badLang = validateConfig({ lang: 'bogus' });
  assert.equal(badLang.length, 1);
  assert.ok(badLang[0].includes('lang'));
  const badLevel = validateConfig({ rules12: { noObjConstructor: 'bogus' } as unknown as Record<string, never> });
  assert.equal(badLevel.length, 1);
  assert.ok(badLevel[0].includes('rules12'));
  const badLevel11 = validateConfig({ rules11: { noAny: 'bogus' } as unknown as Record<string, never> });
  assert.equal(badLevel11.length, 1);
  assert.ok(badLevel11[0].includes('rules11'));
  // v1 字段行为不变
  assert.deepEqual(validateConfig({ rules: { propsByIndex: 'off' } }), []);
});
