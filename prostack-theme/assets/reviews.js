/*
 * Bazaar product reviews: <product-reviews data-url data-per-page data-count>.
 * - Reads /products/<handle>/reviews.json page by page and draws each review from the section's
 *   <template data-review-template> (slots: [data-field="initial|author|date|verified|rating|
 *   title|body|photos|reply|reply-text"]).
 * - Fills the star spread bars; a bar filters the list to that many stars.
 * - Sends the review form to /reviews as JSON and says whether it is live or waiting for a check.
 * - Shows the ?review_posted=true|false message left by the plain form post, then tidies the address.
 * Every word comes from the section's <script type="application/json" data-reviews-strings>.
 */

const Theme = window.Theme || {};

const fill = (text, vars = {}) =>
  String(text || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => (vars[key] === undefined ? "" : String(vars[key])));

function takeFlag(name) {
  const url = new URL(location.href);
  if (!url.searchParams.has(name)) return null;
  const value = url.searchParams.get(name);
  url.searchParams.delete(name);
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  return value;
}

class ProductReviews extends HTMLElement {
  connectedCallback() {
    if (this.started) return;
    this.started = true;
    try {
      const raw = this.querySelector("script[data-reviews-strings]");
      this.strings = raw ? JSON.parse(raw.textContent) : {};
    } catch {
      this.strings = {};
    }
    this.list = this.querySelector("[data-reviews-list]");
    this.template = this.querySelector("template[data-review-template]");
    this.pager = this.querySelector("[data-reviews-pagination]");
    this.status = this.querySelector("[data-reviews-status]");
    this.filterBox = this.querySelector("[data-reviews-filter]");
    this.perPage = Number(this.dataset.perPage) || 5;
    this.rating = 0;
    this.page = 1;
    this.dateFormat = new Intl.DateTimeFormat(document.documentElement.lang || undefined, { year: "numeric", month: "long", day: "numeric" });

    this.addEventListener("click", (event) => this.onClick(event));
    this.setupForm();
    this.showFlag();

    if (!this.list) return;
    if (!("IntersectionObserver" in window)) return this.load(1);
    this.observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        this.observer.disconnect();
        if (!this.requested) this.load(1);
      },
      { rootMargin: "0px 0px 500px 0px" },
    );
    this.observer.observe(this);
  }

  disconnectedCallback() {
    if (this.observer) this.observer.disconnect();
    if (this.controller) this.controller.abort();
  }

  t(key, vars) {
    return fill(this.strings[key], vars);
  }

  plural(key, count, vars = {}) {
    const one = this.strings[`${key}_one`];
    const other = this.strings[`${key}_other`];
    return fill(count === 1 ? one || other : other || one, { count, ...vars });
  }

  /** Clicks on star bars, the "show all" link and the page buttons. */
  onClick(event) {
    const filter = event.target.closest("[data-rating-filter]");
    if (filter && !filter.disabled) {
      const value = Number(filter.dataset.ratingFilter) || 0;
      this.rating = value === this.rating ? 0 : value;
      this.load(1, true);
      return;
    }
    const pageButton = event.target.closest("[data-reviews-page]");
    if (pageButton && !pageButton.disabled) {
      this.load(Number(pageButton.dataset.reviewsPage) || 1, true);
    }
  }

  async load(page, scroll = false) {
    if (!this.list) return;
    this.requested = true;
    if (this.controller) this.controller.abort();
    const controller = new AbortController();
    this.controller = controller;
    const url = new URL(this.dataset.url, location.origin);
    url.searchParams.set("page", String(page));
    url.searchParams.set("limit", String(this.perPage));
    if (this.rating) url.searchParams.set("rating", String(this.rating));
    this.list.setAttribute("aria-busy", "true");
    try {
      const res = await fetch(url.pathname + url.search, { credentials: "same-origin", headers: { Accept: "application/json" }, signal: controller.signal });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      this.page = data.page || page;
      this.drawBars(data);
      this.drawList(data);
      this.drawPager(data);
      this.drawFilter(data);
      if (scroll) {
        const top = this.list.getBoundingClientRect().top;
        const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) || 0;
        if (top < header || top > window.innerHeight) {
          const reduced = Theme.reducedMotion ? Theme.reducedMotion() : false;
          window.scrollBy({ top: top - header - 24, behavior: reduced ? "auto" : "smooth" });
        }
      }
    } catch (error) {
      if (error && error.name === "AbortError") return;
      this.list.replaceChildren();
      if (this.status) this.status.textContent = this.t("load_error");
    } finally {
      if (this.controller === controller) this.list.removeAttribute("aria-busy");
    }
  }

  drawBars(data) {
    const total = Number(data.count) || 0;
    const spread = data.distribution || {};
    this.querySelectorAll("[data-reviews-bars] [data-rating-filter]").forEach((bar) => {
      const stars = Number(bar.dataset.ratingFilter);
      const n = Number(spread[stars]) || 0;
      const share = total ? Math.round((n / total) * 100) : 0;
      const fillEl = bar.querySelector("[data-bar-fill]");
      const countEl = bar.querySelector("[data-bar-count]");
      if (fillEl) fillEl.style.setProperty("--fill", `${share}%`);
      if (countEl) countEl.textContent = String(n);
      bar.disabled = n === 0;
      bar.setAttribute("aria-pressed", String(this.rating === stars));
      bar.setAttribute("aria-label", this.t("bar", { stars, count: n, percent: share }));
    });
  }

  drawFilter(data) {
    if (!this.filterBox) return;
    this.filterBox.hidden = !this.rating;
    const text = this.filterBox.querySelector("[data-reviews-filter-text]");
    if (text && this.rating) {
      const n = Number((data.distribution || {})[this.rating]) || 0;
      text.textContent = this.plural("filtered", n, { stars: this.rating });
    }
  }

  drawList(data) {
    const items = Array.isArray(data.items) ? data.items : [];
    const nodes = items.map((item) => this.drawReview(item)).filter(Boolean);
    this.list.replaceChildren(...nodes);
    if (this.status) this.status.textContent = nodes.length ? "" : this.t("no_match");
  }

  drawReview(item) {
    if (!this.template) return null;
    const frag = this.template.content.cloneNode(true);
    const root = frag.firstElementChild;
    const slot = (name) => root.querySelector(`[data-field="${name}"]`);
    const author = String(item.author || "").trim();

    const initial = slot("initial");
    if (initial) initial.textContent = Array.from(author)[0] || "";
    const who = slot("author");
    if (who) who.textContent = author;

    const date = slot("date");
    const when = item.createdAt ? new Date(item.createdAt) : null;
    if (date && when && !Number.isNaN(when.getTime())) {
      date.dateTime = item.createdAt;
      date.textContent = this.dateFormat.format(when);
    } else if (date) date.remove();

    const verified = slot("verified");
    if (verified) verified.hidden = !item.verified;

    const rating = slot("rating");
    const value = Math.max(0, Math.min(5, Number(item.rating) || 0));
    if (rating) {
      rating.setAttribute("aria-label", this.t("rated", { value, max: 5 }));
      const stars = rating.querySelector(".rating__stars");
      if (stars) stars.style.setProperty("--rating", String(value));
    }

    const title = slot("title");
    if (title) title.textContent = String(item.title || "").trim();
    const body = slot("body");
    if (body) body.textContent = String(item.body || "").trim();

    const photos = slot("photos");
    // Only pictures the shop stores: a full https address or a path on this site.
    const urls = Array.isArray(item.photos) ? item.photos.filter((p) => typeof p === "string" && (/^https:\/\//.test(p) || /^\/(?!\/)/.test(p))) : [];
    if (photos && urls.length) {
      photos.hidden = false;
      for (const src of urls.slice(0, 6)) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = src;
        a.target = "_blank";
        a.rel = "noopener";
        const img = document.createElement("img");
        img.src = src;
        img.alt = "";
        img.loading = "lazy";
        img.width = 72;
        img.height = 72;
        a.append(img);
        li.append(a);
        photos.append(li);
      }
    }

    const reply = slot("reply");
    const replyText = String(item.reply || "").trim();
    if (reply && replyText) {
      reply.hidden = false;
      const text = slot("reply-text");
      if (text) text.textContent = replyText;
    }
    return root;
  }

  drawPager(data) {
    if (!this.pager) return;
    const pages = Number(data.pages) || 1;
    const current = this.page;
    const list = this.pager.querySelector(".pagination__list") || this.pager;
    this.pager.hidden = pages <= 1;
    if (pages <= 1) return list.replaceChildren();

    const button = (page, label, extra = "", disabled = false) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = `pagination__item ${extra}`.trim();
      b.dataset.reviewsPage = String(page);
      b.disabled = disabled;
      return { li, b, label };
    };
    const items = [];
    const prev = button(current - 1, this.t("previous"), "pagination__item--prev", current <= 1);
    prev.b.setAttribute("aria-label", prev.label);
    prev.b.innerHTML = '<svg class="icon icon-flip-rtl" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>';
    items.push(prev);

    const shown = new Set([1, pages, current - 1, current, current + 1].filter((p) => p >= 1 && p <= pages));
    let last = 0;
    for (const p of [...shown].sort((a, b) => a - b)) {
      if (p - last > 1) {
        const gap = document.createElement("li");
        gap.innerHTML = '<span class="pagination__item pagination__item--gap" aria-hidden="true">&hellip;</span>';
        items.push({ li: gap });
      }
      const item = button(p, String(p), p === current ? "pagination__item--current" : "");
      item.b.textContent = String(p);
      if (p === current) {
        item.b.setAttribute("aria-current", "page");
        item.b.setAttribute("aria-label", this.t("current_page", { page: p }));
      } else item.b.setAttribute("aria-label", this.t("page", { page: p }));
      items.push(item);
      last = p;
    }

    const next = button(current + 1, this.t("next"), "pagination__item--next", current >= pages);
    next.b.setAttribute("aria-label", next.label);
    next.b.innerHTML = '<svg class="icon icon-flip-rtl" aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>';
    items.push(next);

    list.replaceChildren(...items.map((i) => {
      if (i.b) i.li.append(i.b);
      return i.li;
    }));
  }

  /** The ?review_posted flag the plain form post leaves behind. */
  showFlag() {
    const flag = takeFlag("review_posted");
    if (flag !== "true" && flag !== "false") return;
    const box = this.querySelector(`[data-review-flag="${flag}"]`);
    if (!box) return;
    box.hidden = false;
    requestAnimationFrame(() => {
      const reduced = Theme.reducedMotion ? Theme.reducedMotion() : false;
      this.closest(".section")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    });
  }

  setupForm() {
    this.form = this.querySelector("form[data-review-form]");
    if (!this.form) return;
    this.form.addEventListener("submit", (event) => this.onSubmit(event));
    this.form.addEventListener("change", (event) => {
      if (event.target.name === "rating") this.form.querySelector(".review-form__rating")?.removeAttribute("aria-invalid");
      if (event.target.getAttribute("aria-invalid") && event.target.checkValidity()) event.target.removeAttribute("aria-invalid");
    });
    // Opening the form again after sending starts a fresh one.
    const dialog = this.form.closest("dialog");
    if (dialog) dialog.addEventListener("close", () => {
      if (!this.sent) return;
      this.sent = false;
      this.form.reset();
      this.form.hidden = false;
      const done = this.querySelector("[data-review-done]");
      if (done) done.hidden = true;
    });
  }

  formError(message, field) {
    const box = this.form.querySelector("[data-review-error]");
    if (box) {
      box.textContent = message;
      box.hidden = !message;
    } else if (message && Theme.toast) Theme.toast(message, "error");
    if (field) field.focus();
  }

  validate() {
    const rating = this.form.querySelector("input[name='rating']:checked");
    const group = this.form.querySelector(".review-form__rating");
    if (!rating) {
      group?.setAttribute("aria-invalid", "true");
      this.formError(this.t("error_rating"), this.form.querySelector("input[name='rating']"));
      return false;
    }
    let first = null;
    for (const field of this.form.querySelectorAll("input[required]:not([type='radio']), textarea[required]")) {
      const ok = field.value.trim() !== "" && field.checkValidity();
      if (ok) field.removeAttribute("aria-invalid");
      else field.setAttribute("aria-invalid", "true");
      if (!ok && !first) first = field;
    }
    if (first) {
      this.formError(this.t("error_required"), first);
      return false;
    }
    return true;
  }

  async onSubmit(event) {
    event.preventDefault();
    this.formError("");
    if (!this.validate()) return;
    const button = this.form.querySelector("[type='submit']");
    const data = Object.fromEntries(new FormData(this.form).entries());
    if (button) {
      button.setAttribute("aria-busy", "true");
      button.disabled = true;
    }
    try {
      const res = await fetch(this.form.getAttribute("action"), {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json", "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
        body: JSON.stringify(data),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body || body.ok === false) {
        const key = res.status === 429 ? "error_busy" : res.status === 400 ? "error_check" : "error_generic";
        return this.formError(this.t(key));
      }
      this.sent = true;
      const live = body.status === "published";
      this.form.hidden = true;
      const done = this.querySelector("[data-review-done]");
      const text = this.querySelector("[data-review-done-text]");
      if (text) text.textContent = this.t(live ? "published" : "pending");
      if (done) {
        done.hidden = false;
        done.focus({ preventScroll: true });
      }
      if (live) {
        this.rating = 0;
        this.load(1);
      }
    } catch {
      this.formError(this.t("error_network"));
    } finally {
      if (button) {
        button.removeAttribute("aria-busy");
        button.disabled = false;
      }
    }
  }
}

if (!customElements.get("product-reviews")) customElements.define("product-reviews", ProductReviews);
