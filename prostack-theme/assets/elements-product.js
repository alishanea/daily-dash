/*
 * Bazaar product: <quantity-input>, <variant-picker>, <product-gallery>, <sticky-buy-bar>.
 */

const Theme = window.Theme;

const define = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};

/** The section wrapper an element sits in, and its id as the Section Rendering API knows it. */
const sectionOf = (el) => el.closest('[id^="shopify-section-"]');
const sectionIdOf = (el) => {
  const wrapper = sectionOf(el);
  return el.dataset.sectionId || (wrapper ? wrapper.id.replace("shopify-section-", "") : "");
};

/**
 * <quantity-input class="quantity"> > button[name=minus], input.quantity__input, button[name=plus].
 * Respects the input's min, max and step and fires "change" on the input.
 */
class QuantityInput extends HTMLElement {
  connectedCallback() {
    this.input = this.querySelector("input");
    if (!this.input) return;
    this.addEventListener("click", (event) => {
      const button = event.target.closest("button[name='minus'], button[name='plus']");
      if (!button || !this.contains(button)) return;
      event.preventDefault();
      this.step(button.name === "plus" ? 1 : -1);
    });
    this.input.addEventListener("change", () => this.clamp(false));
    this.input.addEventListener("input", () => this.syncButtons());
    this.syncButtons();
  }

  get bounds() {
    const min = Number.parseFloat(this.input.min);
    const max = Number.parseFloat(this.input.max);
    const step = Number.parseFloat(this.input.step);
    return { min: Number.isFinite(min) ? min : 0, max: Number.isFinite(max) ? max : Infinity, step: Number.isFinite(step) && step > 0 ? step : 1 };
  }

  step(direction) {
    const { min, max, step } = this.bounds;
    const current = Number.parseFloat(this.input.value) || 0;
    const next = Math.min(max, Math.max(min, current + direction * step));
    if (next === current) return;
    this.input.value = String(next);
    this.syncButtons();
    this.input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /** Keep a typed value inside the limits; `notify` fires change when the value had to move. */
  clamp(notify) {
    const { min, max } = this.bounds;
    const raw = Number.parseFloat(this.input.value);
    const value = Number.isFinite(raw) ? Math.min(max, Math.max(min, Math.round(raw))) : Math.max(min, 1);
    if (String(value) !== this.input.value) {
      this.input.value = String(value);
      if (notify) this.input.dispatchEvent(new Event("change", { bubbles: true }));
    }
    this.syncButtons();
  }

  syncButtons() {
    const { min, max } = this.bounds;
    const value = Number.parseFloat(this.input.value) || 0;
    const minus = this.querySelector("button[name='minus']");
    const plus = this.querySelector("button[name='plus']");
    if (minus) minus.disabled = value <= min;
    if (plus) plus.disabled = value >= max;
  }
}
define("quantity-input", QuantityInput);

/**
 * <variant-picker data-section-id data-product-url> with <script type="application/json"
 * data-variants> inside, radios .variant-picker__input or selects .variant-picker__select named
 * option1 to option3. Picks the variant, then updates the form, the address, prices and the
 * section's [data-variant-swap] blocks, and emits variant:changed.
 */
class VariantPicker extends HTMLElement {
  connectedCallback() {
    const data = this.querySelector("script[data-variants]");
    try {
      this.variants = data ? JSON.parse(data.textContent || "[]") : [];
    } catch {
      this.variants = [];
    }
    if (!Array.isArray(this.variants)) this.variants = this.variants && Array.isArray(this.variants.variants) ? this.variants.variants : [];
    this.addEventListener("change", (event) => {
      if (event.target.matches(".variant-picker__input, .variant-picker__select, [name^='option']")) this.onChange();
    });
    this.markAvailability();
  }

  get scope() {
    return sectionOf(this) || document;
  }

  /** Selected value per option position, in order. */
  selected() {
    const values = [];
    for (let i = 1; i <= 3; i++) {
      const name = `option${i}`;
      const checked = this.querySelector(`input[name="${name}"]:checked`);
      const select = this.querySelector(`select[name="${name}"]`);
      const value = checked ? checked.value : select ? select.value : null;
      if (value === null) break;
      values.push(value);
    }
    return values;
  }

  optionsOf(variant) {
    return Array.isArray(variant.options) ? variant.options : [variant.option1, variant.option2, variant.option3].filter((v) => v !== null && v !== undefined);
  }

  find(values) {
    return this.variants.find((variant) => values.every((value, i) => this.optionsOf(variant)[i] === value)) || null;
  }

  /** Mark each value that no available variant has, given the other choices. */
  markAvailability() {
    const values = this.selected();
    values.forEach((_, i) => {
      const name = `option${i + 1}`;
      const has = (value) => {
        const wanted = values.slice();
        wanted[i] = value;
        return this.variants.some((v) => v.available && wanted.every((w, j) => j > i || this.optionsOf(v)[j] === w));
      };
      this.querySelectorAll(`input[name="${name}"]`).forEach((input) => {
        const ok = has(input.value);
        input.dataset.available = String(ok);
        const label = input.id ? this.querySelector(`label[for="${CSS.escape(input.id)}"]`) : input.closest("label");
        if (label) label.classList.toggle("is-unavailable", !ok);
      });
      this.querySelectorAll(`select[name="${name}"] option`).forEach((option) => {
        option.dataset.available = String(has(option.value));
      });
    });
  }

  onChange() {
    const variant = this.find(this.selected());
    this.markAvailability();
    this.querySelectorAll("[data-selected-value]").forEach((el) => {
      const i = Number.parseInt(el.dataset.selectedValue, 10) || 1;
      el.textContent = this.selected()[i - 1] || "";
    });
    this.updateForms(variant);
    this.updateButtons(variant);
    if (!variant) return;
    this.updatePrice(variant);
    this.updateUrl(variant);
    this.fetchSwap(variant);
    Theme.emit("variant:changed", { variant, sectionId: sectionIdOf(this), productUrl: this.dataset.productUrl || "", picker: this });
  }

  updateForms(variant) {
    this.scope.querySelectorAll("product-form input[name='id'], form[action*='/cart/add'] input[name='id']").forEach((input) => {
      input.value = variant ? variant.id : "";
      input.disabled = !variant;
    });
  }

  updateButtons(variant) {
    const word = !variant ? Theme.t("products.unavailable") : variant.available ? Theme.t("products.add_to_cart") : Theme.t("products.sold_out");
    this.scope.querySelectorAll("product-form").forEach((form) => {
      form.querySelectorAll("button[type='submit']").forEach((button) => {
        button.disabled = !variant || !variant.available;
        if (button.name === "checkout_now") return;
        const label = button.querySelector("[data-add-text]");
        if (label && word) label.textContent = word;
        else if (!button.querySelector("svg, img") && word) button.textContent = word;
      });
    });
  }

  /** Quick client side price while the section is fetched; the swap replaces it with the real markup. */
  updatePrice(variant) {
    this.scope.querySelectorAll("[data-price]").forEach((block) => {
      const current = block.querySelector(".price__current");
      const price = block.classList.contains("price") ? block : block.querySelector(".price");
      if (current) current.textContent = Theme.money(variant.price);
      const onSale = variant.compare_at_price && variant.compare_at_price > variant.price;
      /* The struck through price is written into the page only when the variant it opened on was
         itself reduced. Choosing a different size has to be able to say what that one was worth,
         so where there is nowhere to write it and the chosen one is on sale, the place is made. */
      let compare = block.querySelector(".price__compare");
      if (!compare && onSale && current) {
        compare = document.createElement("s");
        compare.className = "price__compare";
        current.before(compare);
      }
      if (compare) {
        compare.textContent = onSale ? Theme.money(variant.compare_at_price) : "";
        compare.hidden = !onSale;
      }
      if (price) {
        price.classList.toggle("price--sale", !!onSale);
        price.classList.toggle("price--soldout", !variant.available);
      }
    });
  }

  updateUrl(variant) {
    if (this.dataset.updateUrl === "false" || !this.dataset.productUrl) return;
    const url = Theme.withParams(this.dataset.productUrl, { variant: variant.id });
    history.replaceState(history.state, "", url);
  }

  async fetchSwap(variant) {
    const sectionId = sectionIdOf(this);
    if (!sectionId || !this.dataset.productUrl) return;
    if (this.abort) this.abort.abort();
    this.abort = new AbortController();
    const scope = this.scope;
    scope.classList.add("is-loading");
    try {
      const html = await Theme.fetchSection(Theme.withParams(this.dataset.productUrl, { variant: variant.id }), sectionId, { signal: this.abort.signal });
      Theme.swap(html, "[data-variant-swap]", scope);
      Theme.emit("variant:swapped", { variant, sectionId });
    } catch (err) {
      if (err && err.name !== "AbortError") Theme.toast(err.message, "error");
    } finally {
      scope.classList.remove("is-loading");
    }
  }
}
define("variant-picker", VariantPicker);

/**
 * <product-gallery> > .gallery__main (a scroll snap track of .gallery__slide[data-media-id]),
 * .gallery__thumbs > button.gallery__thumb[data-media-id], optional [data-gallery-prev] and
 * [data-gallery-next], [data-zoom] buttons and a dialog.lightbox > .lightbox__track.
 */
class ProductGallery extends HTMLElement {
  connectedCallback() {
    this.track = this.querySelector(".gallery__main");
    if (!this.track) return;
    this.addEventListener("click", (event) => this.onClick(event));
    this.off = Theme.on("variant:changed", (event) => {
      const detail = event.detail || {};
      if (detail.sectionId && detail.sectionId !== sectionIdOf(this)) return;
      const media = detail.variant && detail.variant.featured_media;
      if (media && media.id) this.show(media.id, { smooth: !Theme.reducedMotion() });
    });
    if ("IntersectionObserver" in window) {
      this.observer = new IntersectionObserver((entries) => this.onSeen(entries), { root: this.track, threshold: 0.6 });
      this.slides().forEach((slide) => this.observer.observe(slide));
    }
    this.track.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const forward = (event.key === "ArrowRight") !== Theme.isRtl();
      event.preventDefault();
      this.move(forward ? 1 : -1);
    });
  }

  disconnectedCallback() {
    if (this.off) this.off();
    if (this.observer) this.observer.disconnect();
  }

  slides() {
    return [...this.track.querySelectorAll(".gallery__slide")];
  }

  current() {
    return this.slides().find((slide) => slide.classList.contains("is-active")) || this.slides()[0];
  }

  onClick(event) {
    const thumb = event.target.closest(".gallery__thumb[data-media-id]");
    if (thumb) {
      event.preventDefault();
      this.show(thumb.dataset.mediaId, { smooth: !Theme.reducedMotion() });
      return;
    }
    if (event.target.closest("[data-gallery-prev]")) this.move(-1);
    else if (event.target.closest("[data-gallery-next]")) this.move(1);
    const zoom = event.target.closest("[data-zoom]");
    if (zoom) {
      event.preventDefault();
      const slide = zoom.closest(".gallery__slide");
      this.zoom(zoom.dataset.zoom || (slide && slide.dataset.mediaId), zoom);
    }
  }

  move(step) {
    const list = this.slides();
    const index = list.indexOf(this.current());
    const next = list[Math.max(0, Math.min(list.length - 1, index + step))];
    if (next) this.show(next.dataset.mediaId, { smooth: !Theme.reducedMotion() });
  }

  /** Scroll the main track to a media id and mark its thumbnail. */
  show(mediaId, { smooth = true } = {}) {
    const slide = this.track.querySelector(`.gallery__slide[data-media-id="${CSS.escape(String(mediaId))}"]`);
    if (!slide) return;
    const rtl = Theme.isRtl();
    const trackBox = this.track.getBoundingClientRect();
    const box = slide.getBoundingClientRect();
    const delta = rtl ? box.right - trackBox.right : box.left - trackBox.left;
    this.track.scrollBy({ left: delta, behavior: smooth ? "smooth" : "auto" });
    // On a wide screen the gallery may stack its images: then bring the image into view.
    if (this.track.scrollWidth <= this.track.clientWidth + 2 && (box.top < 0 || box.bottom > window.innerHeight)) {
      slide.scrollIntoView({ block: "nearest", behavior: smooth ? "smooth" : "auto" });
    }
    this.mark(slide);
  }

  onSeen(entries) {
    const seen = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (seen && this.track.scrollWidth > this.track.clientWidth + 2) this.mark(seen.target);
  }

  mark(slide) {
    const id = slide.dataset.mediaId;
    this.slides().forEach((s) => {
      const active = s === slide;
      s.classList.toggle("is-active", active);
      // Stop a video that scrolled away.
      if (!active) s.querySelectorAll("video").forEach((v) => v.pause());
    });
    this.querySelectorAll(".gallery__thumb[data-media-id]").forEach((thumb) => {
      if (thumb.dataset.mediaId === id) {
        thumb.setAttribute("aria-current", "true");
        const strip = thumb.closest(".gallery__thumbs");
        if (strip && strip.scrollWidth > strip.clientWidth) thumb.scrollIntoView({ block: "nearest", inline: "nearest", behavior: Theme.reducedMotion() ? "auto" : "smooth" });
      } else thumb.removeAttribute("aria-current");
    });
    const counter = this.querySelector("[data-gallery-index]");
    if (counter) counter.textContent = String(this.slides().indexOf(slide) + 1);
  }

  zoom(mediaId, opener) {
    const box = this.querySelector("dialog.lightbox") || sectionOf(this)?.querySelector("dialog.lightbox");
    if (!box) return;
    Theme.openDialog(box, opener);
    const track = box.querySelector(".lightbox__track");
    const item = track && mediaId ? track.querySelector(`[data-media-id="${CSS.escape(String(mediaId))}"]`) : null;
    if (item) requestAnimationFrame(() => item.scrollIntoView({ block: "nearest", inline: "start" }));
    if (!box.dataset.bound) {
      box.dataset.bound = "true";
      box.addEventListener("keydown", (event) => {
        if (!track || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
        const forward = (event.key === "ArrowRight") !== Theme.isRtl();
        const page = track.clientWidth * (forward ? 1 : -1) * (Theme.isRtl() ? -1 : 1);
        track.scrollBy({ left: page, behavior: Theme.reducedMotion() ? "auto" : "smooth" });
      });
      box.addEventListener("click", (event) => {
        if (event.target.closest(".lightbox__close")) box.close();
      });
    }
  }
}
define("product-gallery", ProductGallery);

/**
 * <sticky-buy-bar data-watch="selector">: visible while the watched element (the main add
 * button) is off screen above. A [data-sticky-submit] button inside presses the watched button.
 */
class StickyBuyBar extends HTMLElement {
  connectedCallback() {
    const selector = this.dataset.watch;
    let target = null;
    try {
      target = selector ? (sectionOf(this) || document).querySelector(selector) || document.querySelector(selector) : null;
    } catch {
      target = null;
    }
    this.setVisible(false);
    this.addEventListener("click", (event) => {
      if (!event.target.closest("[data-sticky-submit]")) return;
      const watched = this.watched();
      if (!watched) return;
      event.preventDefault();
      if (watched.matches("button, input[type='submit']")) watched.click();
      else watched.scrollIntoView({ block: "center", behavior: Theme.reducedMotion() ? "auto" : "smooth" });
    });
    if (!target || !("IntersectionObserver" in window)) return;
    this.target = target;
    this.observer = new IntersectionObserver(([entry]) => {
      this.setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    this.observer.observe(target);
    // A variant change may draw the watched button again: watch the new one.
    this.off = Theme.on("variant:swapped", () => {
      if (this.target && this.target.isConnected) return;
      if (this.target) this.observer.unobserve(this.target);
      this.watched();
    });
  }

  disconnectedCallback() {
    if (this.observer) this.observer.disconnect();
    if (this.off) this.off();
  }

  /** The watched button may have been drawn again by a variant change: look it up each time. */
  watched() {
    if (this.target && this.target.isConnected) return this.target;
    try {
      this.target = (sectionOf(this) || document).querySelector(this.dataset.watch);
    } catch {
      this.target = null;
    }
    if (this.target && this.observer) this.observer.observe(this.target);
    return this.target;
  }

  setVisible(visible) {
    this.classList.toggle("is-visible", visible);
    this.dataset.visible = String(visible);
    if (visible) this.removeAttribute("inert");
    else this.setAttribute("inert", "");
    this.setAttribute("aria-hidden", String(!visible));
  }
}
define("sticky-buy-bar", StickyBuyBar);

/**
 * <quick-add data-url="/products/handle"> around a card's "Choose options" link.
 *
 * A product with options sent the shopper to its own page to pick one. Now the card opens the
 * options in place: the link is replaced by the product's own picker, turned into dropdowns
 * because a card is too narrow for a row of buttons, and the product's own add to cart under it.
 * Nothing is shown until somebody asks for it, so a grid of eight products is still a grid of
 * eight pictures rather than twenty-four dropdowns.
 *
 * The picker is borrowed, not rewritten, so a sold out combination and a price that moves with
 * the variant behave as they do on the product page. It is placed inside an id beginning
 * "shopify-section-" so it updates this card's form and no other, and data-product-url is
 * dropped so choosing a variant neither rewrites the address bar nor re-renders a section that
 * is not on this page. Without JavaScript the link is untouched and opens the product.
 */
class QuickAdd extends HTMLElement {
  connectedCallback() {
    this.addEventListener("click", (event) => {
      const trigger = event.target.closest("[data-quick-add-open]");
      if (!trigger || !this.contains(trigger)) return;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
      event.preventDefault();
      this.open(trigger);
    });
  }

  async open(trigger) {
    if (this.panel) return;
    const url = this.dataset.url;
    if (!url) return;
    trigger.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(url, { headers: { Accept: "text/html" } });
      if (!response.ok) throw new Error(String(response.status));
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const content = QuickAdd.pick(doc);
      if (!content) throw new Error("no picker on the product page");
      QuickAdd.seq = (QuickAdd.seq || 0) + 1;
      const panel = document.createElement("div");
      panel.id = "shopify-section-quick-add-" + QuickAdd.seq;
      panel.className = "quick-add__panel";
      panel.append(content);
      // Over the card, not under it: a panel added below changes the card's height, and one
      // card growing taller than its neighbours pulls the whole row out of line.
      this.append(panel);
      this.panel = panel;
      trigger.hidden = true;
      const first = panel.querySelector("select, button:not([disabled])");
      if (first) first.focus({ preventScroll: true });
      this.watch();
    } catch {
      // The product's own page is the honest fallback: it can always do this.
      window.location.href = url;
    } finally {
      trigger.removeAttribute("aria-busy");
    }
  }

  /* Opened by one click, so it closes on the next one somewhere else, on Escape, and shortly
     after the pointer leaves the card. Not while a dropdown is open: on some systems the list
     is drawn outside the card and reaching for it would otherwise shut the panel. */
  watch() {
    this.onOutside = (event) => {
      if (!this.panel) return;
      if (this.contains(event.target) || this.panel.contains(event.target)) return;
      this.close();
    };
    this.onKey = (event) => {
      if (event.key === "Escape") this.close();
    };
    this.onLeave = () => {
      clearTimeout(this.leaving);
      this.leaving = setTimeout(() => {
        if (this.panel && this.panel.contains(document.activeElement)) return;
        this.close();
      }, 400);
    };
    this.onEnter = () => clearTimeout(this.leaving);
    this.card = this.closest(".product-card") || this;
    document.addEventListener("click", this.onOutside, true);
    document.addEventListener("keydown", this.onKey);
    this.card.addEventListener("pointerleave", this.onLeave);
    this.card.addEventListener("pointerenter", this.onEnter);
  }

  close() {
    clearTimeout(this.leaving);
    document.removeEventListener("click", this.onOutside, true);
    document.removeEventListener("keydown", this.onKey);
    if (this.card) {
      this.card.removeEventListener("pointerleave", this.onLeave);
      this.card.removeEventListener("pointerenter", this.onEnter);
    }
    if (this.panel) this.panel.remove();
    this.panel = null;
    const trigger = this.querySelector("[data-quick-add-open]");
    if (trigger) trigger.hidden = false;
  }

  static pick(doc) {
    const buy = doc.querySelector(".main-product__buy");
    if (!buy) return null;
    const frag = document.createDocumentFragment();
    const picker = doc.querySelector("variant-picker");
    if (picker) {
      QuickAdd.toSelects(picker);
      picker.removeAttribute("data-product-url");
      frag.append(picker);
    }
    /* "Add" with a plus, the same as the card's own quick add, because the panel is already the
       thing being looked at and "Add to cart" is a sentence where a word will do. The marker
       the variant picker rewrites is taken off, and the icon left in place, so the picker
       leaves the wording alone while still disabling the button on a sold out combination. */
    const submit = buy.querySelector("button[type='submit']");
    if (submit) {
      const label = submit.querySelector("[data-add-text]");
      if (label) label.removeAttribute("data-add-text");
      submit.innerHTML =
        '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 5v14M5 12h14"/></svg><span>' +
        (Theme.t("products.quick_add") || "Add") +
        "</span>";
    }
    /* What it costs comes across with the picker. A panel that asks which one you want and then
       does not say what that one costs is asking half a question, and the answer is only on the
       page the panel exists to save the shopper from opening. It is the product page's own price
       block, so the picker's ordinary price update finds it by itself; because the panel carries
       a section id of its own, that update reaches this card's price and no other card's. */
    const price = doc.querySelector("[data-price]");
    if (price) {
      /* The swap marker is dropped with the product url the picker lost above: without that url
         nothing fetches, and a marker for a swap that cannot happen is a lie in the markup. */
      price.removeAttribute("data-variant-swap");
      price.classList.remove("price--lg");
      for (const el of price.querySelectorAll(".price--lg")) el.classList.remove("price--lg");
    }
    /* Price on one side, the way to buy it on the other: the shape a card already has when there
       is nothing to choose, so opening the panel does not hand the shopper a different page. */
    const row = document.createElement("div");
    row.className = "quick-add__buy";
    if (price) row.append(price);
    row.append(buy);
    frag.append(row);
    return frag;
  }

  /** Each option becomes a dropdown: the theme already styles one, and a card has no room for rows of buttons. */
  static toSelects(picker) {
    for (const group of [...picker.querySelectorAll("fieldset.variant-picker__option")]) {
      const radios = [...group.querySelectorAll("input[type='radio']")];
      if (!radios.length) continue;
      const name = radios[0].name;
      const legend = group.querySelector(".variant-picker__legend");
      if (legend) for (const node of legend.querySelectorAll("[data-selected-value]")) node.remove();
      QuickAdd.seq = (QuickAdd.seq || 0) + 1;
      const id = "QuickAddOption-" + QuickAdd.seq;
      const field = document.createElement("div");
      field.className = "field variant-picker__option variant-picker__option--select";
      const label = document.createElement("label");
      label.className = "field__label variant-picker__legend";
      label.setAttribute("for", id);
      label.textContent = legend ? legend.textContent.replace(/\s+/g, " ").trim() : name;
      const select = document.createElement("select");
      select.className = "field__input variant-picker__select";
      select.id = id;
      select.name = name;
      for (const radio of radios) {
        const option = document.createElement("option");
        option.value = radio.value;
        option.textContent = radio.value;
        if (radio.checked) option.selected = true;
        if (radio.disabled) option.disabled = true;
        select.append(option);
      }
      field.append(label, select);
      group.replaceWith(field);
    }
  }
}

define("quick-add", QuickAdd);
