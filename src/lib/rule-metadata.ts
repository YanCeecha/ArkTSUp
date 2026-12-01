/**
 * rule-metadata — 规则元数据（C1 一并落地，C4 的数据基础）。
 * 单一事实源：--list-rules 输出与随包 rules-meta 发布物（C4）共用本模块。
 *
 * 1.1 共享规则（77 条）的逐条官方溯源表在 docs/RULES.md（保持单一出处，避免文档漂移）；
 * 1.2 专属规则逐条给官方文档出处（OpenHarmony docs PR 88467 / 93900）。
 */
import type { Severity } from './arkts-check';
import { builtinRuleEntries } from './arkts-check';
import { ARKTS12_RULE_INFO } from './rules-arkts12';
import { LANG_PROFILES, LangMode } from './lang-profiles';

export interface RuleMetadataEntry {
  ruleId: string;
  severity: Severity;
  message: string;
  fix: string;
  /** 适用语言模式 */
  modes: LangMode[];
  /** 官方溯源出处 */
  source: string;
}

const SOURCE_SHARED = 'docs/RULES.md（逐条溯源：官方适配规则 + ets2panda recipe）';

/** 某语言模式下全部生效规则的元数据（arkts11: 77 条；arkts12: 77 共享 + 1.2 专属） */
export function listRuleMetadata(lang: LangMode): RuleMetadataEntry[] {
  const shared = builtinRuleEntries().map((r) => ({
    ruleId: r.id,
    severity: r.severity,
    message: r.message,
    fix: r.fix,
    modes: ['arkts11', 'arkts12'] as LangMode[],
    source: SOURCE_SHARED,
  }));
  if (lang === 'arkts11') return shared;
  const extras = Object.entries(ARKTS12_RULE_INFO).map(([id, m]) => ({
    ruleId: id,
    severity: m.severity,
    message: m.message,
    fix: m.fix,
    modes: ['arkts12'] as LangMode[],
    source: m.source,
  }));
  return [...shared, ...extras];
}

/** 未覆盖的官方规则清单（coverage: partial 模式的诚实披露） */
export function listUncovered(lang: LangMode): string[] {
  return [...LANG_PROFILES[lang].uncovered];
}
