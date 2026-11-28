/*
 * Bazaar search: <predictive-search> and <facet-form>.
 */

const Theme = window.Theme;

const define = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};

let uid = 0;
const ensureId = (el, prefix) => {
  if (!el.id) el.id = `${prefix}-${++uid}`;
  return el.id;
};

/**
 * <predictive-search data-section-id="predictive-search"> around the search form, with
 * input.search__input[name=q] and a .search__results box. Suggestions come from the
 * predictive-search section; arrow keys move through its [role=option] items.
 */
class PredictiveSearch extends HTMLElement {
  connectedCallback() {
    this.input = this.querySelector(".search__input, input[name='q']");
    this.results = this.querySelector(".search__results");
    if (!this.input || !this.results) return;
    this.cache = new Map();
    this.sectionId = this.dataset.sectionId || "predictive-search";

    const listId = ensureId(this.results, "PredictiveResults");
    this.input.setAttribute("role", "combobox");
    this.input.setAttribute("aria-autocomplete", "list");
    this.input.setAttribute("aria-controls", listId);
    this.input.setAttribute("aria-expanded", "false");
    this.input.setAttribute("autocomplete", "off");
    this.results.hidden = !this.results.innerHTML.trim();

    this.search = Theme.debounce(() => this.run(), 250);
    this.input.addEventListener("input", () => this.search());
    this.input.addEventListener("focus", () => {
      if (this.input.value.trim() && this.results.innerHTML.trim()) this.open();
    });
    this.addEventListener("keydown", (event) => this.onKey(event));
    this.addEventListener("focusout", (event) => {
      if (!this.contains(event.relatedTarget)) this.close();
    });
    this.onOutside = (event) => {
      if (!this.contains(event.target)) this.close();
    };
    document.addEventListener("click", this.onOutside);
    const form = this.querySelector("form");
    if (form) {
      form.addEventListener("reset", () => {
        this.close();
        this.results.innerHTML = "";
        setTimeout(() => this.input.focus(), 0);
      });
      form.addEventListener("submit", (event) => {
        // An empty search goes nowhere.
        if (!this.input.value.trim()) event.preventDefault();
      });
    }
  }

  disconnectedCallback() {
    if (this.onOutside) document.removeEventListener("click", this.onOutside);
    if (this.abort) this.abort.abort();
  }

  async run() {
    const q = this.input.value.trim();
    this.classList.toggle("has-value", !!q);
    if (!q) {
      this.close();
      this.results.innerHTML = "";
      return;
    }
    if (this.cache.has(q)) {
      this.render(this.cache.get(q));
      return;
    }
    if (this.abort) this.abort.abort();
    this.abort = new AbortController();
    this.classList.add("is-loading");
    this.results.setAttribute("aria-busy", "true");
    const url = `${Theme.routes.predictive_search}?q=${encodeURIComponent(q)}&resources%5Blimit%5D=6`;
    try {
      const html = await Theme.fetchSection(url, this.sectionId, { signal: this.abort.signal });
      this.cache.set(q, html);
      if (this.input.value.trim() === q) this.render(html);
    } catch (err) {
      if (err && err.name === "AbortError") return;
      Theme.toast(err.message, "error");
      this.close();
    } finally {
      this.classList.remove("is-loading");
      this.results.removeAttribute("aria-busy");
    }
  }

  render(html) {
    this.results.innerHTML = html;
    this.options().forEach((option) => {
      ensureId(option, "PredictiveOption");
      option.setAttribute("aria-selected", "false");
    });
    if (this.results.innerHTML.trim()) this.open();
    else this.close();
  }

  options() {
    return [...this.results.querySelectorAll("[role='option']")].filter((el) => !el.closest("[hidden]"));
  }

  open() {
    this.results.hidden = false;
    this.input.setAttribute("aria-expanded", "true");
    this.classList.add("is-open");
  }

  close() {
    this.results.hidden = true;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
    this.classList.remove("is-open");
    this.options().forEach((o) => o.setAttribute("aria-selected", "false"));
  }

  isOpen() {
    return !this.results.hidden;
  }

  onKey(event) {
    if (event.key === "Escape") {
      if (this.isOpen()) {
        // Close the suggestions only; a second Escape closes the search drawer around it.
        event.preventDefault();
        event.stopPropagation();
        this.close();
        this.input.focus();
      }
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key) || !this.isOpen()) return;
    const list = this.options();
    if (!list.length) return;
    const index = list.findIndex((o) => o.getAttribute("aria-selected") === "true");
    if (event.key === "Enter") {
      if (index < 0) return; // the form submits to the search page
      event.preventDefault();
      const link = list[index].matches("a[href]") ? list[index] : list[index].querySelector("a[href]");
      if (link) link.click();
      return;
    }
    event.preventDefault();
    const next = event.key === "ArrowDown" ? (index + 1) % list.length : (index - 1 + list.length) % list.length;
    list.forEach((o, i) => o.setAttribute("aria-selected", String(i === next)));
    this.input.setAttribute("aria-activedescendant", list[next].id);
    list[next].scrollIntoView({ block: "nearest" });
    if (document.activeElement !== this.input) this.input.focus();
  }
}
define("predictive-search", PredictiveSearch);

/**
 * <facet-form data-section-id="ID" data-results="#ProductGridContainer"> around the GET form
 * .facets__form (filters and the sort select). A change re-draws the section's
 * [data-facets-swap] blocks without leaving the page; links in .active-filters and .pagination
 * do the same. Works as a plain form before this runs.
 */
class FacetForm extends HTMLElement {
  connectedCallback() {
    const marked = [...this.querySelectorAll("form.facets__form")];
    this.forms = marked.length ? marked : [...this.querySelectorAll("form")];
    if (!this.forms.length) return;
    this.render = Theme.debounce((form) => this.go(this.urlFrom(form)), 300);
    this.forms.forEach((form) => {
      form.addEventListener("change", (event) => {
        // Price boxes report on change (blur or Enter), the rest at once after the pause.
        this.render(form);
        this.syncTwin(event.target);
      });
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        this.render.cancel();
        this.go(this.urlFrom(form));
      });
    });

    this.scope = this.closest('[id^="shopify-section-"]') || document;
    this.onClick = (event) => {
      const link = event.target.closest(".active-filters a[href], .pagination a[href], a[data-facets-link]");
      if (!link || !this.scope.contains(link) || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
      const url = new URL(link.href, location.origin);
      if (url.origin !== location.origin || url.pathname !== location.pathname) return;
      event.preventDefault();
      this.go(url.pathname + url.search, { scroll: !!link.closest(".pagination") });
    };
    this.scope.addEventListener("click", this.onClick);
    this.onPop = (event) => {
      if (event.state && event.state.facets) this.go(location.pathname + location.search, { push: false });
    };
    window.addEventListener("popstate", this.onPop);
    if (!history.state || !history.state.facets) history.replaceState({ ...(history.state || {}), facets: true }, "", location.href);
  }

  disconnectedCallback() {
    if (this.scope && this.onClick) this.scope.removeEventListener("click", this.onClick);
    if (this.onPop) window.removeEventListener("popstate", this.onPop);
    if (this.abort) this.abort.abort();
  }

  get sectionId() {
    const wrapper = this.closest('[id^="shopify-section-"]');
    return this.dataset.sectionId || (wrapper ? wrapper.id.replace("shopify-section-", "") : "");
  }

  /** The page address the form describes: empty fields and the page number left out. */
  urlFrom(form) {
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form).entries()) {
      if (typeof value !== "string" || value.trim() === "" || name === "page" || name === "section_id") continue;
      params.append(name, value);
    }
    const action = form.getAttribute("action");
    const path = action ? new URL(action, location.origin).pathname : location.pathname;
    const query = params.toString();
    return query ? `${path}?${query}` : path;
  }

  /** A filter group drawn twice (sidebar and drawer) stays in step. */
  syncTwin(input) {
    if (!(input instanceof HTMLInputElement) || !input.name) return;
    this.forms.forEach((form) => {
      if (form.contains(input)) return;
      form.querySelectorAll(`[name="${CSS.escape(input.name)}"]`).forEach((other) => {
        if (input.type === "checkbox" || input.type === "radio") {
          if (other.value === input.value) other.checked = input.checked;
        } else other.value = input.value;
      });
    });
  }

  async go(url, { push = true, scroll = false } = {}) {
    if (!this.sectionId) {
      window.location.href = url;
      return;
    }
    if (this.abort) this.abort.abort();
    this.abort = new AbortController();
    const results = this.dataset.results ? document.querySelector(this.dataset.results) : null;
    if (results) {
      results.setAttribute("aria-busy", "true");
      results.classList.add("is-loading");
    }
    this.classList.add("is-loading");
    try {
      const res = await fetch(Theme.withParams(url, { section_id: this.sectionId }), {
        signal: this.abort.signal,
        credentials: "same-origin",
        headers: { Accept: "text/html" },
      });
      if (!res.ok) throw new Theme.ThemeError(Theme.t("errors.generic") || Theme.t("errors.network"), { status: res.status });
      const html = await res.text();
      const swapped = Theme.swap(html, "[data-facets-swap]", document);
      if (!swapped) {
        window.location.href = url;
        return;
      }
      if (push) history.pushState({ facets: true }, "", url);
      if (scroll) {
        const top = document.querySelector(this.dataset.results || "[data-facets-swap]");
        if (top) top.scrollIntoView({ block: "start", behavior: Theme.reducedMotion() ? "auto" : "smooth" });
      }
      Theme.emit("facets:updated", { url, sectionId: this.sectionId });
    } catch (err) {
      if (err && err.name === "AbortError") return;
      Theme.toast(err instanceof Theme.ThemeError ? err.message : Theme.t("errors.network"), "error");
    } finally {
      const fresh = this.dataset.results ? document.querySelector(this.dataset.results) : null;
      [results, fresh].forEach((el) => {
        if (!el) return;
        el.removeAttribute("aria-busy");
        el.classList.remove("is-loading");
      });
      this.classList.remove("is-loading");
    }
  }
}
define("facet-form", FacetForm);
