/**
 * lang-profiles — C1 双模式引擎：语言模式（LangProfile）声明式定义。
 *
 * ArkTSUp 2.0 起支持两种语言模式：
 *  - arkts11（默认）：现状 77 条规则，判定语义冻结（1.x 稳定承诺，docs/RELEASE-1.0.0.md）；
 *  - arkts12：ArkTS 1.2 / ets-static 静态方言 —— 77 条共享规则 + 1.2 专属规则集
 *    （实现在 src/lib/rules-arkts12.ts，逐条溯源见 docs/RULES-1.2.md）。
 *
 * 模式选择链（优先级从高到低，spec §5.1.1-1）：
 *   CLI --lang > .arktsuprc lang 字段 > 默认 arkts11。
 *   （工程配置标记入口待官方字段核实后接入，当前降级为不生效并提示。）
 *
 * 竞品依据：oxc-ark 已支持 `--lang ets-static`（ArkTS 1.2 静态 ETS），
 * ArkTSUp 此前仅覆盖 1.1 —— docs/COMPETITOR-ANALYSIS.md §6.2 定性为硬需求。
 */
import type { Severity } from './arkts-check';

export type LangMode = 'arkts11' | 'arkts12';

export interface LangProfile {
  id: LangMode;
  /** 展示名（check 输出头部 / --list-rules） */
  label: string;
  /** --lang 取值别名（匹配时统一小写比较） */
  aliases: readonly string[];
  /** 官方文档出处 */
  source: string;
  /** full：官方规则面全部实现；partial：仍有官方规则未实现（见 uncovered） */
  coverage: 'full' | 'partial';
  /** 相对 1.1 共享规则集之外的专属规则（实现见 rules-arkts12.ts） */
  extraRules: readonly string[];
  /** 相对 1.1 默认级别的覆盖；当前为空 —— 1.2 沿用 77 条同级别（语义冻结），后续按官方文档调整 */
  severityOverrides: Readonly<Record<string, Severity | 'off'>>;
  /** 官方已发布但本版未实现的 1.2 规则（诚实清单，报告尾部可见） */
  uncovered: readonly string[];
}

export const LANG_PROFILES: Record<LangMode, LangProfile> = {
  arkts11: {
    id: 'arkts11',
    label: 'ArkTS 1.1（语法级规则，77 条）',
    aliases: ['arkts11', '1.1', '1_1'],
    source: '华为《从 TypeScript 到 ArkTS 的适配规则》 + OpenHarmony ets2panda recipe（docs/RULES.md 逐条溯源）',
    coverage: 'full',
    extraRules: [],
    severityOverrides: {},
    uncovered: [],
  },
  arkts12: {
    id: 'arkts12',
    label: 'ArkTS 1.2 / ets-static（静态方言：77 条共享 + 1.2 专属规则）',
    aliases: ['arkts12', '1.2', '1_2', 'ets-static', 'static'],
    source: 'OpenHarmony 官方文档：ArkTS1.2 语法/并发规则（gitee openharmony/docs PR 88467 / PR 93900）+ ArkTS1.2 互操作规范（详见 docs/RULES-1.2.md）',
    coverage: 'partial',
    extraRules: [
      'noEnumPropsByIndex',
      'noObjConstructor',
      'subclassMustCallSuper',
      'noOptionalTuple',
      'noSparseArray',
      'defaultArgsBehindRequired',
      'concurrentNoClosure',
      'noTaggedTemplates',
      'noExtendsExpression',
    ],
    severityOverrides: {},
    uncovered: [
      'arkts-method-inherit-rule（方法覆写参数逆变/返回协变）—— 需 TypeChecker 类型比较（C2 语义引擎 v2）',
      'arkts-array-type-immutable（数组/元组继承不变性）—— 需 TypeChecker（C2）',
      'arkts-no-ts-like-smart-type（并发场景 smart type 推导差异）—— 需并发语义模型',
      'arkts-class-lazy-import（class 懒加载约束）—— 官方文档规则细节待补全',
      'ArkTS1.2 互操作类型映射场景检查（1.2 使用 1.1/TS 对象的类型映射约束）—— 需跨文件 import 图（C2）',
    ],
  },
};

/** 归一化 --lang / 配置 lang 取值；非法返回 null（调用方据此 exit 2） */
export function normalizeLang(raw: string): LangMode | null {
  const k = raw.trim().toLowerCase();
  if (!k) return null;
  for (const id of Object.keys(LANG_PROFILES) as LangMode[]) {
    if (k === id || LANG_PROFILES[id].aliases.includes(k)) return id;
  }
  return null;
}

/** 模式选择链：CLI 显式 > 配置 > 默认 arkts11。返回 error 时调用方 exit 2。 */
export function resolveLangMode(
  cliFlag?: string,
  configLang?: string,
): { mode: LangMode; origin: 'cli' | 'config' | 'default' } | { error: string } {
  if (cliFlag !== undefined) {
    const m = normalizeLang(cliFlag);
    return m ? { mode: m, origin: 'cli' } : { error: `--lang 取值非法 "${cliFlag}"（支持: arkts11 | arkts12 | 1.1 | 1.2 | ets-static）` };
  }
  if (configLang !== undefined && configLang !== '') {
    const m = normalizeLang(configLang);
    return m ? { mode: m, origin: 'config' } : { error: `.arktsuprc lang 取值非法 "${configLang}"（支持: arkts11 | arkts12 | 1.1 | 1.2 | ets-static）` };
  }
  return { mode: 'arkts11', origin: 'default' };
}
