/*
 * Bazaar cart: <cart-count>, <cart-items>, <cart-drawer>, <product-form>.
 * Every cart call goes through Theme.cart, which draws the cart sections again and emits
 * cart:updated, so these elements only start calls and react to that event.
 */

const Theme = window.Theme;

const define = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};

/** <cart-count>: the number of items. data-count="0" lets the stylesheet hide it. */
class CartCount extends HTMLElement {
  connectedCallback() {
    this.sync(this.textContent.trim());
    this.off = Theme.on("cart:updated", (event) => {
      const cart = event.detail && event.detail.cart;
      if (cart && typeof cart.item_count === "number") this.sync(cart.item_count);
    });
  }

  disconnectedCallback() {
    if (this.off) this.off();
  }

  sync(count) {
    const n = Number.parseInt(count, 10) || 0;
    this.textContent = String(n);
    this.dataset.count = String(n);
  }
}
define("cart-count", CartCount);

/** The row a control belongs to: .cart-line[data-line-key], else the nearest [data-line-key]. */
const lineOf = (el) => el.closest(".cart-line[data-line-key]") || el.closest("[data-line-key]");

/**
 * <cart-items data-section-id="ID"> holding .cart-line[data-line-key] rows. A quantity change in
 * a row is sent (debounced) to /cart/change.js; [data-remove-line] sets the row to 0.
 * Errors show in the row's [data-line-error] (or .cart-line__error), else as a toast.
 */
class CartItems extends HTMLElement {
  connectedCallback() {
    this.pending = new Map();
    this.addEventListener("change", (event) => this.onChange(event));
    this.addEventListener("click", (event) => {
      const remove = event.target.closest("[data-remove-line]");
      if (!remove || !this.contains(remove)) return;
      const line = lineOf(remove);
      const key = remove.getAttribute("data-remove-line") || (line && line.dataset.lineKey);
      if (!key) return;
      event.preventDefault();
      this.setQuantity(line || remove, 0, key);
    });
  }

  onChange(event) {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.closest("quantity-input")) return;
    const line = lineOf(input);
    if (!line) return;
    const key = line.dataset.lineKey;
    clearTimeout(this.pending.get(key));
    this.pending.set(
      key,
      setTimeout(() => {
        this.pending.delete(key);
        this.setQuantity(line, Math.max(0, Number.parseInt(input.value, 10) || 0));
      }, 350),
    );
  }

  lineError(line) {
    return line.querySelector("[data-line-error], .cart-line__error");
  }

  async setQuantity(line, quantity, key = line.dataset.lineKey) {
    const input = line.querySelector(".quantity__input, input[name='updates[]'], input[type='number']");
    const before = input ? input.defaultValue : null;
    const error = this.lineError(line);
    if (error) {
      error.textContent = "";
      error.hidden = true;
    }
    line.classList.add("is-loading");
    line.setAttribute("aria-busy", "true");
    this.classList.add("is-loading");
    const own = this.dataset.sectionId ? [this.dataset.sectionId] : [];
    try {
      await Theme.cart.change(key, quantity, Theme.cart.sectionIds(own), { source: "cart-items" });
      const status = this.querySelector("[data-cart-status]");
      const message = quantity === 0 ? Theme.t("cart.item_removed") : Theme.t("cart.updated");
      if (status && message) status.textContent = message;
    } catch (err) {
      if (err && err.name === "AbortError") return;
      if (input && before !== null) input.value = before;
      // The row may have been drawn again; look for it by key.
      const row = (line.isConnected ? lineOf(line) || line : this.querySelector(`.cart-line[data-line-key="${CSS.escape(key)}"]`)) || line;
      const box = this.lineError(row);
      if (box) {
        box.textContent = err.message;
        box.hidden = false;
      } else Theme.toast(err.message, "error");
    } finally {
      line.classList.remove("is-loading");
      line.removeAttribute("aria-busy");
      this.classList.remove("is-loading");
    }
  }
}
define("cart-items", CartItems);

/**
 * <cart-drawer> wrapping <dialog id="CartDrawer">. Keeps itself current when the cart changes
 * somewhere that did not draw it again, and opens after an add when the cart type is "drawer".
 */
class CartDrawer extends HTMLElement {
  connectedCallback() {
    this.off = Theme.on("cart:updated", (event) => this.onUpdated(event.detail || {}));
  }

  disconnectedCallback() {
    if (this.off) this.off();
  }

  get dialog() {
    return this.querySelector("dialog");
  }

  get sectionId() {
    const wrapper = this.closest('[id^="shopify-section-"]');
    return this.dataset.sectionId || (wrapper ? wrapper.id.replace("shopify-section-", "") : "cart-drawer");
  }

  async onUpdated(detail) {
    const drawn = detail.rendered && detail.sections && Object.keys(detail.sections).some((id) => id.split("__").pop() === this.sectionId.split("__").pop());
    if (drawn) return;
    try {
      const html = await Theme.fetchSection(Theme.routes.cart, this.sectionId);
      Theme.cart.render({ [this.sectionId]: `<div id="shopify-section-${this.sectionId}">${html}</div>` });
    } catch (err) {
      Theme.toast(err.message, "error");
    }
  }

  open(opener) {
    const dialog = this.dialog;
    if (dialog) Theme.openDialog(dialog, opener);
  }

  close() {
    const dialog = this.dialog;
    if (dialog) dialog.close();
  }
}
define("cart-drawer", CartDrawer);

/** After a successful add: open the drawer, go to the cart page, or say so in a toast. */
function announceAdd(opener) {
  const type = Theme.settings.cartType;
  const drawer = document.querySelector("cart-drawer");
  if (type === "drawer" && drawer && drawer.dialog) {
    // Close a quick view or other dialog the form sits in first.
    const host = opener && opener.closest("dialog[open]");
    if (host && host !== drawer.dialog) host.close();
    drawer.open(opener);
    return;
  }
  if (type === "page") {
    window.location.href = Theme.routes.cart;
    return;
  }
  Theme.toast(Theme.t("cart.added") || Theme.t("products.added"), "success", {
    action: { label: Theme.t("cart.view_cart"), url: Theme.routes.cart },
  });
}

/**
 * <product-form> wrapping {% form 'product' %}. Adds with fetch instead of leaving the page.
 * A submit button named checkout_now adds and then goes to checkout.
 */
class ProductForm extends HTMLElement {
  connectedCallback() {
    this.form = this.querySelector("form");
    if (!this.form) return;
    this.form.addEventListener("submit", (event) => this.onSubmit(event));
  }

  get submitButton() {
    return this.form.querySelector('[type="submit"][name="add"], button[type="submit"]:not([name="checkout_now"])');
  }

  get errorBox() {
    return this.querySelector(".form-errors");
  }

  showError(message) {
    const box = this.errorBox;
    if (box) {
      box.textContent = message;
      box.hidden = false;
      box.setAttribute("role", "alert");
    } else Theme.toast(message, "error");
  }

  clearError() {
    const box = this.errorBox;
    if (box) {
      box.textContent = "";
      box.hidden = true;
    }
  }

  items() {
    const data = new FormData(this.form);
    const id = data.get("id");
    const quantity = Math.max(1, Number.parseInt(data.get("quantity") || "1", 10) || 1);
    const properties = {};
    for (const [name, value] of data.entries()) {
      const m = name.match(/^properties\[(.+)\]$/);
      if (m && value !== "" && typeof value === "string") properties[m[1]] = value;
    }
    return id ? [{ id, quantity, ...(Object.keys(properties).length ? { properties } : {}) }] : [];
  }

  setBusy(button, busy) {
    if (!button) return;
    const label = button.querySelector("[data-add-text]") || null;
    if (busy) {
      button.dataset.wasDisabled = String(button.disabled);
      button.setAttribute("aria-busy", "true");
      button.classList.add("is-loading");
      button.disabled = true;
      const adding = Theme.t("products.adding");
      if (label && adding) {
        button.dataset.label = label.textContent;
        label.textContent = adding;
      }
    } else {
      button.removeAttribute("aria-busy");
      button.classList.remove("is-loading");
      button.disabled = button.dataset.wasDisabled === "true";
      if (label && button.dataset.label !== undefined) label.textContent = button.dataset.label;
      delete button.dataset.label;
    }
  }

  async onSubmit(event) {
    const items = this.items();
    // Without a variant id let the browser post the form: the server explains what is missing.
    if (!items.length) return;
    event.preventDefault();
    const submitter = event.submitter || this.submitButton;
    if (this.busy) return;
    const checkoutNow = submitter && submitter.name === "checkout_now";
    this.busy = true;
    this.clearError();
    this.setBusy(submitter, true);
    try {
      await Theme.cart.add(items, checkoutNow ? [] : undefined, { source: "product-form" });
      if (checkoutNow) {
        window.location.href = Theme.url("checkout");
        return;
      }
      announceAdd(submitter);
      this.dispatchEvent(new CustomEvent("product-form:added", { bubbles: true, detail: { items } }));
    } catch (err) {
      if (err && err.name !== "AbortError") this.showError(err.message);
    } finally {
      this.busy = false;
      this.setBusy(submitter, false);
    }
  }
}
define("product-form", ProductForm);
