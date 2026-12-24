/* DecorIn theme scripts \u2014 no dependencies. */
(() => {
  'use strict';

  /* ---------- Shopify's | t filter already HTML-escapes, so "don't" can arrive as "don&#39;t" in
     data-text-* attributes. Decode those once so messages show real apostrophes. ---------- */
  const decoder = document.createElement('textarea');
  const SKIP_TAGS = new Set(['SVG', 'SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT']);
  const decodeEl = (el) => {
    if (!el.hasAttributes()) return;
    for (const a of el.attributes) {
      if (a.name.indexOf('data-text') !== 0 || a.value.indexOf('&') === -1) continue;
      decoder.innerHTML = a.value;
      if (decoder.value !== a.value) el.setAttribute(a.name, decoder.value);
    }
  };
  const fixTexts = (root) => {
    const start = root && root.nodeType ? (root === document ? document.body || document.documentElement : root) : document.body || document.documentElement;
    if (!start) return;
    if (start.nodeType === 1) decodeEl(start);
    const tw = document.createTreeWalker(start, NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (SKIP_TAGS.has(n.tagName.toUpperCase()) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let el;
    while ((el = tw.nextNode())) decodeEl(el);
  };
  setTimeout(() => fixTexts(document), 0);
  document.addEventListener('shopify:section:load', (e) => fixTexts(e.target));
  document.addEventListener('decorin:cart-updated', () => fixTexts(document.querySelector('[data-cart-section]')));

  /* ---------- Header: solid background once the page scrolls ---------- */
  const onScroll = () => {
    document.body.classList.toggle('header-scrolled', window.scrollY > 24);
    document.documentElement.classList.toggle('chat-compact', window.scrollY > 240); // chat pill shrinks to its icon
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Pages whose header floats over a dark hero pad the hero by the header's real height.
  const headerWrap = document.querySelector('.header-wrapper');
  if (headerWrap && document.body.classList.contains('header-overlay') && 'ResizeObserver' in window) {
    let lastH = -1;
    new ResizeObserver((entries) => {
      const box = entries[0] && entries[0].borderBoxSize && entries[0].borderBoxSize[0];
      const h = Math.round(box ? box.blockSize : headerWrap.offsetHeight);
      if (h !== lastH) { lastH = h; document.documentElement.style.setProperty('--header-h', `${h}px`); }
    }).observe(headerWrap);
  }

  /* ---------- Shared keyboard focus trap for modal dialogs ---------- */
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
  const trapFocus = (container, e) => {
    if (e.key !== 'Tab' || !container) return;
    const list = Array.from(container.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null && !el.closest('[hidden]'));
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  };

  /* ---------- Desktop header dropdown menus ---------- */
  const closeNavDropdowns = (except) => {
    document.querySelectorAll('[data-nav-dropdown].is-open').forEach((li) => {
      if (li === except) return;
      li.classList.remove('is-open');
      const btn = li.querySelector('[data-nav-toggle]');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  };
  document.addEventListener('click', (e) => {
    const toggle = e.target.closest && e.target.closest('[data-nav-toggle]');
    if (toggle) {
      const li = toggle.closest('[data-nav-dropdown]');
      const opening = !li.classList.contains('is-open');
      closeNavDropdowns(li);
      li.classList.toggle('is-open', opening);
      toggle.setAttribute('aria-expanded', String(opening));
      return;
    }
    if (!e.target.closest || !e.target.closest('[data-nav-dropdown]')) closeNavDropdowns();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeNavDropdowns();
  });

  /* ---------- Mobile menu ---------- */
  const menu = document.querySelector('[data-menu]');
  const openBtn = document.querySelector('[data-menu-open]');
  if (menu && openBtn) {
    // The header's frosted-glass blur (backdrop-filter) would trap this full-screen menu inside the
    // header bar, so it lives directly under <body>.
    if (menu.parentElement !== document.body) document.body.appendChild(menu);
    const closeBtn = menu.querySelector('[data-menu-close]');
    const panel = menu.querySelector('.mobile-menu__panel') || menu;
    const open = () => {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-open'));
      document.body.classList.add('menu-open');
      openBtn.setAttribute('aria-expanded', 'true');
      closeBtn && closeBtn.focus();
    };
    const close = () => {
      menu.classList.remove('is-open');
      document.body.classList.remove('menu-open');
      openBtn.setAttribute('aria-expanded', 'false');
      setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 450);
      openBtn.focus();
    };
    openBtn.addEventListener('click', open);
    closeBtn && closeBtn.addEventListener('click', close);
    menu.addEventListener('click', (e) => { if (e.target === menu) close(); });
    document.addEventListener('keydown', (e) => {
      if (!menu.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      else trapFocus(panel, e);
    });
  }

  /* ---------- Countdown ---------- */
  document.querySelectorAll('[data-countdown]').forEach((el) => {
    // The date is set in India time: unless it names its own time zone, read it as IST (+05:30), not the visitor's.
    let when = el.dataset.countdown.trim().replace(' ', 'T');
    if (/^\d{4}-\d{2}-\d{2}$/.test(when)) when += 'T00:00:00';
    if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(when.slice(10))) when += '+05:30';
    const target = new Date(when);
    if (isNaN(target)) { el.hidden = true; return; }
    const units = {};
    el.querySelectorAll('[data-unit]').forEach((u) => { units[u.dataset.unit] = u; });
    const label = el.querySelector('[data-countdown-label]');
    const pad = (n) => String(n).padStart(2, '0');
    // Each digit rolls over on its own, like an odometer drum: the old digit tips up and away while the
    // new one rolls in from below. Only digits that actually change move. Screen readers get the plain number.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = (u, val) => {
      if (u.dataset.val === val) return;
      const first = u.dataset.val === undefined;
      const cells = u.querySelectorAll('.cd-digit');
      if (first || cells.length !== val.length) { // first paint, or the day count gained/lost a digit
        u.textContent = '';
        const sr = document.createElement('span'); sr.className = 'visually-hidden'; u.appendChild(sr);
        for (const ch of val) {
          const cell = document.createElement('span'); cell.className = 'cd-digit'; cell.setAttribute('aria-hidden', 'true');
          const d = document.createElement('span'); d.className = 'cd-d'; d.textContent = ch;
          cell.appendChild(d); u.appendChild(cell);
        }
      } else {
        cells.forEach((cell, i) => {
          const cur = cell.querySelector('.cd-d:not(.is-out)');
          if (!cur || cur.textContent === val[i]) return;
          cell.querySelectorAll('.is-out').forEach((o) => o.remove()); // never stack more than one leaving digit
          const d = document.createElement('span'); d.className = 'cd-d'; d.textContent = val[i];
          if (still || document.hidden) { cur.remove(); cell.appendChild(d); return; }
          cur.classList.remove('is-in'); cur.classList.add('is-out');
          d.classList.add('is-in'); cell.appendChild(d);
          const drop = () => cur.remove();
          cur.addEventListener('animationend', drop, { once: true });
          setTimeout(drop, 900);
        });
      }
      u.firstChild.textContent = val;
      u.dataset.val = val;
    };
    let timer;
    const tick = () => {
      const diff = target - new Date();
      if (diff <= 0) {
        el.classList.add('is-done');
        if (label) label.textContent = el.dataset.done;
        clearInterval(timer);
        return;
      }
      const s = Math.floor(diff / 1000);
      units.days && show(units.days, pad(Math.floor(s / 86400)));
      units.hours && show(units.hours, pad(Math.floor((s % 86400) / 3600)));
      units.minutes && show(units.minutes, pad(Math.floor((s % 3600) / 60)));
      units.seconds && show(units.seconds, pad(s % 60));
    };
    tick();
    timer = setInterval(tick, 1000);
  });

  /* ---------- Carousel (native scroll-snap + arrows/dots) ---------- */
  const initCarousel = (section) => {
    const track = section.querySelector('[data-carousel-track]');
    if (!track || track.dataset.ready) return;
    track.dataset.ready = 'true';
    const slides = Array.from(track.children);
    const prev = section.querySelector('[data-carousel-prev]');
    const next = section.querySelector('[data-carousel-next]');
    const dots = Array.from(section.querySelectorAll('[data-carousel-dots] button'));

    const step = () => (slides[1] ? slides[1].offsetLeft - slides[0].offsetLeft : track.clientWidth);
    const goTo = (i) => track.scrollTo({ left: slides[i].offsetLeft - slides[0].offsetLeft, behavior: 'smooth' });

    const edgePrev = section.querySelector('[data-carousel-edge="prev"]');
    const edgeNext = section.querySelector('[data-carousel-edge="next"]');
    const box = track.parentElement;

    const sync = () => {
      const left = track.scrollLeft;
      const max = track.scrollWidth - track.clientWidth - 2;
      const s = step() || 1;
      const index = Math.round(left / s);
      const active = left >= max ? slides.length - 1 : Math.min(index, slides.length - 1);
      const atStart = left <= 2;
      const atEnd = left >= max;
      dots.forEach((d, i) => {
        d.classList.toggle('is-active', i === active);
        d.setAttribute('aria-current', i === active ? 'true' : 'false');
      });
      if (prev) prev.disabled = atStart;
      if (next) next.disabled = atEnd;
      if (edgePrev) edgePrev.disabled = atStart;
      if (edgeNext) edgeNext.disabled = atEnd;
    };

    prev && prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    next && next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    dots.forEach((d, i) => d.addEventListener('click', () => goTo(i)));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); track.scrollBy({ left: step(), behavior: 'smooth' }); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: -step(), behavior: 'smooth' }); }
    });
    // Desktop edge buttons: shown when the mouse is near an edge and there is more to scroll that way.
    let boxRect = null, reach = 180;
    const measureEdge = () => {
      boxRect = box.getBoundingClientRect();
      reach = (parseFloat(getComputedStyle(track).paddingLeft) || 40) + 140;
    };
    if (edgePrev && edgeNext) {
      edgePrev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
      edgeNext.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
      box.addEventListener('pointerenter', measureEdge, { passive: true });
      box.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        if (!boxRect) measureEdge();
        edgePrev.classList.toggle('is-near', e.clientX - boxRect.left < reach);
        edgeNext.classList.toggle('is-near', boxRect.right - e.clientX < reach);
      }, { passive: true });
      box.addEventListener('pointerleave', () => { boxRect = null; edgePrev.classList.remove('is-near'); edgeNext.classList.remove('is-near'); });
    }

    let syncRaf = 0;
    const queueSync = () => { if (!syncRaf) syncRaf = requestAnimationFrame(() => { syncRaf = 0; sync(); }); };
    track.addEventListener('scroll', queueSync, { passive: true });
    window.addEventListener('resize', () => { boxRect = null; queueSync(); }, { passive: true });
    queueSync();
  };

  /* ---------- Gliding grid: when results change, cards that stay slide to their new places (FLIP) ----------
     capture() remembers where each product card is; play() runs after the DOM swap: cards still shown glide
     from their old spot, and the set of cards that glided is returned (new ones animate in elsewhere). */
  const gridFlip = (root) => {
    const calmNow = !('animate' in Element.prototype) || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const keyOf = (li) => { const a = li.querySelector('a[href*="/products/"]'); return a ? a.getAttribute('href').split('?')[0] : null; };
    const before = new Map();
    if (!calmNow && root) root.querySelectorAll('.product-grid > li').forEach((li) => { const k = keyOf(li); if (k && !before.has(k)) before.set(k, li.getBoundingClientRect()); });
    return () => {
      const glided = new Set();
      if (calmNow || !before.size) return glided;
      root.querySelectorAll('.product-grid > li').forEach((li) => {
        const k = keyOf(li), r0 = k && before.get(k);
        if (!r0) return;
        before.delete(k);
        const r = li.getBoundingClientRect();
        const dx = r0.left - r.left, dy = r0.top - r.top;
        glided.add(li);
        if ((Math.abs(dx) < 1 && Math.abs(dy) < 1) || Math.abs(dy) > window.innerHeight * 1.5) return;
        li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.2, .75, .2, 1)' });
      });
      return glided;
    };
  };

  /* ---------- Catalogue facets: filters, sort, drawer ---------- */
  const desktop = window.matchMedia('(min-width: 990px)');

  const setLoading = (on) => {
    const root = document.querySelector('[data-results-root]');
    root && root.classList.toggle('is-loading', on);
  };

  // Replace the results area (filters, grid, pagination) with freshly rendered HTML
  const swapResults = (html, url) => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const fresh = doc.querySelector('[data-results]');
    const results = document.querySelector('[data-results]');
    if (!fresh || !results) throw new Error('missing results');
    const play = gridFlip(results);
    results.innerHTML = fresh.innerHTML;
    results.dataset.results = fresh.dataset.results;
    const freshTitle = doc.querySelector('[data-results-title]');
    const title = document.querySelector('[data-results-title]');
    if (freshTitle && title) title.textContent = freshTitle.textContent.trim();
    const intro = document.querySelector('.catalogue__intro');
    if (intro) {
      const freshIntro = doc.querySelector('.catalogue__intro');
      intro.hidden = !freshIntro;
      if (freshIntro) intro.innerHTML = freshIntro.innerHTML;
    }
    history.replaceState({}, '', url);
    // cards that stay glide to their new place; newly shown ones rise in
    const glided = play();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      Array.from(results.querySelectorAll('.product-grid > li')).filter((li) => !glided.has(li)).slice(0, 12).forEach((el, i) => {
        el.style.setProperty('--i', i);
        el.classList.add('search-in');
        el.addEventListener('animationend', () => { el.classList.remove('search-in'); el.style.removeProperty('--i'); }, { once: true });
      });
    }
    initFacets(results);
    if (typeof syncWishlist === 'function') syncWishlist();
  };

  // Readiness belongs to nodes, not serialized HTML restored after a search.
  const facetHandlers = new WeakMap();
  const connectedFacets = () => document.querySelectorAll('[data-facets]');
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') connectedFacets().forEach((node) => facetHandlers.get(node)?.close());
  });
  document.addEventListener('click', (e) => {
    if (desktop.matches && !e.target.closest('[data-facet]')) {
      connectedFacets().forEach((node) => facetHandlers.get(node)?.closeDropdowns());
    }
  });

  const initFacets = (root = document) => {
    root.querySelectorAll('[data-facets]').forEach((facets) => {
      if (facetHandlers.has(facets)) return;
      const sectionId = facets.dataset.sectionId;
      const form = facets.querySelector('[data-facets-form]');
      const drawer = facets.querySelector('[data-facets-drawer]');
      const openBtn = facets.querySelector('[data-facets-open]');
      const closeBtn = facets.querySelector('[data-facets-close]');

      const openDrawer = () => {
        facets.classList.add('is-open'); document.body.classList.add('facets-open');
        openBtn && openBtn.setAttribute('aria-expanded', 'true');
        facets.querySelectorAll('[data-facet].is-active').forEach((d) => { d.open = true; });
        closeBtn && closeBtn.focus();
      };
      const closeDrawer = () => {
        facets.classList.remove('is-open'); document.body.classList.remove('facets-open');
        openBtn && openBtn.setAttribute('aria-expanded', 'false');
      };
      openBtn && openBtn.addEventListener('click', openDrawer);
      closeBtn && closeBtn.addEventListener('click', closeDrawer);
      facets.addEventListener('click', (e) => { if (e.target === facets) closeDrawer(); });
 

      // Desktop: only one dropdown open at a time, close on outside click
      const details = Array.from(facets.querySelectorAll('[data-facet]'));
      const closeDropdowns = (except) => { if (desktop.matches) details.forEach((d) => { if (d !== except) d.open = false; }); };
      details.forEach((d) => d.addEventListener('toggle', () => { if (d.open) closeDropdowns(d); }));
      facetHandlers.set(facets, { close: () => { closeDrawer(); closeDropdowns(); }, closeDropdowns });

      // Apply instantly on every screen size: ticking a box re-renders the results without a reload.
      // On phones the drawer stays open while the results update behind it.
      let timer;
      let lastApplied = urlFromForm(form);
      const apply = (delay) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!facets.isConnected) return;
          const url = urlFromForm(form);
          if (url === lastApplied) return;
          lastApplied = url;
          render(url);
        }, delay);
      };
      form.addEventListener('input', (e) => {
        if (e.target.name === 'sort_by') {
          const cur = facets.querySelector('[data-sort-current]');
          if (cur && e.target.dataset.sortLabel) cur.textContent = e.target.dataset.sortLabel;
          closeDropdowns();
        }
        apply(e.target.type === 'number' ? 800 : 0);
      });
      // Price boxes: also apply the moment the visitor leaves the box (no Enter needed).
      form.addEventListener('change', (e) => { if (e.target.type === 'number') apply(0); });
      form.addEventListener('submit', (e) => { e.preventDefault(); closeDrawer(); apply(0); });
      // Closing a dropdown applies anything still waiting (e.g. a half-typed price).
      details.forEach((d) => d.addEventListener('toggle', () => { if (!d.open) apply(0); }));
      facets.querySelectorAll('[data-facets-link]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); render(a.href); }));

      function urlFromForm(f) {
        const params = new URLSearchParams();
        new FormData(f).forEach((v, k) => { if (v !== '') params.append(k, v); });
        return `${f.getAttribute('action').split('?')[0]}?${params.toString()}`;
      }

      async function render(url) {
        const results = facets.closest('[data-results]');
        const sectionId = results ? results.dataset.results : facets.dataset.sectionId;
        const token = (facets._renderToken = (facets._renderToken || 0) + 1);
        setLoading(true);
        facets.classList.add('is-applying');
        try {
          const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}section_id=${encodeURIComponent(sectionId)}`);
          if (!res.ok) throw new Error(res.status);
          const html = await res.text();
          if (token !== facets._renderToken || !facets.isConnected) return; // a newer change is on its way
          // Read what's open *now* (the visitor may have clicked away while results loaded).
          const openNow = details.map((d) => d.open);
          const drawerOpen = facets.classList.contains('is-open');
          const body = facets.querySelector('.facets__body');
          const bodyScroll = body ? body.scrollTop : 0;
          swapResults(html, url);
          const fresh = document.querySelector('[data-results] [data-facets]');
          if (!fresh) return;
          const freshDetails = Array.from(fresh.querySelectorAll('[data-facet]'));
          openNow.forEach((open, i) => { if (open && freshDetails[i]) freshDetails[i].open = true; });
          if (drawerOpen && !desktop.matches) {
            fresh.classList.add('is-open', 'no-anim');
            document.body.classList.add('facets-open');
            const freshBody = fresh.querySelector('.facets__body');
            if (freshBody) freshBody.scrollTop = bodyScroll;
            const freshOpen = fresh.querySelector('[data-facets-open]');
            if (freshOpen) freshOpen.setAttribute('aria-expanded', 'true');
            requestAnimationFrame(() => requestAnimationFrame(() => fresh.classList.remove('no-anim')));
          } else {
            document.body.classList.remove('facets-open');
          }
        } catch (err) {
          if (facets.isConnected && token === facets._renderToken) window.location.href = url;
        } finally {
          if (token === facets._renderToken) { setLoading(false); facets.classList.remove('is-applying'); }
        }
      }
    });
  };
  initFacets();
  document.addEventListener('shopify:section:load', () => initFacets());

  /* ---------- Live search: instant, predictable filtering of the catalogue ----------
     The whole catalogue is loaded once (section "search-index") and filtered in the
     browser. Every word typed must match the start of a word in the product's title,
     type or tags, so each extra letter can only narrow the results, never reshuffle
     them. A trailing "s" is ignored (vases \u2192 vase). Order stays in catalogue order,
     with title matches first. */
  const normalizeText = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const stem = (t) => (t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
  const queryTokens = (q) => normalizeText(q).split(' ').filter(Boolean).map(stem);
  const matchesAll = (words, tokens) => tokens.every((t) => words.some((w) => w.startsWith(t)));

  // Internal test SKU remains unlisted; only the server compares the search phrase.
  const decorinTestProductId = '15507632652518';
  const decorinIsTestProduct = (item) =>
    String(item.id) === decorinTestProductId || item.handle === 'test-item-dev-only';
  const decorinTestLink = async (searchPath, query) => {
    if (!query || /\s/.test(query)) return null;
    const controller = window.AbortController ? new AbortController() : null;
    const deadline = setTimeout(() => controller?.abort(), 1400);
    try {
      const lookup = new URL(searchPath, window.location.origin);
      if (lookup.origin !== window.location.origin) return null;
      lookup.search = new URLSearchParams({ q: query, section_id: 'decorin-test-search' });
      const response = await fetch(lookup, {
        headers: { Accept: 'text/html' },
        signal: controller?.signal,
      });
      if (!response.ok) return null;
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
      const href = doc.querySelector('a[data-decorin-test-link]')?.getAttribute('href');
      if (!href || !href.startsWith('/') || href.startsWith('//')) return null;
      const target = new URL(href, window.location.origin);
      return target.origin === window.location.origin && /\/products\/test-item-dev-only\/?$/.test(target.pathname) ? target.href : null;
    } catch (_) {
      return null;
    } finally {
      clearTimeout(deadline);
    }
  };

  const initSearch = () => {
    const form = document.querySelector('[data-facets-search]');
    if (!form || form.dataset.ready) return;
    form.dataset.ready = 'true';
    const input = form.querySelector('[data-search-input]');
    const clear = form.querySelector('[data-search-clear]');
    const catalogue = form.dataset.catalogueUrl;
    const results = document.querySelector('[data-results]');
    const titleEl = document.querySelector('[data-results-title]');
    const introEl = document.querySelector('.catalogue__intro');
    const onSearchPage = window.location.pathname.startsWith(form.getAttribute('action'));
    if (!results) return; // plain form fallback (normal submit)

    const basePath = onSearchPage ? catalogue : window.location.pathname;
    const searchContext = () => {
      const current = new URL(window.location.href);
      const base = new URL(basePath, current.origin);
      base.search = current.search;
      base.searchParams.delete('q');
      base.searchParams.delete('section_id');
      if (onSearchPage) {
        base.searchParams.delete('type');
        base.searchParams.delete('options[prefix]');
      }
      const scope = new URL(catalogue, current.origin);
      for (const [name, value] of base.searchParams) {
        if (name.startsWith('filter.') || name === 'sort_by') scope.searchParams.append(name, value);
      }
      const constrained = scope.search !== '';
      if (constrained && !onSearchPage) scope.pathname = current.pathname;
      return { base, scope, constrained, sorted: scope.searchParams.has('sort_by') };
    };
    const localUrl = (url) => url.pathname + url.search + url.hash;
    let original = null;
    let renderToken = 0;
    const searchUrlFor = (terms) => {
      const url = searchContext().base;
      url.searchParams.delete('page');
      url.searchParams.set('q', terms);
      return localUrl(url);
    };
    const fill = (text, values) => String(text || '').replace(/\{(\w+)\}|%(\w+)%/g, (_, a, b) => values[a || b] ?? '');
    const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // Build the search index. Preferred source: the theme's search-index section (same cards as
    // the catalogue). Fallback: Shopify's public products.json feed, rendered with a simple card.
    const toItem = (el, i) => ({
      el, i,
      words: normalizeText(el.dataset.search || '').split(' '),
      titleWords: normalizeText(el.dataset.searchTitle || '').split(' '),
      available: el.dataset.available === 'false' ? 0 : 1,
    });
    const fromSection = async (scope) => {
      const url = new URL(scope);
      url.searchParams.set('section_id', 'search-index');
      const res = await fetch(url, { headers: { Accept: 'text/html' } });
      if (!res.ok) throw new Error('search-index section: HTTP ' + res.status);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const index = doc.querySelector('[data-search-index]');
      if (!index) throw new Error('search-index section missing');
      return Array.from(index.querySelectorAll('[data-search-item]')).map(toItem);
    };
    const money = (value) => `\u20b9${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fromJson = async () => {
      const res = await fetch(`${catalogue}/products.json?limit=250`, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`products.json: HTTP ${res.status}`);
      const { products = [] } = await res.json();
      if (!products.length) throw new Error('products.json: no products');
      return products.filter((p) => !decorinIsTestProduct(p)).map((p, i) => {
        const v = (p.variants && p.variants[0]) || {};
        const img = p.images && p.images[0];
        const tags = Array.isArray(p.tags) ? p.tags.join(' ') : (p.tags || '');
        const li = document.createElement('li');
        li.dataset.searchTitle = (p.title || '').toLowerCase();
        li.dataset.available = String((p.variants || []).some((x) => x.available !== false));
        li.dataset.search = `${p.title || ''} ${p.product_type || ''} ${tags}`.toLowerCase();
        const compare = v.compare_at_price && Number(v.compare_at_price) > Number(v.price);
        li.innerHTML = `
          <div class="product-card"><a class="product-card__link" href="/products/${encodeURIComponent(p.handle)}">
            <div class="product-card__media">${img ? `<img class="product-card__img" loading="lazy" src="${img.src}${img.src.includes('?') ? '&' : '?'}width=600" alt="${escapeHtml(p.title || '')}">` : ''}</div>
            <div class="product-card__info">
              <h3 class="product-card__title">${escapeHtml(p.title || '')}</h3>
              <p class="product-card__price">${v.price ? money(v.price) : ''}${compare ? ` <s class="product-card__compare">${money(v.compare_at_price)}</s>` : ''}</p>
            </div>
          </a></div>`;
        return toItem(li, i);
      });
    };

    let cachedIndex;
    const loadIndex = ({ scope, constrained } = searchContext()) => {
      if (cachedIndex?.key === scope.href) return cachedIndex.promise;
      const entry = { key: scope.href };
      form.classList.add('is-searching');
      entry.promise = fromSection(scope)
        .catch((error) => { if (constrained) throw error; return fromJson(); })
        .finally(() => { if (cachedIndex === entry) form.classList.remove('is-searching'); });
      cachedIndex = entry;
      entry.promise.catch(() => { if (cachedIndex === entry) cachedIndex = null; });
      return entry.promise;
    };

    // Keep the search box anchored while results swap: the page never shrinks under the visitor mid-search,
    // and if the box would move, the scroll position follows it.
    const gridOffset = () => {
      const first = results.querySelector('.product-grid, .catalogue__empty');
      return first ? first.getBoundingClientRect().top - input.getBoundingClientRect().bottom : null;
    };
    // New results fade and rise in (first rows only); old ones dim while the next set is worked out.
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const animateIn = (glided) => {
      if (calm.matches) return;
      const empty = results.querySelector('.catalogue__empty');
      const items = empty ? [empty] : Array.from(results.querySelectorAll('.product-grid > li')).filter((li) => !(glided && glided.has(li))).slice(0, 12);
      items.forEach((el, i) => {
        el.style.setProperty('--i', i);
        el.classList.add('search-in');
        el.addEventListener('animationend', () => { el.classList.remove('search-in'); el.style.removeProperty('--i'); }, { once: true });
      });
    };
    let lastSig = null;
    const anchored = (swap) => {
      if (results._origOffset == null && !form.hasAttribute('data-has-results')) results._origOffset = gridOffset();
      const before = input.getBoundingClientRect().top;
      results.style.minHeight = Math.max(results.offsetHeight, Math.round(window.innerHeight * 0.75)) + 'px';
      const play = gridFlip(results);
      swap();
      results.classList.remove('is-pending');
      form.classList.remove('is-searching');
      // The results bar is a different height from the filter bar it replaces; pad it so the
      // product grid starts exactly where it did, instead of jumping on every keystroke.
      const bar = results.querySelector('.search-live__bar');
      if (bar && results._origOffset != null) {
        bar.style.marginBottom = '';
        const now = gridOffset();
        if (now != null) bar.style.marginBottom = Math.round(results._origOffset - now) + 'px';
      }
      const delta = input.getBoundingClientRect().top - before;
      if (Math.abs(delta) > 1) window.scrollBy(0, delta);
      animateIn(play()); // measured after the scroll fix, so cards glide from exactly where they were seen
      clearTimeout(results._releaseTimer);
      results._releaseTimer = setTimeout(() => { results.style.minHeight = ''; }, 1500);
    };
    const restore = () => {
      ++renderToken;
      clearTimeout(timer);
      lastSig = null;
      if (onSearchPage) { window.location.href = localUrl(searchContext().base); return; }
      if (original) {
        anchored(() => { results.innerHTML = original.html; });
        if (titleEl) titleEl.textContent = original.title;
        if (introEl) introEl.hidden = original.introHidden;
        history.replaceState({}, '', original.url);
        original = null;
        initFacets(results);
        syncWishlist();
      } else {
        results.classList.remove('is-pending');
        form.classList.remove('is-searching');
        history.replaceState({}, '', localUrl(searchContext().base));
      }
      form.removeAttribute('data-has-results');
    };

    const shopifySearch = (q) => {
      if (onSearchPage) return; // already on Shopify's search page: never reload into a loop
      const context = searchContext();
      const url = new URL(form.getAttribute('action'), window.location.origin);
      url.search = context.scope.search;
      url.searchParams.set('q', q);
      url.searchParams.set('type', 'product');
      url.searchParams.set('options[prefix]', 'last');
      window.location.href = localUrl(url);
    };
    const render = (q) => renderResults(q).catch((err) => {
      console.error('[DecorIn search] live search failed, using Shopify search:', err);
      if (q.trim()) shopifySearch(q.trim());
    });
    const renderResults = async (q) => {
      const tokens = queryTokens(q);
      if (!tokens.length) { restore(); return; }
      const current = ++renderToken;
      const context = searchContext();
      let index;
      try { index = await loadIndex(context); } catch (e) {
        if (current === renderToken && input.value === q) shopifySearch(q.trim());
        return;
      }
      if (current !== renderToken || input.value !== q) return;
      if (context.scope.href !== searchContext().scope.href) { render(q); return; }
      if (!onSearchPage && (!original || results.querySelector('[data-facets]'))) {
        original = {
          html: results.innerHTML,
          title: titleEl ? titleEl.textContent : '',
          introHidden: introEl ? introEl.hidden : true,
          url: localUrl(context.base),
        };
      }

      const hits = index.filter((item) => matchesAll(item.words, tokens));
      const inTitle = (item) => matchesAll(item.titleWords, tokens);
      if (!context.sorted) hits.sort((a, b) => (b.available - a.available) || (inTitle(b) - inTitle(a)) || (a.i - b.i));

      const terms = q.trim();
      // Preserve unchanged cards, but empty states must name the latest query.
      const sig = context.scope.href + '|' + (hits.length ? hits.map((h) => h.i).join(',') : 'empty:' + terms);
      if (sig === lastSig && results.querySelector('.search-live__bar')) {
        results.classList.remove('is-pending');
        form.classList.remove('is-searching');
        history.replaceState({}, '', searchUrlFor(terms));
        return;
      }
      lastSig = sig;
      const count = fill((hits.length === 1 ? (form.dataset.textOne || '{count} piece') : form.dataset.textOther) || '{count} pieces', { count: hits.length });
      let grid = null;
      if (titleEl) titleEl.textContent = fill(form.dataset.textTitle || 'Results for “{terms}”', { terms });
      document.body.classList.remove('facets-open');
      anchored(() => {
      results.innerHTML = `
        <div class="search-live__bar">
          <p class="facets__count" role="status">${escapeHtml(count)}</p>
          <button type="button" class="facets__reset" data-live-clear>${escapeHtml(form.dataset.textClear || 'Clear search')}</button>
        </div>
        ${hits.length
          ? '<ul class="product-grid" role="list"></ul>'
          : `<div class="catalogue__empty"><span aria-hidden="true">\u2726</span><p>${escapeHtml(fill(form.dataset.textEmpty, { terms }))}</p></div>`}`;
      grid = results.querySelector('.product-grid');
      if (grid) hits.forEach((item) => grid.appendChild(item.el.cloneNode(true)));
      });
      if (grid) { markImages(grid); syncWishlist(); }
      results.querySelector('[data-live-clear]').addEventListener('click', () => { input.value = ''; input.focus(); restore(); });

      form.setAttribute('data-has-results', '');
      history.replaceState({}, '', searchUrlFor(terms));
    };

    let timer;
    input.addEventListener('input', () => {
      ++renderToken;
      clearTimeout(timer);
      if (input.value.trim()) { results.classList.add('is-pending'); form.classList.add('is-searching'); }
      timer = setTimeout(() => render(input.value), 120);
    });
    input.addEventListener('focus', () => { loadIndex().catch(() => {}); }, { once: true }); // warm up
    let submitToken = 0;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearTimeout(timer);
      if (!window.matchMedia('(min-width: 990px)').matches) input.blur(); // reveal results on phones
      const value = input.value;
      const token = ++submitToken;
      const target = await decorinTestLink(form.getAttribute('action'), value.trim());
      if (token !== submitToken || input.value !== value) return;
      if (target) { window.location.assign(target); return; }
      render(value);
    });
    clear && clear.addEventListener('click', () => {
      input.value = '';
      input.focus();
      clearTimeout(timer);
      restore();
    });

    // Deep links: /collections/all?q=vase and the header search icon (#search)
    const params = new URLSearchParams(window.location.search);
    if (!onSearchPage && params.get('q')) { input.value = params.get('q'); render(input.value); }
    // Shopify's search page found nothing (it needs whole words): fall back to the theme's live search.
    else if (onSearchPage && params.get('q') && !document.querySelector('[data-results] .product-card, [data-results] [data-decorin-test-link]')) { input.value = params.get('q'); render(input.value); }
    if (window.location.hash === '#search') { input.focus({ preventScroll: false }); }
  };
  initSearch();

  // Use Shopify line keys, not mutable row positions. Each row has its own debounce;
  // the cart (including its drawer) has one write lane so older HTML cannot win a race.
  const cartQuantity = (() => {
    const pending = new Map();
    let lane = Promise.resolve();
    const schedule = (key, value, send, delay = 600) => {
      if (!key) return;
      const previous = pending.get(key);
      if (previous) clearTimeout(previous.timer);
      const quantity = Number(value);
      if (String(value).trim() === '' || !Number.isSafeInteger(quantity) || quantity < 0) {
        pending.delete(key);
        return;
      }
      const edit = { quantity, timer: null };
      pending.set(key, edit);
      edit.timer = setTimeout(() => {
        lane = lane.then(async () => {
          if (pending.get(key) !== edit) return;
          pending.delete(key);
          await send(key, quantity);
        }).catch((error) => { console.error('[DecorIn cart] quantity update failed:', error); });
      }, delay);
    };
    const find = (root, key) => Array.from(root.querySelectorAll('[data-cart-key]'))
      .find((row) => row.dataset.cartKey === key);
    const prepare = (root) => {
      root.querySelectorAll('[data-cart-key]').forEach((row) => {
        const box = row.querySelector('[data-qty-input], [data-drawer-qty-input]');
        const edit = pending.get(row.dataset.cartKey);
        if (box && edit) box.value = edit.quantity;
      });
    };
    const revert = (root, key) => {
      if (pending.has(key)) return;
      const box = find(root, key)?.querySelector('[data-qty-input], [data-drawer-qty-input]');
      if (box) box.value = box.defaultValue;
    };
    return { schedule, find, prepare, revert };
  })();

  /* ---------- Cart page: quantity steppers & remove without reloading ---------- */
  const initCart = () => {
    const section = document.querySelector('[data-cart-section]');
    if (!section || section.dataset.ready) return;
    section.dataset.ready = 'true';
    const sectionId = section.dataset.cartSection;
    const changeUrl = `${section.dataset.changeUrl}.js`;

    const showError = (msg) => {
      const el = section.querySelector('[data-cart-error]');
      if (el) { el.textContent = msg; el.hidden = false; }
    };

    const update = async (key, quantity) => {
      const form = section.querySelector('.cart-layout');
      const item = cartQuantity.find(section, key);
      const removed = quantity === 0 ? lineInfo(item) : null;
      form && form.classList.add('is-loading');
      try {
        const res = await fetch(changeUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ id: key, quantity, sections: [sectionId], sections_url: window.location.pathname }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.description || data.message || '');
        const html = data.sections && data.sections[sectionId];
        if (removed && item && html && !reduceMotion()) {
          // Same soft exit as the wishlist: fade and shrink, then the rows below glide up.
          item.style.height = item.offsetHeight + 'px';
          void item.offsetHeight;
          item.classList.add('is-removing');
          item.style.height = '0px';
          await new Promise((r) => setTimeout(r, 340));
        }
        if (!drawCart(html)) await refreshCartPage();
        document.querySelectorAll('.cart-count').forEach((el) => {
          el.textContent = data.item_count;
          el.hidden = data.item_count === 0;
        });
        if (removed) showUndo(removed, section);
      } catch (err) {
        cartQuantity.revert(section, key);
        showError(err.message || section.dataset.errorText || 'Something went wrong.');
      } finally {
        form && form.classList.remove('is-loading');
      }
    };

    let cartDrawRevision = 0;
    const drawCart = (html) => {
      if (!html) return false;
      const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-cart-section]');
      if (!fresh) return false;
      // Keep a failed edit visible even when a different pending row succeeds.
      const previousError = section.querySelector('[data-cart-error]:not([hidden])')?.textContent;
      ++cartDrawRevision;
      section.innerHTML = fresh.innerHTML;
      cartQuantity.prepare(section);
      if (previousError) showError(previousError);
      document.dispatchEvent(new CustomEvent('decorin:cart-updated'));
      return true;
    };

    const refreshCartPage = async () => {
      const revision = cartDrawRevision;
      const res = await fetch(window.location.pathname + '?sections=' + sectionId, { headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (revision !== cartDrawRevision) return;
      if (!res.ok || !drawCart(data[sectionId])) throw new Error(section.dataset.errorText);
    };

    section.addEventListener('click', (e) => {
      const step = e.target.closest('[data-qty-change]');
      const remove = e.target.closest('[data-cart-remove]');
      const item = e.target.closest('[data-cart-line]');
      if (!item) return;
      const key = item.dataset.cartKey;
      if (step) {
        const input = item.querySelector('[data-qty-input]');
        const next = Math.max(0, Number(input.value || 0) + Number(step.dataset.qtyChange));
        input.value = next;
        cartQuantity.schedule(key, next, update, 0);
      } else if (remove) {
        e.preventDefault();
        cartQuantity.schedule(key, 0, update, 0);
      }
    });

    section.addEventListener('input', (e) => {
      if (!e.target.matches('[data-qty-input]')) return;
      const key = e.target.closest('[data-cart-line]')?.dataset.cartKey;
      cartQuantity.schedule(key, e.target.value, update);
    });
    // "Undo" put a removed line back: redraw without losing other pending edits.
    section.addEventListener('decorin:cart-restored', () => refreshCartPage().catch((error) => showError(error.message || section.dataset.errorText)));
    // Enter updates the edited line immediately, without submitting to checkout.
    section.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !e.target.matches('[data-qty-input]')) return;
      e.preventDefault();
      const key = e.target.closest('[data-cart-line]')?.dataset.cartKey;
      cartQuantity.schedule(key, e.target.value, update, 0);
      e.target.blur();
    });
  };
  initCart();

  /* ---------- UPI payment page: QR + copy UPI ID ---------- */
  const initUpi = () => {
    const box = document.querySelector('[data-upi-qr]');
    if (box && !box.dataset.ready) {
      const draw = () => {
        if (typeof window.qrcode !== 'function') return false;
        const qr = window.qrcode(0, 'M');
        qr.addData(box.dataset.upi);
        qr.make();
        box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
        box.dataset.ready = 'true';
        return true;
      };
      if (!draw()) window.addEventListener('load', draw, { once: true });
    }
    // Save the payment reference on the cart so it carries over to the Shopify order later
    const pay = document.querySelector('[data-upi-checkout][data-ref]');
    if (pay && pay.dataset.ref && pay.dataset.cartUpdateUrl) {
      fetch(`${pay.dataset.cartUpdateUrl}.js`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ attributes: { 'Payment reference': pay.dataset.ref, 'Payment amount': pay.dataset.amount, 'Payment method': 'UPI QR' } }),
      }).catch(() => {});
    }
    document.querySelectorAll('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(btn.dataset.copy); } catch (e) { return; }
      const label = btn.querySelector('.pay__copy-label');
      if (!label) return;
      const original = label.textContent;
      label.textContent = btn.dataset.copied;
      setTimeout(() => { label.textContent = original; }, 1600);
    }));
  };
  initUpi();

  // ---------- Product reviews (stored as blog comments) ----------
  // Approved reviews are comments on one blog post. The theme reads them from
  // that post via the Section Rendering API (sections/review-data.liquid).
  const RETURN_KEY = 'decorin:reviewReturn';
  const REVIEWS_DEBUG = /[?&]reviews_debug/.test(location.search);
  const rlog = (...a) => console.info('[DecorIn reviews]', ...a);
  // After a review is sent Shopify shows the reviews blog post; send the shopper back.
  if (document.body.classList.contains('template-article')) {
    let saved = null;
    for (const store of [() => sessionStorage, () => localStorage]) {
      try { saved = saved || store().getItem(RETURN_KEY); store().removeItem(RETURN_KEY); } catch (e) { /* storage blocked */ }
    }
    let path = '';
    try { const v = JSON.parse(saved || 'null'); if (v && Date.now() - v.t < 15 * 60 * 1000) path = v.path; } catch (e) { path = saved || ''; }
    if (!path) { try { const ref = new URL(document.referrer); if (ref.origin === location.origin && ref.pathname.includes('/products/')) path = ref.pathname; } catch (e) { /* no referrer */ } }
    const errors = document.querySelector('[data-comment-errors]');
    if (path && path.startsWith('/') && !errors) {
      const url = new URL(path, location.origin);
      url.searchParams.set('review', 'thanks');
      url.hash = 'reviews';
      location.replace(url.toString());
    } else if (path && errors) {
      const link = document.createElement('a');
      link.href = `${path}#reviews`; link.className = 'button button--dark'; link.textContent = '\u2190 Back to the product';
      errors.after(link);
    }
  }

  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6l2.83 6.08 6.67.78-4.93 4.56 1.32 6.58L12 17.3l-5.89 3.3 1.32-6.58L2.5 9.46l6.67-.78L12 2.6z"/></svg>';
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Centre the score digits in their tile exactly, in every browser. Fonts place digits differently
  // inside their line box, so measure instead of guessing: the real baseline comes from a zero-size
  // marker in the text, the digits' ink height from the same font drawn on a canvas.
  const centerDigits = (el) => {
    if (!el) return;
    const tile = el.closest('.reviews__avg');
    const measure = () => {
      if (!el.isConnected) return;
      el.style.transform = '';
      const cs = getComputedStyle(el);
      const ctx = document.createElement('canvas').getContext('2d');
      if (!ctx) return;
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const m = ctx.measureText(el.textContent);
      if (!m.actualBoundingBoxAscent) return;
      const mark = document.createElement('i');
      mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      el.appendChild(mark);
      const baseline = mark.getBoundingClientRect().top;
      mark.remove();
      const t = tile.getBoundingClientRect();
      const inkMid = baseline - (m.actualBoundingBoxAscent - (m.actualBoundingBoxDescent || 0)) / 2;
      el.style.transform = `translateY(${(t.top + t.height / 2 - inkMid).toFixed(2)}px)`;
      tile.classList.add('is-measured');
    };
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  };
  const starsHtml = (percent, label, size) => `<span class="stars stars--${size}" role="img" aria-label="${esc(label)}"><span class="stars__base">${STAR.repeat(5)}</span><span class="stars__fill" style="width:${Math.max(0, Math.min(100, percent))}%">${STAR.repeat(5)}</span></span>`;
  const plural = (pair, n) => { const [one, other] = String(pair).split('|'); return (n === 1 ? one : (other || one)).replace('{n}', n); };
  const TAG_RE = /^\s*\[\[([^|\]]+)\|([1-5])(?:\|([^\]]*))?\]\]\s*/;

  const htmlToText = (html) => {
    const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    doc.querySelectorAll('p').forEach((p) => p.append('\n\n'));
    return doc.body.textContent.replace(/\n{3,}/g, '\n\n').trim();
  };

  let reviewStore = null;
  const loadReviews = () => {
    if (reviewStore) return reviewStore;
    const base = document.body.dataset.reviewsUrl;
    reviewStore = (async () => {
      if (!base) throw new Error('no reviews url');
      const cacheKey = `decorin:reviews:${base}`;
      try {
        const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
        if (cached && Date.now() - cached.t < 30000 && !REVIEWS_DEBUG && !document.querySelector('[data-reviews]')) return cached.v;
      } catch (e) { /* ignore */ }
      const out = { ok: false, enabled: false, moderated: true, action: `${base}/comments`, reviews: [] };
      for (let page = 1; page <= 10; page++) {
        const url = `${base}?section_id=review-data&page=${page}&t=${Math.floor(Date.now() / 15000)}`;
        const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
        rlog('GET', url, res.status);
        if (!res.ok) { out.reason = `HTTP ${res.status} for ${base} (does the blog post exist and is it visible?)`; break; }
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const node = doc.querySelector('[data-review-data]');
        if (!node) { out.reason = 'review-data section missing from response'; break; }
        const data = JSON.parse(node.textContent);
        if (!data.ok) { out.reason = data.reason || 'not ok'; break; }
        Object.assign(out, { ok: true, enabled: data.enabled, moderated: data.moderated, action: data.action || out.action });
        for (const c of data.comments || []) {
          const text = htmlToText(c.c);
          const m = text.match(TAG_RE);
          if (!m) continue;
          out.reviews.push({ handle: m[1].trim(), rating: Number(m[2]), title: (m[3] || '').trim(), body: text.slice(m[0].length).trim(), author: c.a, date: c.d });
        }
        if (!data.next) break;
      }
      rlog('loaded', out);
      if (out.ok) { try { sessionStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), v: out })); } catch (e) { /* ignore */ } }
      return out;
    })();
    return reviewStore;
  };
  const statsFor = (data, handle) => {
    const list = data.reviews.filter((r) => r.handle === handle);
    const total = list.reduce((a, r) => a + r.rating, 0);
    return { list, count: list.length, avg: list.length ? Math.round((total / list.length) * 10) / 10 : 0, percent: list.length ? (total / list.length) * 20 : 0 };
  };

  const paintRatings = (data) => {
    document.querySelectorAll('[data-rating-chip]').forEach((el) => {
      const s = statsFor(data, el.dataset.ratingChip);
      if (!s.count) { el.hidden = true; return; }
      el.innerHTML = `${starsHtml(s.percent, `${s.avg} / 5`, 'xs')}<span class="rating-chip__count">(${s.count})</span>`;
      el.hidden = false;
    });
    document.querySelectorAll('[data-rating-inline]').forEach((el) => {
      const s = statsFor(data, el.dataset.ratingInline);
      const label = (el.dataset.textStars || '{n} out of 5 stars').replace('{n}', s.avg);
      if (s.count) {
        el.classList.remove('rating-inline--empty');
        el.innerHTML = `${starsHtml(s.percent, label, 'sm')}<span class="rating-inline__avg">${s.avg}</span><span class="rating-inline__count">${esc(plural(el.dataset.textCounts || '{n} review|{n} reviews', s.count))}</span>`;
        el.hidden = false;
      } else if (data.enabled) {
        el.classList.add('rating-inline--empty');
        el.innerHTML = `${starsHtml(0, '', 'sm')}<span class="rating-inline__count">${esc(el.dataset.textFirst || 'Be the first to review')}</span>`;
        el.hidden = false;
      }
    });
  };

  const initReviews = (root, data) => {
    if (!root || root.dataset.ready) return;
    root.dataset.ready = 'true';
    const text = (k, d) => root.dataset[k] || d;
    const debug = root.querySelector('[data-review-debug]');
    const design = root.dataset.designMode === 'true';
    if (!data.ok) {
      if (design || REVIEWS_DEBUG) { root.hidden = false; root.querySelector('[data-review-layout]').hidden = true; root.querySelector('[data-review-setup]').hidden = false; }
      if (REVIEWS_DEBUG && debug) { debug.hidden = false; debug.textContent = `Reviews not loaded: ${data.reason || 'unknown'}`; }
      return;
    }
    const s = statsFor(data, root.dataset.handle);
    if (!s.count && !data.enabled) { if (REVIEWS_DEBUG && debug) { root.hidden = false; debug.hidden = false; debug.textContent = 'Blog post found but comments are disabled and there are no reviews.'; } return; }
    root.hidden = false;
    if (REVIEWS_DEBUG && debug) { debug.hidden = false; debug.textContent = `Reviews OK: ${data.reviews.length} approved in total, ${s.count} for this product. Comments ${data.enabled ? 'enabled' : 'disabled'}${data.moderated ? ', moderated' : ''}.`; }

    // Summary card (only shown when there is at least one review — avoids duplicate empty states)
    const summary = root.querySelector('[data-review-summary]');
    const summaryCard = root.querySelector('[data-review-summary-card]') || summary.closest('.reviews__summary');
    const layout = root.querySelector('[data-review-layout]');
    if (s.count) {
      if (summaryCard) summaryCard.hidden = false;
      if (layout) layout.classList.remove('reviews__layout--empty');
      const bars = [5, 4, 3, 2, 1].map((n) => {
        const c = s.list.filter((r) => r.rating === n).length;
        return `<li class="reviews__bar"><span class="reviews__bar-label">${n}\u2605</span><span class="reviews__bar-track"><span style="width:${Math.round((c / s.count) * 100)}%"></span></span><span class="reviews__bar-num">${c}</span></li>`;
      }).join('');
      summary.innerHTML = `<div class="reviews__score"><p class="reviews__avg" aria-hidden="true"><span>${Number(s.avg).toFixed(1)}</span></p><div class="reviews__score-meta">${starsHtml(s.percent, text('textStars', '{n} out of 5 stars').replace('{n}', s.avg), 'lg')}<p class="reviews__based">${esc(plural(text('textBased', 'Based on {n} review|Based on {n} reviews'), s.count))}</p></div></div><ul class="reviews__bars" role="list">${bars}</ul>`;
      centerDigits(summary.querySelector('.reviews__avg > span'));
    } else {
      if (summaryCard) summaryCard.hidden = true;
      if (layout) layout.classList.add('reviews__layout--empty');
      summary.innerHTML = '';
    }

    // List
    const perPage = Number(root.dataset.perPage) || 6;
    const list = root.querySelector('[data-review-list]');
    const fmt = (d) => { const dt = new Date(`${d}T00:00:00`); return isNaN(dt) ? d : dt.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }); };
    list.innerHTML = s.list.map((r, i) => `
      <li class="review${i >= perPage ? ' is-collapsed' : ''}">
        <div class="review__top">${starsHtml(r.rating * 20, text('textStars', '{n} out of 5 stars').replace('{n}', r.rating), 'sm')}<time class="review__date" datetime="${esc(r.date)}">${esc(fmt(r.date))}</time></div>
        ${r.title ? `<h3 class="review__title">${esc(r.title)}</h3>` : ''}
        <div class="review__body">${r.body.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>
        <p class="review__author"><span class="review__avatar" aria-hidden="true">${esc((r.author || '?').trim().charAt(0).toUpperCase())}</span><span>${esc(r.author)}</span></p>
      </li>`).join('');
    root.querySelector('[data-review-empty]').hidden = s.count > 0;
    const more = root.querySelector('[data-review-more]');
    if (s.count > perPage) {
      more.textContent = text('textShowAll', 'Show all {n} reviews').replace('{n}', s.count);
      more.hidden = false;
      more.addEventListener('click', () => { list.querySelectorAll('.is-collapsed').forEach((r) => r.classList.remove('is-collapsed')); more.hidden = true; });
    }

    // Form
    const panel = root.querySelector('[data-review-panel]');
    const openBtn = root.querySelector('[data-review-open]');
    const form = root.querySelector('[data-review-form]');
    const thanks = root.querySelector('[data-review-thanks]');
    const showThanks = () => {
      panel.hidden = true;
      openBtn.hidden = true; openBtn.setAttribute('aria-expanded', 'false');
      thanks.querySelector('p').textContent = text('textThanks', 'Thank you!');
      thanks.hidden = false;
    };
    if (new URLSearchParams(location.search).get('review') === 'thanks') {
      showThanks();
      const url = new URL(location.href); url.searchParams.delete('review');
      history.replaceState(null, '', url.toString());
    }
    if (!data.enabled) return;
    root.querySelector('[data-review-note]').textContent = data.moderated ? text('textModerated', '') : text('textPublic', '');
    if (thanks.hidden) openBtn.hidden = false;
    openBtn.addEventListener('click', () => {
      const open = panel.hidden;
      panel.hidden = !open;
      openBtn.setAttribute('aria-expanded', String(open));
      if (open) {
        panel.classList.remove('is-entering'); void panel.offsetWidth; panel.classList.add('is-entering');
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
    // Cancel: close the form (what was typed is kept) and return to the "Write a review" button.
    const cancelBtn = root.querySelector('[data-review-cancel]');
    if (cancelBtn) cancelBtn.addEventListener('click', () => {
      panel.hidden = true;
      openBtn.setAttribute('aria-expanded', 'false');
      openBtn.focus({ preventScroll: true });
      openBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    const hints = text('textHints', 'Poor|Fair|Good|Very good|Loved it').split('|');
    const hint = root.querySelector('[data-star-hint]');
    root.querySelectorAll('[data-review-rating]').forEach((r) => r.addEventListener('change', () => {
      hint.textContent = hints[Number(r.value) - 1] || ''; hint.classList.remove('is-error');
    }));

    const status = form.querySelector('[data-review-status]');
    const submit = form.querySelector('[data-review-submit]');
    const clean = (v) => String(v || '').replace(/[\[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
    // ---- Validation: every field is checked before anything can be sent ----
    const fields = {
      name: form.querySelector('[data-review-name]'),
      phone: form.querySelector('[data-review-phone]'),
      body: form.querySelector('[data-review-body]'),
    };
    const phoneDigits = () => {
      let d = fields.phone.value.replace(/\D/g, '');
      if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
      if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
      return d;
    };
    const rating = () => {
      const r = form.querySelector('[data-review-rating]:checked');
      const n = r ? Number(r.value) : 0;
      return n >= 1 && n <= 5 ? n : 0;
    };
    const problems = () => {
      const out = [];
      if (!rating()) out.push('rating');
      if (fields.name.value.trim().length < 2) out.push('name');
      if (!/^[6-9]\d{9}$/.test(phoneDigits())) out.push('phone');
      if (fields.body.value.trim().length < 10) out.push('body');
      return out;
    };
    const todo = form.querySelector('[data-review-todo]');
    const todoNames = text('textTodoItems', 'star rating|name|phone number|review').split('|');
    const ORDER = ['rating', 'name', 'phone', 'body'];
    let showErrors = false;
    const refresh = () => {
      const bad = problems();
      submit.setAttribute('aria-disabled', String(bad.length > 0));
      todo.textContent = bad.length ? text('textTodo', 'Still needed: {items}').replace('{items}', bad.map((k) => todoNames[ORDER.indexOf(k)]).join(', ')) : '';
      ORDER.forEach((k) => {
        const err = form.querySelector(`[data-error-for="${k}"]`);
        const on = showErrors && bad.includes(k);
        if (err) err.hidden = !on;
        const target = k === 'rating' ? form.querySelector('[data-star-input]') : fields[k];
        target.classList.toggle('is-invalid', on);
        if (k !== 'rating') target.setAttribute('aria-invalid', String(on));
      });
      return bad;
    };
    form.addEventListener('input', refresh);
    window.addEventListener('pageshow', (e) => { if (e.persisted) { sending = false; submit.textContent = submitLabel; clearTimeout(form._sendTimer); refresh(); } });
    form.addEventListener('change', refresh);
    refresh();

    // Capture phase on the document runs BEFORE any other submit listener on the form,
    // including Shopify's spam protection (CAPTCHA). Invalid reviews are stopped here;
    // valid ones continue as a normal form submit so Shopify can add its CAPTCHA token.
    let sending = false;
    const submitLabel = submit.textContent;
    const stop = (event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    document.addEventListener('submit', (event) => {
      if (event.target !== form) return;
      // Shopify's CAPTCHA re-submits the form after getting its token: let that through.
      if (sending) { rlog('re-submit after spam check'); return; }
      showErrors = true;
      const bad = refresh();
      if (bad.length) {
        stop(event);
        const first = bad[0];
        const starBox = form.querySelector('[data-star-input]');
        if (first === 'rating') {
          starBox.classList.remove('is-shaking'); void starBox.offsetWidth; starBox.classList.add('is-shaking');
          starBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          form.querySelector('[data-review-rating]').focus({ preventScroll: true });
        } else {
          fields[first].focus();
        }
        return;
      }
      const stars = rating();
      const email = `91${phoneDigits()}@example.com`;
      const handle = form.dataset.reviewForm;
      const title = clean(form.querySelector('[data-review-title]').value).slice(0, 80);
      const composed = `[[${handle}|${stars}|${title}]] ${fields.body.value.trim()}`;
      // Last safety net: never post anything that doesn't carry a 1-5 rating.
      if (!/^\[\[[^|\]]+\|[1-5]\|/.test(composed)) { stop(event); return; }
      form.querySelector('[data-review-composed]').value = composed;
      // Shopify comments need an email; the phone goes there so it stays private (only visible in admin).
      form.querySelector('[data-review-email]').value = email;
      if (form.hasAttribute('data-review-fallback')) {
        if (!data.action) { stop(event); return; }
        form.action = data.action;
        if (!form.querySelector('input[name="form_type"]')) form.insertAdjacentHTML('afterbegin', '<input type="hidden" name="form_type" value="new_comment"><input type="hidden" name="utf8" value="\u2713">');
      }
      // Shopify then shows the reviews blog post; the code at the top of this
      // block sends the shopper straight back here with a thank-you message.
      const back = JSON.stringify({ path: location.pathname, t: Date.now() });
      try { sessionStorage.setItem(RETURN_KEY, back); } catch (e) { /* ignore */ }
      try { localStorage.setItem(RETURN_KEY, back); } catch (e) { /* ignore */ }
      sending = true;
      status.hidden = true;
      setTimeout(() => {
        submit.textContent = text('textSending', 'Sending\u2026');
        submit.setAttribute('aria-disabled', 'true');
        // Not disabled: Shopify's CAPTCHA may re-click this button after getting its token.
      }, 0);
      rlog('review passed checks, submitting (Shopify spam check may run now)');
      // Never leave the shopper stuck: if the page hasn't moved on, re-enable the button.
      clearTimeout(form._sendTimer);
      form._sendTimer = setTimeout(() => {
        sending = false;
        submit.textContent = submitLabel;
        refresh();
        status.textContent = text('textError', 'Something went wrong. Please try again in a moment.');
        status.hidden = false;
      }, 30000);
      // Let the browser (and Shopify's CAPTCHA listener) carry on with the submit.
    }, true);
  };

  const bootReviews = () => {
    const needs = document.querySelector('[data-reviews], [data-rating-chip], [data-rating-inline]');
    if (!needs) return;
    loadReviews().then((data) => {
      paintRatings(data);
      document.querySelectorAll('[data-reviews]').forEach((r) => initReviews(r, data));
    }).catch((err) => {
      console.warn('[DecorIn reviews] could not load', err);
      document.querySelectorAll('[data-reviews]').forEach((r) => initReviews(r, { ok: false, reason: String(err) }));
    });
  };
  window.DecorInPaintRatings = () => { if (reviewStore) reviewStore.then(paintRatings).catch(() => {}); else bootReviews(); };
  bootReviews();
  document.addEventListener('shopify:section:load', bootReviews);
  // Cards added later (filters, live search) get their stars too.
  let paintTimer;
  new MutationObserver((muts) => {
    if (!muts.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches?.('[data-rating-chip]') || n.querySelector?.('[data-rating-chip]'))))) return;
    clearTimeout(paintTimer); paintTimer = setTimeout(window.DecorInPaintRatings, 50);
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', (e) => {
    const jump = e.target.closest('[data-reviews-jump]');
    const target = jump && document.getElementById('reviews');
    if (!target || target.hidden) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- Delivery area: pincode check + checkout lock (Theme settings > Delivery area) ---------- */
  const AREA_KEY = 'decorin:pincode';
  const areaGet = () => { try { return localStorage.getItem(AREA_KEY) || ''; } catch (e) { return ''; } };
  const areaSet = (v) => { try { localStorage.setItem(AREA_KEY, v); } catch (e) { /* private mode */ } };
  const pinServed = (pin, list) => (list || '').split(/[\s,;]+/)
    .map((p) => p.replace(/\D/g, ''))
    .filter(Boolean)
    .some((p) => pin.indexOf(p) === 0);
  const guardBox = () => document.querySelector('[data-delivery-check][data-guard="true"]');
  let areaSaved = null;

  const updateGuard = () => {
    const box = guardBox();
    const locked = !!box && box.dataset.state !== 'ok';
    document.querySelectorAll('[data-checkout-guard]').forEach((btn) => {
      btn.classList.toggle('is-locked', locked);
      btn.setAttribute('aria-disabled', locked ? 'true' : 'false');
    });
    const hint = document.querySelector('[data-checkout-hint]');
    if (hint && !locked) hint.hidden = true;
  };

  const saveArea = (box, pin, served) => {
    const key = `${pin}|${served}`;
    if (areaSaved === key || !box.dataset.cartUpdateUrl) return;
    areaSaved = key;
    fetch(`${box.dataset.cartUpdateUrl}.js`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ attributes: { 'Delivery pincode': pin, 'Delivery area': served ? box.dataset.city : 'Outside delivery area' } }),
    }).catch(() => { areaSaved = null; });
  };

  const runCheck = (box, opts = {}) => {
    const input = box.querySelector('[data-delivery-input]');
    const out = box.querySelector('[data-delivery-result]');
    if (!input || !out) return '';
    const pin = (input.value || '').replace(/\D/g, '').slice(0, 6);
    if (input.value !== pin) input.value = pin;
    let state = '';
    let msg = '';
    if (!pin) state = '';
    else if (!/^[1-9]\d{5}$/.test(pin)) { state = 'invalid'; msg = box.dataset.textInvalid; }
    else if (pinServed(pin, box.dataset.pincodes)) { state = 'ok'; msg = box.dataset.textOk.replace('__PIN__', pin); }
    else { state = 'no'; msg = box.dataset.textNo.replace('__PIN__', pin); }
    box.dataset.state = state;
    box.classList.toggle('is-ok', state === 'ok');
    box.classList.toggle('is-no', state === 'no' || state === 'invalid');
    input.classList.toggle('is-invalid', state === 'no' || state === 'invalid');
    if (opts.quiet && state === 'invalid') { out.hidden = true; } else { out.textContent = msg; out.hidden = !msg; }
    if (state === 'ok' || state === 'no') {
      areaSet(pin);
      if (opts.save !== false) saveArea(box, pin, state === 'ok');
      if (opts.sync !== false) {
        document.querySelectorAll('[data-delivery-check]').forEach((other) => {
          if (other === box) return;
          const otherInput = other.querySelector('[data-delivery-input]');
          if (otherInput && otherInput.value !== pin) {
            otherInput.value = pin;
            runCheck(other, { quiet: true, save: false, sync: false });
          }
        });
      }
    }
    updateGuard();
    return state;
  };

  const initDelivery = () => {
    document.querySelectorAll('[data-delivery-check]').forEach((box) => {
      if (box.dataset.ready) return;
      box.dataset.ready = 'true';
      const input = box.querySelector('[data-delivery-input]');
      const start = (box.dataset.saved || areaGet()).replace(/\D/g, '');
      if (input && start) { input.value = start; runCheck(box, { quiet: true, save: !box.dataset.saved }); }
    });
    updateGuard();
  };

  document.addEventListener('input', (e) => {
    const input = e.target.closest && e.target.closest('[data-delivery-input]');
    if (!input) return;
    const box = input.closest('[data-delivery-check]');
    const digits = input.value.replace(/\D/g, '');
    if (digits.length >= 6) { runCheck(box); return; }
    if (input.value !== digits) input.value = digits;
    box.dataset.state = '';
    box.classList.remove('is-ok', 'is-no');
    input.classList.remove('is-invalid');
    const out = box.querySelector('[data-delivery-result]');
    if (out) out.hidden = true;
    updateGuard();
  });
  // Leaving the box with a part-typed pincode explains what's wrong.
  document.addEventListener('focusout', (e) => {
    if (e.target.matches && e.target.matches('[data-delivery-input]') && e.target.value) runCheck(e.target.closest('[data-delivery-check]'));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('[data-delivery-input]')) return;
    e.preventDefault(); // inside the cart form, Enter would otherwise go to checkout
    e.stopPropagation();
    runCheck(e.target.closest('[data-delivery-check]'));
  }, true);
  // Also guard form submit if Enter was pressed in the pincode box or checkout is still locked.
  document.addEventListener('submit', (e) => {
    const form = e.target;
    if (!form || !form.querySelector || !form.querySelector('[data-checkout-guard]')) return;
    const active = document.activeElement;
    if (active && active.matches && active.matches('[data-delivery-input]')) {
      e.preventDefault();
      runCheck(active.closest('[data-delivery-check]'));
      return;
    }
    const box = form.querySelector('[data-delivery-check][data-guard="true"]') || guardBox();
    if (box && box.dataset.state !== 'ok' && runCheck(box) !== 'ok') {
      e.preventDefault();
      const hint = form.querySelector('[data-checkout-hint]') || document.querySelector('[data-checkout-hint]');
      if (hint && box.dataset.state !== 'no') { hint.textContent = box.dataset.textNeeded; hint.hidden = false; }
      const input = box.querySelector('[data-delivery-input]');
      if (input) input.focus();
    }
  }, true);
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-checkout-guard]');
    const box = btn && guardBox();
    if (!box || box.dataset.state === 'ok') return;
    if (runCheck(box) === 'ok') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const hint = document.querySelector('[data-checkout-hint]');
    if (hint && box.dataset.state !== 'no') { hint.textContent = box.dataset.textNeeded; hint.hidden = false; }
    box.classList.remove('is-shaking');
    void box.offsetWidth;
    box.classList.add('is-shaking');
    const input = box.querySelector('[data-delivery-input]');
    if (input) input.focus();
  }, true);
  initDelivery();
  document.addEventListener('decorin:cart-updated', initDelivery);
  document.addEventListener('shopify:section:load', initDelivery);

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

  /* ---------- Add to cart without leaving the page: the product floats into the cart icon,
     the badge counts up, and a small toast offers "View cart". ---------- */
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cartRoot = () => ((window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/');

  /* Gold burst: dots (or little four-point sparkles) fly out from a point inside `host` and fade (.burst in base.css). */
  const goldBurst = (host, opts = {}) => {
    if (!host || reduceMotion()) return;
    const b = document.createElement('span');
    b.className = 'burst' + (opts.sparkle ? ' burst--sparkle' : '');
    b.setAttribute('aria-hidden', 'true');
    if (opts.x != null) { b.style.left = opts.x + 'px'; b.style.top = opts.y + 'px'; }
    const n = opts.count || 8, dist = opts.dist || 22;
    for (let k = 0; k < n; k++) {
      const dot = document.createElement('i');
      dot.style.setProperty('--a', (360 / n * k + (Math.random() * 18 - 9)).toFixed(1) + 'deg');
      dot.style.setProperty('--d', (dist * (0.75 + Math.random() * 0.5)).toFixed(1) + 'px');
      dot.style.animationDelay = (Math.random() * 60).toFixed(0) + 'ms';
      b.appendChild(dot);
    }
    host.appendChild(b);
    setTimeout(() => b.remove(), 900);
  };

  const setCartCount = (count, animate) => {
    const badge = document.querySelector('[data-cart-count]');
    if (!badge || (badge.dataset.count !== undefined ? Number(badge.dataset.count) : (parseInt(badge.textContent, 10) || 0)) !== count) {
      try { sessionStorage.setItem('decorin:cart-ts', String(Date.now())); } catch (e) {}
    }
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      // The real count is kept in data-count, so a change landing mid-roll never reads the rolling digits.
      const old = el.dataset.count !== undefined ? Number(el.dataset.count) : (parseInt(el.textContent, 10) || 0);
      el.dataset.count = count;
      const wasHidden = el.hidden;
      el.hidden = count === 0;
      if (!animate || reduceMotion() || old === count) { el.textContent = count; return; }
      if (wasHidden) {
        el.textContent = count;
        el.classList.remove('cart-count--pop'); void el.offsetWidth; el.classList.add('cart-count--pop');
        return;
      }
      el.innerHTML = '<span class="cart-count__roll"><span>' + old + '</span><span>' + count + '</span></span>';
      el.classList.remove('cart-count--rolling'); void el.offsetWidth; el.classList.add('cart-count--rolling');
      setTimeout(() => { el.classList.remove('cart-count--rolling'); el.textContent = el.dataset.count; }, 560);
    });
  };

  const bumpCartIcon = () => {
    document.querySelectorAll('[data-cart-icon]').forEach((icon) => {
      icon.classList.remove('is-bumping'); void icon.offsetWidth; icon.classList.add('is-bumping');
      setTimeout(() => icon.classList.remove('is-bumping'), 900);
      if (icon.getBoundingClientRect().width) goldBurst(icon, { sparkle: true, count: 7, dist: 26 });
    });
  };

  const visibleCartIcon = () => Array.from(document.querySelectorAll('[data-cart-icon]'))
    .find((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });

  /* The thumbnail that flies: a copy of the product image currently on screen (or its placeholder art). */
  const flyingThumb = (form) => {
    const section = form.closest('[data-fly-scope]') || form.closest('.product') || document;
    const items = Array.from(section.querySelectorAll('[data-fly-media]'));
    const visiblePart = (r) => Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 90);
    const override = form._flySource;
    form._flySource = null;
    const inView = override ? null : items.find((it) => { const r = it.getBoundingClientRect(); return visiblePart(r) >= Math.min(160, r.height * 0.6); });
    const source = override || inView || form.querySelector('[data-add-to-cart]');
    const rect = source.getBoundingClientRect();
    const size = override ? 64 : Math.max(64, Math.min(170, rect.width * 0.42, rect.height * 0.6));
    const fly = document.createElement('div');
    fly.className = 'cart-fly';
    fly.setAttribute('aria-hidden', 'true');
    const mediaHost = inView || items[0];
    const media = mediaHost && mediaHost.querySelector('img, svg');
    if (media && media.tagName === 'IMG') {
      const img = document.createElement('img');
      img.src = media.currentSrc || media.src; img.alt = '';
      fly.appendChild(img);
    } else if (media) {
      fly.appendChild(media.cloneNode(true));
    } else {
      fly.classList.add('cart-fly--dot');
    }
    const startX = rect.left + rect.width / 2 - size / 2;
    const top = Math.max(rect.top, 90), bottom = Math.min(rect.bottom, window.innerHeight);
    const startY = (inView ? (top + bottom) / 2 : rect.top + rect.height / 2) - size / 2;
    Object.assign(fly.style, { width: size + 'px', height: size + 'px', left: startX + 'px', top: startY + 'px' });
    document.body.appendChild(fly);
    return { fly, size };
  };

  const flyToCart = (form) => new Promise((resolve) => {
    const icon = visibleCartIcon();
    if (!icon || reduceMotion() || !document.body.animate) { resolve(); return; }
    const { fly, size } = flyingThumb(form);
    const from = fly.getBoundingClientRect();
    const to = icon.getBoundingClientRect();
    const dx = to.left + to.width / 2 - (from.left + size / 2);
    const dy = to.top + to.height / 2 - (from.top + size / 2);
    const end = 22 / size;
    const lift = Math.min(160, Math.abs(dy) * 0.35 + 60);
    const anim = fly.animate([
      { transform: 'translate(0, 0) scale(.6) rotate(0deg)', opacity: 0, borderRadius: '14px', offset: 0 },
      { transform: 'translate(0, -10px) scale(1.04) rotate(-2deg)', opacity: 1, borderRadius: '14px', offset: 0.16, easing: 'cubic-bezier(.3,0,.2,1)' },
      { transform: 'translate(' + dx * 0.42 + 'px, ' + (dy * 0.42 - lift) + 'px) scale(.62) rotate(6deg)', opacity: 1, borderRadius: '30%', offset: 0.58, easing: 'cubic-bezier(.4,0,.7,.6)' },
      { transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(' + end + ') rotate(12deg)', opacity: 0.25, borderRadius: '50%', offset: 1 },
    ], { duration: 1000, easing: 'linear', fill: 'forwards' });
    let done = false;
    const finish = () => { if (done) return; done = true; fly.remove(); resolve(); };
    anim.onfinish = finish;
    setTimeout(finish, 1400);
  });

  let toastTimer;
  const showCartToast = (btn) => {
    let toast = document.querySelector('[data-cart-toast]');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'cart-toast';
      toast.setAttribute('data-cart-toast', '');
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.innerHTML = '';
    const tick = document.createElement('span'); tick.className = 'cart-toast__tick'; tick.setAttribute('aria-hidden', 'true');
    const msg = document.createElement('span'); msg.className = 'cart-toast__msg';
    const strong = document.createElement('strong'); strong.textContent = btn.dataset.productTitle || '';
    msg.appendChild(strong); msg.appendChild(document.createTextNode(' ' + (btn.dataset.textToast || '')));
    const link = document.createElement('a'); link.className = 'cart-toast__link'; link.href = cartRoot() + 'cart';
    link.textContent = btn.dataset.textView || 'View cart';
    link.addEventListener('click', (ev) => {
      if (!document.querySelector('[data-cart-drawer]') || ev.metaKey || ev.ctrlKey) return;
      ev.preventDefault();
      toast.classList.remove('is-visible');
      openDrawer();
    });
    toast.append(tick, msg, link);
    const icon = visibleCartIcon();
    if (icon) {
      const r = icon.getBoundingClientRect();
      toast.style.top = (r.bottom + 12) + 'px';
      toast.style.right = Math.max(12, window.innerWidth - r.right - 8) + 'px';
    }
    const other = document.querySelector('[data-wish-toast]');
    if (other) other.classList.remove('is-visible');
    toast.classList.remove('is-visible'); void toast.offsetWidth; toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 4200);
  };

  document.addEventListener('submit', async (e) => {
    const form = e.target.closest && e.target.closest('[data-product-form]');
    if (!form || !window.fetch) return;
    e.preventDefault();
    const btn = form.querySelector('[data-add-to-cart]');
    const label = form.querySelector('[data-add-label]');
    const errorEl = form.querySelector('[data-add-error]');
    const status = form.querySelector('[data-add-status]');
    if (!btn || btn.classList.contains('is-adding')) return;
    // Last step of the story: right after adding, the big button reads "View cart ->" and opens the cart
    if (btn.classList.contains('is-view')) {
      clearTimeout(btn._storyTimer);
      btn.classList.remove('is-view');
      if (label) label.textContent = btn.dataset.label;
      if (getDrawer()) openDrawer(); else window.location.href = cartRoot() + 'cart';
      return;
    }
    const original = label ? label.textContent : '';
    if (!btn.dataset.label) btn.dataset.label = original;
    btn.classList.add('is-adding');
    btn.setAttribute('aria-busy', 'true');
    if (label) label.textContent = btn.dataset.textAdding || original;
    if (errorEl) errorEl.hidden = true;

    try {
      const res = await fetch(cartRoot() + 'cart/add.js', {
        method: 'POST',
        headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        body: new FormData(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.description || data.message || btn.dataset.textError || '');
      const cartRes = await fetch(cartRoot() + 'cart.js', { headers: { Accept: 'application/json' } });
      const cartData = await cartRes.json();

      await flyToCart(form);
      bumpCartIcon();
      setCartCount(cartData.item_count, true);
      btn.classList.remove('is-adding');
      btn.classList.add('is-added');
      if (label) label.textContent = btn.dataset.textAdded || original;
      if (status) status.textContent = (btn.dataset.productTitle || '') + ' ' + (btn.dataset.textToast || '');
      showCartToast(btn);
      drawerStale = true;
      if (document.querySelector('[data-cart-drawer]')) refreshDrawer();
      document.dispatchEvent(new CustomEvent('decorin:cart-updated', { detail: cartData }));
      const reset = () => { btn.classList.remove('is-added', 'is-view'); if (label) label.textContent = btn.dataset.label; };
      clearTimeout(btn._storyTimer);
      if (btn.dataset.textView && btn.classList.contains('product__add')) {
        // ✓ Added -> "View cart ->" (clicking it opens the cart) -> back to normal
        btn._storyTimer = setTimeout(() => {
          btn.classList.remove('is-added');
          btn.classList.add('is-view');
          if (label) label.textContent = btn.dataset.textView + ' \u2192';
          btn._storyTimer = setTimeout(reset, 3600);
        }, 1400);
      } else {
        btn._storyTimer = setTimeout(reset, 2200);
      }
    } catch (err) {
      btn.classList.remove('is-adding');
      if (label) label.textContent = btn.dataset.label;
      if (errorEl) { errorEl.textContent = err.message || btn.dataset.textError || ''; errorEl.hidden = false; }
    } finally {
      btn.removeAttribute('aria-busy');
    }
  });

  /* Back/forward cache, or a page fetched early on hover (see "Instant page loads"): the HTML may
     predate a cart change made since, so re-check the badge (and refresh the drawer on next open). */
  const fetchedEarly = () => {
    const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (!nav || !nav.deliveryType) return false; // '' = fetched normally, just now
    let ts = 0;
    try { ts = Number(sessionStorage.getItem('decorin:cart-ts')) || 0; } catch (e) {}
    return Date.now() - ts < 10 * 60 * 1000; // the cart changed recently (prefetches live ~5 min)
  };
  window.addEventListener('pageshow', (e) => {
    if (!window.fetch || !(e.persisted || fetchedEarly())) return;
    fetch(cartRoot() + 'cart.js', { headers: { Accept: 'application/json' } })
      .then((r) => r.json()).then((c) => {
        const shown = document.querySelector('[data-cart-count]');
        if (shown && (shown.dataset.count !== undefined ? Number(shown.dataset.count) : (parseInt(shown.textContent, 10) || 0)) !== c.item_count) drawerStale = true;
        setCartCount(c.item_count, false);
      }).catch(() => {});
  });

  /* ---------- Cart drawer: slides in from the side, updates in place ---------- */
  let drawerStale = false;
  let drawerLastFocus = null;
  const getDrawer = () => document.querySelector('[data-cart-drawer]');
  const decodeTexts = (root) => { if (root) fixTexts(root); };

  let drawerRevision = 0;
  const swapDrawer = (html) => {
    const d = getDrawer();
    if (!d || !html) return false;
    const fresh = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-drawer-content]');
    if (!fresh) return false;
    const prevTotal = drawerTotalValue(d);
    const previousError = d.querySelector('[data-drawer-error]:not([hidden])')?.textContent;
    ++drawerRevision;
    d.querySelector('[data-drawer-content]').innerHTML = fresh.innerHTML;
    cartQuantity.prepare(d);
    const error = d.querySelector('[data-drawer-error]');
    if (previousError && error) { error.textContent = previousError; error.hidden = false; }
    if (d.classList.contains('is-open')) { d.classList.add('is-settled'); countTotal(d, prevTotal); } // updates don't replay the entrance
    decodeTexts(d);
    markImages(d);
    drawerStale = false;
    document.dispatchEvent(new CustomEvent('decorin:drawer-updated'));
    initDelivery();
    return true;
  };

  // The estimated total counts up to its value (from zero when the drawer opens, from the old total after a change)
  const totalEl = (d) => d.querySelector('.cart-drawer__total dd');
  const parseMoney = (t) => { const m = (t || '').match(/\d[\d,]*(?:\.\d+)?/); return m ? { n: parseFloat(m[0].replace(/,/g, '')), m } : null; };
  const drawerTotalValue = (d) => { const el = totalEl(d); const p = el && parseMoney(el.textContent); return p ? p.n : null; };
  const countTotal = (d, from, delay = 0) => {
    const el = totalEl(d);
    if (!el || reduceMotion()) return;
    const final = el.textContent;
    const p = parseMoney(final);
    if (!p || from === p.n || from == null) return;
    const dec = (p.m[0].split('.')[1] || '').length;
    const indian = /\d,\d\d,\d{3}/.test(p.m[0]);
    const fmt = (v) => v.toLocaleString(indian ? 'en-IN' : 'en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const head = final.slice(0, p.m.index), tail = final.slice(p.m.index + p.m[0].length);
    const t0 = performance.now() + delay, dur = 800;
    clearTimeout(el._countEnd);
    el.textContent = head + fmt(from) + tail; // start from the old figure straight away, never flash the new one first
    const step = (now) => {
      if (!el.isConnected) return;
      const k = Math.min(1, Math.max(0, (now - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? head + fmt(from + (p.n - from) * e) + tail : final;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    el._countEnd = setTimeout(() => { if (el.isConnected) el.textContent = final; }, delay + dur + 200); // always land on the real text
  };

  const drawerLoading = (on) => { const d = getDrawer(); if (d) d.classList.toggle('is-loading', on); };

  const refreshDrawer = async () => {
    const d = getDrawer();
    if (!d) return;
    const revision = drawerRevision;
    drawerLoading(true);
    try {
      const res = await fetch(cartRoot() + '?sections=cart-drawer', { headers: { Accept: 'application/json' } });
      const data = await res.json();
      if (revision !== drawerRevision) return;
      if (!res.ok || !swapDrawer(data['cart-drawer'])) drawerStale = true;
    } catch (err) {
      if (revision === drawerRevision) drawerStale = true;
    } finally {
      if (revision === drawerRevision || !drawerStale) drawerLoading(false);
    }
  };

  const openDrawer = () => {
    const d = getDrawer();
    if (!d) return;
    drawerLastFocus = document.activeElement;
    d.hidden = false;
    d.classList.remove('is-settled');
    document.documentElement.classList.add('drawer-open');
    countTotal(d, 0, 260);
    requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('is-open')));
    const panel = d.querySelector('.cart-drawer__panel');
    setTimeout(() => panel && panel.focus({ preventScroll: true }), 60);
    if (drawerStale) refreshDrawer();
  };
  document.addEventListener('keydown', (e) => {
    const d = getDrawer();
    if (!d || !d.classList.contains('is-open')) return;
    trapFocus(d.querySelector('.cart-drawer__panel') || d, e);
  });

  const closeDrawer = () => {
    const d = getDrawer();
    if (!d || d.hidden) return;
    d.classList.remove('is-open');
    document.documentElement.classList.remove('drawer-open');
    setTimeout(() => { if (!d.classList.contains('is-open')) d.hidden = true; }, 420);
    if (drawerLastFocus && drawerLastFocus.focus) drawerLastFocus.focus({ preventScroll: true });
  };

  const changeDrawerLine = async (key, quantity) => {
    const d = getDrawer();
    if (!d) return false;
    const item = cartQuantity.find(d, key);
    const removed = quantity === 0 ? lineInfo(item) : null;
    let ok = false;
    if (item) item.classList.add('is-updating');
    drawerLoading(true);
    try {
      const res = await fetch(d.dataset.changeUrl + '.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ id: key, quantity, sections: ['cart-drawer'], sections_url: window.location.pathname }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.description || data.message || '');
      if (quantity === 0 && item && !reduceMotion()) {
        item.style.height = item.offsetHeight + 'px';
        void item.offsetHeight;
        item.classList.add('is-removing');
        item.style.height = '0px';
        await new Promise((r) => setTimeout(r, 480)); // fold away, then the gap closes (base.css)
      }
      if (!swapDrawer(data.sections && data.sections['cart-drawer'])) await refreshDrawer();
      setCartCount(data.item_count, true);
      if (data.item_count === 0 || quantity === 0) bumpCartIcon();
      ok = true;
      if (removed) showUndo(removed, d);
    } catch (e) {
      if (item) item.classList.remove('is-updating');
      cartQuantity.revert(d, key);
      const err = d.querySelector('[data-drawer-error]');
      if (err) { err.textContent = e.message || d.dataset.errorText || ''; err.hidden = false; }
    } finally {
      drawerLoading(false);
    }
    return ok;
  };

  document.addEventListener('click', (e) => {
    const d = getDrawer();
    if (!d) return;
    const icon = e.target.closest('[data-cart-icon]');
    if (icon && !(e.metaKey || e.ctrlKey || e.shiftKey || e.button > 0)) { e.preventDefault(); openDrawer(); return; }
    if (!d.contains(e.target)) return;
    if (e.target.closest('[data-drawer-close]')) { closeDrawer(); return; }
    const row = e.target.closest('[data-drawer-line]');
    if (!row) return;
    const key = row.dataset.cartKey;
    const step = e.target.closest('[data-drawer-qty]');
    if (step) {
      const input = row.querySelector('[data-drawer-qty-input]');
      const next = Math.max(0, Number(input.value || 0) + Number(step.dataset.drawerQty));
      input.value = next;
      cartQuantity.schedule(key, next, changeDrawerLine, 0);
    } else if (e.target.closest('[data-drawer-remove]')) {
      e.preventDefault();
      cartQuantity.schedule(key, 0, changeDrawerLine, 0);
    }
  });
  document.addEventListener('input', (e) => {
    if (!e.target.matches || !e.target.matches('[data-drawer-qty-input]')) return;
    const key = e.target.closest('[data-drawer-line]')?.dataset.cartKey;
    cartQuantity.schedule(key, e.target.value, changeDrawerLine);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeDrawer(); return; }
    if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-drawer-qty-input]')) {
      e.preventDefault();
      const key = e.target.closest('[data-drawer-line]')?.dataset.cartKey;
      cartQuantity.schedule(key, e.target.value, changeDrawerLine, 0);
    }
    // keep Tab inside the open drawer
    const d = getDrawer();
    if (e.key !== 'Tab' || !d || !d.classList.contains('is-open')) return;
    const focusables = Array.from(d.querySelectorAll('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* ---------- Buttons that leave the page (checkout) show a spinner so the wait reads as progress ---------- */
  const setButtonLoading = (btn) => {
    if (!btn || btn.classList.contains('is-loading')) return;
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');
    const label = btn.querySelector('span:not(.visually-hidden)') || btn;
    if (!btn.dataset.label) btn.dataset.label = label.textContent;
    if (btn.dataset.textLoading) label.textContent = btn.dataset.textLoading;
  };
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[data-loading-button]');
    if (link && !e.defaultPrevented) setButtonLoading(link);
  });
  document.addEventListener('submit', (e) => {
    if (e.defaultPrevented) return;
    const form = e.target;
    const submitter = e.submitter && e.submitter.matches('[data-loading-button]') ? e.submitter : form.querySelector('[data-loading-button]');
    if (submitter && (!e.submitter || e.submitter === submitter)) setButtonLoading(submitter);
  });
  window.addEventListener('pageshow', () => {
    document.querySelectorAll('[data-loading-button].is-loading').forEach((btn) => {
      btn.classList.remove('is-loading');
      btn.removeAttribute('aria-busy');
      const label = btn.querySelector('span:not(.visually-hidden)') || btn;
      if (btn.dataset.label) label.textContent = btn.dataset.label;
    });
  });

  /* ---------- Images fade in over a soft shimmer instead of popping in ---------- */
  function markImages(root) {
    (root || document).querySelectorAll('img.skeleton-img:not(.is-loaded)').forEach((img) => {
      if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
    });
  }
  document.addEventListener('load', (e) => {
    if (e.target.classList && e.target.classList.contains('skeleton-img')) e.target.classList.add('is-loaded');
  }, true);
  document.addEventListener('error', (e) => {
    if (e.target.classList && e.target.classList.contains('skeleton-img')) e.target.classList.add('is-loaded');
  }, true);
  markImages(document);

  /* ---------- Wishlist (saved in this browser) ---------- */
  const WISH_KEY = 'decorin:wishlist';
  const wishGet = () => { try { const v = JSON.parse(localStorage.getItem(WISH_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const wishSet = (list) => { try { localStorage.setItem(WISH_KEY, JSON.stringify(list)); } catch (e) { /* private mode */ } };
  const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const syncWishlist = () => {
    const list = wishGet();
    const saved = new Set(list.map((i) => i.handle));
    document.querySelectorAll('[data-wishlist-toggle]').forEach((btn) => {
      const on = saved.has(btn.dataset.handle);
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      const text = on ? btn.dataset.textRemove : btn.dataset.textAdd;
      if (text) btn.setAttribute('aria-label', text + (btn.dataset.title ? ': ' + btn.dataset.title : ''));
      const label = btn.querySelector('[data-wish-label]');
      if (label && text) label.textContent = text;
    });
    document.querySelectorAll('[data-wishlist-count]').forEach((el) => {
      const old = parseInt(el.textContent, 10) || 0;
      el.textContent = list.length;
      el.hidden = list.length === 0;
      if (list.length > old && !reduceMotion()) { el.classList.remove('cart-count--pop'); void el.offsetWidth; el.classList.add('cart-count--pop'); }
    });
  };

  let wishToastTimer;
  const wishNotice = (btn, added) => {
    let toast = document.querySelector('[data-wish-toast]');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'cart-toast cart-toast--wish';
      toast.setAttribute('data-wish-toast', '');
      toast.setAttribute('role', 'status');
      document.body.appendChild(toast);
    }
    toast.innerHTML = '';
    const tick = document.createElement('span'); tick.className = 'cart-toast__heart'; tick.setAttribute('aria-hidden', 'true');
    const msg = document.createElement('span'); msg.className = 'cart-toast__msg';
    msg.textContent = added ? (btn.dataset.textAdded || '') : (btn.dataset.textRemoved || '');
    toast.append(tick, msg);
    if (added) {
      const link = document.createElement('a'); link.className = 'cart-toast__link'; link.href = cartRoot() + 'pages/wishlist';
      link.textContent = (document.querySelector('[data-wishlist-icon]') || {}).title || 'Wishlist';
      toast.appendChild(link);
    }
    const icon = document.querySelector('[data-wishlist-icon]');
    if (icon) { const r = icon.getBoundingClientRect(); if (r.width) { toast.style.top = (r.bottom + 12) + 'px'; toast.style.right = Math.max(12, window.innerWidth - r.right - 8) + 'px'; } }
    const other = document.querySelector('[data-cart-toast]');
    if (other) other.classList.remove('is-visible');
    toast.classList.remove('is-visible'); void toast.offsetWidth; toast.classList.add('is-visible');
    clearTimeout(wishToastTimer);
    wishToastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2600);
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wishlist-toggle]');
    if (!btn) return;
    e.preventDefault();
    const list = wishGet();
    const i = list.findIndex((x) => x.handle === btn.dataset.handle);
    const adding = i === -1;
    if (adding) list.unshift({ handle: btn.dataset.handle, title: btn.dataset.title, url: btn.dataset.url, price: btn.dataset.price, image: btn.dataset.image, added: Date.now() });
    else list.splice(i, 1);
    wishSet(list);
    syncWishlist();
    if (!reduceMotion()) {
      btn.classList.remove('is-popping'); void btn.offsetWidth; btn.classList.add(adding ? 'is-popping' : 'is-unpopping');
      if (adding) {
        const heart = btn.querySelector('.wish-btn__heart');
        const hb = heart && heart.getBoundingClientRect(), bb = btn.getBoundingClientRect();
        goldBurst(btn, hb ? { x: hb.left - bb.left + hb.width / 2, y: hb.top - bb.top + hb.height / 2, count: 9, dist: 24 } : {});
      }
      setTimeout(() => btn.classList.remove('is-popping', 'is-unpopping'), 700);
      document.querySelectorAll('[data-wishlist-icon]').forEach((icon) => { icon.classList.remove('is-bumping'); void icon.offsetWidth; icon.classList.add('is-bumping'); setTimeout(() => icon.classList.remove('is-bumping'), 900); });
    }
    const page = btn.closest('[data-wishlist-page]');
    const sharedView = page && new URLSearchParams(window.location.search).get('shared');
    if (page && !adding && !sharedView) { removeWishCard(btn.closest('li')); updateWishShare(page, wishGet()); return; }
    wishNotice(btn, adding);
  });
  window.addEventListener('storage', (e) => { if (e.key === WISH_KEY) { syncWishlist(); renderWishlistPage(); } });

  const wishMoney = (cents) => '\u20b9' + (Number(cents) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Same decor illustrations as the catalogue for pieces without a photo, cycling by position.
  const wishPlaceholder = (index, page) => {
    const tpl = page.querySelector('template[data-wish-placeholders]');
    const arts = tpl ? tpl.content.children : [];
    if (!arts.length) return '<span class="product-card__placeholder wishlist__ph" aria-hidden="true">\u2726</span>';
    return arts[(Number(index) || 0) % arts.length].outerHTML;
  };
  const wishCardHtml = (item, page, index) => {
    const t = page.dataset;
    const saved = wishGet().some((entry) => entry.handle === item.handle);
    const label = saved ? t.textRemove : t.textWishAdd;
    const media = item.image
      ? '<img class="product-card__img skeleton-img" loading="lazy" decoding="async" src="' + escHtml(item.image) + '" alt="' + escHtml(item.title) + '">'
      : wishPlaceholder(index, page);
    return '<div class="product-card" data-fly-scope>'
      + '<div class="product-card__media" data-fly-media>'
      + '<a class="product-card__media-link" href="' + escHtml(item.url) + '" tabindex="-1" aria-hidden="true">' + media + '</a>'
      + '<button type="button" class="wish-btn wish-btn--card' + (saved ? ' is-active' : '') + '" data-wishlist-toggle aria-pressed="' + saved + '" data-handle="' + escHtml(item.handle) + '"'
      + ' data-title="' + escHtml(item.title) + '" data-url="' + escHtml(item.url) + '" data-price="' + escHtml(item.price) + '" data-image="' + escHtml(item.image) + '"'
      + ' data-text-add="' + escHtml(t.textWishAdd) + '" data-text-remove="' + escHtml(t.textRemove) + '" aria-label="' + escHtml(label + ': ' + item.title) + '">'
      + '<svg class="wish-btn__heart" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.5s-7.5-4.4-9.4-9.3C1.4 8.1 3.2 4.5 6.7 4.1c2.1-.2 3.9.9 5.3 2.8 1.4-1.9 3.2-3 5.3-2.8 3.5.4 5.3 4 4.1 7.1-1.9 4.9-9.4 9.3-9.4 9.3z"/></svg></button>'
      + '<div class="wishlist__slot" data-wish-slot></div>'
      + '</div>'
      + '<a class="product-card__link" href="' + escHtml(item.url) + '"><div class="product-card__info">'
      + '<h3 class="product-card__title">' + escHtml(item.title) + '</h3>'
      + '<p class="product-card__price" data-wish-price>' + escHtml(item.price) + '</p>'
      + '</div></a></div>';
  };

  const quickFormHtml = (variantId, title, page) => {
    const t = page.dataset;
    return '<form method="post" action="' + escHtml(t.addUrl) + '" class="product-card__quick" data-product-form>'
      + '<input type="hidden" name="id" value="' + escHtml(variantId) + '"><input type="hidden" name="quantity" value="1">'
      + '<button type="submit" class="quick-add" data-add-to-cart aria-label="' + escHtml(t.textQuick + ': ' + title) + '"'
      + ' data-text-adding="' + escHtml(t.textAdding) + '" data-text-added="' + escHtml(t.textAdded) + '" data-text-error="' + escHtml(t.textError) + '"'
      + ' data-text-view="' + escHtml(t.textView) + '" data-text-toast="' + escHtml(t.textToast) + '" data-product-title="' + escHtml(title) + '">'
      + '<span class="quick-add__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>'
      + '<span class="quick-add__label" data-add-label>' + escHtml(t.textAdd) + '</span><span class="product__add-spinner" aria-hidden="true"></span></button>'
      + '<p class="quick-add__error" role="alert" data-add-error hidden></p><p class="visually-hidden" role="status" aria-live="polite" data-add-status></p></form>';
  };

  const updateWishLead = (page, n) => {
    const lead = page.querySelector('[data-wishlist-lead]');
    if (!lead) return;
    if (!lead.dataset.original) lead.dataset.original = lead.textContent;
    const forms = (page.dataset.textCount || '{n}').split('|');
    lead.textContent = n ? (n === 1 ? forms[0] : (forms[1] || forms[0])).replace('{n}', n) + ' \u00b7 ' + lead.dataset.original : lead.dataset.original;
  };

  const showWishEmpty = (page) => {
    const grid = page.querySelector('[data-wishlist-grid]');
    grid.innerHTML = '';
    grid.hidden = true;
    page.querySelector('[data-wishlist-empty]').hidden = false;
    updateWishLead(page, 0);
  };

  function removeWishCard(li) {
    const page = document.querySelector('[data-wishlist-page]');
    if (!li || !page) return;
    if (li.classList.contains('is-leaving')) return;
    li.classList.add('is-leaving');
    setTimeout(() => {
      // Let the remaining cards glide into the gap instead of jumping (FLIP).
      const others = Array.from(li.parentNode ? li.parentNode.children : []).filter((el) => el !== li);
      const before = others.map((el) => el.getBoundingClientRect());
      li.remove();
      if (!reduceMotion() && others[0] && others[0].animate) {
        others.forEach((el, k) => {
          const a = before[k];
          const b = el.getBoundingClientRect();
          const dx = a.left - b.left;
          const dy = a.top - b.top;
          if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
        });
      }
      const n = wishGet().length; updateWishLead(page, n); if (!n) showWishEmpty(page);
    }, reduceMotion() ? 0 : 420);
  }

  function renderWishlistPage() {
    const page = document.querySelector('[data-wishlist-page]');
    if (!page) return;
    const grid = page.querySelector('[data-wishlist-grid]');
    const sharedParam = new URLSearchParams(window.location.search).get('shared');
    if (sharedParam) {
      if (page.dataset.sharedRendered) return;
      page.dataset.sharedRendered = 'true';
      renderSharedWishlist(page, sharedParam.split(',').map((h) => h.trim()).filter(Boolean));
      return;
    }
    const list = wishGet();
    grid.setAttribute('aria-busy', 'false');
    updateWishShare(page, list);
    if (!list.length) { showWishEmpty(page); return; }
    page.querySelector('[data-wishlist-empty]').hidden = true;
    grid.hidden = false;
    grid.innerHTML = list.map((item, i) => '<li class="wishlist__item" style="--i:' + i + '" data-wish-handle="' + escHtml(item.handle) + '">' + wishCardHtml(item, page, i) + '</li>').join('');
    updateWishLead(page, list.length);
    markImages(grid);
    // Refresh price + availability from the store, add the quick-add button.
    list.forEach((item) => {
      const li = grid.querySelector('[data-wish-handle="' + (window.CSS && CSS.escape ? CSS.escape(item.handle) : item.handle) + '"]');
      if (!li) return;
      fetch(cartRoot() + 'products/' + encodeURIComponent(item.handle) + '.js', { headers: { Accept: 'application/json' } })
        .then((r) => { if (r.status === 404) throw new Error('gone'); return r.json(); })
        .then((p) => {
          const priceEl = li.querySelector('[data-wish-price]');
          if (priceEl) priceEl.textContent = (p.price_varies ? '' : '') + wishMoney(p.price);
          const slot = li.querySelector('[data-wish-slot]');
          const variants = p.variants || [];
          if (!p.available) slot.innerHTML = '<span class="badge badge--muted badge--soon">' + escHtml(page.dataset.textSold) + '</span>';
          else if (variants.length === 1) slot.innerHTML = quickFormHtml(variants[0].id, p.title, page);
          else slot.innerHTML = '<a class="quick-add quick-add--link" href="' + escHtml(item.url) + '"><span class="quick-add__label">' + escHtml(page.dataset.textOptions) + '</span></a>';
          decodeTexts(slot);
        })
        .catch((err) => {
          if (err.message === 'gone') { wishSet(wishGet().filter((x) => x.handle !== item.handle)); syncWishlist(); removeWishCard(li); }
        });
    });
  }

  /* ---------- Copy link buttons ---------- */
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy-link]');
    if (!btn) return;
    const url = btn.dataset.copyLink;
    if (!url) return;
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (err) {
      const ta = document.createElement('textarea'); ta.value = url; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove();
    }
    if (!ok) { window.prompt('', url); return; }
    const label = btn.querySelector('[data-copy-label]');
    if (label) { if (!btn.dataset.label) btn.dataset.label = label.textContent; label.textContent = btn.dataset.textCopied || 'Copied'; }
    btn.classList.add('is-copied');
    clearTimeout(btn._copyTimer);
    btn._copyTimer = setTimeout(() => { btn.classList.remove('is-copied'); if (label && btn.dataset.label) label.textContent = btn.dataset.label; }, 2000);
  });

  const updateWishShare = (page, list) => {
    const box = page.querySelector('[data-wishlist-share]');
    if (!box) return;
    const shared = new URLSearchParams(window.location.search).get('shared');
    box.hidden = !list.length || !!shared;
    if (!list.length) return;
    const base = (page.dataset.shopUrl || window.location.origin) + window.location.pathname;
    const url = base + '?shared=' + list.map((i) => encodeURIComponent(i.handle)).join(',');
    const text = (page.dataset.textShare || '') + '\n' + list.slice(0, 6).map((i) => '\u2022 ' + i.title).join('\n') + (list.length > 6 ? '\n\u2026' : '') + '\n' + url;
    box.querySelector('[data-wishlist-share-wa]').href = 'https://wa.me/?text=' + encodeURIComponent(text);
    box.querySelector('[data-wishlist-share-copy]').dataset.copyLink = url;
  };

  // A wishlist someone shared: /pages/wishlist?shared=handle1,handle2
  const renderSharedWishlist = (page, handles) => {
    const grid = page.querySelector('[data-wishlist-grid]');
    const title = page.querySelector('.wishlist__title');
    const lead = page.querySelector('[data-wishlist-lead]');
    if (title && page.dataset.textSharedTitle) title.textContent = page.dataset.textSharedTitle;
    if (lead && page.dataset.textSharedLead) { lead.textContent = page.dataset.textSharedLead; lead.dataset.original = lead.textContent; }
    const bar = page.querySelector('[data-wishlist-shared]');
    if (bar) bar.hidden = false;
    page.querySelector('[data-wishlist-empty]').hidden = true;
    const items = [];
    Promise.all(handles.slice(0, 40).map((h) => fetch(cartRoot() + 'products/' + encodeURIComponent(h) + '.js', { headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)))
      .then((products) => {
        products.forEach((p) => {
          if (!p) return;
          const img = p.featured_image ? String(p.featured_image).replace(/^\/\//, 'https://') : '';
          items.push({ handle: p.handle, title: p.title, url: p.url || ('/products/' + p.handle), price: wishMoney(p.price), image: img ? img + (img.indexOf('?') > -1 ? '&' : '?') + 'width=600' : '', _p: p });
        });
        grid.setAttribute('aria-busy', 'false');
        if (!items.length) { showWishEmpty(page); return; }
        grid.innerHTML = items.map((item, i) => '<li class="wishlist__item" style="--i:' + i + '" data-wish-handle="' + escHtml(item.handle) + '">' + wishCardHtml(item, page, i) + '</li>').join('');
        items.forEach((item) => {
          const li = grid.querySelector('[data-wish-handle="' + (window.CSS && CSS.escape ? CSS.escape(item.handle) : item.handle) + '"]');
          const slot = li && li.querySelector('[data-wish-slot]');
          const p = item._p, variants = p.variants || [];
          if (slot) {
            if (!p.available) slot.innerHTML = '<span class="badge badge--muted badge--soon">' + escHtml(page.dataset.textSold) + '</span>';
            else if (variants.length === 1) slot.innerHTML = quickFormHtml(variants[0].id, p.title, page);
            else slot.innerHTML = '<a class="quick-add quick-add--link" href="' + escHtml(item.url) + '"><span class="quick-add__label">' + escHtml(page.dataset.textOptions) + '</span></a>';
          }
        });
        markImages(grid);
        syncWishlist();
        const saveAll = page.querySelector('[data-wishlist-save-all]');
        if (saveAll) saveAll.onclick = () => {
          const list = wishGet();
          const have = new Set(list.map((x) => x.handle));
          items.slice().reverse().forEach((it) => { if (!have.has(it.handle)) list.unshift({ handle: it.handle, title: it.title, url: it.url, price: it.price, image: it.image, added: Date.now() }); });
          wishSet(list);
          syncWishlist();
          saveAll.textContent = page.dataset.textSavedAll || 'Saved';
          saveAll.disabled = true;
        };
      });
  };
  syncWishlist();
  renderWishlistPage();

  /* ---------- Product gallery: swipe dots, arrows + full-screen zoom ---------- */
  const initGallery = () => {
    document.querySelectorAll('[data-gallery]').forEach((gallery) => {
      if (gallery.dataset.ready) return;
      gallery.dataset.ready = 'true';
      const track = gallery.querySelector('[data-gallery-track]');
      const items = track ? Array.from(track.querySelectorAll('[data-gallery-item]')) : [];
      const dots = Array.from(gallery.querySelectorAll('[data-gallery-dot]'));
      const prevBtn = gallery.querySelector('[data-gallery-prev]');
      const nextBtn = gallery.querySelector('[data-gallery-next]');
      if (!track || items.length < 2) return;

      let active = 0;
      const setActive = (idx) => {
        active = Math.max(0, Math.min(items.length - 1, idx));
        dots.forEach((d, i) => {
          d.classList.toggle('is-active', i === active);
          if (i === active) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
        });
        if (prevBtn) prevBtn.disabled = active === 0;
        if (nextBtn) nextBtn.disabled = active === items.length - 1;
      };

      let lockedUntil = 0;
      const goTo = (idx) => {
        const clamped = Math.max(0, Math.min(items.length - 1, idx));
        const target = items[clamped];
        if (!target) return;
        setActive(clamped);
        lockedUntil = Date.now() + 500;
        const horizontal = track.scrollWidth > track.clientWidth + 4;
        if (horizontal) {
          const trackRect = track.getBoundingClientRect();
          const itemRect = target.getBoundingClientRect();
          track.scrollTo({ left: track.scrollLeft + (itemRect.left - trackRect.left), behavior: 'smooth' });
        } else {
          target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      };

      gallery._goTo = goTo;
      gallery._goToMedia = (mediaId) => {
        if (!mediaId) return;
        const idx = items.findIndex((it) => it.dataset.mediaId === String(mediaId));
        if (idx >= 0) goTo(idx);
      };

      dots.forEach((d, i) => d.addEventListener('click', () => goTo(i)));
      prevBtn && prevBtn.addEventListener('click', () => goTo(active - 1));
      nextBtn && nextBtn.addEventListener('click', () => goTo(active + 1));

      let ticking = false;
      track.addEventListener('scroll', () => {
        if (ticking || Date.now() < lockedUntil) return;
        ticking = true;
        requestAnimationFrame(() => {
          const tr = track.getBoundingClientRect();
          const mid = tr.left + tr.width / 2;
          let best = 0, dist = Infinity;
          items.forEach((it, i) => {
            const ir = it.getBoundingClientRect();
            const d = Math.abs((ir.left + ir.width / 2) - mid);
            if (d < dist) { dist = d; best = i; }
          });
          setActive(best);
          ticking = false;
        });
      }, { passive: true });
      setActive(0);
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
  document.addEventListener('shopify:section:load', () => { initGallery(); syncWishlist(); renderWishlistPage(); });

  /* ---------- Page-to-page: a slim progress bar + gentle fade while the next page loads ---------- */
  const navBar = document.querySelector('[data-nav-progress]');
  let navTimer;
  const navStart = () => {
    if (!navBar) return;
    clearTimeout(navTimer);
    navBar.classList.remove('is-done');
    navBar.classList.add('is-active');
    document.documentElement.classList.add('is-navigating');
    // If nothing happens (download, blocked navigation) fade the bar away again.
    navTimer = setTimeout(navDone, 12000);
  };
  const navDone = () => {
    if (!navBar) return;
    clearTimeout(navTimer);
    document.documentElement.classList.remove('is-navigating');
    if (!navBar.classList.contains('is-active')) return;
    navBar.classList.add('is-done');
    setTimeout(() => navBar.classList.remove('is-active', 'is-done'), 450);
  };
  // Listen on window so every other click handler (drawer, search panel, toasts) runs first and can cancel.
  window.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, window.location.href);
    if (url.origin !== window.location.origin) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
    if (/\.(jpe?g|png|gif|webp|pdf|zip)$/i.test(url.pathname)) return;
    navStart();
  });
  window.addEventListener('submit', (e) => {
    if (e.defaultPrevented) return;
    const f = e.target;
    if (f.target === '_blank') return;
    navStart();
  });
  window.addEventListener('pageshow', navDone);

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

  /* ---------- Live search panel (header search icon) ---------- */
  const searchPanel = document.querySelector('[data-search-panel]');
  if (searchPanel) {
    const input = searchPanel.querySelector('[data-search-input]');
    const results = searchPanel.querySelector('[data-search-results]');
    const startHtml = results.innerHTML;
    const st = searchPanel.dataset;
    let lastFocus = null, controller = null, timer = null, activeIndex = -1, lastQuery = '';
    const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const money = (v) => '\u20b9' + Number(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const searchUrl = (q) => (st.catalogueUrl || '/collections/all') + '?q=' + encodeURIComponent(q);
    const img = (src) => { if (!src) return ''; const u = String(src).replace(/^\/\//, 'https://'); return u + (u.indexOf('?') > -1 ? '&' : '?') + 'width=160'; };
    const thumb = (p) => { const fi = p.featured_image; const u = p.image || (fi && typeof fi === 'object' ? fi.url : fi); return u && u !== 'null' ? u : ''; };

    const open = () => {
      lastFocus = document.activeElement;
      searchPanel.hidden = false;
      document.documentElement.classList.add('search-open');
      requestAnimationFrame(() => requestAnimationFrame(() => searchPanel.classList.add('is-open')));
      setTimeout(() => input.focus({ preventScroll: true }), 80);
    };
    const close = () => {
      if (searchPanel.hidden) return;
      ++panelSubmitToken;
      searchPanel.classList.remove('is-open');
      document.documentElement.classList.remove('search-open');
      setTimeout(() => { if (!searchPanel.classList.contains('is-open')) searchPanel.hidden = true; }, 320);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    };
    const setActive = (i) => {
      const links = Array.from(results.querySelectorAll('[data-search-hit]'));
      activeIndex = links.length ? (i + links.length) % links.length : -1;
      links.forEach((a, n) => { a.classList.toggle('is-active', n === activeIndex); a.setAttribute('aria-selected', n === activeIndex ? 'true' : 'false'); });
      if (links[activeIndex]) links[activeIndex].scrollIntoView({ block: 'nearest' });
    };
    const skeleton = () => '<div class="search-panel__list" aria-hidden="true">' + [0, 1, 2].map(() => '<div class="search-hit search-hit--skeleton"><span class="search-hit__img shimmer"></span><span class="search-hit__lines"><span class="shimmer"></span><span class="shimmer"></span></span></div>').join('') + '</div>';

    const render = (q, data) => {
      const res = (data && data.resources && data.resources.results) || {};
      const products = (res.products || []).filter((p) => !decorinIsTestProduct(p));
      const queries = (res.queries || []).filter((x) => x.text && x.text.toLowerCase() !== q.toLowerCase()).slice(0, 4);
      let html = '';
      if (queries.length) {
        html += '<p class="search-panel__label">' + esc(st.textSuggestions) + '</p><div class="search-panel__chips">' + queries.map((x) => '<button type="button" class="search-chip" data-search-term="' + esc(x.text) + '">' + esc(x.text) + '</button>').join('') + '</div>';
      }
      if (products.length) {
        html += '<p class="search-panel__label">' + esc(st.textProducts) + '</p><div class="search-panel__list" role="listbox">' + products.map((p, i) => {
          const soon = p.available === false;
          return '<a class="search-hit' + (soon ? ' is-soon' : '') + '" href="' + esc(p.url) + '" role="option" data-search-hit style="--i:' + i + '">'
            + '<span class="search-hit__img">' + (thumb(p) ? '<img src="' + esc(img(thumb(p))) + '" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'search-hit__ph\',textContent:\'\\u2726\'}))">' : '<span class="search-hit__ph">\u2726</span>') + '</span>'
            + '<span class="search-hit__text"><span class="search-hit__title">' + esc(p.title) + '</span>'
            + '<span class="search-hit__price">' + (soon ? '<em>' + esc(st.textSoon) + '</em>' : esc(money(p.price))) + '</span></span>'
            + '<span class="search-hit__arrow" aria-hidden="true">\u2192</span></a>';
        }).join('') + '</div>';
        html += '<a class="search-panel__all" href="' + esc(searchUrl(q)) + '" data-search-hit>' + esc((st.textSeeAll || '').replace('{terms}', q)) + '</a>';
      } else {
        html += '<div class="search-panel__empty"><p>' + esc((st.textNoResults || '').replace('{terms}', q)) + '</p></div>' + startHtml;
      }
      results.innerHTML = html;
      activeIndex = -1;
      input.setAttribute('aria-expanded', products.length ? 'true' : 'false');
    };

    const run = async (q) => {
      if (controller) controller.abort();
      controller = window.AbortController ? new AbortController() : null;
      searchPanel.classList.add('is-loading');
      if (!results.querySelector('.search-hit')) results.innerHTML = skeleton();
      try {
        const url = cartRoot() + 'search/suggest.json?q=' + encodeURIComponent(q)
          + '&resources[type]=product,query&resources[limit]=6&resources[options][unavailable_products]=last&resources[options][fields]=title,product_type,variants.title,tag';
        const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller ? controller.signal : undefined });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const data = await r.json();
        if (q === lastQuery) render(q, data);
      } catch (err) {
        if (err.name === 'AbortError') return;
        if (q === lastQuery) render(q, null);
      } finally {
        if (q === lastQuery) searchPanel.classList.remove('is-loading');
      }
    };

    input.addEventListener('input', () => {
      const q = input.value.trim();
      lastQuery = q;
      clearTimeout(timer);
      if (!q) { if (controller) controller.abort(); searchPanel.classList.remove('is-loading'); results.innerHTML = startHtml; input.setAttribute('aria-expanded', 'false'); return; }
      timer = setTimeout(() => run(q), 180);
    });
    let panelSubmitToken = 0;
    const submitPanelSearch = async (activeLink = null) => {
      const value = input.value;
      const q = value.trim();
      if (!q) return;
      const token = ++panelSubmitToken;
      const target = await decorinTestLink(cartRoot() + 'search', q);
      if (token !== panelSubmitToken || input.value !== value || searchPanel.hidden) return;
      if (target) { window.location.assign(target); return; }
      if (activeLink?.isConnected) { activeLink.click(); return; }
      window.location.href = searchUrl(q);
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIndex + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIndex - 1); }
      else if (e.key === 'Enter') {
        const links = results.querySelectorAll('[data-search-hit]');
        if (activeIndex > -1 && links[activeIndex]) { e.preventDefault(); submitPanelSearch(links[activeIndex]); }
      }
    });
    searchPanel.addEventListener('click', (e) => {
      if (e.target.closest('[data-search-close]')) { close(); return; }
      const chip = e.target.closest('[data-search-term]');
      if (chip) { input.value = chip.dataset.searchTerm; input.dispatchEvent(new Event('input')); input.focus(); }
    });
    searchPanel.querySelector('[data-search-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      submitPanelSearch();
    });
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-search-open]');
      if (!trigger || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      open();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !searchPanel.hidden) close();
      // Keep Tab inside the open search panel (the page behind it is covered).
      if (e.key === 'Tab' && !searchPanel.hidden) {
        const f = Array.from(searchPanel.querySelectorAll('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')).filter((el) => el.offsetParent !== null);
        if (f.length) {
          const first = f[0], last = f[f.length - 1];
          if (!searchPanel.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
          else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      // "/" opens search from anywhere (except while typing)
      if (e.key === '/' && searchPanel.hidden && !/input|textarea|select/i.test((e.target.tagName || '')) && !e.target.isContentEditable) { e.preventDefault(); open(); }
    });
  }

  /* ---------- Cookie consent (Shopify Customer Privacy API) ---------- */
  const consentBox = document.querySelector('[data-consent]');
  if (consentBox) {
    const LOCAL_KEY = 'decorin:consent';
    const localGet = () => { try { return localStorage.getItem(LOCAL_KEY) || ''; } catch (e) { return ''; } };
    const localSet = (v) => { try { localStorage.setItem(LOCAL_KEY, v); } catch (e) { /* private mode */ } };
    const showBanner = () => {
      consentBox.hidden = false;
      document.documentElement.classList.add('consent-on');
      requestAnimationFrame(() => requestAnimationFrame(() => consentBox.classList.add('is-visible')));
    };
    const hideBanner = () => {
      consentBox.classList.remove('is-visible');
      document.documentElement.classList.remove('consent-on');
      setTimeout(() => { consentBox.hidden = true; }, 450);
    };
    const privacy = () => window.Shopify && window.Shopify.customerPrivacy;
    const undecided = () => {
      const api = privacy();
      if (api && api.currentVisitorConsent) {
        const c = api.currentVisitorConsent() || {};
        return !c.analytics && !c.marketing && !c.preferences;
      }
      return !localGet();
    };
    const record = (all) => {
      const choice = { analytics: all, marketing: all, preferences: all };
      localSet(all ? 'all' : 'essential');
      const api = privacy();
      if (api && api.setTrackingConsent) api.setTrackingConsent(choice, () => {});
      hideBanner();
    };
    consentBox.addEventListener('click', (e) => {
      if (e.target.closest('[data-consent-accept]')) record(true);
      else if (e.target.closest('[data-consent-decline]')) record(false);
    });
    document.addEventListener('click', (e) => { if (e.target.closest('[data-consent-open]')) showBanner(); });
    const start = () => { if (undecided()) setTimeout(showBanner, 1200); };
    if (window.Shopify && typeof window.Shopify.loadFeatures === 'function') {
      window.Shopify.loadFeatures([{ name: 'consent-tracking-api', version: '1.0' }], (error) => { if (!error) start(); else if (!localGet()) setTimeout(showBanner, 1200); });
    } else {
      start();
    }
  }

  /* ---------- Instant page loads: fetch the next page while the pointer rests on a link ----------
     Chrome and Edge use the speculation rules in layout/theme.liquid. Other browsers get this
     lighter fallback. Cart, checkout and account links are never fetched early. */
  (() => {
    if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) return;
    const conn = navigator.connection;
    if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ''))) return;
    const done = new Set();
    const skip = /^\/(cart|checkout|checkouts|account|apps|services|password|policies)(\/|$)/;
    const ok = (a) => a && a.href && a.origin === location.origin && !a.hasAttribute('download') && a.target !== '_blank'
      && !skip.test(a.pathname) && !a.closest('[data-no-prefetch]') && !(a.pathname === location.pathname && a.search === location.search);
    const prefetch = (a) => {
      if (done.has(a.href) || done.size > 30) return;
      done.add(a.href);
      const link = document.createElement('link');
      link.rel = 'prefetch'; link.href = a.href;
      document.head.appendChild(link);
    };
    let timer;
    const linkOf = (e) => (e.target.closest ? e.target.closest('a[href]') : null);
    document.addEventListener('mouseover', (e) => { const a = linkOf(e); if (!ok(a)) return; clearTimeout(timer); timer = setTimeout(() => prefetch(a), 80); }, { passive: true });
    document.addEventListener('mouseout', () => clearTimeout(timer), { passive: true });
    document.addEventListener('touchstart', (e) => { const a = linkOf(e); if (ok(a)) prefetch(a); }, { passive: true });
  })();

  /* ---------- Offline: a calm note instead of the browser's error page ---------- */
  (() => {
    const bar = document.querySelector('[data-net-status]');
    if (!bar) return;
    let pending = null;
    let hideTimer;
    const show = (text, mode) => {
      clearTimeout(hideTimer);
      bar.querySelector('[data-net-text]').textContent = text;
      bar.dataset.mode = mode;
      bar.hidden = false;
      requestAnimationFrame(() => bar.classList.add('is-visible'));
    };
    const hide = () => { bar.classList.remove('is-visible'); hideTimer = setTimeout(() => { bar.hidden = true; }, 400); };
    window.addEventListener('offline', () => show(bar.dataset.textOffline, 'offline'));
    window.addEventListener('online', () => {
      show(bar.dataset.textOnline, 'online');
      if (pending) { const url = pending; pending = null; window.location.href = url; return; }
      hideTimer = setTimeout(hide, 2500);
    });
    if (navigator.onLine === false) show(bar.dataset.textOffline, 'offline');
    // A link tapped while offline is held, then opened the moment the connection returns.
    document.addEventListener('click', (e) => {
      if (navigator.onLine !== false || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.origin !== location.origin || a.hasAttribute('download')) return;
      if (a.pathname === location.pathname && a.search === location.search) return; // same-page jump links still work
      e.preventDefault();
      pending = a.href;
      show(bar.dataset.textWait, 'offline');
    });
  })();

  /* ---------- Product cards: cycle through all product photos on hover (mouse/trackpad screens only).
     Starts on the thumbnail image, loads extra photos lazily on hover, waits for in-flight photos instead
     of skipping them, and resets cleanly to thumbnail on leave. ---------- */
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)');
  const loadHoverImg = (img) => {
    if (!img.dataset.hoverSrc) return;
    img.addEventListener('load', () => img.classList.add('is-ready'), { once: true });
    img.addEventListener('error', () => { img.dataset.hoverError = '1'; }, { once: true });
    if (img.dataset.hoverSrcset) img.srcset = img.dataset.hoverSrcset;
    img.src = img.dataset.hoverSrc;
    delete img.dataset.hoverSrc;
    if (img.complete && img.naturalWidth) img.classList.add('is-ready');
  };
  const prepHover = (root) => {
    if (!fineHover.matches) return;
    const cards = root.matches && root.matches('.product-card')
      ? [root]
      : Array.from(root.querySelectorAll('.product-card'));
    cards.forEach((card) => {
      if (card._hoverCycle) return;
      const media = card.querySelector('.product-card__media--hover');
      if (!media) return;
      const alts = Array.from(media.querySelectorAll('.product-card__img--alt'));
      if (!alts.length) return;
      card._hoverCycle = true;
      const INTERVAL = 1200; // ms per photo (starts on thumbnail, then cycles through all photos)
      let timer = 0, idx = 0, hovered = false, waitingImg = null, waitingFn = null;

      const clearWait = () => {
        if (waitingImg && waitingFn) {
          waitingImg.removeEventListener('load', waitingFn);
          waitingImg.removeEventListener('error', waitingFn);
        }
        waitingImg = null;
        waitingFn = null;
      };

      const show = (nextIdx) => {
        idx = nextIdx;
        alts.forEach((im, i) => im.classList.toggle('is-showing', i === idx - 1));
        media.classList.toggle('is-cycling-alt', idx > 0);
      };

      const schedule = (ms = INTERVAL) => {
        clearTimeout(timer);
        if (hovered) timer = setTimeout(step, ms);
      };

      const step = () => {
        if (!hovered) return;
        clearWait();
        const total = alts.length + 1;
        const nextIdx = (idx + 1) % total;
        if (nextIdx === 0) { show(0); schedule(); return; }
        const img = alts[nextIdx - 1];
        if (img.classList.contains('is-ready') || (img.complete && img.naturalWidth)) {
          img.classList.add('is-ready');
          show(nextIdx);
          schedule();
          return;
        }
        if (img.dataset.hoverError) {
          idx = nextIdx; // skip permanently failed image
          schedule(0);
          return;
        }
        // Still downloading: wait for this photo to finish instead of skipping back to Photo 1.
        waitingImg = img;
        waitingFn = () => {
          clearWait();
          if (!hovered) return;
          if (img.classList.contains('is-ready') || (img.complete && img.naturalWidth)) {
            img.classList.add('is-ready');
            show(nextIdx);
            schedule();
          } else {
            idx = nextIdx;
            schedule(0);
          }
        };
        img.addEventListener('load', waitingFn, { once: true });
        img.addEventListener('error', waitingFn, { once: true });
        timer = setTimeout(waitingFn, 2500);
      };

      const stop = () => {
        hovered = false;
        clearTimeout(timer);
        timer = 0;
        clearWait();
        if (idx !== 0) show(0);
      };

      card.addEventListener('pointerenter', (e) => {
        if ((e.pointerType !== 'mouse' && e.pointerType !== 'pen') || reduceMotion()) return;
        hovered = true;
        alts.forEach(loadHoverImg);
        clearTimeout(timer);
        clearWait();
        if (idx !== 0) show(0); // always start hover on the thumbnail image
        schedule();
      });
      card.addEventListener('pointerleave', stop);
    });
  };

  /* ---------- Scroll reveals: content below the fold rises in gently, cards in a quick cascade ---------- */
  /* ---------- Scroll moments: the hero melts away, a gold thread stitches down the page (desktop only;
     disabled on phones/touchscreens so touch momentum scrolling stays native 60/120fps) ---------- */
  (() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const desktopFine = window.matchMedia('(min-width: 990px) and (hover: hover) and (pointer: fine)').matches;
    if (still || !desktopFine) return;
    const hero = document.querySelector('.hero');
    const thread = document.createElement('div');
    thread.className = 'scroll-thread';
    thread.setAttribute('aria-hidden', 'true');
    thread.innerHTML = '<span class="scroll-thread__line"></span><span class="scroll-thread__needle"></span>';
    document.body.appendChild(thread);
    if (hero) hero.classList.add('is-melting');
    let frame = 0, lastHp = -1, lastSp = -1;
    const update = () => {
      frame = 0;
      // Batch all layout reads before any style/class writes to avoid forced reflows.
      const y = window.scrollY, vh = window.innerHeight;
      const heroH = hero ? (hero.offsetHeight || vh) : 0;
      const heroTop = hero ? hero.offsetTop : 0;
      const max = document.documentElement.scrollHeight - vh;

      if (hero) {
        const hp = Math.min(1, Math.max(0, (y - heroTop) / heroH));
        if (Math.abs(hp - lastHp) > 0.001 || (hp === 0 && lastHp !== 0) || (hp === 1 && lastHp !== 1)) { hero.style.setProperty('--hp', hp.toFixed(4)); lastHp = hp; }
      }
      const sp = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      if (Math.abs(sp - lastSp) > 0.0005 || sp === 1 || sp === 0) { thread.style.setProperty('--sp', sp.toFixed(4)); lastSp = sp; }
      thread.classList.toggle('is-on', max > vh * 0.6 && y > 24); // only on pages long enough to need it
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue, { passive: true });
    window.addEventListener('load', queue);
    queue();
  })();

  /* ---------- Micro-interactions: headings word by word, magnetic gold buttons, product card tilt ---------- */
  (() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // Section headings rise in word by word (.split-words in base.css). Elements inside a heading
    // (a gold <em>, the "Let us know" line) move as one piece; block-level ones keep their own line.
    const HEADINGS = '.section-title, .about__title, .about__h2, .contact__title, .faq__title, .interest__heading, .reviews__heading, .wishlist__title, .not-found__title, .product__title';
    if (!still && 'IntersectionObserver' in window) {
      const split = (h, blockMap) => {
        if (h.dataset.split) return;
        h.dataset.split = '1';
        let i = 0;
        const frag = document.createDocumentFragment();
        const wrap = (node, block) => { const w = document.createElement('span'); w.className = 'w' + (block ? ' w--block' : ''); w.style.setProperty('--i', i++); w.appendChild(node); return w; };
        Array.from(h.childNodes).forEach((n) => {
          if (n.nodeType === 3) {
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              frag.appendChild(/^\s+$/.test(part) ? document.createTextNode(part) : wrap(document.createTextNode(part)));
            });
          } else if (n.nodeType === 1 && n.nodeName !== 'BR') {
            frag.appendChild(wrap(n, blockMap.has(n) ? blockMap.get(n) : getComputedStyle(n).display === 'block'));
          } else frag.appendChild(n);
        });
        h.textContent = '';
        h.appendChild(frag);
        h.classList.add('split-words');
      };
      const pendingHeadings = new Set();
      const show = (h, tries = 0) => {
        pendingHeadings.delete(h);
        const parent = h.closest('.will-reveal');
        if (parent && !parent.classList.contains('is-revealed') && tries < 8) { setTimeout(() => show(h, tries + 1), 120); return; } // its block is still hidden
        h.classList.add('words-in');
      };
      const io = new IntersectionObserver((entries) => entries.forEach((en) => {
        if (en.isIntersecting || en.boundingClientRect.top < window.innerHeight) { io.unobserve(en.target); show(en.target); }
      }), { threshold: 0.01, rootMargin: '0px 0px -2% 0px' });
      // Read display styles for all heading child elements in one pass before mutating any heading DOM.
      const headings = Array.from(document.querySelectorAll(HEADINGS)).filter((h) => !h.dataset.split && h.textContent.trim());
      const blockMap = new WeakMap();
      headings.forEach((h) => {
        for (const n of h.childNodes) {
          if (n.nodeType === 1 && n.nodeName !== 'BR') blockMap.set(n, getComputedStyle(n).display === 'block');
        }
      });
      headings.forEach((h) => { split(h, blockMap); pendingHeadings.add(h); io.observe(h); });
      // Fast-scroll safety net: reveal any heading already in or scrolled past the viewport.
      let hScrollRaf = 0;
      const sweepHeadings = () => {
        hScrollRaf = 0;
        const vh = window.innerHeight;
        const ready = [];
        pendingHeadings.forEach((h) => { if (h.getBoundingClientRect().top < vh) ready.push(h); });
        ready.forEach((h) => { io.unobserve(h); show(h); });
        if (!pendingHeadings.size) window.removeEventListener('scroll', onHeadingScroll);
      };
      const onHeadingScroll = () => { if (!hScrollRaf) hScrollRaf = requestAnimationFrame(sweepHeadings); };
      if (pendingHeadings.size) window.addEventListener('scroll', onHeadingScroll, { passive: true });
    }
    document.documentElement.classList.add('words-ready'); // lifts the first-paint hiding in base.css

    if (still || !finePointer) return;

    // Gold buttons lean a few pixels toward the cursor (--mx/--my feed the hover transform in base.css)
    document.addEventListener('pointerover', (e) => {
      const btn = e.target.closest && e.target.closest('.button--gold');
      if (!btn || btn._magnet) return;
      btn._magnet = true;
      btn.addEventListener('pointermove', (ev) => {
        const r = btn.getBoundingClientRect();
        btn.style.setProperty('--mx', (((ev.clientX - r.left) / r.width - 0.5) * 8).toFixed(1) + 'px');
        btn.style.setProperty('--my', (((ev.clientY - r.top) / r.height - 0.5) * 6).toFixed(1) + 'px');
      });
      btn.addEventListener('pointerleave', () => { btn.style.removeProperty('--mx'); btn.style.removeProperty('--my'); });
    });

    // Product cards: soft 3D tilt toward the cursor, a glint that follows it and a gold line tracing the edge
    document.addEventListener('pointerover', (e) => {
      const media = e.target.closest && e.target.closest('.product-card__media');
      if (!media || media._tilt) return;
      media._tilt = true;
      if (!media.querySelector('.card-fx')) {
        media.insertAdjacentHTML('beforeend', '<span class="card-fx" aria-hidden="true"><span class="card-fx__glint"></span>'
          + '<svg class="card-fx__trace"><rect x="0" y="0" width="100%" height="100%" rx="16" ry="16" pathLength="1"/></svg></span>');
      }
      let raf = 0;
      const move = (ev) => {
        const r = media.getBoundingClientRect();
        const px = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), py = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          media.style.setProperty('--ry', ((px - 0.5) * 7).toFixed(2) + 'deg');
          media.style.setProperty('--rx', ((0.5 - py) * 7).toFixed(2) + 'deg');
          media.style.setProperty('--gx', (px * 100).toFixed(1) + '%');
          media.style.setProperty('--gy', (py * 100).toFixed(1) + '%');
        });
      };
      media.addEventListener('pointerenter', () => media.classList.add('is-tilting'));
      media.addEventListener('pointermove', move);
      media.addEventListener('pointerleave', () => {
        cancelAnimationFrame(raf);
        media.classList.remove('is-tilting');
        media.style.removeProperty('--rx'); media.style.removeProperty('--ry');
      });
      media.classList.add('is-tilting');
      move(e);
    });
  })();

  /* ---------- Embroidery stitch-in (corner + footer lace): see .emb-anim in base.css ---------- */
  (() => {
    const svgs = document.querySelectorAll('.emb-anim');
    if (!svgs.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const STITCH = 1.6; // seconds the visible part of the thread takes to draw
    const start = (svg) => {
      let dur = STITCH;
      if (svg.hasAttribute('data-emb-centre')) {
        // the footer lace is drawn wide and cropped at the sides (slice): stretch the total time so the part
        // on screen still takes STITCH seconds, whatever the screen width
        const vb = svg.viewBox.baseVal, r = svg.getBoundingClientRect();
        const scale = Math.max(r.width / vb.width, r.height / vb.height) || 1;
        const frac = Math.min(1, (r.width / scale) / vb.width);
        dur = STITCH / Math.max(frac, 0.1);
      }
      svg.style.setProperty('--emb-dur', dur.toFixed(2) + 's');
      svg.classList.add('is-stitched');
    };
    if (!('IntersectionObserver' in window)) { svgs.forEach(start); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting && en.boundingClientRect.width) { io.unobserve(en.target); start(en.target); }
    }), { threshold: 0.35 });
    svgs.forEach((svg) => io.observe(svg));
  })();

  /* Subtle scroll-reveal reserved for major editorial landmarks only (never individual product cards or utility lists). */
  const REVEAL = [
    '.highlights__head', '.carousel', '.budget-strip', '.features__head',
    '.interest__layout', '.about__founders', '.about__origin',
  ].join(', ');
  const motionOK = 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let revealBatch = [];
  let revealFrame = 0;
  const revealSeen = new WeakSet();
  const finishReveal = (el) => { el.classList.remove('will-reveal', 'is-revealed'); el.style.removeProperty('--reveal-delay'); };
  const revealIO = motionOK ? new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { revealIO.unobserve(en.target); revealBatch.push(en.target); } });
    if (!revealBatch.length || revealFrame) return;
    revealFrame = requestAnimationFrame(() => {
      revealFrame = 0;
      const batch = revealBatch.map((el) => ({ el, r: el.getBoundingClientRect() }))
        .sort((a, b) => (Math.round(a.r.top) - Math.round(b.r.top)) || (a.r.left - b.r.left));
      revealBatch = [];
      batch.forEach(({ el }, i) => {
        el.style.setProperty('--reveal-delay', `${Math.min(i, 2) * 0.05}s`);
        el.classList.add('is-revealed');
        const done = (e) => {
          if (e && (e.target !== el || e.propertyName !== 'transform')) return;
          el.removeEventListener('transitionend', done);
          finishReveal(el);
        };
        el.addEventListener('transitionend', done);
        setTimeout(done, 1200);
      });
    });
  }, { rootMargin: '0px 0px -2% 0px' }) : null;
  const prepReveal = (root) => {
    if (!revealIO) return;
    const els = root.matches && root.matches(REVEAL) ? [root] : [];
    root.querySelectorAll(REVEAL).forEach((el) => els.push(el));
    if (!els.length) return;
    // Pass 1 (reads only): measure every candidate before mutating any classes to avoid layout thrashing.
    const fold = window.innerHeight * 0.94;
    const measured = [];
    els.forEach((el) => {
      // Tracked per element (not with an attribute) so copies of old HTML, e.g. the catalogue
      // restored after clearing a search, are handled afresh instead of staying hidden.
      if (revealSeen.has(el)) return;
      revealSeen.add(el);
      const skip = !!(el.closest('[data-cart-drawer], .search-panel, [data-facets-drawer], [hidden]')
        || (el.parentElement && el.parentElement.closest('.will-reveal')));
      const r = skip ? null : el.getBoundingClientRect();
      measured.push({ el, skip, r });
    });
    // Pass 2 (writes only): apply reveal classes in one batch.
    const willRevealSet = new WeakSet();
    measured.forEach(({ el, skip, r }) => {
      let ancestorMarked = false;
      for (let p = el.parentElement; p; p = p.parentElement) {
        if (willRevealSet.has(p)) { ancestorMarked = true; break; }
      }
      if (skip || ancestorMarked || r.top < fold || (!r.width && !r.height)) { // already on screen (or not shown): never hide it
        finishReveal(el);
        return;
      }
      willRevealSet.add(el);
      el.classList.remove('is-revealed');
      el.classList.add('will-reveal');
      revealIO.observe(el);
    });
  };

  /* ---------- Catalogue: the next page loads in by itself as the shopper nears the end ---------- */
  const infiniteSeen = new WeakSet();
  const initInfinite = (root) => {
    const boxes = root.matches && root.matches('[data-infinite]') ? [root] : Array.from(root.querySelectorAll('[data-infinite]'));
    boxes.forEach((box) => {
      if (infiniteSeen.has(box) || !window.fetch) return;
      infiniteSeen.add(box);
      const scope = box.closest('[data-results]') || document;
      const sectionId = scope.dataset ? scope.dataset.results : '';
      const nav = box.previousElementSibling && box.previousElementSibling.matches('.pagination') ? box.previousElementSibling : null;
      const status = box.querySelector('[data-infinite-status]');
      const more = box.querySelector('[data-infinite-more]');
      const end = box.querySelector('[data-infinite-end]');
      let next = box.dataset.nextUrl;
      let busy = false;
      let failed = false;
      if (nav) nav.hidden = true;
      box.classList.add('is-active');
      const near = () => box.isConnected && box.getBoundingClientRect().top < window.innerHeight + 900;
      const load = async () => {
        if (busy || !next || !box.isConnected) return;
        busy = true; failed = false;
        box.classList.add('is-loading'); more.hidden = true;
        status.textContent = box.dataset.textLoading || '';
        try {
          const url = sectionId ? `${next}${next.includes('?') ? '&' : '?'}section_id=${encodeURIComponent(sectionId)}` : next;
          const res = await fetch(url, { headers: { Accept: 'text/html' } });
          if (!res.ok) throw new Error(res.status);
          const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
          const grid = scope.querySelector('.product-grid');
          const freshGrid = doc.querySelector('.product-grid');
          if (!grid || !freshGrid || !box.isConnected) throw new Error('no grid');
          const shown = new Set(Array.from(grid.querySelectorAll('.product-card__link')).map((a) => a.getAttribute('href')));
          let added = 0;
          Array.from(freshGrid.children).forEach((item) => {
            const link = item.querySelector('.product-card__link');
            if (link && shown.has(link.getAttribute('href'))) return; // the order shifted between pages
            grid.appendChild(document.adoptNode(item));
            added += 1;
          });
          fixTexts(grid); markImages(grid); syncWishlist();
          const freshBox = doc.querySelector('[data-infinite]');
          next = freshBox ? freshBox.dataset.nextUrl : null;
          status.textContent = (box.dataset.textLoaded || '').replace('[count]', added);
          if (!next) {
            io.disconnect();
            box.classList.add('is-done');
            end.hidden = false;
          }
        } catch (err) {
          failed = true;
          status.textContent = '';
          more.hidden = false; // tap to try again (e.g. after a dropped connection)
        } finally {
          busy = false;
          box.classList.remove('is-loading');
        }
        if (next && !failed && near()) requestAnimationFrame(load); // short page: keep going
      };
      more.addEventListener('click', load);
      const io = new IntersectionObserver(([en]) => { if (en.isIntersecting && !failed) load(); }, { rootMargin: '0px 0px 900px 0px' });
      io.observe(box);
    });
  };

  /* Run the above on the page now, and on anything added later (filters, live search, wishlist). */
  const enhance = (root) => { prepHover(root); prepReveal(root); initInfinite(root); };
  requestAnimationFrame(() => enhance(document));
  let enhanceQueue = null;
  new MutationObserver((muts) => {
    muts.forEach((m) => {
      if (m.target && m.target.classList && (m.target.classList.contains('stardust') || m.target.classList.contains('card-fx'))) return;
      m.addedNodes.forEach((n) => {
        if (n.nodeType !== 1 || n.tagName === 'I') return;
        if (!enhanceQueue) { enhanceQueue = new Set(); queueMicrotask(() => { const q = enhanceQueue; enhanceQueue = null; q.forEach((el) => el.isConnected && enhance(el)); }); }
        enhanceQueue.add(n);
      });
    });
  }).observe(document.body, { childList: true, subtree: true });

  /* ---------- Announcement: Santa's sleigh towing a waving banner with the messages ----------
     One sleigh at a time flies in from the right. The banner is an SVG ribbon whose wave travels
     from the pole to the forked tail; the text rides the same wave (textPath). When the tail has
     left the screen there's a short pause, then the next flight. Hovering pauses the flight. */
  const initSleigh = (bar) => {
    if (!bar || bar._sleigh) return;
    bar._sleigh = true;
    const run = bar.querySelector('[data-sleigh-run]');
    const svg = bar.querySelector('[data-sleigh-banner]');
    let messages = [];
    try { messages = JSON.parse(bar.dataset.messages || '[]').map((m) => String(m).trim()).filter(Boolean); } catch (e) { messages = []; }
    if (!run || !svg || !messages.length || !run.animate) { bar.classList.add('is-static'); return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const NS = 'http://www.w3.org/2000/svg';
    const uid = `Slg${Math.random().toString(36).slice(2, 7)}`;
    const make = (tag, attrs, parent) => {
      const node = document.createElementNS(NS, tag);
      Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
      if (parent) parent.appendChild(node);
      return node;
    };
    const fillText = (text) => {
      text.setAttribute('xml:space', 'preserve');
      messages.forEach((m, i) => {
        if (i) make('tspan', { class: 'sleigh__sep', dx: '8' }, text).textContent = '\u00A0\u00A0\u2726\u00A0\u00A0';
        const span = make('tspan', i ? { dx: '8' } : {}, text);
        span.textContent = m;
      });
    };

    // Firefox can't hand a large animated SVG to the graphics card, so it redraws the waving ribbon
    // on every frame and the flight stutters. There the banner is built from plain HTML (like the old
    // text ticker, which Firefox moves smoothly) with a light flutter.
    const plain = /firefox/i.test(navigator.userAgent);
    let builtFor = '';
    const buildPlain = () => {
      if (builtFor) return;
      builtFor = 'plain';
      svg.style.display = 'none';
      const ribbon = document.createElement('span');
      ribbon.className = 'sleigh__ribbon';
      ribbon.innerHTML = '<svg class="sleigh__rope" viewBox="0 0 30 30" width="30" height="30" aria-hidden="true"><path d="M0,15 L18,15 L29,5 M18,15 L29,25" fill="none" stroke="#e6c27c" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="sleigh__pole"></span><span class="sleigh__flag"><span class="sleigh__flag-text"></span></span>';
      const textEl = ribbon.querySelector('.sleigh__flag-text');
      messages.forEach((m, i) => {
        if (i) { const sep = document.createElement('span'); sep.className = 'sleigh__flag-sep'; sep.textContent = '\u2726'; textEl.appendChild(sep); }
        textEl.appendChild(document.createTextNode(m));
      });
      svg.after(ribbon);
    };
    const build = () => {
      if (plain) { buildPlain(); return; }
      const small = window.innerWidth < 750;
      const key = small ? 's' : 'l';
      if (builtFor === key) return;
      builtFor = key;
      const h = small ? 18 : 20;          // ribbon height
      const A = small ? 2.4 : 3.2;        // wave height at the free end
      const lambda = small ? 120 : 150;   // wave length
      const rope = small ? 22 : 30;       // tow rope length
      const H = Math.ceil(h + 2 * A + 8);
      svg.textContent = '';
      svg.setAttribute('height', H); svg.setAttribute('width', 10);
      // Measure the text with the real font.
      const probe = make('text', { class: 'sleigh__text', x: 0, y: H / 2 }, svg);
      fillText(probe);
      const textW = probe.getBBox().width;
      probe.remove();
      const x0 = rope;
      const L = Math.ceil(textW + 52);
      const x1 = x0 + L;
      const W = x1 + 4;
      svg.setAttribute('width', W);
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const mid = H / 2;
      const k = (2 * Math.PI) / lambda;
      const amp = (x) => { const t = Math.min(1, (x - x0) / 170); return A * t * t * (3 - 2 * t); };
      const yAt = (x, ph) => mid + amp(x) * Math.sin(k * (x - x0) - ph);
      const FRAMES = 12;
      const step = 8;
      const centre = [];
      const band = [];
      for (let f = 0; f <= FRAMES; f++) {
        const ph = (2 * Math.PI * (f % FRAMES)) / FRAMES;
        const xs = [];
        for (let x = x0; x < x1; x += step) xs.push(x);
        xs.push(x1);
        const pt = (x, dy) => `${x.toFixed(1)},${(yAt(x, ph) + dy).toFixed(2)}`;
        centre.push(`M${xs.map((x) => pt(x, 0)).join(' L')}`);
        const top = xs.map((x) => pt(x, -h / 2));
        const notch = pt(x1 - 13, 0);
        const bottom = xs.slice().reverse().map((x) => pt(x, h / 2));
        band.push(`M${top.join(' L')} L${notch} L${bottom.join(' L')} Z`);
      }
      const dur = '1.9s';
      const defs = make('defs', {}, svg);
      const cloth = make('linearGradient', { id: `${uid}Cloth`, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      [['0', '#fbe6ae'], ['.5', '#e8c47c'], ['1', '#c4944a']].forEach(([o, c]) => make('stop', { offset: o, 'stop-color': c }, cloth));
      const folds = make('linearGradient', { id: `${uid}Folds`, gradientUnits: 'userSpaceOnUse', x1: x0, y1: 0, x2: x0 + lambda, y2: 0, spreadMethod: 'repeat' }, defs);
      [['0', 'rgba(255,255,255,0)'], ['.25', 'rgba(255,255,255,.34)'], ['.5', 'rgba(255,255,255,0)'], ['.75', 'rgba(60,35,5,.2)'], ['1', 'rgba(255,255,255,0)']].forEach(([o, c]) => make('stop', { offset: o, 'stop-color': c }, folds));
      make('animateTransform', { attributeName: 'gradientTransform', type: 'translate', from: '0 0', to: `${lambda} 0`, dur, repeatCount: 'indefinite' }, folds);
      const fade = make('linearGradient', { id: `${uid}Fade`, gradientUnits: 'userSpaceOnUse', x1: x0, y1: 0, x2: x0 + 170, y2: 0 }, defs);
      [['0', '#000'], ['1', '#fff']].forEach(([o, c]) => make('stop', { offset: o, 'stop-color': c }, fade));
      const mask = make('mask', { id: `${uid}Mask`, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H }, defs);
      make('rect', { x: 0, y: 0, width: W, height: H, fill: `url(#${uid}Fade)` }, mask);
      const wave = (node, values) => make('animate', { attributeName: 'd', dur, repeatCount: 'indefinite', values: values.join(';') }, node);
      // Tow rope: one line from the sleigh, forking to the top and bottom of the pole.
      make('path', { d: `M0,${mid} L${x0 - 12},${mid} L${x0 - 1},${mid - h / 2} M${x0 - 12},${mid} L${x0 - 1},${mid + h / 2}`, fill: 'none', stroke: '#e6c27c', 'stroke-width': 1, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);
      // Ribbon, its moving folds, and a fine edge.
      const base = make('path', { d: band[0], fill: `url(#${uid}Cloth)`, stroke: 'rgba(120,82,28,.45)', 'stroke-width': 0.6 }, svg);
      wave(base, band);
      const shade = make('path', { d: band[0], fill: `url(#${uid}Folds)`, mask: `url(#${uid}Mask)` }, svg);
      wave(shade, band);
      // Pole the ribbon is sewn to.
      make('rect', { x: x0 - 2, y: mid - h / 2 - 3, width: 2.6, height: h + 6, rx: 1.3, fill: '#b98b3f' }, svg);
      // Text riding the wave.
      const path = make('path', { id: `${uid}Line`, d: centre[0], fill: 'none' }, defs);
      wave(path, centre);
      const text = make('text', { class: 'sleigh__text', 'dominant-baseline': 'central' }, svg);
      const tp = make('textPath', { href: `#${uid}Line`, startOffset: 24 }, text);
      tp.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', `#${uid}Line`);
      fillText(tp);
    };

    const speed = Math.max(20, Number(bar.dataset.speed) || 80);
    const pause = Math.max(0, Number(bar.dataset.pause) || 0) * 1000;
    let anim = null;
    let timer = 0;
    let hovering = false;
    const fly = () => {
      build();
      const barW = bar.clientWidth;
      const runW = run.getBoundingClientRect().width;
      const distance = barW + runW + 20;
      if (svg.unpauseAnimations) svg.unpauseAnimations();
      run.classList.add('is-flying');
      anim = run.animate(
        [{ transform: `translateX(${barW + 10}px)` }, { transform: `translateX(${-runW - 10}px)` }],
        { duration: (distance / speed) * 1000, easing: 'linear' }
      );
      if (hovering) anim.pause();
      anim.onfinish = () => {
        run.classList.remove('is-flying');
        if (svg.pauseAnimations) svg.pauseAnimations(); // rest the wave while the sky is empty
        timer = setTimeout(fly, pause);
      };
    };
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    bar.addEventListener('mouseenter', () => { if (!canHover.matches) return; hovering = true; if (anim && anim.playState === 'running') anim.pause(); });
    bar.addEventListener('mouseleave', () => { hovering = false; if (anim && anim.playState === 'paused') anim.play(); });
    const start = () => { build(); timer = setTimeout(fly, 500); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else start();
    // Rebuild for phone/desktop sizes; takes effect on the next flight.
    window.addEventListener('resize', () => { if (!plain && (window.innerWidth < 750 ? 's' : 'l') !== builtFor && !run.classList.contains('is-flying')) build(); });
  };
  document.querySelectorAll('[data-sleigh]').forEach(initSleigh);
  document.addEventListener('shopify:section:load', (e) => e.target.querySelectorAll('[data-sleigh]').forEach(initSleigh));

  /* ---------- Announcement (everyday look): fade from one message to the next ----------
     Pauses while hovered or focused, and while the tab is hidden. */
  const initRotate = (bar) => {
    if (!bar || bar._rotate) return;
    bar._rotate = true;
    const msgs = Array.from(bar.querySelectorAll('[data-announce-msg]'));
    if (msgs.length < 2) return;
    const wait = Math.max(3, Number(bar.dataset.interval) || 4.5) * 1000;
    let i = 0, timer = 0, held = false;
    const next = () => {
      const out = msgs[i];
      i = (i + 1) % msgs.length;
      out.classList.remove('is-active'); out.classList.add('is-leaving');
      setTimeout(() => out.classList.remove('is-leaving'), 650);
      msgs[i].classList.add('is-active');
      schedule();
    };
    const schedule = () => { clearTimeout(timer); if (!held && !document.hidden) timer = setTimeout(next, wait); };
    bar.addEventListener('mouseenter', () => { held = true; clearTimeout(timer); });
    bar.addEventListener('mouseleave', () => { held = false; schedule(); });
    document.addEventListener('visibilitychange', schedule);
    schedule();
  };
  document.querySelectorAll('[data-announce-rotate]').forEach(initRotate);
  document.addEventListener('shopify:section:load', (e) => e.target.querySelectorAll('[data-announce-rotate]').forEach(initRotate));

  /* ---------- Forms with data-validate: friendly inline errors instead of the browser's pop-ups ---------- */
  const fieldError = (field) => {
    const box = field.getAttribute('aria-describedby') && document.getElementById(field.getAttribute('aria-describedby'));
    if (!box || !box.classList.contains('field-error')) return null;
    return box;
  };
  const checkField = (field) => {
    const box = fieldError(field);
    if (!box) return true;
    const v = field.validity;
    const msg = v.valueMissing || (field.required && !field.value.trim()) ? box.dataset.errorMissing : (!v.valid ? (box.dataset.errorInvalid || box.dataset.errorMissing) : '');
    box.textContent = msg || '';
    box.hidden = !msg;
    if (msg) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid');
    return !msg;
  };
  // Capture phase: runs before the loading spinner and Shopify's spam protection see the submit.
  document.addEventListener('submit', (e) => {
    const form = e.target.closest && e.target.closest('form[data-validate]');
    if (!form) return;
    const fields = Array.from(form.querySelectorAll('input, textarea, select')).filter((f) => fieldError(f));
    const bad = fields.filter((f) => !checkField(f));
    form.dataset.tried = 'true';
    if (bad.length) { e.preventDefault(); e.stopImmediatePropagation(); bad[0].focus(); }
  }, true);
  document.addEventListener('input', (e) => {
    const form = e.target.closest && e.target.closest('form[data-validate][data-tried]');
    if (form && fieldError(e.target)) checkField(e.target);
  });

  /* ---------- Product quantity: whole numbers between 1 and the stock available ---------- */
  const clampQty = (input) => {
    if (!input || input.value === '') return;
    const max = Number(input.max) || Infinity;
    const n = Math.min(max, Math.max(1, Math.round(Number(input.value)) || 1));
    if (String(n) !== input.value) input.value = n;
  };
  document.addEventListener('change', (e) => { if (e.target.matches && e.target.matches('[data-qty-field]')) clampQty(e.target); });
  document.addEventListener('focusout', (e) => { if (e.target.matches && e.target.matches('[data-qty-field]')) { if (e.target.value === '') e.target.value = 1; clampQty(e.target); } });
  document.addEventListener('submit', (e) => { const q = e.target.querySelector && e.target.querySelector('[data-qty-field]'); if (q) { if (q.value === '') q.value = 1; clampQty(q); } }, true);

  /* ---------- Lighter animations: pause decorative loops while they're off screen,
     and (Firefox) hold the stars still while scrolling ---------- */
  if ('IntersectionObserver' in window) {
    const loopIO = new IntersectionObserver((entries) => entries.forEach((en) => en.target.classList.toggle('anim-paused', !en.isIntersecting)), { rootMargin: '100px' });
    const watchLoops = (root) => root.querySelectorAll('.starfield, .text-shimmer, .hero__scroll, .hero-floater__bob, .not-found__frame, .wishlist__empty-art').forEach((el) => loopIO.observe(el));
    watchLoops(document);
    document.addEventListener('shopify:section:load', (e) => watchLoops(e.target));
  }
  if (/firefox/i.test(navigator.userAgent)) {
    let scrollTimer;
    window.addEventListener('scroll', () => {
      if (!scrollTimer) document.documentElement.classList.add('is-scrolling');
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrollTimer = 0; document.documentElement.classList.remove('is-scrolling'); }, 160);
    }, { passive: true });
  }

  /* ---------- Cart: "Undo" for 5 seconds after removing a line (drawer and cart page) ---------- */
  function lineInfo(item) {
    if (!item || !item.dataset.variantId) return null;
    let props = {};
    try { props = JSON.parse(item.dataset.props || '{}'); } catch (e) { props = null; }
    // Shopify prints empty line properties as [], but cart/add.js only accepts an object ("expected Array to be a Hash").
    if (!props || Array.isArray(props) || typeof props !== 'object' || !Object.keys(props).length) props = null;
    return { id: Number(item.dataset.variantId), quantity: Number(item.dataset.qty) || 1, properties: props, title: item.dataset.title || '' };
  }
  let undoEl = null, undoTimer = 0;
  const hideUndo = () => {
    clearTimeout(undoTimer);
    if (!undoEl) return;
    undoEl.classList.remove('is-visible');
    const el = undoEl;
    setTimeout(() => { if (!el.classList.contains('is-visible')) el.hidden = true; }, 300);
  };
  function showUndo(info, host) {
    if (!info) return;
    if (!undoEl) {
      undoEl = document.createElement('div');
      undoEl.className = 'cart-undo';
      undoEl.setAttribute('role', 'status');
      undoEl.innerHTML = '<span class="cart-undo__msg"></span><button type="button" class="cart-undo__btn"></button><span class="cart-undo__bar" aria-hidden="true"></span>';
      undoEl.hidden = true;
    }
    const drawer = host && host.matches('[data-cart-drawer]') ? host : null;
    const panel = drawer && drawer.querySelector('.cart-drawer__panel');
    (panel || document.body).appendChild(undoEl);
    undoEl.classList.toggle('cart-undo--drawer', !!panel);
    if (panel) {
      // Float just above the totals and checkout button, so neither is covered.
      const foot = panel.querySelector('.cart-drawer__foot');
      undoEl.style.bottom = ((foot && foot.offsetParent ? foot.offsetHeight : 0) + 14) + 'px';
    } else undoEl.style.bottom = '';
    const msg = undoEl.querySelector('.cart-undo__msg');
    const btn = undoEl.querySelector('.cart-undo__btn');
    const t = host.dataset;
    msg.textContent = (t.textRemoved || 'Removed [product]').replace('[product]', info.title);
    btn.textContent = t.textUndo || 'Undo';
    btn.disabled = false;
    btn.onclick = async () => {
      clearTimeout(undoTimer);
      btn.disabled = true;
      undoEl.classList.add('is-restoring');
      try {
        const res = await fetch(cartRoot() + 'cart/add.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: [Object.assign({ id: info.id, quantity: info.quantity }, info.properties ? { properties: info.properties } : {})] }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.description || data.message || '');
        const cart = await (await fetch(cartRoot() + 'cart.js', { headers: { Accept: 'application/json' } })).json();
        setCartCount(cart.item_count, true);
        if (getDrawer()) await refreshDrawer();
        const page = document.querySelector('[data-cart-section]');
        if (page) page.dispatchEvent(new CustomEvent('decorin:cart-restored'));
        document.dispatchEvent(new CustomEvent('decorin:cart-updated', { detail: cart }));
        undoEl.classList.remove('is-restoring');
        hideUndo();
      } catch (e) {
        undoEl.classList.remove('is-restoring');
        msg.textContent = e.message || host.dataset.errorText || '';
        btn.hidden = true;
        undoTimer = setTimeout(() => { hideUndo(); btn.hidden = false; }, 3500);
      }
    };
    btn.hidden = false;
    undoEl.hidden = false;
    undoEl.classList.remove('is-visible', 'is-restoring');
    void undoEl.offsetWidth; // restart the countdown bar
    undoEl.classList.add('is-visible');
    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideUndo, 5000);
  }
  // Closing the drawer ends the chance to undo.
  document.addEventListener('click', (e) => { if (undoEl && e.target.closest('[data-drawer-close]') && undoEl.classList.contains('cart-undo--drawer')) hideUndo(); });

  /* ---------- Product page: − / + quantity buttons and the line total on "Add to cart" ---------- */
  const rupees = (cents) => {
    const n = Number(cents) / 100;
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  };
  const syncStepper = (box) => {
    if (!box) return;
    const input = box.querySelector('[data-qty-field]');
    const n = parseInt(input.value, 10) || 1;
    const max = Number(input.max) || Infinity;
    const down = box.querySelector('[data-qty-step="-1"]');
    const up = box.querySelector('[data-qty-step="1"]');
    if (down) down.setAttribute('aria-disabled', n <= 1 ? 'true' : 'false');
    if (up) up.setAttribute('aria-disabled', n >= max ? 'true' : 'false');
  };
  const updateTotal = (form, opts = {}) => {
    if (!form) return;
    const btn = form.querySelector('[data-add-to-cart]');
    const total = form.querySelector('[data-add-total]');
    if (!btn || !total) return;
    const select = form.querySelector('select[name="id"]');
    const opt = select && select.selectedOptions[0];
    const price = Number(opt ? opt.dataset.price : btn.dataset.price);
    const comparePrice = Number(opt ? opt.dataset.comparePrice : 0);
    const variantTitle = opt ? (opt.dataset.variantTitle || '') : '';
    const input = form.querySelector('[data-qty-field]');
    const qty = Math.max(1, parseInt(input && input.value, 10) || 1);
    total.textContent = btn.disabled || !price ? '' : ' · ' + rupees(price * qty);

    const section = form.closest('.product');
    if (!section) return;

    // Update main headline price (and compare-at price) on variant change
    if (opt && price) {
      const priceEl = section.querySelector('[data-product-price]');
      if (priceEl) {
        priceEl.innerHTML = escHtml(rupees(price)) + (comparePrice > price ? ' <s>' + escHtml(rupees(comparePrice)) + '</s>' : '');
      }
    }

    // Keep mobile sticky Add-to-Cart bar synced with variant, quantity & live total
    const stickyPrice = section.querySelector('[data-sticky-price]');
    if (stickyPrice && price) stickyPrice.textContent = rupees(price * qty);
    const stickyMeta = section.querySelector('[data-sticky-meta]');
    if (stickyMeta) {
      const parts = [];
      if (variantTitle && variantTitle !== 'Default Title') parts.push(variantTitle);
      if (qty > 1) parts.push('×' + qty);
      stickyMeta.textContent = parts.join(' · ');
      stickyMeta.hidden = !parts.length;
    }

    // Update URL (?variant=), share links, and variant photo when the user picks a variant
    if (opts.variantChanged && opt) {
      try {
        const u = new URL(location.href);
        u.searchParams.set('variant', opt.value);
        history.replaceState(null, '', u.toString());
      } catch (e) {}
      const shareScope = section.querySelector('[data-share-scope]');
      if (shareScope && price) {
        const variantUrl = (shareScope.dataset.baseUrl || location.href.split('?')[0]) + '?variant=' + encodeURIComponent(opt.value);
        const wa = shareScope.querySelector('[data-share-wa]');
        if (wa && shareScope.dataset.shareTemplate) {
          const msg = shareScope.dataset.shareTemplate.replace('__PRICE__', rupees(price)).replace('__URL__', variantUrl);
          wa.href = 'https://wa.me/?text=' + encodeURIComponent(msg);
        }
        const copyBtn = shareScope.querySelector('[data-copy-link]');
        if (copyBtn) copyBtn.dataset.copyLink = variantUrl;
      }
      const gallery = section.querySelector('[data-gallery]');
      if (gallery && gallery._goToMedia && opt.dataset.mediaId) gallery._goToMedia(opt.dataset.mediaId);
    }
  };
  document.addEventListener('click', (e) => {
    const step = e.target.closest && e.target.closest('[data-qty-step]');
    if (!step) return;
    const box = step.closest('[data-qty-stepper]');
    const input = box && box.querySelector('[data-qty-field]');
    if (!input || step.getAttribute('aria-disabled') === 'true') return;
    const max = Number(input.max) || Infinity;
    input.value = Math.min(max, Math.max(1, (parseInt(input.value, 10) || 1) + Number(step.dataset.qtyStep)));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  ['input', 'change'].forEach((type) => document.addEventListener(type, (e) => {
    if (!e.target.matches) return;
    if (e.target.matches('[data-qty-field]')) { syncStepper(e.target.closest('[data-qty-stepper]')); updateTotal(e.target.form); }
    else if (e.target.matches('[data-product-form] select[name="id"]')) {
      const form = e.target.form;
      syncStepper(form.querySelector('[data-qty-stepper]'));
      updateTotal(form, { variantChanged: type === 'change' });
    }
  }));
  const initProductForms = (root) => root.querySelectorAll('[data-product-form]').forEach((form) => { syncStepper(form.querySelector('[data-qty-stepper]')); updateTotal(form); });
  initProductForms(document);
  document.addEventListener('shopify:section:load', (e) => initProductForms(e.target));
  window.addEventListener('pageshow', (e) => { if (e.persisted) initProductForms(document); });

  /* ---------- Phone numbers: fixed +91 in the box, digits spaced as 98765 43210 ---------- */
  const phoneDigits10 = (v) => {
    let d = String(v || '').replace(/\D/g, '');
    if (d.length > 10 && d.indexOf('91') === 0) d = d.slice(2);
    if (d.length > 10 && d[0] === '0') d = d.slice(1);
    return d.slice(0, 10);
  };
  const spacedPhone = (d) => (d.length > 5 ? d.slice(0, 5) + ' ' + d.slice(5) : d);
  document.addEventListener('input', (e) => {
    const f = e.target;
    if (!f.matches || !f.matches('[data-phone]')) return;
    const caret = f.selectionStart == null ? f.value.length : f.selectionStart;
    const before = phoneDigits10(f.value.slice(0, caret)).length;
    const next = spacedPhone(phoneDigits10(f.value));
    if (next === f.value) return;
    f.value = next;
    let pos = 0, seen = 0;
    while (pos < next.length && seen < before) { if (/\d/.test(next[pos])) seen++; pos++; }
    if (document.activeElement === f) { try { f.setSelectionRange(pos, pos); } catch (err) { /* some input types don't allow it */ } }
  }, true);
  // The contact form emails the number as typed, so send it with the country code.
  document.addEventListener('submit', (e) => {
    const f = e.target.querySelector && e.target.querySelector('[data-phone-submit]');
    if (f && phoneDigits10(f.value)) f.value = '+91 ' + spacedPhone(phoneDigits10(f.value));
  });

  /* ---------- Back to top: appears after scrolling well down; the gold ring shows how far you've come ---------- */
  const toTop = document.querySelector('[data-to-top]');
  if (toTop) {
    let ticking = false, shown = false, maxScroll = 0, vh = window.innerHeight;
    const measure = () => { vh = window.innerHeight; maxScroll = Math.max(0, document.documentElement.scrollHeight - vh); };
    const sync = () => {
      ticking = false;
      if (!maxScroll) measure();
      const y = window.scrollY;
      const show = y > vh * 0.9 && maxScroll > vh;
      const p = maxScroll > 0 ? (maxScroll - y <= 2 ? 1 : Math.min(1, Math.max(0, y / maxScroll))) : 0;
      toTop.style.setProperty('--p', p.toFixed(3));
      if (show !== shown) {
        shown = show;
        toTop.classList.toggle('is-visible', show);
        toTop.tabIndex = show ? 0 : -1;
        toTop.setAttribute('aria-hidden', show ? 'false' : 'true');
      }
    };
    const queueToTop = () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } };
    if ('ResizeObserver' in window) new ResizeObserver(() => { measure(); queueToTop(); }).observe(document.body);
    window.addEventListener('scroll', queueToTop, { passive: true });
    window.addEventListener('resize', () => { measure(); queueToTop(); }, { passive: true });
    window.addEventListener('load', () => { measure(); queueToTop(); });
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
      const main = document.getElementById('MainContent');
      if (main) main.focus({ preventScroll: true });
    });
    queueToTop();
  }

  /* ---------- Hero gold text: mirror-like reflection that follows the cursor ---------- */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const ANGLE = 105 * Math.PI / 180; // matches the streak gradient in base.css
    const SIN = Math.sin(ANGLE), COS = Math.cos(ANGLE);
    const mirrors = new WeakSet();
    const initMirror = (text) => {
      if (mirrors.has(text)) return;
      mirrors.add(text);
      const hero = text.closest('.hero') || text.parentElement;
      text.classList.add('is-mirror');
      const cur = { x: 0, y: 0, a: 0 }, tgt = { x: 0, y: 0, a: 0 };
      let raf = 0, primed = false;
      let px = 0, py = 0, pw = 1, ph = 1; // cursor inside the text's background box
      const locate = () => {
        // An inline phrase that wraps paints its background as one strip, line after line,
        // so find the line nearest the cursor and add the widths of the lines before it.
        const rects = [...text.getClientRects()];
        if (!rects.length) return;
        let best = 0, bestD = Infinity, before = 0, offset = 0;
        rects.forEach((r, i) => {
          const d = Math.max(r.top - cur.y, 0, cur.y - r.bottom) * 4 + Math.max(r.left - cur.x, 0, cur.x - r.right);
          if (d < bestD) { bestD = d; best = i; offset = before; }
          before += r.width;
        });
        const r = rects[best];
        px = offset + (cur.x - r.left); py = cur.y - r.top;
        pw = before; ph = Math.max(...rects.map((q) => q.height));
      };
      const paint = () => {
        locate();
        const len = Math.abs(pw * SIN) + Math.abs(ph * COS);
        const along = (px - pw / 2) * SIN - (py - ph / 2) * COS + len / 2;
        text.style.setProperty('--mx', px.toFixed(1) + 'px');
        text.style.setProperty('--my', py.toFixed(1) + 'px');
        text.style.setProperty('--mp', along.toFixed(1) + 'px');
        text.style.setProperty('--ma', cur.a.toFixed(3));
      };
      const step = () => {
        const k = reduceMotion() ? 1 : 0.24; // a light trail, like light sliding over metal
        cur.x += (tgt.x - cur.x) * k; cur.y += (tgt.y - cur.y) * k; cur.a += (tgt.a - cur.a) * (k * 0.8 || 1);
        paint();
        const settled = Math.abs(tgt.x - cur.x) < 0.3 && Math.abs(tgt.y - cur.y) < 0.3 && Math.abs(tgt.a - cur.a) < 0.004;
        if (settled) { cur.x = tgt.x; cur.y = tgt.y; cur.a = tgt.a; paint(); raf = 0; } else raf = requestAnimationFrame(step);
      };
      const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
      hero.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        tgt.x = e.clientX; tgt.y = e.clientY;
        // brightest right over the words, softer as the cursor wanders away
        const r = text.getBoundingClientRect();
        const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
        const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
        tgt.a = Math.max(0.35, 1 - Math.hypot(dx, dy) / 420);
        if (!primed) { primed = true; cur.x = tgt.x; cur.y = tgt.y; }
        kick();
      }, { passive: true });
      hero.addEventListener('pointerleave', () => { tgt.a = 0; kick(); });
      window.addEventListener('scroll', () => { if (cur.a > 0.004) paint(); }, { passive: true });
    };
    const initMirrors = (root) => root.querySelectorAll('.hero .text-shimmer').forEach(initMirror);
    initMirrors(document);
    document.addEventListener('shopify:section:load', (e) => initMirrors(e.target));
  }

  /* ---------- Hero floating photos: drift gently with the cursor (desktop) ---------- */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduceMotion()) {
    const initFloaters = (wrap) => {
      if (!wrap || wrap._float) return;
      wrap._float = true;
      const hero = wrap.closest('.hero') || wrap.parentElement;
      let raf = 0, fx = 0, fy = 0;
      hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        fx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        fy = ((e.clientY - r.top) / r.height - 0.5) * 2;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; hero.style.setProperty('--fx', fx.toFixed(3)); hero.style.setProperty('--fy', fy.toFixed(3)); });
      }, { passive: true });
      hero.addEventListener('pointerleave', () => { hero.style.setProperty('--fx', 0); hero.style.setProperty('--fy', 0); });
    };
    document.querySelectorAll('[data-hero-floaters]').forEach(initFloaters);
    document.addEventListener('shopify:section:load', (e) => e.target.querySelectorAll('[data-hero-floaters]').forEach(initFloaters));
  }

  /* ---------- Cursor stardust: the arrow itself is a system cursor (base.css); while it moves it leaves a
     faint trail of gold specks, and a click gives a tiny sparkle. Mouse/trackpad on wide screens only. ---------- */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches && !window.Shopify?.designMode) {
    const wide = window.matchMedia('(min-width: 990px)');
    const layer = document.createElement('div');
    layer.className = 'stardust';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
    let live = 0, lx = null, ly = null, travel = 0;
    const speck = (x, y, o = {}) => {
      if (live > 24) return;
      const i = document.createElement('i');
      const a = o.angle ?? Math.random() * Math.PI * 2;
      const d = o.dist ?? 6 + Math.random() * 10;
      const size = o.size ?? 3 + Math.random() * 2.5;
      const life = o.life ?? 0.7 + Math.random() * 0.4;
      i.style.cssText = `--x:${x}px;--y:${y}px;--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d + (o.fall ?? 8)).toFixed(1)}px;--s:${size.toFixed(1)}px;--life:${life.toFixed(2)}s`;
      if (o.spark) i.className = 'is-spark';
      live++;
      const done = () => { if (i.isConnected) { i.remove(); live--; } };
      i.addEventListener('animationend', done, { once: true });
      setTimeout(done, life * 1000 + 300);
      layer.appendChild(i);
    };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !wide.matches || reduceMotion()) { lx = null; return; }
      const x = e.clientX, y = e.clientY;
      if (lx !== null) travel += Math.hypot(x - lx, y - ly);
      lx = x; ly = y;
      if (travel < 34) return; // a speck every so often along the path, never a stream
      travel = 0;
      speck(x + 2 + Math.random() * 4, y + 4 + Math.random() * 6);
    }, { passive: true });
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || !wide.matches || reduceMotion()) return;
      for (let k = 0; k < 7; k++) speck(e.clientX, e.clientY, { angle: (k / 7) * Math.PI * 2 + Math.random() * 0.4, dist: 16 + Math.random() * 10, fall: 0, size: 3.5 + Math.random() * 1.5, life: 0.55, spark: true });
    });
  }

  /* ---------- Recently viewed products (pure localStorage — zero backend) ---------- */
  (() => {
    const KEY = 'decorin-recent';
    const MAX = 8;
    const read = () => {
      try {
        const arr = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(arr) ? arr.filter((x) => x && x.handle && x.url && x.title) : [];
      } catch (e) { return []; }
    };
    const save = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch (e) {} };

    // Record the current product on product pages
    const prod = document.querySelector('[data-recent-handle]');
    if (prod && prod.dataset.recentHandle) {
      const item = {
        handle: prod.dataset.recentHandle,
        url: prod.dataset.recentUrl || location.pathname,
        title: prod.dataset.recentTitle || '',
        price: prod.dataset.recentPrice || '',
        compare: prod.dataset.recentCompare || '',
        image: prod.dataset.recentImage || '',
        available: prod.dataset.recentAvailable !== 'false',
      };
      if (item.title) save([item, ...read().filter((x) => x.handle !== item.handle)]);
    }

    const cardHtml = (item, mode) => {
      const img = item.image
        ? `<img src="${escHtml(item.image)}" alt="${escHtml(item.title)}" loading="lazy" decoding="async">`
        : '<span class="recent-card__ph" aria-hidden="true">—</span>';
      const compare = item.compare ? ` <s>${escHtml(item.compare)}</s>` : '';
      const cls = `recent-card recent-card--${mode}${item.available ? '' : ' is-soon'}`;
      return `<li><a class="${cls}" href="${escHtml(item.url)}">`
        + `<span class="recent-card__media">${img}</span>`
        + `<span class="recent-card__info">`
        + `<span class="recent-card__title">${escHtml(item.title)}</span>`
        + (item.price ? `<span class="recent-card__price">${escHtml(item.price)}${compare}</span>` : '')
        + `</span></a></li>`;
    };

    const renderRecent = (root = document) => {
      const all = read();
      root.querySelectorAll('[data-recent-viewed]').forEach((box) => {
        const mode = box.dataset.recentViewed || 'product';
        const exclude = box.dataset.recentExclude || '';
        const limit = mode === 'drawer' ? 3 : 4;
        const items = all.filter((x) => x.handle !== exclude).slice(0, limit);
        const list = box.querySelector('[data-recent-list]');
        if (!list || !items.length) { box.hidden = true; return; }
        list.innerHTML = items.map((it) => cardHtml(it, mode)).join('');
        box.hidden = false;
      });
    };

    renderRecent();
    document.addEventListener('decorin:cart-updated', () => setTimeout(() => renderRecent(), 60));
    document.addEventListener('shopify:section:load', (e) => renderRecent(e.target));
    document.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('[data-drawer-open]')) renderRecent();
    });
  })();

  const initAll = () => document.querySelectorAll('.highlights').forEach(initCarousel);
  initAll();
  // Re-init when sections are edited in the Shopify theme editor
  document.addEventListener('shopify:section:load', initAll);
})();
