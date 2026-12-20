// The layers that must run without a browser and give the same result on every machine (PLAN section 2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PURE = ['src/sim', 'src/data', 'src/ai', 'src/core'];

/** Results that differ between engines or runs. Math.sqrt is exact by the IEEE standard and therefore fine. */
const IMPURE = [
  [/\bMath\s*\.\s*(random|a?sinh?|a?cosh?|a?tanh?|atan2|pow|exp|expm1|log|log2|log10|log1p|hypot|cbrt)\b/g, 'use fixed.js and the match Rng'],
  [/\bMath\b(?!\s*\.\s*\w)/g, 'only ever write Math.name, or this test cannot see what is used'],
  [/\*\*/g, 'the power operator is Math.pow'],
  [/\bDate\b/g, 'the simulation has no clock'],
  [/\bperformance\b/g, 'the simulation has no clock'],
  [/\bcrypto\b/g, 'use the match Rng'],
];
const DOM = [
  [/\b(window|document|navigator|localStorage|sessionStorage|location|history)\b(?=\s*[.[(?])/g, 'no DOM'],
  [/\b(requestAnimationFrame|cancelAnimationFrame|queueMicrotask|fetch|addEventListener)\b/g, 'no browser functions'],
  [/\b((?:set|clear)(?:Timeout|Interval))\b/g, 'no timers'],
  [/\bnew\s+(Image|Audio|AudioContext|OffscreenCanvas|Path2D|Worker|XMLHttpRequest|WebSocket)\b/g, 'no browser objects'],
  [/\bglobalThis\b/g, 'no way around the rules'],
];
/** The loop is the one place where the outside world comes in. */
const LOOP_MAY = /^(requestAnimationFrame|cancelAnimationFrame|performance)$/;

function filesIn(folder) {
  const path = join(ROOT, folder);
  if (!existsSync(path)) return [];
  return readdirSync(path, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile() && e.name.endsWith('.js'))
    .map(e => join(e.parentPath, e.name));
}
const nameOf = path => relative(ROOT, path).split(sep).join('/');

/**
 * Blank out comments and the contents of strings, keeping line breaks, so that prose may mention what code must not use. Code inside
 * `${...}` stays. With `strings` true, string contents survive and only comments go.
 */
function codeOnly(source, strings = false) {
  let out = '', i = 0;
  const braces = []; // one entry per open template expression: depth of braces inside it
  const blank = text => text.replace(/[^\n]/g, ' ');
  const copyTemplate = () => { // from after ` or } up to the closing ` or the next ${
    let j = i;
    while (j < source.length && source[j] !== '`' && !(source[j] === '$' && source[j + 1] === '{')) j += source[j] === '\\' ? 2 : 1;
    out += strings ? source.slice(i, j) : blank(source.slice(i, j));
    if (source[j] === '`') { out += '`'; i = j + 1; } else { out += '${'; i = j + 2; braces.push(0); }
  };
  while (i < source.length) {
    const c = source[i], two = source.slice(i, i + 2);
    if (two === '//' || two === '/*') {
      const end = two === '//' ? source.indexOf('\n', i) : source.indexOf('*/', i) + 2;
      const stop = end < i ? source.length : end;
      out += blank(source.slice(i, stop)); i = stop;
    } else if (c === '/' && /(^|[=(,:;!&|?{}[\n]|return|=>)\s*$/.test(out.slice(-12))) { // a regular expression, not a division
      let j = i + 1, inClass = false;
      for (; source[j] !== '/' || inClass; j++) {
        if (source[j] === '\\') j++; else if (source[j] === '[') inClass = true; else if (source[j] === ']') inClass = false;
      }
      out += blank(source.slice(i, j + 1)); i = j + 1;
    } else if (c === '\'' || c === '"') {
      let j = i + 1;
      while (source[j] !== c) j += source[j] === '\\' ? 2 : 1;
      out += strings ? source.slice(i, j + 1) : c + blank(source.slice(i + 1, j)) + c; i = j + 1;
    } else if (c === '`') { out += c; i++; copyTemplate(); }
    else if (c === '}' && braces.at(-1) === 0) { braces.pop(); out += c; i++; copyTemplate(); }
    else {
      if (braces.length) { if (c === '{') braces[braces.length - 1]++; if (c === '}') braces[braces.length - 1]--; }
      out += c; i++;
    }
  }
  return out;
}

function violations(code, rules, allowed = /^$/) {
  const found = [];
  for (const [pattern, why] of rules) {
    for (const hit of code.matchAll(pattern)) {
      if (!allowed.test(hit[1] ?? hit[0])) found.push(`line ${code.slice(0, hit.index).split('\n').length}: ${hit[0].trim()} (${why})`);
    }
  }
  return found;
}

const importsOf = code => [...code.matchAll(/\b(?:from|import)\s*\(?\s*(['"`])([^'"`]+)\1/g)].map(hit => hit[2]);

test('the scanner sees code and nothing but code', () => {
  const scan = code => violations(codeOnly(code), [...IMPURE, ...DOM]).length;
  for (const bad of [
    'Math.random()', 'const a = Math . sin(1)', '`${Math.cos(2)}`', '`a${`b${Date.now()}`}`', 'x ** 2', 'const { sin } = Math', 'const M = Math;',
    'Math["sin"](1)', 'Math.atan2(y, x)', 'window.x', 'setTimeout(f)', '/a/.test(b) && Math.exp(1)', '"\\"" + Math.log(2)',
  ]) assert.equal(scan(bad), 1, bad);
  for (const fine of [
    '// Math.random()', '/* Date\n window.x */', '"Math.sin"', '`Date ${1} Math.cos`', 'Math.sqrt(2) + Math.max(1, 2)', "'it\\'s a Date'",
    '/** x ** 2 */ a / b / c', 'const update = 1', 'f.document', '/Date|`/.test(x)', 'updateDate(x)',
  ]) assert.equal(scan(fine), 0, fine);
  const imports = "import { a } from './a.js'; // from './no.js'\nconst b = await import(`../b.js`); export * from \"./c.js\";";
  assert.deepEqual(importsOf(codeOnly(imports, true)), ['./a.js', '../b.js', './c.js']);
});

test('sim, data, ai and core are free of clocks, engine-dependent maths and the DOM', () => {
  const problems = [];
  let count = 0;
  for (const folder of PURE) {
    for (const path of filesIn(folder)) {
      const name = nameOf(path), code = codeOnly(readFileSync(path, 'utf8'));
      count++;
      for (const v of violations(code, [...IMPURE, ...DOM], name === 'src/core/loop.js' ? LOOP_MAY : undefined)) problems.push(`${name} ${v}`);
    }
  }
  assert.ok(count >= 40, `only ${count} files scanned`);
  assert.deepEqual(problems, []);
});

test('each layer imports only what lies below it', () => {
  const allowed = {
    'src/sim': ['src/sim/', 'src/data/'],
    'src/data': ['src/data/', 'src/sim/'], // stage scripts use fixed.js and events.js
    'src/ai': ['src/ai/', 'src/sim/', 'src/data/'],
    'src/core': ['src/core/', 'src/sim/', 'src/data/', 'src/ai/'],
  };
  const problems = [];
  for (const folder of PURE) {
    for (const path of filesIn(folder)) {
      for (const target of importsOf(codeOnly(readFileSync(path, 'utf8'), true))) {
        if (target.includes('${')) continue; // a computed import cannot be checked here
        const name = target.startsWith('.') ? nameOf(resolve(dirname(path), target.replace(/\?.*$/, ''))) : target;
        if (!allowed[folder].some(prefix => name.startsWith(prefix))) problems.push(`${nameOf(path)} imports ${target}`);
        else if (!existsSync(join(ROOT, name))) problems.push(`${nameOf(path)} imports ${target}, which does not exist`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('nothing that is drawn every frame asks the canvas to smooth', () => {
  // With 'medium' or 'high' the GPU computes smaller versions of every stamped picture in every frame. One Snapbloom on the ground took a game of
  // 60 frames per second down to 47, and the JavaScript time showed nothing. Only code that bakes a picture once may do it.
  const may = { 'src/render/stages/paint.js': 2, 'src/render/items.js': 1 };
  for (const path of filesIn('src')) {
    const found = readFileSync(path, 'utf8').match(/imageSmoothingQuality\s*=\s*['"](medium|high)/g)?.length ?? 0, name = nameOf(path);
    assert.ok(found <= (may[name] ?? 0), `${name}: ${found} places, ${may[name] ?? 0} of them bake`);
  }
});
