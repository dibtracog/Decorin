/* DecorIn: "Interested in buying? Let us know" form.
   Loaded only where it is needed, by sections/interest-form.liquid (theme.js holds the shared code). */
(() => {
  'use strict';

  /* ---------- "Interested in buying? Let us know" form (Shopify contact form) ---------- */
  const normPhone = (v) => {
    let d = String(v || '').replace(/\D/g, '');
    if (d.length === 12 && d.indexOf('91') === 0) d = d.slice(2);
    if (d.length === 11 && d[0] === '0') d = d.slice(1);
    return /^[6-9]\d{9}$/.test(d) ? d : '';
  };
  const interestField = (form, name) => form.querySelector(`[data-interest-field="${name}"]`);
  const interestProblems = (form) => {
    const val = (n) => ((interestField(form, n) || {}).value || '').trim();
    const out = [];
    if (val('name').length < 2) out.push('name');
    if (!normPhone(val('phone'))) out.push('phone');
    if (val('city').length < 2) out.push('city');
    if (!val('state')) out.push('state');
    if (val('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('email'))) out.push('email');
    return out;
  };
  const interestShow = (form, problems, only) => {
    ['name', 'phone', 'city', 'state', 'email'].forEach((n) => {
      if (only && only !== n) return;
      const bad = problems.indexOf(n) !== -1;
      const err = form.querySelector(`[data-error-for="${n}"]`);
      const field = interestField(form, n);
      if (err) err.hidden = !bad;
      if (field) { field.classList.toggle('is-invalid', bad); field.setAttribute('aria-invalid', bad ? 'true' : 'false'); }
    });
  };

  const initInterest = () => {
    document.querySelectorAll('[data-interest]').forEach((sec) => {
      if (sec.dataset.ready) return;
      sec.dataset.ready = 'true';
      const thanks = sec.querySelector('[data-interest-thanks]');
      if (thanks) { sec.scrollIntoView({ block: 'start' }); thanks.focus({ preventScroll: true }); return; }
      const form = sec.querySelector('[data-interest-form]');
      if (!form) return;
      const wanted = new URLSearchParams(window.location.search).get('product');
      const product = interestField(form, 'product');
      if (wanted && product && !product.value) product.value = wanted.slice(0, 120);
      const city = interestField(form, 'city');
      const hint = form.querySelector('[data-interest-hint]');
      const area = (sec.dataset.city || '').trim().toLowerCase();
      // Fix each field as soon as the shopper corrects it; flag it once they leave it.
      form.addEventListener('focusout', (e) => {
        const n = e.target.dataset && e.target.dataset.interestField;
        if (n && e.target.value.trim()) interestShow(form, interestProblems(form), n);
      });
      form.addEventListener('input', (e) => {
        const n = e.target.dataset && e.target.dataset.interestField;
        if (n && e.target.classList.contains('is-invalid')) interestShow(form, interestProblems(form), n);
        if (e.target === city && hint) {
          const here = area && city.value.trim().toLowerCase() === area;
          hint.textContent = here ? sec.dataset.textInArea : '';
          hint.hidden = !here;
        }
      });
      form.addEventListener('change', (e) => {
        if (e.target.dataset && e.target.dataset.interestField === 'state') interestShow(form, interestProblems(form), 'state');
      });
    });
  };

  // Capture phase: runs before Shopify's spam-protection listener; the button is never disabled
  // so the CAPTCHA can re-submit the form after it gets its token.
  document.addEventListener('submit', (e) => {
    const form = e.target.closest && e.target.closest('[data-interest-form]');
    if (!form || !form.querySelector('[data-interest-submit]')) return;
    if (form.dataset.sending === 'true') return;
    const problems = interestProblems(form);
    if (problems.length) {
      e.preventDefault();
      e.stopImmediatePropagation();
      interestShow(form, problems);
      const first = interestField(form, problems[0]);
      if (first) first.focus();
      return;
    }
    const sec = form.closest('[data-interest]');
    const val = (n) => ((interestField(form, n) || {}).value || '').trim();
    const digits = normPhone(val('phone'));
    interestField(form, 'phone').value = `+91 ${digits}`;
    const email = form.querySelector('[data-interest-email]');
    if (email) email.value = val('email') || `91${digits}@example.com`;
    const body = form.querySelector('[data-interest-body]');
    if (body) {
      body.value = [
        'Interested in buying - outside the delivery area',
        `Name: ${val('name')}`,
        `Phone: +91 ${digits}`,
        `City: ${val('city')}`,
        `State: ${val('state')}`,
        `Email: ${val('email') || 'not given'}`,
        `Interested in: ${val('product') || '-'}`,
        `Sent from: ${window.location.pathname}`,
      ].join('\n');
    }
    form.dataset.sending = 'true';
    const btn = form.querySelector('[data-interest-submit]');
    const label = btn.dataset.label || btn.innerHTML;
    btn.dataset.label = label;
    btn.setAttribute('aria-disabled', 'true');
    btn.textContent = (sec && sec.dataset.textSending) || 'Sending...';
    const status = form.querySelector('[data-interest-status]');
    setTimeout(() => {
      if (form.dataset.sending !== 'true' || !document.body.contains(form)) return;
      form.dataset.sending = '';
      btn.innerHTML = label;
      btn.setAttribute('aria-disabled', 'false');
      if (status) { status.textContent = (sec && sec.dataset.textError) || ''; status.hidden = false; }
    }, 30000);
  }, true);
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    document.querySelectorAll('[data-interest-form][data-sending="true"]').forEach((f) => {
      f.dataset.sending = '';
      const btn = f.querySelector('[data-interest-submit]');
      if (btn && btn.dataset.label) { btn.innerHTML = btn.dataset.label; btn.setAttribute('aria-disabled', 'false'); }
    });
  });
  initInterest();
  document.addEventListener('shopify:section:load', initInterest);
})();
