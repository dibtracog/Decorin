/* DecorIn: Catalogue: filters, sort and live search.
   Loaded only where it is needed, by sections/main-collection.liquid and sections/main-search.liquid (theme.js holds the shared code). */
(() => {
  'use strict';
  const { markImages, syncWishlist } = window.DecorIn;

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
    initFacets(results);
  };

  const initFacets = (root = document) => {
    root.querySelectorAll('[data-facets]').forEach((facets) => {
      if (facets.dataset.ready) return;
      facets.dataset.ready = 'true';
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
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDrawer(); closeDropdowns(); } });

      // Desktop: only one dropdown open at a time, close on outside click
      const details = Array.from(facets.querySelectorAll('[data-facet]'));
      const closeDropdowns = (except) => { if (desktop.matches) details.forEach((d) => { if (d !== except) d.open = false; }); };
      details.forEach((d) => d.addEventListener('toggle', () => { if (d.open) closeDropdowns(d); }));
      document.addEventListener('click', (e) => { if (desktop.matches && !e.target.closest('[data-facet]')) closeDropdowns(); });

      // Apply instantly on every screen size: ticking a box re-renders the results without a reload.
      // On phones the drawer stays open while the results update behind it.
      let timer;
      let lastApplied = urlFromForm(form);
      const apply = (delay) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const url = urlFromForm(form);
          if (url === lastApplied) return;
          lastApplied = url;
          render(url);
        }, delay);
      };
      form.addEventListener('input', (e) => { apply(e.target.type === 'number' ? 800 : 0); });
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
          window.location.href = url; // fall back to a normal page load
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

    // Snapshot of the page as it loaded, so clearing the search restores it instantly
    const original = {
      html: results.innerHTML,
      title: titleEl ? titleEl.textContent : '',
      introHidden: introEl ? introEl.hidden : true,
    };
    const basePath = onSearchPage ? catalogue : window.location.pathname;
    const fill = (text, values) => String(text || '').replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
    const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // Build the search index. Preferred source: the theme's search-index section (same cards as
    // the catalogue). Fallback: Shopify's public products.json feed, rendered with a simple card.
    const toItem = (el, i) => ({
      el, i,
      words: normalizeText(el.dataset.search || '').split(' '),
      titleWords: normalizeText(el.dataset.searchTitle || '').split(' '),
      available: el.dataset.available === 'false' ? 0 : 1,
    });
    const fromSection = async () => {
      const res = await fetch(`${catalogue}?section_id=search-index`, { headers: { Accept: 'text/html' } });
      if (!res.ok) throw new Error(`search-index section: HTTP ${res.status}`);
      const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      const items = Array.from(doc.querySelectorAll('[data-search-item]')).map(toItem);
      if (!items.length) throw new Error('search-index section: no products in response');
      return items;
    };
    const money = (value) => `\u20b9${Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const fromJson = async () => {
      const res = await fetch(`${catalogue}/products.json?limit=250`, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`products.json: HTTP ${res.status}`);
      const { products = [] } = await res.json();
      if (!products.length) throw new Error('products.json: no products');
      return products.map((p, i) => {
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

    let indexPromise = null;
    const loadIndex = () => {
      if (!indexPromise) {
        form.classList.add('is-searching');
        indexPromise = fromSection()
          .catch((err) => { console.warn('[DecorIn search] falling back to products.json:', err.message); return fromJson(); })
          .finally(() => form.classList.remove('is-searching'));
        indexPromise.catch((err) => { console.error('[DecorIn search] could not load catalogue:', err.message); indexPromise = null; });
      }
      return indexPromise;
    };

    // Keep the search box anchored while results swap: the page never shrinks under the visitor mid-search,
    // and if the box would move, the scroll position follows it.
    const gridOffset = () => {
      const first = results.querySelector('.product-grid, .catalogue__empty');
      return first ? first.getBoundingClientRect().top - input.getBoundingClientRect().bottom : null;
    };
    const anchored = (swap) => {
      if (results._origOffset == null && !form.hasAttribute('data-has-results')) results._origOffset = gridOffset();
      const before = input.getBoundingClientRect().top;
      results.style.minHeight = Math.max(results.offsetHeight, Math.round(window.innerHeight * 0.75)) + 'px';
      swap();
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
      clearTimeout(results._releaseTimer);
      results._releaseTimer = setTimeout(() => { results.style.minHeight = ''; }, 1500);
    };
    const restore = () => {
      if (onSearchPage) { window.location.href = catalogue; return; }
      anchored(() => { results.innerHTML = original.html; });
      if (titleEl) titleEl.textContent = original.title;
      if (introEl) introEl.hidden = original.introHidden;
      history.replaceState({}, '', basePath);
      form.removeAttribute('data-has-results');
      initFacets(results);
    };

    const shopifySearch = (q) => {
      if (onSearchPage) return; // already on Shopify's search page: never reload into a loop
      window.location.href = `${form.getAttribute('action')}?q=${encodeURIComponent(q.toLowerCase())}&type=product&options%5Bprefix%5D=last`;
    };
    let renderToken = 0;
    const render = (q) => renderResults(q).catch((err) => {
      console.error('[DecorIn search] live search failed, using Shopify search:', err);
      if (q.trim()) shopifySearch(q.trim());
    });
    const renderResults = async (q) => {
      const tokens = queryTokens(q);
      if (!tokens.length) { restore(); return; }
      const current = ++renderToken;
      let index;
      try { index = await loadIndex(); } catch (e) { shopifySearch(q.trim()); return; }
      if (current !== renderToken) return; // a newer keystroke already rendered

      const hits = index.filter((item) => matchesAll(item.words, tokens));
      const inTitle = (item) => matchesAll(item.titleWords, tokens);
      hits.sort((a, b) => (b.available - a.available) || (inTitle(b) - inTitle(a)) || (a.i - b.i));

      const terms = q.trim();
      const count = fill((hits.length === 1 ? form.dataset.textOne : form.dataset.textOther) || '{count} pieces', { count: hits.length });
      let grid = null;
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
      history.replaceState({}, '', `${basePath}?q=${encodeURIComponent(terms)}`);
    };

    let timer;
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => render(input.value), 120);
    });
    input.addEventListener('focus', () => { loadIndex().catch(() => {}); }, { once: true }); // warm up
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearTimeout(timer);
      if (!window.matchMedia('(min-width: 990px)').matches) input.blur(); // reveal results on phones
      render(input.value);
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
    else if (onSearchPage && params.get('q') && !document.querySelector('[data-results] .product-card')) { input.value = params.get('q'); render(input.value); }
    if (window.location.hash === '#search') { input.focus({ preventScroll: false }); }
  };
  initSearch();
})();
