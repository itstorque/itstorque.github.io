const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'resources/subscribe.js'), 'utf8');

function setup() {
  const attributes = new Map();
  const button = {
    disabled: false,
    setAttribute: (name, value) => { attributes.set(name, value); },
    removeAttribute: name => { attributes.delete(name); }
  };
  const label = { textContent: 'Subscribe' };
  const status = { textContent: '' };
  const listeners = {};
  const windowListeners = {};
  const timers = new Map();
  let timerId = 0;
  const form = {
    dataset: {},
    querySelector: selector => ({
      'button[type="submit"]': button,
      '[data-newsletter-button]': label,
      '[role="status"]': status
    })[selector],
    addEventListener: (name, callback) => { listeners[name] = callback; }
  };
  const context = vm.createContext({
    document: { querySelectorAll: () => [form] },
    window: { addEventListener: (name, callback) => { windowListeners[name] = callback; } },
    setTimeout: callback => { timers.set(++timerId, callback); return timerId; },
    clearTimeout: id => { timers.delete(id); }
  });
  vm.runInContext(source, context);
  return { button, label, status, attributes, listeners, windowListeners, timers, context };
}

test('markup keeps the native provider POST and requires an email', () => {
  const html = fs.readFileSync(path.join(root, '_includes/subscribe.html'), 'utf8');
  assert.match(html, /action="https:\/\/buttondown\.com\/api\/emails\/embed-subscribe\/torque"/);
  assert.match(html, /method="post"/);
  assert.match(html, /type="email" name="email"/);
  assert.match(html, /required autocomplete="email"/);
  assert.match(html, /role="status" aria-live="polite"/);
  assert.match(html, /Check your inbox for a confirmation link/);
  assert.match(html, /<h2>Subscribe to the blog<\/h2>/);
  assert.match(html, /Get an email when I publish a new post\./);
  assert.doesNotMatch(html, /target=|onsubmit=|window\.open/);
});

test('submission shows progress, not success, without intercepting the native POST', () => {
  const state = setup();
  let prevented = false;
  state.listeners.submit({ preventDefault: () => { prevented = true; } });
  assert.equal(prevented, false);
  assert.equal(state.button.disabled, true);
  assert.equal(state.label.textContent, 'Submitting...');
  assert.equal(state.attributes.get('aria-busy'), 'true');
  assert.match(state.status.textContent, /Complete any verification/);
  assert.doesNotMatch(state.status.textContent, /success|subscribed|confirmed/i);
  assert.equal(state.timers.size, 1);
});

test('a stalled navigation restores the button and offers the hosted fallback', () => {
  const state = setup();
  state.listeners.submit();
  state.timers.values().next().value();
  assert.equal(state.button.disabled, false);
  assert.equal(state.label.textContent, 'Subscribe');
  assert.equal(state.attributes.has('aria-busy'), false);
  assert.match(state.status.textContent, /Still waiting for Buttondown/);
  assert.match(state.status.textContent, /signup link below/);
});

test('returning via browser back clears pending state and timer', () => {
  const state = setup();
  state.listeners.submit();
  state.windowListeners.pageshow();
  assert.equal(state.button.disabled, false);
  assert.equal(state.label.textContent, 'Subscribe');
  assert.equal(state.status.textContent, '');
  assert.equal(state.attributes.has('aria-busy'), false);
  assert.equal(state.timers.size, 0);
});

test('loading the script twice does not bind duplicate handlers', () => {
  const state = setup();
  const originalSubmit = state.listeners.submit;
  vm.runInContext(source, state.context);
  assert.equal(state.listeners.submit, originalSubmit);
});

test('pages without a signup form need no JavaScript enhancement', () => {
  assert.doesNotThrow(() => vm.runInNewContext(source, {
    document: { querySelectorAll: () => [] }
  }));
});
