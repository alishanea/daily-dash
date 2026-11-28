/*
  Sellers: behaviour for the seller page and the sellers directory.

  <seller-about data-lines="4">: folds a long "About" text to a few lines with a Read more
  button. Without this script the whole text shows, so nothing is ever hidden for good.

  <sellers-directory data-section-id data-url data-pages>: filters the seller cards as the
  shopper types and sorts them (name, most products, highest rated). When the directory has
  more than one page, typing asks the server for the matching sellers (the same GET search the
  form does without JavaScript) and redraws the results in place.

  Uses window.Theme from theme.js only (t, fetchSection, swap, debounce).
*/

const T = () => window.Theme || {};
const t = (key, vars) => (typeof T().t === 'function' ? T().t(key, vars) : '');

class SellerAbout extends HTMLElement {
  connectedCallback() {
    this.text = this.querySelector('[data-about-text]');
    this.toggle = this.querySelector('[data-about-toggle]');
    this.label = this.querySelector('[data-about-label]');
    if (!this.text || !this.toggle) return;
    this.onClick = () => this.setOpen(this.toggle.getAttribute('aria-expanded') !== 'true');
    this.toggle.addEventListener('click', this.onClick);
    this.measure();
    if ('ResizeObserver' in window) {
      this.observer = new ResizeObserver(() => {
        if (this.toggle.getAttribute('aria-expanded') !== 'true') this.measure();
      });
      this.observer.observe(this);
    }
  }

  disconnectedCallback() {
    this.toggle?.removeEventListener('click', this.onClick);
    this.observer?.disconnect();
  }

  // Folds the text only when it is really longer than the lines allowed.
  measure() {
    this.classList.add('is-clamped');
    const overflows = this.text.scrollHeight > this.text.clientHeight + 4;
    if (!overflows) this.classList.remove('is-clamped');
    this.toggle.hidden = !overflows;
  }

  setOpen(open) {
    this.classList.toggle('is-clamped', !open);
    this.toggle.setAttribute('aria-expanded', String(open));
    if (this.label) this.label.textContent = open ? this.toggle.dataset.less : this.toggle.dataset.more;
  }
}

if (!customElements.get('seller-about')) customElements.define('seller-about', SellerAbout);

const SORT_KEY = 'bazaar:sellers-sort';
const readSort = () => {
  try { return sessionStorage.getItem(SORT_KEY) || 'name'; } catch { return 'name'; }
};
const writeSort = (value) => {
  try { sessionStorage.setItem(SORT_KEY, value); } catch { /* private window: the choice lasts this page only */ }
};
// Accents and case are ignored, so "cafe" finds "Café".
const fold = (text) => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

class SellersDirectory extends HTMLElement {
  connectedCallback() {
    this.sectionId = this.dataset.sectionId;
    this.baseUrl = this.dataset.url || window.location.pathname;
    this.form = this.querySelector('[data-sellers-form]');
    this.input = this.querySelector('[data-sellers-input]');
    this.clear = this.querySelector('[data-sellers-clear]');
    this.sort = this.querySelector('[data-sellers-sort]');
    try {
      this.strings = JSON.parse(this.querySelector('[data-sellers-strings]')?.textContent || '{}');
    } catch {
      this.strings = {};
    }
    this.lang = document.documentElement.lang || 'en';
    this.plural = 'PluralRules' in Intl ? new Intl.PluralRules(this.lang) : null;

    if (this.sort) {
      const wrap = this.querySelector('[data-sellers-sort-wrap]');
      if (wrap) wrap.hidden = false;
      const saved = readSort();
      if ([...this.sort.options].some((o) => o.value === saved)) this.sort.value = saved;
      this.sort.addEventListener('change', () => {
        writeSort(this.sort.value);
        this.applySort();
      });
    }

    const debounce = T().debounce || ((fn, ms) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; });
    this.onType = debounce(() => this.search(this.input.value), 220);
    this.input?.addEventListener('input', () => {
      if (this.clear) this.clear.hidden = !this.input.value;
      this.onType();
    });
    this.form?.addEventListener('submit', (event) => {
      event.preventDefault();
      this.onType.cancel?.();
      this.search(this.input.value, true);
    });
    this.addEventListener('click', (event) => {
      const reset = event.target.closest('[data-sellers-clear], [data-sellers-reset]');
      if (!reset || !this.input) return;
      event.preventDefault();
      this.input.value = '';
      if (this.clear) this.clear.hidden = true;
      this.search('', true);
      this.input.focus();
    });
    window.addEventListener('popstate', this.onPop = () => {
      const q = new URL(window.location.href).searchParams.get('q') || '';
      if (this.input) this.input.value = q;
      if (this.clear) this.clear.hidden = !q;
      this.search(q, false, false);
    });

    this.applySort();
  }

  disconnectedCallback() {
    window.removeEventListener('popstate', this.onPop);
    this.controller?.abort();
  }

  get inner() {
    return this.querySelector('.sellers-results__inner');
  }

  phrase(base, count, terms) {
    const kind = this.plural ? this.plural.select(count) : count === 1 ? 'one' : 'other';
    const text = this.strings[`${base}_${kind}`] || this.strings[`${base}_other`] || '';
    return text.replace('7777777', String(count)).replace('__TERMS__', terms);
  }

  // Keeps the address in step with the search, so the page can be shared or reloaded.
  remember(terms, push) {
    const url = new URL(window.location.href);
    if (terms) url.searchParams.set('q', terms);
    else url.searchParams.delete('q');
    url.searchParams.delete('page');
    if (url.href === window.location.href) return;
    window.history[push ? 'pushState' : 'replaceState']({ sellers: true }, '', url.href);
  }

  search(raw, push = false, record = true) {
    const terms = String(raw || '').trim().slice(0, 100);
    const inner = this.inner;
    if (record) this.remember(terms, push);
    // The page holds every seller: filter what is already here, no request needed.
    if (inner && inner.dataset.complete === 'true') {
      this.filterLocal(terms);
      return;
    }
    this.fetchResults(terms);
  }

  filterLocal(terms) {
    const needle = fold(terms);
    const items = [...this.querySelectorAll('[data-seller-item]')];
    let shown = 0;
    items.forEach((item) => {
      const match = !needle || fold(item.dataset.name).includes(needle);
      item.hidden = !match;
      if (match) shown += 1;
    });
    const list = this.querySelector('[data-sellers-list]');
    const nomatch = this.querySelector('[data-sellers-nomatch]');
    const title = this.querySelector('[data-sellers-nomatch-title]');
    const safe = terms;
    if (list) list.hidden = shown === 0;
    if (nomatch) nomatch.hidden = shown !== 0;
    if (title) title.textContent = (this.strings.no_match || '').replace('__TERMS__', safe);
    const status = this.querySelector('[data-sellers-status]');
    if (status) {
      status.classList.toggle('visually-hidden', !needle || shown === 0);
      status.textContent = needle ? (shown ? this.phrase('results', shown, safe) : '') : this.phrase('count', shown, safe);
    }
  }

  async fetchResults(terms) {
    const results = this.querySelector('[data-sellers-swap]');
    if (!results || typeof T().fetchSection !== 'function') {
      const url = new URL(this.baseUrl, window.location.origin);
      if (terms) url.searchParams.set('q', terms);
      window.location.assign(url.href);
      return;
    }
    this.controller?.abort();
    this.controller = new AbortController();
    const url = new URL(this.baseUrl, window.location.origin);
    if (terms) url.searchParams.set('q', terms);
    results.setAttribute('aria-busy', 'true');
    try {
      const html = await T().fetchSection(url.pathname + url.search, this.sectionId, { signal: this.controller.signal });
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const fresh = doc.querySelector('[data-sellers-swap]');
      if (!fresh) throw new Error('no results block');
      results.replaceChildren(...fresh.childNodes);
      this.applySort();
    } catch (error) {
      if (error?.name === 'AbortError') return;
      window.location.assign(url.href);
    } finally {
      results.removeAttribute('aria-busy');
    }
  }

  applySort() {
    const list = this.querySelector('[data-sellers-list]');
    if (!list) return;
    const mode = this.sort ? this.sort.value : 'name';
    const num = (el, key) => Number(el.dataset[key]) || 0;
    const items = [...list.querySelectorAll(':scope > [data-seller-item]')];
    items.sort((a, b) => {
      if (mode === 'products') return num(b, 'products') - num(a, 'products') || num(a, 'index') - num(b, 'index');
      if (mode === 'rating') return num(b, 'rating') - num(a, 'rating') || num(b, 'reviews') - num(a, 'reviews') || num(a, 'index') - num(b, 'index');
      return num(a, 'index') - num(b, 'index');
    });
    items.forEach((item) => list.append(item));
  }
}

if (!customElements.get('sellers-directory')) customElements.define('sellers-directory', SellersDirectory);
