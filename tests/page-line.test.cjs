const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const layout = read('_layouts/classic.html');
const css = read('resources/css/page-line.css');
const spriteSource = read('_includes/pixel_duck.html');
const source = read('resources/page-line.js');
const bankSource = read('resources/duck-hot-takes.js');
const pinPost = '/blog/2025_01_05_pin_analysis/';

class Element {
  constructor(tag = 'div') {
    this.tagName = tag;
    this.attributes = new Map();
    this.properties = new Map();
    this.dataset = {};
    this.children = [];
    this.listeners = {};
    this.style = { setProperty: (name, value) => this.properties.set(name, value) };
    this.rect = { left: 12, top: 0, bottom: 44 };
    this.hidden = false;
  }
  addEventListener(name, callback) {
    (this.listeners[name] ||= []).push(callback);
  }
  fire(name, event = {}) {
    for (const listener of this.listeners[name] || []) listener({ target: this, ...event });
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  hasAttribute(name) { return this.attributes.has(name); }
  removeAttribute(name) { this.attributes.delete(name); }
  toggleAttribute(name, force) {
    if (force) this.setAttribute(name, '');
    else this.removeAttribute(name);
  }
  append(...children) {
    children.forEach(child => { child.parent = this; this.children.push(child); });
  }
  replaceChildren(...children) {
    this.children.forEach(child => { child.parent = null; });
    this.children = [];
    this.append(...children);
  }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter(child => child !== this);
    this.parent = null;
  }
  querySelector(selector) { return this.selectors?.[selector] || null; }
  getBoundingClientRect() { return this.rect; }
  contains(element) { return element === this || this.children.some(child => child.contains(element)); }
  closest() { return this.editable ? this : null; }
  focus() { this.ownerDocument.activeElement = this; this.fire('focus'); }
  cloneNode() { return new Element(this.tagName); }
}

function setup({
  width = 1164, hidden = false, bank, article = false, observer = true,
  themeError = false, random = () => .25, storage = new Map(),
  navigationType = 'navigate', storageFailure, mood, authorMode = false
} = {}) {
  let now = 0;
  let timerId = 0;
  const timers = new Map();
  const errors = [];
  const warnings = [];
  const document = new Element('document');
  document.hidden = hidden;
  const window = new Element('window');
  const visits = [];
  window.location = { pathname: '/', assign: url => visits.push(url) };
  window.innerHeight = 800;
  window.scrollY = 0;
  window.performance = { getEntriesByType: () => [{ type: navigationType }] };
  window.sessionStorage = {
    getItem(key) {
      if (storageFailure === 'read') throw new Error('Storage access denied');
      return storage.get(key) ?? null;
    },
    setItem(key, value) {
      if (storageFailure === 'write') throw new Error('Storage writes denied');
      storage.set(key, String(value));
    },
    removeItem(key) {
      if (storageFailure === 'write') throw new Error('Storage writes denied');
      storage.delete(key);
    }
  };
  let paints = 0;
  window.activateDuckMode = () => {
    if (themeError) throw new Error('Cannot paint');
    paints++;
  };
  const selectors = Object.fromEntries([
    '.page-line-toggle', '.page-line-scene', '.page-line-walker',
    '.pixel-duck', '.duck-drops', '.duck-parade', '.duck-bubble'
  ].map(selector => [selector, new Element()]));
  const line = new Element();
  line.dataset.expanded = 'false';
  line.dataset.pinPost = pinPost;
  if (authorMode) line.dataset.authorMode = 'true';
  if (mood) line.dataset.duckMood = mood;
  line.clientWidth = width;
  line.offsetHeight = 48;
  line.selectors = selectors;
  const layoutReads = [];
  line.getBoundingClientRect = () => {
    layoutReads.push({ expanded: line.dataset.expanded, ready: line.dataset.pixelDuckReady });
    return line.rect;
  };
  const toggle = selectors['.page-line-toggle'];
  toggle.disabled = true;
  toggle.setAttribute('aria-expanded', 'false');
  const scene = selectors['.page-line-scene'];
  scene.hidden = true;
  scene.inert = true;
  const duck = selectors['.page-line-walker'];
  const sprite = selectors['.pixel-duck'];
  duck.selectors = { '.pixel-duck': sprite };
  duck.append(sprite);
  scene.append(duck, selectors['.duck-parade']);
  const drops = selectors['.duck-drops'];
  drops.clientWidth = width;
  drops.clientHeight = 3200;
  drops.hidden = true;
  drops.inert = true;
  const bubble = selectors['.duck-bubble'];
  bubble.hidden = true;
  line.append(toggle, scene, bubble);
  document.append(line, drops);
  for (const element of [line, ...Object.values(selectors)]) element.ownerDocument = document;
  const end = article ? new Element() : null;
  if (end) end.rect = { top: 2000, bottom: 2040 };
  document.querySelector = selector => ({ '.page-line': line, '.article-end': end, '.duck-drops': drops })[selector] || null;
  document.createElement = tag => new Element(tag);
  document.createElementNS = (_, tag) => new Element(tag);
  const observers = [];
  if (observer) {
    window.IntersectionObserver = class {
      constructor(callback) { this.callback = callback; observers.push(this); }
      observe(element) { this.element = element; }
      disconnect() { this.disconnected = true; }
    };
  }
  const context = vm.createContext({
    window, document,
    Math: Object.assign(Object.create(Math), { random }),
    Date: { now: () => now },
    getComputedStyle: () => ({ transform: 'matrix(1, 0, 0, 1, 0, 0)' }),
    console: {
      error: (...args) => errors.push(args),
      warn: (...args) => warnings.push(args)
    },
    setTimeout: (callback, delay) => {
      timers.set(++timerId, { at: now + delay, callback });
      return timerId;
    },
    clearTimeout: id => timers.delete(id)
  });
  vm.runInContext(bankSource, context);
  if (bank !== undefined) window.DUCK_HOT_TAKES = bank;
  vm.runInContext(source, context);

  function advance(ms) {
    const target = now + ms;
    let runs = 0;
    for (;;) {
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > target) break;
      assert.ok(++runs < 200, 'timer loop did not settle');
      now = next[1].at;
      timers.delete(next[0]);
      next[1].callback();
    }
    now = target;
  }
  const press = (key, options = {}) => document.fire('keydown', {
    target: new Element(), key, ...options
  });
  return {
    line, toggle, scene, duck, sprite, bubble, end, observers, timers, errors, warnings, layoutReads,
    document, window, context, advance, press, visits,
    drops: selectors['.duck-drops'], parade: selectors['.duck-parade'],
    get paints() { return paints; },
    open: () => toggle.fire('click'),
    movePointer: (clientX = 32, clientY = 22, pointerType = 'mouse') =>
      document.fire('pointermove', { pointerType, clientX, clientY }),
    type: word => [...word].forEach(key => press(key)),
    activeAdvance: ms => {
      for (let elapsed = 0; elapsed < ms; elapsed += 1000) {
        advance(Math.min(1000, ms - elapsed));
        document.fire('pointermove');
      }
    }
  };
}

test('the bar has separate native toggle, duck, and paintbrush surfaces, never nested buttons', () => {
  assert.match(layout, /<div class="page-line" data-expanded="false"[^>]*{% if page\.duck_mood == 'horrified' %} data-duck-mood="horrified"{% endif %}>/);
  assert.ok(layout.includes(`data-pin-post="{{ '${pinPost}' | relative_url }}"`));
  assert.match(layout, /<button class="page-line-toggle"[^>]+aria-expanded="false"[^>]+disabled><\/button>/);
  assert.match(layout, /id="page-line-scene" hidden inert/);
  assert.match(layout, /aria-controls="page-line-scene duck-drops"/);
  assert.match(layout, /<div class="duck-drops" id="duck-drops" hidden inert><\/div>/);
  assert.match(layout, /<button class="page-line-walker" type="button" aria-label="Ask the duck for a hot take">/);
  assert.match(layout, /role="status" aria-live="polite" aria-atomic="true" hidden/);
  assert.ok(layout.indexOf('duck-hot-takes.js') < layout.indexOf('resources/page-line.js'));
  assert.match(layout, /{% include duck_treasures\.html %}/);
});

test('Author Mode opens the duck bar even on reload, prevents collapse, and restores the ordinary bar on exit', () => {
  const state = setup({ authorMode: true, navigationType: 'reload' });
  assert.equal(state.line.dataset.expanded, 'true');
  assert.equal(state.scene.hidden, false);
  assert.equal(state.toggle.disabled, true);
  state.press('Escape');
  assert.equal(state.line.dataset.expanded, 'true');
  delete state.line.dataset.authorMode;
  state.window.fire('author-mode-change', { detail: { active: false } });
  assert.equal(state.line.dataset.expanded, 'false');
  assert.equal(state.scene.hidden, true);
  assert.equal(state.toggle.disabled, false);
  state.open();
  assert.equal(state.line.dataset.expanded, 'true');
});

test('enabling Author Mode on the settings page expands the duck immediately', () => {
  const state = setup();
  state.line.dataset.authorMode = 'true';
  state.window.fire('author-mode-change', { detail: { active: true } });
  assert.equal(state.line.dataset.expanded, 'true');
  assert.equal(state.toggle.disabled, true);
});

test('Author Mode never schedules treasure drops, including after activity, visibility changes, or cached returns', () => {
  const state = setup({ authorMode: true });
  assert.equal(state.drops.hidden, true);
  assert.equal(state.drops.inert, true);
  assert.equal(state.timers.size, 1, 'only the idle timer is scheduled');
  state.activeAdvance(60000);
  state.document.hidden = true;
  state.document.fire('visibilitychange');
  state.document.hidden = false;
  state.document.fire('visibilitychange');
  state.window.fire('pagehide', { persisted: true });
  state.window.fire('pageshow', { persisted: true });
  state.activeAdvance(30000);
  assert.equal(state.drops.children.length, 0);
  assert.equal(state.timers.size, 1);
  assert.equal(state.line.dataset.expanded, 'true');
});

test('enabling Author Mode clears falling treasures and pending drops; normal drops work again after exit', () => {
  const state = setup();
  state.open();
  state.activeAdvance(45000);
  assert.equal(state.drops.children.length, 4);
  const brush = state.drops.children.find(child => child.dataset.item === 'paintbrush');
  assert.ok(brush);
  state.document.activeElement = brush;
  const pendingDrop = [...state.timers.values()].find(timer => timer.callback.name === 'dropTreasure');
  assert.ok(pendingDrop);
  state.line.dataset.authorMode = 'true';
  state.window.fire('author-mode-change', { detail: { active: true } });
  assert.equal(state.drops.children.length, 0);
  assert.equal(state.drops.hidden, true);
  assert.equal(state.drops.inert, true);
  assert.equal(state.document.activeElement, state.duck);
  assert.ok([...state.timers.values()].every(timer => timer.callback.name !== 'dropTreasure'));
  pendingDrop.callback();
  state.activeAdvance(30000);
  assert.equal(state.drops.children.length, 0);
  delete state.line.dataset.authorMode;
  state.window.fire('author-mode-change', { detail: { active: false } });
  state.open();
  assert.equal(state.drops.hidden, false);
  assert.equal(state.drops.inert, false);
  state.advance(11000);
  assert.equal(state.drops.children.length, 1);
});

test('Author Mode starts open on every navigation type even when ordinary duck storage says closed', () => {
  for (const navigationType of ['navigate', 'reload', 'back_forward']) {
    const state = setup({
      authorMode: true, navigationType, storage: new Map([['duck-bar-open', 'false']])
    });
    assert.equal(state.line.dataset.expanded, 'true', navigationType);
    assert.equal(state.toggle.getAttribute('aria-expanded'), 'true');
    assert.equal(state.scene.hidden, false);
    assert.equal(state.toggle.disabled, true);
    state.window.fire('pagehide', { persisted: true });
    state.window.fire('pageshow', { persisted: true });
    assert.equal(state.line.dataset.expanded, 'true');
    state.press('Escape');
    assert.equal(state.line.dataset.expanded, 'true');
  }
});

test('the bar rests at 8px, teases at 12px, and expands to exactly six times its resting height', () => {
  assert.match(css, /--page-line-rest-height:8px/);
  assert.match(css, /\.page-line\{[^}]*height:var\(--page-line-rest-height\)/);
  assert.match(css, /\.page-line\[data-expanded="false"\]:has\(\.page-line-toggle:focus-visible\)\{height:12px/);
  assert.match(css, /@media\(hover:hover\) and \(pointer:fine\)/);
  assert.match(css, /data-expanded="false"[^}]+height:12px/);
  assert.match(css, /\.page-line\[data-expanded="true"\]\{height:calc\(var\(--page-line-rest-height\)\*6\)\}/);
  assert.match(css, /body:has\(> \.page-line\[data-expanded="true"\]\)\{padding-top:calc\(var\(--page-line-rest-height\)\*5\)\}/);
});

test('activation toggles expansion, inert state, and accessible labels using native keyboard buttons', () => {
  const state = setup();
  assert.equal(state.toggle.disabled, false);
  assert.equal(state.timers.size, 0);
  state.open();
  assert.equal(state.toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(state.line.dataset.expanded, 'true');
  assert.equal(state.toggle.getAttribute('aria-label'), 'Hide little pixel duck');
  assert.equal(state.scene.hidden, false);
  assert.equal(state.scene.inert, false);
  assert.equal(state.drops.hidden, false);
  assert.equal(state.drops.inert, false);
  assert.equal(state.scene.contains(state.drops), false);
  assert.equal(state.toggle.listeners.keydown, undefined);
  state.open();
  assert.equal(state.scene.hidden, true);
  assert.equal(state.scene.inert, true);
  assert.equal(state.drops.hidden, true);
  assert.equal(state.drops.inert, true);
  assert.equal(state.timers.size, 0);
});

test('opening persists across same-tab page navigation and restores the accessible expanded scene', () => {
  const storage = new Map([['another-feature', 'keep']]);
  const home = setup({ storage });
  assert.equal(home.line.dataset.expanded, 'false');
  home.open();
  home.window.fire('pagehide');
  assert.equal(storage.get('duck-bar-open'), 'true');
  assert.equal(home.timers.size, 0);

  const blog = setup({ storage });
  assert.equal(blog.line.dataset.expanded, 'true');
  assert.equal(blog.toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(blog.toggle.getAttribute('aria-label'), 'Hide little pixel duck');
  assert.equal(blog.scene.hidden, false);
  assert.equal(blog.scene.inert, false);
  assert.equal(blog.drops.hidden, false);
  assert.equal(blog.drops.inert, false);
  assert.equal(blog.timers.size, 2);
  assert.equal(storage.get('another-feature'), 'keep');
  assert.equal(setup().line.dataset.expanded, 'false', 'an independent tab starts closed');
});

test('restored dimensions are committed without a transition before normal click animations are enabled', () => {
  const state = setup({ storage: new Map([['duck-bar-open', 'true']]) });
  assert.deepEqual(state.layoutReads, [{ expanded: 'true', ready: 'initializing' }]);
  assert.equal(state.line.dataset.pixelDuckReady, 'true');
  state.window.fire('pagehide', { persisted: true });
  state.window.fire('pageshow', { persisted: true });
  assert.deepEqual(state.layoutReads[1], { expanded: 'true', ready: 'initializing' });
  assert.equal(state.line.dataset.pixelDuckReady, 'true');
  assert.match(css, /body:has\(> \.page-line\[data-pixel-duck-ready="initializing"\]\),\.page-line\[data-pixel-duck-ready="initializing"\]\{transition:none\}/);
});

test('only the egg post opts into the horrified face, with its own accessible dialogue', () => {
  assert.match(read('_blog_posts/2025_02_17_egg_sims/index.md'), /^duck_mood: horrified$/m);
  assert.match(spriteSource, /class="pixel-duck-face-horrified"/);
  assert.match(spriteSource, /class="pixel-duck-beak"/);
  assert.match(css, /\.pixel-duck-eye-sleep,\.pixel-duck-face-horrified\{display:none\}/);
  assert.match(css, /\[data-horrified\] \.page-line-walker :is\(\.pixel-duck-eye-open,\.pixel-duck-beak\)\{display:none\}/);
  assert.match(css, /\[data-horrified\] \.page-line-walker \.pixel-duck-face-horrified\{display:block\}/);
  assert.match(css, /\[data-horrified\] \.page-line-walker \.pixel-duck-head\{transform:none\}/);
  const normal = setup();
  normal.open();
  assert.equal(normal.line.hasAttribute('data-horrified'), false);
  assert.equal(normal.bubble.hidden, true);
});

test('opening on the egg post reacts immediately and stays horrified after speech and inactivity', () => {
  const state = setup({ mood: 'horrified', bank: ['ordinary take'] });
  assert.equal(state.line.dataset.expanded, 'false');
  assert.equal(state.bubble.hidden, true);
  state.open();
  assert.equal(state.line.hasAttribute('data-horrified'), true);
  assert.match(state.bubble.textContent, /cooking WHAT/);
  assert.equal(state.duck.getAttribute('aria-label'), 'Ask the horrified duck about the eggs');
  let previous = state.bubble.textContent;
  for (let index = 0; index < 8; index++) {
    state.duck.fire('click');
    assert.notEqual(state.bubble.textContent, 'ordinary take');
    assert.notEqual(state.bubble.textContent, previous);
    previous = state.bubble.textContent;
  }
  state.advance(30000);
  assert.equal(state.bubble.hidden, true);
  assert.equal(state.line.hasAttribute('data-horrified'), true);
  assert.equal(state.line.hasAttribute('data-sleeping'), false);
  state.open();
  assert.equal(state.line.hasAttribute('data-horrified'), false);
  assert.equal(state.timers.size, 0);
  state.open();
  assert.match(state.bubble.textContent, /cooking WHAT/);
});

test('navigating with the duck open reacts on arrival and does not carry horror to other pages', () => {
  const storage = new Map();
  const home = setup({ storage });
  home.open();
  home.window.fire('pagehide');
  const egg = setup({ storage, mood: 'horrified' });
  assert.equal(egg.line.dataset.expanded, 'true');
  assert.equal(egg.line.hasAttribute('data-horrified'), true);
  assert.equal(egg.bubble.hidden, false);
  assert.match(egg.bubble.textContent, /cooking WHAT/);
  const next = setup({ storage });
  assert.equal(next.line.dataset.expanded, 'true');
  assert.equal(next.line.hasAttribute('data-horrified'), false);
  assert.equal(next.bubble.hidden, true);
  const refreshed = setup({ storage, mood: 'horrified', navigationType: 'reload' });
  assert.equal(refreshed.line.dataset.expanded, 'false');
  assert.equal(refreshed.timers.size, 0);
});

test('a hidden egg page defers its reaction, and cached navigation respects newer open choices', () => {
  const storage = new Map([['duck-bar-open', 'true']]);
  const egg = setup({ storage, mood: 'horrified', hidden: true });
  assert.equal(egg.bubble.hidden, true);
  assert.equal(egg.timers.size, 0);
  egg.document.hidden = false;
  egg.document.fire('visibilitychange');
  assert.match(egg.bubble.textContent, /cooking WHAT/);
  egg.window.fire('pagehide', { persisted: true });
  setup({ storage }).open();
  egg.window.fire('pageshow', { persisted: true });
  assert.equal(egg.line.dataset.expanded, 'false');
  assert.equal(egg.line.hasAttribute('data-horrified'), false);
  egg.window.fire('pagehide', { persisted: true });
  setup({ storage }).open();
  egg.window.fire('pageshow', { persisted: true });
  assert.equal(egg.line.hasAttribute('data-horrified'), true);
  assert.match(egg.bubble.textContent, /cooking WHAT/);
});

test('finishing the egg post keeps the duck horrified rather than celebrating the cooked eggs', () => {
  const state = setup({ mood: 'horrified', article: true });
  state.end.rect = { top: 760, bottom: 795 };
  state.observers[0].callback([{ isIntersecting: true }]);
  assert.equal(state.line.hasAttribute('data-horrified'), true);
  assert.match(state.bubble.textContent, /NOT okay/);
});

test('closing with the toggle or Escape keeps subsequent pages closed', () => {
  for (const close of [state => state.open(), state => state.press('Escape')]) {
    const storage = new Map();
    const home = setup({ storage });
    home.open();
    const blog = setup({ storage });
    close(blog);
    assert.equal(blog.line.dataset.expanded, 'false');
    assert.equal(storage.has('duck-bar-open'), false);
    assert.equal(setup({ storage }).line.dataset.expanded, 'false');
  }
});

test('refresh clears only the duck state and keeps following page navigation closed', () => {
  const storage = new Map([['duck-bar-open', 'true'], ['another-feature', 'keep']]);
  const refreshed = setup({ storage, navigationType: 'reload' });
  refreshed.window.fire('pageshow', { persisted: false });
  assert.equal(refreshed.line.dataset.expanded, 'false');
  assert.equal(refreshed.timers.size, 0);
  assert.equal(refreshed.scene.hidden, true);
  assert.equal(refreshed.drops.inert, true);
  assert.equal(storage.has('duck-bar-open'), false);
  assert.equal(storage.get('another-feature'), 'keep');
  assert.equal(setup({ storage }).line.dataset.expanded, 'false');
  refreshed.open();
  assert.equal(setup({ storage }).line.dataset.expanded, 'true', 'the duck can be reopened after refresh');
});

test('uncached Back/Forward navigation restores the saved state without treating it as a reload', () => {
  const storage = new Map([['duck-bar-open', 'true']]);
  const state = setup({ storage, navigationType: 'back_forward' });
  assert.equal(state.line.dataset.expanded, 'true');
  assert.equal(storage.get('duck-bar-open'), 'true');
});

test('cached Back/Forward pages follow newer open and closed choices instead of their stale DOM state', () => {
  const storage = new Map();
  const home = setup({ storage });
  home.open();
  home.window.fire('pagehide', { persisted: true });
  const blog = setup({ storage });
  blog.press('Escape');
  home.window.fire('pageshow', { persisted: true });
  assert.equal(home.line.dataset.expanded, 'false');
  assert.equal(home.timers.size, 0);

  home.window.fire('pagehide', { persisted: true });
  blog.open();
  home.window.fire('pageshow', { persisted: true });
  assert.equal(home.line.dataset.expanded, 'true');
  assert.equal(home.timers.size, 2);
});

test('returning to a cached page originally loaded by refresh does not reset a later opening', () => {
  const storage = new Map([['duck-bar-open', 'true']]);
  const refreshed = setup({ storage, navigationType: 'reload' });
  assert.equal(refreshed.line.dataset.expanded, 'false');
  refreshed.window.fire('pagehide', { persisted: true });
  setup({ storage }).open();
  refreshed.window.fire('pageshow', { persisted: true });
  assert.equal(refreshed.line.dataset.expanded, 'true');
  assert.equal(storage.get('duck-bar-open'), 'true');
});

test('restoring on a hidden page waits for visibility before starting timers', () => {
  const storage = new Map([['duck-bar-open', 'true']]);
  const state = setup({ storage, hidden: true });
  assert.equal(state.line.dataset.expanded, 'true');
  assert.equal(state.line.hasAttribute('data-paused'), true);
  assert.equal(state.timers.size, 0);
  state.document.hidden = false;
  state.document.fire('visibilitychange');
  assert.equal(state.timers.size, 2);
});

test('parades and article celebrations also persist opening, but transient duck actions do not carry over', () => {
  for (const trigger of [
    state => state.type('quack'),
    state => {
      state.end.rect = { top: 760, bottom: 795 };
      state.observers[0].callback([{ isIntersecting: true }]);
    }
  ]) {
    const storage = new Map();
    const state = setup({ storage, article: true });
    trigger(state);
    const next = setup({ storage });
    assert.equal(next.line.dataset.expanded, 'true');
    assert.equal(next.parade.children.length, 0);
    assert.equal(next.drops.children.length, 0);
    assert.equal(next.bubble.hidden, true);
    assert.equal(next.line.hasAttribute('data-sleeping'), false);
    assert.equal(next.line.hasAttribute('data-hovered'), false);
    assert.equal(next.line.hasAttribute('data-ignore-hover'), false);
  }
});

test('unavailable storage is reported once and leaves local duck interactions working', () => {
  const state = setup({ storageFailure: 'read' });
  assert.equal(state.warnings.length, 1);
  assert.match(state.warnings[0][0], /Could not restore duck navigation state/);
  state.open();
  state.duck.fire('click');
  assert.equal(state.bubble.hidden, false);
  state.press('Escape');
  assert.equal(state.line.dataset.expanded, 'false');
  assert.equal(state.timers.size, 0);
  assert.equal(state.warnings.length, 1);
});

test('failed storage writes never resurrect stale state during cached returns or refresh', () => {
  for (const navigationType of ['navigate', 'reload']) {
    const storage = new Map([['duck-bar-open', 'true']]);
    const state = setup({ storage, storageFailure: 'write', navigationType });
    if (navigationType !== 'reload') state.open();
    assert.equal(state.line.dataset.expanded, 'false');
    state.window.fire('pagehide', { persisted: true });
    state.window.fire('pageshow', { persisted: true });
    assert.equal(state.line.dataset.expanded, 'false');
    assert.equal(state.warnings.length, 1);
    assert.match(state.warnings[0][0], /Could not save duck navigation state/);
  }
});

test('opening chooses a random position and a matching direction across the entire route', () => {
  for (const phase of [0, .125, .25, .5, .75, .875, .99999]) {
    const state = setup({ random: () => phase });
    assert.equal(state.line.properties.has('--page-line-walk-phase'), false);
    state.open();
    assert.equal(state.line.properties.get('--page-line-walk-phase'), String(phase));
    const position = Number.parseFloat(state.line.properties.get('--page-line-spawn-position'));
    const expected = (phase < .5 ? phase * 2 : (1 - phase) * 2) * 100;
    assert.ok(Math.abs(position - expected) < .001);
    assert.ok(position >= 0 && position <= 100);
    assert.equal(state.line.properties.get('--page-line-spawn-facing'), phase < .5 ? '1' : '-1');
  }
  assert.match(css, /\.page-line-walker,\.page-line-walker>\.pixel-duck\{animation-delay:calc\(var\(--page-line-walk-duration,40s\)\*var\(--page-line-walk-phase,0\)\*-1\)\}/);
});

test('only reopening rerolls the spawn, not resizing, speaking, returning to the tab, or parading', () => {
  let phase = .125;
  const state = setup({ random: () => phase });
  state.open();
  phase = .625;
  state.line.clientWidth = 390;
  state.window.fire('resize');
  state.duck.fire('click');
  state.document.hidden = true;
  state.document.fire('visibilitychange');
  state.document.hidden = false;
  state.document.fire('visibilitychange');
  state.type('quack');
  assert.equal(state.line.properties.get('--page-line-walk-phase'), '0.125');
  assert.equal(state.line.properties.get('--page-line-spawn-position'), '25%');
  state.open();
  state.open();
  assert.equal(state.line.properties.get('--page-line-walk-phase'), '0.625');
  assert.equal(state.line.properties.get('--page-line-spawn-position'), '75%');
  assert.equal(state.line.properties.get('--page-line-spawn-facing'), '-1');
});

test('Escape closes the bar and restores focus from its interactive content', () => {
  const state = setup();
  state.open();
  state.duck.focus();
  state.press('Escape');
  assert.equal(state.line.dataset.expanded, 'false');
  assert.equal(state.document.activeElement, state.toggle);
});

test('Escape restores focus from a falling paintbrush outside the clipped duck scene', () => {
  const state = setup();
  state.open();
  state.activeAdvance(44000);
  const brush = state.drops.children.find(child => child.dataset.item === 'paintbrush');
  state.document.activeElement = brush;
  state.press('Escape');
  assert.equal(state.document.activeElement, state.toggle);
  assert.equal(state.drops.children.length, 0);
  assert.equal(state.drops.hidden, true);
  assert.equal(state.drops.inert, true);
});

test('duck clicks use the editable plain-text bank without immediate repeats or closing the bar', () => {
  const bank = ['one', '<b>plain text</b>', 'three'];
  const state = setup({ bank });
  state.open();
  let previous;
  for (let index = 0; index < 8; index++) {
    state.duck.fire('click');
    assert.ok(bank.includes(state.bubble.textContent));
    assert.notEqual(state.bubble.textContent, previous);
    previous = state.bubble.textContent;
    assert.equal(state.line.dataset.expanded, 'true');
    assert.equal(state.bubble.hidden, false);
  }
  assert.equal(state.timers.size, 3, 'one idle, one drop, and one speech timer');
  state.advance(9000);
  assert.equal(state.bubble.hidden, true);
  assert.equal(state.line.hasAttribute('data-speaking'), false);
});

test('the duck pauses for the full latest bubble, then resumes even while hovered and focused', () => {
  const state = setup({ bank: ['quack.'] });
  state.open();
  state.movePointer();
  state.duck.focus();
  state.duck.fire('click');
  assert.equal(state.line.hasAttribute('data-ignore-hover'), true);
  assert.equal(state.line.hasAttribute('data-speaking'), true);
  state.advance(3999);
  assert.equal(state.bubble.hidden, false);
  state.duck.fire('click');
  state.advance(3999);
  assert.equal(state.line.hasAttribute('data-speaking'), true);
  assert.equal(state.bubble.hidden, false);
  state.advance(1);
  assert.equal(state.bubble.hidden, true);
  assert.equal(state.line.hasAttribute('data-speaking'), false);
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), true);
  assert.equal(state.document.activeElement, state.duck);
  const pauseRules = [...css.matchAll(/([^{}]+)\{[^{}]*animation-play-state:paused[^{}]*\}/g)]
    .map(([, selector]) => selector).filter(selector => selector.includes('.page-line-walker'));
  assert.ok(pauseRules.length > 0);
  for (const selector of pauseRules) {
    assert.doesNotMatch(selector, /:hover|:focus|\[data-focused\]/);
    if (selector.includes('[data-hovered]')) {
      assert.match(selector, /\[data-hovered\]:not\(\[data-ignore-hover\]\)/);
    }
  }
});

test('a fresh hover pauses again after a click, and closing or hiding the scene resets the hover exception', () => {
  const state = setup({ bank: ['quack.'] });
  state.open();
  state.movePointer();
  state.duck.fire('click');
  state.advance(4000);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), true);
  state.movePointer(400, 400);
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
  state.movePointer();
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
  state.duck.fire('click');
  state.open();
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
  state.open();
  state.movePointer();
  state.duck.fire('click');
  state.document.hidden = true;
  state.document.fire('visibilitychange');
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
});

test('keyboard or touch activation without a current hover does not disable the next mouse hover', () => {
  const state = setup({ bank: ['quack.'] });
  state.open();
  state.duck.focus();
  state.duck.fire('click');
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
  state.advance(4000);
  state.movePointer();
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
});

test('the editable bank loads nonempty plain-text lines without fixing its contents in the test', () => {
  const state = setup();
  assert.ok(Array.isArray(state.window.DUCK_HOT_TAKES));
  assert.ok(state.window.DUCK_HOT_TAKES.length > 0);
  assert.ok(state.window.DUCK_HOT_TAKES.every(take => typeof take === 'string' && take.trim().length));
});

test('duplicate bank entries cannot cause an immediately repeated hot take', () => {
  const state = setup({ bank: ['one', 'one', 'two', 'two'] });
  state.open();
  let previous;
  for (let index = 0; index < 10; index++) {
    state.duck.fire('click');
    assert.notEqual(state.bubble.textContent, previous);
    previous = state.bubble.textContent;
  }
});

test('a single-entry bank works and an invalid bank is explicitly logged and announced', () => {
  const single = setup({ bank: ['quack.'] });
  single.open();
  single.duck.fire('click');
  single.duck.fire('click');
  assert.equal(single.bubble.textContent, 'quack.');
  for (const bank of [[], [123], [' ']]) {
    const state = setup({ bank });
    assert.equal(state.errors.length, 1);
    state.open();
    state.duck.fire('click');
    assert.match(state.bubble.textContent, /bank needs fixing/);
  }
});

test('the duck sleeps at 30 seconds, wakes on activity, and can sleep again', () => {
  const state = setup();
  state.open();
  state.advance(29999);
  assert.equal(state.line.hasAttribute('data-sleeping'), false);
  state.advance(1);
  assert.equal(state.line.hasAttribute('data-sleeping'), true);
  state.document.fire('pointermove');
  assert.equal(state.line.hasAttribute('data-sleeping'), false);
  state.advance(29999);
  assert.equal(state.line.hasAttribute('data-sleeping'), false);
  state.advance(1);
  assert.equal(state.line.hasAttribute('data-sleeping'), true);
  state.duck.fire('click');
  assert.equal(state.line.hasAttribute('data-sleeping'), false);
  assert.equal(state.bubble.hidden, false);
});

test('movement, clicks, scrolling and typing postpone sleep without an interval loop', () => {
  const state = setup();
  state.open();
  state.advance(20000);
  state.window.fire('scroll');
  state.advance(20000);
  state.press('x');
  state.advance(20000);
  state.document.fire('pointerdown');
  state.advance(29999);
  assert.equal(state.line.hasAttribute('data-sleeping'), false);
  state.advance(1);
  assert.equal(state.line.hasAttribute('data-sleeping'), true);
});

test('all four treasures appear in each shuffled bag; paused/static items stay bounded without stealing focus', () => {
  const state = setup();
  state.open();
  state.activeAdvance(44000);
  assert.deepEqual(new Set(state.drops.children.map(child => child.dataset.item)),
    new Set(['acorn', 'rubber-duck', 'feather', 'paintbrush']));
  const brush = state.drops.children.find(child => child.dataset.item === 'paintbrush');
  assert.equal(brush.tagName, 'button');
  assert.equal(brush.getAttribute('aria-label'), 'Paint the site in Duck Mode');
  const positions = state.drops.children.map(child => Number.parseFloat(child.style.left));
  assert.ok(positions.every(position => Math.abs(position + 22 - 32) < .001), 'treasures fall from the duck');
  assert.ok(positions.every(position => position >= 0 && position + 44 <= state.line.clientWidth));
  state.document.activeElement = brush;
  const oldest = state.drops.children.find(child => child !== brush);
  state.activeAdvance(21 * 10750);
  assert.equal(state.drops.children.length, 24);
  assert.ok(!state.drops.children.includes(oldest));
  assert.ok(state.drops.children.includes(brush));
  state.open();
  assert.equal(state.drops.children.length, 0);
});

test('treasures start at the release scroll position and settle at the document bottom even during a nap', () => {
  const state = setup();
  state.open();
  state.window.scrollY = 730;
  state.advance(11000);
  const treasure = state.drops.children[0];
  assert.equal(treasure.properties.get('--release-bottom'), '800px');
  assert.equal(treasure.properties.get('--fall-time'), `${6 * Math.sqrt(3)}s`);
  state.window.scrollY = 1500;
  state.window.fire('scroll');
  assert.equal(treasure.properties.get('--release-bottom'), '800px');
  treasure.fire('animationend', { target: treasure.children[0], animationName: 'duck-drop-fall' });
  treasure.fire('animationend', { animationName: 'unrelated' });
  assert.equal(treasure.dataset.landed, undefined);
  const pendingDrop = [...state.timers.values()].find(timer => timer.callback.name === 'dropTreasure');
  state.advance(30000);
  assert.ok(state.line.hasAttribute('data-sleeping'));
  const count = state.drops.children.length;
  treasure.fire('animationend', { animationName: 'duck-drop-fall' });
  assert.ok(treasure.dataset.landed);
  assert.equal(treasure.properties.get('--stack'), '0px');
  pendingDrop.callback();
  state.advance(60000);
  assert.equal(state.drops.children.length, count);
  state.movePointer();
  state.advance(11000);
  assert.equal(state.drops.children.length, count + 1);
  assert.match(css, /\.duck-drops\{position:absolute;inset:0;[^}]*container-type:size;[^}]*overflow:clip;pointer-events:none/);
  assert.match(css, /@keyframes duck-drop-fall\{from\{transform:translateY\(.+var\(--release-bottom\).+100cqh/);
  assert.match(css, /\.page-line\[data-paused\]~\.duck-drops \.duck-drop,button\.duck-drop:focus\{animation-play-state:paused\}/);
});

test('only overlapping treasures stack, in landing order, and resize or collecting a brush repacks the pile', () => {
  const state = setup();
  state.open();
  state.activeAdvance(44000);
  const brush = state.drops.children.find(child => child.dataset.item === 'paintbrush');
  const [first, last, paused] = state.drops.children.filter(child => child !== brush);
  const land = treasure => treasure.fire('animationend', { animationName: 'duck-drop-fall' });
  const height = treasure => treasure.properties.get('--stack');
  land(first);
  land(brush);
  land(last);
  assert.deepEqual([first, brush, last, paused].map(height), ['0px', '22px', '44px', '66px']);
  state.duck.rect.left += 40;
  state.activeAdvance(11000);
  const neighbor = state.drops.children[4];
  land(neighbor);
  assert.equal(height(neighbor), '0px');
  brush.fire('click');
  assert.equal(height(last), '22px');
  state.drops.clientWidth /= 2;
  state.window.fire('resize');
  assert.equal(height(neighbor), '44px');
  land(paused);
  assert.equal(height(paused), '66px');
});

test('falling paintbrushes pause for hover or focus without blocking clicks through other items', () => {
  assert.match(css, /button\.duck-drop:focus\{animation-play-state:paused\}/);
  assert.match(css, /@media\(hover:hover\) and \(pointer:fine\)\{button\.duck-drop:hover\{animation-play-state:paused\}\}/);
  assert.match(css, /\.duck-drop\{[^}]*pointer-events:none;animation:duck-drop-fall/);
  assert.match(css, /button\.duck-drop\{cursor:pointer;pointer-events:auto;touch-action:manipulation\}/);
});

test('paintbrushes activate Duck Mode and are consumed only on success', () => {
  for (const themeError of [false, true]) {
    const state = setup({ themeError });
    state.open();
    state.activeAdvance(44000);
    const brush = state.drops.children.find(child => child.dataset.item === 'paintbrush');
    brush.fire('click');
    assert.equal(state.paints, themeError ? 0 : 1);
    assert.equal(state.drops.children.includes(brush), themeError);
    assert.equal(state.errors.length, themeError ? 1 : 0);
    assert.match(state.bubble.textContent, themeError ? /could not start/ : /DUCK MODE!/);
    assert.equal(state.line.dataset.expanded, 'true');
  }
});

test('hover pauses the duck and moves its head and gaze unless that hover was just clicked', () => {
  const state = setup();
  state.open();
  state.movePointer(48, 28);
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  assert.ok(Math.abs(Number.parseFloat(state.sprite.properties.get('--duck-head-angle')) + 3.2) < .001);
  assert.ok(Number.parseFloat(state.sprite.properties.get('--duck-gaze-x')) > 0);
  assert.ok(Number.parseFloat(state.sprite.properties.get('--duck-gaze-y')) > 0);
  state.movePointer(400, 400);
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  state.movePointer(32, 22, 'touch');
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  assert.match(spriteSource, /class="pixel-duck-head"/);
  assert.match(css, /:is\(\[data-speaking\],\[data-sleeping\],\[data-horrified\],\[data-hovered\]:not\(\[data-ignore-hover\]\)\) \.page-line-walker,[\s\S]*animation-play-state:paused/);
  assert.match(css, /:where\(\.duck-snores span\)\)\{animation-play-state:running\}/);
});

test('cursor attention reaches exactly 160px from the duck in visitor and Author Mode', () => {
  for (const authorMode of [false, true]) {
    const state = setup({ authorMode });
    if (!authorMode) state.open();
    state.movePointer(192, 22);
    assert.equal(state.line.hasAttribute('data-hovered'), true);
    assert.equal(Number.parseFloat(state.sprite.properties.get('--duck-head-angle')), -2);
    assert.equal(Number.parseFloat(state.sprite.properties.get('--duck-gaze-x')), .5);
    state.movePointer(193, 22);
    assert.equal(state.line.hasAttribute('data-hovered'), false);
    state.movePointer(32, 182);
    assert.equal(state.line.hasAttribute('data-hovered'), true);
    assert.equal(Number.parseFloat(state.sprite.properties.get('--duck-gaze-y')), .4);
    state.movePointer(32, 183);
    assert.equal(state.line.hasAttribute('data-hovered'), false);
    state.movePointer(132, 122);
    assert.equal(state.line.hasAttribute('data-hovered'), true);
    state.movePointer(152, 142);
    assert.equal(state.line.hasAttribute('data-hovered'), false);
    state.duck.rect = { left: 100, top: 50, bottom: 94 };
    state.movePointer(280, 72);
    assert.equal(state.line.hasAttribute('data-hovered'), true);
    state.movePointer(281, 72);
    assert.equal(state.line.hasAttribute('data-hovered'), false);
  }
});

test('moving within the larger attention area preserves the post-click walking exception until leaving it', () => {
  const state = setup({ bank: ['quack.'] });
  state.open();
  state.movePointer(132, 22);
  state.duck.fire('click');
  state.advance(4000);
  state.movePointer(140, 22);
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), true);
  assert.equal(state.line.hasAttribute('data-speaking'), false);
  state.movePointer(193, 22);
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
  state.movePointer(132, 22);
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  assert.equal(state.line.hasAttribute('data-ignore-hover'), false);
});

test('cursor attention ignores touch and closed scenes, and clears on window exit, blur, and hidden scenes', () => {
  const state = setup();
  state.movePointer();
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  assert.equal(state.sprite.properties.has('--duck-head-angle'), false);
  state.open();
  state.movePointer(32, 22, 'touch');
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  state.movePointer(132, 22, 'pen');
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  state.movePointer(400, 400, 'touch');
  assert.equal(state.line.hasAttribute('data-hovered'), true);
  state.document.fire('pointerleave');
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  state.movePointer();
  state.window.fire('blur');
  assert.equal(state.line.hasAttribute('data-hovered'), false);
  state.movePointer();
  state.document.hidden = true;
  state.document.fire('visibilitychange');
  state.movePointer();
  assert.equal(state.line.hasAttribute('data-hovered'), false);
});

test('quack or the Konami code opens a teal bar and creates exactly 20 decorative extra ducks', () => {
  for (const sequence of [
    [...'QUACK'],
    ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']
  ]) {
    const state = setup();
    sequence.forEach(key => state.press(key));
    assert.equal(state.line.dataset.expanded, 'true');
    assert.equal(state.parade.children.length, 20);
    assert.equal(state.line.hasAttribute('data-parade'), true);
    assert.ok(state.parade.children.every(child => child.tagName === 'span' && child.children.length === 1));
    assert.equal(state.parade.children.filter(child => child.dataset.direction === 'left').length, 10);
    state.type('quack');
    assert.equal(state.parade.children.length, 20, 'repeated codes replace, not accumulate');
    state.advance(18000);
    assert.equal(state.parade.children.length, 0);
    assert.equal(state.line.hasAttribute('data-parade'), false);
  }
  assert.match(css, /--duck-parade-color:#146d73/);
  assert.match(css, /\.page-line\[data-parade\]\{background:var\(--duck-parade-color\)\}/);
});

test('typing the PIN from the duck’s hot take triggers a gasp, then opens the PIN post without a parade', () => {
  const state = setup();
  assert.ok(state.window.DUCK_HOT_TAKES.includes('my pin code is 8068'));
  state.type('8068');
  assert.equal(state.line.dataset.expanded, 'true');
  assert.equal(state.line.hasAttribute('data-horrified'), true);
  assert.match(state.bubble.textContent, /my PIN/);
  assert.equal(state.parade.children.length, 0);
  state.advance(2499);
  assert.deepEqual(state.visits, []);
  state.advance(1);
  assert.deepEqual(state.visits, [pinPost]);
});

test('dismissing the PIN reaction or leaving the page cancels the jump', () => {
  for (const dismiss of [
    state => state.press('Escape'),
    state => state.open(),
    state => state.window.fire('pagehide'),
    state => state.duck.fire('click')
  ]) {
    const state = setup();
    state.type('8068');
    dismiss(state);
    state.advance(10000);
    assert.deepEqual(state.visits, []);
    assert.equal(state.line.hasAttribute('data-horrified'), false);
  }
});

test('the duck reacts on the PIN post without reloading it', () => {
  const state = setup();
  state.window.location.pathname = pinPost;
  state.type('8068');
  assert.match(state.bubble.textContent, /my PIN/);
  state.advance(10000);
  assert.deepEqual(state.visits, []);
  assert.equal(state.line.hasAttribute('data-horrified'), false);
});

test('shortcuts ignore forms, composition, held keys, modifiers, stale input and broken sequences', () => {
  const state = setup();
  const input = new Element('input');
  input.editable = true;
  for (const options of [{ target: input }, { ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }, { isComposing: true }]) {
    [...'quack8068'].forEach(key => state.press(key, options));
    assert.equal(state.parade.children.length, 0);
    assert.equal(state.line.dataset.expanded, 'false');
  }
  state.type('qua');
  state.advance(5001);
  state.type('ck');
  assert.equal(state.parade.children.length, 0);
  state.type('quaxck');
  assert.equal(state.parade.children.length, 0);
  state.type('80');
  state.advance(5001);
  state.type('6880x68');
  state.advance(5000);
  assert.deepEqual(state.visits, []);
});

test('only an individual article end celebrates, once per visit, even with the bar closed', () => {
  const state = setup({ article: true });
  assert.equal(state.line.dataset.expanded, 'false');
  state.end.rect = { top: 760, bottom: 795 };
  state.observers[0].callback([{ isIntersecting: true }]);
  assert.equal(state.line.dataset.expanded, 'true');
  assert.equal(state.bubble.textContent, 'you made it!');
  assert.equal(state.observers[0].disconnected, true);
  state.open();
  state.observers[0].callback([{ isIntersecting: true }]);
  assert.equal(state.line.dataset.expanded, 'false', 'scrolling back must not reopen it');
  assert.equal(setup().observers.length, 0);
});

test('article celebration supports scroll fallback and defers while the tab is hidden', () => {
  const state = setup({ article: true, observer: false, hidden: true });
  state.end.rect = { top: 760, bottom: 795 };
  state.window.fire('scroll');
  assert.equal(state.line.dataset.expanded, 'false');
  state.document.hidden = false;
  state.document.fire('visibilitychange');
  assert.equal(state.bubble.textContent, 'you made it!');
});

test('closed, hidden and navigated-away scenes cancel work; bfcache return restarts cleanly', () => {
  const state = setup();
  state.open();
  state.type('quack');
  state.duck.fire('click');
  state.document.hidden = true;
  state.document.fire('visibilitychange');
  assert.equal(state.line.hasAttribute('data-paused'), true);
  assert.equal(state.timers.size, 0);
  assert.equal(state.parade.children.length, 0);
  assert.equal(state.bubble.hidden, true);
  state.advance(100000);
  assert.equal(state.drops.children.length, 0);
  state.document.hidden = false;
  state.document.fire('visibilitychange');
  assert.equal(state.line.hasAttribute('data-paused'), false);
  assert.equal(state.timers.size, 2);
  state.window.fire('pagehide');
  assert.equal(state.timers.size, 0);
  state.window.fire('pageshow');
  assert.equal(state.timers.size, 2);
  state.open();
  assert.equal(state.timers.size, 0);
});

test('speech placement clamps to viewport edges and route pace updates on resize', () => {
  const state = setup({ width: 390 });
  state.open();
  state.duck.rect.left = 338;
  state.duck.fire('click');
  assert.equal(state.bubble.properties.get('--duck-bubble-left'), '94px');
  assert.equal(state.bubble.properties.get('--pixel-bubble-tail'), '264px');
  state.line.clientWidth = 1164;
  state.window.fire('resize');
  assert.equal(state.line.properties.get('--page-line-walk-duration'), '40s');
  state.line.clientWidth = 339;
  state.window.fire('resize');
  assert.equal(state.line.properties.get('--page-line-walk-duration'), '10s');
  assert.match(css, /left:12px;right:52px;bottom:2px;height:44px/);
});

test('reduced motion keeps speech, treasures and a static 20-duck lineup without floating zzz', () => {
  const reduced = css.slice(css.indexOf('@media(prefers-reduced-motion:reduce)'));
  assert.match(reduced, /transition:none/);
  assert.match(reduced, /animation:none/);
  assert.match(reduced, /\.page-line-walker\{left:var\(--page-line-spawn-position,0%\)\}/);
  assert.match(reduced, /\.page-line-walker>\.pixel-duck\{transform:scaleX\(var\(--page-line-spawn-facing,1\)\)\}/);
  assert.match(reduced, /\.duck-drop\{animation-duration:0s\}/);
  assert.match(reduced, /\.pixel-duck-stride-b\{opacity:0\}/);
  assert.match(reduced, /\.duck-parade-duck\{position:static;width:5%;transform:none\}/);
  assert.match(css, /\.page-line\[data-sleeping\] \.duck-snores\{display:block\}/);
});

test('missing bars do nothing and repeated script evaluation never duplicates bindings', () => {
  assert.doesNotThrow(() => vm.runInNewContext(source, {
    document: { querySelector: () => null }
  }));
  const state = setup();
  vm.runInContext(source, state.context);
  assert.equal(state.toggle.listeners.click.length, 1);
  assert.equal(state.document.listeners.keydown.length, 1);
});
