// Checks the simulator's model against the Python reference.
// Run from anywhere:  node web/test/compare.mjs
// Loads the block between "// MODEL START" and "// MODEL END" of index.html in a node vm,
// runs the same cases as reference.py, and fails if |JS - Python| / max(1, |Python|) >= 1e-6 for any stock.
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, '..', 'index.html'), 'utf8');
const code = html.slice(html.indexOf('// MODEL START'), html.indexOf('// MODEL END'));
const ctx = {};
vm.createContext(ctx);
vm.runInContext(code, ctx);
const M = ctx.NPZD;

const cases = [
  { name: 'course NPZD', p: {} },
  { name: 'NPZ', p: { npzd: false } },
  { name: 'linear m=0.33', p: { quad: false } },
  { name: 'Liebig min', p: { law: 'min' } },
  { name: 'r=0.05', p: { r: 0.05 } },
  { name: 'r=0.3', p: { r: 0.3 } },
  { name: 'r=1', p: { r: 1 } },
  { name: 'total N 30', p: { totN: 30 } },
  { name: 'constant light', p: { light: 'const' } },
  { name: 'NPZ constant light', p: { light: 'const', npzd: false } },
  { name: 'Euler dt=1', p: { method: 'euler', dt: 1 } },
  { name: 'linear dt=0.01', p: { quad: false, dt: 0.01 } },
  { name: 'odd params', p: { mu: 1.7, kN: 0.2, g: 2.5, kP: 0.4, pf: 0.5, ex: 0.2, mq: 1.1, r: 2, kI: 60, dt: 0.01 } },
  // Uptake rate on N near zero reaches ~40 d-1, so rate*dt ~ 2 > 1: N oscillates from about day 20,
  // P goes negative on day 37 and both codes blow up. Values are compared for the first 15 days only.
  { name: 'blow-up dt=0.05', p: { mu: 1.7, kN: 0.2, g: 2.5, kP: 0.4, pf: 0.5, ex: 0.2, mq: 1.1, r: 2, kI: 60 }, blowup: true },
];

const ref = JSON.parse(execFileSync('python3', [join(here, 'reference.py')],
  { input: JSON.stringify(cases), maxBuffer: 1 << 28 }).toString());

let fail = false;
for (const c of cases) {
  const R = M.simulate(Object.assign({}, M.DEFAULTS, c.p));
  let worst = 0, nEdge = 0;
  for (const k of ['N', 'P', 'Z', 'D']) {
    let end = R[k].length;
    if (c.blowup) end = 15; // numerically unstable from about day 20: round-off then grows without bound
    for (let i = 0; i < end; i++) {
      const a = R[k][i], b = ref[c.name][k][i];
      // after a blow-up both sides stop (JS at the step, Python at the day): skip the day where they differ
      if (!Number.isFinite(a) || b === null) { if (Number.isFinite(a) !== (b !== null)) nEdge++; continue; }
      worst = Math.max(worst, Math.abs(a - b) / Math.max(1, Math.abs(b)));
    }
  }
  const s = M.summary(R);
  const ok = worst < 1e-6 && nEdge <= 4 && (!c.blowup || (s.blowup && s.cfl.day >= 0)) && (c.blowup || s.cfl.day < 0);
  if (!ok) fail = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name.padEnd(20)} max|JS-Py| ${worst.toExponential(1)}${s.blowup ? ' (blew up in both)' : ''}  ` +
    `year 2: P ${s.pmin.toFixed(2)}-${s.pmax.toFixed(2)}, peak day ${s.peak}, ` +
    `drift ${s.drift.toExponential(0)}, min stock ${s.minV.toFixed(3)}, rate*dt ${s.cfl.v.toFixed(2)}` +
    (s.cfl.day >= 0 ? ` (over ${s.cfl.lim} from day ${s.cfl.day})` : ''));
}

// The flows used for the diagram and formulas must add up to the derivatives the solver uses.
let worstF = 0;
for (let i = 0; i < 2000; i++) {
  const p = Object.assign({}, M.DEFAULTS, { npzd: i % 2 === 0, quad: i % 3 > 0, law: i % 5 ? 'prod' : 'min' });
  const y = [Math.random() * 15, Math.random() * 8, Math.random() * 3, Math.random() * 6];
  const t = Math.random() * 730;
  const f = M.flows(y[0], y[1], y[2], y[3], t, p);
  const k = [0, 0, 0, 0];
  M.deriv(y, t, p, k);
  const b = M.balances(f, p);
  for (let j = 0; j < 4; j++) worstF = Math.max(worstF, Math.abs(b[j] - k[j]));
}
console.log(`${worstF < 1e-12 ? 'ok  ' : 'FAIL'} flows vs derivatives: max difference ${worstF.toExponential(1)}`);
if (worstF >= 1e-12) fail = true;

process.exit(fail ? 1 : 0);
