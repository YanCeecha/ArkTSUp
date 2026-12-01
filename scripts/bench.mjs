#!/usr/bin/env node
/**
 * bench.mjs — ArkTSUp 性能基准（2.0 前固化 1.0 基线，spec §4.1-1 / §6.7）。
 *
 * 基准输入集（refactor_opt spec §2 的确定性生成规则）：
 *   - 合成基准工程：500 个 .ets 文件（4 目录 × 125 文件），固定种子 LCG 确定性生成，可复现；
 *     内容覆盖：@ohos 导入 / interface / class / Record+索引访问（语义豁免路径）/
 *     @Entry struct 页面 / 确定性分布的真实违规（untypedObjectLiteral / varDecl /
 *     destructuring / noAny / noFuncExpressions / propsByIndex 等）
 *
 * 测量：
 *   1) CLI 端到端冷跑 ×3（--no-cache，含 node 启动）取中位数
 *   2) CLI 增量缓存命中 ×2（warm，验证 [cache] 命中）取中位数
 *   3) 进程内 1.0 检查流复制（语法扫描 + 语义豁免/升级）×2：耗时 + RSS 峰值增量
 *   4) findings 稳定哈希（sha256，路径归一化后排序）——2.0 等价性锚点
 *
 * 用法：node scripts/bench.mjs [--out docs/perf-baseline-1.0.json]
 * 前置：npm run build（dist/ 必须是待测版本的产物）
 */
import { createRequire } from 'node:module';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import * as crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const DIST = path.join(ROOT, 'dist');
const CORPUS = path.join(ROOT, '.review-tmp', 'bench-corpus-500');
const OUT = (() => {
  const i = process.argv.indexOf('--out');
  return i > 0 ? path.resolve(ROOT, process.argv[i + 1]) : path.join(ROOT, 'docs', 'perf-baseline-1.0.json');
})();

if (!fs.existsSync(path.join(DIST, 'src', 'cli.js'))) {
  console.error('错误: dist/ 不存在，先执行 npm run build');
  process.exit(2);
}

// ---------- 确定性语料生成 ----------
let seed = 42;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = (arr) => arr[Math.floor(rand() * arr.length) % arr.length];

const OHOS_MODULES = ['@ohos.hilog', '@ohos.prompt', '@ohos.router', '@ohos.app.ability.common', '@ohos.data.preferences', '@ohos.net.http'];
const DIRS = ['pages', 'components', 'model', 'services', 'utils', 'features', 'common', 'views', 'widgets', 'helpers'];

function genFile(i) {
  const dir = DIRS[i % DIRS.length];
  const n = i;
  const m1 = OHOS_MODULES[i % OHOS_MODULES.length];
  const m2 = OHOS_MODULES[(i + 3) % OHOS_MODULES.length];
  const lines = [];
  lines.push(`// Generated benchmark file #${n} (deterministic, seed=42)`);
  lines.push(`import { hilog } from '${m1}';`);
  lines.push(`import prompt from '${m2}';`);
  lines.push('');
  lines.push(`export interface Item${n} {`);
  lines.push('  id: number;');
  lines.push(`  name: string;`);
  lines.push('  tags: string[];');
  lines.push('  price?: number;');
  lines.push('}');
  lines.push('');
  lines.push(`export interface Query${n} {`);
  lines.push(`  keyword: string;`);
  lines.push(`  page: number;`);
  lines.push(`  size: number;`);
  lines.push('}');
  lines.push('');
  lines.push(`export class ${pick(['Page', 'Card', 'List', 'Grid'])}Service${n} {`);
  lines.push('  private cacheMap: Record<string, number> = {};');
  lines.push('  private ready: boolean = false;');
  lines.push('  private items: Item' + n + '[] = [];');
  lines.push('');
  lines.push('  public getCache(key: string): number {');
  lines.push("    return this.cacheMap[key];          // Record 索引访问 -> 语义层豁免路径");
  lines.push('  }');
  lines.push('');
  lines.push(`  public load(query: Query${n}): Item${n}[] {`);
  lines.push('    this.ready = true;');
  lines.push('    const start = query.page * query.size;');
  lines.push('    const out: Item' + n + `[] = [];`);
  lines.push('    for (let k = 0; k < this.items.length; k++) {');
  lines.push('      const it = this.items[k];');
  lines.push('      if (it.id >= start && it.name.includes(query.keyword)) {');
  lines.push('        out.push(it);');
  lines.push('      }');
  lines.push('    }');
  lines.push('    hilog.info(0x00, "BENCH", "loaded %d", out.length);');
  lines.push('    return out;');
  lines.push('  }');
  lines.push('');
  lines.push(`  public describe(item: Item${n}): string {`);
  lines.push('    let desc = item.name;');
  lines.push('    if (item.price !== undefined) {');
  lines.push('      desc = desc + ":" + item.price.toFixed(2);');
  lines.push('    }');
  lines.push('    return desc + item.tags.join(",");');
  lines.push('  }');
  lines.push('}');
  lines.push('');
  lines.push(`export function transform${n}(input: Item${n}[]): Item${n}[] {`);
  lines.push('  const res: Item' + n + `[] = [];`);
  lines.push('  for (const it of input) {');
  lines.push('    const tags = it.tags.filter((t) => t.length > 1);');
  lines.push(`    res.push({ id: it.id, name: it.name.toUpperCase(), tags: tags, price: it.price });`);
  lines.push('  }');
  lines.push('  return res;');
  lines.push('}');
  lines.push('');
  lines.push(`export function summarize${n}(query: Query${n}): string {`);
  lines.push('  let total = 0;');
  if (n % 3 === 0) {
    lines.push('  const { keyword, size } = query;        // 解构声明（1.1 违规）');
    lines.push('  total = keyword.length + size;');
  } else {
    lines.push('  total = query.keyword.length + query.size;');
  }
  if (n % 5 === 0) {
    lines.push('  const rawConfig = { retries: 3, timeout: 500 };   // 无类型对象字面量（1.1 违规）');
    lines.push('  total += rawConfig.retries;');
  }
  if (n % 7 === 0) {
    lines.push('  var retryCount = 2;                                // var 声明（1.1 违规）');
    lines.push('  total += retryCount;');
  }
  if (n % 11 === 0) {
    lines.push('  let fallback: any = null;                          // any（1.1 违规）');
    lines.push('  if (fallback === null) { total += 1; }');
  }
  if (n % 13 === 0) {
    lines.push('  const handler = function (v: number): number { return v * 2; };  // 函数表达式（1.1 违规）');
    lines.push('  total = handler(total);');
  }
  if (n % 4 === 0) {
    lines.push('  const plainBag: Item' + n + ' = res[0];');
    lines.push("  hilog.debug(0x00, 'BENCH', '%s', plainBag['name']);   // 非豁免索引访问（propsByIndex warning）");
  }
  if (n % 17 === 0) {
    lines.push('  try {');
    lines.push('    total = total / (res.length || 1);');
    lines.push('  } catch (err) {');
    lines.push('    hilog.error(0x00, "BENCH", "%{public}s", String(err));');
    lines.push('  }');
  }
  lines.push('  return "total:" + total;');
  lines.push('}');
  if (n % 25 === 0) {
    lines.push('');
    lines.push('@Entry');
    lines.push('@Component');
    lines.push(`struct Index${n} {`);
    lines.push('  @State message: string = "bench";');
    lines.push(`  private svc: ${pick(['Page', 'Card', 'List', 'Grid'])}Service${n} = new ${pick(['Page', 'Card', 'List', 'Grid'])}Service${n}();`);
    lines.push('');
    lines.push('  build() {');
    lines.push('    Column() {');
    lines.push('      Text(this.message).fontSize(16).onClick(() => {');
    lines.push(`        this.message = summarize${n}({ keyword: "a", page: 1, size: 10 });`);
    lines.push('      })');
    lines.push('    }.width("100%").height("100%")');
    lines.push('  }');
    lines.push('}');
  }
  lines.push('');
  return { dir, text: lines.join('\n') };
}

function generateCorpus() {
  fs.rmSync(CORPUS, { recursive: true, force: true });
  fs.mkdirSync(CORPUS, { recursive: true });
  let totalLines = 0;
  for (let i = 0; i < 500; i++) {
    const { dir, text } = genFile(i);
    const abs = path.join(CORPUS, dir);
    fs.mkdirSync(abs, { recursive: true });
    fs.writeFileSync(path.join(abs, `Bench${String(i).padStart(3, '0')}.ets`), text, 'utf8');
    totalLines += text.split('\n').length;
  }
  console.log(`[bench] 语料: 500 文件 / ${totalLines} 行 -> ${path.relative(ROOT, CORPUS)}`);
}

// ---------- 1.0 检查流复制（语法 + 语义，与 check 命令目录模式一致） ----------
function inProcessRun() {
  const arkts = require(path.join(DIST, 'src', 'lib', 'arkts-check.js'));
  const semantic = require(path.join(DIST, 'src', 'lib', 'semantic.js'));
  const rssBefore = process.memoryUsage().rss;
  const t0 = performance.now();
  const files = arkts.collectEtsFiles(CORPUS);
  let findings = [];
  for (const f of files) findings.push(...arkts.scanFile(f, 'warning'));
  const sem = semantic.analyzeSemantics(files);
  const key = (f) => f.file + ':' + f.line + ':' + f.column;
  findings = findings.filter((f) => !(
    (f.rule === 'propsByIndex' && sem.propsByIndexExempt.has(key(f))) ||
    (f.rule === 'untypedObjectLiteral' && sem.literalExempt.has(key(f))) ||
    (f.rule === 'utilityType' && sem.utilityExempt.has(key(f)))
  ));
  const upgradeKeys = new Set(sem.propsByIndexErrors.map(key));
  findings = findings.filter((f) => !(f.rule === 'propsByIndex' && upgradeKeys.has(key(f))));
  findings.push(...sem.propsByIndexErrors);
  const ms = performance.now() - t0;
  const rssDelta = process.memoryUsage().rss - rssBefore;
  return { ms, rssDelta, count: findings.length, files: files.length };
}

// ---------- CLI 跑（spawn 计时） ----------
function cliRun(extraArgs) {
  const t0 = performance.now();
  const r = spawnSync(process.execPath, [path.join(DIST, 'src', 'cli.js'), 'check', CORPUS, ...extraArgs], {
    cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024,
  });
  const ms = performance.now() - t0;
  return { ms, status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const round1 = (x) => Math.round(x * 10) / 10;

// ---------- 主流程 ----------
generateCorpus();

console.log('[bench] 进程内检查流（语法+语义）×2 ...');
const inproc = [];
for (let i = 0; i < 2; i++) {
  const r = inProcessRun();
  inproc.push(r);
  console.log(`  run${i + 1}: ${round1(r.ms)}ms  ΔRSS=${round1(r.rssDelta / 1048576)}MB  findings=${r.count}`);
}

console.log('[bench] CLI 冷跑 ×3 (--no-cache) ...');
const cold = [];
for (let i = 0; i < 3; i++) {
  const r = cliRun(['--no-cache']);
  if (r.status !== 0 && r.status !== 1) { console.error(`  run${i + 1} 异常 exit=${r.status}\n${r.stderr.slice(0, 800)}`); process.exit(2); }
  cold.push(r.ms);
  console.log(`  run${i + 1}: ${round1(r.ms)}ms (exit=${r.status})`);
}

console.log('[bench] CLI 缓存预热 + 命中 ×2 ...');
cliRun([]); // 预热：生成 .arktsup-cache.json
const warm = [];
for (let i = 0; i < 2; i++) {
  const r = cliRun([]);
  if (!r.stderr.includes('命中')) { console.error(`  run${i + 1} 缓存未命中: ${r.stderr.slice(0, 300)}`); process.exit(2); }
  warm.push(r.ms);
  console.log(`  run${i + 1}: ${round1(r.ms)}ms (cache hit)`);
}

console.log('[bench] findings 快照与哈希 (--format json) ...');
const jr = cliRun(['--format', 'json', '--no-cache']);
const report = JSON.parse(jr.stdout);
const prefix = CORPUS + path.sep;
const norm = report.findings
  .map((f) => ({ file: f.file.startsWith(prefix) ? f.file.slice(prefix.length) : f.file, line: f.line, column: f.column, severity: f.severity, rule: f.rule }))
  .sort((a, b) => (a.file + ':' + a.line + ':' + a.column + a.rule).localeCompare(b.file + ':' + b.line + ':' + b.column + b.rule));
const findingsHash = crypto.createHash('sha256').update(JSON.stringify(norm)).digest('hex');

const baseline = {
  baseline: '1.0.0',
  date: '2026-12-01',
  frozen: true,
  env: {
    node: process.version,
    platform: `${os.platform()} ${os.arch()}`,
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model ?? 'unknown',
    toolVersion: require(path.join(ROOT, 'package.json')).version,
  },
  corpus: { files: 500, dirs: DIRS.length, note: 'scripts/bench.mjs 确定性生成（seed=42），.review-tmp/bench-corpus-500（gitignored）' },
  method: {
    cliCold: 'spawn node dist/src/cli.js check <corpus> --no-cache ×3，中位数（含 node 启动开销）',
    cliWarm: '缓存预热后 ×2，中位数（全量指纹命中，秒出路径）',
    inProcess: '1.0 目录检查流复制（scanFile 全量 + analyzeSemantics 豁免/升级）×2，取中位数；ΔRSS 为进程内存增量',
  },
  results: {
    cliColdMs: { runs: cold.map(round1), median: round1(median(cold)) },
    cliWarmMs: { runs: warm.map(round1), median: round1(median(warm)) },
    inProcessScanMs: { runs: inproc.map((r) => round1(r.ms)), median: round1(median(inproc.map((r) => r.ms))) },
    inProcessRssDeltaMB: round1(median(inproc.map((r) => r.rssDelta)) / 1048576),
  },
  findings: {
    total: norm.length,
    errors: report.errors,
    warnings: report.warnings,
    infos: report.infos,
    filesScanned: report.filesScanned,
    sha256: findingsHash,
    note: '稳定哈希：路径归一化（去语料前缀）+ 排序后序列化；2.0 各阶段必须复现此哈希（1.1 模式）',
  },
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(baseline, null, 2) + '\n', 'utf8');
console.log(`\n[bench] 基线已固化: ${path.relative(ROOT, OUT)}`);
console.log(`[bench] CLI 冷跑中位 ${round1(median(cold))}ms | 缓存命中 ${round1(median(warm))}ms | 进程内扫描 ${round1(median(inproc.map((r) => r.ms)))}ms | findings=${norm.length} (E=${report.errors}/W=${report.warnings}) | sha256=${findingsHash.slice(0, 16)}...`);
