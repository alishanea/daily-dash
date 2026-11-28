/*
 * Bazaar: shared helpers on window.Theme, and the open and close behaviour every overlay uses.
 *
 * Loaded first of the theme's modules. The layout prints the routes, settings and strings once in
 * <script type="application/json" id="theme-config">; everything here reads them from there, so no
 * shopper facing words live in this file.
 */

const readJson = (id) => {
  const el = document.getElementById(id);
  if (!el) return {};
  try {
    return JSON.parse(el.textContent || "{}") || {};
  } catch {
    return {};
  }
};

const config = readJson("theme-config");
// An older layout printed the strings on their own: still read them when they are there.
const looseStrings = readJson("theme-strings");

const settings = { cartType: "drawer", moneyFormat: "{{amount}}", ...(config.settings || {}) };
// Minor digits of the currency (2 for most, 0 for yen, 3 for the Kuwaiti dinar), when the layout
// did not print them: the browser knows them from the currency code.
if (!Number.isFinite(Number(settings.moneyDecimals)) || settings.moneyDecimals === null || settings.moneyDecimals === "") {
  try {
    settings.moneyDecimals = new Intl.NumberFormat("en", { style: "currency", currency: settings.currency || "USD" }).resolvedOptions().maximumFractionDigits;
  } catch {
    settings.moneyDecimals = 2;
  }
}
const strings = { ...looseStrings, ...(config.strings || {}) };

/** Turn "&#36;{{amount}}" or "<span>{{amount}}</span>" into plain text once. */
const plainText = (html) => {
  if (!/[<&]/.test(String(html))) return String(html);
  const doc = new DOMParser().parseFromString(`<!doctype html><body>${html}`, "text/html");
  return doc.body.textContent || "";
};
settings.moneyFormat = plainText(settings.moneyFormat || "{{amount}}");

/** The shop's root with a trailing slash, so "/ar/" + "cart" reads "/ar/cart". */
const rawRoutes = config.routes || {};
const root = String(rawRoutes.root || "/").replace(/\/?$/, "/");
const url = (path) => root + String(path || "").replace(/^\//, "");

const routes = {
  root,
  cart: rawRoutes.cart || url("cart"),
  cart_add: rawRoutes.cart_add || url("cart/add"),
  cart_change: rawRoutes.cart_change || url("cart/change"),
  cart_update: rawRoutes.cart_update || url("cart/update"),
  search: rawRoutes.search || url("search"),
  predictive_search: rawRoutes.predictive_search || url("search/suggest"),
  sellers: rawRoutes.sellers || url("sellers"),
  product_recommendations: rawRoutes.product_recommendations || url("recommendations/products"),
  ...rawRoutes,
};
routes.root = root;

// ── Strings ──────────────────────────────────────────────────────────────────

/**
 * A translated string by its key ("cart.added"), with {{ name }} placeholders filled in. Accepts
 * strings printed flat ({"cart.added": "..."}) or nested ({"cart": {"added": "..."}}). A plural
 * object ({one, other}) is chosen by vars.count. Missing keys give "" so nothing English leaks.
 */
function t(key, vars = {}) {
  let value = strings[key];
  if (value === undefined) {
    value = key.split(".").reduce((node, part) => (node && typeof node === "object" ? node[part] : undefined), strings);
  }
  if (value && typeof value === "object") {
    const n = Number(vars.count);
    value = (n === 0 && value.zero) || (n === 1 && value.one) || (n === 2 && value.two) || value.other || value.one || "";
  }
  if (typeof value !== "string") return "";
  return value.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => (vars[name] === undefined ? "" : String(vars[name])));
}

// ── Money ────────────────────────────────────────────────────────────────────

const delimit = (n, decimals, thousands, decimal) => {
  const [int, frac] = Math.abs(n).toFixed(decimals).split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, thousands);
  return `${n < 0 ? "-" : ""}${grouped}${frac ? decimal + frac : ""}`;
};

/** Integer minor units in the visitor's currency, in the shop's money format (the same rules as the money filter). */
function money(cents, format = settings.moneyFormat) {
  const d = Math.max(0, Math.min(3, Math.trunc(Number(settings.moneyDecimals ?? 2))));
  // Predictive search gives prices as decimal strings ("12.50"); everything else gives minor units.
  const amount = Math.round(typeof cents === "string" && cents.includes(".") ? Number(cents) * 10 ** d : Number(cents)) || 0;
  const value = amount / 10 ** d;
  return String(format || "{{amount}}").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => {
    switch (key) {
      case "amount_no_decimals": return delimit(value, 0, ",", ".");
      case "amount_with_comma_separator": return delimit(value, d, ".", ",");
      case "amount_no_decimals_with_comma_separator": return delimit(value, 0, ".", ",");
      case "amount_with_apostrophe_separator": return delimit(value, d, "'", ".");
      case "amount_no_decimals_with_space_separator": return delimit(value, 0, " ", ".");
      case "amount_with_space_separator": return delimit(value, d, " ", ",");
      case "amount_with_period_and_space_separator": return delimit(value, d, " ", ".");
      default: return delimit(value, d, ",", ".");
    }
  });
}

// ── Small helpers ────────────────────────────────────────────────────────────

function debounce(fn, ms = 300) {
  let timer;
  const run = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
  run.cancel = () => clearTimeout(timer);
  return run;
}

const on = (event, fn, options) => {
  document.addEventListener(event, fn, options);
  return () => document.removeEventListener(event, fn, options);
};
const emit = (event, detail = {}) => document.dispatchEvent(new CustomEvent(event, { detail, bubbles: true }));

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isRtl = () => (document.documentElement.getAttribute("dir") || getComputedStyle(document.documentElement).direction) === "rtl";

const FOCUSABLE = 'a[href], area[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, iframe, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

const focusables = (el) =>
  [...el.querySelectorAll(FOCUSABLE)].filter((node) => !node.closest("[hidden], [inert]") && node.getClientRects().length > 0);

/**
 * Keep Tab inside an element that is not a modal dialog (a native modal dialog already does this).
 * Returns a function that lets go.
 */
function trapFocus(el, { initial } = {}) {
  const onKey = (event) => {
    if (event.key !== "Tab") return;
    const list = focusables(el);
    if (!list.length) {
      event.preventDefault();
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };
  el.addEventListener("keydown", onKey);
  const target = initial || el.querySelector("[autofocus]") || focusables(el)[0];
  if (target) target.focus({ preventScroll: true });
  return () => el.removeEventListener("keydown", onKey);
}

// ── Network ──────────────────────────────────────────────────────────────────

/** An error a shopper can read: the server's own words when it gave some, else the theme's string. */
class ThemeError extends Error {
  constructor(message, { status = 0, data = null } = {}) {
    super(message || t("errors.generic") || t("errors.network"));
    this.status = status;
    this.data = data;
  }
}

/** Same origin JSON request. Throws ThemeError with the server's message on a non 2xx answer. */
async function request(path, { method = "GET", body, signal, headers = {} } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      signal,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        "X-Requested-With": "XMLHttpRequest",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    if (error && error.name === "AbortError") throw error;
    throw new ThemeError(t("errors.network"));
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const said = data && (data.description || data.message || (typeof data.error === "string" ? data.error : ""));
    const message = said || t("errors.generic") || t("errors.network");
    throw new ThemeError(message, { status: res.status, data });
  }
  return data;
}

/** Add query parameters to a same origin URL without losing the ones it has. */
function withParams(path, params) {
  const u = new URL(path, location.origin);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) u.searchParams.delete(key);
    else u.searchParams.set(key, String(value));
  }
  return u.pathname + u.search;
}

const parseHtml = (html) => (typeof html === "string" ? new DOMParser().parseFromString(html, "text/html") : html);

/** The inner HTML of the section wrapper in a Section Rendering API answer (or the whole answer). */
function sectionInner(html) {
  const doc = parseHtml(html);
  const wrapper = doc.querySelector('[id^="shopify-section-"]');
  return wrapper ? wrapper.innerHTML : doc.body.innerHTML;
}

/** GET one section of a page: `url` is any page, `sectionId` the section. Returns its inner HTML. */
async function fetchSection(path, sectionId, { signal } = {}) {
  let res;
  try {
    res = await fetch(withParams(path, { section_id: sectionId }), { signal, credentials: "same-origin", headers: { Accept: "text/html" } });
  } catch (error) {
    if (error && error.name === "AbortError") throw error;
    throw new ThemeError(t("errors.network"));
  }
  if (!res.ok) throw new ThemeError(t("errors.generic") || t("errors.network"), { status: res.status });
  return sectionInner(await res.text());
}

/**
 * The element on this page that holds section `id`. A group section is printed with a long id
 * ("sections--123__header") while JavaScript asks for it by its key ("header"): match either.
 */
function sectionElement(id) {
  if (!id) return null;
  return (
    document.getElementById(`shopify-section-${id}`) ||
    document.querySelector(`[id^="shopify-section-"][id$="__${CSS.escape(String(id).split("__").pop())}"]`)
  );
}

/**
 * Replace the blocks matching `selector` inside `scope` with their counterparts from `fromHtml`.
 * Blocks are paired by id, else by the value of the selector's data attribute
 * (`[data-facets-swap="results"]`), else by order. Open <details> and the focused field survive.
 * Returns how many blocks were replaced.
 */
function swap(fromHtml, selector, scope = document) {
  const doc = parseHtml(fromHtml);
  const attr = (selector.match(/\[([\w-]+)/) || [])[1];
  const keyOf = (el, i, seen) => {
    const base = el.id ? `#${el.id}` : attr && el.getAttribute(attr) ? `=${el.getAttribute(attr)}` : `@${i}`;
    const n = (seen[base] = (seen[base] || 0) + 1);
    return `${base}:${n}`;
  };
  const incoming = new Map();
  const seenNew = {};
  [...doc.querySelectorAll(selector)].forEach((el, i) => incoming.set(keyOf(el, i, seenNew), el));

  const seenOld = {};
  let count = 0;
  [...scope.querySelectorAll(selector)].forEach((el, i) => {
    const next = incoming.get(keyOf(el, i, seenOld));
    if (!next) return;
    // Remember what the shopper had open or was typing in.
    const open = new Set([...el.querySelectorAll("details[open][id], details[open][data-key]")].map((d) => d.id || d.dataset.key));
    const active = el.contains(document.activeElement) ? document.activeElement : null;
    const activeKey = active && (active.id || (active.name ? `${active.name}=${active.type === "checkbox" || active.type === "radio" ? active.value : ""}` : ""));
    const selection = active && "selectionStart" in active ? [active.selectionStart, active.selectionEnd] : null;

    const fresh = document.importNode(next, true);
    fresh.querySelectorAll("details[id], details[data-key]").forEach((d) => {
      if (open.has(d.id || d.dataset.key)) d.open = true;
    });
    el.replaceWith(fresh);
    count++;

    if (activeKey) {
      const [name, value] = activeKey.split("=");
      const again = active.id
        ? fresh.querySelector(`#${CSS.escape(active.id)}`)
        : [...fresh.querySelectorAll(`[name="${CSS.escape(name)}"]`)].find((n) => !value || n.value === value);
      if (again) {
        again.focus({ preventScroll: true });
        if (selection && "setSelectionRange" in again) {
          try {
            again.setSelectionRange(selection[0], selection[1]);
          } catch {}
        }
      }
    }
  });
  return count;
}

// ── Cart ─────────────────────────────────────────────────────────────────────

const sectionKey = (id) => String(id).split("__").pop();

/**
 * Which sections a cart call asks to be drawn again: every <cart-items> on the page, the cart
 * drawer and the header, the ones that are on this page, at most five (the platform's limit).
 */
function cartSectionIds(extra = []) {
  const ids = [...extra, ...[...document.querySelectorAll("cart-items[data-section-id]")].map((el) => el.dataset.sectionId), "cart-drawer", "header"];
  const seen = new Set();
  return ids.filter((id) => {
    const key = id && sectionKey(id);
    if (!key || seen.has(key) || !sectionElement(id)) return false;
    seen.add(key);
    return true;
  }).slice(0, 5);
}

const blockKeys = (root) => [...root.querySelectorAll("[data-cart-section]")].map((el) => el.getAttribute("data-cart-section")).join("|");

/**
 * Put freshly drawn cart sections on the page. Only the [data-cart-section] blocks change, so an
 * open drawer stays open. When the blocks differ (the cart just became empty, say), the drawer's
 * inside or the whole section is replaced instead.
 */
function renderCartSections(sections) {
  if (!sections) return;
  for (const [id, html] of Object.entries(sections)) {
    if (!html) continue;
    const el = sectionElement(id);
    if (!el) continue;
    const doc = parseHtml(html);
    const fresh = doc.querySelector('[id^="shopify-section-"]') || doc.body;
    // A section without cart blocks (a header whose count updates itself) is left alone.
    if (!blockKeys(el) && !blockKeys(fresh)) continue;
    if (blockKeys(el) === blockKeys(fresh)) {
      swap(doc, "[data-cart-section]", el);
      continue;
    }
    const inner = el.querySelector(".drawer__inner");
    const freshInner = fresh.querySelector(".drawer__inner");
    if (inner && freshInner) inner.innerHTML = freshInner.innerHTML;
    else if (!el.querySelector("dialog[open]")) el.innerHTML = fresh.innerHTML;
    else swap(doc, "[data-cart-section]", el);
  }
}

const cartUrl = (path) => String(path).replace(/\.js$/, "") + ".js";

async function afterCartCall(data, source, items) {
  renderCartSections(data && data.sections);
  const cart = data && Array.isArray(data.items) && "item_count" in data ? data : await request(cartUrl(routes.cart));
  emit("cart:updated", { cart, items: items || null, sections: (data && data.sections) || null, source, rendered: true });
  return cart;
}

function cartFailed(error, source) {
  if (error && error.name === "AbortError") throw error;
  emit("cart:error", { message: error.message, status: error.status || 0, source, error });
  throw error;
}

const cart = {
  get: () => request(cartUrl(routes.cart)),
  /** items: [{id, quantity, properties}]. Resolves with the cart; also emits cart:updated. */
  async add(items, sections, { source = "add" } = {}) {
    const ids = sections === undefined ? cartSectionIds() : [].concat(sections || []);
    try {
      const data = await request(cartUrl(routes.cart_add), { method: "POST", body: { items, ...(ids.length ? { sections: ids.join(",") } : {}) } });
      return await afterCartCall(data, source, data && data.items);
    } catch (error) {
      return cartFailed(error, source);
    }
  },
  /** key: the line item key; quantity 0 removes the line. */
  async change(key, quantity, sections, { source = "change" } = {}) {
    const ids = sections === undefined ? cartSectionIds() : [].concat(sections || []);
    try {
      const data = await request(cartUrl(routes.cart_change), { method: "POST", body: { id: key, quantity, ...(ids.length ? { sections: ids.join(",") } : {}) } });
      return await afterCartCall(data, source);
    } catch (error) {
      return cartFailed(error, source);
    }
  },
  /** payload: {updates, note, attributes, discount, sections}. */
  async update(payload = {}, { source = "update" } = {}) {
    const body = { ...payload };
    if (body.sections === undefined) {
      const ids = cartSectionIds();
      if (ids.length) body.sections = ids.join(",");
    } else if (Array.isArray(body.sections)) body.sections = body.sections.join(",");
    try {
      const data = await request(cartUrl(routes.cart_update), { method: "POST", body });
      return await afterCartCall(data, source);
    } catch (error) {
      return cartFailed(error, source);
    }
  },
  sectionIds: cartSectionIds,
  render: renderCartSections,
};

// ── Toasts ───────────────────────────────────────────────────────────────────

/** A short message in the corner. tone: success, error or info. The region is made if the layout has none. */
function toast(message, tone = "info", options = {}) {
  if (!message) return;
  let region = document.querySelector("toast-region");
  if (!region) {
    region = document.createElement("toast-region");
    region.className = "toast-region";
    document.body.append(region);
  }
  customElements.whenDefined("toast-region").then(() => region.show(message, tone, options));
}

// ── Dialogs: [data-open], [data-close], backdrop, Escape, focus return ──────

const openers = new WeakMap();

const anyModalOpen = () => !!document.querySelector("dialog[open]:modal, dialog[open][data-modal]");

function lockScroll(lock) {
  const html = document.documentElement;
  if (lock) {
    if (html.classList.contains("has-overlay")) return;
    const gap = window.innerWidth - html.clientWidth;
    html.classList.add("has-overlay");
    html.style.setProperty("--scrollbar-gap", `${gap}px`);
    html.style.overflow = "hidden";
  } else if (!anyModalOpen()) {
    html.classList.remove("has-overlay");
    html.style.removeProperty("--scrollbar-gap");
    html.style.overflow = "";
  }
}

const dialogFor = (target) => (typeof target === "string" ? document.getElementById(target) : target);

/** Open a <dialog> (element or id) as a modal; `opener` gets focus back when it closes. */
function openDialog(target, opener = document.activeElement) {
  const dialog = dialogFor(target);
  if (!(dialog instanceof HTMLDialogElement)) return false;
  if (dialog.open) return true;
  if (opener instanceof HTMLElement && opener !== document.body) {
    openers.set(dialog, opener);
    if (opener.matches("[data-open], [aria-controls]")) opener.setAttribute("aria-expanded", "true");
  }
  try {
    dialog.showModal();
  } catch {
    // A dialog that is already open without a backdrop (show()) cannot become modal: show it plainly.
    dialog.setAttribute("open", "");
  }
  dialog.setAttribute("data-modal", "");
  lockScroll(true);
  dialog.dispatchEvent(new CustomEvent("dialog:open", { bubbles: true, detail: { opener } }));
  return true;
}

function closeDialog(target) {
  const dialog = dialogFor(target);
  if (dialog instanceof HTMLDialogElement && dialog.open) dialog.close();
}

// "close" does not bubble, but it does pass through the capture phase on document.
document.addEventListener(
  "close",
  (event) => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement)) return;
    dialog.removeAttribute("data-modal");
    lockScroll(false);
    const opener = openers.get(dialog);
    openers.delete(dialog);
    document.querySelectorAll(`[data-open="${CSS.escape(dialog.id)}"][aria-expanded="true"]`).forEach((el) => el.setAttribute("aria-expanded", "false"));
    if (opener) {
      opener.setAttribute("aria-expanded", "false");
      if (opener.isConnected && !anyModalOpen()) opener.focus({ preventScroll: true });
    }
    dialog.dispatchEvent(new CustomEvent("dialog:close", { bubbles: true }));
  },
  true,
);

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  if (!target) return;

  const openerEl = target.closest("[data-open]");
  if (openerEl && !openerEl.matches("dialog")) {
    const dialog = document.getElementById(openerEl.getAttribute("data-open"));
    // Without its dialog the opener stays an ordinary link (the cart icon goes to the cart page).
    if (dialog instanceof HTMLDialogElement) {
      event.preventDefault();
      // An opener inside another open dialog swaps one overlay for the other.
      const host = openerEl.closest("dialog[open]");
      if (host && host !== dialog) host.close();
      openDialog(dialog, host ? openers.get(host) || openerEl : openerEl);
      return;
    }
  }

  const closer = target.closest("[data-close]");
  if (closer) {
    const named = closer.getAttribute("data-close");
    const dialog = named ? document.getElementById(named) : closer.closest("dialog");
    if (dialog instanceof HTMLDialogElement) {
      if (closer.tagName === "A" && !closer.getAttribute("href")?.startsWith("#")) {
        dialog.close();
        return; // let the link go where it goes
      }
      event.preventDefault();
      dialog.close();
      return;
    }
  }

  // A click on the backdrop lands on the dialog itself, outside its box.
  if (target instanceof HTMLDialogElement && target.open && !target.hasAttribute("data-no-backdrop-close")) {
    const r = target.getBoundingClientRect();
    const inside = event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom;
    // Keyboard "clicks" have no coordinates (0, 0): never treat them as a backdrop click.
    if (!inside && (event.clientX || event.clientY)) target.close();
  }

  const toggle = target.closest("[data-toggle-password]");
  if (toggle) togglePassword(toggle);
});

// Escape closes a dialog opened without a backdrop too (a modal one closes by itself).
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const dialog = document.activeElement && document.activeElement.closest && document.activeElement.closest("dialog[open]");
  if (dialog && !dialog.matches(":modal")) {
    event.preventDefault();
    dialog.close();
  }
});

/** [data-toggle-password]: shows or hides the password field just before it. */
function togglePassword(button) {
  let input = button.previousElementSibling;
  if (!(input instanceof HTMLInputElement)) {
    const field = button.closest(".field") || button.parentElement;
    input = field && field.querySelector('input[type="password"], input[data-password]');
  }
  if (!(input instanceof HTMLInputElement)) return;
  input.dataset.password = "";
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  button.setAttribute("aria-pressed", String(show));
  const key = show ? "hide_password" : "show_password";
  const label = t(`general.${key}`) || t(`accessibility.${key}`);
  if (label) button.setAttribute("aria-label", label);
}

// ── Header height, for sticky things that sit under it ──────────────────────

function watchHeader() {
  const header = document.querySelector("[data-header]") || document.querySelector(".header") || document.querySelector(".shopify-section-group-header-group");
  if (!header) return;
  const set = () => document.documentElement.style.setProperty("--header-height", `${Math.round(header.getBoundingClientRect().height)}px`);
  set();
  if ("ResizeObserver" in window) new ResizeObserver(set).observe(header);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchHeader, { once: true });
else watchHeader();

// ── window.Theme ─────────────────────────────────────────────────────────────

const Theme = Object.assign(window.Theme || {}, {
  config,
  routes,
  strings,
  settings,
  moneyFormat: settings.moneyFormat,
  t,
  url,
  money,
  formatMoney: money,
  debounce,
  on,
  emit,
  request,
  withParams,
  fetchSection,
  fetchSections: fetchSection,
  sectionElement,
  sectionInner,
  parseHtml,
  swap,
  cart,
  toast,
  trapFocus,
  focusables,
  openDialog,
  closeDialog,
  reducedMotion,
  isRtl,
  ThemeError,
});
window.Theme = Theme;
document.documentElement.classList.add("js");
