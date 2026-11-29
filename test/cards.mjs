// Prints the numbers the question cards quote, so their texts can be checked against the model.
// Run from anywhere:  node web/test/cards.mjs [path/to/index.html]
// Reads every run button of every card (data-set, data-ghost) from index.html, runs it with the page's
// own model block, and prints for year 2 (days 365-730): the range and peak dates of P, the ranges of
// DIN, Z and D, the mean share of total N in each box, the boom-and-bust period, and the time-step
// warning. Then the sensitivity table of the card "Which rate moves the bloom most?".
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const file = process.argv[2] || join(here, '..', 'index.html');
const html = readFileSync(file, 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(html.slice(html.indexOf('// MODEL START'), html.indexOf('// MODEL END')), ctx);
// The page's bloom criterion (bloomOf), so that "bloom peak", "no clear peak" and "no bloom" match the page.
vm.runInContext(html.slice(html.indexOf('// BLOOM START'), html.indexOf('// BLOOM END')), ctx);
const M = ctx.NPZD, DEF = M.DEFAULTS, DAYS = M.DAYS, bloomOf = ctx.bloomOf;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MLEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function dateOf(doy) { doy = Math.min(364, Math.max(0, doy)); let m = 0; while (doy >= MLEN[m]) { doy -= MLEN[m]; m++; } return (doy + 1) + ' ' + MONTHS[m]; }
const f2 = x => (Math.abs(x) < 0.01 && x !== 0 ? x.toExponential(1) : x.toFixed(2));

// Peaks of a series between days a and b whose prominence exceeds frac of the range (as pdesc() on the page).
function peaks(a, from, to, frac) {
  let lo = Infinity, hi = -Infinity;
  for (let d = from; d <= to; d++) { lo = Math.min(lo, a[d]); hi = Math.max(hi, a[d]); }
  const out = [];
  for (let d = from + 1; d < to; d++) {
    if (!(a[d] > a[d - 1] && a[d] >= a[d + 1])) continue;
    let l = a[d], r = a[d];
    for (let e = d - 1; e >= from && a[e] <= a[d]; e--) l = Math.min(l, a[e]);
    for (let e = d + 1; e <= to && a[e] <= a[d]; e++) r = Math.min(r, a[e]);
    if (a[d] - Math.max(l, r) > frac * (hi - lo)) out.push(d);
  }
  return out;
}
function bloomText(b) {
  return b.kind === 'peak' ? `bloom peak ${dateOf(b.day)}` : b.kind === 'flat'
    ? 'no clear peak' + (b.from >= 0 ? ` (above half max ${dateOf(b.from)}-${dateOf(b.to)})` : '') : 'no bloom';
}
function rng(a) { let lo = Infinity, hi = -Infinity, s = 0; for (let d = 365; d <= DAYS; d++) { lo = Math.min(lo, a[d]); hi = Math.max(hi, a[d]); s += a[d]; } return [lo, hi, s / (DAYS - 364)]; }
function report(label, p) {
  const R = M.simulate(p), s = M.summary(R);
  if (s.blowup) { console.log(`  ${label}: BLEW UP`); return; }
  const P = rng(R.P), N = rng(R.N), Z = rng(R.Z), D = rng(R.D), T = p.totN;
  const pk = peaks(R.P, 365, DAYS, 0.3).map(d => dateOf(d - 365));
  const all = peaks(R.P, 365, DAYS, 0.3), gaps = all.slice(1).map((d, i) => d - all[i]);
  console.log(`  ${label}`);
  console.log(`    P ${f2(P[0])}-${f2(P[1])}, highest ${dateOf(s.peak)} (day ${s.peak}); peaks yr2: ${pk.join(', ') || 'none'}; ${bloomText(bloomOf(R.P, s))}`);
  console.log(`    DIN ${f2(N[0])}-${f2(N[1])}, Z ${f2(Z[0])}-${f2(Z[1])}, D ${f2(D[0])}-${f2(D[1])}; ` +
    `mean share of total N: DIN ${(N[2] / T * 100).toFixed(0)} %, P ${(P[2] / T * 100).toFixed(0)} %, Z ${(Z[2] / T * 100).toFixed(0)} %, D ${(D[2] / T * 100).toFixed(0)} %`);
  if (gaps.length > 1) console.log(`    days between P peaks (year 2): ${Math.min(...gaps)}-${Math.max(...gaps)}`);
  console.log(`    total N drift ${s.drift.toExponential(0)}; time-step warning: ${s.cfl.day >= 0 ? 'from day ' + s.cfl.day + ' (' + (s.cfl.day < 365 ? 'yr1 ' : 'yr2 ') + dateOf(s.cfl.day % 365) + ')' : 'none'}`);
}

const cards = html.split('<article class="card"').slice(1).map(c => c.slice(0, c.indexOf('</article>')));
for (const c of cards) {
  const title = (c.match(/<h3[^>]*>(.*?)<\/h3>/s) || [, '?'])[1].replace(/<[^>]+>/g, '').trim();
  console.log(`\n== ${title}`);
  for (const m of c.matchAll(/<button[^>]*data-set='([^']*)'[^>]*>/g)) {
    const set = JSON.parse(m[1]), g = (m[0].match(/data-ghost='([^']*)'/) || [])[1];
    report('run ' + m[1], Object.assign({}, DEF, set));
    if (g && g !== 'prev') report('faint ' + g, Object.assign({}, DEF, JSON.parse(g)));
  }
}
report('reference run', Object.assign({}, DEF));
// "The switch is sharp: with 24 mmol N m-3 there is still a bloom, with 26 there is none" (double-N card)
report('total N 24', Object.assign({}, DEF, { totN: 24 }));
report('total N 26', Object.assign({}, DEF, { totN: 26 }));

// Sensitivity: each parameter of the reference run 10 % lower and higher.
console.log('\n== sensitivity: each parameter -10 % and +10 % (year 2)');
const refR = M.simulate(Object.assign({}, DEF)), ref = M.summary(refR), refB = bloomOf(refR.P, ref);
console.log(`  reference: P peak ${f2(ref.pmax)} on ${dateOf(ref.peak)}, P min ${f2(ref.pmin)}; ${bloomText(refB)}`);
const rows = [];
for (const k of ['mu', 'kN', 'kI', 'g', 'kP', 'pf', 'ex', 'mq', 'r', 'totN']) {
  const r = { k };
  for (const f of [0.9, 1.1]) {
    const p = Object.assign({}, DEF, { [k]: +(DEF[k] * f).toPrecision(6) });
    const R = M.simulate(p), s = M.summary(R), b = bloomOf(R.P, s);
    r[f] = { v: p[k], b, pmax: s.pmax, pmin: s.pmin, warn: s.cfl.day >= 0 || s.blowup,
      shift: b.kind === 'peak' && refB.kind === 'peak' ? b.day - refB.day : NaN };
  }
  r.big = Math.max(Math.abs(r[0.9].shift) || 0, Math.abs(r[1.1].shift) || 0);
  rows.push(r);
}
rows.sort((a, b) => b.big - a.big);
for (const r of rows) {
  const c = f => `${String(r[f].v).padEnd(6)} ${(r[f].b.kind === 'peak' ? `peak ${dateOf(r[f].b.day).padEnd(6)} (${(r[f].shift >= 0 ? '+' : '') + r[f].shift} d)` : bloomText(r[f].b)).padEnd(21)} P ${f2(r[f].pmin)}-${f2(r[f].pmax)}${r[f].warn ? ' WARN' : ''}`;
  console.log(`  ${r.k.padEnd(5)} -10 %: ${c(0.9).padEnd(46)} +10 %: ${c(1.1)}`);
}
const nb = rows.flatMap(r => [0.9, 1.1].filter(f => r[f].b.kind !== 'peak').map(f => `${r.k} ${f < 1 ? '-' : '+'}10 % (P max ${f2(r[f].pmax)})`));
console.log(`  runs without a bloom peak: ${nb.length} of 20: ${nb.join(', ')}`);
console.log(`  parameters moving a bloom peak by more than 30 days: ${rows.filter(r => r.big > 30).map(r => r.k).join(', ')}`);
