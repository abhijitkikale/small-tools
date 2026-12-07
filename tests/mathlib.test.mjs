// Run with: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

globalThis.ST = {};
const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'js');
(0, eval)(readFileSync(join(root, 'mathlib.js'), 'utf8'));
const M = ST.math;
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} is not close to ${b}`);
const ev = (s, scope, o) => M.evaluate(s, scope, o);

test('arithmetic and precedence', () => {
  assert.equal(ev('2+3*4'), 14);
  assert.equal(ev('2^3^2'), 512);
  assert.equal(ev('-2^2'), -4);
  assert.equal(ev('2^-1'), 0.5);
  assert.equal(ev('(1+2)(3+4)'), 21);
  assert.equal(ev('2(3+4)'), 14);
  assert.equal(ev('3x', { x: 4 }), 12);
  assert.equal(ev('10 - 2 - 3'), 5);
  assert.equal(ev('8/2/2'), 2);
  assert.equal(ev('5!'), 120);
  assert.equal(ev('10%'), 0.1);
  assert.equal(ev('2×3−1'), 5);
  assert.equal(ev('√16'), 4);
  assert.equal(ev('1/0'), Infinity);
});

test('smart percent only when asked', () => {
  assert.equal(ev('200+10%', {}, { smartPct: true }), 220);
  assert.equal(ev('200-10%', {}, { smartPct: true }), 180);
  assert.equal(ev('200*10%', {}, { smartPct: true }), 20);
  near(ev('200+10%'), 200.1);
});

test('functions, constants and angle modes', () => {
  near(ev('sin(pi/2)'), 1);
  near(ev('sin(30)', {}, { deg: true }), 0.5);
  assert.equal(ev('sin(180)', {}, { deg: true }), 0);
  assert.equal(ev('cos(90)', {}, { deg: true }), 0);
  near(ev('asin(1)', {}, { deg: true }), 90);
  near(ev('ln(e)'), 1);
  near(ev('log(1000)'), 3);
  near(ev('log(8,2)'), 3);
  assert.equal(ev('ncr(5,2)'), 10);
  assert.equal(ev('npr(5,2)'), 20);
  assert.equal(ev('mod(-1,5)'), 4);
  assert.equal(ev('gcd(12,18)'), 6);
  near(ev('3.5!'), 11.631728396567448, 1e-9);
  near(ev('2pi'), 2 * Math.PI);
  near(ev('sin x', { x: Math.PI / 2 }), 1);
});

test('errors are clear', () => {
  assert.throws(() => ev('2+'), /ends too soon/);
  assert.throws(() => ev('(2+3'), /Missing/);
  assert.throws(() => ev('2 $ 3'), /Unexpected/);
  assert.throws(() => ev('y+1'), /Unknown "y"/);
  assert.throws(() => ev('pow(2)'), /needs 2/);
});

test('number display', () => {
  assert.equal(M.fmt(1234567), '1,234,567');
  assert.equal(M.fmt(0.1 + 0.2), '0.3');
  assert.equal(M.fmt(1 / 3), '0.333333333333');
  assert.equal(M.fmt(Infinity), '∞');
  assert.match(M.fmt(1.5e20), /1\.5×10\^20/);
  assert.equal(M.fmt(-2.5), '−2.5');
});

test('symbolic derivative text', () => {
  const d = (s) => M.toText(M.derivative(s, 'x'));
  assert.equal(d('x^2'), '2x');
  assert.equal(d('x^3+2x'), '3x^2 + 2');
  assert.equal(d('sin(x)'), 'cos(x)');
  assert.equal(d('exp(x)'), 'exp(x)');
  assert.equal(d('ln(x)'), '1 / x');
  assert.equal(d('5'), '0');
});

test('derivative agrees with a numeric check on many functions', () => {
  const fns = ['x^3-2x+1', 'sin(x)*cos(2x)', 'exp(x)/x', 'ln(x^2+1)', 'sqrt(x)*x', 'atan(x)', 'x^x', '1/(x^2+1)', 'tan(x)', 'sinh(x)*x', '2^x', 'abs(x)*x'];
  for (const s of fns) {
    const c = M.compile(s), dc = M.compile(M.derivative(s, 'x'));
    for (const x of [0.7, 1.3, 2.1]) {
      const num = M.derivativeAt((t) => c.f({ x: t }), x);
      near(dc.f({ x }), num, 1e-5);
    }
  }
});

test('symbolic integral: F prime equals f', () => {
  const fns = ['x^2+3x', 'sin(2x)', 'cos(x)', 'exp(3x)', '1/x', '1/(2x+1)', '(3x+1)^4', 'sqrt(x)', '5', '4x^3', 'ln(x)', '3/(x+2)^2', 'sinh(x)', '2^x', 'e^(2x)', 'tan(x)'];
  for (const s of fns) {
    const F = M.antiderivative(s, 'x');
    assert.ok(F, 'no antiderivative for ' + s);
    const Fc = M.compile(F), f = M.compile(s);
    for (const x of [0.6, 1.4]) near(M.derivativeAt((t) => Fc.f({ x: t }), x), f.f({ x }), 1e-5);
  }
  assert.equal(M.antiderivative('sin(x)*x', 'x'), null);
  assert.equal(M.antiderivative('sin(x^2)', 'x'), null);
});

test('numeric integral', () => {
  const I = (s, a, b) => M.integral((x) => M.evaluate(s, { x }), a, b);
  near(I('sin(x)', 0, Math.PI).value, 2, 1e-9);
  near(I('x^2', 0, 1).value, 1 / 3, 1e-9);
  near(I('exp(-x^2)', -Infinity, Infinity).value, Math.sqrt(Math.PI), 1e-6);
  near(I('1/x^2', 1, Infinity).value, 1, 1e-6);
  near(I('1/sqrt(x)', 0, 1).value, 2, 1e-4);
  near(I('x', 3, 1).value, -4, 1e-9);
  near(I('sin(50x)', 0, Math.PI).value, 0, 1e-6);
  assert.equal(I('x', 2, 2).value, 0);
});

test('limits', () => {
  const L = (s, a) => M.limit((x) => M.evaluate(s, { x }), a);
  near(L('sin(x)/x', 0).value, 1, 1e-6);
  near(L('(x^2-1)/(x-1)', 1).value, 2, 1e-5);
  near(L('(1+1/x)^x', Infinity).value, Math.E, 1e-4);
  const dne = L('1/x', 0);
  assert.equal(dne.exists, false);
  assert.equal(dne.left, -Infinity);
  assert.equal(dne.right, Infinity);
  assert.equal(L('1/x^2', 0).value, Infinity);
  assert.equal(L('1/x', Infinity).value, 0);
});

test('roots', () => {
  const R = (s, a, b) => M.roots((x) => M.evaluate(s, { x }), a, b);
  const r1 = R('x^2-4', -10, 10);
  assert.equal(r1.length, 2); near(r1[0], -2, 1e-7); near(r1[1], 2, 1e-7);
  const r2 = R('sin(x)', 0.5, 10);
  assert.equal(r2.length, 3); near(r2[0], Math.PI, 1e-7); near(r2[2], 3 * Math.PI, 1e-7);
  const r3 = R('x^2', -3, 3);
  assert.equal(r3.length, 1); near(r3[0], 0, 1e-5);
  assert.equal(R('1/x', -5, 5).length, 0); // a pole is not a root
  assert.equal(R('x^2+1', -5, 5).length, 0);
});

test('engineering notation', () => {
  assert.equal(M.parseEng('4k7'), 4700);
  assert.equal(M.parseEng('4.7k'), 4700);
  near(M.parseEng('100n'), 1e-7);
  assert.equal(M.parseEng('2.2M'), 2.2e6);
  assert.equal(M.parseEng('1meg'), 1e6);
  assert.equal(M.parseEng('470'), 470);
  near(M.parseEng('10µ'), 1e-5);
  assert.equal(M.parseEng('2R2'), 2.2);
  assert.equal(M.parseEng('4.7kΩ'), 4700);
  assert.ok(Number.isNaN(M.parseEng('abc')));
  assert.equal(ST.eng(4700, 'Ω'), '4.7 kΩ');
  assert.equal(ST.eng(0.00047, 'F'), '470 µF');
  assert.equal(ST.eng(0.02, 'A'), '20 mA');
  assert.equal(ST.eng(1e6, 'Hz'), '1 MHz');
});

test('fractions', () => {
  assert.equal(M.fraction(0.75), '3/4');
  assert.equal(M.fraction(1 / 3), '1/3');
  assert.equal(M.fraction(-0.5), '−1/2');
  assert.equal(M.fraction(0.123456789), null);
  assert.equal(M.fraction(4), null);
});
