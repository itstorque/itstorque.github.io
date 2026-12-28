(() => {
  const dice = document.getElementById('next_theme');
  const picker = document.getElementById('theme-picker');
  const toggle = document.getElementById('theme-picker-toggle');
  const menu = document.getElementById('theme-menu');
  const modeToggle = document.getElementById('theme-mode-toggle');
  const sunIcon = modeToggle.querySelector('.mode-sun');
  const moonIcon = modeToggle.querySelector('.mode-moon');
  const unlockAfter = 3;
  const lastThemes = {};
  let rolls = 0;
  let selectedTheme = document.documentElement.dataset.theme;

  try {
    const savedRolls = Number(sessionStorage.getItem('theme-picker-rolls'));
    if (Number.isFinite(savedRolls) && savedRolls > 0) rolls = savedRolls;
  } catch (error) {}
  if (rolls >= unlockAfter || is_duck_mode_unlocked()) picker.hidden = false;

  function themeMode(theme) {
    const option = get_theme_options().find(item => item.name === theme);
    return option && option.mode ? option.mode : 'dark';
  }

  function rememberTheme(theme) {
    if (theme === 'duck_mode') return;
    const mode = themeMode(theme);
    lastThemes[mode] = theme;
    try { localStorage.setItem(`site-theme-last-${mode}`, theme); } catch (error) {}
  }

  function updateModeToggle() {
    const dark = themeMode(document.documentElement.dataset.theme) === 'dark';
    const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
    modeToggle.setAttribute('aria-label', label);
    modeToggle.title = label;
    sunIcon.hidden = dark;
    moonIcon.hidden = !dark;
  }

  function previewTheme(theme) {
    apply_theme(theme);
    updateModeToggle();
  }

  rememberTheme(selectedTheme);
  updateModeToggle();

  function closeMenu(restore = true) {
    if (menu.hidden) return;
    if (restore) previewTheme(selectedTheme);
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }

  document.addEventListener('site-theme-change', event => {
    selectedTheme = event.detail.theme;
    rememberTheme(selectedTheme);
    updateModeToggle();
    if (is_duck_mode_unlocked()) picker.hidden = false;
    closeMenu(false);
  });

  function openMenu() {
    selectedTheme = document.documentElement.dataset.theme;
    menu.replaceChildren();
    const modeOrder = { light: 0, dark: 1 };
    const options = get_theme_options().filter(option => option.name !== 'duck_mode').sort((first, second) =>
      (modeOrder[first.mode] ?? 2) - (modeOrder[second.mode] ?? 2) || first.name.localeCompare(second.name)
    );
    options.forEach(option => {
      const button = document.createElement('button');
      const name = document.createElement('span');
      const mode = document.createElement('span');
      button.type = 'button';
      button.className = 'theme-option';
      button.setAttribute('aria-pressed', String(option.name === selectedTheme));
      name.textContent = option.name.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
      mode.className = 'theme-mode';
      mode.textContent = option.mode === 'dark' ? 'Dark' : 'Light';
      button.append(name, mode);
      button.addEventListener('mouseenter', () => previewTheme(option.name));
      button.addEventListener('focus', () => previewTheme(option.name));
      button.addEventListener('click', () => {
        set_theme(option.name, true);
        toggle.focus();
      });
      menu.append(button);
    });
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
  }

  dice.addEventListener('click', () => {
    closeMenu();
    swap_theme(themeMode(document.documentElement.dataset.theme));
    rolls += 1;
    try { sessionStorage.setItem('theme-picker-rolls', String(rolls)); } catch (error) {}
    if (rolls >= unlockAfter) picker.hidden = false;
  });

  modeToggle.addEventListener('click', () => {
    closeMenu();
    const mode = themeMode(document.documentElement.dataset.theme) === 'dark' ? 'light' : 'dark';
    const choices = get_theme_options().filter(option => option.name !== 'duck_mode' && option.mode === mode);
    let previous = lastThemes[mode];
    try { previous = localStorage.getItem(`site-theme-last-${mode}`) || previous; } catch (error) {}
    const fallback = mode === 'dark' ? 'dark_pistachio' : 'default';
    const choice = choices.find(option => option.name === previous) || choices.find(option => option.name === fallback) || choices[0];
    if (!choice) return;
    set_theme(choice.name, true);
  });

  toggle.addEventListener('click', () => {
    if (menu.hidden) openMenu();
    else closeMenu();
  });
  menu.addEventListener('mouseleave', () => {
    if (!menu.contains(document.activeElement)) previewTheme(selectedTheme);
  });
  picker.addEventListener('focusout', event => {
    if (!picker.contains(event.relatedTarget)) closeMenu();
  });
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      closeMenu();
      toggle.focus();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!picker.contains(event.target)) closeMenu();
  });
})();