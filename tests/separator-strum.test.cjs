const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { pluckModes, harmonicModes, displacement, createSampler, findCrossing, normalSpeed, strumAmplitude } = require('../resources/separator-strum.js');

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

test('crossing strength uses perpendicular velocity in pixels per second, not horizontal motion or event count', () => {
  close(normalSpeed({ x: 0, y: 90, time: 0 }, { x: 1000, y: 110, time: 20 }), 1000);
  close(normalSpeed({ y: 110, time: 0 }, { y: 90, time: 20 }), 1000);
  close(normalSpeed({ y: 90, time: 0 }, { y: 90, time: 20 }), 0);
  close(normalSpeed({ y: 90, time: 0 }, { y: 100, time: 10 }),
    normalSpeed({ y: 90, time: 0 }, { y: 120, time: 30 }));
  assert.equal(normalSpeed({ y: 90, time: 20 }, { y: 110, time: 20 }), 0);
  assert.equal(normalSpeed({ y: 90, time: 20 }, { y: 110, time: 10 }), 0);
  assert.throws(() => normalSpeed({ y: 90, time: NaN }, { y: 110, time: 20 }), RangeError);
});

test('slow passes are visibly gentler and fast swipes saturate at 12px without altering the modes or their frequencies', () => {
  const speeds = [0, 20, 100, 500, 1000, 2000, 10000, 1e9];
  const amplitudes = speeds.map(strumAmplitude);
  assert.equal(amplitudes[0], .75);
  assert.ok(amplitudes.every((amplitude, index) => amplitude <= 12 &&
    (index === 0 || amplitude > amplitudes[index - 1])));
  assert.ok(strumAmplitude(100) < 2);
  assert.ok(strumAmplitude(2000) > 10);
  for (const seconds of [0, .2, .6]) {
    const slow = pluckModes(.5, strumAmplitude(100));
    const fast = pluckModes(.5, strumAmplitude(2000));
    assert.deepEqual(slow.map(mode => mode.number), fast.map(mode => mode.number));
    close(displacement(slow, .5, seconds) / strumAmplitude(100),
      displacement(fast, .5, seconds) / strumAmplitude(2000));
  }
  for (const speed of [-1, NaN, Infinity]) assert.throws(() => strumAmplitude(speed), RangeError);
});

function setup({ search = '', reduced = false, fine = true, tag = 'SECTION', boxed = false } = {}) {
  const windowListeners = {};
  const documentListeners = {};
  const frames = new Map();
  const overlays = [];
  const warnings = [];
  let frameId = 0;
  let clock = 0;
  let pointerTime = 0;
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
  const move = (x, y, pointerType = 'mouse', buttons = 0, timeStamp = pointerTime += 20) =>
    windowListeners.pointermove({ clientX: x, clientY: y, pointerType, buttons, timeStamp });
  const step = timestamp => {
    clock = timestamp;
    const callbacks = [...frames.values()];
    frames.clear();
    callbacks.forEach(callback => callback(timestamp));
  };
  return { target, overlays, frames, move, step, motion, hover, windowListeners, documentListeners, warnings };
}

test('identical slow and fast crossings produce measurably different SVG displacement in both models', () => {
  const peak = svg => Math.max(...[...svg.children[0].attributes.d.matchAll(/[ML][^,]+,([^ ]+)/g)]
    .map(match => Math.abs(Number(match[1]) - 20)));
  for (const search of ['', '?strum=harmonic']) {
    const state = setup({ search });
    state.move(210, 90, 'mouse', 0, 0);
    state.move(210, 110, 'mouse', 0, 200);
    const slow = state.overlays[0];
    const slowPeak = peak(slow);
    const slowModes = slow.dataset.strumModes;
    const slowPosition = slow.dataset.strumPosition;
    assert.equal(slow.dataset.strumSpeed, '100.000');
    assert.ok(slowPeak < 2);
    state.documentListeners.scroll();
    state.move(210, 90, 'mouse', 0, 1000);
    state.move(210, 110, 'mouse', 0, 1010);
    const fast = state.overlays[0];
    assert.equal(fast.dataset.strumSpeed, '2000.000');
    assert.equal(fast.dataset.strumModes, slowModes);
    assert.equal(fast.dataset.strumPosition, slowPosition);
    assert.ok(peak(fast) > 10);
    assert.ok(peak(fast) > slowPeak * 5);
    close(peak(fast) / slowPeak, strumAmplitude(2000) / strumAmplitude(100), .005);
    state.move(210, 90, 'mouse', 0, 1020);
    assert.ok(Number(state.overlays[0].dataset.strumAmplitude) < -10);
  }
});

test('coalesced samples retain their own timestamps and match the same swipe delivered separately', () => {
  const separate = setup();
  for (const [y, time] of [[80, 0], [90, 10], [100, 20], [110, 30]]) separate.move(210, y, 'mouse', 0, time);
  const coalesced = setup();
  coalesced.move(210, 80, 'mouse', 0, 0);
  coalesced.windowListeners.pointermove({
    clientX: 210, clientY: 110, pointerType: 'mouse', buttons: 0, timeStamp: 30,
    getCoalescedEvents: () => [[90, 10], [100, 20], [110, 30]].map(([y, timeStamp]) =>
      ({ clientX: 210, clientY: y, timeStamp }))
  });
  assert.equal(coalesced.overlays.length, 1);
  assert.equal(coalesced.overlays[0].dataset.strumSpeed, '1000.000');
  assert.equal(coalesced.overlays[0].children[0].attributes.d, separate.overlays[0].children[0].attributes.d);
});

test('unresolvable timestamps cause only a gentle strum, never an amplitude spike', () => {
  const state = setup();
  state.move(210, 90, 'mouse', 0, 20);
  state.move(210, 110, 'mouse', 0, 20);
  assert.equal(state.overlays[0].dataset.strumSpeed, '0.000');
  assert.equal(state.overlays[0].dataset.strumAmplitude, '0.750');
});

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
