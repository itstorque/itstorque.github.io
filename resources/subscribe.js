(() => {
  document.querySelectorAll('[data-newsletter-form]').forEach(form => {
    if (form.dataset.newsletterReady) return;
    form.dataset.newsletterReady = 'true';
    const button = form.querySelector('button[type="submit"]');
    const label = form.querySelector('[data-newsletter-button]');
    const status = form.querySelector('[role="status"]');
    const originalLabel = label.textContent;
    let recoveryTimer;

    function reset() {
      clearTimeout(recoveryTimer);
      button.disabled = false;
      label.textContent = originalLabel;
      button.removeAttribute('aria-busy');
      status.textContent = '';
    }

    form.addEventListener('submit', () => {
      button.disabled = true;
      label.textContent = 'Submitting...';
      button.setAttribute('aria-busy', 'true');
      status.textContent = 'Submitting to Buttondown. Complete any verification there to finish subscribing.';

      // A native POST preserves Buttondown's CAPTCHA and validation pages.
      recoveryTimer = setTimeout(() => {
        reset();
        status.textContent = 'Still waiting for Buttondown. Try the signup link below.';
      }, 15000);
    });

    window.addEventListener('pageshow', reset);
  });
})();
