const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { pluckModes, harmonicModes, displacement, createSampler, findCrossing } = require('../resources/separator-strum.js');

const source = fs.readFileSync(path.join(__dirname, '../resources/separator-strum.js'), 'utf8');
const close = (actual, expected, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);

test('a midpoint pluck excites only odd modes with the correct signed Fourier coefficients', () => {
  const modes = pluckModes(.5, 6);
  assert.equal(modes.length, 32);
  assert.ok(modes.every(mode => mode.number % 2 === 1));
  close(modes[0].coefficient, 48 / Math.PI ** 2);
  close(modes[1].coefficient, -48 / (9 * Math.PI ** 2));
});

test('rational crossing positions suppress exactly the modes whose nodes coincide with the pluck', () => {
  for (const denominator of [3, 4, 5, 8]) {
    const modes = pluckModes(1 / denominator, 6);
    assert.equal(modes.length, 64 - Math.floor(64 / denominator));
    assert.ok(modes.every(mode => mode.number % denominator !== 0));
  }
});

test('the retained spectrum reproduces a triangular pluck within 0.07px at representative positions', () => {
  for (const position of [.25, 1 / 3, .5, .7]) {
    const modes = pluckModes(position, 6);
    for (const x of [0, .1, .25, position, .5, .75, .9, 1]) {
      const triangle = x <= position ? 6 * x / position : 6 * (1 - x) / (1 - position);
      close(displacement(modes, x, 0), triangle, .07);
    }
  }
});

test('the string has fixed endpoints, correct damping, and zero initial velocity', () => {
  const modes = harmonicModes(0, 6);
  for (const time of [0, .1, .5, 1.4]) {
    assert.equal(displacement(modes, 0, time), 0);
    assert.equal(displacement(modes, 1, time), 0);
  }
  const gamma = 4.2;
  const omega = Math.sqrt((2 * Math.PI * 2.2) ** 2 - gamma ** 2);
  const time = .2;
  close(displacement(modes, .5, time),
    6 * Math.exp(-gamma * time) * (Math.cos(omega * time) + gamma / omega * Math.sin(omega * time)));
  close((displacement(modes, .5, 1e-7) - displacement(modes, .5, 0)) / 1e-7, 0, .0001);
  assert.ok(Math.abs(displacement(pluckModes(.5, 6), .5, 1.4)) < .03);
});

test('single-harmonic mode maps eight equal bands to eight exact standing waves', () => {
  for (let number = 1; number <= 8; number++) {
    const modes = harmonicModes((number - .5) / 8, 6);
    assert.deepEqual(modes, [{ number, coefficient: 6 }]);
    for (let node = 0; node <= number; node++) close(displacement(modes, node / number, 0), 0);
    for (let lobe = 0; lobe < number; lobe++) close(displacement(modes, (lobe + .5) / number, 0), 6 * (-1) ** lobe);
  }
  assert.equal(harmonicModes(1, 6)[0].number, 8);
});

test('cached spatial sampling agrees with the analytic modal sum', () => {
  const modes = pluckModes(.37, -6);
  const sample = createSampler(modes, 100);
  for (const time of [0, .123, .8]) {
    const values = sample(time);
    assert.equal(values.length, 101);
    values.forEach((value, index) => close(value, displacement(modes, index / 100, time)));
  }
});

test('anchored plucks are motionless, near-end plucks remain finite, and invalid model inputs fail explicitly', () => {
  assert.deepEqual(pluckModes(0, 6), []);
  assert.deepEqual(pluckModes(1, 6), []);
  assert.deepEqual(pluckModes(.3, 0), []);
  assert.ok(pluckModes(1e-8, 6).every(mode => Number.isFinite(mode.coefficient)));
  for (const position of [-.1, 1.1, NaN, Infinity]) assert.throws(() => pluckModes(position, 6), RangeError);
  assert.throws(() => harmonicModes(.5, NaN), RangeError);
  assert.throws(() => pluckModes(.5, 6, 0), RangeError);
  assert.throws(() => pluckModes(.5, 6, 1.5), RangeError);
  assert.throws(() => displacement([], .5, -1), RangeError);
});

test('crossings use the actual line intersection, including fast diagonal passes', () => {
  const line = { left: 0, right: 100, y: 10 };
  assert.deepEqual(findCrossing({ x: 10, y: 0 }, { x: 90, y: 20 }, line), { position: .5, direction: 1 });
  assert.deepEqual(findCrossing({ x: 30, y: 20 }, { x: 30, y: 0 }, line), { position: .3, direction: -1 });
  assert.equal(findCrossing(null, { x: 50, y: 20 }, line), null);
  assert.equal(findCrossing({ x: 50, y: 0 }, { x: 60, y: 0 }, line), null);
  assert.equal(findCrossing({ x: -20, y: 0 }, { x: -10, y: 20 }, line), null);
  assert.equal(findCrossing({ x: 50, y: 10 }, { x: 50, y: 20 }, line), null);
  assert.deepEqual(findCrossing({ x: 50, y: 0 }, { x: 50, y: 10 }, line), { position: .5, direction: 1 });
});

function setup({ search = '', reduced = false, fine = true, tag = 'SECTION', boxed = false } = {}) {
  const windowListeners = {};
  const documentListeners = {};
  const frames = new Map();
  const overlays = [];
  const warnings = [];
  let frameId = 0;
  let clock = 0;
  class Style {
    constructor() { this.values = new Map(); this.priorities = new Map(); }
    getPropertyValue(name) { return this.values.get(name) || ''; }
    getPropertyPriority(name) { return this.priorities.get(name) || ''; }
    setProperty(name, value, priority = '') { this.values.set(name, value); this.priorities.set(name, priority); }
    removeProperty(name) { this.values.delete(name); this.priorities.delete(name); }
  }
  function element(tagName) {
    return {
      tagName, style: new Style(), dataset: {}, attributes: {}, children: [], isConnected: true,
      setAttribute(name, value) { this.attributes[name] = String(value); },
      append(child) { this.children.push(child); },
      remove() { overlays.splice(overlays.indexOf(this), 1); }
    };
  }
  const target = element(tag);
  target.rect = { left: 10, right: 410, width: 400, top: 100, bottom: 300, height: 200 };
  target.getBoundingClientRect = () => target.rect;
  const motion = { matches: reduced, addEventListener: (_, callback) => { motion.change = callback; } };
  const hover = { matches: fine, addEventListener: (_, callback) => { hover.change = callback; } };
  const context = vm.createContext({
    window: {
      location: { search },
      matchMedia: query => query.includes('reduced-motion') ? motion : hover,
      addEventListener: (name, callback) => { windowListeners[name] = callback; }
    },
    document: {
      hidden: false,
      body: { append: overlay => overlays.push(overlay) },
      querySelectorAll: () => [target],
      createElementNS: (_, name) => element(name),
      addEventListener: (name, callback) => { documentListeners[name] = callback; }
    },
    getComputedStyle: item => ({
      borderLeftWidth: boxed ? '1px' : '0px',
      borderRightWidth: boxed ? '1px' : '0px',
      getPropertyValue: name => {
        if (name.endsWith('width')) return name === 'border-top-width' || tag === 'HR' ? '1px' : '0px';
        if (name.endsWith('style')) return 'solid';
        return item.style.getPropertyValue(name) || '#abc';
      }
    }),
    performance: { now: () => clock },
    requestAnimationFrame: callback => { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: id => frames.delete(id),
    URLSearchParams,
    console: { warn: message => warnings.push(message) }
  });
  vm.runInContext(source, context);
  const move = (x, y, pointerType = 'mouse', buttons = 0) =>
    windowListeners.pointermove({ clientX: x, clientY: y, pointerType, buttons });
  const step = timestamp => {
    clock = timestamp;
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(callback => callback(timestamp));
  };
  return { target, overlays, frames, move, step, motion, hover, windowListeners, documentListeners, warnings };
}

test('a crossing replaces only the active border with a silent, fixed-end SVG and restores it after settling', () => {
  const state = setup();
  state.target.style.setProperty('border-top-color', '#123', 'important');
  assert.equal(state.frames.size, 0);
  state.move(210, 90);
  state.move(210, 110);
  assert.equal(state.overlays.length, 1);
  const svg = state.overlays[0];
  assert.equal(svg.attributes['aria-hidden'], 'true');
  assert.equal(svg.dataset.strumModel, 'pluck');
  assert.equal(svg.dataset.strumPosition, '0.500000');
  assert.ok(svg.dataset.strumModes.split(',').every(number => Number(number) % 2 === 1));
  assert.match(svg.children[0].attributes.d, /^M0\.000,20\.000 .*L400\.000,20\.000$/);
  assert.equal(state.target.style.getPropertyValue('border-top-color'), 'transparent');
  assert.equal(state.frames.size, 1);
  state.step(1500);
  assert.equal(state.overlays.length, 0);
  assert.equal(state.frames.size, 0);
  assert.equal(state.target.style.getPropertyValue('border-top-color'), '#123');
  assert.equal(state.target.style.getPropertyPriority('border-top-color'), 'important');
  assert.doesNotMatch(source, /AudioContext|new Audio|createBuffer/);
});

test('the alternate model is selectable and repeated crossings reuse one overlay and frame loop', () => {
  const state = setup({ search: '?strum=harmonic' });
  state.move(210, 90);
  state.move(210, 110);
  assert.equal(state.overlays[0].dataset.strumModes, '5');
  assert.equal(state.overlays[0].dataset.strumModel, 'harmonic');
  const svg = state.overlays[0];
  state.move(310, 90);
  assert.equal(state.overlays.length, 1);
  assert.equal(state.overlays[0], svg);
  assert.equal(state.frames.size, 1);
});

test('reduced motion, touch, dragging, coarse pointers, and boxed borders do not strum', () => {
  for (const options of [{ reduced: true }, { fine: false }, { boxed: true }]) {
    const state = setup(options);
    state.move(210, 90);
    state.move(210, 110);
    assert.equal(state.overlays.length, 0);
  }
  for (const [type, buttons] of [['touch', 0], ['mouse', 1]]) {
    const state = setup();
    state.move(210, 90, type, buttons);
    state.move(210, 110, type, buttons);
    assert.equal(state.overlays.length, 0);
  }
});

test('scrolling and preference changes cancel strums and clear stale crossing coordinates', () => {
  const state = setup();
  state.move(210, 90);
  state.documentListeners.scroll();
  state.move(210, 110);
  assert.equal(state.overlays.length, 0);
  state.move(210, 90);
  assert.equal(state.overlays.length, 1);
  state.motion.matches = true;
  state.motion.change();
  assert.equal(state.overlays.length, 0);
  assert.equal(state.frames.size, 0);
  assert.equal(state.target.style.getPropertyValue('border-top-color'), '');
});

test('hidden separators are skipped and a horizontal rule is treated as one string', () => {
  const state = setup({ tag: 'HR' });
  state.target.rect.height = 0;
  state.move(210, 90);
  state.move(210, 110);
  assert.equal(state.overlays.length, 1);
  const hidden = setup();
  hidden.target.rect.width = 0;
  hidden.move(210, 90);
  hidden.move(210, 110);
  assert.equal(hidden.overlays.length, 0);
});

test('the global head loads strums on all layouts, and unknown model names are reported', () => {
  const head = fs.readFileSync(path.join(__dirname, '../_includes/head.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '../resources/css/separator-strum.css'), 'utf8');
  assert.match(head, /resources\/separator-strum\.js.*defer/);
  assert.match(head, /resources\/css\/separator-strum\.css/);
  assert.match(css, /pointer-events:none/);
  const state = setup({ search: '?strum=unknown' });
  assert.equal(state.warnings.length, 1);
});
