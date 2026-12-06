/* Prep Generator, Y8B (CE Core) question generators.
   Uses the shared helpers from gen.js (PrepGen.H).
   Each generator takes a seeded random source r and options, and returns a CE-style question:
   { topic, stem, calc, cols, dia?, parts:[{ p, m, work }], check:[...] }
   p = part prompt (HTML), m = marks, work = model-answer working (HTML).
   check = data for the Node checker: [{ kind, ... , ans }]. */
(function (root) {
'use strict';
const PG = (typeof module !== 'undefined' && module.exports) ? require('./gen.js') : root.PrepGen;
const { M, gcd, lcm, range, assert, fmtDec, tidy, negTxt, Fr, F, Ff, MX, show, tidySteps, proper, L, ANS, W, TAGS, colSub, busStop, negItem, svgText, lShapeSvg, rectSvg, triSvg, cuboidSvg, raysSvg, triangleAnglesSvg, arcLabel, withDia } = PG.H;

const C = h => `<span class="calc">${h}</span>`;
/* square root: an SVG tick that stretches to the height of the number, joined to a bar along the top of the number */
const SQRT = x => `<span class="sqrt"><svg class="rt" viewBox="0 0 10 24" preserveAspectRatio="none"><path d="M0.5 14 L3 12.5 L6 23 L9.6 0.6 L10 0.6" fill="none" stroke="currentColor" stroke-width="1.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><span class="rad">${x}</span></span>`;
const Q = (topic, stem, parts, extra = {}) => ({ topic, stem, calc: false, cols: parts.length > 1 ? Math.min(parts.length, 2) : 1, parts, check: [], ...extra });
const P = (p, m, work) => ({ p, m, work });
const noTrail0 = x => x % 10 !== 0;

/* ================================================================ A1 Decimals
   variants: mul (short or long multiplication, one or both numbers decimal),
             sub (second number has more decimal places), div (decimal ÷ whole number) */

/* column multiplication of whole numbers a × b, with carries written small, partial products and their sum */
function colMul(a, b) {
  const bd = String(b).split('').reverse().map(Number);
  const partials = [];
  bd.forEach((d, k) => {
    if (!d) return;
    const ad = String(a).split('').reverse().map(Number), digs = [], car = [];
    let c = 0;
    for (let i = 0; i < ad.length; i++) { car.push(c); const v = ad[i] * d + c; digs.push(v % 10); c = Math.floor(v / 10); }
    if (c) { digs.push(c); car.push(0); }
    partials.push({ val: a * d * 10 ** k, digs: Array(k).fill(0).concat(digs), car: Array(k).fill(0).concat(car) });
  });
  const total = a * b, w = String(total).length + 1;
  assert(partials.reduce((x, p) => x + p.val, 0) === total);
  const cells = (str, cls = '') => { const t = String(str).padStart(w, ' '); return [...t].map(ch => `<td${cls}>${ch.trim()}</td>`).join(''); };
  const prow = (p, cls) => {
    const out = [];
    for (let j = w - 1; j >= 0; j--) {                    // j = place value from the right
      if (j >= p.digs.length) { out.push('<td></td>'); continue; }
      const cr = p.car[j] ? `<span class="one">${p.car[j]}</span>` : '';
      out.push(`<td>${cr}${p.digs[j]}</td>`);
    }
    return `<tr${cls}>${out.join('')}</tr>`;
  };
  const opRow = (() => { const t = String(b).padStart(w - 1, ' '); return `<tr class="bot"><td class="op">×</td>${[...t].map(ch => `<td>${ch.trim()}</td>`).join('')}</tr>`; })();
  let rows = `<tr>${cells(a)}</tr>${opRow}`;
  if (partials.length === 1) rows += prow(partials[0], ' class="res"');
  else { partials.forEach((p, i) => { rows += prow(p, i === partials.length - 1 ? ' class="bot"' : ''); }); rows += `<tr class="res">${cells(total)}</tr>`; }
  return `<table class="colsum lm">${rows}</table>`;
}
const dpLine = dp => L(`${dp} decimal place${dp > 1 ? 's' : ''}`);
function decMulShort(r) {                     // 4.37 × 6
  const dp = r.choice([1, 2, 2]), a = r.choice(range(dp === 1 ? 105 : 1005, dp === 1 ? 999 : 9999).filter(noTrail0)), n = r.randint(3, 9);
  const prod = a * n, padded = fmtDec(prod, dp), fin = tidy(prod, dp);
  return { q: `${tidy(a, dp)} × ${n}`, m: 2, ans: [prod, dp],
    work: W(colMul(a, n), TAGS('M1'), dpLine(dp), ANS(padded === fin ? fin : `${padded} = ${fin}`, 'A1')) };
}
function decMulLong(r) {                      // 23.6 × 14  or  3.4 × 2.6
  let a, b, da, db;
  if (r.random() < 0.5) { da = 1; db = 0; a = r.choice(range(105, 999).filter(noTrail0)); b = r.randint(12, 49); if (b % 10 === 0) b++; }
  else { da = 1; db = 1; a = r.choice(range(12, 99).filter(noTrail0)); b = r.choice(range(12, 99).filter(noTrail0)); }
  const prod = a * b, dp = da + db, padded = fmtDec(prod, dp), fin = tidy(prod, dp);
  return { q: `${tidy(a, da)} × ${tidy(b, db)}`, m: 3, ans: [prod, dp],
    work: W(colMul(a, b), TAGS('M1 M1'), dpLine(dp), ANS(padded === fin ? fin : `${padded} = ${fin}`, 'A1')) };
}
function decSubQ(r, hard) {                   // 5.7 − 3.88 / 12 − 4.36 / 8.4 − 2.375
  let a, b, dpA, dp;
  const style = hard ? r.choice(['whole', '1-3', '2-3']) : r.choice(['1-2', '1-2', 'whole']);
  for (;;) {
    if (style === '1-2') { dp = 2; dpA = 1; a = r.choice(range(31, 99).filter(noTrail0)) * 10; b = r.choice(range(105, a - 50).filter(noTrail0)); }
    else if (style === 'whole') { dp = 2; dpA = 0; a = r.randint(5, 30) * 100; b = r.choice(range(105, Math.min(a - 50, 2999)).filter(noTrail0)); }
    else if (style === '1-3') { dp = 3; dpA = 1; a = r.choice(range(31, 99).filter(noTrail0)) * 100; b = r.choice(range(1005, a - 500).filter(noTrail0)); }
    else { dp = 3; dpA = 2; a = r.choice(range(305, 999).filter(noTrail0)) * 10; b = r.choice(range(1005, a - 200).filter(noTrail0)); }
    if (a > b && (b % 10)) break;
  }
  return { q: `${tidy(a, dp)} ${M} ${tidy(b, dp)}`, m: 2, ans: [a - b, dp], qa: [a, b, dp],
    work: W(colSub(fmtDec(a, dp), fmtDec(b, dp), dp), TAGS('M1 A1')) };
}
function decDivQ(r, hard) {                   // 25.68 ÷ 4  (hard: answer needs an extra 0, e.g. 9.3 ÷ 6)
  let n, q, shown, written;
  for (;;) {
    n = r.randint(3, 9);
    if (!hard) { q = r.randint(105, 999); if (q % 10 === 0) continue; shown = fmtDec(q * n, 2); written = shown; }
    else { q = r.choice(range(105, 995).filter(x => x % 5 === 0 && x % 10)); if ((q * n) % 10 !== 0) continue; shown = tidy(q * n, 2); written = fmtDec(q * n, 2); }
    if (shown.indexOf('.') > 0 && +shown >= 2) break;
  }
  return { q: `${shown} ÷ ${n}`, m: 2, ans: [q, 2], qa: [q * n, n],
    work: W(busStop(written, n), TAGS('M1 A1')) };
}
function decimals(r, opts = {}) {
  const variant = opts.variant || r.choice(['mul', 'sub', 'div']), hard = +(opts.level || 1) === 2;
  let it;
  if (variant === 'fixed') {
    const a = hard ? decMulLong(r) : (r.random() < 0.5 ? decMulShort(r) : decMulLong(r)), b = decDivQ(r, hard);
    const q = Q('decimals', 'Work out', [P(C(a.q), a.m, a.work), P(C(b.q), b.m, b.work)]);
    q.check.push({ kind: 'dec', q: a.q, ans: tidy(a.ans[0], a.ans[1]) }, { kind: 'dec', q: b.q, ans: tidy(b.ans[0], b.ans[1]) });
    return q;
  }
  if (variant === 'mul') it = hard ? decMulLong(r) : (r.random() < 0.5 ? decMulShort(r) : decMulLong(r));
  else if (variant === 'sub') it = decSubQ(r, hard);
  else it = decDivQ(r, hard);
  const q = Q('decimals', 'Work out', [P(C(it.q), it.m, it.work)]);
  q.check.push({ kind: 'dec', q: it.q, ans: tidy(it.ans[0], it.ans[1]) });
  return q;
}

/* ================================================================ A2 Fractions
   variants: addsub (a add, b subtract), muldiv (a ×, b ÷), mixed (mixed number − fraction) */

function fracPairY8(r, kind) {
  let d1, d2;
  if (kind === 'coprime') { for (;;) { [d1, d2] = r.sample(range(2, 11), 2); if (gcd(d1, d2) === 1 && d1 * d2 <= 60) break; } }
  else if (kind === 'multiple') { for (;;) { d1 = r.randint(2, 6); d2 = d1 * r.randint(2, 4); if (d2 <= 24) break; } if (r.random() < 0.5) [d1, d2] = [d2, d1]; }
  else { for (;;) { [d1, d2] = r.sample([4, 6, 8, 9, 10, 12, 15], 2); if (gcd(d1, d2) > 1 && d1 % d2 && d2 % d1 && lcm(d1, d2) <= 40) break; } }
  return [new Fr(proper(r, d1), d1), new Fr(proper(r, d2), d2)];
}
function simplest(n, d) {                     // working tail for n/d → simplest form / mixed number
  const { steps } = tidySteps(n, d);
  return steps.length ? `${F(n, d)} = ${steps.join(' = ')}` : F(n, d);
}
function fracAddSubPart(r, op, hard) {
  let f1, f2;
  for (;;) {
    [f1, f2] = fracPairY8(r, hard ? r.choice(['coprime', 'common']) : r.choice(['coprime', 'multiple']));
    if (op === '-' && f1.cmp(f2) < 0) [f1, f2] = [f2, f1];
    if (f1.eq(f2)) continue;
    break;
  }
  const D = lcm(f1.d, f2.d), n1 = f1.n * D / f1.d, n2 = f2.n * D / f2.d, n = op === '+' ? n1 + n2 : n1 - n2, sym = op === '+' ? '+' : M;
  const res = op === '+' ? f1.add(f2) : f1.sub(f2);
  assert(new Fr(n, D).eq(res));
  return { p: C(`${Ff(f1)} ${sym} ${Ff(f2)}`), m: 2, res,
    work: W(L(`= ${F(n1, D)} ${sym} ${F(n2, D)}`, 'M1'), ANS(`= ${simplest(n, D)}`, 'A1')) };
}
function fracMulPart(r) {
  let f1, f2;
  for (;;) { const d = r.randint(2, 10), e = r.randint(2, 10); f1 = new Fr(proper(r, d), d); f2 = new Fr(proper(r, e), e); if (!f1.eq(f2) && gcd(f1.n * f2.n, f1.d * f2.d) > 1) break; }
  const n = f1.n * f2.n, d = f1.d * f2.d;
  return { p: C(`${Ff(f1)} × ${Ff(f2)}`), m: 2, res: f1.mul(f2),
    work: W(L(`= ${F(n, d)}`, 'M1'), ANS(`= ${show(new Fr(n, d))}`, 'A1')) };
}
function fracDivPart(r) {
  let f1, f2;
  for (;;) { const d = r.randint(2, 10), e = r.randint(2, 10); f1 = new Fr(proper(r, d), d); f2 = new Fr(proper(r, e), e); if (!f1.eq(f2) && f1.div(f2).d !== 1) break; }
  const n = f1.n * f2.d, d = f1.d * f2.n;
  return { p: C(`${Ff(f1)} ÷ ${Ff(f2)}`), m: 2, res: f1.div(f2),
    work: W(L(`= ${Ff(f1)} × ${F(f2.d, f2.n)}`, 'M1'), ANS(`= ${simplest(n, d)}`, 'A1')) };
}
function mixedMinusFrac(r) {                  // 3 1/4 − 2/3 (needs exchanging)
  let w, f1, f2;
  for (;;) { [f1, f2] = fracPairY8(r, r.choice(['coprime', 'multiple'])); if (f1.cmp(f2) < 0) { w = r.randint(2, 6); break; } }
  const imp = new Fr(w * f1.d + f1.n, f1.d), D = lcm(f1.d, f2.d), a = imp.n * D / imp.d, b = f2.n * D / f2.d, res = imp.sub(f2);
  assert(new Fr(a - b, D).eq(res));
  return { p: C(`${MX(w, f1.n, f1.d)} ${M} ${Ff(f2)}`), m: 3, res,
    work: W(L(`= ${F(imp.n, imp.d)} ${M} ${Ff(f2)}`, 'M1'), L(`= ${F(a, D)} ${M} ${F(b, D)}`, 'M1'), ANS(`= ${simplest(a - b, D)}`, 'A1')) };
}
function fractions(r, opts = {}) {
  const variant = opts.variant || r.choice(['addsub', 'muldiv']), hard = +(opts.level || 1) === 2;
  let parts;
  if (variant === 'fixed') parts = [fracAddSubPart(r, r.random() < 0.5 ? '+' : '-', hard), r.random() < 0.5 ? fracMulPart(r) : fracDivPart(r)];
  else if (variant === 'addsub') parts = [fracAddSubPart(r, '+', hard), fracAddSubPart(r, '-', hard)];
  else if (variant === 'muldiv') parts = [fracMulPart(r), fracDivPart(r)];
  else parts = [mixedMinusFrac(r)];
  const q = Q('fractions', parts.length > 1 ? 'Work out, giving each answer as a fraction in its simplest form.' : 'Work out, giving your answer in its simplest form.', parts.map(x => P(x.p, x.m, x.work)));
  q.check = parts.map(x => ({ kind: 'frac', p: x.p, ans: [x.res.n, x.res.d], work: x.work }));
  return q;
}

/* ================================================================ A3 Order of operations
   level 1: × or ÷ then + and − of equal priority (left to right)
   level 2: one set of brackets
   level 3: a square or cube
   Negatives can appear (a negative start or result) but never two signs side by side.
   Working is a chain: each line equals the one before with one thing worked out. */

const R = (r, a, b) => r.randint(a, b);
/* each item: [question text, chain lines (after the question), answer] — built with real numbers then checked */
function opsItem(r, level) {
  for (let tries = 0; tries < 200; tries++) {
    const it = opsTry(r, level);
    if (it && [it.q, ...it.lines].every(s => !/[+×÷−] −/.test(s.replace(/&minus;/g, '−')))) return it;
  }
  throw new Error('opsItem');
}
const S = s => s.replace(/-/g, M);         // write a minus sign
function opsTry(r, level) {
  const k = r.choice(level === 1 ? ['a-bxc+d', 'a+b/c-d', 'axb-c+d', 'a-b+cxd', 'neg+bxc']
    : level === 2 ? ['ax(b-c)+d', '(a+b)/c-d', 'a-bx(c+d)', 'a+(b-c)xd', '(a-b)xc-d']
    : ['a+bxc2', '(a-b)2/c', 'a-b3+c', 'ax b2-c', 'a2-bxc']);
  let a, b, c, d, q, lines, ans;
  switch (k) {
    case 'a-bxc+d': a = R(r, 2, 20); b = R(r, 2, 9); c = R(r, 2, 9); d = R(r, 2, 15); if (b * c <= a) return null;
      q = `${a} - ${b} × ${c} + ${d}`; lines = [`${a} - ${b * c} + ${d}`, `${a - b * c} + ${d}`]; ans = a - b * c + d; break;
    case 'a+b/c-d': c = R(r, 2, 9); b = c * R(r, 2, 9); a = R(r, 2, 15); d = R(r, 5, 25);
      q = `${a} + ${b} ÷ ${c} - ${d}`; lines = [`${a} + ${b / c} - ${d}`, `${a + b / c} - ${d}`]; ans = a + b / c - d; break;
    case 'axb-c+d': a = R(r, 2, 9); b = R(r, 2, 9); c = R(r, 2, 30); d = R(r, 2, 15); if (c >= a * b && r.random() < 0.5) return null;
      q = `${a} × ${b} - ${c} + ${d}`; lines = [`${a * b} - ${c} + ${d}`, `${a * b - c} + ${d}`]; ans = a * b - c + d; break;
    case 'a-b+cxd': a = R(r, 5, 20); b = R(r, 6, 25); c = R(r, 2, 9); d = R(r, 2, 9); if (b <= a) return null;
      q = `${a} - ${b} + ${c} × ${d}`; lines = [`${a} - ${b} + ${c * d}`, `${a - b} + ${c * d}`]; ans = a - b + c * d; break;
    case 'neg+bxc': a = R(r, 5, 30); b = R(r, 2, 9); c = R(r, 2, 9); d = R(r, 2, 12);
      q = `-${a} + ${b} × ${c} - ${d}`; lines = [`-${a} + ${b * c} - ${d}`, `${-a + b * c} - ${d}`]; ans = -a + b * c - d; break;
    case 'ax(b-c)+d': a = R(r, 2, 9); c = R(r, 2, 9); b = c + R(r, 2, 8); d = R(r, 2, 20);
      q = `${a} × (${b} - ${c}) + ${d}`; lines = [`${a} × ${b - c} + ${d}`, `${a * (b - c)} + ${d}`]; ans = a * (b - c) + d; break;
    case '(a+b)/c-d': c = R(r, 2, 9); { const t = c * R(r, 2, 9); a = R(r, 1, t - 1); b = t - a; } d = R(r, 2, 15);
      q = `(${a} + ${b}) ÷ ${c} - ${d}`; lines = [`${a + b} ÷ ${c} - ${d}`, `${(a + b) / c} - ${d}`]; ans = (a + b) / c - d; break;
    case 'a-bx(c+d)': a = R(r, 10, 60); b = R(r, 2, 6); c = R(r, 1, 6); d = R(r, 1, 6);
      q = `${a} - ${b} × (${c} + ${d})`; lines = [`${a} - ${b} × ${c + d}`, `${a} - ${b * (c + d)}`]; ans = a - b * (c + d); break;
    case 'a+(b-c)xd': a = R(r, 2, 20); c = R(r, 2, 9); b = c + R(r, 2, 7); d = R(r, 2, 9);
      q = `${a} + (${b} - ${c}) × ${d}`; lines = [`${a} + ${b - c} × ${d}`, `${a} + ${(b - c) * d}`]; ans = a + (b - c) * d; break;
    case '(a-b)xc-d': b = R(r, 2, 12); a = b + R(r, 2, 8); c = R(r, 2, 9); d = R(r, 5, 40);
      q = `(${a} - ${b}) × ${c} - ${d}`; lines = [`${a - b} × ${c} - ${d}`, `${(a - b) * c} - ${d}`]; ans = (a - b) * c - d; break;
    case 'a+bxc2': a = R(r, 2, 20); b = R(r, 2, 5); c = R(r, 2, 6);
      q = `${a} + ${b} × ${c}²`; lines = [`${a} + ${b} × ${c * c}`, `${a} + ${b * c * c}`]; ans = a + b * c * c; break;
    case '(a-b)2/c': b = R(r, 2, 12); { const t = r.choice([2, 3, 4, 5, 6, 8, 10]); a = b + t; c = r.choice(range(2, 10).filter(x => (t * t) % x === 0 && x !== t * t)); if (!c) return null;
      q = `(${a} - ${b})² ÷ ${c}`; lines = [`${t}² ÷ ${c}`, `${t * t} ÷ ${c}`]; ans = t * t / c; } break;
    case 'a-b3+c': a = R(r, 2, 30); b = R(r, 2, 4); c = R(r, 2, 20);
      q = `${a} - ${b}³ + ${c}`; lines = [`${a} - ${b ** 3} + ${c}`, `${a - b ** 3} + ${c}`]; ans = a - b ** 3 + c; break;
    case 'ax b2-c': a = R(r, 2, 6); b = R(r, 2, 7); c = R(r, 2, 40);
      q = `${a} × ${b}² - ${c}`; lines = [`${a} × ${b * b} - ${c}`, `${a * b * b} - ${c}`]; ans = a * b * b - c; break;
    case 'a2-bxc': a = R(r, 3, 12); b = R(r, 2, 9); c = R(r, 2, 9);
      q = `${a}² - ${b} × ${c}`; lines = [`${a * a} - ${b} × ${c}`, `${a * a} - ${b * c}`]; ans = a * a - b * c; break;
  }
  if (!Number.isInteger(ans) || Math.abs(ans) > 200) return null;
  return { q: S(q), lines: lines.map(S), ans, raw: q };
}
function orderOps(r, opts = {}) {
  const level = +(opts.level || 1), nParts = +(opts.parts || 2);
  const levels = nParts === 1 ? [level] : level === 1 ? [1, 1] : [level - 1, level];
  const items = levels.map(l => opsItem(r, l));
  const parts = items.map(it => P(C(it.q), 2, W(...it.lines.map((s, i) => L(`= ${s}`, i === 0 ? 'M1' : '')), ANS(`= ${negTxt(it.ans)}`, 'A1'))));
  const q = Q('order_ops', 'Work out', parts);
  q.check = items.map(it => ({ kind: 'ops', raw: it.raw, lines: it.lines, ans: it.ans }));
  return q;
}

/* ================================================================ A4 Negatives (practice)
   level 1: add and subtract (including a − −b); level 2: multiply and divide */
function negativesY8(r, opts = {}) {
  const level = +(opts.level || 1), n = +(opts.parts || 4);
  const pool = level === 1 ? ['-a+b_pos', 'a-b_neg', '-a-b', 'a--b', '-a--b', 'a+-b', '-a+-b'] : ['-axb', '-ax-b', '-a/b', 'a/-b', '-a/-b'];
  const kinds = r.sample(pool, Math.min(n, pool.length));
  const rows = kinds.map(k => negItem(r, k));
  const parts = rows.map(([qq, v]) => P(C(qq), 1, ANS(negTxt(v), 'B1')));
  const q = Q('negatives', 'Work out', parts, { cols: Math.min(n, 4) });
  q.check = rows.map(([qq, v]) => ({ kind: 'neg', q: qq, ans: v }));
  return q;
}


/* ================================================================ Block B: Number */
const NAMES8 = ['Sam', 'Mia', 'Raj', 'Ella', 'Tom', 'Amara', 'Leo', 'Isla', 'Noah', 'Zara', 'Jack', 'Priya', 'Ollie', 'Freya', 'Kian', 'Ruby', 'Arjun', 'Hattie', 'Max', 'Lily'];
const gbp = p => p % 100 === 0 ? `£${sp(p / 100)}` : `£${sp(Math.floor(p / 100))}.${String(p % 100).padStart(2, '0')}`;
const gbp2 = p => `£${sp(Math.floor(p / 100))}.${String(p % 100).padStart(2, '0')}`;
const num = n => n.toLocaleString('en-GB').replace(/,/g, '&#8239;').replace(/,/g, ' ');   // thin-space thousands, CE style
const sp = n => { const t = String(n), i = t.split('.')[0].replace('-', ''); return i.length < 5 ? t : t.replace(/\B(?=(\d{3})+(?!\d))/g, '&#8239;'); };
const pct = x => `${String(x)}%`;

/* ---------- percentages
   level 1: (a) p% of an amount, (b) one as a percentage of another   [non-calculator]
   level 2: (a) p% of an amount, (b) increase or decrease by p%       [non-calculator]
   level 3: (a) increase or decrease with a multiplier, (b) one as a percentage of another to 1 dp   [calculator] */
function pctOfWork(p, A, fmt) {                // p% of A, non-calculator build-up from 10% and 5% (written with arrows: 10% → £4.80)
  const lines = [];
  if (p === 50 || p === 25 || p === 75) {
    const q = p === 50 ? 2 : 4;
    lines.push(L(`${p === 75 ? '25' : p}% → ${fmt(A)} ÷ ${q} = ${fmt(A / q)}`, 'M1'));
    if (p === 75) lines.push(L(`75% → 3 × ${fmt(A / 4)} = ${fmt(3 * A / 4)}`));
    return { lines, val: A * p / 100 };
  }
  const ten = A / 10, t = Math.floor(p / 10), f = p % 10 === 5;
  lines.push(L(`10% → ${fmt(ten)}`, 'M1'));
  if (t > 1) lines.push(L(`${t * 10}% → ${t} × ${fmt(ten)} = ${fmt(ten * t)}`));
  if (f) lines.push(L(`5% → ${fmt(ten / 2)}`));
  if (t && f) lines.push(L(`${p}% → ${fmt(ten * t)} + ${fmt(ten / 2)} = ${fmt(A * p / 100)}`));
  return { lines, val: A * p / 100 };
}
const MONEY_ITEMS = [['A jacket', 'jacket'], ['A bike', 'bike'], ['A TV', 'TV'], ['A pair of trainers', 'pair of trainers'], ['A tent', 'tent'], ['A games console', 'games console'], ['A sofa', 'sofa'], ['A guitar', 'guitar']];
function pctAmount(r, maxP = 95, units = false) {   // returns {p, A}: p% of A in whole pence (or whole units ×100)
  for (;;) {
    const p = r.choice([5, 15, 20, 25, 30, 35, 40, 45, 60, 65, 70, 75, 80, 85, 90, 95].filter(x => x <= maxP));
    const A = units ? r.randint(2, 40) * 2000 : r.choice([r.randint(2, 30) * 1000, r.randint(12, 99) * 100, r.randint(3, 40) * 2000]);
    if ((A * p) % 100 === 0 && (A % 20 === 0)) return { p, A };
  }
}
function asPercent(r) {                        // a as a percentage of b, nice
  for (;;) {
    const b = r.choice([20, 25, 40, 50, 80, 200, 250, 400, 500]), p = r.choice(range(1, 19).map(x => x * 5));
    const a = b * p / 100;
    if (!Number.isInteger(a)) continue;
    const g = gcd(a, b), d = b / g;
    if (100 % d) continue;
    return { a, b, p, g, d };
  }
}
function percentages(r, opts = {}) {
  const level = +(opts.level || 1);
  const parts = [], check = [];
  const name = r.choice(NAMES8);
  if (level <= 2) {
    const unit = r.choice(['£', '£', 'kg', 'm']);
    const { p, A } = pctAmount(r, 95, unit !== '£');
    const fmt = unit === '£' ? (x => gbp(Math.round(x))) : (x => `${+(x / 100).toFixed(2)} ${unit}`);
    const shown = unit === '£' ? gbp(A) : `${A / 100} ${unit}`;
    const w = pctOfWork(p, A, fmt);
    parts.push(P(`Work out ${p}% of ${shown}.`, 2, W(...w.lines, ANS(fmt(w.val), 'A1'))));
    check.push({ kind: 'num', what: `${p}% of ${A}`, got: w.val, want: A * p / 100 });
  }
  if (level === 1) {
    const { a, b, p, g, d } = asPercent(r);
    const ctx = r.choice([
      [`${name} scored ${a} out of ${b} in a test. Write this as a percentage.`, ''],
      [`Write ${a} as a percentage of ${b}.`, ''],
      [`There are ${b} pupils in a year group. ${a} of them walk to school. What percentage of the pupils walk to school?`, '']]);
    const k = 100 / d;
    const lines = [L(`${F(a, b)}${g > 1 ? ` = ${F(a / g, d)}` : ''}${d !== 100 ? ` = ${F(a / g * k, 100)}` : ''}`, 'M1'), ANS(`= ${p}%`, 'A1')];
    parts.push(P(ctx[0], 2, W(...lines)));
    check.push({ kind: 'num', what: `${a}/${b}`, got: a / g * k, want: p });
  }
  if (level === 2) {
    const [item, it] = r.choice(MONEY_ITEMS);
    const up = r.random() < 0.35;
    const { p, A } = pctAmount(r, up ? 30 : 50);
    const w = pctOfWork(p, A, x => gbp(Math.round(x)));
    const res = up ? A + A * p / 100 : A - A * p / 100;
    const stem = up ? `The price of ${it === 'pair of trainers' ? 'a' : 'a'} ${it} is ${gbp(A)}. The price goes up by ${p}%. Work out the new price.`
                    : `${item} normally costs ${gbp(A)}. In a sale, the price is reduced by ${p}%. Work out the sale price.`;
    parts.push(P(stem, 3, W(...w.lines, L(`${gbp(A)} ${up ? '+' : M} ${gbp(Math.round(A * p / 100))}`, 'M1'), ANS(`= ${gbp2(Math.round(res))}`, 'A1'))));
    check.push({ kind: 'num', what: 'incdec', got: res, want: A * (100 + (up ? p : -p)) / 100 });
  }
  if (level === 3) {
    const [item, it] = r.choice(MONEY_ITEMS);
    let p, A, numer;
    const up = r.random() < 0.35;
    for (;;) { p = r.choice([3, 4, 6, 7, 8, 12, 13, 14, 16, 17, 18, 22, 23, 27, 32, 35, 2.5, 3.5, 12.5, 17.5]); A = r.randint(85, 960) * 100 + r.choice([0, 0, 50, 99]); numer = A * (1000 + (up ? 10 * p : -10 * p)); if (numer % 1000 !== 500) break; }
    const mult = (100 + (up ? p : -p)) / 100, rounded = Math.round(numer / 1000), exactP = numer % 1000 === 0;
    const stem = (up ? `The price of a ${it} is ${gbp(A)}. The price increases by ${p}%. Work out the new price.`
                     : `${item} costs ${gbp(A)}. Its price is reduced by ${p}%. Work out the new price.`) + (exactP ? '' : ' Give your answer to the nearest penny.');
    const chg = +(A * p / 10000).toFixed(6), exact = +(numer / 100000).toFixed(6), Ap = +(A / 100).toFixed(2);
    parts.push(P(stem, 3, W(L(`${p}% → ${F(p, 100)} × ${Ap} = ${chg}`, 'M1'), L(`${Ap} ${up ? '+' : M} ${chg} = ${exact}`, 'M1'), ANS(gbp2(rounded), 'A1'))));
    check.push({ kind: 'num', what: 'mult', got: rounded, want: Math.round(A * mult) });
    let a, b, v;
    for (;;) { b = r.randint(30, 400); a = r.randint(Math.ceil(b * 0.08), Math.floor(b * 0.92)); v = a / b * 100; const t = Math.round(v * 10) / 10; if (Math.abs(v * 10 - Math.round(v * 10)) > 0.08 && Math.abs(v * 10 - Math.round(v * 10)) < 0.42 && Math.abs(v - Math.round(v)) > 0.001) break; }
    const ctx = r.choice([`${name} scored ${a} out of ${b} in a test. Work out ${name}'s score as a percentage.`, `A farmer has ${b} sheep. ${a} of them are black. What percentage of the sheep are black?`, `Write ${a} as a percentage of ${b}.`]);
    parts.push(P(`${ctx} Give your answer correct to 1 decimal place.`, 2, W(L(`${a} ÷ ${b} × 100 = ${+v.toPrecision(8)}…`, 'M1'), ANS(`${v.toFixed(1)}%`, 'A1'))));
    check.push({ kind: 'num', what: 'as%1dp', got: +v.toFixed(1), want: Math.round(a / b * 1000) / 10 });
  }
  const q = Q('percentages', '', parts, { calc: level === 3, cols: 1 });
  q.check = check;
  return q;
}

/* ---------- ratio
   (a) simplify (level 2: mixed units or three parts), (b) share, one part given, or a difference — worked with the table method:
   a column per person (initials) plus T (total) or D (difference); first row the ratio, second row the real amounts,
   the scale factor (×k) from the row of the known amount; answers underlined. */
function ratioTable(heads, row1, row2, known, k) {
  const td = (v, cls = '') => `<td${cls ? ` class="${cls}"` : ''}>${v}</td>`;
  const h = heads.map((x, i) => td(x, i ? 'vl' : '')).join('');
  const r1 = row1.map((x, i) => td(x, i ? 'vl' : '')).join('');
  const r2 = row2.map((x, i) => td(i === known ? x : `<span class="final">${x}</span>`, i ? 'vl' : '')).join('');
  return `<div class="rtabw"><table class="rtab"><tr class="h">${h}</tr><tr class="r1">${r1}</tr><tr>${r2}</tr></table><span class="rk">↓ × ${k}</span></div>`;
}
function initials2(r) { for (;;) { const a = r.choice(NAMES8), b = r.choice(NAMES8); if (a[0] !== b[0]) return [a, b]; } }
function ratio(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  if (level === 1) {
    let a, b, k; for (;;) { a = r.randint(1, 9); b = r.randint(1, 9); if (a !== b && gcd(a, b) === 1) { k = r.randint(3, 12); break; } }
    parts.push(P(`Write ${a * k} : ${b * k} in its simplest form.`, 1, ANS(`${a} : ${b}`, 'B1')));
    check.push({ kind: 'ratio', got: [a, b], from: [a * k, b * k] });
  } else if (r.random() < 0.5) {
    const [big, small, f] = r.choice([['m', 'cm', 100], ['kg', 'g', 1000], ['litres', 'ml', 1000], ['hours', 'minutes', 60]]);
    let x, y, g; for (;;) { x = f === 60 ? r.randint(1, 5) * 5 : r.choice([20, 25, 40, 50, 60, 75, 80, 150, 200, 250, 300, 400, 600]); y = r.randint(1, 4); if (x < y * f) { g = gcd(x, y * f); if (g > 1 && y * f / g <= 20 && x / g <= 20) break; } }
    const bigTxt = y === 1 ? big.replace(/s$/, '') : big;
    parts.push(P(`Write ${x} ${small} : ${y} ${bigTxt} as a ratio in its simplest form.`, 2, W(L(`${x} ${small} : ${y * f} ${small}`, 'M1'), ANS(`${x / g} : ${y * f / g}`, 'A1'))));
    check.push({ kind: 'ratio', got: [x / g, y * f / g], from: [x, y * f] });
  } else {
    let a, b, c, k; for (;;) { [a, b, c] = [r.randint(1, 7), r.randint(1, 7), r.randint(1, 7)]; if (gcd(gcd(a, b), c) === 1 && new Set([a, b, c]).size === 3) { k = r.randint(2, 9); break; } }
    parts.push(P(`Write ${a * k} : ${b * k} : ${c * k} in its simplest form.`, 1, ANS(`${a} : ${b} : ${c}`, 'B1')));
    check.push({ kind: 'ratio', got: [a, b, c], from: [a * k, b * k, c * k] });
  }
  const kind = opts.variant || r.choice(['share', 'part', 'diff']);
  let a, b, k; for (;;) { a = r.randint(2, 9); b = r.randint(1, 9); if (a !== b && gcd(a, b) === 1) { k = r.randint(2, 15); break; } }
  if (kind === 'share') {
    const [n1, n2] = initials2(r), money = r.random() < 0.7, tot = (a + b) * k;
    const u = money ? '£' : '';
    parts.push(P(`${n1} and ${n2} share ${money ? `£${tot}` : `${tot} sweets`} in the ratio ${a} : ${b}. How ${money ? 'much' : 'many sweets'} does each person get?`, 3,
      W(ratioTable([n1[0], n2[0], 'T'], [a, b, a + b], [`${u}${a * k}`, `${u}${b * k}`, `${u}${tot}`], 2, k), TAGS('M1 M1 A1'))));
    check.push({ kind: 'num', what: 'share', got: (a + b) * k, want: tot });
  } else if (kind === 'part') {
    const [g1, g2, i1, i2, all, ctx] = r.choice([['boys', 'girls', 'B', 'G', 'children', 'in a club'], ['red counters', 'blue counters', 'R', 'B', 'counters', 'in a bag'], ['cats', 'dogs', 'C', 'D', 'animals', 'at a rescue centre'], ['adults', 'children', 'A', 'C', 'people', 'at a show']]);
    const total = r.random() < 0.5;
    const heads = total ? [i1, i2, 'T'] : [i1, i2], row1 = total ? [a, b, a + b] : [a, b], row2 = total ? [a * k, b * k, (a + b) * k] : [a * k, b * k];
    parts.push(P(`The ratio of ${g1} to ${g2} ${ctx} is ${a} : ${b}. There are ${a * k} ${g1}. ${total ? `How many ${all} are there altogether?` : `How many ${g2} are there?`}`, 2,
      W(ratioTable(heads, row1, total ? [a * k, '', (a + b) * k] : row2, 0, k).replace('<td class="vl"><span class="final"></span></td>', '<td class="vl"></td>'), TAGS('M1 A1'))));
    check.push({ kind: 'num', what: 'part', got: total ? (a + b) * k : b * k, want: total ? (a + b) * k : b * k });
  } else {                                     // difference: there are 15 more men than women
    while (Math.abs(a - b) < 2) { a = r.randint(3, 9); b = r.randint(1, 7); if (gcd(a, b) !== 1) a = b; }
    if (a < b) [a, b] = [b, a];
    const [g1, g2, i1, i2, all, ctx] = r.choice([['men', 'women', 'M', 'W', 'people', 'at a concert'], ['boys', 'girls', 'B', 'G', 'pupils', 'in a school choir'], ['fiction books', 'non-fiction books', 'F', 'N', 'books', 'in a library'], ['red cars', 'blue cars', 'R', 'B', 'cars', 'in a car park']]);
    const d = (a - b) * k, ask = r.choice(['g1', 'g2', 'all']);
    const askTxt = ask === 'g1' ? `How many ${g1} are there?` : ask === 'g2' ? `How many ${g2} are there?` : `How many ${all} are there altogether?`;
    const heads = ask === 'all' ? [i1, i2, 'D', 'T'] : [i1, i2, 'D'];
    const row1 = ask === 'all' ? [a, b, a - b, a + b] : [a, b, a - b];
    const row2 = ask === 'all' ? [a * k, b * k, d, (a + b) * k] : [ask === 'g1' ? a * k : '', ask === 'g2' ? b * k : '', d];
    let tab = ratioTable(heads, row1, row2, 2, k);
    if (ask === 'all') tab = tab.replace(`<span class="final">${a * k}</span>`, String(a * k)).replace(`<span class="final">${b * k}</span>`, String(b * k));
    tab = tab.replace(/<span class="final"><\/span>/g, '');
    parts.push(P(`The ratio of ${g1} to ${g2} ${ctx} is ${a} : ${b}. There are ${d} more ${g1} than ${g2}. ${askTxt}`, 3, W(tab, TAGS('M1 M1 A1'))));
    check.push({ kind: 'num', what: 'diff', got: d / (a - b), want: k });
  }
  const q = Q('ratio', '', parts, { cols: 2 });
  q.check = check;
  return q;
}

/* ---------- fractions of amounts and FDP (denominators that go into 100)
   (a) fraction of an amount, (b) level 1: convert a fraction to a decimal and a percentage; level 2: order three values */
const D100 = [2, 4, 5, 10, 20, 25, 50];
function fdp(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  { let d, n, k; for (;;) { d = r.choice([3, 4, 5, 6, 7, 8, 9, 10, 12]); n = proper(r, d); k = r.randint(3, 15); if (n > 1) break; }
    const A = d * k, [u, u2] = r.choice([['kg', 'kg'], ['£', ''], ['m', 'm'], ['litres', 'litres']]);
    const shown = u === '£' ? `£${A}` : `${A} ${u}`, ans = u === '£' ? `£${n * k}` : `${n * k} ${u2}`;
    parts.push(P(`Work out ${F(n, d)} of ${shown}.`, 2, W(L(`${A} ÷ ${d} = ${k}`, 'M1'), ANS(`${k} × ${n} = ${ans}`, 'A1'))));
    check.push({ kind: 'num', what: 'fracof', got: n * k, want: A * n / d }); }
  if (level === 1) {
    let d, n; for (;;) { d = r.choice([4, 5, 20, 25, 50]); n = proper(r, d); if (d !== 4 || n === 3) break; }
    const p = n * 100 / d, dec = +(n / d).toFixed(3);
    parts.push(P(`Write ${F(n, d)} as (i) a decimal, (ii) a percentage.`, 2, W(L(`${F(n, d)} = ${F(p, 100)}`), ANS(`(i) ${dec}`, 'B1'), ANS(`(ii) ${p}%`, 'B1'))));
    check.push({ kind: 'num', what: 'conv', got: p, want: n / d * 100 });
  } else {
    let vals; for (;;) {
      const fd = r.choice(D100), fnum = proper(r, fd), fv = fnum / fd;
      const pv = r.randint(Math.max(5, Math.round(fv * 100) - 12), Math.min(95, Math.round(fv * 100) + 12));
      const dv = r.randint(Math.max(5, Math.round(fv * 100) - 15), Math.min(95, Math.round(fv * 100) + 15)) + r.choice([0, 0.5]);
      vals = [{ t: F(fnum, fd), v: fv, lab: `${F(fnum, fd)} = ${+fv.toFixed(3)}` }, { t: `${pv}%`, v: pv / 100, lab: `${pv}% = ${pv / 100}` }, { t: String(+(dv / 100).toFixed(3)), v: dv / 100, lab: '' }];
      if (new Set(vals.map(x => x.v)).size === 3 && fd !== 2) break;
    }
    const shown = r.sample(vals, 3), sorted = vals.slice().sort((a, b) => a.v - b.v);
    parts.push(P(`Write these numbers in order, starting with the smallest.<div class="calc" style="margin-top:1mm">${shown.map(x => x.t).join(', &nbsp; ')}</div>`, 2,
      W(L(vals.filter(x => x.lab).map(x => x.lab).join(', &nbsp;'), 'M1'), ANS(sorted.map(x => x.t).join(', &nbsp;'), 'A1'))));
    check.push({ kind: 'order', got: sorted.map(x => x.v) });
  }
  const q = Q('fdp', '', parts, { cols: 1 });
  q.check = check;
  return q;
}

/* ---------- percentage change, worded as profit, loss, gain, increase or decrease [calculator] */
function pctChange(r, opts = {}) {
  const level = +(opts.level || 1);
  const name = r.choice(NAMES8);
  const T = r.choice(['profit', 'loss', 'increase', 'decrease', 'gain']);
  const up = T === 'profit' || T === 'increase' || T === 'gain';
  let o, n;
  for (;;) {
    if (level === 1) {                         // easy numbers: whole-number percentage
      o = r.choice([20, 25, 40, 50, 60, 80, 120, 150, 200, 240, 250, 300, 400, 500, 600, 800]);
      const pv = r.choice([5, 10, 15, 20, 25, 30, 40, 50, 60, 75]);
      const ch = o * pv / 100; if (!Number.isInteger(ch) || (!up && pv >= 60)) continue;
      n = up ? o + ch : o - ch;
    } else {                                   // calculator, answer to 1 dp, still modest numbers
      o = r.randint(20, 480); const ch = r.randint(Math.ceil(o * 0.05), Math.floor(o * 0.4)); n = up ? o + ch : o - ch;
      const v = ch / o * 100, f = Math.abs(v * 10 - Math.round(v * 10));
      if (f < 0.08 || f > 0.42 || v.toFixed(1).endsWith('.0')) continue;
    }
    break;
  }
  if (T === 'gain') { o *= 10; n *= 10; }      // puppy weights in grams
  let ctx;
  if (T === 'profit') ctx = `${name} buys a bike for £${sp(o)} and sells it for £${sp(n)}. Work out ${name}'s percentage profit.`;
  else if (T === 'loss') ctx = `${name} buys a phone for £${sp(o)} and sells it a year later for £${sp(n)}. Work out the percentage loss.`;
  else if (T === 'increase') ctx = `The price of a concert ticket rises from £${sp(o)} to £${sp(n)}. Work out the percentage increase in the price.`;
  else if (T === 'decrease') ctx = `The value of a laptop falls from £${sp(o)} to £${sp(n)}. Work out the percentage decrease in its value.`;
  else ctx = `A puppy weighs ${sp(o)} g. A month later it weighs ${sp(n)} g. Work out the percentage gain in its weight.`;
  const diff = Math.abs(n - o), exact = diff / o * 100, word = T === 'profit' || T === 'loss' || T === 'gain' ? T : 'change';
  const fin = level === 1 ? `${+exact.toFixed(4)}%` : `${exact.toFixed(1)}%`;
  const p = P(ctx + (level === 2 ? ' Give your answer correct to 1 decimal place.' : ''), 3,
    W(L(`percentage ${word} = ${F(word === 'change' ? 'difference' : word, 'original')} × 100`),
      L(`= ${F(sp(diff), sp(o))} × 100`, 'M1 M1'),
      level === 2 ? L(`= ${+exact.toPrecision(8)}…`) : '',
      ANS(`= ${fin}`, 'A1')));
  const q = Q('pct_change', '', [p], { calc: true, cols: 1 });
  q.check = [{ kind: 'num', what: 'pctchange', got: level === 1 ? exact : +exact.toFixed(1), want: level === 1 ? diff * 100 / o : Math.round(diff / o * 1000) / 10 }];
  if (level === 1) assert(Number.isInteger(exact), 'nice %');
  return q;
}

/* ---------- factors, primes, HCF and LCM
   level 1: (a) prime factors, (b) HCF   level 2: (a) prime factors, (b) HCF, (c) LCM   level 3: worded HCF and LCM */
const PF = n => { const f = []; let d = 2; while (n > 1) { while (n % d === 0) { f.push(d); n /= d; } d++; } return f; };
const pfIndex = n => { const f = PF(n), c = {}; f.forEach(p => c[p] = (c[p] || 0) + 1); return Object.keys(c).map(Number).sort((a, b) => a - b).map(p => c[p] > 1 ? `${p}<sup>${c[p]}</sup>` : String(p)).join(' × '); };
const smooth = n => PF(n).every(p => p <= 7);
function pfLadder(n) {                         // 84 = 2 × 42 = 2 × 2 × 21 = 2 × 2 × 3 × 7
  const f = PF(n), lines = []; let rest = n; const done = [];
  for (let i = 0; i < f.length - 1; i++) { done.push(f[i]); rest /= f[i]; lines.push(`${done.join(' × ')} × ${rest}`); }
  return lines;
}
function hcfLcm(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  let a, b;
  for (;;) {
    a = r.randint(level === 3 ? 18 : 24, level === 3 ? 120 : 200); b = r.randint(18, level === 3 ? 150 : 200);
    if (a >= b || !smooth(a) || !smooth(b) || PF(a).length < 3 || PF(b).length < 3 || PF(a).length > 5 || PF(b).length > 5) continue;
    if (new Set(PF(a)).size < 2 && new Set(PF(b)).size < 2) continue;
    const g = gcd(a, b); if (g < 4 || g === a || lcm(a, b) > 1500) continue;
    break;
  }
  const g = gcd(a, b), l = lcm(a, b);
  parts.push(P(`Write ${a} and ${b} as products of their prime factors.`, 3,
    W(ANS(`${a} = ${pfIndex(a)}`, 'A1'), ANS(`${b} = ${pfIndex(b)}`, 'A1'), `<div class="wl"><span class="tag" style="margin:0">M1 for any valid method (e.g. a factor tree)</span></div>`)));
  check.push({ kind: 'pf', n: a }, { kind: 'pf', n: b });
  const hcfW = W(L(`common prime factors: ${PF(g).join(' × ')}`, 'M1'), ANS(PF(g).length > 1 ? `${pfIndex(g)} = ${g}` : `${g}`, 'A1'));
  const lcmW = W(L(`${pfIndex(l)}`, 'M1'), ANS(`= ${sp(l)}`, 'A1'));
  if (level === 3) {
    if (r.random() < 0.5) parts.push(P(`Hence find the largest number that divides exactly into both ${a} and ${b}.`, 2, hcfW));
    else parts.push(P(`Hence find the smallest number that both ${a} and ${b} divide into exactly.`, 2, lcmW));
  } else {
    parts.push(P(`Hence find the highest common factor of ${a} and ${b}.`, 2, hcfW));
    if (level === 2) parts.push(P(`Find the lowest common multiple of ${a} and ${b}.`, 2, lcmW));
  }
  check.push({ kind: 'num', what: 'hcf', got: g, want: gcd(a, b) }, { kind: 'num', what: 'lcm', got: l, want: a * b / gcd(a, b) });
  const q = Q('hcf_lcm', '', parts, { cols: 1 });
  q.check = check;
  return q;
}

/* ---------- use the fact that: two easy parts, two harder parts */
function useFact(r) {
  let a, b; for (;;) { a = r.randint(13, 49); b = r.randint(13, 49); if (a % 10 && b % 10 && a !== b) break; }
  const c = a * b;
  const d10 = (x, k) => +(x / 10 ** k).toFixed(4);
  const easy = r.sample([
    () => { const k = r.choice([1, 2]); return [`${d10(a, k)} × ${b}`, d10(c, k), `${a} ÷ ${10 ** k}, so ${sp(c)} ÷ ${10 ** k}`]; },
    () => [`${a} × ${d10(b, 1)}`, d10(c, 1), `${b} ÷ 10, so ${sp(c)} ÷ 10`],
    () => [`${d10(a, 1)} × ${d10(b, 1)}`, d10(c, 2), `both ÷ 10, so ${sp(c)} ÷ 100`],
    () => [`${a * 2} × ${b}`, 2 * c, `${a} doubled, so ${sp(c)} × 2`],
    () => [`${a} × ${b * 10}`, c * 10, `${b} × 10, so ${sp(c)} × 10`],
  ], 2).map(f => f());
  const hard = r.sample([
    () => [`${sp(c)} ÷ ${a}`, b, `${a} × ${b} = ${sp(c)}`],
    () => [`${sp(c)} ÷ ${d10(b, 1)}`, a * 10, `${sp(c)} ÷ ${b} = ${a}, dividing by a number 10 times smaller`],
    () => [`${d10(c, 1)} ÷ ${a}`, d10(b, 1), `${sp(c)} ÷ ${a} = ${b}, so ${d10(c, 1)} ÷ ${a} = ${b} ÷ 10`],
    () => { const k = r.choice([1, 2]); return [`${a + k} × ${b}`, c + k * b, `${k} more lot${k > 1 ? 's' : ''} of ${b}: ${sp(c)} + ${k * b}`]; },
    () => { const k = r.choice([1, 2]); return [`${a} × ${b - k}`, c - k * a, `${k} fewer lot${k > 1 ? 's' : ''} of ${a}: ${sp(c)} ${M} ${k * a}`]; },
  ], 2).map(f => f());
  const items = easy.concat(hard);
  const parts = items.map(([qq, v, why]) => P(C(qq.replace(/(\d)\.(?=\d)/g, '$1.')), 1, W(L(why), ANS(sp(String(v)), 'B1'))));
  const q = Q('use_fact', `Use the fact that ${C(`${a} × ${b} = ${sp(c)}`)} to write down the value of`, parts, { cols: 2 });
  q.check = items.map(([qq, v]) => ({ kind: 'expr', q: qq.replace(/&#8239;/g, ''), ans: v }));
  return q;
}

/* ---------- rounding (level 1) and estimation in context (level 2) */
function rounding(r) {
  const parts = [], check = [];
  // decimal places
  let x; for (;;) { x = r.randint(10001, 99999) / 1000; const s = x.toFixed(3); if (s[s.length - 1] !== '0' && s[s.length - 2] !== '9') break; }
  const dp = r.choice([1, 2]), rx = (Math.round(x * 10 ** dp + 1e-9) / 10 ** dp).toFixed(dp);
  parts.push(P(`Round ${x.toFixed(3)} to ${dp} decimal place${dp > 1 ? 's' : ''}.`, 1, ANS(rx, 'B1')));
  check.push({ kind: 'round', x, dp, got: +rx });
  // nearest 10/100/1000 or whole number
  const [lab, step] = r.choice([['the nearest 10', 10], ['the nearest 100', 100], ['the nearest 1000', 1000]]);
  let y; for (;;) { y = r.randint(10000, 99999); if (y % step !== 0 && Math.floor(y / (step / 10)) % 10 !== 0) break; }
  const ry = Math.round(y / step) * step;
  parts.push(P(`Round ${sp(y)} to ${lab}.`, 1, ANS(sp(ry), 'B1')));
  check.push({ kind: 'num', what: 'round', got: ry, want: Math.round(y / step) * step });
  let z; for (;;) { z = r.randint(1001, 9999) / 10; if (z % 1 > 0.05 && Math.abs(z % 1 - 0.5) > 0.05) break; }
  parts.push(P(`Round ${z.toFixed(1)} to the nearest whole number.`, 1, ANS(String(Math.round(z)), 'B1')));
  check.push({ kind: 'num', what: 'roundw', got: Math.round(z), want: Math.round(z) });
  const q = Q('rounding', '', parts, { cols: 1 });
  q.check = check;
  return q;
}
const near = (r, v, spread) => { for (;;) { const d = r.randint(-spread, spread); if (d) return v + d; } };
function estimation(r) {
  const t = r.choice(['seats', 'cost', 'share', 'fuel', 'boxes']);
  let stem, w1, ans, check;
  if (t === 'seats') {
    const R0 = r.choice([30, 40, 50, 60, 70, 80, 90]), S0 = r.choice([200, 300, 400, 500]);
    const R1 = near(r, R0, 3), S1 = near(r, S0, 28);
    stem = `A stadium stand has ${R1} rows. Each row has ${S1} seats. Estimate the total number of seats in the stand.`;
    w1 = `${R0} × ${S0}`; ans = sp(R0 * S0); check = R0 * S0;
  } else if (t === 'cost') {
    const P0 = r.choice([2, 3, 4, 5, 6, 7, 8, 9]), N0 = r.choice([20, 30, 40, 50]);
    const P1 = P0 * 100 + r.choice([-11, -5, -2, -1, 5, 9, 12]), N1 = near(r, N0, 2);
    stem = `A school buys ${N1} calculators at ${gbp2(P1)} each. Estimate the total cost.`;
    w1 = `${N0} × £${P0}`; ans = `£${sp(N0 * P0)}`; check = N0 * P0;
  } else if (t === 'share') {
    let T0, N0; for (;;) { N0 = r.choice([20, 30, 40, 50]); T0 = r.choice([400, 600, 800, 900, 1200, 1500, 1600, 2000]); if (T0 % N0 === 0) break; }
    const T1 = near(r, T0, Math.round(T0 * 0.04)), N1 = near(r, N0, 2);
    stem = `${N1} friends win £${sp(T1)} in a competition. They share it equally. Estimate how much each friend gets.`;
    w1 = `£${sp(T0)} ÷ ${N0}`; ans = `£${T0 / N0}`; check = T0 / N0;
  } else if (t === 'fuel') {
    let D0, K0; for (;;) { K0 = r.choice([10, 20, 30, 40]); D0 = r.choice([200, 300, 400, 600, 800, 900]); if (D0 % K0 === 0) break; }
    const K1 = +(K0 + r.choice([-1.6, -0.8, -0.4, 0.3, 0.7, 1.2])).toFixed(1), D1 = near(r, D0, Math.round(D0 * 0.04));
    stem = `A car travels ${K1} km on 1 litre of fuel. Estimate how many litres of fuel it uses on a journey of ${D1} km.`;
    w1 = `${D0} ÷ ${K0}`; ans = `${D0 / K0} litres`; check = D0 / K0;
  } else {
    const B0 = r.choice([20, 30, 40, 50, 60]), E0 = r.choice([20, 30, 40, 50]);
    const B1 = near(r, B0, 2), E1 = near(r, E0, 2);
    stem = `A shop has ${B1} boxes of pencils. Each box holds ${E1} pencils. Estimate the total number of pencils.`;
    w1 = `${B0} × ${E0}`; ans = sp(B0 * E0); check = B0 * E0;
  }
  const q = Q('estimation', '', [P(stem, 2, W(L(`≈ ${w1}`, 'M1'), ANS(`= ${ans}`, 'A1')))], { cols: 1 });
  q.check = [{ kind: 'num', what: 'est', got: check, want: check }];
  return q;
}
function roundEst(r, opts = {}) { return +(opts.level || 1) === 2 ? estimation(r) : rounding(r); }

/* ---------- use of calculator: write down all the figures, then round */
function calcUse(r) {
  const R1 = (a, b, dp) => +(r.randint(a * 10 ** dp, b * 10 ** dp) / 10 ** dp).toFixed(dp);
  let disp, val, html, raw;
  for (;;) {
    const t = r.choice(['frac1', 'frac2', 'sq', 'root']);
    const a = R1(2, 40, r.choice([1, 2])), b = R1(1, 20, 1), c = R1(1, 9, 1), d = R1(1, 6, 1);
    if (t === 'frac1') { val = (a + b) / (c * d); html = F(`${a} + ${b}`, `${c} × ${d}`); raw = `(${a}+${b})/(${c}*${d})`; }
    else if (t === 'frac2') { if (a <= c) continue; val = (a * b) / (a - c); html = F(`${a} × ${b}`, `${a} ${M} ${c}`); raw = `(${a}*${b})/(${a}-${c})`; }
    else if (t === 'sq') { val = (a + b) / (c * c); html = `(${a} + ${b}) ÷ ${c}²`; raw = `(${a}+${b})/${c}**2`; }
    else { val = Math.sqrt(a) + b / c; html = `${SQRT(a)} + ${F(b, c)}`; raw = `Math.sqrt(${a})+${b}/${c}`; }
    disp = String(+val.toPrecision(10));
    const f = disp.split('.')[1] || '';
    if (f.length < 4) continue;
    const third = +((val * 1000) % 10).toFixed(6);
    if (Math.abs(val * 100 - Math.floor(val * 100) - 0.5) < 0.02) continue;
    break;
  }
  const dp = r.choice([1, 2]), rnd = val.toFixed(dp);
  const parts = [P('Write down all the figures on your calculator display.', 1, ANS(disp, 'B1')), P(`Give your answer correct to ${dp} decimal place${dp > 1 ? 's' : ''}.`, 1, ANS(rnd, 'B1'))];
  const q = Q('calc_use', `Use your calculator to work out${`<div class="calc" style="margin-top:1.5mm">${html}</div>`}`, parts, { calc: true, cols: 2 });
  q.check = [{ kind: 'calc', raw, disp, rnd, dp }];
  return q;
}


/* ================================================================ Block C: Algebra */
const sup = n => n === 1 ? '' : `<sup>${n}</sup>`;
const V = v => `<i>${v}</i>`;                                 // a letter, in italics
const coefTxt = (c, v) => (c === 1 ? '' : c === -1 ? M : negTxt(c)) + v;   // 1x → x, −1x → −x
function lin(a, b, v) {                                       // ax + b, tidy signs
  const t = a ? coefTxt(a, V(v)) : '';
  if (!b) return t || '0';
  if (!t) return negTxt(b);
  return `${t} ${b < 0 ? M : '+'} ${Math.abs(b)}`;
}
function joinTerms(terms) {                                   // [[coef, html]] → "5a + 3b − 2a"
  let out = '';
  terms.forEach(([c, h], i) => {
    if (!c) return;
    const body = Math.abs(c) === 1 && h ? h : `${Math.abs(c)}${h}`;
    out += out ? ` ${c < 0 ? M : '+'} ${body}` : `${c < 0 ? M : ''}${body}`;
  });
  return out || '0';
}
const nz = (r, a, b) => { for (;;) { const v = r.randint(a, b); if (v) return v; } };
const LETTERS = ['x', 'x', 'x', 'y', 'a', 'n', 'p', 'm'];

/* ---------- equations
   working: one thing done to both sides each line, equals signs lined up, the step written at the right */
function eqTable(rows, finalLast) {                          // rows: [lhs, rhs, step]; the last row underlined when it is the answer
  return `<table class="eqn">${rows.map(([l, rr, op], i) => { const f = finalLast && i === rows.length - 1; return `<tr${f ? ' class="fin"' : ''}><td class="l">${l}</td><td class="e">=</td><td class="r">${rr}</td><td class="op">${op || ''}</td></tr>`; }).join('')}</table>`;
}
const sgn = (k, x) => (k < 0 ? `${M} ${x}` : `+ ${x}`);
function eqItem(r, type) {
  const v = r.choice(LETTERS), X = V(v);
  let lhs, rhs, rows = [], ans, ansTxt;
  switch (type) {
    case 'neg1': {                                            // x + 12 = 5
      const a = r.randint(3, 20), b = r.randint(1, a - 1), plus = r.random() < 0.6;
      if (plus) { lhs = `${X} + ${a}`; rhs = String(b); ans = b - a; rows = [[X, negTxt(ans), `${M} ${a}`]]; }
      else { const c = r.randint(2, 15), d = -r.randint(1, 15); lhs = `${X} ${M} ${c}`; rhs = negTxt(d); ans = d + c; if (ans >= 0) return null; rows = [[X, negTxt(ans), `+ ${c}`]]; }
      break; }
    case 'frac1': {                                           // 5x = 9
      let a, b; for (;;) { a = r.randint(2, 9); b = r.randint(2, 40); if (b % a) break; }
      lhs = `${a}${X}`; rhs = String(b); ans = b / a;
      const g = gcd(a, b), n = b / g, d = a / g;
      ansTxt = `${V(v)} = ${F(b, a)}${g > 1 ? ` = ${F(n, d)}` : ''}${n > d ? ` = ${MX(Math.floor(n / d), n % d, d)}` : ''}`;
      rows = [[X, F(b, a), `÷ ${a}`]];
      return { lhs, rhs, rows, ans, ansTxt, v, frac: [b, a] }; }
    case 'axb': {                                             // 3x + 5 = 26 / 4x − 7 = 21
      const a = r.randint(2, 9), x = r.randint(1, 12), b = nz(r, -20, 20), c = a * x + b;
      if (c <= 0) return null;
      lhs = lin(a, b, v); rhs = String(c); ans = x;
      rows = [[`${a}${X}`, String(c - b), b > 0 ? `${M} ${b}` : `+ ${-b}`], [X, String(x), `÷ ${a}`]]; break; }
    case 'cross': {                                           // 5x + 9 = −6
      const a = r.randint(2, 8), x = -r.randint(1, 8), b = r.randint(1, 30), c = a * x + b;
      if (c === 0) return null;
      lhs = lin(a, b, v); rhs = negTxt(c); ans = x;
      rows = [[`${a}${X}`, negTxt(c - b), `${M} ${b}`], [X, negTxt(x), `÷ ${a}`]]; break; }
    case 'a-bx': {                                            // 20 − 3x = 8
      const b = r.randint(2, 9), x = r.randint(1, 9), c = r.randint(1, 20), a = c + b * x;
      lhs = `${a} ${M} ${b}${X}`; rhs = String(c); ans = x;
      rows = [[String(a), `${c} + ${b}${X}`, `+ ${b}${X}`], [String(a - c), `${b}${X}`, `${M} ${c}`], [X, String(x), `÷ ${b}`]];
      return { lhs, rhs, rows, ans, v, flip: true }; }
    case 'x/a+b': {                                           // x/3 + 4 = 10
      const a = r.randint(2, 9), k = r.randint(1, 10), b = nz(r, -12, 12), c = k + b;
      if (c <= 0) return null;
      lhs = `${F(X, a)} ${sgn(b, Math.abs(b))}`; rhs = String(c); ans = a * k;
      rows = [[F(X, a), String(k), b > 0 ? `${M} ${b}` : `+ ${-b}`], [X, String(a * k), `× ${a}`]]; break; }
    case 'ax/b+c': {                                          // 3x/4 − 2 = 7
      let a, b; for (;;) { a = r.randint(2, 7); b = r.randint(2, 7); if (a !== b && gcd(a, b) === 1) break; }
      const k = r.randint(1, 6), x = b * k, c = nz(r, -10, 10), d = a * k + c;
      if (d <= 0) return null;
      lhs = `${F(`${a}${X}`, b)} ${sgn(c, Math.abs(c))}`; rhs = String(d); ans = x;
      rows = [[F(`${a}${X}`, b), String(a * k), c > 0 ? `${M} ${c}` : `+ ${-c}`], [`${a}${X}`, String(a * x), `× ${b}`], [X, String(x), `÷ ${a}`]]; break; }
    case 'a(x+b)': {                                          // 3(x + 4) = 27
      const a = r.randint(2, 9), b = nz(r, -9, 9), x = r.randint(1, 12), c = a * (x + b);
      if (c <= 0 || x + b <= 0) return null;
      lhs = `${a}(${lin(1, b, v)})`; rhs = String(c); ans = x;
      rows = [[lin(a, a * b, v), String(c), 'expand'], [`${a}${X}`, String(c - a * b), a * b > 0 ? `${M} ${a * b}` : `+ ${-a * b}`], [X, String(x), `÷ ${a}`]]; break; }
    case 'a(bx+c)': {                                         // 2(3x − 1) = 22
      const a = r.randint(2, 6), b = r.randint(2, 5), c = nz(r, -9, 9), x = r.randint(1, 10), d = a * (b * x + c);
      if (d <= 0) return null;
      lhs = `${a}(${lin(b, c, v)})`; rhs = String(d); ans = x;
      rows = [[lin(a * b, a * c, v), String(d), 'expand'], [`${a * b}${X}`, String(d - a * c), a * c > 0 ? `${M} ${a * c}` : `+ ${-a * c}`], [X, String(x), `÷ ${a * b}`]]; break; }
    case '(ax+b)/c': {                                        // (2x + 5)/3 = 7
      const a = r.randint(2, 6), c = r.randint(2, 6), b = nz(r, -15, 15), x = r.randint(1, 12), top = a * x + b;
      if (top <= 0 || top % c) return null;
      const d = top / c;
      lhs = F(lin(a, b, v), c); rhs = String(d); ans = x;
      rows = [[lin(a, b, v), String(top), `× ${c}`], [`${a}${X}`, String(top - b), b > 0 ? `${M} ${b}` : `+ ${-b}`], [X, String(x), `÷ ${a}`]]; break; }
    case 'both-left': case 'both-neg': {                      // 7x + 4 = 3x + 20
      const c = r.randint(1, 6), a = c + r.randint(2, 6), x = type === 'both-neg' ? -r.randint(1, 8) : r.randint(1, 10), b = nz(r, -15, 20), d = (a - c) * x + b;
      if (d === b) return null;
      lhs = lin(a, b, v); rhs = lin(c, d, v); ans = x;
      rows = [[lin(a - c, b, v), negTxt(d), `${M} ${coefTxt(c, X)}`], [`${coefTxt(a - c, X)}`, negTxt(d - b), b > 0 ? `${M} ${b}` : `+ ${-b}`]];
      if (a - c !== 1) rows.push([X, negTxt(x), `÷ ${a - c}`]);
      break; }
    case 'both-right': {                                      // 2x + 15 = 5x + 3
      const a = r.randint(1, 6), c = a + r.randint(2, 6), x = r.randint(1, 10), d = nz(r, -10, 15), b = (c - a) * x + d;
      if (b === d || b === 0) return null;
      lhs = lin(a, b, v); rhs = lin(c, d, v); ans = x;
      rows = [[negTxt(b), lin(c - a, d, v), `${M} ${coefTxt(a, X)}`], [negTxt(b - d), coefTxt(c - a, X), d > 0 ? `${M} ${d}` : `+ ${-d}`]];
      if (c - a !== 1) rows.push([X, String(x), `÷ ${c - a}`]); else rows[rows.length - 1] = [negTxt(b - d), X, rows[rows.length - 1][2]];
      return { lhs, rhs, rows, ans, v, flip: true }; }
    case 'both-bracket': {                                    // 5(x + 2) = 3x + 18
      const k = r.randint(2, 6), e = nz(r, -6, 6), c = r.randint(1, k - 1), x = r.randint(1, 10), b = k * e, d = (k - c) * x + b;
      if (d === b) return null;
      lhs = `${k}(${lin(1, e, v)})`; rhs = lin(c, d, v); ans = x;
      rows = [[lin(k, b, v), lin(c, d, v), 'expand'], [lin(k - c, b, v), negTxt(d), `${M} ${coefTxt(c, X)}`], [coefTxt(k - c, X), negTxt(d - b), b > 0 ? `${M} ${b}` : `+ ${-b}`]];
      if (k - c !== 1) rows.push([X, String(x), `÷ ${k - c}`]);
      break; }
  }
  return { lhs, rhs, rows, ans, v };
}
const EQ_TYPES = { 1: ['neg1', 'frac1'], 2: ['axb', 'axb', 'cross', 'a-bx', 'x/a+b', 'ax/b+c'], 3: ['a(x+b)', 'a(bx+c)', '(ax+b)/c'], 4: ['both-left', 'both-right', 'both-bracket', 'both-neg'] };
const EQ_MARKS = { 1: 1, 2: 2, 3: 3, 4: 3 };
function equations(r, opts = {}) {
  const level = +(opts.level || 2);
  const levels = level === 1 ? [1, 1] : [level - 1, level];
  const used = new Set(), items = [];
  levels.forEach((lv, i) => {
    let it, t;
    for (;;) { t = level === 1 ? EQ_TYPES[1][i] : r.choice(EQ_TYPES[lv]); if (used.has(t) && EQ_TYPES[lv].length > 1) continue; it = eqItem(r, t); if (it) break; }
    used.add(t); items.push({ ...it, type: t, lv });
  });
  const parts = items.map(it => {
    const rows = it.rows.slice();
    const last = rows[rows.length - 1];
    const fin = it.ansTxt || `${V(it.v)} = ${negTxt(it.ans)}`;
    const extra = it.flip || it.ansTxt;                        // ends "4 = x" or needs simplifying: write the answer line after the table
    const table = eqTable([[it.lhs, it.rhs, ''], ...rows], !extra);
    const m = EQ_MARKS[it.lv];
    const tags = m === 1 ? 'B1' : m === 2 ? 'M1 A1' : 'M1 M1 A1';
    return P(C(`${it.lhs} = ${it.rhs}`), m, W(table, extra ? ANS(fin, '') : '', TAGS(tags)));
  });
  const q = Q('equations', 'Solve', parts);
  q.check = items.map(it => ({ kind: 'eqn', it }));
  return q;
}

/* ---------- simplify
   level 1: collect like terms; level 2: multiply and divide terms (sometimes two letters) */
function simplify(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  if (level === 1) {
    let [p, q] = r.sample(['a', 'b', 'x', 'y', 'm', 'n', 'p', 'q'], 2).sort();
    let t; for (;;) { t = [nz(r, 2, 9), nz(r, -6, 6), nz(r, -9, 9), nz(r, 1, 6)]; const A = t[0] + t[2], B = t[1] + t[3]; if (A && B && Math.abs(A) !== 1 && t[1] !== -t[3]) break; }
    const terms = r.random() < 0.5 ? [[t[0], V(p)], [t[1], V(q)], [t[2], V(p)], [t[3], V(q)]] : [[t[0], V(p)], [t[1], V(q)], [t[3], V(q)], [t[2], V(p)]];
    const ans = joinTerms([[t[0] + t[2], V(p)], [t[1] + t[3], V(q)]]);
    parts.push(P(`Simplify ${C(joinTerms(terms))}`, 2, ANS(C(ans), 'B2')));
    check.push({ kind: 'alg', q: terms, ans: [[t[0] + t[2], p], [t[1] + t[3], q]] });
    const L1 = r.choice(['x', 'y', 'a', 'n']); let u; for (;;) { u = [r.randint(2, 9), nz(r, -9, 9), nz(r, -6, -1), nz(r, -9, 9)]; if (u[0] + u[2] > 1 && u[1] + u[3]) break; }
    parts.push(P(`Simplify ${C(joinTerms([[u[0], V(L1)], [u[1], ''], [u[2], V(L1)], [u[3], '']]))}`, 1, ANS(C(joinTerms([[u[0] + u[2], V(L1)], [u[1] + u[3], '']])), 'B1')));
    check.push({ kind: 'alg', q: [[u[0], V(L1)], [u[1], ''], [u[2], V(L1)], [u[3], '']], ans: [[u[0] + u[2], L1], [u[1] + u[3], '']] });
  } else {
    const kinds = r.sample(['n*ax2', 'ax*bx2', 'ax3*bx5', 'ax2/n', 'ax3/bx', 'ax5/bx2', 'two'], 3);
    for (const k of kinds) {
      const v = r.choice(['x', 'y', 'a', 'p']), X = V(v);
      let qh, ah, val;
      if (k === 'n*ax2') { const n = r.randint(2, 9), a = r.randint(2, 9), e = r.randint(2, 4); qh = `${n} × ${a}${X}${sup(e)}`; ah = `${n * a}${X}${sup(e)}`; }
      else if (k === 'ax*bx2') { const a = r.randint(2, 9), b = r.randint(2, 9), e = r.randint(2, 3); qh = `${a}${X} × ${b}${X}${sup(e)}`; ah = `${a * b}${X}${sup(e + 1)}`; }
      else if (k === 'ax3*bx5') { const a = r.randint(2, 7), b = r.randint(2, 7), e = r.randint(2, 6), f = r.randint(2, 6); qh = `${a}${X}${sup(e)} × ${b}${X}${sup(f)}`; ah = `${a * b}${X}${sup(e + f)}`; }
      else if (k === 'ax2/n') { const n = r.randint(2, 6), a = n * r.randint(2, 6), e = r.randint(2, 4); qh = `${a}${X}${sup(e)} ÷ ${n}`; ah = `${a / n}${X}${sup(e)}`; }
      else if (k === 'ax3/bx') { const b = r.randint(2, 6), a = b * r.randint(2, 6), e = r.randint(2, 4); qh = `${a}${X}${sup(e)} ÷ ${b}${X}`; ah = `${a / b}${X}${sup(e - 1)}`; }
      else if (k === 'ax5/bx2') { const b = r.randint(2, 6), a = b * r.randint(2, 6), f = r.randint(2, 3), e = f + r.randint(1, 4); qh = r.random() < 0.5 ? `${a}${X}${sup(e)} ÷ ${b}${X}${sup(f)}` : F(`${a}${X}${sup(e)}`, `${b}${X}${sup(f)}`); ah = `${a / b}${X}${sup(e - f)}`; }
      else { const a = r.randint(2, 7), b = r.randint(2, 7); const [p1, p2] = r.sample(['a', 'b', 'x', 'y'], 2).sort(); qh = `${a}${V(p1)}${V(p2)} × ${b}${V(p1)}`; ah = `${a * b}${V(p1)}${sup(2)}${V(p2)}`; }
      parts.push(P(`Simplify ${C(qh)}`, 1, ANS(C(ah), 'B1')));
      check.push({ kind: 'algmul', q: qh, ans: ah });
    }
  }
  const q = Q('simplify', '', parts, { cols: level === 1 ? 1 : 3 });
  q.check = check;
  return q;
}

/* ---------- expand and factorise
   level 1: (a) expand a(bx ± c), (b) factorise fully, two terms
   level 2: (a) expand and simplify a(bx + c) + d(ex + f), (b) factorise fully, three terms (or x² + kx) */
function expandFactorise(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  const v = r.choice(['x', 'y', 'a', 'n']), X = V(v);
  if (level === 1) {
    const a = r.randint(2, 9), b = r.randint(1, 9), c = nz(r, -9, 9);
    parts.push(P(`Expand ${C(`${a}(${lin(b, c, v)})`)}`, 1, ANS(C(lin(a * b, a * c, v)), 'B1')));
    check.push({ kind: 'expand', a, b, c, got: [a * b, a * c] });
    let h, p, q; for (;;) { h = r.choice([4, 6, 8, 9, 10, 12, 14, 15]); p = r.randint(2, 7); q = nz(r, -7, 7); if (gcd(p, Math.abs(q)) === 1 && Math.abs(q) !== 1 || (gcd(p, Math.abs(q)) === 1 && r.random() < 0.3)) break; }
    parts.push(P(`Factorise fully ${C(lin(h * p, h * q, v))}`, 2, W(ANS(C(`${h}(${lin(p, q, v)})`), 'B2'), `<div class="wl"><span class="tag" style="margin:0">B1 for a partial factorisation, e.g. ${gcdPart(h)}(${lin(p * h / gcdPart(h), q * h / gcdPart(h), v)})</span></div>`)));
    check.push({ kind: 'fact', h, p, q });
  } else {
    const a = r.randint(2, 6), b = r.randint(1, 5), c = nz(r, -8, 8), d = r.randint(2, 6), e = r.randint(1, 5), f = nz(r, -8, 8);
    const X1 = a * b + d * e, K = a * c + d * f;
    parts.push(P(`Expand and simplify ${C(`${a}(${lin(b, c, v)}) + ${d}(${lin(e, f, v)})`)}`, 2, W(L(`= ${lin(a * b, a * c, v)} + ${lin(d * e, d * f, v)}`, 'M1'), ANS(`= ${lin(X1, K, v)}`, 'A1'))));
    check.push({ kind: 'expand2', got: [X1, K], want: [a * b + d * e, a * c + d * f] });
    if (r.random() < 0.75) {
      const [p1, p2] = r.sample(['a', 'b', 'c', 'x', 'y'], 2).sort();
      let h, s; for (;;) { h = r.randint(2, 8); s = [r.randint(1, 6), nz(r, -6, 6), nz(r, -9, 9)]; if (gcd(gcd(s[0], Math.abs(s[1])), Math.abs(s[2])) === 1) break; }
      const expr = joinTerms([[h * s[0], V(p1)], [h * s[1], V(p2)], [h * s[2], '']]);
      parts.push(P(`Factorise fully ${C(expr)}`, 2, ANS(C(`${h}(${joinTerms([[s[0], V(p1)], [s[1], V(p2)], [s[2], '']])})`), 'B2')));
      check.push({ kind: 'fact3', h, s });
    } else {
      const k = nz(r, -9, 9);
      parts.push(P(`Factorise ${C(`${X}${sup(2)} ${k < 0 ? M : '+'} ${Math.abs(k)}${X}`)}`, 1, ANS(C(`${X}(${lin(1, k, v)})`), 'B1')));
      check.push({ kind: 'fact', h: 1, p: 1, q: k });
    }
  }
  const q = Q('expand_factorise', '', parts, { cols: 1 });
  q.check = check;
  return q;
}
function gcdPart(h) { const f = range(2, h - 1).filter(x => h % x === 0); return f.length ? f[0] : 1; }


/* ---------- fixed question 3: (a) order of operations, (b) expand OR factorise fully */
function opsAlg(r, opts = {}) {
  const level = +(opts.level || 1);
  const it = opsItem(r, level);
  const pa = P(`Work out ${C(it.q)}`, 2, W(...it.lines.map((s0, i) => L(`= ${s0}`, i === 0 ? 'M1' : '')), ANS(`= ${negTxt(it.ans)}`, 'A1')));
  const ef = expandFactorise(r, { level: 1 }), pb = ef.parts[r.random() < 0.5 ? 0 : 1];
  const q = Q('ops_alg', '', [pa, pb], { cols: 2 });
  q.check = [{ kind: 'ops', raw: it.raw, lines: it.lines, ans: it.ans }];
  return q;
}

/* ---------- substitution
   level 1: linear terms with a double negative; level 2: also 3a² (or a negative squared) */
function substitution(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  const [p, q] = r.sample(['a', 'b', 'c', 'x', 'y', 'p', 'q'], 2).sort();
  const pv = r.randint(2, 9), qv = -r.randint(2, 9);
  const given = `${V(p)} = ${pv} and ${V(q)} = ${negTxt(qv)}`;
  { const A = r.randint(2, 9), B = r.randint(2, 9), op = r.choice(['-', '+']);
    const val = op === '-' ? A * pv - B * qv : A * pv + B * qv;
    const qh = `${A}${V(p)} ${op === '-' ? M : '+'} ${B}${V(q)}`;
    const l1 = `${A} × ${pv} ${op === '-' ? M : '+'} ${B} × ${negTxt(qv)}`, l2 = `${A * pv} ${op === '-' ? M : '+'} ${negTxt(B * qv)}`;
    parts.push(P(`${C(qh)}`, 2, W(L(`= ${l1}`, 'M1'), L(`= ${l2}`), ANS(`= ${negTxt(val)}`, 'A1'))));
    check.push({ kind: 'num', what: 'sub1', got: val, want: op === '-' ? A * pv - B * qv : A * pv + B * qv }); }
  if (level === 1) {
    const A = r.randint(2, 6), k = nz(r, -12, 12), val = A * qv + k;
    parts.push(P(C(`${A}${V(q)} ${k < 0 ? M : '+'} ${Math.abs(k)}`), 1, W(L(`= ${A} × ${negTxt(qv)} ${k < 0 ? M : '+'} ${Math.abs(k)}`), ANS(`= ${negTxt(val)}`, 'B1'))));
    check.push({ kind: 'num', what: 'sub2', got: val, want: A * qv + k });
  } else if (r.random() < 0.6) {
    const A = r.randint(2, 5), val = A * pv * pv;
    parts.push(P(C(`${A}${V(p)}${sup(2)}`), 2, W(L(`= ${A} × ${pv}${sup(2)}`, 'M1'), L(`= ${A} × ${pv * pv}`), ANS(`= ${val}`, 'A1'))));
    check.push({ kind: 'num', what: 'sub3', got: val, want: A * pv ** 2 });
  } else {
    const k = r.randint(1, 20), val = qv * qv + k;
    parts.push(P(C(`${V(q)}${sup(2)} + ${k}`), 2, W(L(`= ${negTxt(qv)}${sup(2)} + ${k}`, 'M1'), L(`= ${qv * qv} + ${k}`), ANS(`= ${val}`, 'A1'))));
    check.push({ kind: 'num', what: 'sub4', got: val, want: qv ** 2 + k });
  }
  const q2 = Q('substitution', `Find the value of each expression when ${given}.`, parts, { cols: 2 });
  q2.check = check;
  return q2;
}

/* ---------- sequences
   level 1: next two terms and the term-to-term rule; level 2: next term and the nth term (hard) */
function sequences(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  let a, d, terms, kind = 'add';
  if (level === 1 && r.random() < 0.2) { kind = 'mul'; a = r.randint(1, 5); d = r.choice([2, 3]); terms = [0, 1, 2, 3].map(i => a * d ** i); }
  else { for (;;) { a = r.randint(-10, 30); d = nz(r, -9, 12); if (level === 2 && d < 0 && r.random() < 0.7) continue; terms = range(0, 3).map(i => a + i * d); if (Math.abs(d) >= 2 && terms.some(t => t !== 0)) break; } }
  const shown = terms.slice(0, level === 1 ? 4 : 4), nxt = kind === 'mul' ? [terms[3] * d, terms[3] * d * d] : [a + 4 * d, a + 5 * d];
  const stem = `Here are the first four terms of a sequence:${`<div class="calc" style="margin-top:1mm">${shown.map(negTxt).join(', &nbsp;')}, &nbsp;…</div>`}`;
  if (level === 1) {
    parts.push(P('Write down the next two terms.', 1, ANS(`${negTxt(nxt[0])}, ${negTxt(nxt[1])}`, 'B1')));
    const rule = kind === 'mul' ? `multiply by ${d}` : d > 0 ? `add ${d}` : `subtract ${-d}`;
    parts.push(P('Write down the term-to-term rule.', 1, ANS(rule, 'B1')));
  } else {
    parts.push(P('Write down the next term.', 1, ANS(negTxt(nxt[0]), 'B1')));
    const c = a - d;
    parts.push(P(`Find an expression for the ${V('n')}th term.`, 2, W(L(`goes up in ${d}s → ${d}${V('n')}`, 'M1'), ANS(lin(d, c, 'n'), 'A1'))));
    check.push({ kind: 'nth', d, c, terms });
  }
  check.push({ kind: 'seq', terms: terms.concat(nxt), mode: kind, d });
  const q = Q('sequences', stem, parts, { cols: 2 });
  q.check = check;
  return q;
}

/* ---------- formulae [calculator]: a letter formula and a word formula */
function formulae(r) {
  const R1 = (a, b, dp) => +(r.randint(a * 10 ** dp, b * 10 ** dp) / 10 ** dp).toFixed(dp);
  const parts = [], check = [];
  const letter = r.choice([
    () => { const u = R1(2, 20, 1), a = R1(1, 9, 1), t = r.randint(2, 12); return [`${V('v')} = ${V('u')} + ${V('a')}${V('t')}`, `${V('v')} when ${V('u')} = ${u}, ${V('a')} = ${a} and ${V('t')} = ${t}`, `${V('v')} = ${u} + ${a} × ${t}`, +(u + a * t).toFixed(4)]; },
    () => { const b = R1(3, 20, 1), h = R1(2, 15, 1); return [`${V('A')} = ${F(1, 2)}${V('b')}${V('h')}`, `${V('A')} when ${V('b')} = ${b} and ${V('h')} = ${h}`, `${V('A')} = ${F(1, 2)} × ${b} × ${h}`, +(b * h / 2).toFixed(4)]; },
    () => { const l = R1(3, 25, 1), w = R1(2, 15, 1); return [`${V('P')} = 2${V('l')} + 2${V('w')}`, `${V('P')} when ${V('l')} = ${l} and ${V('w')} = ${w}`, `${V('P')} = 2 × ${l} + 2 × ${w}`, +(2 * l + 2 * w).toFixed(4)]; },
    () => { const d = R1(20, 300, 1), t = R1(1, 6, 1); let s = d / t; return [`${V('s')} = ${F(V('d'), V('t'))}`, `${V('s')} when ${V('d')} = ${d} and ${V('t')} = ${t}. Give your answer correct to 1 decimal place`, `${V('s')} = ${d} ÷ ${t} = ${+s.toPrecision(8)}…`, +s.toFixed(1)]; },
  ])();
  parts.push(P(`The formula ${C(letter[0])} is used in science. Work out ${letter[1]}.`, 2, W(L(letter[2], 'M1'), ANS(`${letter[0].split(' = ')[0]} = ${letter[3]}`, 'A1'))));
  check.push({ kind: 'formula', got: letter[3] });
  const word = r.choice([
    () => { const f = r.randint(25, 60), ph = r.randint(15, 45), h = R1(1, 6, 1); return [`A plumber charges £${f} plus £${ph} for every hour she works.`, `Work out the cost of a job that takes ${h} hours.`, `${f} + ${ph} × ${h}`, `£${(f + ph * h).toFixed(2)}`, f + ph * h]; },
    () => { const pk = r.randint(35, 50), extra = r.choice([20, 25, 30]), w = R1(3, 9, 1); return [`To cook a chicken, allow ${pk} minutes for every kilogram, plus ${extra} minutes.`, `Work out the cooking time, in minutes, for a chicken that weighs ${w} kg.`, `${pk} × ${w} + ${extra}`, `${+(pk * w + extra).toFixed(2)} minutes`, pk * w + extra]; },
    () => { const base = R1(2, 4, 2), pm = R1(1, 3, 2), m = r.randint(2, 15); return [`A taxi fare is £${base.toFixed(2)} plus £${pm.toFixed(2)} for every mile.`, `Work out the fare for a journey of ${m} miles.`, `${base.toFixed(2)} + ${pm.toFixed(2)} × ${m} = ${+(base + pm * m).toFixed(4)}`, `£${(base + pm * m).toFixed(2)}`, Math.round((base + pm * m) * 100) / 100]; },
  ])();
  parts.push(P(`${word[0]} ${word[1]}`, 2, W(L(word[2], 'M1'), ANS(word[3], 'A1'))));
  check.push({ kind: 'formula', got: word[4] });
  const q = Q('formulae', '', parts, { calc: true, cols: 1 });
  q.check = check;
  return q;
}

/* ---------- straight-line graphs: (a) complete the table of values, (b) draw the graph */
function lineGrid(xs, ys, m, c, withLine) {
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  let ymin = Math.min(0, ...ys), ymax = Math.max(0, ...ys);
  ymin = Math.floor(ymin) - 1; ymax = Math.ceil(ymax) + 1;
  const u = 21, pad = 26, W2 = (xmax - xmin + 2) * u, H2 = (ymax - ymin) * u;
  const X = x => pad + (x - xmin + 1) * u, Y = y => pad / 2 + (ymax - y) * u;
  let g = '';
  for (let x = xmin - 1; x <= xmax + 1; x++) g += `<line x1="${X(x)}" y1="${Y(ymax)}" x2="${X(x)}" y2="${Y(ymin)}" stroke="#c9ccdc" stroke-width="0.6"/>`;
  for (let y = ymin; y <= ymax; y++) g += `<line x1="${X(xmin - 1)}" y1="${Y(y)}" x2="${X(xmax + 1)}" y2="${Y(y)}" stroke="#c9ccdc" stroke-width="0.6"/>`;
  g += `<line x1="${X(xmin - 1)}" y1="${Y(0)}" x2="${X(xmax + 1)}" y2="${Y(0)}" stroke="#000237" stroke-width="1.2"/><line x1="${X(0)}" y1="${Y(ymax)}" x2="${X(0)}" y2="${Y(ymin)}" stroke="#000237" stroke-width="1.2"/>`;
  for (let x = xmin - 1; x <= xmax + 1; x++) if (x) g += `<text x="${X(x)}" y="${Y(0) + 11}" font-size="10" text-anchor="middle" fill="#000237">${x < 0 ? '−' + -x : x}</text>`;
  for (let y = ymin; y <= ymax; y++) if (y) g += `<text x="${X(0) - 4}" y="${Y(y) + 3}" font-size="10" text-anchor="end" fill="#000237">${y < 0 ? '−' + -y : y}</text>`;
  g += `<text x="${X(xmax + 1) + 4}" y="${Y(0) + 3}" font-size="10" font-style="italic" fill="#000237">x</text><text x="${X(0) + 3}" y="${Y(ymax) - 3}" font-size="10" font-style="italic" fill="#000237">y</text>`;
  if (withLine) {                                            // the line runs right to the edges of the grid
    const gx0 = xmin - 1, gx1 = xmax + 1, f = x => m * x + c;
    let ends = [];
    for (const x of [gx0, gx1]) if (f(x) >= ymin && f(x) <= ymax) ends.push([x, f(x)]);
    for (const y of [ymin, ymax]) { const x = (y - c) / m; if (x > gx0 && x < gx1) ends.push([x, y]); }
    ends.sort((a, b) => a[0] - b[0]);
    const [p0, p1] = [ends[0], ends[ends.length - 1]];
    g += `<line x1="${X(p0[0])}" y1="${Y(p0[1])}" x2="${X(p1[0])}" y2="${Y(p1[1])}" stroke="#dc143c" stroke-width="1.6"/>`;
    xs.forEach((x, i) => { g += `<g stroke="#dc143c" stroke-width="1.3"><line x1="${X(x) - 3}" y1="${Y(ys[i]) - 3}" x2="${X(x) + 3}" y2="${Y(ys[i]) + 3}"/><line x1="${X(x) - 3}" y1="${Y(ys[i]) + 3}" x2="${X(x) + 3}" y2="${Y(ys[i]) - 3}"/></g>`; });
  }
  return `<svg class="grid" width="${W2 + pad * 1.5}" height="${H2 + pad}" viewBox="0 0 ${W2 + pad * 1.5} ${H2 + pad}" font-family="Literata">${g}</svg>`;
}
function valueTable(xs, ys, shown, ans) {
  const cell = (i) => shown.includes(i) ? negTxt(ys[i]) : ans ? `<span class="hand">${negTxt(ys[i])}</span>` : '';
  return `<table class="vt"><tr><th>${V('x')}</th>${xs.map(x => `<td>${negTxt(x)}</td>`).join('')}</tr><tr><th>${V('y')}</th>${xs.map((x, i) => `<td>${cell(i)}</td>`).join('')}</tr></table>`;
}
function lineGraphs(r) {
  let m, c; for (;;) { m = r.choice([1, 2, 2, 3, -1, -2]); c = r.randint(-3, 4); if (!(m === 1 && c === 0)) break; }
  const xs = [0, 1, 2, 3], ys = xs.map(x => m * x + c);
  const shown = r.sample(range(0, xs.length - 1), 1);
  const eq = `${V('y')} = ${lin(m, c, 'x')}`;
  const p1 = `Complete the table of values for ${C(eq)}.${valueTable(xs, ys, shown, false)}`;
  const p1a = `Complete the table of values for ${C(eq)}.${valueTable(xs, ys, shown, true)}`;
  const p2 = `On the grid, draw the graph of ${C(eq)}.<div class="dia">${lineGrid(xs, ys, m, c, false)}</div>`;
  const p2a = `On the grid, draw the graph of ${C(eq)}.<div class="dia">${lineGrid(xs, ys, m, c, true)}</div>`;
  const q = Q('line_graphs', '', [{ p: p1, pa: p1a, m: 2, work: TAGS('B2 (B1 for 2 correct)') }, { p: p2, pa: p2a, m: 2, work: TAGS('M1 plots, A1 straight line') }], { cols: 2 });
  q.check = [{ kind: 'line', m, c, xs, ys }];
  return q;
}


/* ================================================================ Block D: Shape and measure */
const INK8 = '#000237', FILL = '#E8F8FF', RED = '#dc143c';
const st = (x, y, t, o = {}) => svgText(x, y, t, o);
const deg = v => `${v}°`;

/* ---------- area and perimeter
   level 1: compound (L-shape) area or perimeter, rectangle with a missing side
   level 2: triangle, parallelogram or trapezium */
function rtrapSvg(a, b, h) {                     // right-angled trapezium: left side vertical, top a, bottom b, height h
  const S = 150 / Math.max(b, h * 2.2), pb = b * S, pa = a * S, ph = Math.min(Math.max(h * S, 44), 84), ox = 34, oy = 18;
  const sq = (x, y, dx, dy) => `<polyline points="${x + dx},${y} ${x + dx},${y + dy} ${x},${y + dy}" fill="none" stroke="${INK8}" stroke-width="1"/>`;
  return `<svg class="dia" viewBox="0 0 ${ox + pb + 34} ${oy + ph + 26}" width="${ox + pb + 34}" height="${oy + ph + 26}">
    <polygon points="${ox},${oy} ${ox + pa},${oy} ${ox + pb},${oy + ph} ${ox},${oy + ph}" fill="${FILL}" stroke="${INK8}" stroke-width="1.6"/>
    ${sq(ox, oy, 8, 8)}${sq(ox, oy + ph - 8, 8, 8).replace(/points="([^"]+)"/, `points="${ox},${oy + ph - 8} ${ox + 8},${oy + ph - 8} ${ox + 8},${oy + ph}"`)}
    ${st(ox + pa / 2, oy - 5, `${a} cm`)}${st(ox + pb / 2, oy + ph + 17, `${b} cm`)}${st(ox - 5, oy + ph / 2 + 4, `${h} cm`, { anchor: 'end' })}</svg>`;
}
function trapSvg(a, b, h) {
  const S = 150 / Math.max(b, h * 2.2), pb = b * S, pa = a * S, ph = Math.min(Math.max(h * S, 44), 80), ox = 24, oy = 18, off = (pb - pa) * 0.35;
  const tl = ox + off;
  return `<svg class="dia" viewBox="0 0 ${ox + pb + 60} ${oy + ph + 26}" width="${ox + pb + 60}" height="${oy + ph + 26}">
    <polygon points="${tl},${oy} ${tl + pa},${oy} ${ox + pb},${oy + ph} ${ox},${oy + ph}" fill="${FILL}" stroke="${INK8}" stroke-width="1.6"/>
    <line x1="${tl}" y1="${oy}" x2="${tl}" y2="${oy + ph}" stroke="${INK8}" stroke-width="1.1" stroke-dasharray="4 3"/>
    <polyline points="${tl},${oy + ph - 8} ${tl + 8},${oy + ph - 8} ${tl + 8},${oy + ph}" fill="none" stroke="${INK8}" stroke-width="1"/>
    ${st(tl + pa / 2, oy - 5, `${a} cm`)}${st(ox + pb / 2, oy + ph + 17, `${b} cm`)}${st(tl + 6, oy + ph / 2 + 4, `${h} cm`, { anchor: 'start' })}</svg>`;
}
function areaPerim8(r, opts = {}) {
  const level = +(opts.level || 1);
  const style = r.choice(level === 1 ? ['larea', 'lperim', 'rectmiss'] : ['tri', 'para', 'trap', 'trap']);
  let stem, svg, work, m, ans;
  if (style === 'larea' || style === 'lperim') {
    let OW, OH, w, h; for (;;) { OW = r.randint(7, 18); OH = r.randint(5, 14); w = r.randint(2, OW - 3); h = r.randint(2, OH - 3); if (OW * OH < 240) break; }
    svg = lShapeSvg(OW, OH, w, h, { W: 1, H: 1, top: 1, rightLow: 1 });
    if (style === 'lperim') {
      ans = 2 * (OW + OH); m = 3; stem = 'The diagram shows a shape made from rectangles. Work out the perimeter of the shape.';
      work = W(L(`missing sides: ${OW} ${M} ${OW - w} = ${w}, &nbsp;${OH} ${M} ${OH - h} = ${h}`, 'M1'), L(`${OW} + ${OH} + ${OW - w} + ${OH - h} + ${w} + ${h}`, 'M1'), ANS(`= ${ans} cm`, 'A1'));
    } else {
      const a1 = (OW - w) * OH, a2 = w * (OH - h); ans = a1 + a2; m = 3; stem = 'The diagram shows a shape made from rectangles. Work out the area of the shape.';
      work = W(L(`${OW - w} × ${OH} = ${a1}`, 'M1'), L(`${w} × ${OH - h} = ${a2}`, 'M1'), ANS(`${a1} + ${a2} = ${ans} cm²`, 'A1'));
      assert(ans === OW * OH - w * h);
    }
  } else if (style === 'rectmiss') {
    const Wd = r.randint(3, 9), Ln = r.randint(Wd + 2, 15), A = Wd * Ln;
    svg = rectSvg(Ln, Wd, { W: `${Wd} cm`, inside: `Area = ${A} cm²` });
    ans = 2 * (Ln + Wd); m = 3; stem = `The rectangle has an area of ${A} cm² and a width of ${Wd} cm. Work out its perimeter.`;
    work = W(L(`length = ${A} ÷ ${Wd} = ${Ln} cm`, 'M1'), L(`${Ln} + ${Wd} + ${Ln} + ${Wd}`, 'M1'), ANS(`= ${ans} cm`, 'A1'));
  } else if (style === 'trap') {                 // right-angled trapezium: split into a rectangle and a triangle
    let a, b, h; for (;;) { a = r.randint(3, 12); b = a + r.randint(2, 8); h = r.randint(3, 10); if (((b - a) * h) % 2 === 0) break; }
    const rect = a * h, tri = (b - a) * h / 2; ans = rect + tri; m = 3; svg = rtrapSvg(a, b, h); stem = 'The diagram shows a trapezium. Work out its area.';
    work = W(L(`rectangle: ${a} × ${h} = ${rect}`, 'M1'), L(`triangle: ${F(1, 2)} × ${b - a} × ${h} = ${tri}`, 'M1'), ANS(`${rect} + ${tri} = ${ans} cm²`, 'A1'));
    assert(ans === (a + b) * h / 2);
  } else {
    let b = r.randint(4, 15), hgt = r.randint(3, 11); if (style === 'tri' && (b * hgt) % 2) b++;
    ans = style === 'tri' ? b * hgt / 2 : b * hgt; m = 2; svg = triSvg(b, hgt, style);
    stem = `Work out the area of this ${style === 'tri' ? 'triangle' : 'parallelogram'}.`;
    work = style === 'tri' ? W(L(`${F(1, 2)} × ${b} × ${hgt}`, 'M1'), ANS(`= ${ans} cm²`, 'A1')) : W(L(`${b} × ${hgt}`, 'M1'), ANS(`= ${ans} cm²`, 'A1'));
  }
  const q = Q('area_perimeter', '', [P(withDia(stem, svg), m, work)], { cols: 1 });
  q.check = [{ kind: 'num', what: style, got: ans, want: ans }];
  return q;
}

/* ---------- circles and semicircles [calculator] */
function circleSvg(rLab, useD, semi) {
  const R = 52, cx = 66, cy = semi ? 64 : 62, H = semi ? 86 : 126;
  const shape = semi ? `<path d="M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy} Z" fill="${FILL}" stroke="${INK8}" stroke-width="1.6"/>`
                     : `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${FILL}" stroke="${INK8}" stroke-width="1.6"/>`;
  const line = useD || semi ? `<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${INK8}" stroke-width="1.3"/>` : `<line x1="${cx}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke="${INK8}" stroke-width="1.3"/>`;
  const lab = st(useD || semi ? cx : cx + R / 2, semi ? cy + 16 : cy - 6, rLab, { size: 12 });
  return `<svg class="dia" viewBox="0 0 132 ${H}" width="132" height="${H}">${shape}${line}<circle cx="${cx}" cy="${cy}" r="2" fill="${INK8}"/>${lab}</svg>`;
}
function circles(r, opts = {}) {
  const level = +(opts.level || 1);
  const parts = [], check = [];
  if (level === 1) {
    const useD = r.random() < 0.5, n = r.randint(3, 20), rad = useD ? n / 2 : n, unit = r.choice(['cm', 'cm', 'm', 'mm']);
    const svg = circleSvg(`${n} ${unit}`, useD, false);
    const C = Math.PI * 2 * rad, A = Math.PI * rad * rad;
    parts.push(P(withDia(`The circle has a ${useD ? 'diameter' : 'radius'} of ${n} ${unit}. Work out the circumference of the circle. Give your answer correct to 1 decimal place.`, svg), 2,
      W(L(`${useD ? `π × ${n}` : `2 × π × ${n}`} = ${+C.toPrecision(7)}…`, 'M1'), ANS(`${C.toFixed(1)} ${unit}`, 'A1'))));
    parts.push(P(`Work out the area of the circle. Give your answer correct to 1 decimal place.`, 2,
      W(L(`π × ${+rad}${sup(2)} = ${+A.toPrecision(7)}…`, 'M1'), ANS(`${A.toFixed(1)} ${unit}${sup(2)}`, 'A1'))));
    check.push({ kind: 'num', what: 'C', got: +C.toFixed(1), want: Math.round(2 * Math.PI * rad * 10) / 10 }, { kind: 'num', what: 'A', got: +A.toFixed(1), want: Math.round(Math.PI * rad * rad * 10) / 10 });
  } else {
    const d = r.randint(4, 20) * (r.random() < 0.3 ? 1 : 1), rad = d / 2, unit = 'cm';
    const svg = circleSvg(`${d} ${unit}`, true, true);
    const A = Math.PI * rad * rad / 2, Pm = Math.PI * d / 2 + d;
    parts.push(P(withDia(`The diagram shows a semicircle with diameter ${d} cm. Work out the area of the semicircle. Give your answer correct to 1 decimal place.`, svg), 2,
      W(L(`π × ${rad}${sup(2)} ÷ 2 = ${+A.toPrecision(7)}…`, 'M1'), ANS(`${A.toFixed(1)} cm${sup(2)}`, 'A1'))));
    parts.push(P(`Work out the perimeter of the semicircle. Give your answer correct to 1 decimal place.`, 3,
      W(L(`curved part: π × ${d} ÷ 2 = ${+(Math.PI * d / 2).toPrecision(7)}…`, 'M1'), L(`${+(Math.PI * d / 2).toPrecision(7)}… + ${d} = ${+Pm.toPrecision(7)}…`, 'M1'), ANS(`${Pm.toFixed(1)} cm`, 'A1'))));
    check.push({ kind: 'num', what: 'semiA', got: +A.toFixed(1), want: Math.round(Math.PI * rad * rad / 2 * 10) / 10 }, { kind: 'num', what: 'semiP', got: +Pm.toFixed(1), want: Math.round((Math.PI * d / 2 + d) * 10) / 10 });
  }
  const q = Q('circles', '', parts, { calc: true, cols: 1 });
  q.check = check;
  return q;
}

/* ---------- volume and nets
   level 1: (a) volume of a cuboid, (b) name the solid made from a net; level 2: (a) volume, (b) surface area */
function netSvg(kind) {
  const s = 26, line = `fill="${FILL}" stroke="${INK8}" stroke-width="1.4"`;
  const sq = (x, y) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" ${line}/>`;
  if (kind === 'cube') { const o = 8; return `<svg class="dia" viewBox="0 0 ${4 * s + 2 * o} ${3 * s + 2 * o}" width="${4 * s + 2 * o}" height="${3 * s + 2 * o}">${[0, 1, 2, 3].map(i => sq(o + i * s, o + s)).join('')}${sq(o + s, o)}${sq(o + s, o + 2 * s)}</svg>`; }
  if (kind === 'pyramid') { const o = 8, c = o + s * 1.2, x0 = c, y0 = c; const tri = (pts) => `<polygon points="${pts}" ${line}/>`;
    return `<svg class="dia" viewBox="0 0 ${s * 3.4 + 2 * o} ${s * 3.4 + 2 * o}" width="${s * 3.4 + 2 * o}" height="${s * 3.4 + 2 * o}">${sq(x0, y0)}${tri(`${x0},${y0} ${x0 + s},${y0} ${x0 + s / 2},${y0 - s * 1.1}`)}${tri(`${x0},${y0 + s} ${x0 + s},${y0 + s} ${x0 + s / 2},${y0 + s * 2.1}`)}${tri(`${x0},${y0} ${x0},${y0 + s} ${x0 - s * 1.1},${y0 + s / 2}`)}${tri(`${x0 + s},${y0} ${x0 + s},${y0 + s} ${x0 + s * 2.1},${y0 + s / 2}`)}</svg>`; }
  // triangular prism: three rectangles in a row with a triangle on the top and bottom of the middle one
  const o = 8, w = s * 1.4, y0 = o + s * 0.9; const rect = (x) => `<rect x="${x}" y="${y0}" width="${w}" height="${s * 1.6}" ${line}/>`;
  const xm = o + w;
  return `<svg class="dia" viewBox="0 0 ${3 * w + 2 * o} ${s * 3.4 + 2 * o}" width="${3 * w + 2 * o}" height="${s * 3.4 + 2 * o}">${rect(o)}${rect(xm)}${rect(o + 2 * w)}<polygon points="${xm},${y0} ${xm + w},${y0} ${xm + w / 2},${y0 - s * 0.85}" ${line}/><polygon points="${xm},${y0 + s * 1.6} ${xm + w},${y0 + s * 1.6} ${xm + w / 2},${y0 + s * 2.45}" ${line}/></svg>`;
}

/* isometric dotted grid with an optional cuboid a × b × c drawn on it (1 cm per grid unit) */
function isoSvg(a, b, c, draw) {
  const sU = 22, dx = sU * Math.cos(Math.PI / 6), dy = sU, cols = 13, rows = 9;
  const W0 = (cols - 1) * dx + 24, H0 = (rows - 1) * dy + dy / 2 + 24;
  const dot = (i, j) => [12 + i * dx, 12 + j * dy + (i % 2 ? dy / 2 : 0)];
  let g = '';
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const [x, y] = dot(i, j); g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.4" fill="#8a8fa8"/>`; }
  if (draw) {
    const i0 = Math.max(b + 1, Math.floor((cols - 1 - a + b) / 2)), j0 = rows - 2;    // bottom-front corner
    const [ox, oy] = dot(i0, j0);
    const Pt = (u, v, w) => [ox + (u - v) * dx, oy - (u + v) * dy / 2 - w * dy];
    const ln = (p1, p2) => `<line x1="${p1[0].toFixed(1)}" y1="${p1[1].toFixed(1)}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="${RED}" stroke-width="2" stroke-linecap="round"/>`;
    const O = Pt(0, 0, 0), B1 = Pt(a, 0, 0), B2 = Pt(0, b, 0), T0 = Pt(0, 0, c), T1 = Pt(a, 0, c), T2 = Pt(0, b, c), T3 = Pt(a, b, c);
    g += [ln(O, B1), ln(O, B2), ln(O, T0), ln(B1, T1), ln(B2, T2), ln(T0, T1), ln(T0, T2), ln(T1, T3), ln(T2, T3)].join('');
  }
  return `<svg class="dia" viewBox="0 0 ${W0.toFixed(0)} ${H0.toFixed(0)}" width="${W0.toFixed(0)}" height="${H0.toFixed(0)}">${g}</svg>`;
}
function volumeNets(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  if (level === 3) {                             // draw a cuboid on an isometric grid, then volume and/or surface area
    const a = r.randint(2, 5), b = r.randint(1, 3), c = r.randint(1, 4), V1 = a * b * c, S1 = 2 * (a * b + a * c + b * c);
    parts.push({ p: `On the isometric grid, draw a cuboid that measures ${a} cm by ${b} cm by ${c} cm. The dots are 1 cm apart.<div class="dia">${isoSvg(a, b, c, false)}</div>`,
      pa: `On the isometric grid, draw a cuboid that measures ${a} cm by ${b} cm by ${c} cm. The dots are 1 cm apart.<div class="dia">${isoSvg(a, b, c, true)}</div>`, m: 2, work: TAGS('B2 (B1 for a cuboid with two correct dimensions)') });
    const which = r.choice(['vol', 'sa', 'both']);
    if (which !== 'sa') parts.push(P('Work out the volume of the cuboid.', 2, W(L(`volume = ${a} × ${b} × ${c}`, 'M1'), ANS(`= ${V1} cm${sup(3)}`, 'A1'))));
    if (which !== 'vol') parts.push(P('Work out the surface area of the cuboid.', 3, W(L(`${a} × ${b} = ${a * b}, &nbsp;${a} × ${c} = ${a * c}, &nbsp;${b} × ${c} = ${b * c}`, 'M1'), L(`2 × (${a * b} + ${a * c} + ${b * c})`, 'M1'), ANS(`= ${S1} cm${sup(2)}`, 'A1'))));
    const q3 = Q('volume_nets', '', parts, { cols: 1 });
    q3.check = [{ kind: 'num', what: 'isoV', got: V1, want: a * b * c }, { kind: 'num', what: 'isoS', got: S1, want: 2 * (a * b + a * c + b * c) }];
    return q3;
  }
  const l = r.randint(3, 12), w = r.randint(2, 8), h = r.randint(2, 9), V0 = l * w * h;
  parts.push(P(withDia('The diagram shows a cuboid. Work out the volume of the cuboid.', cuboidSvg(l, w, h)), 2, W(L(`${l} × ${w} × ${h}`, 'M1'), ANS(`= ${V0} cm${sup(3)}`, 'A1'))));
  check.push({ kind: 'num', what: 'vol', got: V0, want: l * w * h });
  if (level === 1) {
    const [kind, name] = r.choice([['cube', 'cube'], ['pyramid', 'square-based pyramid'], ['prism', 'triangular prism']]);
    parts.push(P(withDia('Write down the name of the solid that can be made from this net.', netSvg(kind)), 1, ANS(name, 'B1')));
  } else {
    const sa = 2 * (l * w + l * h + w * h);
    parts.push(P('Work out the surface area of the cuboid.', 3, W(L(`${l} × ${w} = ${l * w}, &nbsp;${l} × ${h} = ${l * h}, &nbsp;${w} × ${h} = ${w * h}`, 'M1'), L(`2 × (${l * w} + ${l * h} + ${w * h})`, 'M1'), ANS(`= ${sa} cm${sup(2)}`, 'A1'))));
    check.push({ kind: 'num', what: 'sa', got: sa, want: 2 * (l * w + l * h + w * h) });
  }
  const q = Q('volume_nets', '', parts, { cols: 1 });
  q.check = check;
  return q;
}

/* ---------- angles, always from a drawn diagram */
function parallelSvg(a, kind) {                   // two parallel lines cut by a transversal; a = acute angle the transversal makes
  const W0 = 230, H0 = 130, y1 = 38, y2 = 96, t = 1 / Math.tan(a * Math.PI / 180), xc = 115;
  const xA = xc + (64 - y1) * t, xB = xc + (64 - y2) * t;    // crossing points
  const xt = xc + (64 - 6) * t, xb = xc + (64 - 124) * t;
  const arrows = (y) => `<path d="M${196} ${y - 4} L${204} ${y} L${196} ${y + 4}" fill="none" stroke="${INK8}" stroke-width="1.3"/>`;
  let p = `<svg class="dia" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}"><line x1="10" y1="${y1}" x2="220" y2="${y1}" stroke="${INK8}" stroke-width="1.6"/><line x1="10" y1="${y2}" x2="220" y2="${y2}" stroke="${INK8}" stroke-width="1.6"/>${arrows(y1)}${arrows(y2)}
    <line x1="${xt}" y1="6" x2="${xb}" y2="124" stroke="${INK8}" stroke-width="1.6"/>`;
  // given angle: above the top line, on the right of the transversal (angle between east and the transversal going up)
  p += arcLabel(xA, y1, 180, 180 + a, 18, deg(a), 32);                                 // given: below the top line, left of the transversal (between the lines)
  if (kind === 'corresponding') p += arcLabel(xB, y2, 180, 180 + a, 18, 'x', 30);        // same position at the bottom line
  else if (kind === 'alternate') p += arcLabel(xB, y2, 0, a, 18, 'x', 30);              // above the bottom line, right of the transversal
  else p += arcLabel(xB, y2, a, 180, 18, 'x', 30);                                       // co-interior: above the bottom line, left of the transversal
  return p + '</svg>';
}

/* angle chains on parallel lines. Positions at each crossing (transversal going up to the right, acute angle a):
   0 = above line, right (a)   1 = above line, left (180 − a)   2 = below line, left (a)   3 = below line, right (180 − a)
   top crossing = 'T', bottom crossing = 'B'. Interior angles: T2, T3, B0, B1. */
const POS_ARC = a => [[0, a], [a, 180], [180, 180 + a], [180 + a, 360]];
function chainSvg(a, marks) {                   // marks: [[crossing, pos, label]]
  const W0 = 240, H0 = 140, y1 = 42, y2 = 102, t = 1 / Math.tan(a * Math.PI / 180), xc = 110;
  const xs = { T: xc + (72 - y1) * t, B: xc + (72 - y2) * t }, ys = { T: y1, B: y2 };
  const xt = xc + (72 - 6) * t, xb = xc + (72 - 134) * t;
  const arrows = (y, n) => n === 1 ? `<path d="M206 ${y - 4} L214 ${y} L206 ${y + 4}" fill="none" stroke="${INK8}" stroke-width="1.3"/>` : `<path d="M202 ${y - 4} L210 ${y} L202 ${y + 4} M208 ${y - 4} L216 ${y} L208 ${y + 4}" fill="none" stroke="${INK8}" stroke-width="1.3"/>`;
  let p = `<svg class="dia" viewBox="0 0 ${W0} ${H0}" width="${W0}" height="${H0}"><line x1="10" y1="${y1}" x2="230" y2="${y1}" stroke="${INK8}" stroke-width="1.6"/><line x1="10" y1="${y2}" x2="230" y2="${y2}" stroke="${INK8}" stroke-width="1.6"/>${arrows(y1, 1)}${arrows(y2, 1)}
    <line x1="${xt}" y1="6" x2="${xb}" y2="134" stroke="${INK8}" stroke-width="1.6"/>`;
  for (const [cr, pos, lab] of marks) { const [a1, a2] = POS_ARC(a)[pos]; const big = a2 - a1 > 90; p += arcLabel(xs[cr], ys[cr], a1, a2, big ? 13 : 18, lab, big ? 26 : 31); }
  return p + '</svg>';
}
function angleChain(r) {
  const a = r.randint(40, 75), val = (p) => (p % 2 === 0 ? a : 180 - a);
  const interior = (cr, p) => (cr === 'T' ? p >= 2 : p <= 1);
  for (;;) {
    const g = [r.choice(['T', 'B']), r.randint(0, 3)], yv = [g[0], r.randint(0, 3)];
    if (yv[1] === g[1]) continue;
    const other = g[0] === 'T' ? 'B' : 'T', xv = [other, r.randint(0, 3)];
    // step 1 at the same crossing: vertically opposite (positions differ by 2) or straight line (adjacent)
    const d = Math.abs(yv[1] - g[1]), rel1 = d === 2 ? 'vertically opposite angles are equal' : 'angles on a straight line add to 180°';
    // step 2 across the lines: corresponding (same position), alternate, co-interior — both angles interior for alternate/co-interior
    let rel2;
    if (xv[1] === yv[1]) rel2 = 'corresponding angles are equal';
    else if (interior(...yv) && interior(...xv)) { const sameSide = (yv[1] === 2 && xv[1] === 1) || (yv[1] === 3 && xv[1] === 0) || (yv[1] === 1 && xv[1] === 2) || (yv[1] === 0 && xv[1] === 3); const alt = (yv[1] === 2 && xv[1] === 0) || (yv[1] === 3 && xv[1] === 1) || (yv[1] === 0 && xv[1] === 2) || (yv[1] === 1 && xv[1] === 3); rel2 = sameSide ? 'co-interior angles add to 180°' : alt ? 'alternate angles are equal' : null; }
    if (!rel2) continue;
    const gv = val(g[1]), y = val(yv[1]), x = val(xv[1]);
    const directGX = xv[1] === g[1];        // avoid chains where x follows straight from the given angle
    if (directGX) continue;
    assert(rel1.startsWith('vert') ? y === gv : y === 180 - gv);
    assert(rel2.startsWith('co-') ? x === 180 - y : x === y);
    const l1 = `<i>y</i> = ${rel1.startsWith('vert') ? `${gv}°` : `180 ${M} ${gv} = ${y}°`} (${rel1})`;
    const l2 = `<i>x</i> = ${rel2.startsWith('co-') ? `180 ${M} ${y} = ${x}°` : `${x}°`} (${rel2})`;
    return { svg: chainSvg(a, [[g[0], g[1], deg(gv)], [yv[0], yv[1], 'y'], [xv[0], xv[1], 'x']]), x, y, l1, l2 };
  }
}
function angles8(r) {
  const style = r.choice(['line', 'point', 'tri', 'iso', 'vert', 'parallel', 'chain', 'chain']);
  let stem, svg, work, m = 2, ans;
  if (style === 'line') {
    const a = r.randint(25, 80), b = r.randint(25, 150 - a), x = 180 - a - b;
    svg = raysSvg([0, 180, a, a + x], [[0, a, deg(a)], [a, a + x, 'x'], [a + x, 180, deg(b)]], 214, 106, 107, 82, 74, [[180, 'A'], [0, 'B']]);
    stem = 'AB is a straight line. Work out the size of angle <i>x</i>.'; ans = x; work = W(L(`180 ${M} ${a} ${M} ${b}`, 'M1'), ANS(`<i>x</i> = ${x}°`, 'A1'));
  } else if (style === 'point') {
    let a, b; for (;;) { a = r.randint(60, 160); b = r.randint(60, 160); const x0 = 360 - a - b; if (x0 >= 50 && Math.abs(x0 - 180) > 15 && Math.abs(a + b - 180) > 15) break; }
    const x = 360 - a - b, s0 = r.randint(0, 40);
    svg = raysSvg([s0, s0 + a, s0 + a + b], [[s0, s0 + a, deg(a)], [s0 + a, s0 + a + b, deg(b)], [s0 + a + b, s0 + 360, 'x']], 190, 128, 95, 64, 54);
    stem = 'Work out the size of angle <i>x</i>.'; ans = x; work = W(L(`360 ${M} ${a} ${M} ${b}`, 'M1'), ANS(`<i>x</i> = ${x}°`, 'A1'));
  } else if (style === 'tri') {
    let A, B; for (;;) { A = r.randint(35, 85); B = r.randint(35, 85); if (180 - A - B >= 25) break; }
    ans = 180 - A - B; svg = triangleAnglesSvg(A, B, [deg(A), deg(B), 'x'], false);
    stem = 'Work out the size of angle <i>x</i>.'; work = W(L(`180 ${M} ${A} ${M} ${B}`, 'M1'), ANS(`<i>x</i> = ${ans}°`, 'A1'));
  } else if (style === 'iso') {
    const giveTop = r.random() < 0.5; let base, top;
    if (giveTop) { top = r.randint(10, 50) * 2; base = (180 - top) / 2; } else { base = r.randint(40, 75); top = 180 - 2 * base; }
    svg = triangleAnglesSvg(base, base, giveTop ? ['x', '', deg(top)] : [deg(base), '', 'x'], true);
    stem = 'The triangle is isosceles. Work out the size of angle <i>x</i>.'; m = 3; ans = giveTop ? base : top;
    work = giveTop ? W(L(`180 ${M} ${top} = ${180 - top}`, 'M1'), L(`${180 - top} ÷ 2`, 'M1'), ANS(`<i>x</i> = ${base}°`, 'A1')) : W(L(`${base} + ${base} = ${2 * base}`, 'M1'), L(`180 ${M} ${2 * base}`, 'M1'), ANS(`<i>x</i> = ${top}°`, 'A1'));
  } else if (style === 'vert') {
    const a = r.randint(30, 75), t = r.randint(0, 20);
    svg = raysSvg([t, t + 180, t + a, t + a + 180], [[t, t + a, deg(a)], [t + 180, t + 180 + a, 'x'], [t + a, t + 180, 'y']], 190, 128, 95, 64, 56);
    stem = 'Two straight lines cross. Work out the sizes of angles <i>x</i> and <i>y</i>.'; m = 2; ans = a;
    work = W(L(`<i>x</i> = ${a}° (vertically opposite)`, 'B1'), ANS(`<i>y</i> = 180 ${M} ${a} = ${180 - a}°`, 'B1'));
  } else if (style === 'parallel') {
    const a = r.randint(40, 75), kind = r.choice(['corresponding', 'alternate', 'cointerior']);
    svg = parallelSvg(a, kind); ans = kind === 'cointerior' ? 180 - a : a;
    stem = 'The diagram shows two parallel lines. Work out the size of angle <i>x</i>.';
    work = kind === 'cointerior' ? W(L(`180 ${M} ${a} (co-interior angles add to 180°)`, 'M1'), ANS(`<i>x</i> = ${ans}°`, 'A1')) : W(L(`${kind} angles are equal`, 'M1'), ANS(`<i>x</i> = ${ans}°`, 'A1'));
  } else {                                       // a chain: one fact at a crossing (X or straight line), then a Z, F or C fact
    const c = angleChain(r); svg = c.svg; ans = c.x; m = 3;
    stem = 'The diagram shows two parallel lines. Work out the sizes of angles <i>x</i> and <i>y</i>. Give a reason for each answer.';
    work = W(L(c.l1, 'M1'), L(c.l2, 'M1 A1'));
  }
  const q = Q('angles', '', [P(withDia(stem, svg), m, work)], { cols: 1 });
  q.check = [{ kind: 'num', what: style, got: ans, want: ans }];
  return q;
}

/* ---------- polygon angles: worded (regular polygons) or a list of angles */
const POLY = [[5, 'pentagon'], [6, 'hexagon'], [8, 'octagon'], [9, 'nonagon'], [10, 'decagon'], [12, 'dodecagon']];
function polygonAngles(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  const [n, name] = r.choice(POLY), ext = 360 / n, int = 180 - ext;
  if (!Number.isInteger(ext)) return polygonAngles(r, opts);
  parts.push(P(`Work out the size of each exterior angle of a regular ${name}.`, 2, W(L(`360 ÷ ${n}`, 'M1'), ANS(`= ${ext}°`, 'A1'))));
  parts.push(P(`Work out the size of each interior angle of a regular ${name}.`, 1, ANS(`180 ${M} ${ext} = ${int}°`, 'B1')));
  check.push({ kind: 'num', what: 'ext', got: ext * n, want: 360 });
  if (level === 2) {
    const n2 = r.choice([9, 10, 12, 15, 18, 20, 24, 30, 36]), e2 = 360 / n2;
    if (r.random() < 0.5) { parts.push(P(`Each exterior angle of a regular polygon is ${e2}°. How many sides does the polygon have?`, 2, W(L(`360 ÷ ${e2}`, 'M1'), ANS(`= ${n2} sides`, 'A1')))); }
    else { parts.push(P(`Each interior angle of a regular polygon is ${180 - e2}°. How many sides does the polygon have?`, 3, W(L(`exterior angle = 180 ${M} ${180 - e2} = ${e2}°`, 'M1'), L(`360 ÷ ${e2}`, 'M1'), ANS(`= ${n2} sides`, 'A1')))); }
    check.push({ kind: 'num', what: 'sides', got: n2 * e2, want: 360 });
  }
  const q = Q('polygon_angles', '', parts, { cols: 1 });
  q.check = check;
  return q;
}

/* ---------- coordinate grid drawing (transformations, coordinates) */
function gridSvg(R, items, opt = {}) {          // R: half-range (−R..R); items: {pts, fill, stroke, label, dash, closed}
  const u = opt.u || 17, pad = 14, N = 2 * R, Wd = N * u + 2 * pad;
  const X = x => pad + (x + R) * u, Y = y => pad + (R - y) * u;
  let g = '';
  for (let i = -R; i <= R; i++) { g += `<line x1="${X(i)}" y1="${Y(R)}" x2="${X(i)}" y2="${Y(-R)}" stroke="#c9ccdc" stroke-width="0.6"/><line x1="${X(-R)}" y1="${Y(i)}" x2="${X(R)}" y2="${Y(i)}" stroke="#c9ccdc" stroke-width="0.6"/>`; }
  g += `<line x1="${X(-R)}" y1="${Y(0)}" x2="${X(R)}" y2="${Y(0)}" stroke="${INK8}" stroke-width="1.2"/><line x1="${X(0)}" y1="${Y(R)}" x2="${X(0)}" y2="${Y(-R)}" stroke="${INK8}" stroke-width="1.2"/>`;
  for (let i = -R; i <= R; i++) if (i) { g += `<text x="${X(i)}" y="${Y(0) + 10}" font-size="7.5" text-anchor="middle" fill="${INK8}" font-family="Literata">${i < 0 ? '−' + -i : i}</text><text x="${X(0) - 3}" y="${Y(i) + 2.5}" font-size="7.5" text-anchor="end" fill="${INK8}" font-family="Literata">${i < 0 ? '−' + -i : i}</text>`; }
  g += `<text x="${X(R) + 3}" y="${Y(0) + 3}" font-size="9" font-style="italic" fill="${INK8}" font-family="Literata">x</text><text x="${X(0) + 3}" y="${Y(R) - 3}" font-size="9" font-style="italic" fill="${INK8}" font-family="Literata">y</text>`;
  for (const it of items) {
    if (it.line) { const [[x1, y1], [x2, y2]] = it.line; g += `<line x1="${X(x1)}" y1="${Y(y1)}" x2="${X(x2)}" y2="${Y(y2)}" stroke="${it.stroke || INK8}" stroke-width="1.6" ${it.dash ? 'stroke-dasharray="5 3"' : ''}/>${it.label ? `<text x="${X(it.lx)}" y="${Y(it.ly)}" font-size="9" fill="${INK8}" font-family="Literata" font-style="italic">${it.label}</text>` : ''}`; continue; }
    if (it.point) { const [x, y] = it.point; g += `<g stroke="${it.stroke || INK8}" stroke-width="1.4"><line x1="${X(x) - 3.5}" y1="${Y(y) - 3.5}" x2="${X(x) + 3.5}" y2="${Y(y) + 3.5}"/><line x1="${X(x) - 3.5}" y1="${Y(y) + 3.5}" x2="${X(x) + 3.5}" y2="${Y(y) - 3.5}"/></g><text x="${X(x) + 5}" y="${Y(y) - 4}" font-size="10" font-weight="700" fill="${it.stroke || INK8}" font-family="Literata">${it.label}</text>`; continue; }
    const pts = it.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ');
    g += `<polygon points="${pts}" fill="${it.fill || 'none'}" fill-opacity="${it.fop || 1}" stroke="${it.stroke || INK8}" stroke-width="1.6"/>`;
    if (it.label) { const cx = it.pts.reduce((a, p) => a + p[0], 0) / it.pts.length, cy = it.pts.reduce((a, p) => a + p[1], 0) / it.pts.length; g += `<text x="${X(cx)}" y="${Y(cy) + 4}" font-size="11" font-weight="700" text-anchor="middle" fill="${it.stroke || INK8}" font-family="Literata">${it.label}</text>`; }
  }
  return `<svg class="dia grid" viewBox="0 0 ${Wd + 8} ${Wd}" width="${Wd + 8}" height="${Wd}">${g}</svg>`;
}

/* ---------- transformations
   level 1: draw the image (reflect in a line, rotate about a point, translate); level 2: describe fully the single transformation */
const SHAPES = [[[0, 0], [2, 0], [0, 3]], [[0, 0], [2, 0], [2, 1], [1, 1], [1, 3], [0, 3]], [[0, 0], [3, 0], [3, 1], [1, 1], [1, 2], [0, 2]], [[0, 0], [1, 0], [1, 1], [3, 1], [3, 2], [0, 2]], [[0, 0], [3, 0], [0, 2]]];
function transformations(r, opts = {}) {
  const level = +(opts.level || 1), R = 6;
  for (let tries = 0; tries < 400; tries++) {
    const base = r.choice(SHAPES), ox = r.randint(-5, 3), oy = r.randint(-5, 3);
    const A = base.map(([x, y]) => [x + ox, y + oy]);
    const t = r.choice(['refl-x', 'refl-y', 'refl-axis', 'rot', 'rot', 'trans']);
    let B, desc, mirror = null, how, marksDesc = 2;
    if (t === 'refl-x') { const a = r.randint(-2, 2); B = A.map(([x, y]) => [2 * a - x, y]); mirror = { line: [[a, -R], [a, R]], dash: true, label: `x = ${a < 0 ? '−' + -a : a}`, lx: a + 0.2, ly: R - 0.6 }; how = `Reflect shape A in the line <i>x</i> = ${negTxt(a)}.`; desc = `reflection in the line <i>x</i> = ${negTxt(a)}`; }
    else if (t === 'refl-y') { const b = r.randint(-2, 2); B = A.map(([x, y]) => [x, 2 * b - y]); mirror = { line: [[-R, b], [R, b]], dash: true, label: `y = ${b < 0 ? '−' + -b : b}`, lx: R - 1.8, ly: b + 0.3 }; how = `Reflect shape A in the line <i>y</i> = ${negTxt(b)}.`; desc = `reflection in the line <i>y</i> = ${negTxt(b)}`; }
    else if (t === 'refl-axis') { const yaxis = r.random() < 0.5; B = A.map(([x, y]) => yaxis ? [-x, y] : [x, -y]); how = `Reflect shape A in the ${yaxis ? '<i>y</i>' : '<i>x</i>'}-axis.`; desc = `reflection in the ${yaxis ? '<i>y</i>' : '<i>x</i>'}-axis`; }
    else if (t === 'rot') {
      const ang = r.choice([90, 90, 180]), cw = r.random() < 0.5, [p, q] = r.random() < 0.6 ? [0, 0] : [r.randint(-2, 2), r.randint(-2, 2)];
      B = A.map(([x, y]) => { const dx = x - p, dy = y - q; if (ang === 180) return [p - dx, q - dy]; return cw ? [p + dy, q - dx] : [p - dy, q + dx]; });
      const dir = ang === 180 ? '' : cw ? ' clockwise' : ' anticlockwise';
      how = `Rotate shape A ${ang}°${dir} about the point (${negTxt(p)}, ${negTxt(q)}).`; desc = `rotation ${ang}°${dir} about (${negTxt(p)}, ${negTxt(q)})`; marksDesc = 3;
    } else { const dx = nz(r, -6, 6), dy = nz(r, -6, 6); B = A.map(([x, y]) => [x + dx, y + dy]); const w = `${Math.abs(dx)} square${Math.abs(dx) > 1 ? 's' : ''} ${dx > 0 ? 'right' : 'left'} and ${Math.abs(dy)} square${Math.abs(dy) > 1 ? 's' : ''} ${dy > 0 ? 'up' : 'down'}`; how = `Translate shape A ${w}.`; desc = `translation ${w}`; }
    const inside = P0 => P0.every(([x, y]) => x >= -R && x <= R && y >= -R && y <= R);
    if (!inside(B)) continue;
    const overlap = A.every(([x, y], i) => x === B[i][0] && y === B[i][1]); if (overlap) continue;
    const items = [{ pts: A, fill: FILL, label: 'A' }];
    if (level === 1) {
      const qItems = mirror ? items.concat([mirror]) : items;
      const p = `${how} Label the image B.<div class="dia">${gridSvg(R, qItems)}</div>`;
      const pa = `${how} Label the image B.<div class="dia">${gridSvg(R, qItems.concat([{ pts: B, stroke: RED, label: 'B' }]))}</div>`;
      const qq = Q('transformations', '', [{ p, pa, m: 2, work: TAGS('B2 (B1 for a correct size and orientation in the wrong place)') }], { cols: 1 });
      qq.check = [{ kind: 'inside', B }]; return qq;
    }
    const p = `Describe fully the single transformation that maps shape A onto shape B.<div class="dia">${gridSvg(R, items.concat([{ pts: B, fill: '#FFF1F4', label: 'B' }]))}</div>`;
    const qq = Q('transformations', '', [P(p, marksDesc, ANS(desc, marksDesc === 3 ? 'B3' : 'B2'))], { cols: 1 });
    qq.check = [{ kind: 'inside', B }]; return qq;
  }
  throw new Error('transformations');
}

/* ---------- coordinates and symmetry */
const SYM = [['square', 4, 4], ['rectangle', 2, 2], ['regular hexagon', 6, 6], ['equilateral triangle', 3, 3], ['parallelogram', 0, 2], ['rhombus', 2, 2], ['kite', 1, 1], ['isosceles trapezium', 1, 1], ['regular pentagon', 5, 5]];
function coordsSym(r) {
  const R = 5;
  let x1, x2, y1, y2; for (;;) { x1 = r.randint(-5, 2); x2 = x1 + r.randint(2, 5); y1 = r.randint(-5, 2); y2 = y1 + r.randint(2, 4); if (x2 <= 5 && y2 <= 5 && x1 && y1 && x2 && y2) break; }
  const corners = [[x1, y1], [x2, y1], [x2, y2], [x1, y2]], miss = r.randint(0, 3), shown = corners.filter((_, i) => i !== miss), labs = ['A', 'B', 'C'];
  const D = corners[miss];
  const items = shown.map((p, i) => ({ point: p, label: labs[i] }));
  const parts = [];
  parts.push({ p: `Write down the coordinates of point A.`, m: 1, work: ANS(`(${negTxt(shown[0][0])}, ${negTxt(shown[0][1])})`, 'B1') });
  parts.push({ p: `A, B and C are three corners of a rectangle. Write down the coordinates of the fourth corner, D.`, m: 1, work: ANS(`D(${negTxt(D[0])}, ${negTxt(D[1])})`, 'B1') });
  const [nm, lines, rot] = r.choice(SYM);
  parts.push({ p: `For ${/^[aeiou]/.test(nm) ? 'an' : 'a'} ${nm}, write down (i) the number of lines of symmetry, (ii) the order of rotational symmetry.`, m: 2, work: W(ANS(`(i) ${lines}`, 'B1'), ANS(`(ii) ${rot === 0 ? 1 : rot}`, 'B1')) });
  const svg = `<div class="dia">${gridSvg(R, items)}</div>`, svgA = `<div class="dia">${gridSvg(R, items.concat([{ point: D, label: 'D', stroke: RED }]))}</div>`;
  const q = Q('coords_symmetry', `The grid shows the points A, B and C.${svg}`, parts, { cols: 1, stemA: `The grid shows the points A, B and C.${svgA}` });
  q.check = [{ kind: 'rect', corners, D }];
  return q;
}

/* ---------- metric units: 1-mark parts */
function metric(r) {
  const pool = [
    () => { const v = r.randint(12, 99) / 10; return [`${v} km`, 'm', `${+(v * 1000).toFixed(3)} m`]; },
    () => { const v = r.randint(105, 4950); return [`${v} g`, 'kg', `${+(v / 1000).toFixed(3)} kg`]; },
    () => { const v = r.randint(12, 95) / 10; return [`${v} cm`, 'mm', `${+(v * 10).toFixed(3)} mm`]; },
    () => { const v = r.randint(150, 4750); return [`${v} ml`, 'litres', `${+(v / 1000).toFixed(3)} litres`]; },
    () => { const v = r.randint(105, 999) / 100; return [`${v} m`, 'cm', `${+(v * 100).toFixed(3)} cm`]; },
    () => { const v = r.randint(25, 950); return [`${v} cm`, 'm', `${+(v / 100).toFixed(3)} m`]; },
    () => { const v = r.randint(12, 85) / 10; return [`${v} kg`, 'g', `${+(v * 1000).toFixed(3)} g`]; },
    () => { const v = r.randint(1250, 9800); return [`${v} m`, 'km', `${+(v / 1000).toFixed(3)} km`]; },
  ];
  const items = r.sample(pool, 3).map(f => f());
  const parts = items.map(([a, u, ans]) => P(`Change ${a} into ${u}.`, 1, ANS(ans, 'B1')));
  const q = Q('metric', '', parts, { cols: 3 });
  q.check = items.map(([a, u, ans]) => ({ kind: 'metric', a, u, ans }));
  return q;
}

/* ---------- time: durations, 12/24-hour clock */
const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const ampm = m => { const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return `${h % 12 === 0 ? 12 : h % 12}:${mm} ${h < 12 ? 'am' : 'pm'}`; };
const durTxt = d => `${Math.floor(d / 60) ? `${Math.floor(d / 60)} hour${Math.floor(d / 60) > 1 ? 's' : ''}` : ''}${d % 60 ? `${Math.floor(d / 60) ? ' ' : ''}${d % 60} minute${d % 60 > 1 ? 's' : ''}` : ''}`;
function time8(r) {
  const parts = [], check = [];
  const s0 = r.randint(6 * 12, 19 * 12) * 5, d = r.randint(7, 40) * 5 + r.choice([0, 0, 2, 3]);
  const e = s0 + d;
  const [what, verb] = r.choice([['A train', 'leaves'], ['A film', 'starts'], ['A coach', 'leaves']]);
  const endVerb = what === 'A film' ? 'finishes' : 'arrives';
  const nextH = Math.ceil(s0 / 60) * 60;
  const wl = [];
  if (nextH > s0 && nextH < e) { wl.push(L(`${hm(s0)} → ${hm(nextH)}: ${nextH - s0} minutes`, 'M1')); wl.push(L(`${hm(nextH)} → ${hm(e)}: ${durTxt(e - nextH)}`)); }
  else wl.push(L(`${hm(s0)} → ${hm(e)}`, 'M1'));
  parts.push(P(`${what} ${verb} at ${hm(s0)} and ${endVerb} at ${hm(e)}. How long does it take?`, 2, W(...wl, ANS(durTxt(d), 'A1'))));
  check.push({ kind: 'num', what: 'dur', got: e - s0, want: d });
  const t = r.randint(13 * 12, 23 * 12 - 1) * 5 + r.choice([0, 1, 2, 3, 4]);
  if (r.random() < 0.5) parts.push(P(`Write ${ampm(t)} as a 24-hour clock time.`, 1, ANS(hm(t), 'B1')));
  else parts.push(P(`Write ${hm(t)} as a 12-hour clock time.`, 1, ANS(ampm(t), 'B1')));
  const q = Q('time', '', parts, { cols: 1 });
  q.check = check;
  return q;
}

/* ---------- money and best buy [calculator] */
function money8(r) {
  const items = r.choice([['rolls', 'kitchen roll'], ['cans', 'cola'], ['bars', 'soap'], ['packs', 'crisps']]);
  let a, b, pa, pb; for (;;) { a = r.choice([4, 6, 8, 9, 10, 12]); b = r.choice([6, 10, 12, 15, 18, 20, 24]); if (a === b) continue; const ua = r.randint(18, 95), ub = ua + nz(r, -6, 6); pa = a * ua; pb = b * ub; if (ub > 0 && ua !== ub) break; }
  const ua = pa / a, ub = pb / b, better = ua < ub ? `${a}` : `${b}`;
  const p1 = P(`${items[1][0].toUpperCase() + items[1].slice(1)} is sold in packs of ${a} for ${gbp2(pa)} and packs of ${b} for ${gbp2(pb)}. Which pack is better value? You must show your working.`, 3,
    W(L(`${gbp2(pa)} ÷ ${a} = ${ua}p each`, 'M1'), L(`${gbp2(pb)} ÷ ${b} = ${ub}p each`, 'M1'), ANS(`the pack of ${better} is better value`, 'A1')));
  let n1, c1, n2, c2, tot; for (;;) { n1 = r.randint(2, 6); c1 = r.randint(85, 495); n2 = r.randint(2, 4); c2 = r.randint(120, 750); tot = n1 * c1 + n2 * c2; if (tot < 4900) break; }
  const note = [1000, 2000, 5000].find(x => x > tot);
  const p2 = P(`A teacher buys ${n1} notebooks at ${gbp2(c1)} each and ${n2} pens at ${gbp2(c2)} each. They pay with a £${note / 100} note. How much change should they get?`, 3,
    W(L(`${n1} × ${gbp2(c1)} + ${n2} × ${gbp2(c2)} = ${gbp2(tot)}`, 'M1'), L(`£${note / 100} ${M} ${gbp2(tot)}`, 'M1'), ANS(`= ${gbp2(note - tot)}`, 'A1')));
  const q = Q('money', '', [p1, p2], { calc: true, cols: 1 });
  q.check = [{ kind: 'num', what: 'best', got: Math.min(ua, ub), want: Math.min(pa / a, pb / b) }, { kind: 'num', what: 'change', got: note - tot, want: note - n1 * c1 - n2 * c2 }];
  return q;
}

/* ---------- speed, distance, time [calculator]
   level 1: whole-number times (find speed, distance or time)
   level 2: one with minutes only (common-sense check: 60 mph for 30 minutes is 30 miles), one with hours and 30 or 15 minutes
   working: the formula, then the numbers, then the answer */
const SDT_WHO = [['A runner', 'runs', 6, 12], ['A cyclist', 'rides', 10, 24], ['A car', 'travels', 30, 70], ['A train', 'travels', 50, 120], ['A coach', 'travels', 40, 60]];
function sdtPart(r, kind, tH, tTxt) {
  const unit = r.random() < 0.5 ? ['km', 'km/h'] : ['miles', 'mph'];
  const who = r.choice(SDT_WHO);
  let sp; for (;;) { sp = r.randint(who[2], who[3]); if (who[2] >= 30) sp = Math.round(sp / 5) * 5 || 5; if (Number.isInteger(sp * tH)) break; }
  const D = sp * tH, conv = tTxt.conv ? L(tTxt.conv) : '';
  const tShow = tTxt.hours;
  if (kind === 'speed') return { p: P(`${who[0]} ${who[1]} ${D} ${unit[0]} in ${tTxt.words}. Work out the average speed in ${unit[1]}.`, 2 + (conv ? 1 : 0), W(conv, L(`speed = distance ÷ time`), L(`= ${D} ÷ ${tShow}`, 'M1'), ANS(`= ${sp} ${unit[1]}`, 'A1'))), v: D / tH, want: sp };
  if (kind === 'dist') return { p: P(`${who[0]} ${who[1]} at an average speed of ${sp} ${unit[1]} for ${tTxt.words}. How far does the ${who[0].slice(2).toLowerCase()} go?`, 2 + (conv ? 1 : 0), W(conv, L(`distance = speed × time`), L(`= ${sp} × ${tShow}`, 'M1'), ANS(`= ${+D.toFixed(2)} ${unit[0]}`, 'A1'))), v: sp * tH, want: D };
  return { p: P(`${who[0]} ${who[1]} ${D} ${unit[0]} at an average speed of ${sp} ${unit[1]}. How long does the journey take?`, 2, W(L(`time = distance ÷ speed`), L(`= ${D} ÷ ${sp}`, 'M1'), ANS(`= ${tH} hour${tH > 1 ? 's' : ''}`, 'A1'))), v: D / sp, want: tH };
}
function speed8(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  if (level === 1) {
    const kinds = r.sample(['speed', 'dist', 'time'], 2);
    for (const k of kinds) { const h = r.randint(2, 5); const it = sdtPart(r, k, h, { words: `${h} hours`, hours: h }); parts.push(it.p); check.push({ kind: 'num', what: k, got: it.v, want: it.want }); }
  } else {
    const mm = r.choice([30, 30, 15, 20, 45]), th = { 15: 0.25, 30: 0.5, 45: 0.75, 20: 1 / 3 }[mm], thTxt = { 15: '0.25', 30: '0.5', 45: '0.75', 20: F(1, 3) }[mm];
    const it1 = sdtPart(r, r.random() < 0.7 ? 'dist' : 'speed', th, { words: `${mm} minutes`, hours: thTxt, conv: `${mm} minutes = ${thTxt} hours` });
    parts.push(it1.p); check.push({ kind: 'num', what: 'mins', got: it1.v, want: it1.want });
    const h = r.randint(1, 3), m2 = r.choice([30, 30, 15]), t2 = h + m2 / 60;
    const it2 = sdtPart(r, r.random() < 0.5 ? 'dist' : 'speed', t2, { words: `${h} hour${h > 1 ? 's' : ''} ${m2} minutes`, hours: String(t2), conv: `${h} hour${h > 1 ? 's' : ''} ${m2} minutes = ${t2} hours` });
    parts.push(it2.p); check.push({ kind: 'num', what: 'hm', got: it2.v, want: it2.want });
  }
  const q = Q('speed', '', parts, { calc: true, cols: 1 });
  q.check = check;
  return q;
}


/* ================================================================ Block E: Data */
/* ---------- averages
   level 1: a list (mode, median, mean, range); level 2: a frequency table (mean, mode, range) */
function averages(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  if (level === 1) {
    let xs, n; for (;;) { n = r.choice([7, 8, 9]); xs = range(1, n).map(() => r.randint(2, 20)); const cnt = {}; xs.forEach(x => cnt[x] = (cnt[x] || 0) + 1); const mx = Math.max(...Object.values(cnt)); const modes = Object.keys(cnt).filter(k => cnt[k] === mx); if (mx >= 2 && modes.length === 1 && xs.reduce((a, b) => a + b, 0) % n === 0) break; }
    const sorted = xs.slice().sort((a, b) => a - b), sum = xs.reduce((a, b) => a + b, 0), mean = sum / n;
    const med = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    const cnt = {}; xs.forEach(x => cnt[x] = (cnt[x] || 0) + 1); const mode = +Object.keys(cnt).find(k => cnt[k] === Math.max(...Object.values(cnt)));
    const pick = r.sample(['mode', 'median', 'range', 'mean'], 3).sort((a, b) => ['mode', 'median', 'range', 'mean'].indexOf(a) - ['mode', 'median', 'range', 'mean'].indexOf(b));
    for (const k of pick) {
      if (k === 'mode') parts.push(P('Write down the mode.', 1, ANS(String(mode), 'B1')));
      if (k === 'median') parts.push(P('Work out the median.', 2, W(L(sorted.join(', '), 'M1'), ANS(String(med), 'A1'))));
      if (k === 'range') parts.push(P('Work out the range.', 1, ANS(`${sorted[n - 1]} ${M} ${sorted[0]} = ${sorted[n - 1] - sorted[0]}`, 'B1')));
      if (k === 'mean') parts.push(P('Work out the mean.', 2, W(L(`${xs.join(' + ')} = ${sum}`, 'M1'), ANS(`${sum} ÷ ${n} = ${mean}`, 'A1'))));
    }
    check.push({ kind: 'num', what: 'mean', got: mean * n, want: sum });
    const q = Q('averages', `Here are ${n} numbers:<div class="calc" style="margin-top:1mm">${xs.join(', &nbsp;')}</div>`, parts, { cols: 3 });
    q.check = check; return q;
  }
  const [what, lab] = r.choice([['goals scored by a football team in each match', 'Goals'], ['number of pets owned by pupils in a class', 'Pets'], ['number of brothers and sisters of pupils in a class', 'Siblings']]);
  let vals, fr, tot, sum; for (;;) { vals = [0, 1, 2, 3, 4]; fr = vals.map(() => r.randint(1, 9)); tot = fr.reduce((a, b) => a + b, 0); sum = vals.reduce((a, v, i) => a + v * fr[i], 0); const mx = Math.max(...fr); if (fr.filter(f => f === mx).length === 1 && (sum * 10) % tot === 0 && tot >= 15 && tot <= 30) break; }
  const mean = sum / tot, mode = vals[fr.indexOf(Math.max(...fr))];
  const table = `<table class="vt ft"><tr><th>${lab}</th>${vals.map(v => `<td>${v}</td>`).join('')}</tr><tr><th>Frequency</th>${fr.map(f => `<td>${f}</td>`).join('')}</tr></table>`;
  parts.push(P('Write down the mode.', 1, ANS(String(mode), 'B1')));
  parts.push(P('Work out the mean.', 3, W(L(`${vals.map((v, i) => `${v} × ${fr[i]}`).join(' + ')} = ${sum}`, 'M1'), L(`${fr.join(' + ')} = ${tot}`, 'M1'), ANS(`${sum} ÷ ${tot} = ${mean}`, 'A1'))));
  check.push({ kind: 'num', what: 'fmean', got: mean * tot, want: sum });
  const q = Q('averages', `The table shows the ${what}.${table}`, parts, { cols: 1 });
  q.check = check; return q;
}

/* ---------- probability
   level 1: counters in a bag (P(colour), P(not colour), a probability word)
   level 2: a missing probability from a table, and listing outcomes of two spinners */
function probability(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  if (level === 1) {
    const cols = r.sample(['red', 'blue', 'green', 'yellow', 'white'], 3), ns = cols.map(() => r.randint(1, 9)), T = ns.reduce((a, b) => a + b, 0);
    const [i, j] = r.sample([0, 1, 2], 2);
    const pf = (n) => `${F(n, T)}${gcd(n, T) > 1 ? ` = ${show(new Fr(n, T))}` : ''}`;
    parts.push(P(`A counter is taken at random from the bag. Write down the probability that it is ${cols[i]}.`, 1, ANS(pf(ns[i]), 'B1')));
    parts.push(P(`Write down the probability that the counter is <b>not</b> ${cols[j]}.`, 1, ANS(pf(T - ns[j]), 'B1')));
    const rm = r.randint(0, 2), want = r.random() < 0.6 ? rm : r.choice([0, 1, 2].filter(x => x !== rm));
    const left = ns.map((n, m) => m === rm ? n - 1 : n), T2 = T - 1, nw = left[want];
    if (ns[rm] >= 2 && nw > 0) parts.push(P(`${r.choice(NAMES8)} takes a ${cols[rm]} counter out of the bag and does not put it back. A counter is then taken at random from the bag. Write down the probability that it is ${cols[want]}.`, 2,
      W(L(`${cols[want]} counters left: ${nw}, &nbsp;counters left: ${T2}`, 'M1'), ANS(`${F(nw, T2)}${gcd(nw, T2) > 1 ? ` = ${show(new Fr(nw, T2))}` : ''}`, 'A1'))));
    else parts.push(P(`2 more ${cols[want]} counters are added to the bag. A counter is then taken at random. Write down the probability that it is ${cols[want]}.`, 2,
      W(L(`${cols[want]} counters: ${ns[want] + 2}, &nbsp;counters: ${T + 2}`, 'M1'), ANS(`${F(ns[want] + 2, T + 2)}${gcd(ns[want] + 2, T + 2) > 1 ? ` = ${show(new Fr(ns[want] + 2, T + 2))}` : ''}`, 'A1'))));
    check.push({ kind: 'num', what: 'p', got: ns[i] / T, want: ns[i] / T });
    const stemCols = cols.map((c, m) => `${ns[m]} ${c}`);
    const q = Q('probability', `A bag contains ${stemCols[0]}, ${stemCols[1]} and ${stemCols[2]} counters.`, parts, { cols: 1 });
    q.check = check; return q;
  }
  const cols = r.sample(['red', 'blue', 'green', 'yellow'], 4); let ps; for (;;) { ps = cols.map(() => r.randint(1, 4) / 10); const s0 = +ps.slice(0, 3).reduce((a, b) => a + b, 0).toFixed(1); if (s0 < 1) { ps[3] = +(1 - s0).toFixed(1); break; } }
  const miss = r.randint(0, 3);
  const tab = `<table class="vt ft"><tr><th>Colour</th>${cols.map(c => `<td>${c}</td>`).join('')}</tr><tr><th>Probability</th>${ps.map((p, k) => `<td>${k === miss ? `<i>x</i>` : p}</td>`).join('')}</tr></table>`;
  const others = ps.filter((_, k) => k !== miss);
  parts.push(P(`A spinner is coloured red, blue, green and yellow. The table shows the probability of landing on each colour.${tab}Work out the value of <i>x</i>.`, 2,
    W(L(`${others.join(' + ')} = ${+(1 - ps[miss]).toFixed(1)}`, 'M1'), ANS(`<i>x</i> = 1 ${M} ${+(1 - ps[miss]).toFixed(1)} = ${ps[miss]}`, 'A1'))));
  check.push({ kind: 'num', what: 'sum1', got: +ps.reduce((a, b) => a + b, 0).toFixed(6), want: 1 });
  const A = r.randint(2, 4), B = r.randint(2, 4), target = r.randint(3, A + B - 1);
  const outs = []; for (let i = 1; i <= A; i++) for (let j = 1; j <= B; j++) outs.push([i, j]);
  const ways = outs.filter(([i, j]) => i + j === target).length;
  parts.push(P(`A fair spinner numbered 1 to ${A} and a fair spinner numbered 1 to ${B} are spun together. List all the possible outcomes, then find the probability that the two numbers add up to ${target}.`, 3,
    W(L(outs.map(([i, j]) => `(${i}, ${j})`).join(' '), 'M1'), L(`${ways} out of ${outs.length} outcomes add to ${target}`, 'M1'), ANS(`${F(ways, outs.length)}${gcd(ways, outs.length) > 1 ? ` = ${show(new Fr(ways, outs.length))}` : ''}`, 'A1'))));
  check.push({ kind: 'num', what: 'outs', got: outs.length, want: A * B });
  const q = Q('probability', '', parts, { cols: 1 });
  q.check = check; return q;
}

/* ---------- charts and tables
   level 1: read a bar chart; level 2: pie chart angles from a frequency table */
function barSvg(labels, vals, step) {
  const maxV = Math.ceil(Math.max(...vals) / step) * step + step, u = 130 / maxV, bw = 28, gap = 16, ox = 34, oy = 150;
  let g = '';
  for (let v = 0; v <= maxV; v += step) g += `<line x1="${ox}" y1="${oy - v * u}" x2="${ox + labels.length * (bw + gap) + gap}" y2="${oy - v * u}" stroke="#c9ccdc" stroke-width="0.7"/><text x="${ox - 4}" y="${oy - v * u + 3}" font-size="9" text-anchor="end" fill="${INK8}" font-family="Literata">${v}</text>`;
  labels.forEach((l, i) => { const x = ox + gap + i * (bw + gap); g += `<rect x="${x}" y="${oy - vals[i] * u}" width="${bw}" height="${vals[i] * u}" fill="${FILL}" stroke="${INK8}" stroke-width="1.3"/><text x="${x + bw / 2}" y="${oy + 12}" font-size="9" text-anchor="middle" fill="${INK8}" font-family="Literata">${l}</text>`; });
  g += `<line x1="${ox}" y1="${oy}" x2="${ox}" y2="${oy - maxV * u - 4}" stroke="${INK8}" stroke-width="1.2"/><line x1="${ox}" y1="${oy}" x2="${ox + labels.length * (bw + gap) + gap}" y2="${oy}" stroke="${INK8}" stroke-width="1.2"/>`;
  return `<svg class="dia" viewBox="0 0 ${ox + labels.length * (bw + gap) + gap + 10} ${oy + 22}" width="${ox + labels.length * (bw + gap) + gap + 10}" height="${oy + 22}">${g}</svg>`;
}
function charts(r, opts = {}) {
  const level = +(opts.level || 1), parts = [], check = [];
  if (level === 1) {
    const [thing, labels] = r.choice([['favourite fruit', ['Apple', 'Banana', 'Grape', 'Orange', 'Pear']], ['way of getting to school', ['Walk', 'Car', 'Bus', 'Bike', 'Train']], ['favourite sport', ['Football', 'Rugby', 'Hockey', 'Tennis', 'Cricket']]]);
    const step = r.choice([2, 2, 5]); let vals; for (;;) { vals = labels.map(() => r.randint(1, 9) * (step === 5 ? 5 : 2) / (step === 5 ? 1 : 1)); if (new Set(vals).size === 5) break; }
    const [i, j] = r.sample([0, 1, 2, 3, 4], 2).sort((a, b) => vals[b] - vals[a]);
    const tot = vals.reduce((a, b) => a + b, 0);
    parts.push(P(`How many more pupils chose ${labels[i]} than ${labels[j]}?`, 2, W(L(`${vals[i]} ${M} ${vals[j]}`, 'M1'), ANS(`= ${vals[i] - vals[j]}`, 'A1'))));
    parts.push(P('How many pupils were asked altogether?', 1, ANS(`${vals.join(' + ')} = ${tot}`, 'B1')));
    check.push({ kind: 'num', what: 'bar', got: tot, want: vals.reduce((a, b) => a + b, 0) });
    const q = Q('charts', `The bar chart shows the ${thing} of some pupils.<div class="dia">${barSvg(labels, vals, step)}</div>`, parts, { cols: 1 });
    q.check = check; return q;
  }
  const [thing, labels, extra] = r.choice([['how some pupils travel to school', ['Walk', 'Car', 'Bus', 'Bike'], 'train'], ['the favourite colours of some pupils', ['Red', 'Blue', 'Green', 'Purple'], 'orange'], ['the favourite pets of some pupils', ['Dog', 'Cat', 'Rabbit', 'Fish'], 'hamster'], ['the favourite sports of some pupils', ['Football', 'Rugby', 'Hockey', 'Tennis'], 'cricket']]);
  let T, angs; for (;;) {
    T = r.choice([24, 30, 36, 40, 45, 60, 72, 90, 120]); const per = 360 / T;
    angs = [r.choice([90, 90, 60, 120, 45, 180].filter(x => x % per === 0 && x < 200)) || 90];
    for (let k = 0; k < 2; k++) angs.push(per * r.randint(Math.ceil(45 / per), Math.floor(130 / per)));
    angs.push(360 - angs.reduce((a, b) => a + b, 0));
    if (angs[3] >= 45 && angs[3] <= 150 && angs.every(a => a % per === 0) && new Set(angs).size === 4) break;
  }
  const order = r.sample([0, 1, 2, 3], 4), A = order.map(k => angs[k]);      // shuffle sector order round the pie
  const unk = r.choice([0, 1, 2, 3].filter(k => A[k] !== 90)), easy = A.findIndex(a => a === 90 || a === 180 || a === 60 || a === 120 || a === 45);
  const read = easy >= 0 && easy !== unk ? easy : [0, 1, 2, 3].find(k => k !== unk);
  // draw the pie: from the top, clockwise
  const R0 = 80, cx = 96, cy = 90; let g = '', st0 = 0;
  const pt = (ang, rr) => [cx + rr * Math.sin(ang * Math.PI / 180), cy - rr * Math.cos(ang * Math.PI / 180)];
  A.forEach((a, k) => {
    const [x1, y1] = pt(st0, R0), [x2, y2] = pt(st0 + a, R0), large = a > 180 ? 1 : 0;
    g += `<path d="M${cx} ${cy} L${x1.toFixed(1)} ${y1.toFixed(1)} A${R0} ${R0} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z" fill="${FILL}" stroke="${INK8}" stroke-width="1.3"/>`;
    const [lx, ly] = pt(st0 + a / 2, R0 * 0.6), [ax, ay] = pt(st0 + a / 2, R0 * 0.2);
    g += `<text x="${lx.toFixed(1)}" y="${(ly - 2).toFixed(1)}" font-size="9.5" text-anchor="middle" fill="${INK8}" font-family="Literata">${labels[k]}</text>`;
    if (a === 90) { const p1 = pt(st0, 9), p2 = pt(st0 + 45, 12.7), p3 = pt(st0 + 90, 9); g += `<polyline points="${p1.join(',')} ${p2.join(',')} ${p3.join(',')}" fill="none" stroke="${INK8}" stroke-width="1"/>`; }
    else g += `<text x="${lx.toFixed(1)}" y="${(ly + 10).toFixed(1)}" font-size="9.5" text-anchor="middle" fill="${INK8}" font-family="Literata" ${k === unk ? 'font-style="italic"' : ''}>${k === unk ? 'x' : a + '°'}</text>`;
    st0 += a;
  });
  const pie = `<svg class="dia" viewBox="0 0 192 180" width="192" height="180">${g}</svg>`;
  const known = A.filter((_, k) => k !== unk);
  parts.push(P(`Work out the size of the angle <i>x</i>.`, 2, W(L(`${known.join(' + ')} = ${360 - A[unk]}`, 'M1'), ANS(`<i>x</i> = 360 ${M} ${360 - A[unk]} = ${A[unk]}°`, 'A1'))));
  const nRead = A[read] * T / 360, g1 = gcd(A[read], 360);
  parts.push(P(`How many pupils chose ${labels[read]}?`, 2, W(L(`${A[read] === 90 ? 'a right angle is ' : ''}${F(A[read], 360)}${g1 > 1 ? ` = ${F(A[read] / g1, 360 / g1)}` : ''} of the pie`, 'M1'), ANS(`${F(A[read] / g1, 360 / g1)} × ${T} = ${nRead}`, 'A1'))));
  const n3 = r.randint(1, Math.floor(T / 3)), ang3 = n3 * 360 / T;
  parts.push(P(`In another survey of ${T} pupils, ${n3} chose ${extra}. What angle would show this on a pie chart?`, 2, W(L(`${F(n3, T)} × 360`, 'M1'), ANS(`= ${ang3}°`, 'A1'))));
  check.push({ kind: 'num', what: 'pie', got: A.reduce((a, b) => a + b, 0), want: 360 }, { kind: 'num', what: 'read', got: nRead, want: Math.round(nRead) });
  const q = Q('charts', `${T} pupils were asked a question. The pie chart shows ${thing}.<div class="dia">${pie}</div>`, parts, { cols: 1 });
  q.check = check; return q;
}

/* ================================================================ registry */
const TOPICS8 = {
  decimals:  { name: 'Decimals', block: 'A', fn: decimals, variants: ['mul', 'sub', 'div'], levels: [1, 2] },
  fractions: { name: 'Fractions', block: 'A', fn: fractions, variants: ['addsub', 'muldiv', 'mixed'], levels: [1, 2] },
  order_ops: { name: 'Order of operations', block: 'A', fn: orderOps, levels: [1, 2, 3] },
  negatives: { name: 'Negatives', block: 'A', fn: negativesY8, levels: [1, 2] },
  percentages: { name: 'Percentages', block: 'B', fn: percentages, levels: [1, 2, 3] },
  ratio:     { name: 'Ratio', block: 'B', fn: ratio, levels: [1, 2] },
  fdp:       { name: 'Fractions of amounts and FDP', block: 'B', fn: fdp, levels: [1, 2] },
  pct_change: { name: 'Percentage change', block: 'B', fn: pctChange, levels: [1, 2] },
  hcf_lcm:   { name: 'Factors, primes, HCF and LCM', block: 'B', fn: hcfLcm, levels: [1, 2, 3] },
  use_fact:  { name: 'Use the fact that', block: 'B', fn: useFact, levels: [1] },
  round_est: { name: 'Rounding and estimation', block: 'B', fn: roundEst, levels: [1, 2] },
  calc_use:  { name: 'Use of calculator', block: 'B', fn: calcUse, levels: [1] },
  simplify:  { name: 'Simplify', block: 'C', fn: simplify, levels: [1, 2] },
  ops_alg:   { name: 'Order of operations; expand or factorise', block: 'A', fn: opsAlg, levels: [1, 2, 3] },
  expand_factorise: { name: 'Expand and factorise', block: 'C', fn: expandFactorise, levels: [1, 2] },
  substitution: { name: 'Substitution', block: 'C', fn: substitution, levels: [1, 2] },
  equations: { name: 'Equations', block: 'C', fn: equations, levels: [1, 2, 3, 4] },
  sequences: { name: 'Sequences', block: 'C', fn: sequences, levels: [1, 2] },
  line_graphs: { name: 'Straight-line graphs', block: 'C', fn: lineGraphs, levels: [1] },
  area_perimeter: { name: 'Area and perimeter', block: 'D', fn: areaPerim8, levels: [1, 2] },
  circles:   { name: 'Circles and semicircles', block: 'D', fn: circles, levels: [1, 2] },
  volume_nets: { name: 'Volume and nets', block: 'D', fn: volumeNets, levels: [1, 2, 3] },
  angles:    { name: 'Angles', block: 'D', fn: angles8, levels: [1] },
  polygon_angles: { name: 'Polygon angles', block: 'D', fn: polygonAngles, levels: [1, 2] },
  transformations: { name: 'Transformations', block: 'D', fn: transformations, levels: [1, 2] },
  coords_symmetry: { name: 'Coordinates and symmetry', block: 'D', fn: coordsSym, levels: [1] },
  metric:    { name: 'Metric units', block: 'D', fn: metric, levels: [1] },
  time:      { name: 'Time', block: 'D', fn: time8, levels: [1] },
  money:     { name: 'Money and best buy', block: 'D', fn: money8, levels: [1] },
  speed:     { name: 'Speed', block: 'D', fn: speed8, levels: [1, 2] },
  averages:  { name: 'Averages', block: 'E', fn: averages, levels: [1] },
  probability: { name: 'Probability', block: 'E', fn: probability, levels: [1, 2] },
  charts:    { name: 'Charts and tables', block: 'E', fn: charts, levels: [1, 2] },
};
const api = { TOPICS8 };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PrepGen8 = api;
})(typeof window !== 'undefined' ? window : this);
