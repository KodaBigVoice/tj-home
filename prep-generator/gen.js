/* Prep Generator: question generators and maths typesetting.
   Each generator takes a seeded random source r and returns
   { marks, parts:[{label, prompt, promptAns, space, work}] }.
   Works in the browser (window.PrepGen) and in Node (module.exports) for testing. */
(function (root) {
'use strict';

/* ---------------------------------------------------------- seeded random */
function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}
function rng(seedText) {
  let [a, b, c, d] = cyrb128(String(seedText));
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  const r = {
    random: next,
    randint: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    choice: arr => arr[Math.floor(next() * arr.length)],
    sample(arr, k) { const a2 = arr.slice(), out = []; for (let i = 0; i < k; i++) out.push(a2.splice(Math.floor(next() * a2.length), 1)[0]); return out; },
  };
  return r;
}

/* ---------------------------------------------------------- number helpers */
const M = '&minus;';
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a, b) => a * b / gcd(a, b);
const range = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; };
function assert(c, msg) { if (!c) throw new Error('Check failed: ' + (msg || '')); }

/* fixed-point decimals: value = int / 10^dp */
function fmtDec(int, dp) {
  const neg = int < 0; int = Math.abs(int);
  let s = String(int);
  if (dp === 0) return (neg ? '-' : '') + s;
  s = s.padStart(dp + 1, '0');
  return (neg ? '-' : '') + s.slice(0, -dp) + '.' + s.slice(-dp);
}
function tidy(int, dp) {               // 2340, 2 → "23.4"
  let s = fmtDec(int, dp);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s;
}
const negTxt = n => String(n).replace('-', M);
const pounds = p => `${Math.floor(p / 100)}.${String(p % 100).padStart(2, '0')}`;
const money = p => (p < 0 ? M : '') + '£' + pounds(Math.abs(p));
const priceText = p => p < 100 ? `${p}p` : money(p);

/* fractions */
class Fr {
  constructor(n, d = 1) { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; this.n = n / g; this.d = d / g; }
  add(o) { return new Fr(this.n * o.d + o.n * this.d, this.d * o.d); }
  sub(o) { return new Fr(this.n * o.d - o.n * this.d, this.d * o.d); }
  mul(o) { if (typeof o === 'number') o = new Fr(o); return new Fr(this.n * o.n, this.d * o.d); }
  div(o) { return new Fr(this.n * o.d, this.d * o.n); }
  cmp(o) { return this.n * o.d - o.n * this.d; }
  eq(o) { return this.cmp(o) === 0; }
}
const F = (n, d) => `<span class="frac"><span>${n}</span><span class="den">${d}</span></span>`;
const Ff = f => F(f.n, f.d);
const MX = (w, n, d) => `<span class="mixed">${w}${F(n, d)}</span>`;
function show(f) {
  if (f.d === 1) return String(f.n);
  const w = Math.floor(f.n / f.d), r = f.n % f.d;
  return w ? MX(w, r, f.d) : F(r, f.d);
}
function tidySteps(n, d) {           // 18/8 → steps [2 2/8, 2 1/4]
  const steps = []; const g = gcd(n, d);
  if (n >= d && n % d) {
    const w = Math.floor(n / d), r = n % d;
    steps.push(MX(w, r, d));
    if (gcd(r, d) > 1) steps.push(MX(w, r / gcd(r, d), d / gcd(r, d)));
  } else if (n % d === 0) steps.push(String(n / d));
  else if (g > 1) steps.push(F(n / g, d / g));
  return { steps, final: steps.length ? steps[steps.length - 1] : F(n, d) };
}
const proper = (r, d) => r.choice(range(1, d - 1).filter(n => gcd(n, d) === 1));

/* ---------------------------------------------------------- working lines */
const L = (html, tag = '') => `<div class="wl"><span>${html}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</div>`;
const ANS = (html, tag = '') => L(`<span class="final">${html}</span>`, tag);
const W = (...lines) => lines.filter(Boolean).join('');
const TAGS = t => `<div class="tags"><span class="tag">${t}</span></div>`;

/* column subtraction with exchanges; a and b strings with the same number of dp */
function colSub(a, b, dp) {
  const ai = Math.round(parseFloat(a) * 10 ** dp), bi = Math.round(parseFloat(b) * 10 ** dp);
  let sa = fmtDec(ai, dp), sb = fmtDec(bi, dp), sr = fmtDec(ai - bi, dp);
  const w = Math.max(sa.length, sb.length);
  sa = sa.padStart(w); sb = sb.padStart(w); sr = sr.padStart(w);
  const isD = c => c >= '0' && c <= '9';
  const digs = [...sa].map(c => isD(c) ? +c : null), orig = digs.slice(), exch = Array(w).fill(false), lent = Array(w).fill(0);
  const bd = [...sb].map(c => isD(c) ? +c : 0);
  for (let i = w - 1; i >= 0; i--) {
    if (digs[i] === null) continue;
    if (digs[i] < bd[i]) { let j = i - 1; while (digs[j] === null) j--; digs[j]--; lent[j]++; digs[i] += 10; exch[i] = true; }
  }
  const top = [], ra = [], rb = [], rr = [];
  for (let i = 0; i < w; i++) {
    if (sa[i] === '.') { top.push('<td></td>'); ra.push('<td class="pt">.</td>'); rb.push('<td class="pt">.</td>'); rr.push('<td class="pt">.</td>'); continue; }
    // a digit that lent is crossed out with its new value above (a 0 that was exchanged and then lent becomes 9)
    // a digit that lends is crossed out with its new value above. If it is also exchanged:
    //   a 0 becomes 9 (10 − 1); otherwise the exchange 1 goes in front of the new value, e.g. 3 → ¹2
    const changed = lent[i] > 0;
    let topTxt = '', oneInRow = exch[i];
    if (changed && exch[i] && orig[i] - lent[i] < 0) { topTxt = String(orig[i] + 10 - lent[i]); oneInRow = false; }
    else if (changed && exch[i]) { topTxt = `<span class="one">1</span>${orig[i] - lent[i]}`; oneInRow = false; }
    else if (changed) topTxt = String(orig[i] - lent[i]);
    top.push(`<td class="new">${topTxt}</td>`);
    ra.push(`<td>${oneInRow ? '<span class="one">1</span>' : ''}<span class="${changed ? 'x' : ''}">${sa[i].trim()}</span></td>`);
    rb.push(`<td>${sb[i].trim()}</td>`); rr.push(`<td>${sr[i].trim()}</td>`);
  }
  return '<table class="colsum">' +
    `<tr><td></td>${top.join('')}</tr><tr><td></td>${ra.join('')}</tr>` +
    `<tr class="bot"><td class="op">&minus;</td>${rb.join('')}</tr><tr class="res"><td></td>${rr.join('')}</tr></table>`;
}

/* short division (bus stop) of a decimal string by an integer, with carries */
function busStop(dividend, divisor) {
  const digits = [...dividend], q = [], carries = [];
  let r = 0, started = false;
  for (const ch of digits) {
    if (ch === '.') { q.push('.'); carries.push(0); started = true; continue; }
    const val = r * 10 + +ch, qd = Math.floor(val / divisor); r = val % divisor;
    carries.push(r);
    if (qd === 0 && !started) q.push(''); else { q.push(String(qd)); started = true; }
  }
  const cq = [], cd = []; let prev = 0;
  digits.forEach((ch, i) => {
    const first = i === 0 ? ' first' : '';
    if (ch === '.') { cq.push('<td class="pt">.</td>'); cd.push(`<td class="pt in${first}">.</td>`); return; }
    cq.push(`<td>${q[i]}</td>`);
    cd.push(`<td class="in${first}">${prev ? `<span class="one">${prev}</span>` : ''}${ch}</td>`);
    prev = carries[i];
  });
  return `<table class="bus"><tr><td></td>${cq.join('')}</tr><tr><td class="dv">${divisor}</td>${cd.join('')}</tr></table>`;
}

/* roman numerals */
const RN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
function roman(n) { let o = ''; for (const [v, s] of RN) while (n >= v) { o += s; n -= v; } return o; }
function romanParts(n) { const o = []; for (const p of [1000, 100, 10, 1]) { const d = Math.floor(n / p) % 10 * p; if (d) o.push([d, roman(d)]); } return o; }

/* vertical scale; lo/hi/gap in tenths */
function scaleSvg(lo10, gap10, ticks, target, answer) {
  const h = 150, top = 14, bot = h - 14, step = (bot - top) / (ticks - 1);
  const p = [`<svg viewBox="0 0 130 ${h}" width="130" height="${h}" class="scale">`,
    `<line x1="40" y1="${top}" x2="40" y2="${bot}" stroke="#000237" stroke-width="1.6"/>`];
  for (let i = 0; i < ticks; i++) {
    const y = (bot - i * step).toFixed(1);
    p.push(`<line x1="32" y1="${y}" x2="48" y2="${y}" stroke="#000237" stroke-width="1.6"/>`);
    const v = tidy(lo10 + i * gap10, 1);
    if (i === 0 || i === ticks - 1) p.push(`<text x="56" y="${+y + 5}" font-size="14" font-family="Literata" fill="#000237">${v}</text>`);
    else if (answer) p.push(`<text x="56" y="${+y + 6}" font-size="17" font-family="Kalam" fill="#dc143c">${v}</text>`);
    if (i === target) p.push(`<path d="M8 ${y} h17" stroke="#000237" stroke-width="2"/><path d="M29 ${y} l-8 -5 v10z" fill="#000237"/>`);
  }
  p.push('</svg>');
  return p.join('');
}

/* ---------------------------------------------------------- building blocks */
const part = (prompt, space = 0, work = '', label = null, promptAns = null) => ({ label, prompt, promptAns, space, work });
const calc = h => `<div class='calc'>${h}</div>`;
const inl = h => `<span class='calc in'>${h}</span>`;
const NAMES = ['Sam', 'Mia', 'Raj', 'Ella', 'Tom', 'Amara', 'Leo', 'Isla', 'Noah', 'Zara', 'Jack', 'Priya',
  'Ollie', 'Freya', 'Kian', 'Ruby', 'Arjun', 'Hattie', 'Max', 'Lily'];

/* ================================================================ decimals */
function decSub(r) {
  const style = r.choice(['1dp-2dp', '1dp-2dp', 'whole-2dp', '2dp-1dp']);
  let a, b;                                  // hundredths
  const no0 = (lo, hi) => range(lo, hi).filter(x => x % 10);
  if (style === '1dp-2dp') { a = r.randint(105, 499) * 10; b = r.choice(no0(101, 998)); }
  else if (style === 'whole-2dp') { a = r.randint(11, 30) * 100; b = r.choice(no0(201, 998)); }
  else {
    for (;;) { a = r.choice(no0(1005, 4998)); const bt = r.randint(21, 99); b = bt * 10; if (bt % 10 > Math.floor(a / 10) % 10) break; }
  }
  assert(a > b);
  const work = W(colSub(fmtDec(a, 2), fmtDec(b, 2), 2), TAGS('M1 A1'));
  return { marks: 2, parts: [part(`Work out${calc(`${tidy(a, 2)} ${M} ${tidy(b, 2)}`)}`, 36, work)] };
}

function decMul(r) {
  const a = r.choice(range(105, 998).filter(x => x % 10)), n = r.randint(3, 9);
  const pa = part(inl(`${tidy(a, 2)} × ${n}`), 30, W(L(`${a} × ${n} = ${a * n}`, 'M1'), ANS(tidy(a * n, 2), 'A1')), 'a');
  const [x, y] = r.choice([[r.randint(2, 9), r.randint(2, 9)], [r.randint(11, 25), r.randint(2, 9)]]);
  const [dx, dy] = r.choice([[1, 1], [1, 2], [2, 1]]);
  const padded = fmtDec(x * y, dx + dy), t = tidy(x * y, dx + dy);
  const fin = padded === t ? padded : `${padded} = ${t}`;
  const pb = part(inl(`${tidy(x, dx)} × ${tidy(y, dy)}`), 30,
    W(L(`${x} × ${y} = ${x * y}`, 'M1'), L(`${dx + dy} decimal places`), ANS(fin, 'A1')), 'b');
  return { marks: 4, parts: [part('Work out'), pa, pb] };
}

function decDiv(r) {
  const n = r.randint(3, 9);
  let q, shown, written;
  if (r.random() < 0.6) { q = r.randint(105, 999); shown = fmtDec(q * n, 2); written = shown; }
  else { q = r.choice(range(105, 995).filter(x => x % 5 === 0 && x % 10)); shown = tidy(q * n, 2); written = fmtDec(q * n, 2); }
  assert((q * n) % n === 0);
  const work = W(busStop(written, n), TAGS('M1 A1'));
  return { marks: 2, parts: [part(`Work out${calc(`${shown} ÷ ${n}`)}`, 34, work)] };
}

/* ================================================================ fractions */
function fracPair(r, kind) {
  let d1, d2;
  if (kind === 'coprime') {
    for (;;) { [d1, d2] = r.sample(range(2, 9), 2); if (gcd(d1, d2) === 1 && d1 * d2 <= 63) break; }
  } else {
    for (;;) { d1 = r.randint(2, 6); d2 = d1 * r.randint(d1 === 2 ? 3 : 2, 4); if (d2 <= 24) break; }
    if (r.random() < 0.5) [d1, d2] = [d2, d1];
  }
  return [new Fr(proper(r, d1), d1), new Fr(proper(r, d2), d2)];
}

function fracAddSub(r, opts) {
  let kind = (opts && opts.kind) || 'either';
  if (kind === 'either') kind = r.random() < 0.5 ? 'coprime' : 'multiple';
  let f1, f2, op;
  for (;;) {
    [f1, f2] = fracPair(r, kind); op = r.choice(['+', '-']);
    if (op === '-' && f1.cmp(f2) < 0) [f1, f2] = [f2, f1];
    if (op === '-' && f1.eq(f2)) continue;
    if (op === '+' && f1.add(f2).cmp(new Fr(3, 2)) > 0) continue;
    break;
  }
  const D = lcm(f1.d, f2.d), n1 = f1.n * D / f1.d, n2 = f2.n * D / f2.d, n = op === '+' ? n1 + n2 : n1 - n2;
  assert(new Fr(n, D).eq(op === '+' ? f1.add(f2) : f1.sub(f2)));
  const sym = op === '+' ? '+' : M;
  const { steps } = tidySteps(n, D);
  const three = true, mt = 'M2';
  const work = steps.length
    ? W(L(`${F(n1, D)} ${sym} ${F(n2, D)} = ${F(n, D)}`, mt), ANS(steps.length === 1 ? steps[0] : `${steps[0]} = ${steps[steps.length - 1]}`, 'A1'))
    : W(L(`${F(n1, D)} ${sym} ${F(n2, D)}`, mt), ANS(F(n, D), 'A1'));
  return { marks: three ? 3 : 2, parts: [part(`Work out${calc(`${Ff(f1)} ${sym} ${Ff(f2)}`)}`, 24, work)] };
}

function mixedSub(r) {
  let f1, f2;
  for (;;) { [f1, f2] = fracPair(r, r.choice(['coprime', 'multiple'])); if (f1.cmp(f2) < 0) [f1, f2] = [f2, f1]; if (!f1.eq(f2)) break; }
  const w1 = r.randint(11, 29), w2 = r.randint(3, w1 - 3);
  const D = lcm(f1.d, f2.d), n1 = f1.n * D / f1.d, n2 = f2.n * D / f2.d, fr = new Fr(n1 - n2, D);
  const ans = fr.add(new Fr(w1 - w2));
  assert(ans.eq(new Fr(w1).add(f1).sub(new Fr(w2).add(f2))));
  let fline2 = `= ${F(n1 - n2, D)}`;
  if (gcd(n1 - n2, D) > 1) fline2 += ` = ${show(fr)}`;
  const work = W(L(`${w1} ${M} ${w2} = ${w1 - w2}`, 'M1'), L(`${Ff(f1)} ${M} ${Ff(f2)} = ${F(n1, D)} ${M} ${F(n2, D)}`, 'M1'),
    L(fline2, 'M1'), ANS(show(ans), 'A1'));
  return { marks: 4, parts: [part(`Work out${calc(`${MX(w1, f1.n, f1.d)} ${M} ${MX(w2, f2.n, f2.d)}`)}`, 44, work)] };
}

function fracXInt(r, opts) {
  if (opts && opts.parts === 'one') {
    const q = fracXInt(r, {});
    const pick = r.random() < 0.5 ? 1 : 2, p = q.parts[pick];
    return { marks: pick === 1 ? 2 : 3, parts: [part(`Work out, giving your answer as a mixed number${calc(p.prompt)}`, p.space + 4, p.work)] };
  }
  let d, n, k;
  for (;;) { d = r.randint(3, 9); n = proper(r, d); k = r.randint(2, 9); if ((n * k) % d && n * k > d) break; }
  const { steps, final } = tidySteps(n * k, d);
  const aWork = steps.length > 1 ? W(L(`${F(n * k, d)} = ${steps[0]}`, 'M1'), ANS(final, 'A1')) : W(L(F(n * k, d), 'M1'), ANS(final, 'A1'));
  const pa = part(inl(`${F(n, d)} × ${k}`), 30, aWork, 'a');
  let d2, n2, w, k2;
  for (;;) { d2 = r.randint(3, 8); n2 = proper(r, d2); w = r.randint(1, 4); k2 = r.randint(2, 6); if ((n2 * k2) % d2) break; }
  const fpart = new Fr(n2 * k2, d2), ans = fpart.add(new Fr(w * k2));
  assert(ans.eq(new Fr(w).add(new Fr(n2, d2)).mul(k2)));
  let fl = `${F(n2, d2)} × ${k2} = ${F(n2 * k2, d2)}`;
  if (show(fpart) !== F(n2 * k2, d2)) fl += ` = ${show(fpart)}`;
  const pb = part(inl(`${MX(w, n2, d2)} × ${k2}`), 38,
    W(L(`${w} × ${k2} = ${w * k2}`, 'M1'), L(fl, 'M1'), ANS(`${w * k2} + ${show(fpart)} = ${show(ans)}`, 'A1')), 'b');
  return { marks: 5, parts: [part('Work out, giving your answers as mixed numbers'), pa, pb] };
}

function fracXFrac(r) {
  const parts = [part('Work out')];
  for (const [lab, cancel] of [['a', false], ['b', true]]) {
    let f1, f2;
    for (;;) {
      const d = r.randint(2, 9), e = r.randint(2, 9);
      f1 = new Fr(proper(r, d), d); f2 = new Fr(proper(r, e), e);
      const g = gcd(f1.n * f2.n, f1.d * f2.d);
      if ((g > 1) === cancel && !f1.eq(f2)) break;
    }
    const n = f1.n * f2.n, dd = f1.d * f2.d, { steps, final } = tidySteps(n, dd);
    const top = F(`${f1.n} × ${f2.n}`, `${f1.d} × ${f2.d}`);
    const work = steps.length ? W(L(`${top} = ${F(n, dd)}`, 'M1'), ANS(final, 'A1')) : W(L(top, 'M1'), ANS(F(n, dd), 'A1'));
    parts.push(part(inl(`${Ff(f1)} × ${Ff(f2)}`), 30, work, lab));
  }
  return { marks: 4, parts };
}

function fracDiv(r) {
  const parts = [part('Work out')];
  for (const lab of ['a', 'b']) {
    let f1, f2;
    for (;;) {
      const d = r.randint(2, 9), e = r.randint(2, 9);
      f1 = new Fr(proper(r, d), d); f2 = new Fr(proper(r, e), e);
      if (!f1.eq(f2) && f1.div(f2).d !== 1) break;
    }
    const n = f1.n * f2.d, dd = f1.d * f2.n, { steps, final } = tidySteps(n, dd);
    assert(new Fr(n, dd).eq(f1.div(f2)));
    const flip = `${Ff(f1)} × ${F(f2.d, f2.n)}`;
    const work = steps.length ? W(L(`${flip} = ${F(n, dd)}`, 'M1'), ANS(final, 'A1')) : W(L(flip, 'M1'), ANS(F(n, dd), 'A1'));
    parts.push(part(inl(`${Ff(f1)} ÷ ${Ff(f2)}`), 30, work, lab));
  }
  return { marks: 4, parts };
}

function mixedMulDiv(r) {
  const parts = [part('Work out, giving your answers as mixed numbers')];
  for (const [lab, op] of [['a', '×'], ['b', '÷']]) {
    let a, b, res;
    for (;;) {
      const d = r.randint(2, 5), e = r.randint(2, 5);
      a = new Fr(r.randint(1, 3)).add(new Fr(proper(r, d), d));
      b = new Fr(r.randint(1, 3)).add(new Fr(proper(r, e), e));
      res = op === '×' ? a.mul(b) : a.div(b);
      if (res.d !== 1 && res.cmp(new Fr(1)) > 0 && res.cmp(new Fr(15)) < 0 && !a.eq(b)) break;
    }
    const wa = Math.floor(a.n / a.d), ra = a.n % a.d, wb = Math.floor(b.n / b.d), rb = b.n % b.d;
    let n, dd, mid;
    if (op === '×') { n = a.n * b.n; dd = a.d * b.d; mid = F(n, dd); }
    else { n = a.n * b.d; dd = a.d * b.n; mid = `${Ff(a)} × ${F(b.d, b.n)} = ${F(n, dd)}`; }
    const { final } = tidySteps(n, dd);
    assert(new Fr(n, dd).eq(res));
    parts.push(part(inl(`${MX(wa, ra, a.d)} ${op} ${MX(wb, rb, b.d)}`), 40,
      W(L(`${Ff(a)} ${op} ${Ff(b)}`, 'M1'), L(mid, 'M1'), ANS(final, 'A1')), lab));
  }
  return { marks: 6, parts };
}

/* ================================================================ amounts */
const amt = (v, u) => u === null ? String(v) : u === '£' ? `£${v}` : `${v} ${u}`;

function fracOfAmount(r) {
  const d = r.randint(3, 9), n = r.choice(range(2, d - 1).filter(x => gcd(x, d) === 1));
  const k = r.randint(3, d <= 6 ? 15 : 11), total = d * k;
  const unit = r.choice(['£', '£', '£', 'kg', 'cm', 'm', null]);
  const q = r.choice([`Find ${F(n, d)} of ${amt(total, unit)}`, `What is ${F(n, d)} of ${amt(total, unit)}?`]);
  const lines = [L(`${total} ÷ ${d} = ${k}`, 'M1')];
  let marks = 2;
  if (unit !== null) { lines.push(L(`${k} × ${n} = ${k * n}`, 'A1'), ANS(amt(k * n, unit), 'U1')); marks = 3; }
  else lines.push(ANS(`${k} × ${n} = ${k * n}`, 'A1'));
  return { marks, parts: [part(q, 34, W(...lines))] };
}

function percentOfAmount(r, opts) {
  const p = r.choice([10, 20, 25, 50, 75, 5]);
  const base = { 10: 10, 20: 5, 25: 4, 50: 2, 75: 4, 5: 20 }[p];
  const v = base * r.randint(3, 30), ans = v * p / 100;
  const wa = {
    25: W(L(`25% → ${F(1, 4)}`), ANS(`${v} ÷ 4 = ${ans}`, 'A1')),
    50: W(L(`50% → ${F(1, 2)}`), ANS(`${v} ÷ 2 = ${ans}`, 'A1')),
    75: W(L(`25% → ${v} ÷ 4 = ${v / 4}`), ANS(`75% → ${v / 4} × 3 = ${ans}`, 'A1')),
    10: W(ANS(`${v} ÷ 10 = ${ans}`, 'A1')),
    20: W(L(`10% → ${v / 10}`), ANS(`20% → ${v / 10} × 2 = ${ans}`, 'A1')),
    5: W(L(`10% → ${v / 10}`), ANS(`5% → ${v / 10} ÷ 2 = ${ans}`, 'A1')),
  }[p];
  const pa = part(`${p}% of ${v}`, 20, wa, 'a');
  const p2 = r.choice([30, 40, 60, 70, 80, 90, 30, 60, 15, 35]);
  const v2 = (p2 % 10 ? 20 : 10) * r.randint(3, 15), ten = v2 / 10, a2 = v2 * p2 / 100;
  assert(Number.isInteger(a2));
  const wb = p2 % 10
    ? W(L(`10% → ${v2} ÷ 10 = ${ten}, &nbsp;5% → ${ten / 2}`, 'M1'), L(`${p2}% → ${ten} × ${Math.floor(p2 / 10)} + ${ten / 2} = ${a2}`, 'A1'), ANS(`£${a2}`, 'U1'))
    : W(L(`10% → ${v2} ÷ 10 = ${ten}`, 'M1'), L(`${p2}% → ${ten} × ${p2 / 10} = ${a2}`, 'A1'), ANS(`£${a2}`, 'U1'));
  if (opts && +opts.level >= 2 && r.random() < 0.6) {
    if (r.random() < 0.5) {
      const tot = r.choice([20, 25, 50]), sc = r.randint(3, tot - 1), pc = sc * 100 / tot;
      return { marks: 3, parts: [part('Find'), pa, part(`${sc} out of ${tot} as a percentage`, 24,
        W(L(`${F(sc, tot)} = ${F(pc, 100)}`, 'M1'), ANS(`${pc}%`, 'A1')), 'b')] };
    }
    const up = r.random() < 0.5, nw = up ? v2 + a2 : v2 - a2;
    return { marks: 5, parts: [part('Find'), pa, part(`${up ? 'Increase' : 'Decrease'} £${v2} by ${p2}%`, 34,
      W(L(`10% → ${ten}${p2 % 10 ? `, &nbsp;5% → ${ten / 2}` : ''}`, 'M1'), L(`${p2}% → ${a2}`, 'A1'), L(`${v2} ${up ? '+' : M} ${a2} = ${nw}`, 'M1 A1'), ANS(`£${nw}`, 'U1')), 'b')] };
  }
  const pb = part(`${p2}% of £${v2}`, 30, wb, 'b');
  return { marks: 4, parts: [part('Find'), pa, pb] };
}

/* ================================================================ number line */
function scale(r, opts) {
  const ticks = (opts && opts.ticks) || 5, gaps = ticks - 1;
  const gap10 = r.choice([20, 25, 30, 40, 45, 50, 15, 60, 75, 100, 250, 5]);
  let lo10 = r.randint(0, 12) * (gap10 >= 50 ? 5 : 2) * 10;
  if (gap10 >= 100) lo10 = r.randint(0, 10) * 100;
  const hi10 = lo10 + gaps * gap10, target = r.randint(1, gaps - 1), ans10 = lo10 + target * gap10;
  const work = W(L(`${tidy(hi10, 1)} ${M} ${tidy(lo10, 1)} = ${tidy(hi10 - lo10, 1)}`, 'M1'),
    L(`${tidy(hi10 - lo10, 1)} ÷ ${gaps} = ${tidy(gap10, 1)}`, 'M1'), ANS(tidy(ans10, 1), 'A1'));
  const p = `<div class="withscale"><div>What number is the arrow pointing to?</div>${scaleSvg(lo10, gap10, ticks, target, false)}</div>`;
  const pa = `<div class="withscale"><div>What number is the arrow pointing to?<div class="work side">${work}</div></div>${scaleSvg(lo10, gap10, ticks, target, true)}</div>`;
  return { marks: 3, parts: [part(p, 0, '', null, pa)] };
}

/* ================================================================ time */
const hm = t => `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
const twelve = t => { const h = Math.floor(t / 60) % 24, m = t % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };

function timeDuration(r) {
  let start, dur;
  for (;;) { start = r.randint(7 * 12, 15 * 12) * 5; dur = r.randint(10, 34) * 5;
    if (start % 60 && Math.floor((start + dur) / 60) > Math.floor(start / 60) && (start + dur) % 60) break; }
  const end = start + dur, lines = [];
  let nh = (Math.floor(start / 60) + 1) * 60;
  lines.push(L(`${hm(start)} → ${hm(nh)} = ${nh - start} min`));
  const eh = Math.floor(end / 60) * 60;
  if (eh > nh) { lines.push(L(`${hm(nh)} → ${hm(eh)} = ${eh - nh} min`)); nh = eh; }
  lines.push(L(`${hm(nh)} → ${hm(end)} = ${end - nh} min`, 'M1'));
  let q;
  if (r.choice(['minutes', 'minutes', 'hm']) === 'minutes') {
    q = `How many minutes is it from ${hm(start)} to ${hm(end)}?`; lines.push(ANS(`${dur} minutes`, 'A1'));
  } else {
    q = `How long is it from ${hm(start)} to ${hm(end)}? Give your answer in hours and minutes.`;
    lines.push(ANS(`${dur} min = ${Math.floor(dur / 60)} h ${dur % 60} min`, 'A1'));
  }
  return { marks: 2, parts: [part(q, 32, W(...lines))] };
}

function timeEnd(r) {
  const what = r.choice(['A film', 'A football match', 'A school trip', 'A play', 'A train journey', 'A concert']);
  let q, work;
  if (r.random() < 0.5) {
    const start = r.randint(12 * 12 + 1, 19 * 12) * 5, h = r.randint(1, 2);
    let m = r.randint(2, 11) * 5;
    if ((start % 60) + m < 60) m = Math.min(60 - start % 60 + r.randint(1, 6) * 5, 55);
    const end = start + 60 * h + m;
    q = `${what} starts at ${hm(start)} and lasts ${h} hour${h > 1 ? 's' : ''} ${m} minutes. What time does it finish? Give your answer using the 12-hour clock.`;
    work = W(L(`${hm(start)} + ${h} h = ${hm(start + 60 * h)}`, 'M1'), L(`${hm(start + 60 * h)} + ${m} min = ${hm(end)}`, 'M1'), ANS(twelve(end), 'A1'));
  } else {
    const start = r.randint(8 * 12 + 1, 11 * 12 + 6) * 5;
    const dur = r.choice(range(13, 28).filter(x => x % 12).map(x => x * 5)), end = start + dur;
    q = `${what} starts at ${twelve(start)} and lasts ${dur} minutes. What time does it finish? Give your answer using the 24-hour clock.`;
    work = W(L(`${dur} min = ${Math.floor(dur / 60)} h ${dur % 60} min`, 'M1'), L(`${twelve(start)} = ${hm(start)}`),
      L(`${hm(start)} + ${Math.floor(dur / 60)} h ${dur % 60} min = ${hm(end)}`, 'M1'), ANS(hm(end), 'A1'));
  }
  return { marks: 3, parts: [part(q, 28, work)] };
}

/* ================================================================ money */
const ITEMS = [['notebook', 'notebooks'], ['sandwich', 'sandwiches'], ['ticket', 'tickets'], ['comic', 'comics'],
  ['drink', 'drinks'], ['bag of crisps', 'bags of crisps'], ['cupcake', 'cupcakes'], ['ruler', 'rulers'],
  ['sticker book', 'sticker books'], ['ice cream', 'ice creams']];
const SMALL = ['a pen', 'a rubber', 'a lolly', 'an apple', 'a bookmark', 'a pencil', 'a badge', 'a postcard'];

function moneyQ(r) {
  const name = r.choice(NAMES);
  let q, work;
  if (r.random() < 0.6) {
    const [, many] = r.choice(ITEMS), n = r.randint(2, 5);
    let p = r.random() < 0.5 ? r.randint(21, 99) * 5 : r.randint(105, 495);
    while (p % 100 === 0 || p < 105) p = r.randint(105, 495);
    const small = r.choice(SMALL), sp = r.randint(25, 95), total = n * p + sp, note = total < 1000 ? 1000 : 2000;
    q = `${name} buys ${n} ${many} costing ${money(p)} each and ${small} costing ${sp}p. ${name} pays with a £${note / 100} note. How much change does ${name} get?`;
    work = W(L(`${pounds(p)} × ${n} = ${pounds(n * p)}`, 'M1'), L(`${pounds(n * p)} + 0.${String(sp).padStart(2, '0')} = ${pounds(total)}`, 'M1'),
      L(`${pounds(note)} ${M} ${pounds(total)} = ${pounds(note - total)}`, 'A1'), ANS(money(note - total), 'U1'));
  } else {
    const [[, m1], [, m2]] = r.sample(ITEMS, 2);
    const p1 = r.randint(7, 19) * 5, p2 = r.randint(105, 395), n1 = r.randint(3, 6), n2 = r.randint(2, 4);
    q = `${m1[0].toUpperCase() + m1.slice(1)} cost ${priceText(p1)} each and ${m2} cost ${priceText(p2)} each. ${name} buys ${n1} ${m1} and ${n2} ${m2}. How much does ${name} spend altogether?`;
    work = W(L(`${n1} × ${pounds(p1)} = ${pounds(n1 * p1)}`, 'M1'), L(`${n2} × ${pounds(p2)} = ${pounds(n2 * p2)}`, 'M1'),
      L(`${pounds(n1 * p1)} + ${pounds(n2 * p2)} = ${pounds(n1 * p1 + n2 * p2)}`, 'A1'), ANS(money(n1 * p1 + n2 * p2), 'U1'));
  }
  return { marks: 4, parts: [part(q, 40, work)] };
}

/* ================================================================ roman numerals */
function romanQ(r) {
  const tricky = () => { for (;;) { const n = r.randint(14, 399); if (/[49]/.test(String(n))) return n; } };
  const a = tricky(), b = tricky(), pa = romanParts(a), pb = romanParts(b);
  const wa = W(L(pa.map(x => x[0]).join(' + ') + ' = ' + pa.map(x => x[1]).join(' ')), ANS(roman(a), 'A1'));
  const wb = W(L(pb.map(x => x[1]).join(' + ') + ' = ' + pb.map(x => x[0]).join(' + ')), ANS(String(b), 'A1'));
  // compact: short answers, so the box doesn't grow to fill spare space in its column
  return { marks: 2, compact: true, parts: [part(`Write ${a} in Roman numerals.`, 14, wa, 'a'), part(`What number is ${roman(b)}?`, 14, wb, 'b')] };
}

/* ================================================================ negatives */
function negItem(r, kind) {
  let a = r.randint(2, 25), b = r.randint(2, 25);
  const lohi = () => { if (a > b) [a, b] = [b, a]; if (a === b) b++; };
  switch (kind) {
    case '-a+b_pos': lohi(); return [`${M}${a} + ${b}`, b - a];
    case 'a-b_neg': lohi(); return [`${a} ${M} ${b}`, a - b];
    case '-a-b': return [`${M}${a} ${M} ${b}`, -a - b];
    case '-a+b_neg': lohi(); return [`${M}${b} + ${a}`, a - b];
    case 'three': { const c = r.randint(5, 30); return [`${M}${a} ${M} ${b} + ${c}`, -a - b + c]; }
    case 'a--b': return [`${a} ${M} ${M}${b}`, a + b];
    case '-a--b': return [`${M}${a} ${M} ${M}${b}`, b - a];
    case 'a+-b': return [`${a} + ${M}${b}`, a - b];
    case '-a+-b': return [`${M}${a} + ${M}${b}`, -a - b];
  }
  const x = r.randint(2, 12), y = r.randint(2, 12);
  switch (kind) {
    case '-axb': return [`${M}${x} × ${y}`, -x * y];
    case '-ax-b': return [`${M}${x} × ${M}${y}`, x * y];
    case '-a/b': return [`${M}${x * y} ÷ ${y}`, -x];
    case 'a/-b': return [`${x * y} ÷ ${M}${y}`, -x];
    case '-a/-b': return [`${M}${x * y} ÷ ${M}${y}`, x];
  }
  throw new Error(kind);
}
const NL1 = ['-a+b_pos', 'a-b_neg', '-a-b', '-a+b_neg', 'a-b_neg', 'three'];
const NL2 = ['a--b', '-a--b', 'a+-b', '-a+-b'];
const NL3 = ['-axb', '-ax-b', '-a/b', 'a/-b', '-a/-b'];

function negatives(r, opts) {
  const level = +((opts && opts.level) || 1);
  const kinds = level === 1 ? NL1.slice() : level === 2 ? r.sample(NL1.slice(0, 4), 3).concat(r.sample(NL2, 3))
    : r.sample(NL1.slice(0, 4), 2).concat(r.sample(NL2, 2), r.sample(NL3, 2));
  const rows = kinds.map(k => negItem(r, k));
  const table = answer => `Work out<div class='neg'>${rows.map(([q, v], i) =>
    `<div class="negrow"><b>${'abcdef'[i]}</b><span class="calc in">${q} =</span><span class="blank">${answer ? `<span class="w">${negTxt(v)}</span>` : ''}</span></div>`).join('')}</div>` +
    (answer ? '<span class="tag negtag">A1 each</span>' : '');
  return { marks: 6, parts: [part(table(false), 0, '', null, table(true))], check: rows };
}

/* ================================================================ problem solving */
function problemOld(r, t) {
  const name = r.choice(NAMES);
  if (t === 'spend') {
    const d = r.choice([3, 4, 5, 8, 10]), n = proper(r, d), total = d * r.randint(4, 10), spent = total / d * n;
    let lunch = r.randint(3, 9) * 50 + r.choice([0, 25]);
    while (spent * 100 + lunch >= total * 100) lunch -= 100;
    const left = total * 100 - spent * 100 - lunch;
    const q = `${name} has £${total}. ${name} spends ${F(n, d)} of it on a book and ${money(lunch)} on lunch. How much money does ${name} have left?`;
    return { marks: 4, parts: [part(q, 50, W(L(`${total} ÷ ${d} = ${total / d}, &nbsp;${total / d} × ${n} = ${spent}`, 'M1'),
      L(`${total} ${M} ${spent} = ${total - spent}`), L(`${total - spent} ${M} ${pounds(lunch)} = ${pounds(left)}`, 'M1 A1'), ANS(money(left), 'U1')))] };
  }
  if (t === 'sale') {
    const thing = r.choice(['jacket', 'pair of trainers', 'bike helmet', 'board game', 'football']);
    const price = r.random() < 0.6 ? r.randint(3, 9) * 10 : r.randint(5, 18) * 4;
    let p = price % 4 === 0 ? r.choice([10, 20, 25, 50]) : r.choice([10, 20, 30]);
    let off = price * p / 100;
    if (!Number.isInteger(off)) { p = 10; off = price / 10; }
    if (!Number.isInteger(off)) { p = 50; off = price / 2; }
    const sale = price - off, note = [10, 20, 50, 100].find(x => x > sale);
    const q = `A ${thing} costs £${price}. In a sale, the price is reduced by ${p}%. ${name} buys it with a £${note} note. How much change does ${name} get?`;
    return { marks: 4, parts: [part(q, 50, W(L(`${p}% of ${price} = ${off}`, 'M1'), L(`${price} ${M} ${off} = ${sale}`, 'M1'),
      L(`${note} ${M} ${sale} = ${note - sale}`, 'A1'), ANS(`£${note - sale}`, 'U1')))] };
  }
  if (t === 'class') {
    let d1, d2, tot, n1, n2, a, b;
    for (;;) {
      [d1, d2] = r.sample([2, 3, 4, 5, 6, 8], 2); tot = lcm(d1, d2) * r.randint(1, 4);
      if (tot < 20 || tot > 36) continue;
      n1 = proper(r, d1); n2 = proper(r, d2); a = tot / d1 * n1; b = tot / d2 * n2;
      if (a + b < tot) break;
    }
    const q = `There are ${tot} pupils in a class. ${F(n1, d1)} of them walk to school and ${F(n2, d2)} of them come by bus. The rest come by car. How many pupils come by car?`;
    return { marks: 3, parts: [part(q, 46, W(L(`${tot} ÷ ${d1} × ${n1} = ${a}`, 'M1'), L(`${tot} ÷ ${d2} × ${n2} = ${b}`, 'M1'),
      L(`${tot} ${M} ${a} ${M} ${b} = ${tot - a - b}`, 'A1'), ANS(`${tot - a - b} pupils`)))] };
  }
  const people = r.choice([2, 4, 4, 6]), k = r.randint(2, 4), d = r.choice([2, 3, 4, 5, 8]), n = proper(r, d);
  const am = new Fr(r.choice([0, 0, 1])).add(new Fr(n, d)), res = am.mul(k);
  const [unit, ing] = r.choice([['kg', 'flour'], ['kg', 'sugar'], ['litres', 'milk'], ['kg', 'rice']]);
  const q = `A recipe for ${people} people uses ${show(am)} ${unit} of ${ing}. How much ${ing} is needed for ${people * k} people?`;
  return { marks: 3, parts: [part(q, 46, W(L(`${people * k} ÷ ${people} = ${k}`), L(`${show(am)} × ${k} = ${show(res)}`, 'M1 A1'), ANS(`${show(res)} ${unit}`, 'U1')))] };
}

/* ================================================================ diagrams */
const INK = '#000237';
const svgText = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 13}" font-family="Literata" fill="${INK}" text-anchor="${o.anchor || 'middle'}"${o.bold ? ' font-weight="700"' : ''}>${t}</text>`;
const NDA = '<div class="nda">Not drawn accurately</div>';

/* L-shape: outer W×H with a w×h notch cut from the top-right corner.
   labels: which sides to label, keys W,H,top,rightLow,notchW,notchH */
function lShapeSvg(W, H, w, h, labels, unit = 'cm') {
  const S = 128 / Math.max(W, H * 1.45), pw = W * S, ph = H * S, nw = w * S, nh = h * S;
  const ox = 34, oy = 14, mx = ox + pw, my = oy + ph;
  const pts = [[ox, oy], [ox + pw - nw, oy], [ox + pw - nw, oy + nh], [mx, oy + nh], [mx, my], [ox, my]];
  const lab = (t) => `${t} ${unit}`;
  const p = [`<svg class="dia" viewBox="0 0 ${mx + 58} ${my + 26}" width="${mx + 58}" height="${my + 26}">`,
    `<polygon points="${pts.map(q => q.join(',')).join(' ')}" fill="#E8F8FF" stroke="${INK}" stroke-width="1.6"/>`];
  if (labels.W) p.push(svgText(ox + pw / 2, my + 17, lab(W)));
  if (labels.H) p.push(svgText(ox - 5, oy + ph / 2 + 4, lab(H), { anchor: 'end' }));
  if (labels.top) p.push(svgText(ox + (pw - nw) / 2, oy - 4, lab(W - w)));
  if (labels.rightLow) p.push(svgText(mx + 5, oy + nh + (ph - nh) / 2 + 4, lab(H - h), { anchor: 'start' }));
  if (labels.notchW) p.push(svgText(ox + pw - nw / 2, oy + nh - 5, lab(w)));
  if (labels.notchH) p.push(svgText(ox + pw - nw + 5, oy + nh / 2 + 4, lab(h), { anchor: 'start' }));
  p.push('</svg>');
  return p.join('');
}
function rectSvg(L, Wd, labels, unit = 'cm') {
  const S = 120 / Math.max(L, Wd * 1.8), pw = L * S, ph = Wd * S, ox = 30, oy = 10;
  return `<svg class="dia" viewBox="0 0 ${ox + pw + 60} ${oy + ph + 24}" width="${ox + pw + 60}" height="${oy + ph + 24}">
    <rect x="${ox}" y="${oy}" width="${pw}" height="${ph}" fill="#E8F8FF" stroke="${INK}" stroke-width="1.6"/>
    ${labels.L ? svgText(ox + pw / 2, oy + ph + 17, labels.L) : ''}${labels.W ? svgText(ox + pw + 6, oy + ph / 2 + 4, labels.W, { anchor: 'start' }) : ''}
    ${labels.inside ? svgText(ox + pw / 2, oy + ph / 2 + 5, labels.inside) : ''}</svg>`;
}
function triSvg(b, hgt, kind) {          // kind 'tri' or 'para'
  const S = 115 / Math.max(b, hgt * 1.6), pb = Math.max(b * S, 90), ph = Math.min(Math.max(hgt * S, 40), 72), ox = 20, oy = 10, sl = kind === 'para' ? pb * 0.35 : pb * 0.3;
  const shape = kind === 'para'
    ? `<polygon points="${ox + sl},${oy} ${ox + sl + pb},${oy} ${ox + pb},${oy + ph} ${ox},${oy + ph}" fill="#E8F8FF" stroke="${INK}" stroke-width="1.6"/>`
    : `<polygon points="${ox + sl},${oy} ${ox + pb},${oy + ph} ${ox},${oy + ph}" fill="#E8F8FF" stroke="${INK}" stroke-width="1.6"/>`;
  const hx = ox + sl;
  return `<svg class="dia" viewBox="0 0 ${ox + pb + sl + 60} ${oy + ph + 24}" width="${ox + pb + sl + 60}" height="${oy + ph + 24}">${shape}
    <line x1="${hx}" y1="${oy}" x2="${hx}" y2="${oy + ph}" stroke="${INK}" stroke-width="1.1" stroke-dasharray="4 3"/>
    <polyline points="${hx},${oy + ph - 8} ${hx + 8},${oy + ph - 8} ${hx + 8},${oy + ph}" fill="none" stroke="${INK}" stroke-width="1"/>
    ${svgText(ox + pb / 2, oy + ph + 17, `${b} cm`)}${svgText(hx + 6, oy + ph / 2 + 4, `${hgt} cm`, { anchor: 'start' })}</svg>`;
}
function cuboidSvg(l, w, h) {
  const ox = 16, oy = 30, L = 96, H = 52, d = 30;
  return `<svg class="dia" viewBox="0 0 ${ox + L + d + 62} ${oy + H + 26}" width="${ox + L + d + 62}" height="${oy + H + 26}">
    <polygon points="${ox},${oy} ${ox + L},${oy} ${ox + L},${oy + H} ${ox},${oy + H}" fill="#E8F8FF" stroke="${INK}" stroke-width="1.6"/>
    <polygon points="${ox},${oy} ${ox + d},${oy - d * .7} ${ox + L + d},${oy - d * .7} ${ox + L},${oy}" fill="#D4F2FF" stroke="${INK}" stroke-width="1.6"/>
    <polygon points="${ox + L},${oy} ${ox + L + d},${oy - d * .7} ${ox + L + d},${oy + H - d * .7} ${ox + L},${oy + H}" fill="#BFEBFF" stroke="${INK}" stroke-width="1.6"/>
    ${svgText(ox + L / 2, oy + H + 17, `${l} cm`)}${svgText(ox + L + d / 2 + 6, oy + H - d * .35 + 14, `${w} cm`, { anchor: 'start' })}${svgText(ox + L + d + 6, oy + H / 2 - d * .35 + 4, `${h} cm`, { anchor: 'start' })}</svg>`;
}

/* angle diagrams: rays from a centre; angles in degrees measured anticlockwise from east */
function rad(a) { return a * Math.PI / 180; }
function arcLabel(cx, cy, a1, a2, r, label, rl) {
  const m = (a1 + a2) / 2, x1 = cx + r * Math.cos(rad(a1)), y1 = cy - r * Math.sin(rad(a1)), x2 = cx + r * Math.cos(rad(a2)), y2 = cy - r * Math.sin(rad(a2));
  const big = a2 - a1 > 180 ? 1 : 0;
  const lx = cx + rl * Math.cos(rad(m)), ly = cy - rl * Math.sin(rad(m)) + 4;
  return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 ${big} 0 ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${INK}" stroke-width="1.1"/>` + svgText(lx.toFixed(1), ly.toFixed(1), label, { size: 12 });
}
function raysSvg(dirs, arcs, w = 200, h = 106, cx = 100, cy = 82, R = 74, ends = []) {
  const p = [`<svg class="dia" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`];
  for (const [a, t] of ends) p.push(svgText((cx + (R + 9) * Math.cos(rad(a))).toFixed(1), (cy - (R + 9) * Math.sin(rad(a)) + 4).toFixed(1), t, { size: 12, bold: true }));
  for (const a of dirs) p.push(`<line x1="${cx}" y1="${cy}" x2="${(cx + R * Math.cos(rad(a))).toFixed(1)}" y2="${(cy - R * Math.sin(rad(a))).toFixed(1)}" stroke="${INK}" stroke-width="1.6"/>`);
  arcs.forEach(([a1, a2, lab], i) => {
    const span = a2 - a1, r = (span < 40 ? 28 : 16) + (arcs.length > 2 ? (i % 3) * 5 : 0);
    p.push(arcLabel(cx, cy, a1, a2, r, lab, r + (span < 40 ? 14 : 15)));
  });
  p.push('</svg>');
  return p.join('');
}
function triangleAnglesSvg(A, B, labels, isoMarks) {    // base angles A (left) and B (right); drawn to a sensible height, not to scale
  const base = 150, ox = 20, oy = 98;
  const tA = Math.tan(rad(A)), tB = Math.tan(rad(B));
  const xr = base * tB / (tA + tB), yr = xr * tA;
  const ph = Math.max(48, Math.min(80, yr)), px = ox + xr, py = oy - ph;
  const ang = (x1, y1, x2, y2) => (Math.atan2(-(y2 - y1), x2 - x1) * 180 / Math.PI + 360) % 360;
  const p = [`<svg class="dia" viewBox="0 0 ${ox + base + 22} ${oy + 10}" width="${ox + base + 22}" height="${oy + 10}">`,
    `<polygon points="${ox},${oy} ${ox + base},${oy} ${px.toFixed(1)},${py.toFixed(1)}" fill="#E8F8FF" stroke="${INK}" stroke-width="1.6"/>`];
  const aL = ang(ox, oy, px, py), aR = ang(ox + base, oy, px, py), aT1 = ang(px, py, ox + base, oy), aT2 = ang(px, py, ox, oy);
  if (labels[0]) p.push(arcLabel(ox, oy, 0, aL, 20, labels[0], 34));
  if (labels[1]) p.push(arcLabel(ox + base, oy, aR, 180, 20, labels[1], 34));
  if (labels[2]) p.push(arcLabel(px, py, aT1, aT2, 16, labels[2], 31));
  if (isoMarks) {
    for (const [xa, ya, xb, yb] of [[ox, oy, px, py], [ox + base, oy, px, py]]) {
      const mxp = (xa + xb) / 2, myp = (ya + yb) / 2, dx = xb - xa, dy = yb - ya, Ln = Math.hypot(dx, dy), nx = -dy / Ln * 5, ny = dx / Ln * 5;
      p.push(`<line x1="${(mxp - nx).toFixed(1)}" y1="${(myp - ny).toFixed(1)}" x2="${(mxp + nx).toFixed(1)}" y2="${(myp + ny).toFixed(1)}" stroke="${INK}" stroke-width="1.4"/>`);
    }
  }
  p.push('</svg>');
  return p.join('');
}
const withDia = (text, svg) => `<div class="withdia"><div>${text}</div>${svg}</div>`;

/* ================================================================ shape */
function areaPerim(r, opts) {
  const level = +((opts && opts.level) || 1);
  const styles = ['lperim', 'larea', 'rectmiss'].concat(level >= 2 ? ['tri', 'para'] : []);
  const style = r.choice(styles);
  if (style === 'lperim' || style === 'larea') {
    let OW, OH, w, h;
    for (;;) { OW = r.randint(6, 16); OH = r.randint(5, 14); w = r.randint(2, OW - 3); h = r.randint(2, OH - 3); if (OW * OH < 200) break; }
    if (style === 'lperim') {
      const svg = lShapeSvg(OW, OH, w, h, { W: 1, H: 1, top: 1, rightLow: 1 });
      const work = W(L(`missing sides: ${OW} ${M} ${OW - w} = ${w}, &nbsp;${OH} ${M} ${OH - h} = ${h}`, 'M1'),
        L(`${OW} + ${OH} + ${OW - w} + ${OH - h} + ${w} + ${h} = ${2 * (OW + OH)}`, 'M1'), L(`${2 * (OW + OH)}`, 'A1'), ANS(`${2 * (OW + OH)} cm`, 'U1'));
      return { marks: 4, parts: [part(withDia('Work out the perimeter of this shape.', svg), 26, work)] };
    }
    const svg = lShapeSvg(OW, OH, w, h, { W: 1, H: 1, top: 1, rightLow: 1 });
    const a1 = (OW - w) * OH, a2 = w * (OH - h);
    const work = W(L(`${OW - w} × ${OH} = ${a1}`, 'M1'), L(`${w} × ${OH - h} = ${a2}`, 'M1'), L(`${a1} + ${a2} = ${a1 + a2}`, 'A1'), ANS(`${a1 + a2} cm²`, 'U1'));
    assert(a1 + a2 === OW * OH - w * h);
    return { marks: 4, parts: [part(withDia('Work out the area of this shape.', svg), 26, work)] };
  }
  if (style === 'rectmiss') {
    const Wd = r.randint(3, 9), Ln = r.randint(Wd + 2, 15), A = Wd * Ln;
    const svg = rectSvg(Ln, Wd, { W: `${Wd} cm`, L: '?', inside: `Area = ${A} cm²` });
    const per = r.random() < 0.5;
    const work = per
      ? W(L(`length = ${A} ÷ ${Wd} = ${Ln}`, 'M1'), L(`${Ln} + ${Wd} + ${Ln} + ${Wd} = ${2 * (Ln + Wd)}`, 'M1'), L(`${2 * (Ln + Wd)}`, 'A1'), ANS(`${2 * (Ln + Wd)} cm`, 'U1'))
      : W(L(`${A} ÷ ${Wd} = ${Ln}`, 'M1'), L(`${Ln}`, 'A1'), ANS(`${Ln} cm`, 'U1'));
    return { marks: per ? 4 : 3, parts: [part(withDia(per ? 'The rectangle has an area of ' + A + ' cm². Work out its perimeter.' : 'The rectangle has an area of ' + A + ' cm². How long is it?', svg), 24, work)] };
  }
  let b = r.randint(4, 14), hgt = r.randint(3, 10);
  if (style === 'tri' && (b * hgt) % 2) b++;
  const A = style === 'tri' ? b * hgt / 2 : b * hgt;
  const work = style === 'tri'
    ? W(L(`${F(1, 2)} × ${b} × ${hgt}`, 'M1'), L(`= ${A}`, 'A1'), ANS(`${A} cm²`, 'U1'))
    : W(L(`${b} × ${hgt}`, 'M1'), L(`= ${A}`, 'A1'), ANS(`${A} cm²`, 'U1'));
  return { marks: 3, parts: [part(withDia(`Work out the area of this ${style === 'tri' ? 'triangle' : 'parallelogram'}.`, triSvg(b, hgt, style)), 22, work)] };
}

function angles(r) {
  const style = r.choice(['line2', 'line3', 'point', 'tri', 'iso', 'vert']);
  const deg = v => `${v}°`;
  if (style === 'line2' || style === 'line3') {
    let a, b = 0;
    if (style === 'line2') a = r.randint(25, 155);
    else { a = r.randint(25, 80); b = r.randint(25, 150 - a); }
    const x = 180 - a - b;
    const dirs = style === 'line2' ? [0, 180, 180 - a] : [0, 180, a, a + x];
    const arcs = style === 'line2' ? [[0, 180 - a, 'x'], [180 - a, 180, deg(a)]] : [[0, a, deg(a)], [a, a + x, 'x'], [a + x, 180, deg(b)]];
    const svg = raysSvg(dirs, arcs, 214, 106, 107, 82, 74, [[180, 'A'], [0, 'B']]);
    const work = W(L(style === 'line2' ? `180 ${M} ${a} = ${x}` : `180 ${M} ${a} ${M} ${b} = ${x}`, 'M1'), ANS(`x = ${x}°`, 'A1 U1'));
    return { marks: 3, parts: [part(withDia('AB is a straight line. Work out the size of angle <i>x</i>.', svg), 18, work)] };
  }
  if (style === 'point') {
    let a, b;
    for (;;) { a = r.randint(60, 160); b = r.randint(60, 160); const x0 = 360 - a - b; if (x0 >= 50 && Math.abs(x0 - 180) > 15 && Math.abs(a + b - 180) > 15 && Math.abs(a - 180) > 15 && Math.abs(b - 180) > 15) break; }
    const x = 360 - a - b, s = r.randint(0, 40);
    const svg = raysSvg([s, s + a, s + a + b], [[s, s + a, deg(a)], [s + a, s + a + b, deg(b)], [s + a + b, s + 360, 'x']], 190, 128, 95, 64, 54);
    return { marks: 3, parts: [part(withDia('Work out the size of angle <i>x</i>.', svg), 18, W(L(`360 ${M} ${a} ${M} ${b} = ${x}`, 'M1'), ANS(`x = ${x}°`, 'A1 U1')))] };
  }
  if (style === 'tri') {
    let A, B; for (;;) { A = r.randint(35, 85); B = r.randint(35, 85); if (180 - A - B >= 25) break; }
    const C = 180 - A - B;
    const svg = triangleAnglesSvg(A, B, [deg(A), deg(B), 'x'], false);
    return { marks: 3, parts: [part(withDia('Work out the size of angle <i>x</i>.', svg), 18, W(L(`180 ${M} ${A} ${M} ${B} = ${C}`, 'M1'), ANS(`x = ${C}°`, 'A1 U1')))] };
  }
  if (style === 'iso') {
    const giveTop = r.random() < 0.5;
    let base, top;
    if (giveTop) { top = r.choice(range(10, 50).map(v => v * 2)).valueOf(); top = Math.min(top, 100); base = (180 - top) / 2; }
    else { base = r.randint(40, 75); top = 180 - 2 * base; }
    const svg = triangleAnglesSvg(base, base, giveTop ? ['x', '', deg(top)] : [deg(base), '', 'x'], true);
    const work = giveTop ? W(L(`180 ${M} ${top} = ${180 - top}`, 'M1'), L(`${180 - top} ÷ 2 = ${base}`), ANS(`x = ${base}°`, 'A1 U1'))
      : W(L(`${base} + ${base} = ${2 * base}`, 'M1'), L(`180 ${M} ${2 * base} = ${top}`), ANS(`x = ${top}°`, 'A1 U1'));
    return { marks: 3, parts: [part(withDia('The triangle is isosceles. Work out the size of angle <i>x</i>.', svg), 22, work)] };
  }
  // vertically opposite + straight line
  const a = r.randint(30, 75), t = r.randint(0, 20);
  const svg = raysSvg([t, t + 180, t + a, t + a + 180], [[t, t + a, deg(a)], [t + 180, t + 180 + a, 'x'], [t + a, t + 180, 'y']], 190, 128, 95, 64, 56);
  const work = W(L(`x = ${a}° (vertically opposite)`, 'M1'), L(`y = 180 ${M} ${a} = ${180 - a}`, 'M1'), ANS(`x = ${a}°, y = ${180 - a}°`, 'A1 U1'));
  return { marks: 4, parts: [part(withDia('Two straight lines cross. Work out angles <i>x</i> and <i>y</i>.', svg), 22, work)] };
}

function volume(r) {
  const l = r.randint(3, 12), w = r.randint(2, 8), h = r.randint(2, 9);
  if (r.random() < 0.6) {
    return { marks: 3, parts: [part(withDia('Work out the volume of this cuboid.', cuboidSvg(l, w, h)), 22,
      W(L(`${l} × ${w} × ${h}`, 'M1'), L(`= ${l * w * h}`, 'A1'), ANS(`${l * w * h} cm³`, 'U1')))] };
  }
  return { marks: 3, parts: [part(withDia(`A cuboid has a volume of ${l * w * h} cm³. It is ${l} cm long and ${w} cm wide. How tall is it?`, cuboidSvg(l, w, '?')), 22,
    W(L(`${l} × ${w} = ${l * w}`, 'M1'), L(`${l * w * h} ÷ ${l * w} = ${h}`, 'A1'), ANS(`${h} cm`, 'U1')))] };
}

/* ================================================================ arithmetic */
function longMultGrid(a, b) {
  const t = Math.floor(b / 10) * 10, u = b % 10, p1 = a * u, p2 = a * t, tot = a * b;
  const w = String(tot).length + 1;
  const row = (s, cls = '', op = '') => `<tr class="${cls}"><td class="op">${op}</td>${[...String(s).padStart(w)].map(c => `<td>${c.trim()}</td>`).join('')}</tr>`;
  return `<table class="colsum lm">${row(a)}${row(b, 'bot', '×')}${row(p1)}${row(p2, 'bot', '+')}${row(tot, 'res')}</table>`;
}
function longMult(r) {
  const a = r.random() < 0.6 ? r.randint(123, 899) : r.randint(1023, 2899), b = r.randint(13, 89);
  if (b % 10 === 0) return longMult(r);
  const u = b % 10, t = b - u;
  const work = W(longMultGrid(a, b), TAGS('M1 M1 A1'));
  return { marks: 3, parts: [part(`Work out${calc(`${a} × ${b}`)}`, 46, work)] };
}

function busStopInt(n, d) {      // integer short division with remainder
  const digits = [...String(n)], q = [], carries = [];
  let r = 0, started = false;
  for (const ch of digits) { const v = r * 10 + +ch, qd = Math.floor(v / d); r = v % d; carries.push(r); if (qd === 0 && !started) q.push(''); else { q.push(String(qd)); started = true; } }
  let prev = 0;
  const cq = q.map(x => `<td>${x}</td>`).join('') + (r ? `<td class="rem" colspan="2">r ${r}</td>` : '');
  const cd = digits.map((ch, i) => { const c = `<td class="in${i === 0 ? ' first' : ''}">${prev ? `<span class="one">${prev}</span>` : ''}${ch}</td>`; prev = carries[i]; return c; }).join('');
  return `<table class="bus"><tr><td></td>${cq}</tr><tr><td class="dv">${d}</td>${cd}</tr></table>`;
}
function shortDiv(r) {
  const style = r.choice(['exact', 'rem', 'context']);
  const d = r.randint(3, 9);
  if (style === 'exact') {
    const q = r.randint(151, 1499), n = q * d;
    return { marks: 2, parts: [part(`Work out${calc(`${n} ÷ ${d}`)}`, 30, W(busStopInt(n, d), TAGS('M1 A1')))] };
  }
  if (style === 'rem') {
    let n; do { n = r.randint(301, 4999); } while (n % d === 0);
    return { marks: 2, parts: [part(`Work out ${n} ÷ ${d}. Give the remainder.`, 30, W(busStopInt(n, d), ANS(`${Math.floor(n / d)} r ${n % d}`, 'M1 A1')))] };
  }
  const up = r.random() < 0.5, size = r.randint(6, 12);
  let n; do { n = r.randint(60, 400); } while (n % size === 0);
  const q = Math.floor(n / size), rem = n % size;
  if (up) {
    const [items, one, many, verb] = r.choice([['pupils', 'minibus', 'minibuses', 'seats'], ['eggs', 'box', 'boxes', 'holds'], ['people', 'table', 'tables', 'seats']]);
    return { marks: 3, parts: [part(`${n} ${items} need ${many}. Each ${one} ${verb} ${size}. How many ${many} are needed?`, 30,
      W(L(`${n} ÷ ${size} = ${q} r ${rem}`, 'M1 A1'), ANS(`${q + 1} ${many}`, 'A1')))] };
  }
  const ticket = r.random() < 0.5;
  const qtext = ticket ? `Cinema tickets cost £${size} each. How many tickets can you buy with £${n}?`
    : `A ribbon is ${n} cm long. How many pieces ${size} cm long can be cut from it?`;
  return { marks: 3, parts: [part(qtext, 30, W(L(`${n} ÷ ${size} = ${q} r ${rem}`, 'M1 A1'), ANS(`${q} ${ticket ? 'tickets' : 'pieces'}`, 'A1')))] };
}

const commas = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
function rounding(r) {
  // numbers go up to the hundred thousands column (6 digits)
  const places = [[10, 'ten'], [100, 'hundred'], [1000, 'thousand'], [10000, 'ten thousand'], [100000, 'hundred thousand']];
  const [p, name] = r.choice(places), n = r.randint(Math.max(10000, p * 2), 1000000 - p / 2 - 1), rd = Math.round(n / p) * p;   // answer stays below 1,000,000
  const pa = part(`Round ${commas(n)} to the nearest ${name}.`, 14, W(ANS(commas(rd), 'A1')), 'a');
  let pb;
  if (r.random() < 0.5) {
    let m, i, s;
    for (;;) { m = r.randint(100000, 999999); s = String(m); i = r.randint(0, 4); if (s[i] !== '0' && s.indexOf(s[i]) === s.lastIndexOf(s[i])) break; }
    pb = part(`What is the value of the digit ${s[i]} in ${commas(m)}?`, 14, W(ANS(commas(+s[i] * 10 ** (5 - i)), 'A1')), 'b');
  } else {
    const x = r.randint(1001, 99999), dp = r.choice([1, 2]), shown = tidy(x, 3);
    if (shown.split('.')[1]?.length !== 3) return rounding(r);
    const rounded = fmtDec(Math.round(x / 10 ** (3 - dp)), dp);
    pb = part(`Round ${shown} to ${dp} decimal place${dp > 1 ? 's' : ''}.`, 14, W(ANS(rounded, 'A1')), 'b');
  }
  return { marks: 2, compact: true, parts: [pa, pb] };
}

function factorsQ(r) {
  const n = r.choice([24, 30, 36, 40, 42, 48, 54, 56, 60, 64, 72, 45, 32, 28]);
  const fs = range(1, n).filter(x => n % x === 0);
  const pairs = fs.filter(x => x * x <= n).map(x => `${x} × ${n / x}`);
  const pa = part(`List all the factors of ${n}.`, 22, W(L(pairs.join(', '), 'M1'), ANS(fs.join(', '), 'A1')), 'a');
  const kind = r.choice(['prime', 'lcm', 'sqcube', 'hcf']);
  let pb;
  if (kind === 'prime') {
    const pool = [21, 23, 27, 29, 31, 33, 37, 39, 41, 45, 47, 49, 51, 53, 57, 59, 61, 63, 67, 69, 71, 73, 77, 79, 83, 87, 89, 91];
    const list = r.sample(pool, 5).sort((x, y) => x - y), isP = x => x > 1 && range(2, Math.floor(Math.sqrt(x))).every(d => x % d);
    if (!list.some(isP)) return factorsQ(r);
    pb = part(`Which of these numbers are prime? &nbsp;${list.join(', &nbsp;')}`, 16, W(ANS(list.filter(isP).join(', '), 'A1')), 'b');
  } else if (kind === 'lcm') {
    const [x, y] = r.choice([[4, 6], [6, 8], [6, 9], [8, 12], [4, 10], [6, 10], [9, 12], [10, 15], [8, 10], [12, 18]]);
    pb = part(`What is the lowest common multiple of ${x} and ${y}?`, 16, W(ANS(String(lcm(x, y)), 'A1')), 'b');
  } else if (kind === 'hcf') {
    const [x, y] = r.choice([[12, 18], [16, 24], [18, 27], [20, 30], [24, 36], [15, 25], [28, 42], [30, 45]]);
    pb = part(`What is the highest common factor of ${x} and ${y}?`, 16, W(ANS(String(gcd(x, y)), 'A1')), 'b');
  } else {
    const c = r.randint(2, 5), s = r.randint(6, 12);
    pb = part(`Work out ${s}² + ${c}³`, 16, W(L(`${s * s} + ${c ** 3}`), ANS(String(s * s + c ** 3), 'A1')), 'b');
  }
  return { marks: 3, parts: [pa, pb] };
}

/* ================================================================ Y6: order of operations */
function bidmasItem(r, kind) {
  const R = (a, b) => r.randint(a, b);
  switch (kind) {
    case 'a+bc': { const a = R(2, 20), b = R(2, 9), c = R(2, 9); return [`${a} + ${b} × ${c}`, [`${a} + ${b * c}`], a + b * c]; }
    case 'a-b/c': { const c = R(2, 9), q = R(2, 9), b = c * q, a = R(q + 1, q + 30); return [`${a} ${M} ${b} ÷ ${c}`, [`${a} ${M} ${q}`], a - q]; }
    case 'ab-cd': { const a = R(3, 9), b = R(3, 9), c = R(2, 6), d = R(2, 6); if (a * b <= c * d) return bidmasItem(r, kind); return [`${a} × ${b} ${M} ${c} × ${d}`, [`${a * b} ${M} ${c} × ${d}`, `${a * b} ${M} ${c * d}`], a * b - c * d]; }
    case '(a+b)c': { const a = R(2, 12), b = R(2, 12), c = R(2, 6); return [`(${a} + ${b}) × ${c}`, [`${a + b} × ${c}`], (a + b) * c]; }
    case 'a/(b-c)': { const d = R(2, 6), q = R(2, 9), b = R(d + 2, d + 12), c = b - d, a = d * q; return [`${a} ÷ (${b} ${M} ${c})`, [`${a} ÷ ${d}`], q]; }
    case 'a-(b+c)d': { const b = R(1, 5), c = R(1, 5), d = R(2, 4), a = R((b + c) * d + 1, (b + c) * d + 25); return [`${a} ${M} (${b} + ${c}) × ${d}`, [`${a} ${M} ${b + c} × ${d}`, `${a} ${M} ${(b + c) * d}`], a - (b + c) * d]; }
    case 'a^2+bc': { const a = R(2, 9), b = R(2, 6), c = R(2, 6); return [`${a}² + ${b} × ${c}`, [`${a * a} + ${b} × ${c}`, `${a * a} + ${b * c}`], a * a + b * c]; }
    case '(a-b)^2': { const b = R(1, 8), a = b + R(2, 7), c = R(1, 9); return [`(${a} ${M} ${b})² + ${c}`, [`${a - b}² + ${c}`, `${(a - b) ** 2} + ${c}`], (a - b) ** 2 + c]; }
    case 'a^3/b': { const a = r.choice([2, 4, 6]), b = r.choice([2, 4, 8].filter(x => (a ** 3) % x === 0)), c = R(2, 9); return [`${a}³ ÷ ${b} ${M} ${c}`, [`${a ** 3} ÷ ${b} ${M} ${c}`, `${a ** 3 / b} ${M} ${c}`], a ** 3 / b - c]; }
  }
}
function bidmas(r, opts) {
  const level = +((opts && opts.level) || 2), n = +((opts && opts.parts) || 3) === 2 ? 2 : 3;
  const pools = { 1: ['a+bc', 'a-b/c', 'ab-cd'], 2: ['(a+b)c', 'a/(b-c)', 'a-(b+c)d'], 3: ['a^2+bc', '(a-b)^2', 'a^3/b'] };
  // the parts build up, ending at the chosen level
  const ramp = n === 3 ? { 1: [1, 1, 1], 2: [1, 2, 2], 3: [1, 2, 3] }[level] : { 1: [1, 1], 2: [1, 2], 3: [2, 3] }[level];
  const used = new Set(), kinds = ramp.map(lv => { const k = r.choice(pools[lv].filter(x => !used.has(x))); used.add(k); return k; });
  const parts = [part('Work out')], check2 = [];
  let marks = 0;
  const items = kinds.map((k, i) => { let it; do { it = bidmasItem(r, k); } while (it[2] < 0); return { it, lv: ramp[i] }; });
  items.sort((x, y) => x.it[1].length - y.it[1].length || x.lv - y.lv);      // easiest first: fewest steps, then lower level
  items.forEach(({ it }, i) => {
    const [q, steps, ans] = it;
    check2.push([q, ans]);
    // set out down the page: each line equal to the one before with one thing worked out.
    // M1 for each step done in the right order, A1 for the answer
    parts.push(part(inl(q), 9 + 7 * steps.length, W(...steps.map(s => L(`= ${s}`, 'M1')), ANS(`= ${ans}`, 'A1')), 'abc'[i]));
    marks += steps.length + 1;
  });
  return { marks, parts, check2 };
}

/* ================================================================ Y6: fractions, decimals, percentages */
const FDP = [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [9, 10], [1, 20], [3, 20], [7, 20], [1, 25], [6, 25], [12, 25], [1, 8], [3, 8], [5, 8], [7, 8], [1, 50], [17, 50]];
const fdpDec = (n, d) => { let s = (n / d).toFixed(3).replace(/0+$/, ''); return s.endsWith('.') ? s.slice(0, -1) : s; };
const fdpPct = (n, d) => { const p = Math.round(n / d * 1000) / 10; return `${p}%`; };
function fdp(r) {
  const [n, d] = r.choice(FDP), given = r.choice(['f', 'd', 'p']);
  const cells = { f: F(n, d), d: fdpDec(n, d), p: fdpPct(n, d) };
  const blank = '<span class="fblank"></span>';
  const row = given === 'f' ? `${cells.f} = ${blank} = ${blank}` : given === 'd' ? `${blank} = ${cells.d} = ${blank}` : `${blank} = ${blank} = ${cells.p}`;
  const workA = given === 'f'
    ? W(L(`${n} ÷ ${d} = ${cells.d}`, 'A1'), ANS(`${cells.d} = ${cells.p}`, 'A1'))
    : given === 'd' ? W(L(`${cells.d} = ${(() => { const dp = (cells.d.split('.')[1] || '').length, den = 10 ** dp, num = Math.round(n / d * den), g = gcd(num, den); return g > 1 ? `${F(num, den)} = ${cells.f}` : cells.f; })()}`, 'A1'), ANS(`${cells.d} × 100 = ${cells.p}`, 'A1'))
      : W(L(`${cells.p} = ${cells.d}`, 'A1'), ANS(`= ${cells.f}`, 'A1'));
  const pa = part(`Fill in the gaps.<div class="calc fdprow">${row}</div><div class="fdphead"><span>fraction</span><span>decimal</span><span>percentage</span></div>`, 22, workA, 'a');
  // b: order a mixed list
  for (;;) {
    const picks = r.sample(FDP, 4), vals = picks.map(([a, b]) => a / b);
    if (new Set(vals.map(v => v.toFixed(4))).size < 4) continue;
    const forms = picks.map(([a, b], i) => [['f', 'd', 'p'][(i + r.randint(0, 2)) % 3], a, b]);
    const show = ([f, a, b]) => f === 'f' ? F(a, b) : f === 'd' ? fdpDec(a, b) : fdpPct(a, b);
    const order = forms.map((x, i) => [x, vals[i]]).sort((x, y) => x[1] - y[1]);
    const pb = part(`Write these in order, smallest first.<div class="calc">${forms.map(show).join(' &nbsp;&nbsp; ')}</div>`, 22,
      W(L(forms.map((x, i) => x[0] === 'p' ? null : `${show(x)} → ${Math.round(vals[i] * 1000) / 10}%`).filter(Boolean).join(', '), 'M1'), ANS(order.map(([x]) => show(x)).join(', '), 'A1')), 'b');
    return { marks: 4, parts: [pa, pb] };
  }
}

/* ================================================================ measures, sequences, statistics, ratio */
function metric(r) {
  const convs = [
    () => { const v = r.randint(11, 95) / 10; return [`${tidy(v * 10, 1)} kg`, 'g', `${Math.round(v * 1000)} g`]; },
    () => { const v = r.randint(1250, 9750); return [`${v} g`, 'kg', `${tidy(v, 3)} kg`]; },
    () => { const v = r.randint(105, 990); return [`${v} cm`, 'm', `${tidy(v, 2)} m`]; },
    () => { const v = r.randint(11, 95) / 10; return [`${tidy(v * 10, 1)} km`, 'm', `${Math.round(v * 1000)} m`]; },
    () => { const v = r.randint(125, 975) * 5; return [`${v} ml`, 'litres', `${tidy(v, 3)} litres`]; },
    () => { const v = r.randint(15, 95); return [`${v} mm`, 'cm', `${tidy(v, 1)} cm`]; },
    () => { const v = r.randint(105, 475) / 100; return [`${tidy(v * 100, 2)} litres`, 'ml', `${Math.round(v * 1000)} ml`]; },
  ];
  const [c1, c2] = r.sample(convs, 2).map(f => f());
  return { marks: 2, compact: true, parts: [part('Convert'), part(`${c1[0]} into ${c1[1]}`, 14, W(ANS(c1[2], 'A1')), 'a'), part(`${c2[0]} into ${c2[1]}`, 14, W(ANS(c2[2], 'A1')), 'b')] };
}

function sequences(r) {
  const neg = r.random() < 0.35, d = neg ? -r.randint(2, 9) : r.randint(2, 12), a = neg ? r.randint(40, 90) : r.randint(-8, 20);
  const t = i => a + (i - 1) * d, shown = [1, 2, 3, 4].map(t);
  const n = r.choice([10, 12, 15, 20]);
  const s = v => negTxt(v);
  return { marks: 3, parts: [part(`Here is a sequence.<div class="calc">${shown.map(s).join(', &nbsp;')}, …</div>`),
    part('Write down the next two terms.', 14, W(ANS(`${s(t(5))}, ${s(t(6))}`, 'A1')), 'a'),
    part(`Work out the ${n}th term.`, 20, W(L(`${d > 0 ? 'add' : 'subtract'} ${Math.abs(d)} each time: ${s(a)} ${d > 0 ? '+' : M} ${n - 1} × ${Math.abs(d)}`, 'M1'), ANS(s(t(n)), 'A1')), 'b')] };
}

function mean(r) {
  const k = r.randint(4, 6), m = r.randint(6, 30);
  let vals; for (;;) { vals = range(1, k - 1).map(() => r.randint(Math.max(1, m - 10), m + 10)); const last = m * k - vals.reduce((a, b) => a + b, 0); if (last > 0 && last < m + 15) { vals.push(last); break; } }
  const sum = vals.reduce((a, b) => a + b, 0);
  const pa = part(`Work out the mean of &nbsp;${vals.join(', &nbsp;')}`, 18, W(L(`${vals.join(' + ')} = ${sum}`, 'M1'), ANS(`${sum} ÷ ${k} = ${m}`, 'A1')), 'a');
  const k2 = r.randint(4, 5), m2 = r.randint(5, 20);
  let v2; for (;;) { v2 = range(1, k2 - 1).map(() => r.randint(Math.max(1, m2 - 8), m2 + 8)); const mm = m2 * k2 - v2.reduce((a, b) => a + b, 0); if (mm > 0) { v2.push(mm); break; } }
  const miss = v2[v2.length - 1], known = v2.slice(0, -1), ks = known.reduce((a, b) => a + b, 0);
  const pb = part(`The mean of ${k2} numbers is ${m2}. ${k2 === 5 ? 'Four' : 'Three'} of them are ${known.join(', ')}. What is the other number?`, 22,
    W(L(`${m2} × ${k2} = ${m2 * k2}`, 'M1'), L(`${known.join(' + ')} = ${ks}`), ANS(`${m2 * k2} ${M} ${ks} = ${miss}`, 'A1')), 'b');
  return { marks: 4, parts: [pa, pb] };
}

function ratio(r) {
  const a = r.randint(1, 5), b = r.randint(2, 7);
  if (gcd(a, b) > 1 || a === b) return ratio(r);
  if (r.random() < 0.5) {
    const one = r.randint(3, 12), tot = (a + b) * one, name1 = r.choice(NAMES), name2 = r.choice(NAMES.filter(x => x !== name1));
    return { marks: 4, parts: [part(`${name1} and ${name2} share £${tot} in the ratio ${a} : ${b}. How much does ${name2} get?`, 34,
      W(L(`${a} + ${b} = ${a + b} parts`, 'M1'), L(`${tot} ÷ ${a + b} = ${one}`, 'M1'), L(`${one} × ${b} = ${one * b}`, 'A1'), ANS(`£${one * b}`, 'U1')))] };
  }
  const k = r.randint(3, 9), [c1, c2] = r.sample(['red', 'blue', 'green', 'yellow', 'white'], 2);
  return { marks: 2, parts: [part(`In a bag, for every ${a} ${c1} bead${a > 1 ? 's' : ''} there are ${b} ${c2} beads. There are ${a * k} ${c1} beads. How many ${c2} beads are there?`, 26,
    W(L(`${a * k} ÷ ${a} = ${k}`, 'M1'), ANS(`${k} × ${b} = ${k * b}`, 'A1')))] };
}

/* ================================================================ problem solving pool */
const PROBLEMS = [];
const prob = (key, name, needs, fn) => PROBLEMS.push({ key, name, needs, fn });

prob('backwards', 'Working backwards', [], r => {
  if (r.random() < 0.5) {
    const d = r.choice([3, 4, 5, 8]), n = proper(r, d), left = (d - n) * r.randint(2, 9), start = left / (d - n) * d, name = r.choice(NAMES);
    return { marks: 3, parts: [part(`${name} spends ${F(n, d)} of their pocket money and has £${left} left. How much did ${name} have to start with?`, 40,
      W(L(`${F(d - n, d)} is left, so ${F(1, d)} → ${left} ÷ ${d - n} = ${left / (d - n)}`, 'M1'), L(`${left / (d - n)} × ${d} = ${start}`, 'A1'), ANS(`£${start}`, 'U1')))] };
  }
  let x, m, s; do { x = r.randint(3, 15); m = r.randint(3, 6); s = r.randint(4, 15); } while (x * m - s < 5);
  const res = x * m - s;
  return { marks: 2, parts: [part(`I think of a number. I multiply it by ${m}, then subtract ${s}. The answer is ${res}. What was my number?`, 40,
    W(L(`${res} + ${s} = ${res + s}`, 'M1'), ANS(`${res + s} ÷ ${m} = ${x}`, 'A1')))] };
});
prob('value', 'Better value', [], r => {
  const [it, its] = r.choice([['yoghurt', 'yoghurts'], ['pen', 'pens'], ['roll', 'rolls'], ['juice carton', 'juice cartons'], ['bar', 'bars']]);
  let n1, n2, u1, u2;
  for (;;) { n1 = r.randint(3, 8); n2 = r.randint(3, 10); u1 = r.randint(18, 75); u2 = u1 + r.choice([-6, -5, -4, -3, -2, 2, 3, 4, 5, 6]); if (n1 !== n2 && u2 > 10) break; }
  const p1 = n1 * u1, p2 = n2 * u2, better = u1 < u2 ? 'A' : 'B';
  return { marks: 3, parts: [part(`Pack A has ${n1} ${its} for ${money(p1)}. Pack B has ${n2} ${its} for ${money(p2)}. Which pack is better value? Show how you know.`, 40,
    W(L(`A: ${p1}p ÷ ${n1} = ${u1}p each`, 'M1'), L(`B: ${p2}p ÷ ${n2} = ${u2}p each`, 'M1'), ANS(`Pack ${better}, ${Math.abs(u1 - u2)}p cheaper per ${it}`, 'A1')))] };
});
prob('timetable', 'Timetables', [], r => {
  const stops = r.sample(['Lambourne', 'Ashby', 'Crowthorne', 'Mill Lane', 'High Street', 'Station', 'Park Road', 'Bridge End'], 4);
  const gaps = [r.randint(6, 18), r.randint(7, 22), r.randint(5, 15)];
  const starts = [], first = r.randint(7 * 12 + 2, 8 * 12) * 5, every = r.choice([20, 25, 30, 35]);
  for (let i = 0; i < 4; i++) starts.push(first + i * every);
  const times = starts.map(s => { const t = [s]; gaps.forEach(g => t.push(t[t.length - 1] + g)); return t; });
  const table = `<table class="tt"><tbody>${stops.map((s, i) => `<tr><th>${s}</th>${times.map(t => `<td>${hm(t[i])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const target = times[2][3] + r.randint(1, every - 1), arriveBy = target;
  const ok = times.filter(t => t[3] <= arriveBy).pop();
  const pa = part(`I need to be at ${stops[3]} by ${hm(arriveBy)}. What is the latest bus I can catch from ${stops[0]}?`, 14,
    W(L(`arrives ${hm(ok[3])}, before ${hm(arriveBy)}`, 'M1'), ANS(hm(ok[0]), 'A1')), 'a');
  const i1 = r.randint(0, 1), i2 = r.randint(2, 3), j = r.randint(0, 3);
  const pb = part(`How long does the journey from ${stops[i1]} to ${stops[i2]} take?`, 14, W(L(`${hm(times[j][i1])} → ${hm(times[j][i2])}`), ANS(`${times[j][i2] - times[j][i1]} minutes`, 'A1 U1')), 'b');
  return { marks: 4, parts: [part(`Here is part of a bus timetable.${table}`), pa, pb] };
});
prob('measures', 'Measures', [], r => {
  if (r.random() < 0.5) {
    const cap = r.choice([1.5, 2, 2.5, 3]) * 1000, g = r.choice([150, 175, 200, 225, 250, 125]), n = Math.min(Math.floor(cap / g) - 1, r.randint(3, 8));
    const left = cap - n * g;
    return { marks: 4, parts: [part(`A jug holds ${tidy(cap, 3)} litres of juice. ${n} glasses of ${g} ml are poured from it. How much juice is left? Give your answer in ml.`, 40,
      W(L(`${tidy(cap, 3)} litres = ${cap} ml`, 'M1'), L(`${n} × ${g} = ${n * g}`, 'M1'), ANS(`${cap} ${M} ${n * g} = ${left} ml`, 'A1 U1')))] };
  }
  const len = r.randint(3, 9), piece = r.choice([35, 40, 45, 60, 65, 75, 80, 85]);
  let n = Math.floor(len * 100 / piece) - r.randint(0, 2); if (len * 100 - n * piece === 0) n--;
  const left = len * 100 - n * piece;
  return { marks: 4, parts: [part(`A rope is ${len} m long. ${n} pieces, each ${piece} cm long, are cut from it. How much rope is left?`, 40,
    W(L(`${len} m = ${len * 100} cm`, 'M1'), L(`${n} × ${piece} = ${n * piece}`, 'M1'), ANS(`${len * 100} ${M} ${n * piece} = ${left} cm`, 'A1 U1')))] };
});
prob('multiples', 'Multiples in context', [], r => {
  const [a, b] = r.choice([[6, 8], [4, 6], [8, 12], [10, 15], [6, 9], [12, 18], [9, 12], [15, 20]]);
  if (r.random() < 0.5) {
    return { marks: 2, parts: [part(`One lighthouse flashes every ${a} seconds and another flashes every ${b} seconds. They flash together. How many seconds until they next flash together?`, 34,
      W(L(`${a}: ${range(1, lcm(a, b) / a).map(i => a * i).join(', ')}`), L(`${b}: ${range(1, lcm(a, b) / b).map(i => b * i).join(', ')}`, 'M1'), ANS(`${lcm(a, b)} seconds`, 'A1')))] };
  }
  const start = r.randint(8 * 4, 10 * 4) * 15;
  return { marks: 2, parts: [part(`Buses to the zoo leave every ${a} minutes and buses to the beach leave every ${b} minutes. Both leave together at ${hm(start)}. When do they next leave together?`, 34,
    W(L(`lowest common multiple of ${a} and ${b} = ${lcm(a, b)}`, 'M1'), ANS(hm(start + lcm(a, b)), 'A1')))] };
});
prob('mystery', 'Mystery number', [], r => {
  for (let tries = 0; tries < 200; tries++) {
    const lo = r.randint(2, 8) * 10, hi = lo + r.choice([20, 30]), m = r.choice([3, 4, 6, 7, 9]);
    const clue2 = r.choice(['sq+1', 'odd', 'digits', 'even']);
    const tests = { 'sq+1': x => Number.isInteger(Math.sqrt(x - 1)), odd: x => x % 2 === 1, even: x => x % 2 === 0, digits: x => String(x).split('').reduce((a, b) => a + +b, 0) === 9 };
    const words = { 'sq+1': 'I am one more than a square number.', odd: 'I am odd.', even: 'I am even.', digits: 'My digits add up to 9.' };
    const c = range(lo + 1, hi - 1).filter(x => x % m === 0 && tests[clue2](x));
    if (c.length !== 1) continue;
    return { marks: 2, parts: [part(`I am a number between ${lo} and ${hi}. I am a multiple of ${m}. ${words[clue2]} What number am I?`, 32,
      W(L(`multiples of ${m}: ${range(lo + 1, hi - 1).filter(x => x % m === 0).join(', ')}`, 'M1'), ANS(String(c[0]), 'A1')))] };
  }
  return null;
});
prob('consecutive', 'Number puzzles', [], r => {
  if (r.random() < 0.5) {
    const k = r.choice([3, 3, 4]), a = r.randint(8, 60), nums = range(a, a + k - 1), s = nums.reduce((x, y) => x + y, 0);
    return { marks: 2, parts: [part(`${k === 3 ? 'Three' : 'Four'} consecutive numbers add up to ${s}. What is the largest of the numbers?`, 32,
      W(L(k === 3 ? `${s} ÷ 3 = ${a + 1} (the middle one)` : `${s} ÷ 4 = ${tidy((a + 1.5) * 10, 1)} (between the middle two)`, 'M1'), L(nums.join(' + ') + ` = ${s}`), ANS(String(a + k - 1), 'A1')))] };
  }
  const big = r.randint(9, 40), small = r.randint(3, big - 2), s = big + small, d = big - small, n1 = r.choice(NAMES), n2 = r.choice(NAMES.filter(x => x !== n1));
  return { marks: 2, parts: [part(`${n1} and ${n2}’s ages add up to ${s}. ${n1} is ${d} years older than ${n2}. How old is ${n1}?`, 32,
    W(L(`${s} ${M} ${d} = ${2 * small}, &nbsp;${2 * small} ÷ 2 = ${small}`, 'M1'), ANS(`${small} + ${d} = ${big}`, 'A1')))] };
});
prob('coins', 'Coins', [], r => {
  const coins = [200, 100, 50, 20, 10, 5, 2, 1];
  const amt = r.randint(1, 4) * 100 + r.randint(1, 99);
  let left = amt; const used = [];
  for (const c of coins) while (left >= c) { used.push(c); left -= c; }
  const nm = c => c >= 100 ? `£${c / 100}` : `${c}p`;
  return { marks: 2, parts: [part(`What is the smallest number of coins needed to make ${money(amt)}? Coins: 1p, 2p, 5p, 10p, 20p, 50p, £1, £2.`, 30,
    W(L(used.map(nm).join(' + '), 'M1'), ANS(`${used.length} coins`, 'A1')))] };
});
prob('fencing', 'Composite shapes', [], r => {
  let W_, H, w, h; for (;;) { W_ = r.randint(7, 16); H = r.randint(6, 14); w = r.randint(2, W_ - 3); h = r.randint(2, H - 3); if (W_ * H < 200) break; }
  const per = 2 * (W_ + H), cost = r.choice([3, 4, 5, 6, 8, 12]);
  const svg = lShapeSvg(W_, H, w, h, { W: 1, H: 1, top: 1, rightLow: 1 }, 'm');
  return { marks: 4, parts: [part(withDia(`This is a plan of a garden. Fencing costs £${cost} per metre. How much does it cost to put fencing all the way round?`, svg), 30,
    W(L(`missing sides: ${w} m and ${h} m`, 'M1'), L(`perimeter = ${per} m`, 'M1'), L(`${per} × ${cost} = ${per * cost}`, 'A1'), ANS(`£${per * cost}`, 'U1')))] };
});
prob('negctx', 'Negative numbers in context', ['negatives'], r => {
  if (r.random() < 0.5) {
    const cities = r.sample(['Oslo', 'Moscow', 'Cairo', 'London', 'Ottawa', 'Rome', 'Helsinki', 'Madrid'], 2);
    const t1 = -r.randint(3, 18), t2 = r.randint(2, 25);
    return { marks: 2, parts: [part(`At midnight it is ${negTxt(t1)}°C in ${cities[0]} and ${t2}°C in ${cities[1]}. What is the difference in temperature?`, 30,
      W(L(`${negTxt(t1)} → 0 is ${-t1}, &nbsp;0 → ${t2} is ${t2}`, 'M1'), ANS(`${t2 - t1}°C`, 'A1 U1')))] };
  }
  const t = r.randint(-12, 6), drop = r.randint(5, 15), rise = r.randint(3, 12), end = t - drop + rise;
  return { marks: 2, parts: [part(`The temperature at 6 pm is ${negTxt(t)}°C. By midnight it has fallen by ${drop}°C. By 8 am it has risen by ${rise}°C. What is the temperature at 8 am?`, 30,
    W(L(`${negTxt(t)} ${M} ${drop} = ${negTxt(t - drop)}`, 'M1'), ANS(`${negTxt(t - drop)} + ${rise} = ${negTxt(end)}°C`, 'A1 U1')))] };
});
prob('amounts', 'Fractions and percentages of amounts', [], r => problemOld(r, r.choice(['spend', 'sale', 'class'])));
prob('recipe', 'Scaling recipes', [], r => problemOld(r, 'recipe'));
prob('ratio', 'Sharing in a ratio', ['ratio'], r => ratio(r));
prob('meanp', 'Averages', ['mean'], r => {
  const k = r.randint(4, 6), m = r.randint(20, 60), name = r.choice(NAMES);
  let vals; for (;;) { vals = range(1, k - 1).map(() => r.randint(m - 15, m + 15)); const need = m * (k) - vals.reduce((a, b) => a + b, 0); if (need > 0 && need <= 100) { vals.push(need); break; } }
  const known = vals.slice(0, -1), need = vals[vals.length - 1];
  return { marks: 3, parts: [part(`${name} has scored ${known.join(', ')} in ${k - 1} spelling tests (out of 100). What must ${name} score in the next test for a mean of ${m}?`, 36,
    W(L(`${m} × ${k} = ${m * k}`, 'M1'), L(`${known.join(' + ')} = ${known.reduce((a, b) => a + b, 0)}`, 'M1'), ANS(`${m * k} ${M} ${known.reduce((a, b) => a + b, 0)} = ${need}`, 'A1')))] };
});
prob('pctchange', 'Percentage change', ['percent_of_amount:2'], r => {
  const p = r.choice([10, 15, 20, 25, 30, 35, 40]), base = r.randint(4, 18) * 20, up = r.random() < 0.5, ch = base * p / 100, nw = up ? base + ch : base - ch;
  const what = up ? r.choice(['A gym membership costs', 'A bus fare is', 'A football club’s ticket costs']) : r.choice(['A games console costs', 'A coat costs', 'A bike costs']);
  return { marks: 3, parts: [part(`${what} £${base}. The price ${up ? 'goes up' : 'goes down'} by ${p}%. What is the new price?`, 34,
    W(L(`${p}% of ${base} = ${ch}`, 'M1'), L(`${base} ${up ? '+' : M} ${ch} = ${nw}`, 'A1'), ANS(`£${nw}`, 'U1')))] };
});

function probNeedsMet(p, topics) {
  return p.needs.every(need => need.includes(':')
    ? topics.some(t => t.startsWith(need.split(':')[0]) && t.endsWith(':' + need.split(':')[1]))
    : topics.some(t => t === need || t.startsWith(need + ':')));
}
function problemOrder() {                       // fixed shuffle of every type, so the cycle is the same each time
  const order = PROBLEMS.slice(), o = rng('problem-order');
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(o.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}
/* opts.types: keys allowed in the rotation (all if missing); opts._ptype: a type chosen for this prep only */
function problem(r, opts) {
  const ctx = (opts && opts._ctx) || { n: 1, k: 0, topics: [] };
  const allowed = opts && Array.isArray(opts.types) && opts.types.length ? opts.types : null;
  const met = PROBLEMS.filter(p => probNeedsMet(p, ctx.topics));
  let avail = met.filter(p => !allowed || allowed.includes(p.key));
  if (!avail.length) avail = met;
  const forced = opts && opts._ptype && PROBLEMS.find(p => p.key === opts._ptype);
  if (forced) { const q = forced.fn(r); if (q) { q.family = forced.name; q.familyKey = forced.key; q.forced = true; return q; } }
  const order = problemOrder().filter(p => avail.includes(p));
  for (let t = 0; t < order.length; t++) {
    const fam = order[(((ctx.n - 1 + ctx.k + t) % order.length) + order.length) % order.length];
    const q = fam.fn(r);
    if (q) { q.family = fam.name; q.familyKey = fam.key; return q; }
  }
}
/* ================================================================ catalogue */
const TOPICS = {
  dec_sub:           { short: 'Decimal −', name: 'Decimal subtraction', fn: decSub },
  frac_addsub:       { short: 'Fractions ±', name: 'Fraction + / −', fn: fracAddSub, opt: { key: 'kind', label: 'Denominators', values: [['either', 'Either kind'], ['coprime', 'Coprime'], ['multiple', 'One goes into the other']] } },
  mixed_sub:         { short: 'Mixed −', name: 'Mixed number subtraction', fn: mixedSub },
  frac_x_int:        { short: 'Fraction × int', name: 'Fraction × integer', fn: fracXInt, opt: { key: 'parts', label: 'Parts', values: [['one', 'One question'], ['two', 'a) fraction, b) mixed number']] } },
  frac_of_amount:    { short: 'Fraction of amount', name: 'Fraction of an amount', fn: fracOfAmount },
  percent_of_amount: { short: '% of amount', name: 'Percentage of an amount', fn: percentOfAmount, opt: { key: 'level', label: 'Level', values: [['1', '1: 10%, 25%… of amounts'], ['2', '2: adds increase / decrease, “as a %”']] } },
  scale:             { short: 'Number line', name: 'Number line', fn: scale },
  area_perim:        { short: 'Area & perimeter', name: 'Area and perimeter', fn: areaPerim, opt: { key: 'level', label: 'Shapes', values: [['1', 'Rectangles and L-shapes'], ['2', 'Adds triangles and parallelograms']] } },
  angles:            { short: 'Angles', name: 'Angles', fn: angles },
  volume:            { short: 'Volume', name: 'Volume of cuboids', fn: volume },
  long_mult:         { short: 'Long ×', name: 'Long multiplication', fn: longMult },
  short_div:         { short: 'Short ÷', name: 'Short division', fn: shortDiv },
  rounding:          { short: 'Rounding', name: 'Rounding and place value', fn: rounding },
  factors:           { short: 'Factors & primes', name: 'Factors, multiples and primes', fn: factorsQ },
  time_duration:     { short: 'Time: how long', name: 'Time: how long', fn: timeDuration },
  money:             { short: 'Money', name: 'Money', fn: moneyQ },
  time_end:          { short: 'Time: finish', name: 'Time: finishing time', fn: timeEnd },
  roman:             { short: 'Roman', name: 'Roman numerals', fn: romanQ },
  negatives:         { short: 'Negatives', name: 'Negative numbers', fn: negatives, opt: { key: 'level', label: 'Level', values: [['1', '1: + and −'], ['2', '2: adjacent signs'], ['3', '3: × and ÷ too']] } },
  bidmas:            { short: 'BIDMAS', name: 'Order of operations', fn: bidmas, opt: [{ key: 'parts', label: 'Parts', values: [['3', '3 parts'], ['2', '2 parts']] }, { key: 'level', label: 'Level', values: [['1', 'Up to × ÷ before + −'], ['2', 'Up to brackets'], ['3', 'Up to squares and cubes']] }] },
  fdp:               { short: 'FDP', name: 'Fractions, decimals and percentages', fn: fdp },
  metric:            { short: 'Metric units', name: 'Metric conversions', fn: metric },
  sequences:         { short: 'Sequences', name: 'Sequences', fn: sequences },
  mean:              { short: 'Mean', name: 'The mean', fn: mean },
  ratio:             { short: 'Ratio', name: 'Ratio', fn: ratio },
  problem:           { short: 'Problem', name: 'Problem solving', fn: problem },
  frac_x_frac:       { short: 'Fraction × fraction', name: 'Fraction × fraction', fn: fracXFrac },
  frac_div:          { short: 'Fraction ÷', name: 'Fraction ÷ fraction', fn: fracDiv },
  dec_mul:           { short: 'Decimal ×', name: 'Multiplying decimals', fn: decMul },
  dec_div:           { short: 'Decimal ÷ int', name: 'Decimal ÷ integer', fn: decDiv },
  mixed_muldiv:      { short: 'Mixed × ÷', name: 'Mixed number × and ÷', fn: mixedMulDiv },
};

const H = { M, gcd, lcm, range, assert, fmtDec, tidy, negTxt, money, Fr, F, Ff, MX, show, tidySteps, proper, L, ANS, W, TAGS, colSub, busStop, negItem, svgText, lShapeSvg, rectSvg, triSvg, cuboidSvg, raysSvg, triangleAnglesSvg, arcLabel, withDia };
const api = { TOPICS, rng, roman, gcd, Fr, colSub, PROBLEMS, probNeedsMet, H };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PrepGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
