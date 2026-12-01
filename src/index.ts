// ArkTSUp 库入口：供 Node 程序直接调用
export { jsonToArkTs, Json2TsOptions, Json2TsResult, TypeStyle } from './lib/json2ts';
export {
  scanSource, scanFile, scanDirectory, collectEtsFiles,
  Finding, Severity, ScanReport, CheckOptions, ScanOptions,
  applyRuleConfig, isBuiltinRuleName,
  BuiltinRuleEntry, builtinRuleEntries,
} from './lib/arkts-check';
export { loadConfig, validateConfig, ArktsUpConfig, RuleSeveritySetting } from './lib/config';
export {
  compileSelector, compileCustomRule, compileCustomRules,
  CustomRuleSpec, CompiledCustomRule,
} from './lib/custom-rules';
// C1 双模式引擎（2.0）：语言模式与规则元数据
export {
  LangMode, LangProfile, LANG_PROFILES, normalizeLang, resolveLangMode,
} from './lib/lang-profiles';
export { listRuleMetadata, listUncovered, RuleMetadataEntry } from './lib/rule-metadata';
export { runArkTs12Extras, ARKTS12_RULE_INFO, ArkTs12RuleMeta } from './lib/rules-arkts12';
