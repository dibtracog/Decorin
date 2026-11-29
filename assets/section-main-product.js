/* DecorIn: Product page: gallery and zoom, stock line, mobile sticky Add to cart.
   Loaded only where it is needed, by sections/main-product.liquid (theme.js holds the shared code). */
(() => {
  'use strict';
  const { escHtml } = window.DecorIn;

  /* ---------- Product gallery: swipe dots on mobile + full-screen zoom ---------- */
  const initGallery = () => {
    document.querySelectorAll('[data-gallery]').forEach((gallery) => {
      if (gallery.dataset.ready) return;
      gallery.dataset.ready = 'true';
      const track = gallery.querySelector('[data-gallery-track]');
      const dots = Array.from(gallery.querySelectorAll('[data-gallery-dots] > *'));
      if (track && dots.length) {
        let ticking = false;
        track.addEventListener('scroll', () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            const items = Array.from(track.children);
            const mid = track.scrollLeft + track.clientWidth / 2;
            let best = 0, dist = Infinity;
            items.forEach((it, i) => { const c = it.offsetLeft + it.offsetWidth / 2; const d = Math.abs(c - mid); if (d < dist) { dist = d; best = i; } });
            dots.forEach((dot, i) => dot.classList.toggle('is-active', i === best));
            ticking = false;
          });
        }, { passive: true });
      }
    });
  };

  let lightbox = null;
  const buildLightbox = (gallery) => {
    const t = gallery.dataset;
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.hidden = true;
    box.innerHTML = '<div class="lightbox__stage" data-lb-stage><div class="lightbox__spinner" aria-hidden="true"></div><img class="lightbox__img" data-lb-img alt=""></div>'
      + '<button type="button" class="lightbox__btn lightbox__close" data-lb-close aria-label="' + escHtml(t.textClose || 'Close') + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>'
      + '<button type="button" class="lightbox__btn lightbox__prev" data-lb-prev aria-label="' + escHtml(t.textPrev || 'Previous') + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>'
      + '<button type="button" class="lightbox__btn lightbox__next" data-lb-next aria-label="' + escHtml(t.textNext || 'Next') + '"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>'
      + '<p class="lightbox__count" data-lb-count aria-live="polite"></p>';
    document.body.appendChild(box);
    return box;
  };

  const openLightbox = (gallery, index) => {
    const slides = Array.from(gallery.querySelectorAll('[data-gallery-open]')).map((b) => ({ src: b.dataset.zoomSrc, alt: b.dataset.zoomAlt || '', btn: b }));
    if (!slides.length) return;
    if (!lightbox) lightbox = buildLightbox(gallery);
    const box = lightbox;
    const stage = box.querySelector('[data-lb-stage]');
    const img = box.querySelector('[data-lb-img]');
    const count = box.querySelector('[data-lb-count]');
    let current = index, zoomed = false, startX = 0, dx = 0, dragging = false, lastTap = 0;
    const returnFocus = slides[index].btn;

    const setZoom = (on, x, y) => {
      zoomed = on;
      box.classList.toggle('is-zoomed', on);
      if (on && x !== undefined) { const r = img.getBoundingClientRect(); img.style.transformOrigin = ((x - r.left) / r.width * 100) + '% ' + ((y - r.top) / r.height * 100) + '%'; }
      if (!on) img.style.transformOrigin = '50% 50%';
    };
    const show = (i, dir) => {
      current = (i + slides.length) % slides.length;
      setZoom(false);
      box.classList.add('is-loading');
      img.classList.remove('is-in');
      img.style.setProperty('--from', dir ? (dir > 0 ? '40px' : '-40px') : '0px');
      const next = new Image();
      next.onload = next.onerror = () => {
        img.src = next.src; img.alt = slides[current].alt;
        box.classList.remove('is-loading');
        requestAnimationFrame(() => img.classList.add('is-in'));
      };
      next.src = slides[current].src;
      count.textContent = (current + 1) + ' / ' + slides.length;
      box.classList.toggle('is-single', slides.length < 2);
    };
    const close = () => {
      box.classList.remove('is-open');
      document.documentElement.classList.remove('lightbox-open');
      setTimeout(() => { box.hidden = true; img.removeAttribute('src'); }, 300);
      document.removeEventListener('keydown', onKey);
      if (returnFocus) returnFocus.focus({ preventScroll: true });
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(current + 1, 1);
      else if (e.key === 'ArrowLeft') show(current - 1, -1);
    };
    box.onclick = (e) => {
      if (e.target.closest('[data-lb-close]')) close();
      else if (e.target.closest('[data-lb-next]')) show(current + 1, 1);
      else if (e.target.closest('[data-lb-prev]')) show(current - 1, -1);
      else if (e.target === stage && !zoomed) close();
    };
    img.onclick = (e) => { if (Math.abs(dx) > 8) return; setZoom(!zoomed, e.clientX, e.clientY); };
    stage.onpointerdown = (e) => {
      if (e.pointerType === 'touch') { const now = Date.now(); if (now - lastTap < 300) { setZoom(!zoomed, e.clientX, e.clientY); lastTap = 0; return; } lastTap = now; }
      dragging = true; startX = e.clientX; dx = 0;
      if (!zoomed) img.style.transition = 'none';
    };
    stage.onpointermove = (e) => {
      if (zoomed) { if (e.pointerType === 'mouse' || dragging) { const r = img.getBoundingClientRect(); const ox = Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)); const oy = Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)); img.style.transformOrigin = ox + '% ' + oy + '%'; } return; }
      if (!dragging) return;
      dx = e.clientX - startX;
      img.style.transform = 'translateX(' + dx + 'px)';
    };
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      img.style.transition = '';
      img.style.transform = '';
      if (!zoomed && Math.abs(dx) > 60 && slides.length > 1) show(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      setTimeout(() => { dx = 0; }, 0);
    };
    stage.onpointerup = endDrag;
    stage.onpointercancel = endDrag;
    stage.onpointerleave = endDrag;

    box.hidden = false;
    document.documentElement.classList.add('lightbox-open');
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('is-open')));
    document.addEventListener('keydown', onKey);
    show(index, 0);
    setTimeout(() => box.querySelector('[data-lb-close]').focus({ preventScroll: true }), 50);
  };

  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-gallery-open]');
    if (!opener) return;
    const gallery = opener.closest('[data-gallery]');
    const track = gallery && gallery.querySelector('[data-gallery-track]');
    // On touch screens a swipe on the strip shouldn't open the zoom; only a tap does.
    if (track && track.dataset.swiping === 'true') return;
    openLightbox(gallery, Number(opener.dataset.galleryOpen) || 0);
  });
  initGallery();
  document.addEventListener('shopify:section:load', initGallery);

  /* ---------- Stock: keep the button, stock line and quantity limit in step with the chosen variant ---------- */
  const applyVariantStock = (form) => {
    const select = form.querySelector('select[name="id"]');
    const opt = select && select.selectedOptions[0];
    if (!opt) return;
    const section = form.closest('.product') || document;
    const available = opt.dataset.available === 'true';
    const tracked = opt.dataset.tracked === 'true';
    const qty = parseInt(opt.dataset.qty, 10) || 0;
    const btn = form.querySelector('[data-add-to-cart]');
    const label = form.querySelector('[data-add-label]');
    const stock = section.querySelector('[data-stock]');
    const soonText = stock ? stock.dataset.textSoon : (label && label.textContent);
    if (btn) {
      btn.disabled = !available;
      btn.classList.toggle('is-soon', !available);
      if (label) { label.textContent = available ? (label.dataset.textAdd || label.textContent) : soonText; btn.dataset.label = label.textContent; }
    }
    const qtyWrap = form.querySelector('.product__qty');
    const qtyInput = form.querySelector('[data-qty-field]');
    if (qtyWrap) qtyWrap.hidden = !available;
    if (qtyInput) {
      if (tracked && qty > 0) { qtyInput.max = qty; if (Number(qtyInput.value) > qty) qtyInput.value = qty; } else qtyInput.removeAttribute('max');
    }
    const note = form.querySelector('[data-soon-note]');
    if (note) note.hidden = available;
    if (stock) {
      const text = stock.querySelector('[data-stock-text]');
      const threshold = parseInt(stock.dataset.threshold, 10) || 5;
      stock.classList.toggle('is-soon', !available);
      stock.classList.toggle('is-low', available && tracked && qty <= threshold);
      if (text) text.textContent = !available ? soonText : (tracked && qty <= threshold ? (stock.dataset.textLow || '').replace('[count]', qty) : stock.dataset.textIn);
    }
    syncSticky(section);
  };
  document.addEventListener('change', (e) => {
    const select = e.target.matches && e.target.matches('[data-product-form] select[name="id"]') ? e.target : null;
    if (select) applyVariantStock(select.closest('form'));
  });

  /* ---------- Mobile: sticky "Add to cart" bar once the main button scrolls out of view ---------- */
  function syncSticky(section) {
    const bar = section && section.querySelector('[data-sticky-atc]');
    const main = section && section.querySelector('[data-product-form] [data-add-to-cart]');
    if (!bar || !main) return;
    const btn = bar.querySelector('[data-sticky-add]');
    const label = bar.querySelector('[data-sticky-label]');
    const mainLabel = main.querySelector('[data-add-label]');
    btn.disabled = main.disabled;
    btn.classList.toggle('is-soon', main.classList.contains('is-soon'));
    btn.classList.toggle('is-adding', main.classList.contains('is-adding'));
    btn.classList.toggle('is-added', main.classList.contains('is-added'));
    if (label && mainLabel) label.textContent = mainLabel.textContent;
  }
  const initSticky = () => {
    document.querySelectorAll('[data-sticky-atc]').forEach((bar) => {
      if (bar.dataset.ready) return;
      bar.dataset.ready = 'true';
      const section = bar.closest('.product');
      const form = section && section.querySelector('[data-product-form]');
      const main = form && form.querySelector('[data-add-to-cart]');
      if (!main) return;
      const footer = document.querySelector('.site-footer');
      let mainGone = false, footerNear = false;
      const update = () => {
        const show = mainGone && !footerNear;
        bar.classList.toggle('is-visible', show);
        bar.setAttribute('aria-hidden', show ? 'false' : 'true');
        bar.querySelector('[data-sticky-add]').tabIndex = show ? 0 : -1;
        document.documentElement.classList.toggle('sticky-atc-on', show);
      };
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => { mainGone = !entry.isIntersecting && entry.boundingClientRect.top < 0; update(); }).observe(main);
        if (footer) new IntersectionObserver(([entry]) => { footerNear = entry.isIntersecting; update(); }, { rootMargin: '0px 0px 80px 0px' }).observe(footer);
      }
      // mirror the main button's states (adding / added / coming soon)
      new MutationObserver(() => syncSticky(section)).observe(main, { attributes: true, subtree: true, characterData: true, childList: true });
      bar.querySelector('[data-sticky-add]').addEventListener('click', () => {
        if (main.disabled) return;
        form._flySource = bar.querySelector('[data-sticky-thumb]');
        if (form.requestSubmit) form.requestSubmit(main); else main.click();
      });
      syncSticky(section);
    });
  };
  initSticky();
  document.addEventListener('shopify:section:load', initSticky);
})();
