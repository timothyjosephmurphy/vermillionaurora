const form = document.querySelector('[data-interest-form]');
const status = document.querySelector('[data-interest-status]');
if (form && status) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.textContent = '';
    const data = new FormData(form);
    if (![...data.getAll('interests')].length) {
      status.textContent = 'Choose at least one interest.';
      return;
    }
    try {
      const action = new URL(form.getAttribute('action') || '/deltoid/sales/interest', location.origin);
      const response = await fetch(action, { method: 'POST', body: data, credentials: 'same-origin' });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok) {
        status.textContent = payload.error || 'The interest list could not take that note.';
        return;
      }
      form.reset();
      status.textContent = payload.message || 'Thank you. This preview does not open checkout, and no payment was taken.';
    } catch {
      status.textContent = 'The interest list could not take that note.';
    }
  });
}
