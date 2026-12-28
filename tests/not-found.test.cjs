const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, '404.md'), 'utf8');
const css = fs.readFileSync(path.join(root, 'resources/css/not-found.css'), 'utf8');
const source = fs.readFileSync(path.join(root, 'resources/not-found.js'), 'utf8');

test('the 404 page uses the modern classic shell at the GitHub Pages error route', () => {
  assert.match(page, /^---\nlayout: classic\nclassic: true\ntitle: Page not found\npermalink: \/404\.html\nnoindex: true\ninclude_math_jax: false\n---/);
  assert.match(page, /resources\/css\/not-found\.css/);
  assert.match(page, /<script[^>]+resources\/not-found\.js[^>]+defer>/);
  assert.match(page, /<main class="site-main not-found" aria-labelledby="not-found-title">/);
  assert.match(page, /<h1 id="not-found-title">Page not found\.<\/h1>/);
  assert.match(page, /href="{{ '\/' \| relative_url }}">Back to home/);
  assert.match(page, /href="{{ '\/blog' \| relative_url }}">Browse the blog/);
  assert.doesNotMatch(page, /layout: default|plsinsertdoggo|onclick|resources\/main\.js/);
});

test('the Shape Face reserves space, works without JavaScript, credits DiceBear, and has an accessible fallback', () => {
  assert.match(page, /src="https:\/\/api\.dicebear\.com\/11\.x\/shape-face\/svg\?seed=torque&amp;size=320" width="320" height="320"/);
  assert.match(page, /alt="A colorful Shape Face avatar to keep you company"/);
  assert.match(page, /id="not-found-avatar-status" role="status" hidden/);
  assert.match(page, /href="https:\/\/www\.dicebear\.com\/styles\/shape-face\/">Shape Face by DiceBear/);
  assert.match(page, /<button id="not-found-regenerate" class="not-found-regenerate" type="button" aria-label="Generate a new face" title="Generate a new face" disabled>/);
  assert.match(page, /<svg[^>]+width="20" height="20"[^>]+viewBox="0 0 24 24"[^>]+aria-hidden="true" focusable="false">/);
  assert.doesNotMatch(page, /robohash|robot/i);
  assert.match(css, /\.not-found \[hidden\] \{ display: none !important; \}/);
  assert.match(css, /\.not-found-illustration[^}]+aspect-ratio: 1/);
  assert.match(css, /@media \(max-width: 760px\)/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /min-height: 44px/);
  assert.match(css, /\.not-found-regenerate \{[^}]+width: 44px; height: 44px/);
  assert.match(css, /\.not-found-regenerate svg \{ display: block; width: 20px; height: 20px; overflow: visible; \}/);
  assert.doesNotMatch(css, /animation|transition/);
});

test('the original reload curve stays unchanged and only its head rotates about the attached tip', () => {
  assert.match(page, /<path d="M20 3v5h-5" transform="rotate\(-10 20 8\)"\/>/);
  assert.match(page, /<path d="M20 12a8 8 0 1 1-2\.34-5\.66L20 8"\/>/);
  const tangent = Math.atan2(8 - 6.34, 20 - 17.66) * 180 / Math.PI;
  assert.ok(Math.abs((45 - 10) - tangent) < 1);
});

function setup({ timestamp = 12345, immediate = '' } = {}) {
  const handlers = {};
  const buttonHandlers = {};
  const requests = [];
  const warnings = [];
  const status = { hidden: true, textContent: '' };
  const avatar = {
    dataset: {}, attributes: {}, hidden: false,
    setAttribute: (name, value) => { avatar.attributes[name] = value; },
    addEventListener: (type, handler) => { handlers[type] = handler; }
  };
  const regenerate = {
    disabled: true,
    addEventListener: (type, handler) => { buttonHandlers[type] = handler; },
    click() { if (!this.disabled) buttonHandlers.click(); }
  };
  let url;
  Object.defineProperty(avatar, 'src', {
    get: () => url,
    set: value => {
      url = value;
      requests.push(value);
      if (immediate) handlers[immediate]();
    }
  });
  const context = vm.createContext({
    document: { getElementById: id => ({
      'not-found-avatar': avatar, 'not-found-avatar-status': status, 'not-found-regenerate': regenerate
    })[id] },
    Date: { now: () => timestamp },
    console: { warn: message => warnings.push(message) }
  });
  vm.runInContext(source, context);
  return { context, avatar, status, handlers, buttonHandlers, regenerate, requests, warnings };
}

test('the avatar fills the whole square with rounded clipping and no inset padding', () => {
  const figureRule = css.match(/\.not-found-avatar \{([^}]+)\}/)?.[1];
  assert.ok(figureRule);
  assert.doesNotMatch(figureRule, /padding|background|border-radius/);
  assert.match(css, /\.not-found-illustration \{[^}]+width: 100%;[^}]+aspect-ratio: 1;[^}]+border-radius: 18px;[^}]+overflow: hidden/);
  assert.match(css, /\.not-found-illustration img \{[^}]+position: absolute;[^}]+inset: 0;[^}]+width: 100%; height: 100%; object-fit: cover/);
  assert.match(page, /<\/div>\s*<figcaption>\s*<a href=/);
  assert.doesNotMatch(page, /A friendly face in lieu of a page\./);
});

test('each page visit requests a fresh Shape Face with the documented seeded API', () => {
  const first = setup();
  const next = setup({ timestamp: 12346 });
  assert.equal(first.avatar.src, 'https://api.dicebear.com/11.x/shape-face/svg?seed=12345-0&size=320');
  assert.equal(next.avatar.src, 'https://api.dicebear.com/11.x/shape-face/svg?seed=12346-0&size=320');
  assert.equal(first.avatar.dataset.notFoundReady, 'true');
});

test('cached success and immediate failures are handled before assigning the image URL', () => {
  const loaded = setup({ immediate: 'load' });
  assert.equal(loaded.avatar.hidden, false);
  assert.equal(loaded.status.hidden, true);
  const failed = setup({ immediate: 'error' });
  assert.equal(failed.avatar.hidden, true);
  assert.equal(failed.status.hidden, false);
  assert.match(failed.status.textContent, /couldn't load/);
  assert.match(failed.status.textContent, /home and blog links still work/);
  assert.equal(failed.warnings.length, 1);
});

test('an image that subsequently loads clears the explicit failure message', () => {
  const state = setup({ immediate: 'error' });
  state.handlers.load();
  assert.equal(state.avatar.hidden, false);
  assert.equal(state.status.hidden, true);
  assert.equal(state.status.textContent, '');
});

test('regeneration uses a distinct seed even for repeated clicks in the same millisecond', () => {
  const state = setup({ immediate: 'load' });
  state.regenerate.click();
  state.regenerate.click();
  assert.equal(state.requests.length, 3);
  assert.equal(new Set(state.requests).size, 3);
  assert.equal(state.avatar.src, 'https://api.dicebear.com/11.x/shape-face/svg?seed=12345-2&size=320');
  assert.equal(state.regenerate.disabled, false);
});

test('pending images disable regeneration and both load and error allow another attempt', () => {
  const state = setup();
  assert.equal(state.regenerate.disabled, true);
  assert.equal(state.avatar.attributes['aria-busy'], 'true');
  state.regenerate.click();
  assert.equal(state.requests.length, 1);
  state.handlers.load();
  assert.equal(state.avatar.attributes['aria-busy'], 'false');
  state.regenerate.click();
  assert.equal(state.requests.length, 2);
  assert.equal(state.regenerate.disabled, true);
  state.handlers.error();
  assert.equal(state.regenerate.disabled, false);
  assert.equal(state.avatar.hidden, true);
  state.regenerate.click();
  assert.equal(state.requests.length, 3);
  assert.equal(state.status.hidden, true);
  assert.equal(state.status.textContent, '');
  assert.equal(state.avatar.hidden, false);
});

test('duplicate script loads do not repeat requests and other pages are ignored', () => {
  const state = setup();
  const initialHandlers = { ...state.handlers };
  vm.runInContext(source, state.context);
  assert.deepEqual(state.handlers, initialHandlers);
  assert.equal(state.avatar.src, 'https://api.dicebear.com/11.x/shape-face/svg?seed=12345-0&size=320');
  assert.doesNotThrow(() => vm.runInNewContext(source, {
    document: { getElementById: () => null }
  }));
});
