const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const layout = fs.readFileSync(path.join(root, '_layouts/classic.html'), 'utf8');
const frog = fs.readFileSync(path.join(root, '_includes/blog_frog.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'resources/css/quirks.css'), 'utf8');
const bubbleCss = fs.readFileSync(path.join(root, 'resources/css/page-line.css'), 'utf8');
const source = fs.readFileSync(path.join(root, 'resources/quirks.js'), 'utf8');

test('the archive uses a native ribbit button instead of a refreshing Blog link', () => {
  assert.match(layout, /<button class="blog-quirk-trigger" type="button" aria-label="Blog: make the frog ribbit"/);
  assert.match(layout, /class="blog-label" aria-hidden="true">Blog<\/span>/);
  assert.match(layout, /class="frog-label" aria-hidden="true">Frog<\/span>/);
  assert.match(layout, /<\/button>\s*{% include blog_frog\.html %}/);
  assert.match(layout, /class="frog-status" role="status" aria-live="polite"/);
  assert.match(layout, /resources\/css\/quirks\.css.*relative_url/);
});

test('only the blog archive loads the effect; other pages keep the plain Blog link', () => {
  assert.match(layout, /{% if page\.name == 'blog\.md' %}\s*<link[^>]+quirks\.css[^>]+>\s*<script[^>]+quirks\.js[^>]+defer><\/script>\s*{% endif %}/);
  assert.match(layout, /{% if page\.name == 'blog\.md' %}\s*<span class="blog-quirk">[\s\S]+?{% else %}\s*<a href="\/blog">Blog<\/a>\s*{% endif %}/);
});

test('both labels share a grid cell so swapping them cannot shift navigation', () => {
  assert.match(css, /\.site-nav \.blog-quirk-trigger\{display:inline-grid;/);
  assert.match(css, /\.blog-label,\.blog-quirk-trigger \.frog-label\{grid-area:1 \/ 1;transition:none\}/);
  assert.match(css, /\.frog-label\{visibility:hidden\}/);
});

test('hover and keyboard focus both swap the label and reveal the frog', () => {
  for (const state of ['hover', 'focus-visible']) {
    assert.ok(css.includes(`.blog-quirk-trigger:${state} .blog-label{visibility:hidden}`));
    assert.ok(css.includes(`.blog-quirk-trigger:${state} .frog-label{visibility:visible}`));
    assert.ok(css.includes(`.blog-quirk-trigger:${state} + .blog-frog`));
  }
  assert.match(css, /@media\(hover:hover\) and \(pointer:fine\)/);
});

test('the decorative frog slides from the lower-left edge without blocking clicks', () => {
  assert.match(frog, /aria-hidden="true" focusable="false"/);
  assert.match(css, /position:fixed;left:0;bottom:24px/);
  assert.match(css, /pointer-events:none;visibility:hidden;transform:translateX\(-100%\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.blog-frog\{transition:none\}\.is-ribbiting \.frog-mouth\{animation:none\}\}/);
});

test('the sideways frog uses crisp pixel artwork with only an existing lip animated, never a throat pouch', () => {
  assert.match(frog, /viewBox="0 0 140 120" width="140" height="120" shape-rendering="crispEdges"/);
  assert.match(frog, /<g transform="scale\(4\)">/);
  assert.match(frog, /<path class="frog-mouth"/);
  assert.doesNotMatch(frog + css, /frog-throat/);
  assert.match(css, /\.is-ribbiting \.frog-mouth\{animation:frog-lip \.7s steps\(1,end\)\}/);
  assert.match(css, /@keyframes frog-lip\{[^}]+translateX\(0\)[^}]*\}[^}]+translateX\(-1px\)/);
  assert.doesNotMatch(css, /transform:scale\(/);
  assert.doesNotMatch(frog, /<text\b/);
  assert.match(css, /\.blog-frog\{[^}]+image-rendering:pixelated/);
  assert.doesNotMatch(frog, /<(?:circle|ellipse|image|use)\b/);
  for (const [, geometry] of frog.matchAll(/\bd="([^"]+)"/g)) {
    assert.doesNotMatch(geometry, /\d\.\d/, 'sprite coordinates stay on the pixel grid');
    assert.ok([...geometry.matchAll(/[a-z]/gi)].every(([command]) => /^[mhvz]$/i.test(command)),
      'sprite paths contain only horizontal and vertical steps');
  }
});

test('frog and duck share a retro bubble, with a downward-pointing frog tail and a separate live announcement', () => {
  assert.match(layout, /class="duck-bubble pixel-bubble" role="status"/);
  assert.match(layout, /class="frog-bubble pixel-bubble" aria-hidden="true" hidden/);
  assert.match(layout, /class="frog-status" role="status" aria-live="polite"/);
  assert.match(bubbleCss, /\.pixel-bubble\[hidden\]\{display:none\}/);
  assert.match(bubbleCss, /\.pixel-bubble\{[^}]+font:13px\/1\.5 monospace[^}]+pointer-events:none/);
  assert.match(bubbleCss, /\.pixel-bubble::before\{[^}]+border-top:2px solid var\(--duck-ink\)/);
  assert.match(css, /\.frog-bubble\{position:fixed;left:8px;bottom:156px/);
  assert.match(css, /\.frog-bubble::before\{top:auto;bottom:-8px;transform:rotate\(225deg\)\}/);
});

function setup({ unsupported = false, initError = false, resumeError = false, pendingResume = false } = {}) {
  const classes = new Set();
  const listeners = {};
  const timers = new Map();
  const contexts = [];
  const sources = [];
  const resumers = [];
  const errors = [];
  let timerId = 0;
  const trigger = {
    dataset: {},
    addEventListener: (name, callback) => { listeners[name] = callback; }
  };
  const frog = {
    classList: { add: name => classes.add(name), remove: name => classes.delete(name) },
    getBoundingClientRect: () => ({})
  };
  const status = { textContent: '' };
  const bubble = { textContent: '', hidden: true };
  class AudioContext {
    constructor() {
      if (initError) throw new Error('Cannot initialize audio');
      this.sampleRate = 8000;
      this.destination = {};
      contexts.push(this);
    }
    resume() {
      if (pendingResume) return new Promise(resolve => resumers.push(resolve));
      return resumeError ? Promise.reject(new Error('Audio blocked')) : Promise.resolve();
    }
    createBuffer(channels, length, sampleRate) {
      assert.equal(channels, 1);
      assert.equal(sampleRate, this.sampleRate);
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    }
    createBufferSource() {
      const source = {
        started: 0, stopped: 0, disconnected: 0,
        connect: destination => assert.equal(destination, this.destination),
        start() { this.started++; },
        stop() { this.stopped++; },
        disconnect() { this.disconnected++; }
      };
      sources.push(source);
      return source;
    }
  }
  const context = vm.createContext({
    document: { querySelector: selector => ({
      '.blog-quirk-trigger': trigger, '.blog-frog': frog, '.frog-status': status,
      '.frog-bubble': bubble
    })[selector] },
    window: unsupported ? {} : { AudioContext },
    console: { error: (...args) => errors.push(args) },
    setTimeout: (callback, delay) => {
      assert.equal(delay, 900);
      timers.set(++timerId, callback);
      return timerId;
    },
    clearTimeout: id => timers.delete(id)
  });
  vm.runInContext(source, context);
  return { classes, listeners, timers, contexts, sources, resumers, errors, status, bubble, context };
}

test('audio is created only on activation; clicking animates and plays a two-part croak', async () => {
  const state = setup();
  assert.equal(state.contexts.length, 0);
  assert.equal(state.sources.length, 0);
  assert.equal(state.bubble.hidden, true);
  await state.listeners.click();
  assert.equal(state.classes.has('is-ribbiting'), true);
  assert.equal(state.status.textContent, 'Ribbit!');
  assert.equal(state.bubble.textContent, 'Ribbit!');
  assert.equal(state.bubble.hidden, false);
  assert.equal(state.sources[0].started, 1);
  const samples = state.sources[0].buffer.getChannelData(0);
  assert.equal(samples.length, 5600);
  assert.ok(samples.every(sample => Number.isFinite(sample) && Math.abs(sample) <= .35));
  assert.ok(samples.slice(0, 1920).some(sample => Math.abs(sample) > .1));
  assert.ok(samples.slice(2720, 4640).some(sample => Math.abs(sample) > .1));
  assert.ok(samples.slice(2000, 2640).every(sample => sample === 0));
  assert.ok(samples.slice(4641).every(sample => sample === 0));
  state.timers.values().next().value();
  assert.equal(state.classes.has('is-ribbiting'), false);
  assert.equal(state.bubble.hidden, true);
});

test('repeat clicks restart the sound without overlapping sources or leaking timers', async () => {
  const state = setup();
  await state.listeners.click();
  const first = state.sources[0];
  await state.listeners.click();
  assert.equal(state.contexts.length, 1);
  assert.equal(first.stopped, 1);
  assert.equal(first.disconnected, 1);
  assert.equal(first.onended, null);
  assert.equal(state.sources[1].buffer, first.buffer);
  assert.equal(state.timers.size, 1);
  assert.equal(state.bubble.hidden, false);
  assert.equal(state.bubble.textContent, 'Ribbit!');
  state.sources[1].onended();
  assert.equal(state.sources[1].disconnected, 1);
  await state.listeners.click();
  assert.equal(state.sources[1].stopped, 0);
});

test('rapid clicks during a pending audio resume play only the latest ribbit', async () => {
  const state = setup({ pendingResume: true });
  const first = state.listeners.click();
  const second = state.listeners.click();
  state.resumers[1]();
  await second;
  state.resumers[0]();
  await first;
  assert.equal(state.sources.length, 1);
  assert.equal(state.sources[0].started, 1);
});

test('unsupported audio still shows the ribbit and explains the missing sound', () => {
  const state = setup({ unsupported: true });
  state.listeners.click();
  assert.equal(state.classes.has('is-ribbiting'), true);
  assert.match(state.status.textContent, /Audio is not supported/);
  assert.equal(state.bubble.textContent, state.status.textContent);
  assert.equal(state.bubble.hidden, false);
  assert.equal(state.sources.length, 0);
});

test('audio initialization and resume failures are announced and logged', async () => {
  for (const option of ['initError', 'resumeError']) {
    const state = setup({ [option]: true });
    await state.listeners.click();
    assert.match(state.status.textContent, /Audio could not/);
    assert.equal(state.bubble.textContent, state.status.textContent);
    assert.equal(state.bubble.hidden, false);
    assert.equal(state.errors.length, 1);
    assert.equal(state.sources.length, 0);
  }
});

test('the script ignores other pages and does not bind the button twice', () => {
  assert.doesNotThrow(() => vm.runInNewContext(source, {
    document: { querySelector: () => null }
  }));
  const state = setup();
  const handler = state.listeners.click;
  vm.runInContext(source, state.context);
  assert.equal(state.listeners.click, handler);
});
