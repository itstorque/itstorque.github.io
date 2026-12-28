const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const {
  pluckModes, harmonicModes, displacement, createSampler, findCrossing, normalSpeed,
  releaseVelocity, releaseThreshold, resolveSettings, settingsDefaults
} = require('../resources/separator-strum.js');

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
  for (const time of [0, .1, .5, 4.4]) {
    assert.equal(displacement(modes, 0, time), 0);
    assert.equal(displacement(modes, 1, time), 0);
  }
  const gamma = 1.8;
  const omega = Math.sqrt((2 * Math.PI * 4.2) ** 2 - gamma ** 2);
  const time = .2;
  close(displacement(modes, .5, time),
    6 * Math.exp(-gamma * time) * (Math.cos(omega * time) + gamma / omega * Math.sin(omega * time)));
  close((displacement(modes, .5, 1e-8) - displacement(modes, .5, 0)) / 1e-8, 0, .0001);
  assert.ok(Math.abs(displacement(pluckModes(.5, 6), .5, 4.4)) < .03);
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

test('release speed uses perpendicular velocity in pixels per second, not horizontal motion or event count', () => {
  close(normalSpeed({ x: 0, y: 90, time: 0 }, { x: 1000, y: 110, time: 20 }), 1000);
  close(normalSpeed({ y: 110, time: 0 }, { y: 90, time: 20 }), 1000);
  close(normalSpeed({ y: 90, time: 0 }, { y: 90, time: 20 }), 0);
  close(normalSpeed({ y: 90, time: 0 }, { y: 100, time: 10 }),
    normalSpeed({ y: 90, time: 0 }, { y: 120, time: 30 }));
  assert.equal(normalSpeed({ y: 90, time: 20 }, { y: 110, time: 20 }), 0);
  assert.equal(normalSpeed({ y: 90, time: 20 }, { y: 110, time: 10 }), 0);
  assert.throws(() => normalSpeed({ y: 90, time: NaN }, { y: 110, time: 20 }), RangeError);
});

test('release velocity scales with speed and is bounded without changing the displacement or modes', () => {
  const speeds = [0, 20, 100, 500, 1000, 2000, 10000, 1e9];
  const velocities = speeds.map(speed => releaseVelocity(speed));
  assert.equal(velocities[0], 0);
  assert.ok(velocities.every((velocity, index) => velocity <= 300 &&
    (index === 0 || velocity > velocities[index - 1])));
  const slow = pluckModes(.5, 12, 64, releaseVelocity(100));
  const fast = pluckModes(.5, 12, 64, releaseVelocity(2000));
  assert.deepEqual(slow.map(mode => mode.number), fast.map(mode => mode.number));
  close(displacement(slow, .5, 0), displacement(fast, .5, 0));
  assert.ok(displacement(fast, .5, .02) > displacement(slow, .5, .02) + 2);
  for (const speed of [-1, NaN, Infinity]) assert.throws(() => releaseVelocity(speed), RangeError);
});

test('the damped modal solution reproduces both initial displacement and initial velocity', () => {
  const modes = harmonicModes(0, 12, 8, 120);
  close(displacement(modes, .5, 0), 12);
  close((displacement(modes, .5, 1e-7) - displacement(modes, .5, 0)) / 1e-7, 120, .001);
  const omega = Math.sqrt((2 * Math.PI * 4.2) ** 2 - 1.8 ** 2);
  const seconds = .2;
  close(displacement(modes, .5, seconds), Math.exp(-1.8 * seconds) *
    (12 * Math.cos(omega * seconds) + (120 + 1.8 * 12) / omega * Math.sin(omega * seconds)));
  const pluck = pluckModes(1 / 3, 12, 64, 120);
  assert.ok(pluck.every(mode => mode.number % 3 !== 0));
  pluck.forEach(mode => close(mode.velocity, mode.coefficient * 10));
  const values = createSampler(pluck, 100)(.2);
  values.forEach((value, index) => close(value, displacement(pluck, index / 100, .2)));
  assert.throws(() => pluckModes(.5, 12, 64, NaN), RangeError);
});

test('per-string settings preserve defaults and reject invalid or unknown parameters', () => {
  assert.deepEqual(resolveSettings(), settingsDefaults);
  assert.equal(Object.isFrozen(settingsDefaults), true);
  const custom = resolveSettings({ frequency: 1, threshold: 20, maxVelocity: 80, maxModes: 8 });
  assert.equal(custom.damping, 1.8);
  assert.equal(custom.threshold, 20);
  assert.deepEqual(settingsDefaults, {
    frequency: 4.2, damping: 1.8, lifetime: 4.4, threshold: 28,
    maxVelocity: 300, sensitivity: 1000, maxModes: 64, model: 'pluck'
  });
  for (const settings of [
    { frequency: 0 }, { damping: -1 }, { lifetime: 0 }, { threshold: Infinity },
    { maxVelocity: -1 }, { sensitivity: 0 }, { maxModes: 1.5 }, { model: 'invalid' },
    { unknown: 1 }, { constructor: 1 }, { frequency: '2' }
  ]) assert.throws(() => resolveSettings(settings), RangeError);
  assert.throws(() => resolveSettings(null), TypeError);
  assert.throws(() => displacement([], 0, 0, { frequency: 0 }), RangeError);
});

test('frequency and damping overrides drive the actual sampler, including critical and overdamped motion', () => {
  const modes = harmonicModes(0, 12, 8, 120);
  for (const settings of [
    { frequency: 1.5, damping: 0 },
    { frequency: 1, damping: 2 * Math.PI },
    { frequency: .5, damping: 8 },
    { frequency: .25, damping: 20 }
  ]) {
    close(displacement(modes, .5, 0, settings), 12);
    close((displacement(modes, .5, 1e-7, settings) - 12) / 1e-7, 120, .001);
    const sample = createSampler(modes, 100, settings);
    for (const time of [.01, .2, 1, 8]) {
      const values = sample(time);
      assert.ok(values.every(Number.isFinite));
      values.forEach((value, index) => close(value, displacement(modes, index / 100, time, settings)));
    }
  }
  const unforced = harmonicModes(0, 12);
  close(displacement(unforced, .5, .125, { frequency: 1, damping: 0 }), 12 / Math.sqrt(2));
  close(displacement(unforced, .5, .125, { frequency: 2, damping: 0 }), 0);
  const time = .2;
  close(displacement(modes, .5, time, { frequency: 1, damping: 2 * Math.PI }),
    Math.exp(-2 * Math.PI * time) * (12 + (120 + 2 * Math.PI * 12) * time));
  const natural = Math.PI;
  const rate = Math.sqrt(8 ** 2 - natural ** 2);
  close(displacement(unforced, .5, time, { frequency: .5, damping: 8 }),
    .5 * (12 + 8 * 12 / rate) * Math.exp((-8 + rate) * time) +
    .5 * (12 - 8 * 12 / rate) * Math.exp((-8 - rate) * time));
  assert.ok(displacement(unforced, .5, 1, { frequency: .5, damping: 8 }) > 0);
  close(releaseVelocity(500, { maxVelocity: 80, sensitivity: 500 }), 80 * Math.tanh(1));
});

function setup({ search = '', reduced = false, fine = true, tag = 'SECTION', boxed = false, settings = {}, withSecondString = false } = {}) {
  const windowListeners = {};
  const documentListeners = {};
  const frames = new Map();
  const overlays = [];
  const warnings = [];
  const errors = [];
  const events = [];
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
  const attributes = {
    frequency: 'strumFrequency', damping: 'strumDamping', lifetime: 'strumLifetime',
    threshold: 'strumThreshold', maxVelocity: 'strumMaxVelocity', sensitivity: 'strumSensitivity',
    maxModes: 'strumMaxModes', model: 'strumModel'
  };
  for (const [name, value] of Object.entries(settings)) target.dataset[attributes[name]] = String(value);
  target.dispatchEvent = event => { events.push(event); return true; };
  target.rect = { left: 10, right: 410, width: 400, top: 100, bottom: 300, height: 200 };
  target.getBoundingClientRect = () => target.rect;
  const other = element(tag);
  other.rect = { left: 10, right: 410, width: 400, top: 400, bottom: 600, height: 200 };
  other.getBoundingClientRect = () => other.rect;
  other.dispatchEvent = event => { events.push(event); return true; };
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
      querySelectorAll: () => withSecondString ? [target, other] : [target],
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
    CustomEvent: class {
      constructor(type, options) { this.type = type; Object.assign(this, options); }
    },
    console: { warn: message => warnings.push(message), error: (...args) => errors.push(args) }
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
  return { target, other, overlays, frames, move, step, motion, hover, windowListeners, documentListeners, warnings, errors, events };
}

test('ordinary separators hold to 28px, cap the kick at 300px/s, and ring for exactly 4.4 seconds', () => {
  const state = setup();
  assert.deepEqual(state.target.dataset, {});
  state.move(210, 90, 'mouse', 0, 0);
  state.move(210, 128.499, 'mouse', 0, 20);
  const svg = state.overlays[0];
  assert.equal(svg.dataset.strumPhase, 'held');
  assert.equal(svg.dataset.strumAmplitude, '27.999');
  assert.equal(state.frames.size, 0);
  state.move(210, 130, 'mouse', 0, 20.001);
  assert.equal(svg.dataset.strumPhase, 'ringing');
  assert.equal(svg.dataset.strumAmplitude, '28.000');
  assert.equal(svg.dataset.strumReleaseVelocity, '300.000');
  assert.equal(state.events.at(-1).detail.displacement, 28);
  assert.equal(state.events.at(-1).detail.velocity, 300);
  state.step(4399);
  assert.equal(state.overlays.length, 1);
  assert.doesNotMatch(svg.children[0].attributes.d, /NaN|Infinity/);
  state.step(4400);
  assert.equal(state.overlays.length, 0);
  assert.equal(state.frames.size, 0);
});

test('element settings control release threshold, model, mode cutoff, kick, and lifetime without changing defaults', () => {
  const state = setup({ settings: {
    threshold: 20, frequency: .5, damping: 8, maxVelocity: 80, sensitivity: 500,
    lifetime: 3, maxModes: 4, model: 'harmonic'
  } });
  state.move(210, 90);
  state.move(210, 120.4);
  assert.equal(state.overlays[0].dataset.strumPhase, 'held');
  state.move(210, 120.5);
  const svg = state.overlays[0];
  assert.equal(svg.dataset.strumThreshold, '20');
  assert.equal(svg.dataset.strumAmplitude, '20.000');
  assert.equal(svg.dataset.strumModel, 'harmonic');
  assert.equal(svg.dataset.strumModes, '3');
  assert.ok(Number(svg.dataset.strumReleaseVelocity) <= 80);
  assert.equal(state.events.at(-1).detail.phase, 'ringing');
  assert.equal(state.events.at(-1).detail.modeCount, 1);
  state.step(1500);
  assert.equal(state.overlays.length, 1);
  assert.doesNotMatch(svg.children[0].attributes.d, /NaN|Infinity/);
  state.step(3100);
  assert.equal(state.overlays.length, 0);
  assert.equal(state.events.at(-1).detail.phase, 'idle');
  assert.equal(state.events.at(-1).detail.modeCount, 1);
  const normal = setup();
  normal.move(210, 90);
  normal.move(210, 128.5);
  assert.equal(normal.overlays[0].dataset.strumThreshold, '28');
  assert.equal(normal.overlays[0].dataset.strumModel, 'pluck');
});

test('live reconfiguration cancels a pull and immediately applies the new settings', () => {
  const state = setup();
  state.move(210, 90);
  state.move(210, 106.5);
  state.target.dataset.strumThreshold = '6';
  state.target.dataset.strumMaxModes = '8';
  state.documentListeners['strum:configure']({ target: state.target });
  assert.equal(state.overlays.length, 0);
  assert.equal(state.frames.size, 0);
  assert.equal(state.events.at(-1).detail.phase, 'idle');
  assert.equal(state.events.at(-1).detail.modeCount, 0);
  state.move(210, 90);
  state.move(210, 107);
  assert.equal(state.overlays[0].dataset.strumAmplitude, '6.000');
  assert.equal(state.overlays[0].dataset.strumModes, '1,3,5,7');
  state.target.dataset.strumModel = 'harmonic';
  state.documentListeners['strum:configure']({ target: state.target });
  assert.equal(state.overlays.length, 0);
  assert.equal(state.frames.size, 0);
});

test('changing one string does not change or cancel another ringing string on the same page', () => {
  const state = setup({ withSecondString: true });
  state.move(210, 90);
  state.move(210, 130);
  state.move(210, 390);
  state.move(210, 430);
  assert.equal(state.overlays.length, 2);
  const other = state.overlays.find(svg => parseFloat(svg.style.top) > 300);
  state.target.dataset.strumThreshold = '6';
  state.target.dataset.strumFrequency = '8';
  state.documentListeners['strum:configure']({ target: state.target });
  assert.equal(state.overlays.length, 1);
  assert.equal(state.overlays[0], other);
  assert.equal(other.dataset.strumPhase, 'ringing');
  assert.equal(other.dataset.strumThreshold, '28');
  assert.equal(state.frames.size, 1);
  state.step(4500);
  assert.equal(state.overlays.length, 0);
});

test('bad element settings emit an explicit error and recover after valid reconfiguration', () => {
  for (const value of ['0', '', 'not-a-number']) {
    const state = setup({ settings: { threshold: value } });
    assert.equal(state.errors.length, 1);
    assert.equal(state.events[0].type, 'strum:error');
    assert.ok(state.events[0].detail.message);
    state.move(210, 90);
    state.move(210, 114);
    assert.equal(state.overlays.length, 0);
    state.target.dataset.strumThreshold = '12';
    state.documentListeners['strum:configure']({ target: state.target });
    state.move(210, 90);
    state.move(210, 114);
    assert.equal(state.overlays[0].dataset.strumPhase, 'ringing');
  }
});

test('large configured waves expand the overlay rather than clipping at the original 80px height', () => {
  const state = setup({ settings: { frequency: .5, damping: 0, threshold: 28, maxVelocity: 400, sensitivity: 50, maxModes: 1 } });
  state.move(210, 90, 'mouse', 0, 0);
  state.move(210, 130, 'mouse', 0, 10);
  state.step(400);
  const svg = state.overlays[0];
  const height = parseFloat(svg.style.height);
  assert.ok(height > 100);
  const center = height / 2;
  const ys = [...svg.children[0].attributes.d.matchAll(/[ML][^,]+,([^ ]+)/g)].map(match => Number(match[1]));
  assert.ok(ys.every(y => y >= 0 && y <= height));
  assert.equal(ys[0], center);
  assert.equal(ys.at(-1), center);
});

test('a caught string follows the cursor exactly and never vibrates below the release threshold', () => {
  const state = setup();
  state.move(210, 90);
  state.move(210, 106.5);
  const svg = state.overlays[0];
  assert.equal(releaseThreshold, 28);
  assert.equal(svg.dataset.strumPhase, 'held');
  assert.equal(svg.dataset.strumThreshold, '28');
  assert.equal(svg.dataset.strumAmplitude, '6.000');
  assert.equal(svg.children[0].attributes.d, 'M0,40 L200.000,46.000 L400,40');
  assert.equal(state.frames.size, 0);
  state.step(1000);
  assert.equal(svg.children[0].attributes.d, 'M0,40 L200.000,46.000 L400,40');
  state.move(310, 128.499);
  assert.equal(svg.dataset.strumPhase, 'held');
  assert.equal(svg.dataset.strumPosition, '0.750000');
  assert.equal(svg.children[0].attributes.d, 'M0,40 L300.000,67.999 L400,40');
  assert.equal(state.frames.size, 0);
  state.move(310, 128.5);
  assert.equal(svg.dataset.strumPhase, 'ringing');
  assert.equal(svg.dataset.strumAmplitude, '28.000');
  assert.equal(svg.dataset.strumPosition, '0.750000');
  assert.equal(state.frames.size, 1);
});

test('a cursor starting on the separator can pull in either direction without a preceding crossing', () => {
  for (const direction of [-1, 1]) {
    const state = setup();
    state.move(210, 100.5 - direction * .25);
    assert.equal(state.overlays[0].dataset.strumPhase, 'held');
    state.move(210, 100.5 + direction * 6);
    assert.equal(state.overlays[0].dataset.strumAmplitude, `${direction * 6}.000`);
    assert.equal(state.frames.size, 0);
    state.move(210, 100.5 + direction * 28);
    assert.equal(state.overlays[0].dataset.strumPhase, 'ringing');
    assert.equal(state.overlays[0].dataset.strumAmplitude, `${direction * 28}.000`);
  }
});

test('fast jumps release at the exact critical intersection rather than overshooting or using the final cursor position', () => {
  const state = setup();
  state.move(110, 90, 'mouse', 0, 0);
  state.move(310, 130, 'mouse', 0, 40);
  const svg = state.overlays[0];
  assert.equal(svg.dataset.strumPhase, 'ringing');
  assert.equal(svg.dataset.strumAmplitude, '28.000');
  assert.equal(svg.dataset.strumPosition, '0.731250');
  assert.equal(svg.dataset.strumSpeed, '1000.000');
  assert.equal(state.frames.size, 1);
  const exit = setup();
  exit.move(110, 90, 'mouse', 0, 0);
  exit.move(510, 170, 'mouse', 0, 40);
  assert.equal(exit.overlays[0].dataset.strumPhase, 'ringing');
  assert.equal(exit.overlays[0].dataset.strumAmplitude, '28.000');
  assert.equal(exit.overlays[0].dataset.strumPosition, '0.731250');
});

test('slow and fast pulls release from the same threshold but have different post-release motion in both models', () => {
  const peak = svg => Math.max(...[...svg.children[0].attributes.d.matchAll(/[ML][^,]+,([^ ]+)/g)]
    .map(match => Math.abs(Number(match[1]) - 40)));
  for (const search of ['', '?strum=harmonic']) {
    const slowState = setup({ search });
    slowState.move(210, 72.5, 'mouse', 0, 0);
    slowState.move(210, 128.5, 'mouse', 0, 560);
    const slow = slowState.overlays[0];
    slowState.step(10);
    const slowPeak = peak(slow);
    assert.equal(slow.dataset.strumSpeed, '100.000');
    assert.equal(slow.dataset.strumPhase, 'ringing');
    const fastState = setup({ search });
    fastState.move(210, 72.5, 'mouse', 0, 0);
    fastState.move(210, 128.5, 'mouse', 0, 28);
    const fast = fastState.overlays[0];
    fastState.step(10);
    assert.equal(fast.dataset.strumSpeed, '2000.000');
    assert.equal(fast.dataset.strumModes, slow.dataset.strumModes);
    assert.equal(fast.dataset.strumPosition, slow.dataset.strumPosition);
    assert.equal(fast.dataset.strumAmplitude, '28.000');
    assert.equal(slow.dataset.strumAmplitude, '28.000');
    assert.ok(peak(fast) > slowPeak + 1);
    assert.ok(Number(fast.dataset.strumReleaseVelocity) > Number(slow.dataset.strumReleaseVelocity) * 5);
  }
});

test('coalesced samples retain their own timestamps and match the same swipe delivered separately', () => {
  const separate = setup();
  for (const [y, time] of [[80, 0], [90, 10], [100, 20], [110, 30], [120, 40], [130, 50]]) separate.move(210, y, 'mouse', 0, time);
  const coalesced = setup();
  coalesced.move(210, 80, 'mouse', 0, 0);
  coalesced.windowListeners.pointermove({
    clientX: 210, clientY: 130, pointerType: 'mouse', buttons: 0, timeStamp: 50,
    getCoalescedEvents: () => [[90, 10], [100, 20], [110, 30], [120, 40], [130, 50]].map(([y, timeStamp]) =>
      ({ clientX: 210, clientY: y, timeStamp }))
  });
  assert.equal(coalesced.overlays.length, 1);
  assert.equal(coalesced.overlays[0].dataset.strumSpeed, '1000.000');
  assert.equal(coalesced.overlays[0].children[0].attributes.d, separate.overlays[0].children[0].attributes.d);
});

test('unresolvable timestamps release with zero velocity rather than an artificial kick', () => {
  const state = setup();
  state.move(210, 90, 'mouse', 0, 20);
  state.move(210, 130, 'mouse', 0, 20);
  assert.equal(state.overlays[0].dataset.strumSpeed, '0.000');
  assert.equal(state.overlays[0].dataset.strumAmplitude, '28.000');
  assert.equal(state.overlays[0].dataset.strumReleaseVelocity, '0.000');
});

test('a crossing replaces only the active border with a silent, fixed-end SVG and restores it after settling', () => {
  const state = setup();
  state.target.style.setProperty('border-top-color', '#123', 'important');
  assert.equal(state.frames.size, 0);
  state.move(210, 90);
  state.move(210, 130);
  assert.equal(state.overlays.length, 1);
  const svg = state.overlays[0];
  assert.equal(svg.attributes['aria-hidden'], 'true');
  assert.equal(svg.dataset.strumModel, 'pluck');
  assert.equal(svg.dataset.strumPosition, '0.500000');
  assert.ok(svg.dataset.strumModes.split(',').every(number => Number(number) % 2 === 1));
  assert.match(svg.children[0].attributes.d, /^M0\.000,40\.000 .*L400\.000,40\.000$/);
  assert.equal(state.target.style.getPropertyValue('border-top-color'), 'transparent');
  assert.equal(state.frames.size, 1);
  state.step(4500);
  assert.equal(state.overlays.length, 0);
  assert.equal(state.frames.size, 0);
  assert.equal(state.target.style.getPropertyValue('border-top-color'), '#123');
  assert.equal(state.target.style.getPropertyPriority('border-top-color'), 'important');
  assert.doesNotMatch(source, /AudioContext|new Audio|createBuffer/);
});

test('a released string can be caught and pulled again using the same overlay', () => {
  const state = setup({ search: '?strum=harmonic' });
  state.move(210, 90);
  state.move(210, 130);
  assert.equal(state.overlays[0].dataset.strumModes, '5');
  assert.equal(state.overlays[0].dataset.strumModel, 'harmonic');
  const svg = state.overlays[0];
  state.move(210, 90);
  assert.equal(state.overlays.length, 1);
  assert.equal(state.overlays[0], svg);
  assert.equal(state.frames.size, 0);
  assert.equal(svg.dataset.strumPhase, 'held');
  state.move(210, 70);
  assert.equal(svg.dataset.strumPhase, 'ringing');
  assert.equal(svg.dataset.strumAmplitude, '-28.000');
  assert.equal(state.frames.size, 1);
});

test('leaving the string or window releases the last held shape, while returning through rest cancels the pull', () => {
  for (const action of ['edge', 'window', 'cancel', 'button']) {
    const state = setup();
    state.move(210, 90);
    state.move(210, 106.5);
    if (action === 'edge') state.move(420, 108.5);
    if (action === 'window') state.documentListeners.pointerleave();
    if (action === 'cancel') state.windowListeners.pointercancel();
    if (action === 'button') state.move(210, 108.5, 'mouse', 1);
    assert.equal(state.overlays[0].dataset.strumPhase, 'ringing');
    assert.equal(state.overlays[0].dataset.strumAmplitude, '6.000');
    assert.equal(state.overlays[0].dataset.strumReleaseVelocity, '0.000');
    assert.equal(state.frames.size, 1);
  }
  const state = setup();
  state.move(210, 90);
  state.move(210, 106.5);
  state.move(210, 95);
  assert.equal(state.overlays.length, 0);
  assert.equal(state.frames.size, 0);
  assert.equal(state.target.style.getPropertyValue('border-top-color'), '');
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

test('both held and ringing strings are cleaned up on scrolling, resizing, and page exit', () => {
  for (const height of [106.5, 130]) {
    for (const action of ['scroll', 'resize', 'pagehide']) {
      const state = setup();
      state.move(210, 90);
      state.move(210, height);
      if (action === 'scroll') state.documentListeners.scroll();
      else state.windowListeners[action]();
      assert.equal(state.overlays.length, 0);
      assert.equal(state.frames.size, 0);
      assert.equal(state.target.style.getPropertyValue('border-top-color'), '');
    }
  }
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
