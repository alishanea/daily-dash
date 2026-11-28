/*
 * Bazaar cart page and drawer extras: promotion codes, the order note, and keeping keyboard
 * focus on the line the shopper was working on after the cart is drawn again.
 * Quantities, removing lines and drawing the sections again belong to elements-cart.js
 * (<cart-items>, <cart-drawer>) and window.Theme; this module only adds what they do not do.
 * Everything is delegated from document, so blocks drawn again keep working.
 */

const Theme = window.Theme;

if (Theme && !window.__bazaarCart) {
  window.__bazaarCart = true;

  const updateUrl = () => `${String(Theme.routes.cart_update || "/cart/update").replace(/\.js$/, "")}.js`;
  const sectionOf = (el) => el.closest('[id^="shopify-section-"]') || document;
  const splitCodes = (value) =>
    String(value || "")
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);
  const same = (a, b) => a.toUpperCase() === b.toUpperCase();
  const fill = (text, code) => String(text || "").replace("[code]", code);

  /** Words the section printed for this script (data attributes on the promo block). */
  const words = (promo, name) => (promo && promo.dataset[name]) || "";

  const say = (scope, message) => {
    const status = scope.querySelector("[data-cart-status]") || document.querySelector("[data-cart-status]");
    if (status && message) status.textContent = message;
  };

  const showPromoError = (scope, message, code) => {
    const box = scope.querySelector("[data-promo-error]");
    const input = scope.querySelector("[data-promo-form] input[name='discount']");
    const details = scope.querySelector(".cart-promo__details");
    if (details) details.open = true;
    if (input) {
      input.value = code || input.value;
      input.setAttribute("aria-invalid", "true");
      input.focus({ preventScroll: true });
    }
    if (box) {
      box.textContent = message;
      box.hidden = false;
    } else Theme.toast(message, "error");
  };

  // ── Promotion codes ──────────────────────────────────────────────────────

  let promoBusy = false;

  async function applyCodes(scope, codes) {
    return Theme.cart.update({ discount: codes.join(",") }, { source: "cart-promo" });
  }

  document.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches("[data-promo-form]")) return;
    event.preventDefault();
    if (promoBusy) return;
    const promo = form.closest("[data-cart-promo]");
    const scope = sectionOf(form);
    const input = form.querySelector("input[name='discount']");
    const button = form.querySelector("[type='submit']");
    const box = form.querySelector("[data-promo-error]");
    const code = ((input && input.value.trim()) || "").toUpperCase();
    const msgInvalid = words(promo, "msgInvalid");
    const msgAdded = words(promo, "msgAdded");
    const msgAlready = words(promo, "msgAlready");
    if (box) {
      box.hidden = true;
      box.textContent = "";
    }
    if (input) input.removeAttribute("aria-invalid");
    if (!code) {
      if (input) input.focus();
      return;
    }
    const before = splitCodes(promo && promo.dataset.codes);
    if (before.some((c) => same(c, code))) {
      showPromoError(scope, fill(msgAlready, code), code);
      return;
    }
    promoBusy = true;
    if (button) {
      button.setAttribute("aria-busy", "true");
      button.disabled = true;
    }
    try {
      const cart = await applyCodes(scope, [...before, code]);
      const found = (cart.discount_codes || []).find((c) => same(c.code, code));
      if (!found || !found.applicable) {
        // Take back a code that does nothing, so the cart keeps only codes that count.
        await applyCodes(scope, before);
        showPromoError(scope, fill(msgInvalid, code), code);
        return;
      }
      const message = fill(msgAdded, found.code);
      say(scope, message);
      if (message) Theme.toast(message, "success");
    } catch (err) {
      if (err && err.name === "AbortError") return;
      showPromoError(scope, (err && err.message) || Theme.t("errors.generic"), code);
    } finally {
      promoBusy = false;
      if (button && button.isConnected) {
        button.removeAttribute("aria-busy");
        button.disabled = false;
      }
    }
  });

  document.addEventListener("click", async (event) => {
    const remove = event.target.closest("[data-promo-remove]");
    if (!remove || promoBusy) return;
    event.preventDefault();
    const promo = remove.closest("[data-cart-promo]");
    const scope = sectionOf(remove);
    const code = remove.getAttribute("data-promo-remove") || "";
    const rest = splitCodes(promo && promo.dataset.codes).filter((c) => !same(c, code));
    const message = words(promo, "msgRemoved");
    promoBusy = true;
    remove.setAttribute("aria-busy", "true");
    try {
      await applyCodes(scope, rest);
      say(scope, message);
      const summary = scope.querySelector(".cart-promo__summary");
      if (summary) summary.focus({ preventScroll: true });
    } catch (err) {
      if (err && err.name !== "AbortError") Theme.toast((err && err.message) || Theme.t("errors.generic"), "error");
    } finally {
      promoBusy = false;
    }
  });

  // ── Order note ───────────────────────────────────────────────────────────

  // Saved straight to /cart/update.js without asking for sections: the note changes nothing
  // else on the page, and drawing the drawer again while someone types would lose letters.
  let noteTimer = null;
  let noteController = null;

  async function saveNote(field) {
    clearTimeout(noteTimer);
    if (noteController) noteController.abort();
    noteController = new AbortController();
    const note = field.value;
    try {
      await Theme.request(updateUrl(), { method: "POST", body: { note }, signal: noteController.signal });
      document.querySelectorAll("[data-cart-note]").forEach((other) => {
        if (other !== field) other.value = note;
        other.defaultValue = note;
      });
      const status = field.closest(".field") && field.closest(".field").querySelector("[data-cart-note-status]");
      if (status) status.textContent = field.dataset.msgSaved || "";
    } catch (err) {
      if (err && err.name !== "AbortError") Theme.toast((err && err.message) || Theme.t("errors.generic"), "error");
    }
  }

  document.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || !field.matches("[data-cart-note]")) return;
    const status = field.closest(".field") && field.closest(".field").querySelector("[data-cart-note-status]");
    if (status) status.textContent = "";
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => saveNote(field), 700);
  });

  document.addEventListener("change", (event) => {
    const field = event.target;
    if (field instanceof HTMLTextAreaElement && field.matches("[data-cart-note]") && field.value !== field.defaultValue) saveNote(field);
  });

  // ── Checkout bar on phones ───────────────────────────────────────────────

  // The cart page's fixed bar hides while the summary's own checkout button is on screen.
  // The bar and the button are drawn again after each change, so watch them afresh each time.
  let barObserver = null;

  function watchBar() {
    if (barObserver) barObserver.disconnect();
    const bar = document.querySelector("[data-cart-bar]");
    const target = bar && document.getElementById(bar.querySelector("[form]")?.getAttribute("form") || "");
    if (!bar || !target || !("IntersectionObserver" in window)) return;
    barObserver = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      // Hidden while the real button shows, or once it has scrolled past above.
      const passed = entry.boundingClientRect.top < 0;
      bar.dataset.visible = String(!entry.isIntersecting && !passed);
    });
    barObserver.observe(target);
  }

  watchBar();
  Theme.on("cart:updated", () => requestAnimationFrame(watchBar));

  // ── Focus after a line changes ───────────────────────────────────────────

  // When a line is drawn again the shared swap puts focus back on the first control with the
  // same name, which can be another line's plus button. Remember which line and control the
  // shopper used and put focus back there; if the line is gone, on the cart's heading.
  let lastControl = null;

  const controlKey = (el) => {
    if (el.matches("[data-remove-line]")) return "[data-remove-line]";
    if (el.matches(".quantity__input")) return ".quantity__input";
    if (el.name === "minus" || el.name === "plus") return `button[name="${el.name}"]`;
    return null;
  };

  document.addEventListener("focusin", (event) => {
    const el = event.target;
    if (!(el instanceof HTMLElement)) return;
    const line = el.closest(".cart-line[data-line-key]");
    const selector = line && controlKey(el);
    if (!selector || !el.closest("cart-items")) return;
    lastControl = { key: line.dataset.lineKey, selector, section: sectionOf(el), at: Date.now() };
  });

  Theme.on("cart:updated", (event) => {
    const detail = event.detail || {};
    if (detail.source !== "cart-items" || !lastControl) return;
    const { key, selector, section } = lastControl;
    if (!section || !section.isConnected) return;
    // Only when focus was lost or moved by the redraw, never when the shopper moved on.
    const active = document.activeElement;
    const activeLine = active && active.closest && active.closest(".cart-line[data-line-key]");
    if (active && active !== document.body && !(activeLine && section.contains(activeLine))) return;
    const line = section.querySelector(`.cart-line[data-line-key="${CSS.escape(key)}"]`);
    const target = (line && line.querySelector(selector)) || section.querySelector("[data-cart-focus]");
    if (target && target !== active) target.focus({ preventScroll: Boolean(line) });
  });
}
