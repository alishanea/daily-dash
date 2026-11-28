/*
 * Bazaar interface pieces: <theme-slider>, <theme-tabs>, <countdown-timer>, <wishlist-button>,
 * <wishlist-count>, <recently-viewed>, <share-button>, <localization-picker>, <mega-menu>.
 */

const Theme = window.Theme;

const define = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};

/** Read and write a list in localStorage without ever throwing (private windows, blocked storage). */
const store = {
  read(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
    } catch {
      return [];
    }
  },
  write(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch {}
  },
};

/**
 * <theme-slider class="slider"> > .slider__track > .slider__slide, with [data-slider-prev] and
 * [data-slider-next] buttons and an optional empty .slider__dots. data-autoplay="5000" moves on
 * by itself, pausing on hover, on focus, out of view and under reduced motion.
 */
class ThemeSlider extends HTMLElement {
  connectedCallback() {
    this.track = this.querySelector(".slider__track");
    if (!this.track) return;
    this.prev = this.querySelector("[data-slider-prev]");
    this.next = this.querySelector("[data-slider-next]");
    this.dots = this.querySelector(".slider__dots");
    this.addEventListener("click", (event) => {
      if (event.target.closest("[data-slider-prev]")) this.go(-1);
      else if (event.target.closest("[data-slider-next]")) this.go(1);
      const dot = event.target.closest(".slider__dot[data-page]");
      if (dot) this.toPage(Number(dot.dataset.page));
    });
    this.update = () => this.sync();
    this.track.addEventListener("scroll", Theme.debounce(this.update, 60), { passive: true });
    if ("ResizeObserver" in window) {
      this.resize = new ResizeObserver(() => {
        this.buildDots();
        this.sync();
      });
      this.resize.observe(this.track);
    }
    this.buildDots();
    this.sync();
    this.setupAutoplay();
  }

  disconnectedCallback() {
    if (this.resize) this.resize.disconnect();
    if (this.visible) this.visible.disconnect();
    clearInterval(this.timer);
  }

  /** Scroll position from the start, the same in both directions (right to left gives negatives). */
  get offset() {
    return Math.abs(this.track.scrollLeft);
  }

  get pageWidth() {
    const slide = this.track.querySelector(".slider__slide");
    const gap = Number.parseFloat(getComputedStyle(this.track).columnGap) || 0;
    if (!slide) return this.track.clientWidth;
    const step = slide.getBoundingClientRect().width + gap;
    // Whole slides only, so a page never cuts a card in half.
    return Math.max(step, Math.floor((this.track.clientWidth + gap) / step) * step);
  }

  get pages() {
    return Math.max(1, Math.ceil((this.track.scrollWidth - 2) / Math.max(1, this.pageWidth)));
  }

  go(direction) {
    const sign = Theme.isRtl() ? -1 : 1;
    this.track.scrollBy({ left: direction * this.pageWidth * sign, behavior: Theme.reducedMotion() ? "auto" : "smooth" });
  }

  toPage(page) {
    const sign = Theme.isRtl() ? -1 : 1;
    this.track.scrollTo({ left: page * this.pageWidth * sign, behavior: Theme.reducedMotion() ? "auto" : "smooth" });
  }

  atStart() {
    return this.offset <= 2;
  }

  atEnd() {
    return this.offset + this.track.clientWidth >= this.track.scrollWidth - 2;
  }

  sync() {
    const scrollable = this.track.scrollWidth > this.track.clientWidth + 2;
    this.classList.toggle("is-scrollable", scrollable);
    if (this.prev) this.prev.disabled = !scrollable || this.atStart();
    if (this.next) this.next.disabled = !scrollable || this.atEnd();
    if (this.dots) {
      const current = this.atEnd() ? this.pages - 1 : Math.round(this.offset / Math.max(1, this.pageWidth));
      this.dots.querySelectorAll(".slider__dot").forEach((dot, i) => dot.setAttribute("aria-current", String(i === current)));
    }
  }

  buildDots() {
    if (!this.dots || this.dots.dataset.static !== undefined) return;
    const count = this.track.scrollWidth > this.track.clientWidth + 2 ? this.pages : 0;
    if (this.dots.childElementCount === count) return;
    this.dots.replaceChildren();
    for (let i = 0; i < count; i++) {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "slider__dot";
      dot.dataset.page = String(i);
      dot.setAttribute("aria-label", Theme.t("accessibility.go_to_slide", { index: i + 1, count }) || Theme.t("accessibility.slide_of", { index: i + 1, count }) || String(i + 1));
      this.dots.append(dot);
    }
  }

  setupAutoplay() {
    const ms = Number.parseInt(this.dataset.autoplay || "", 10);
    if (!ms || ms < 2000 || Theme.reducedMotion()) return;
    let paused = false;
    let inView = true;
    const hold = () => (paused = true);
    const free = () => (paused = false);
    this.addEventListener("mouseenter", hold);
    this.addEventListener("mouseleave", free);
    this.addEventListener("focusin", hold);
    this.addEventListener("focusout", (event) => {
      if (!this.contains(event.relatedTarget)) free();
    });
    if ("IntersectionObserver" in window) {
      this.visible = new IntersectionObserver(([entry]) => (inView = entry.isIntersecting));
      this.visible.observe(this);
    }
    this.timer = setInterval(() => {
      if (paused || !inView || document.hidden) return;
      if (this.atEnd()) this.toPage(0);
      else this.go(1);
    }, ms);
  }
}
define("theme-slider", ThemeSlider);

/**
 * <theme-tabs class="tabs"> > .tabs__list[role=tablist] > button.tabs__tab[role=tab]
 * [aria-controls], and .tabs__panel[role=tabpanel]. Arrow keys, Home and End move between tabs.
 */
class ThemeTabs extends HTMLElement {
  connectedCallback() {
    this.tabs = [...this.querySelectorAll(".tabs__tab, [role='tab']")].filter((t, i, all) => all.indexOf(t) === i);
    if (!this.tabs.length) return;
    const selected = this.tabs.find((t) => t.getAttribute("aria-selected") === "true") || this.tabs[0];
    this.select(selected, false);
    this.addEventListener("click", (event) => {
      const tab = event.target.closest(".tabs__tab, [role='tab']");
      if (tab && this.tabs.includes(tab)) this.select(tab, false);
    });
    this.addEventListener("keydown", (event) => {
      const index = this.tabs.indexOf(document.activeElement);
      if (index < 0) return;
      const forwardKey = Theme.isRtl() ? "ArrowLeft" : "ArrowRight";
      const backKey = Theme.isRtl() ? "ArrowRight" : "ArrowLeft";
      let next = null;
      if (event.key === forwardKey || event.key === "ArrowDown") next = this.tabs[(index + 1) % this.tabs.length];
      else if (event.key === backKey || event.key === "ArrowUp") next = this.tabs[(index - 1 + this.tabs.length) % this.tabs.length];
      else if (event.key === "Home") next = this.tabs[0];
      else if (event.key === "End") next = this.tabs[this.tabs.length - 1];
      if (!next) return;
      event.preventDefault();
      this.select(next, true);
    });
  }

  select(tab, focus) {
    this.tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = t.getAttribute("aria-controls") && document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
    this.dispatchEvent(new CustomEvent("tabs:change", { bubbles: true, detail: { tab } }));
  }
}
define("theme-tabs", ThemeTabs);

/**
 * <countdown-timer data-end="ISO date"> with [data-days] [data-hours] [data-minutes]
 * [data-seconds] children. When the time has passed: [data-expired] and .is-expired.
 */
class CountdownTimer extends HTMLElement {
  connectedCallback() {
    this.end = Date.parse(this.dataset.end || "");
    if (!Number.isFinite(this.end)) return;
    this.tick();
    this.timer = setInterval(() => this.tick(), 1000);
  }

  disconnectedCallback() {
    clearInterval(this.timer);
  }

  tick() {
    const left = Math.max(0, this.end - Date.now());
    const s = Math.floor(left / 1000);
    const parts = { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
    for (const [name, value] of Object.entries(parts)) {
      const el = this.querySelector(`[data-${name}]`);
      if (el) el.textContent = name === "days" ? String(value) : String(value).padStart(2, "0");
    }
    if (left === 0) {
      clearInterval(this.timer);
      this.setAttribute("data-expired", "");
      this.classList.add("is-expired");
      this.dispatchEvent(new CustomEvent("countdown:expired", { bubbles: true }));
    }
  }
}
define("countdown-timer", CountdownTimer);

// ── Wishlist (kept in this browser only: the server has none) ───────────────

const WISHLIST_KEY = "bazaar:wishlist";

const wishlist = {
  get: () => store.read(WISHLIST_KEY),
  has: (handle) => store.read(WISHLIST_KEY).includes(handle),
  set(list) {
    store.write(WISHLIST_KEY, list);
    Theme.emit("wishlist:changed", { handles: list });
  },
  add(handle) {
    const list = store.read(WISHLIST_KEY).filter((h) => h !== handle);
    list.unshift(handle);
    wishlist.set(list.slice(0, 200));
  },
  remove(handle) {
    wishlist.set(store.read(WISHLIST_KEY).filter((h) => h !== handle));
  },
  toggle(handle) {
    const had = wishlist.has(handle);
    if (had) wishlist.remove(handle);
    else wishlist.add(handle);
    return !had;
  },
};
Theme.wishlist = wishlist;

// Another tab changed it: tell this page.
window.addEventListener("storage", (event) => {
  if (event.key === WISHLIST_KEY) Theme.emit("wishlist:changed", { handles: wishlist.get() });
});

/** The <button> inside an element, or the element itself made to behave like one. */
const buttonOf = (el) => {
  const inner = el.querySelector("button");
  if (inner) return inner;
  if (!el.hasAttribute("role")) el.setAttribute("role", "button");
  if (!el.hasAttribute("tabindex")) el.tabIndex = 0;
  if (!el.dataset.keyed) {
    el.dataset.keyed = "true";
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        el.click();
      }
    });
  }
  return el;
};

/** <wishlist-button data-handle data-title>: aria-pressed shows whether it is saved. */
class WishlistButton extends HTMLElement {
  connectedCallback() {
    if (!this.dataset.handle) return;
    this.button = buttonOf(this);
    this.sync();
    this.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const saved = wishlist.toggle(this.dataset.handle);
      const title = this.dataset.title || "";
      const message = Theme.t(saved ? "wishlist.added" : "wishlist.removed", { title });
      if (message) Theme.toast(message, "success");
    });
    this.off = Theme.on("wishlist:changed", () => this.sync());
  }

  disconnectedCallback() {
    if (this.off) this.off();
  }

  sync() {
    const saved = wishlist.has(this.dataset.handle);
    this.button.setAttribute("aria-pressed", String(saved));
    this.classList.toggle("is-active", saved);
  }
}
define("wishlist-button", WishlistButton);

/** <wishlist-count>: how many products are saved; data-count="0" lets the stylesheet hide it. */
class WishlistCount extends HTMLElement {
  connectedCallback() {
    this.sync();
    this.off = Theme.on("wishlist:changed", () => this.sync());
  }

  disconnectedCallback() {
    if (this.off) this.off();
  }

  sync() {
    const n = wishlist.get().length;
    this.textContent = String(n);
    this.dataset.count = String(n);
  }
}
define("wishlist-count", WishlistCount);

// ── Recently viewed ──────────────────────────────────────────────────────────

const RECENT_KEY = "bazaar:recent";
const productCache = new Map();

/** /products/<handle>.js once per page, shared by every element that asks. */
function loadProduct(handle) {
  if (!productCache.has(handle)) {
    productCache.set(
      handle,
      Theme.request(Theme.url(`products/${encodeURIComponent(handle)}.js`)).catch((err) => {
        productCache.delete(handle);
        throw err;
      }),
    );
  }
  return productCache.get(handle);
}
Theme.loadProduct = loadProduct;

/** A product image address at a given width (the platform's image addresses accept ?width=). */
const sized = (src, width) => {
  if (!src) return "";
  try {
    const u = new URL(src, location.origin);
    u.searchParams.set("width", String(width));
    return u.origin === location.origin ? u.pathname + u.search : u.href;
  } catch {
    return src;
  }
};

/**
 * <recently-viewed data-limit="8" data-current="handle"> with a <template> holding one product's
 * markup ([data-field="title|url|price|image|seller"] slots) and an optional [data-recent-list]
 * to fill. Stays hidden until it has something to show.
 */
class RecentlyViewed extends HTMLElement {
  connectedCallback() {
    const current = this.dataset.current;
    let list = store.read(RECENT_KEY);
    if (current) {
      list = [current, ...list.filter((h) => h !== current)].slice(0, 24);
      store.write(RECENT_KEY, list);
    }
    this.template = this.querySelector("template");
    if (!this.template) return;
    const limit = Number.parseInt(this.dataset.limit || "8", 10) || 8;
    const handles = list.filter((h) => h !== current).slice(0, limit);
    if (!handles.length) {
      this.hidden = true;
      return;
    }
    this.draw(handles);
  }

  async draw(handles) {
    const results = await Promise.all(
      handles.map((h) =>
        loadProduct(h).catch((err) => {
          // Gone or hidden now: forget it.
          if (err && err.status === 404) store.write(RECENT_KEY, store.read(RECENT_KEY).filter((x) => x !== h));
          return null;
        }),
      ),
    );
    const products = results.filter(Boolean);
    const target = this.querySelector("[data-recent-list]") || this.template.parentElement;
    if (!products.length || !target) {
      this.hidden = true;
      return;
    }
    const fragment = document.createDocumentFragment();
    products.forEach((product) => fragment.append(this.fill(product)));
    target.querySelectorAll("[data-recent-item]").forEach((el) => el.remove());
    target.append(fragment);
    this.hidden = false;
    this.dispatchEvent(new CustomEvent("recently-viewed:drawn", { bubbles: true, detail: { count: products.length } }));
  }

  fill(product) {
    const node = this.template.content.cloneNode(true);
    const first = node.firstElementChild;
    if (first) first.setAttribute("data-recent-item", "");
    node.querySelectorAll("[data-field]").forEach((el) => {
      const field = el.dataset.field;
      if (field === "title") el.textContent = product.title || "";
      else if (field === "url") el.setAttribute("href", product.url || Theme.url(`products/${product.handle}`));
      else if (field === "price") {
        const varies = product.price_varies || product.price_min !== product.price_max;
        el.textContent = varies ? Theme.t("products.from_price", { price: Theme.money(product.price_min ?? product.price) }) || Theme.money(product.price_min ?? product.price) : Theme.money(product.price);
      } else if (field === "image") {
        const src = product.featured_image || (product.media && product.media[0] && product.media[0].src) || "";
        if (!src) {
          el.hidden = true;
          return;
        }
        if (el instanceof HTMLImageElement) {
          el.src = sized(src, 480);
          el.srcset = `${sized(src, 240)} 240w, ${sized(src, 480)} 480w, ${sized(src, 720)} 720w`;
          el.alt = product.title || "";
          el.loading = "lazy";
        } else el.style.backgroundImage = `url("${sized(src, 480)}")`;
      } else if (field === "seller") {
        if (product.seller && product.seller.name) {
          el.textContent = product.seller.name;
          if (el instanceof HTMLAnchorElement && product.seller.url) el.href = product.seller.url;
        } else el.hidden = true;
      }
    });
    // Links with no field of their own go to the product too.
    node.querySelectorAll("a:not([href])").forEach((a) => a.setAttribute("href", product.url || "#"));
    return node;
  }
}
define("recently-viewed", RecentlyViewed);

// ── Share ────────────────────────────────────────────────────────────────────

/** <share-button data-url data-title>: the device's share sheet, else copies the address. */
class ShareButton extends HTMLElement {
  connectedCallback() {
    this.button = buttonOf(this);
    this.addEventListener("click", (event) => {
      event.preventDefault();
      this.share();
    });
  }

  async share() {
    const url = new URL(this.dataset.url || location.href, location.origin).href;
    const title = this.dataset.title || document.title;
    if (navigator.share) {
      try {
        await navigator.share({ url, title });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      const status = this.querySelector("[data-share-status]");
      if (status) status.textContent = Theme.t("general.link_copied");
      Theme.toast(Theme.t("general.link_copied"), "success");
    } catch {
      // No clipboard either: show the address so it can be copied by hand.
      Theme.toast(url, "info", { timeout: 10000 });
    }
  }
}
define("share-button", ShareButton);

/** <localization-picker> around {% form 'localization' %}: a changed select sends the form. */
class LocalizationPicker extends HTMLElement {
  connectedCallback() {
    this.addEventListener("change", (event) => {
      if (!(event.target instanceof HTMLSelectElement)) return;
      const form = event.target.form || this.querySelector("form");
      if (!form) return;
      if (form.requestSubmit) form.requestSubmit();
      else form.submit();
    });
    // Buttons that carry a value ([data-value]) fill the hidden field named by data-name, then send.
    this.addEventListener("click", (event) => {
      const choice = event.target.closest("[data-value][data-name]");
      const form = this.querySelector("form");
      if (!choice || !form) return;
      event.preventDefault();
      const field = form.querySelector(`[name="${CSS.escape(choice.dataset.name)}"]`);
      if (field) field.value = choice.dataset.value;
      if (form.requestSubmit) form.requestSubmit();
      else form.submit();
    });
  }
}
define("localization-picker", LocalizationPicker);

// ── Mega menu ────────────────────────────────────────────────────────────────

/**
 * <mega-menu> around the desktop navigation. Each details.nav__item opens on hover (after a short
 * pause, so passing over does nothing) and on click; only one is open; Escape, a click outside
 * and leaving with the keyboard close it.
 */
class MegaMenu extends HTMLElement {
  connectedCallback() {
    this.items = [...this.querySelectorAll("details.nav__item")];
    if (!this.items.length) return;
    this.hover = window.matchMedia("(hover: hover) and (pointer: fine)");
    this.items.forEach((item) => {
      const summary = item.querySelector(":scope > summary");
      if (summary) summary.setAttribute("aria-expanded", String(item.open));
      item.addEventListener("toggle", () => {
        if (summary) summary.setAttribute("aria-expanded", String(item.open));
        if (item.open) this.closeOthers(item);
        this.classList.toggle("is-open", this.items.some((i) => i.open));
      });
      item.addEventListener("mouseenter", () => this.intend(item, true));
      item.addEventListener("mouseleave", () => this.intend(item, false));
      if (summary) {
        // A hover already opened it: a click then should not close it straight away.
        summary.addEventListener("click", (event) => {
          if (this.hover.matches && item.open && item.dataset.hoverOpened === "true") {
            event.preventDefault();
            delete item.dataset.hoverOpened;
          }
        });
      }
    });
    this.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const open = this.items.find((i) => i.open);
      if (!open) return;
      event.preventDefault();
      open.open = false;
      const summary = open.querySelector(":scope > summary");
      if (summary) summary.focus();
    });
    this.addEventListener("focusout", (event) => {
      if (!this.contains(event.relatedTarget)) this.closeAll();
    });
    this.onOutside = (event) => {
      if (!this.contains(event.target)) this.closeAll();
    };
    document.addEventListener("click", this.onOutside);
  }

  disconnectedCallback() {
    if (this.onOutside) document.removeEventListener("click", this.onOutside);
    clearTimeout(this.timer);
  }

  intend(item, open) {
    if (!this.hover.matches) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (open && !item.open) {
        item.open = true;
        item.dataset.hoverOpened = "true";
      } else if (!open && item.open) {
        item.open = false;
        delete item.dataset.hoverOpened;
      }
    }, open ? 120 : 200);
  }

  closeOthers(keep) {
    this.items.forEach((i) => {
      if (i !== keep && i.open) i.open = false;
    });
  }

  closeAll() {
    this.items.forEach((i) => {
      if (i.open) i.open = false;
    });
  }
}
define("mega-menu", MegaMenu);
