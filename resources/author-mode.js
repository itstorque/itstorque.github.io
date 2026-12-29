(() => {
  const repository = 'itstorque/itstorque.github.io';
  const endpoint = `https://api.github.com/repos/${repository}/issues`;
  const cacheKey = 'author-reminders-v1';
  const ttl = 20 * 60 * 1000;
  const line = document.querySelector('.page-line');
  const bar = document.querySelector('.author-bar');
  const status = document.querySelector('.author-reminder-status');
  const list = document.querySelector('.author-reminder-list');
  const toggle = document.querySelector('#author-mode-toggle');
  const state = document.querySelector('#author-mode-state');
  const preview = document.querySelector('#author-show-unpublished');
  const settingsError = document.querySelector('#author-settings-error');
  const refresh = document.querySelector('.author-mode-refresh');
  let active = false;
  let request;
  let generation = 0;

  function storageError(error) {
    console.warn('Author Mode could not access browser storage.', error);
    if (settingsError) {
      settingsError.textContent = 'Browser storage is unavailable. Changes could not be saved; allow local storage and try again.';
      settingsError.hidden = false;
    }
  }

  function readFlag(key) {
    try {
      return window.localStorage.getItem(key) === 'true';
    } catch (error) {
      storageError(error);
      return false;
    }
  }

  function issueLink(value) {
    return typeof value === 'string' &&
      /^https:\/\/github\.com\/itstorque\/itstorque\.github\.io\/issues\/[1-9]\d*$/.test(value);
  }

  function validReminders(items) {
    return Array.isArray(items) && items.every(item =>
      item && typeof item.title === 'string' && item.title.trim() && issueLink(item.url));
  }

  function cachedReminders() {
    try {
      const raw = window.sessionStorage.getItem(cacheKey);
      if (!raw) return undefined;
      const cache = JSON.parse(raw);
      if (cache && Number.isFinite(cache.fetchedAt) && cache.fetchedAt <= Date.now() &&
        Date.now() - cache.fetchedAt < ttl &&
        (cache.reminders === null || validReminders(cache.reminders))) return cache.reminders;
    } catch (error) {
      console.warn('Author Mode could not read its reminder cache.', error);
    }
    return undefined;
  }

  function cacheReminders(reminders) {
    try {
      window.sessionStorage.setItem(cacheKey, JSON.stringify({ fetchedAt: Date.now(), reminders }));
    } catch (error) {
      console.warn('Author Mode could not cache reminders; reloads may use another API request.', error);
    }
  }

  function renderReminders(reminders) {
    if (!active || !status || !list) return;
    list.replaceChildren();
    if (reminders === null) {
      status.textContent = 'Reminders unavailable. ';
      const link = document.createElement('a');
      link.href = `https://github.com/${repository}/issues`;
      link.textContent = 'View on GitHub';
      const item = document.createElement('li');
      item.append(link);
      list.append(item);
      return;
    }
    status.textContent = reminders.length ? '' : 'No open newsletter reminders.';
    for (const reminder of reminders) {
      const item = document.createElement('li');
      item.className = 'author-reminder-alert';
      const link = document.createElement('a');
      link.href = reminder.url;
      link.textContent = reminder.title;
      item.append(link);
      list.append(item);
    }
  }

  function updateRefreshButton() {
    if (!refresh) return;
    refresh.disabled = !active || Boolean(request);
    refresh.textContent = active && request ? 'Refreshing...' : 'Refresh reminders';
    refresh.setAttribute('aria-busy', String(Boolean(request)));
  }

  async function loadReminders(force = false) {
    if (!active || !bar || request) return;
    if (!force) {
      const cached = cachedReminders();
      if (cached !== undefined) {
        renderReminders(cached);
        return;
      }
    }
    const current = ++generation;
    const controller = new AbortController();
    request = controller;
    updateRefreshButton();
    const timeout = setTimeout(() => controller.abort(), 10000);
    status.textContent = 'Checking newsletter reminders...';
    const reminders = [];
    try {
      for (let page = 1; ; page++) {
        if (!active || current !== generation) return;
        const response = await fetch(`${endpoint}?state=open&per_page=100&page=${page}`, {
          method: 'GET',
          headers: { Accept: 'application/vnd.github+json' },
          credentials: 'omit',
          ...(force ? { cache: 'no-store' } : {}),
          signal: controller.signal
        });
        if (!response.ok) throw new Error(`GitHub reminder request failed (HTTP ${response.status})`);
        const issues = await response.json();
        if (!Array.isArray(issues)) throw new Error('GitHub returned an invalid issue list');
        for (const issue of issues) {
          if (issue && !issue.pull_request && issue.state === 'open' &&
            typeof issue.title === 'string' && issue.title.startsWith('Review and send blog newsletter:') &&
            typeof issue.body === 'string' &&
            /<!-- new-post-reminder:itstorque\/itstorque\.github\.io:\d+ -->/.test(issue.body) &&
            issueLink(issue.html_url)) {
            reminders.push({ title: issue.title, url: issue.html_url });
          }
        }
        if (issues.length < 100) break;
      }
      if (!active || current !== generation) return;
      cacheReminders(reminders);
      renderReminders(reminders);
    } catch (error) {
      if (!active || current !== generation) return;
      console.warn('Author Mode reminders are temporarily unavailable.', error);
      // A failed lookup has its own cached state, not a successful empty list.
      cacheReminders(null);
      renderReminders(null);
    } finally {
      clearTimeout(timeout);
      if (request === controller) request = undefined;
      updateRefreshButton();
    }
  }

  function updateUI(enabled) {
    const changed = active !== enabled;
    active = enabled;
    if (!active) {
      generation++;
      if (request) request.abort();
      request = undefined;
      if (list) list.replaceChildren();
      if (status) status.textContent = '';
    }
    if (line) {
      if (active) line.dataset.authorMode = 'true';
      else line.removeAttribute('data-author-mode');
    }
    if (bar) bar.hidden = !active;
    updateRefreshButton();
    if (state) state.textContent = active ? 'Active' : 'Off';
    if (toggle) {
      toggle.disabled = false;
      toggle.textContent = active ? 'Turn Author Mode off' : 'Enable Author Mode';
      toggle.setAttribute('aria-pressed', String(active));
    }
    const showUnpublished = active && readFlag('showUnpublished');
    if (preview) {
      preview.disabled = !active;
      preview.checked = showUnpublished;
    }
    const archive = document.querySelector('.archive');
    if (archive) archive.classList.toggle('show-drafts', showUnpublished);
    const legacyPreview = document.querySelector('#post_dev');
    const legacyPublished = document.querySelector('#post_published');
    if (legacyPreview) legacyPreview.style.display = showUnpublished ? 'block' : 'none';
    if (legacyPublished) legacyPublished.style.display = showUnpublished ? 'none' : 'block';
    if (changed) window.dispatchEvent(new CustomEvent('author-mode-change', { detail: { active } }));
    if (active) loadReminders();
  }

  function saveMode(enabled, clear = false) {
    try {
      if (clear) window.localStorage.removeItem('authorMode');
      else window.localStorage.setItem('authorMode', String(enabled));
      if (enabled && window.localStorage.getItem('authorMode') !== 'true') {
        throw new Error('Author Mode could not verify its saved setting');
      }
      if (settingsError) settingsError.hidden = true;
    } catch (error) {
      storageError(error);
      if (enabled) return;
    }
    updateUI(enabled);
  }

  if (toggle) toggle.addEventListener('click', () => saveMode(!active));
  if (refresh) refresh.addEventListener('click', () => {
    if (!active || request) return;
    if (!readFlag('authorMode')) {
      updateUI(false);
      return;
    }
    try {
      window.sessionStorage.removeItem(cacheKey);
    } catch (error) {
      console.warn('Author Mode could not clear its reminder cache.', error);
    }
    loadReminders(true);
  });
  const exit = document.querySelector('.author-mode-exit');
  if (exit) exit.addEventListener('click', () => saveMode(false, true));
  if (preview) preview.addEventListener('change', () => {
    if (!active) return;
    try {
      window.localStorage.setItem('showUnpublished', String(preview.checked));
      if (settingsError) settingsError.hidden = true;
    } catch (error) {
      storageError(error);
    }
    updateUI(active);
  });
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === 'authorMode' || event.key === 'showUnpublished') {
      updateUI(readFlag('authorMode'));
    }
  });
  window.addEventListener('pagehide', () => {
    generation++;
    if (request) request.abort();
    request = undefined;
    updateRefreshButton();
  });
  window.addEventListener('pageshow', () => updateUI(readFlag('authorMode')));
  updateUI(readFlag('authorMode'));
})();
