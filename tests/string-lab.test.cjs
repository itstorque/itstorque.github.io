const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { controls, defaults, validateValue, readSettings, settingsURL } = require('../experiments/string-lab/string-lab.js');
const { settingsDefaults } = require('../resources/separator-strum.js');

const root = path.join(__dirname, '..');
const lab = path.join(root, 'experiments/string-lab');
const html = fs.readFileSync(path.join(lab, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(lab, 'string-lab.css'), 'utf8');
const source = fs.readFileSync(path.join(lab, 'string-lab.js'), 'utf8');

test('the classic noindex page loads the dedicated assets and provides exactly one padded string', () => {
  assert.match(html, /^---\nlayout: classic\nclassic: true\npermalink: \/experiments\/string-lab\/\ntitle: String playground\nnoindex: true\nsitemap: false\n---/);
  assert.match(html, /href="string-lab\.css"/);
  assert.match(html, /<script src="string-lab\.js" defer>/);
  assert.equal((html.match(/data-strum-string\b/g) || []).length, 1);
  assert.match(html, /<div id="string-lab-string"[^>]+data-strum-string/);
  assert.match(html, /Fixed end/);
  assert.match(html, /No click required/);
  assert.match(html, /hold and pull/);
  assert.match(html, /release by crossing the pull threshold/);
  assert.match(css, /\.string-lab-string \{ height: 24px; border-top: 2px solid var\(--c-pop\); \}/);
  assert.match(css, /\.string-lab-stage[^}]+padding: 155px 24px 145px/);
  assert.match(css, /width: min\(100%, var\(--string-lab-width, 720px\)\)/);
  assert.doesNotMatch(html, /<section\b|<hr\b/);
  assert.match(css, /@media \(max-width: 560px\)/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\)/);
});

test('Jekyll omits experiments, the old playground route and its assets from the site and sitemap', {
  skip: !process.env.EXPERIMENTS_BUILD_CHECK
}, () => {
  const site = path.join(root, '_site');
  for (const file of ['experiments', 'string-lab', 'string-lab.html', 'resources/string-lab.js', 'resources/css/string-lab.css']) {
    assert.equal(fs.existsSync(path.join(site, file)), false, `${file} must not be published`);
  }
  assert.doesNotMatch(fs.readFileSync(path.join(site, 'sitemap.xml'), 'utf8'), /\/experiments\/|\/string-lab\b/);
});

const expected = {
  frequency: [4.2, .5, 8, .1, 'strumFrequency'],
  damping: [1.8, 0, 12, .1, 'strumDamping'],
  threshold: [28, 4, 28, 1, 'strumThreshold'],
  lifetime: [4.4, .2, 8, .1, 'strumLifetime'],
  maxVelocity: [300, 0, 400, 10, 'strumMaxVelocity'],
  sensitivity: [1000, 50, 3000, 50, 'strumSensitivity'],
  maxModes: [64, 1, 128, 1, 'strumMaxModes'],
  width: [720, 200, 1000, 20, undefined]
};

test('native labeled controls, numeric outputs, and element overrides match the exact contract', () => {
  for (const [key, [value, min, max, step, dataset]] of Object.entries(expected)) {
    const input = html.match(new RegExp(`<input id="string-lab-${key}"[^>]+>`))?.[0];
    assert.ok(input, `${key} exists`);
    for (const [attribute, expectedValue] of Object.entries({ name: key, type: 'range', value, min, max, step })) {
      assert.match(input, new RegExp(`${attribute}="${expectedValue}"`));
    }
    assert.match(html, new RegExp(`<label for="string-lab-${key}">`));
    assert.match(html, new RegExp(`<output id="string-lab-${key}-value" for="string-lab-${key}" aria-live="off">${value}(?: [^<]+)?</output>`));
    const control = controls.find(item => item.key === key);
    assert.deepEqual([control.default, control.min, control.max, control.step, control.dataset], [value, min, max, step, dataset]);
    if (dataset) {
      const attribute = dataset.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
      assert.match(html, new RegExp(`data-${attribute}="${value}"`));
    }
  }
  assert.match(html, /<select id="string-lab-model" name="model"/);
  assert.match(html, /<option value="pluck" selected>/);
  assert.match(html, /<option value="harmonic">/);
  assert.match(html, /data-strum-model="pluck"/);
  assert.match(html, /<button id="string-lab-reset" type="button">Reset to defaults/);
  assert.match(html, /Independently controlled, not inferred from width, tension, or mass/);
  assert.match(html, /min\(8, max modes\) bands/);
});

test('without JavaScript defaults remain visible but controls are not advertised as working', () => {
  assert.match(html, /<fieldset id="string-lab-controls" disabled>/);
  assert.match(html, /<noscript>[\s\S]+static preview[\s\S]+disabled/);
  assert.match(html, /id="string-lab-bookmark"[^>]+hidden/);
  assert.match(html, /role="alert" hidden/);
  assert.match(html, /aria-label="String measurements" aria-live="off"/);
  assert.doesNotMatch(html, /id="string-lab-(?:position|speed|velocity|displacement|mode-count)"[^>]+role="status"/);
  assert.match(html, /Touch and keyboard can adjust the controls, but plucking needs a mouse or trackpad/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|clipboard|AudioContext|pointermove|preventDefault/);
});

test('URL restoration validates every setting and leaves absent settings at their defaults', () => {
  assert.deepEqual(readSettings(''), { settings: defaults(), errors: [] });
  const restored = readSettings('?frequency=8&damping=0&threshold=28&lifetime=8&maxVelocity=0&sensitivity=50&maxModes=128&model=harmonic&width=1000');
  assert.deepEqual(restored, {
    settings: { frequency: 8, damping: 0, threshold: 28, lifetime: 8, maxVelocity: 0, sensitivity: 50, maxModes: 128, model: 'harmonic', width: 1000 },
    errors: []
  });
  assert.equal(readSettings('?frequency=0.7').settings.frequency, .7);
  for (const control of controls.filter(item => !item.options)) {
    for (const value of [control.min, control.max, control.default]) {
      assert.equal(validateValue(control.key, String(value)), value);
    }
  }
});

test('playground defaults match the site-wide engine and explicit bookmarks retain their saved values', () => {
  assert.deepEqual(defaults(), { ...settingsDefaults, width: 720 });
  const preset = {
    frequency: 3, damping: 2, threshold: 28, lifetime: 8, maxVelocity: 240,
    sensitivity: 900, maxModes: 32, model: 'pluck', width: 720
  };
  const url = new URL(settingsURL('https://itstorque.com/experiments/string-lab/', preset));
  assert.deepEqual(readSettings(url.search), { settings: preset, errors: [] });
});

test('damping stays independent of frequency, including undamped, near-critical, and overdamped settings', () => {
  for (const damping of [0, 6.9, 12]) {
    const restored = readSettings(`?frequency=1.1&damping=${damping}`);
    assert.deepEqual(restored.errors, []);
    assert.equal(restored.settings.frequency, 1.1);
    assert.equal(restored.settings.damping, damping);
  }
});

test('invalid URL values, off-step values, duplicates, and malformed numbers are explicit errors', () => {
  for (const control of controls.filter(item => !item.options)) {
    for (const raw of ['', ' ', 'NaN', 'Infinity', '1e2', '0x10', '12px', 'null', '2,2',
      String(control.min - control.step), String(control.max + control.step), String(control.min + control.step / 2)]) {
      assert.throws(() => validateValue(control.key, raw), RangeError, `${control.key}=${raw}`);
      const result = readSettings(`?${control.key}=${encodeURIComponent(raw)}`);
      assert.equal(result.settings[control.key], control.default);
      assert.equal(result.errors.length, 1);
      assert.match(result.errors[0], new RegExp(`Invalid ${control.key}`));
    }
  }
  for (const raw of ['', 'PLUCK', 'piano', 'harmonic ']) assert.throws(() => validateValue('model', raw), RangeError);
  assert.throws(() => validateValue('unknown', 1), RangeError);
  const result = readSettings('?frequency=2.2&frequency=3&damping=5&model=bad&width=721');
  assert.equal(result.errors.length, 3);
  assert.match(result.errors[0], /only once/);
  assert.equal(result.settings.frequency, 4.2);
  assert.equal(result.settings.damping, 5);
  assert.equal(result.settings.model, 'pluck');
  assert.equal(result.settings.width, 720);
});

test('bookmarks round-trip settings, preserve unrelated parameters/hash, and reject invalid settings', () => {
  const settings = { ...defaults(), width: 200, model: 'harmonic', maxModes: 1, frequency: .5 };
  const url = new URL(settingsURL('https://itstorque.com/experiments/string-lab/?other=keep&width=400&width=600#tune', settings));
  assert.equal(url.pathname, '/experiments/string-lab/');
  assert.equal(url.hash, '#tune');
  assert.equal(url.searchParams.get('other'), 'keep');
  assert.equal(url.searchParams.getAll('width').length, 1);
  assert.deepEqual(readSettings(url.search), { settings, errors: [] });
  assert.throws(() => settingsURL(url.href, { ...settings, width: 721 }), RangeError);
});

function setup({ search = '', reduced = false, fine = true, engineError = '' } = {}) {
  const elements = new Map();
  const configured = [];
  const documentEvents = [];
  const preferences = new Map();
  const windowListeners = {};
  class Element {
    constructor(id) {
      this.id = id;
      this.dataset = {};
      this.value = '';
      this.textContent = '';
      this.hidden = false;
      this.disabled = true;
      this.listeners = {};
      this.properties = new Map();
      this.style = { setProperty: (key, value) => this.properties.set(key, value) };
    }
    addEventListener(name, callback) {
      (this.listeners[name] ||= []).push(callback);
    }
    dispatchEvent(event) {
      event.target ||= this;
      for (const callback of this.listeners[event.type] || []) callback(event);
      if (event.type === 'strum:configure') {
        configured.push({ target: this, bubbles: event.bubbles, dataset: { ...this.dataset }, width: elements.get('string-lab').properties.get('--string-lab-width') });
        if (engineError) this.dispatchEvent({ type: 'strum:error', detail: { message: engineError } });
      }
      if (event.bubbles) documentEvents.push(event);
      return true;
    }
    getBoundingClientRect() { return { width: 480 }; }
  }
  for (const match of html.matchAll(/\bid="([^"]+)"/g)) elements.set(match[1], new Element(match[1]));
  const element = elements.get('string-lab-string');
  const context = vm.createContext({
    URL, URLSearchParams,
    CustomEvent: class {
      constructor(type, options = {}) { this.type = type; Object.assign(this, options); }
    },
    document: { getElementById: id => elements.get(id) },
    window: {
      location: { search, href: `https://itstorque.com/experiments/string-lab/${search}#tune` },
      addEventListener: (name, callback) => { windowListeners[name] = callback; },
      matchMedia: query => {
        const media = {
          matches: query.includes('reduced-motion') ? reduced : fine,
          addEventListener: (name, callback) => { media.update = callback; }
        };
        preferences.set(query, media);
        return media;
      }
    }
  });
  vm.runInContext(source, context);
  return {
    elements, element, configured, documentEvents, preferences, windowListeners, context,
    input(key, value) {
      const input = elements.get(`string-lab-${key}`);
      input.value = String(value);
      input.dispatchEvent({ type: 'input' });
    },
    state(detail) { element.dispatchEvent({ type: 'strum:state', bubbles: true, detail }); },
    reset() { elements.get('string-lab-reset').dispatchEvent({ type: 'click' }); }
  };
}

test('initialization and every native input apply only element settings, then bubble configure from the string', () => {
  const state = setup();
  assert.equal(state.elements.get('string-lab-controls').disabled, false);
  assert.equal(state.configured.length, 1);
  for (const control of controls) {
    const value = control.options ? 'harmonic' : control.min;
    state.input(control.key, value);
    const event = state.configured.at(-1);
    assert.equal(event.target, state.element);
    assert.equal(event.bubbles, true);
    assert.equal(event.width, `${control.key === 'width' ? value : 720}px`);
    if (control.dataset) assert.equal(event.dataset[control.dataset], String(value));
    assert.equal(state.elements.get(`string-lab-${control.key}`).value, String(value));
    if (!control.options) assert.equal(state.elements.get(`string-lab-${control.key}-value`).textContent, `${value}${control.unit ? ` ${control.unit}` : ''}`);
  }
  assert.equal(state.configured.length, controls.length + 1);
  assert.equal(state.documentEvents.filter(event => event.type === 'strum:configure').length, controls.length + 1);
  assert.equal(state.element.dataset.strumFrequency, '0.5');
  assert.equal(state.element.dataset.strumWidth, undefined);
  assert.equal(state.elements.get('string-lab-visible-width').textContent, '480 px');
  assert.match(state.elements.get('string-lab-model-note').textContent, /1 equal bands/);
  assert.equal(state.elements.get('string-lab').dataset.strumFrequency, undefined);
});

test('URL restoration is visible, invalid bookmarks stay reported, and reset restores the entire contract', () => {
  const state = setup({ search: '?frequency=3.5&damping=99&width=600&model=harmonic' });
  assert.equal(state.element.dataset.strumFrequency, '3.5');
  assert.equal(state.element.dataset.strumDamping, '1.8');
  assert.equal(state.elements.get('string-lab-width').value, '600');
  const error = state.elements.get('string-lab-error');
  assert.equal(error.hidden, false);
  assert.match(error.textContent, /Invalid damping/);
  assert.match(error.textContent, /defaults/);
  state.input('width', 800);
  assert.equal(error.hidden, false);
  assert.match(error.textContent, /Invalid damping/);
  const bookmark = state.elements.get('string-lab-bookmark');
  assert.equal(bookmark.hidden, false);
  assert.deepEqual(readSettings(new URL(bookmark.href).search).errors, []);
  const beforeReset = state.configured.length;
  state.reset();
  assert.equal(state.configured.length, beforeReset + 1);
  for (const control of controls) {
    assert.equal(state.elements.get(`string-lab-${control.key}`).value, String(control.default));
    if (control.dataset) assert.equal(state.element.dataset[control.dataset], String(control.default));
  }
  assert.equal(state.elements.get('string-lab').properties.get('--string-lab-width'), '720px');
  assert.equal(error.hidden, true);
  assert.equal(error.textContent, '');
  assert.match(state.elements.get('string-lab-status').textContent, /Default settings restored/);
  assert.deepEqual(readSettings(new URL(bookmark.href).search), { settings: defaults(), errors: [] });
});

test('invalid runtime values do not configure or change the current settings/bookmark', () => {
  const state = setup();
  const bookmark = state.elements.get('string-lab-bookmark').href;
  state.input('width', 721);
  assert.equal(state.configured.length, 1);
  assert.equal(state.elements.get('string-lab-width').value, '720');
  assert.equal(state.elements.get('string-lab-bookmark').href, bookmark);
  assert.equal(state.elements.get('string-lab-error').hidden, false);
  assert.match(state.elements.get('string-lab-error').textContent, /Invalid width/);
  state.input('width', 740);
  assert.equal(state.elements.get('string-lab-error').hidden, true);
  assert.equal(state.configured.length, 2);
});

test('state events provide quiet live telemetry and preserve the last pluck on idle', () => {
  const state = setup();
  const text = id => state.elements.get(`string-lab-${id}`).textContent;
  state.state({ phase: 'held', position: .25, displacement: -5.25, speed: 140, velocity: 0, modeCount: 0 });
  assert.equal(text('phase'), 'Held');
  assert.equal(text('position'), '25.0%');
  assert.equal(text('displacement'), '-5.3 px');
  assert.equal(text('mode-count'), '');
  state.state({ phase: 'ringing', position: .75, displacement: 12, speed: 600, velocity: -120, modeCount: 48 });
  assert.equal(text('phase'), 'Ringing');
  assert.equal(text('position'), '75.0%');
  assert.equal(text('displacement'), '12.0 px');
  assert.equal(text('speed'), '600.0 px/s');
  assert.equal(text('velocity'), '-120.0 px/s');
  assert.equal(text('mode-count'), '48');
  state.state({ phase: 'idle', position: 0, displacement: 0, speed: 0, velocity: 0, modeCount: 0 });
  assert.equal(text('phase'), 'Idle');
  assert.equal(text('position'), '75.0%');
  assert.equal(text('mode-count'), '48');
  assert.equal(text('velocity'), '-120.0 px/s');
  assert.equal(text('status'), '');
  state.state({ phase: 'bad', position: .1 });
  assert.equal(text('phase'), 'Idle');
  state.state({ phase: 'held', position: 9, displacement: NaN, speed: Infinity });
  assert.equal(text('position'), '75.0%');
  assert.equal(text('speed'), '600.0 px/s');
  assert.equal(text('displacement'), '12.0 px');
});

test('telemetry reserves stable geometry even when live values grow or phase changes', () => {
  const readoutStyle = css.match(/\.string-lab-readouts dd \{([^}]+)\}/)?.[1];
  assert.ok(readoutStyle);
  for (const rule of ['width: 100%', 'height: 1.5em', 'line-height: 1.5', 'white-space: nowrap',
    'overflow: hidden', 'text-overflow: ellipsis', 'font-variant-numeric: tabular-nums']) {
    assert.ok(readoutStyle.includes(rule), rule);
  }
  assert.doesNotMatch(readoutStyle, /overflow-wrap/);
  assert.match(css, /\.string-lab-phase[^}]+flex: none; width: 90px/);
  assert.match(css, /\.string-lab-readouts[^}]+repeat\(5, minmax\(0, 1fr\)\)/);
  const state = setup();
  const width = state.elements.get('string-lab').properties.get('--string-lab-width');
  const configurations = state.configured.length;
  for (const detail of [
    { phase: 'held', position: 0, displacement: 0, speed: 0, velocity: 0, modeCount: 0 },
    { phase: 'ringing', position: 1, displacement: -123456.7, speed: 12345678.9, velocity: -400, modeCount: 128 },
    { phase: 'idle', position: 1, displacement: 0, speed: 12345678.9, velocity: -400, modeCount: 128 }
  ]) state.state(detail);
  assert.equal(state.elements.get('string-lab').properties.get('--string-lab-width'), width);
  assert.equal(state.configured.length, configurations);
  assert.equal(state.elements.get('string-lab-mode-count').textContent, '128');
  assert.equal(state.elements.get('string-lab-speed').textContent, '12345678.9 px/s');
  assert.equal(state.elements.get('string-lab-displacement').textContent, '-123456.7 px');
});

test('engine errors are visibly announced, including synchronous configuration failures', () => {
  const state = setup({ engineError: 'Frequency must be positive.' });
  const error = state.elements.get('string-lab-error');
  assert.equal(error.hidden, false);
  assert.equal(error.textContent, 'Frequency must be positive.');
  state.reset();
  assert.equal(error.hidden, false);
  assert.equal(state.elements.get('string-lab-status').textContent, '');
  state.element.dispatchEvent({ type: 'strum:error', detail: { message: '<script>not markup</script>' } });
  assert.equal(error.textContent, '<script>not markup</script>');
});

test('motion/pointer notices track media changes without overriding preferences or blocking controls', () => {
  const state = setup({ reduced: true, fine: false });
  assert.equal(state.elements.get('string-lab-reduced-motion').hidden, false);
  assert.equal(state.elements.get('string-lab-pointer-notice').hidden, false);
  assert.equal(state.elements.get('string-lab-controls').disabled, false);
  for (const media of state.preferences.values()) {
    media.matches = !media.matches;
    media.update();
  }
  assert.equal(state.elements.get('string-lab-reduced-motion').hidden, true);
  assert.equal(state.elements.get('string-lab-pointer-notice').hidden, true);
  state.input('threshold', 20);
  assert.equal(state.element.dataset.strumThreshold, '20');
  state.windowListeners.resize();
  assert.equal(state.elements.get('string-lab-visible-width').textContent, '480 px');
});

test('duplicate loads do not bind twice and other pages need no demo initialization', () => {
  const state = setup();
  vm.runInContext(source, state.context);
  state.input('frequency', 3);
  assert.equal(state.configured.length, 2);
  assert.doesNotThrow(() => vm.runInNewContext(source, { document: { getElementById: () => null } }));
});
