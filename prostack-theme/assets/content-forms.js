// Content pages: what happened after a form was sent.
//
// The platform answers contact, newsletter, comment and password posts with a redirect that
// carries a flag in the address (?contact_posted=true, ?comment_posted=pending|published,
// ?comment_error=..., ?password_error=1). The page itself is cached and cannot know, so
// <form-flags> reads the flags here and shows the right message.
//
// Inside <form-flags>:
//   [data-flag-show="name"]        unhidden when the flag is in the address (any value)
//   [data-flag-show="name=value"]  unhidden only for that value; several rules separated by spaces
//   [data-flag-hide="..."]         hidden when the rule matches
//   [data-flag-invalid="..."]      gets aria-invalid="true" when the rule matches
//   dialog[data-flag-open="..."]   opened when the rule matches
//   [data-flag-focus]              the first shown element with it takes focus
//   [data-flag-reset]              a button that puts everything back as it was
// The flags are removed from the address once read, so a refresh does not show them again.

const initial = new URLSearchParams(window.location.search);
const handled = new Set();
let cleanQueued = false;

const matches = (rules) =>
  String(rules || "")
    .split(/\s+/)
    .filter(Boolean)
    .some((rule) => {
      const [name, value] = rule.split("=");
      if (!initial.has(name)) return false;
      const actual = initial.get(name) || "";
      return value === undefined ? actual !== "" : actual === value;
    });

const namesOf = (rules) =>
  String(rules || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((rule) => rule.split("=")[0]);

function cleanAddress() {
  if (cleanQueued) return;
  cleanQueued = true;
  queueMicrotask(() => {
    const url = new URL(window.location.href);
    let changed = false;
    handled.forEach((name) => {
      if (url.searchParams.has(name)) {
        url.searchParams.delete(name);
        changed = true;
      }
    });
    if (changed) {
      const query = url.searchParams.toString();
      window.history.replaceState(window.history.state, "", url.pathname + (query ? `?${query}` : "") + url.hash);
    }
  });
}

class FormFlags extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = "true";
    this.changed = [];
    this.apply();
    this.addEventListener("click", (event) => {
      const reset = event.target.closest("[data-flag-reset]");
      if (reset && this.contains(reset)) this.reset();
    });
  }

  apply() {
    let focusTarget = null;
    this.querySelectorAll("[data-flag-show]").forEach((el) => {
      namesOf(el.dataset.flagShow).forEach((n) => handled.add(n));
      if (!matches(el.dataset.flagShow) || !el.hidden) return;
      el.hidden = false;
      this.changed.push(() => (el.hidden = true));
      if (!focusTarget && el.hasAttribute("data-flag-focus")) focusTarget = el;
    });
    this.querySelectorAll("[data-flag-hide]").forEach((el) => {
      namesOf(el.dataset.flagHide).forEach((n) => handled.add(n));
      if (!matches(el.dataset.flagHide) || el.hidden) return;
      el.hidden = true;
      this.changed.push(() => (el.hidden = false));
    });
    this.querySelectorAll("[data-flag-invalid]").forEach((el) => {
      namesOf(el.dataset.flagInvalid).forEach((n) => handled.add(n));
      if (!matches(el.dataset.flagInvalid)) return;
      el.setAttribute("aria-invalid", "true");
      const clear = () => el.removeAttribute("aria-invalid");
      el.addEventListener("input", clear, { once: true });
      this.changed.push(clear);
    });
    let dialog = null;
    this.querySelectorAll("dialog[data-flag-open]").forEach((el) => {
      namesOf(el.dataset.flagOpen).forEach((n) => handled.add(n));
      if (!dialog && matches(el.dataset.flagOpen)) dialog = el;
    });
    if (handled.size) cleanAddress();

    if (dialog) {
      // Open after the other modules have set up their dialog handling.
      requestAnimationFrame(() => {
        if (dialog.open) return;
        if (window.Theme && typeof window.Theme.openDialog === "function") window.Theme.openDialog(dialog);
        else if (typeof dialog.showModal === "function") dialog.showModal();
        const field = dialog.querySelector("[aria-invalid='true'], input:not([type=hidden])");
        if (field) field.focus();
      });
    } else if (focusTarget) {
      if (!focusTarget.hasAttribute("tabindex")) focusTarget.setAttribute("tabindex", "-1");
      requestAnimationFrame(() => {
        focusTarget.focus({ preventScroll: true });
        focusTarget.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      });
    }
  }

  reset() {
    this.changed.splice(0).forEach((undo) => undo());
    const field = this.querySelector("input:not([type=hidden]):not([tabindex='-1']), textarea");
    if (field) field.focus();
  }
}

if (!customElements.get("form-flags")) customElements.define("form-flags", FormFlags);
