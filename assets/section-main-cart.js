/* DecorIn: Cart page: quantity steppers and remove without reloading.
   Loaded only where it is needed, by sections/main-cart.liquid (theme.js holds the shared code). */
(() => {
  'use strict';

  /* ---------- Cart page: quantity steppers & remove without reloading ---------- */
  const initCart = () => {
    const section = document.querySelector('[data-cart-section]');
    if (!section || section.dataset.ready) return;
    section.dataset.ready = 'true';
    const sectionId = section.dataset.cartSection;
    const changeUrl = `${section.dataset.changeUrl}.js`;
    let busy = false;

    const showError = (msg) => {
      const el = section.querySelector('[data-cart-error]');
      if (el) { el.textContent = msg; el.hidden = false; }
    };

    const update = async (line, quantity) => {
      if (busy) return;
      busy = true;
      const form = section.querySelector('.cart-layout');
      form && form.classList.add('is-loading');
      try {
        const res = await fetch(changeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ line, quantity, sections: [sectionId], sections_url: window.location.pathname }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.description || data.message || '');
        const html = data.sections && data.sections[sectionId];
        if (html) {
          const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-cart-section]');
          if (fresh) section.innerHTML = fresh.innerHTML;
          document.dispatchEvent(new CustomEvent('decorin:cart-updated'));
        } else {
          window.location.reload();
        }
        document.querySelectorAll('.cart-count').forEach((el) => {
          el.textContent = data.item_count;
          el.hidden = data.item_count === 0;
        });
      } catch (err) {
        form && form.classList.remove('is-loading');
        showError(err.message || section.dataset.errorText || 'Something went wrong.');
      } finally {
        busy = false;
      }
    };

    section.addEventListener('click', (e) => {
      const step = e.target.closest('[data-qty-change]');
      const remove = e.target.closest('[data-cart-remove]');
      const item = e.target.closest('[data-cart-line]');
      if (!item) return;
      const line = Number(item.dataset.cartLine);
      if (step) {
        const input = item.querySelector('[data-qty-input]');
        const next = Math.max(0, Number(input.value || 0) + Number(step.dataset.qtyChange));
        input.value = next;
        update(line, next);
      } else if (remove) {
        e.preventDefault();
        update(line, 0);
      }
    });

    let timer;
    section.addEventListener('input', (e) => {
      if (!e.target.matches('[data-qty-input]')) return;
      const line = Number(e.target.closest('[data-cart-line]').dataset.cartLine);
      clearTimeout(timer);
      timer = setTimeout(() => { if (e.target.value !== '') update(line, Math.max(0, Number(e.target.value))); }, 600);
    });
    // Enter in a quantity box updates instead of submitting to checkout
    section.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('[data-qty-input]')) { e.preventDefault(); e.target.blur(); e.target.dispatchEvent(new Event('input', { bubbles: true })); }
    });
  };
  initCart();
})();
