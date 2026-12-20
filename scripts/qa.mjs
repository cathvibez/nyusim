import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { run } from 'node:test';
import { inspect, stripVTControlCharacters } from 'node:util';
import { screenshotName } from './qa-image.mjs';

const visualOnly = process.argv.includes('--visual');
const perfOnly = process.argv.includes('--perf');
const pattern = perfOnly ? /^Performance / : visualOnly ? /^Visual / : undefined;
if (process.argv.includes('--strict')) process.env.QA_STRICT_PERFORMANCE = '1';
const started = new Date();
const dir = join('qa-results', started.toISOString().replaceAll(':', '-'));
mkdirSync(dir, { recursive: true });
process.env.QA_SCREENSHOTS = dir;
const checks = [];

function report() {
  const performance = [];
  if (!visualOnly && build.status === 0) {
    for (const profile of ['desktop', 'touch']) {
      const file = `performance-${profile}.json`;
      if (!existsSync(join(dir, file))) {
        if (!checks.some(c => c.name === 'Performance park ' + profile && c.status === 'fail')) {
          checks.push({ name: 'Missing performance data ' + profile, status: 'fail', ms: 0,
            source: 'scripts/views.test.mjs', error: 'No performance measurements recorded' });
        }
        continue;
      }
      performance.push(JSON.parse(readFileSync(join(dir, file), 'utf8')));
    }
  }
  const warnings = performance.flatMap(p => p.warnings).length;
  const failures = checks.filter(c => c.status === 'fail');
  const passed = checks.filter(c => c.status === 'pass').length;
  const lines = [
    '# NYU Sim QA', '', started.toISOString(), '',
    `**${passed} passed · ${failures.length} failed · ${checks.length - passed - failures.length} skipped · ${warnings} performance warnings**`, '',
  ];
  for (const check of failures) {
    lines.push('## ' + check.name, '', check.source, '');
    if (check.image) lines.push(`[Actual](${check.image})`, '');
    if (check.expected) lines.push(`[Expected](${check.expected})`, '');
    if (check.diff) lines.push(`[Highlighted differences](${check.diff})`, '');
    lines.push('~~~text', check.error, '~~~', '');
  }
  for (const p of performance) {
    const warm = Math.max(...p.switches.slice(1).map(s => s.ms));
    const gap = Math.max(...[...p.switches, ...p.scenes].map(s => s.gapMs));
    lines.push(`## Performance · ${p.profile} (${p.viewport.width} × ${p.viewport.height})`, '',
      `[Raw samples and limits](performance-${p.profile}.json) · Chrome ${p.browser}`, '',
      '| View | FPS | p95 frame | Worst frame | Frames > 50 ms |',
      '| --- | ---: | ---: | ---: | ---: |');
    for (const [name, f] of Object.entries(p.frames)) {
      lines.push(`| ${name} | ${f.fps.toFixed(1)} | ${f.p95Ms.toFixed(1)} ms | ${f.maxMs.toFixed(1)} ms | ${f.over50}/${f.gaps.length} |`);
    }
    lines.push('', `Classic ready in ${p.loadMs.toFixed(0)} ms. First switch to 2.5D took ${p.switches[0].ms.toFixed(0)} ms with a maximum frame gap of ${p.switches[0].gapMs.toFixed(0)} ms. Slowest warm switch took ${warm.toFixed(0)} ms. W 4 St entry took ${p.scenes[0].ms.toFixed(0)} ms and return took ${p.scenes[1].ms.toFixed(0)} ms. Largest transition frame gap was ${gap.toFixed(0)} ms.`, '',
      `After four round trips, JS heap changed by ${p.growthMiB.toFixed(2)} MiB. Samples in MiB were ${p.heapMiB.map(v => v.toFixed(2)).join(' → ')}.`, '');
    for (const warning of p.warnings) lines.push('- **Warning** ' + warning);
    lines.push('');
  }
  lines.push('## Checks', '');
  for (const c of checks) {
    const label = c.image ? `[${c.name}](${c.image})` : c.name;
    lines.push(`- ${c.status.toUpperCase()} — ${label} (${Math.round(c.ms)} ms)`);
  }
  writeFileSync(join(dir, 'report.md'), lines.join('\n') + '\n');
  writeFileSync(join(dir, 'results.json'), JSON.stringify({ started, checks, performance }, null, 2));
  console.log(lines[4], '·', join(dir, 'report.md'));
  if (failures.length) process.exitCode = 1;
}

// A concurrent build must not change lazy-loaded assets halfway through a run.
const output = mkdtempSync(join(tmpdir(), 'nyusim-qa-'));
process.env.QA_BUILD_DIR = output;
process.on('exit', () => rmSync(output, { recursive: true, force: true }));
const build = spawnSync(process.execPath, [process.env.npm_execpath, 'run', 'build', '--', '--outDir', output], { encoding: 'utf8' });
const log = stripVTControlCharacters(build.stdout + build.stderr + (build.error ?? ''));
console.log(log);
writeFileSync(join(dir, 'build.log'), log);
checks.push({
  name: 'TypeScript and production build', source: 'npm run build', ms: Date.now() - started.getTime(),
  status: build.status === 0 ? 'pass' : 'fail', error: build.status === 0 ? undefined : log,
});

const files = pattern ? [] : ['scripts/economy.test.mjs'];
if (build.status === 0) files.push('scripts/views.test.mjs');
else checks.push({ name: 'Browser suite (build failed)', status: 'skip', ms: 0 });

const tests = files.length ? run({ files, concurrency: 1, testNamePatterns: pattern }) : [];
for await (const { type, data } of tests) {
  if (type === 'test:stderr' || type === 'test:stdout') process.stdout.write(data.message);
  if (type !== 'test:pass' && type !== 'test:fail') continue;
  const { name, details, file, line } = data;
  const status = type === 'test:fail' ? 'fail' : data.skip || data.todo ? 'skip' : 'pass';
  const source = `${file}:${line ?? 1}`;
  const error = details.error && inspect(details.error.cause ?? details.error, { depth: 5 });
  const image = screenshotName(name);
  checks.push({ name, source, status, ms: details.duration_ms, error,
    expected: existsSync(join(dir, 'expected-' + image)) ? 'expected-' + image : undefined,
    diff: existsSync(join(dir, 'diff-' + image)) ? 'diff-' + image : undefined,
    image: existsSync(join(dir, image)) ? image : undefined });
  console.log(status.toUpperCase(), name);
  if (error) console.error(source, error);
}
if (!perfOnly && build.status === 0 && !checks.some(c => c.name.startsWith('Visual ') && c.status !== 'skip')) {
  checks.push({ name: 'Visual test discovery', source: 'scripts/views.test.mjs', ms: 0,
    status: 'fail', error: 'No visual checks ran.' });
}
report();
