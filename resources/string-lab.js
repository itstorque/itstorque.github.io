(() => {
  'use strict';

  const controls = [
    { key: 'frequency', dataset: 'strumFrequency', default: 2.2, min: .5, max: 8, step: .1, unit: 'Hz' },
    { key: 'damping', dataset: 'strumDamping', default: 4.2, min: 0, max: 12, step: .1, unit: '/s' },
    { key: 'threshold', dataset: 'strumThreshold', default: 12, min: 4, max: 28, step: 1, unit: 'px' },
    { key: 'lifetime', dataset: 'strumLifetime', default: 1.4, min: .2, max: 8, step: .1, unit: 's' },
    { key: 'maxVelocity', dataset: 'strumMaxVelocity', default: 240, min: 0, max: 400, step: 10, unit: 'px/s' },
    { key: 'sensitivity', dataset: 'strumSensitivity', default: 1000, min: 50, max: 3000, step: 50, unit: 'px/s' },
    { key: 'maxModes', dataset: 'strumMaxModes', default: 64, min: 1, max: 128, step: 1, unit: '' },
    { key: 'model', dataset: 'strumModel', default: 'pluck', options: ['pluck', 'harmonic'] },
    { key: 'width', default: 720, min: 200, max: 1000, step: 20, unit: 'px' }
  ];
  const defaults = () => Object.fromEntries(controls.map(control => [control.key, control.default]));

  function validateValue(key, raw) {
    const control = controls.find(item => item.key === key);
    if (!control) throw new RangeError(`Unknown string setting: ${key}.`);
    if (control.options) {
      if (control.options.includes(raw)) return raw;
      throw new RangeError(`Invalid ${key}: choose pluck or harmonic.`);
    }
    const value = Number(raw);
    const steps = (value - control.min) / control.step;
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(String(raw)) ||
      !Number.isFinite(value) || value < control.min || value > control.max ||
      Math.abs(steps - Math.round(steps)) > 1e-8) {
      throw new RangeError(`Invalid ${key}: use ${control.min}–${control.max} in steps of ${control.step}.`);
    }
    return Number(value.toFixed(control.step < 1 ? 1 : 0));
  }

  function readSettings(search) {
    const params = new URLSearchParams(search);
    const settings = defaults();
    const errors = [];
    controls.forEach(({ key }) => {
      if (!params.has(key)) return;
      try {
        if (params.getAll(key).length !== 1) throw new RangeError(`Invalid ${key}: specify it only once.`);
        settings[key] = validateValue(key, params.get(key));
      } catch (error) {
        errors.push(error.message);
      }
    });
    return { settings, errors };
  }

  function settingsURL(href, settings) {
    const url = new URL(href);
    controls.forEach(({ key }) => url.searchParams.set(key, String(validateValue(key, settings[key]))));
    return url.href;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { controls, defaults, validateValue, readSettings, settingsURL };
    return;
  }

  const lab = document.getElementById('string-lab');
  if (!lab || lab.dataset.labReady) return;
  lab.dataset.labReady = 'true';
  const element = document.getElementById('string-lab-string');
  const fieldset = document.getElementById('string-lab-controls');
  const bookmark = document.getElementById('string-lab-bookmark');
  const errorMessage = document.getElementById('string-lab-error');
  const status = document.getElementById('string-lab-status');
  const phase = document.getElementById('string-lab-phase');
  const restored = readSettings(window.location.search);
  let settings = restored.settings;
  let bookmarkErrors = restored.errors;
  let engineError = '';
  const inputs = Object.fromEntries(controls.map(({ key }) => [key, document.getElementById(`string-lab-${key}`)]));

  function showErrors(extra = '') {
    const messages = [...bookmarkErrors, engineError, extra].filter(Boolean);
    if (bookmarkErrors.length) messages.push('Invalid bookmark values were ignored; those controls show defaults. Reset to dismiss this notice and use the corrected settings link.');
    errorMessage.textContent = messages.join('\n');
    errorMessage.hidden = messages.length === 0;
  }

  function measureWidth() {
    const width = element.getBoundingClientRect().width;
    document.getElementById('string-lab-visible-width').textContent = `${Math.round(width)} px`;
  }

  function applySettings() {
    engineError = '';
    showErrors();
    controls.forEach(control => {
      const value = String(settings[control.key]);
      inputs[control.key].value = value;
      if (control.dataset) element.dataset[control.dataset] = value;
      if (!control.options) {
        document.getElementById(`string-lab-${control.key}-value`).textContent = `${value}${control.unit ? ` ${control.unit}` : ''}`;
      }
    });
    lab.style.setProperty('--string-lab-width', `${settings.width}px`);
    document.getElementById('string-lab-model-note').textContent = settings.model === 'harmonic'
      ? `Harmonic · ${Math.min(8, settings.maxModes)} equal bands, one harmonic per pluck.`
      : `Pluck · up to ${settings.maxModes} modes, with a spatial resolution cutoff.`;
    bookmark.href = settingsURL(window.location.href, settings);
    bookmark.hidden = false;
    measureWidth();
    element.dispatchEvent(new CustomEvent('strum:configure', { bubbles: true }));
  }

  element.addEventListener('strum:error', event => {
    if (event.target !== element) return;
    engineError = typeof event.detail?.message === 'string' ? event.detail.message : 'The string engine could not apply these settings.';
    status.textContent = '';
    showErrors();
  });

  function readout(id, value, unit, digits = 1) {
    if (!Number.isFinite(value)) return;
    document.getElementById(`string-lab-${id}`).textContent = `${value.toFixed(digits)}${unit}`;
  }

  element.addEventListener('strum:state', event => {
    const state = event.detail;
    if (event.target !== element || !state || !['idle', 'held', 'ringing'].includes(state.phase)) return;
    phase.textContent = state.phase[0].toUpperCase() + state.phase.slice(1);
    phase.dataset.phase = state.phase;
    // An idle notification contains reset values, not a new pluck measurement.
    if (state.phase === 'idle') return;
    if (Number.isFinite(state.position) && state.position >= 0 && state.position <= 1) {
      readout('position', state.position * 100, '%');
    }
    readout('displacement', state.displacement, ' px');
    readout('speed', state.speed, ' px/s');
    if (state.phase === 'ringing') {
      readout('velocity', state.velocity, ' px/s');
      if (Number.isInteger(state.modeCount) && state.modeCount >= 0) readout('mode-count', state.modeCount, '', 0);
    }
  });

  controls.forEach(({ key }) => {
    inputs[key].addEventListener('input', () => {
      try {
        settings[key] = validateValue(key, inputs[key].value);
      } catch (error) {
        inputs[key].value = String(settings[key]);
        status.textContent = '';
        showErrors(error.message);
        return;
      }
      status.textContent = '';
      applySettings();
    });
  });

  document.getElementById('string-lab-reset').addEventListener('click', () => {
    settings = defaults();
    bookmarkErrors = [];
    applySettings();
    status.textContent = engineError ? '' : 'Default settings restored. The settings link is ready to bookmark.';
  });

  function watchPreference(query, id, visibleWhenMatches) {
    if (!window.matchMedia) return;
    const media = window.matchMedia(query);
    const update = () => { document.getElementById(id).hidden = media.matches !== visibleWhenMatches; };
    update();
    if (media.addEventListener) media.addEventListener('change', update);
    else if (media.addListener) media.addListener(update);
  }

  watchPreference('(prefers-reduced-motion: reduce)', 'string-lab-reduced-motion', true);
  watchPreference('(any-hover: hover) and (any-pointer: fine)', 'string-lab-pointer-notice', false);
  window.addEventListener('resize', measureWidth);
  fieldset.disabled = false;
  applySettings();
})();
