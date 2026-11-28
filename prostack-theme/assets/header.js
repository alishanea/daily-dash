/*
  Header and footer behaviour that the shared elements do not cover.
  - <announcement-bar data-autoplay="5000" data-dismissible>: one message at a time, arrows,
    rotation that pauses on hover, focus and reduced motion, and a close button remembered per
    set of messages (localStorage "bazaar:announcement").
  - <site-header data-sticky>: adds .is-scrolled once the page has scrolled, for the shadow.
  - <newsletter-form>: shows the thank you message after a signup. The platform reports success
    only as ?contact_posted=true in the address, so the form posts a return address carrying
    ?newsletter=<id>, and only the form with that id answers.
  Uses window.Theme only when present, never throws when a child is missing.
*/

const define = (name, element) => {
  if (!customElements.get(name)) customElements.define(name, element);
};

const store = {
  get(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      /* private mode: the bar simply shows again next time */
    }
  },
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* A short fingerprint of the messages, so a dismissed bar returns when they change. */
const fingerprint = (text) => {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (Math.imul(31, hash) + text.charCodeAt(i)) | 0;
  return String(hash >>> 0);
};

const DISMISS_KEY = "bazaar:announcement";

class AnnouncementBar extends HTMLElement {
  connectedCallback() {
    this.messages = [...this.querySelectorAll("[data-announcement]")];
    if (!this.messages.length) return;
    this.index = Math.max(0, this.messages.findIndex((m) => !m.hidden));
    this.key = fingerprint(this.messages.map((m) => m.textContent.trim()).join("|"));

    if (this.hasAttribute("data-dismissible")) {
      if (store.get(DISMISS_KEY) === this.key && !this.inDesignMode()) {
        this.hidden = true;
        return;
      }
      const dismiss = this.querySelector("[data-announcement-dismiss]");
      if (dismiss) dismiss.addEventListener("click", () => this.dismiss());
    }

    const prev = this.querySelector("[data-announcement-prev]");
    const next = this.querySelector("[data-announcement-next]");
    if (prev) prev.addEventListener("click", () => this.step(-1, true));
    if (next) next.addEventListener("click", () => this.step(1, true));

    this.delay = Number.parseInt(this.dataset.autoplay || "0", 10);
    if (this.messages.length > 1 && this.delay > 0) {
      this.paused = false;
      const pause = () => {
        this.paused = true;
      };
      const resume = () => {
        this.paused = false;
      };
      this.addEventListener("mouseenter", pause);
      this.addEventListener("mouseleave", resume);
      this.addEventListener("focusin", pause);
      this.addEventListener("focusout", (event) => {
        if (!this.contains(event.relatedTarget)) resume();
      });
      this.timer = window.setInterval(() => {
        if (!this.paused && !reducedMotion() && document.visibilityState === "visible") this.step(1, false);
      }, this.delay);
    }

    // The theme editor selects a message block: show that one.
    document.addEventListener("shopify:block:select", (event) => {
      const at = this.messages.findIndex((m) => m.contains(event.target) || m === event.target);
      if (at >= 0) this.show(at, false);
    });
  }

  disconnectedCallback() {
    window.clearInterval(this.timer);
  }

  inDesignMode() {
    return !!(window.Shopify && window.Shopify.designMode) || !!(window.Theme && window.Theme.settings && window.Theme.settings.designMode);
  }

  step(delta, byHand) {
    const count = this.messages.length;
    this.show((this.index + delta + count) % count, byHand);
  }

  show(index, byHand) {
    this.messages.forEach((message, i) => {
      message.hidden = i !== index;
    });
    this.index = index;
    // Read the new message aloud only when the shopper asked for it.
    const track = this.querySelector(".announcement-bar__track");
    if (track) {
      if (byHand) track.setAttribute("aria-live", "polite");
      else track.removeAttribute("aria-live");
    }
  }

  dismiss() {
    store.set(DISMISS_KEY, this.key);
    window.clearInterval(this.timer);
    this.hidden = true;
    const header = document.querySelector("[data-header]");
    const target = header && header.querySelector("a[href], button");
    if (target) target.focus({ preventScroll: true });
  }
}
define("announcement-bar", AnnouncementBar);

class SiteHeader extends HTMLElement {
  connectedCallback() {
    if (!this.hasAttribute("data-sticky")) return;
    this.onScroll = () => {
      const scrolled = window.scrollY > 4;
      if (scrolled !== this.scrolled) {
        this.scrolled = scrolled;
        this.classList.toggle("is-scrolled", scrolled);
      }
    };
    window.addEventListener("scroll", this.onScroll, { passive: true });
    this.onScroll();
  }

  disconnectedCallback() {
    if (this.onScroll) window.removeEventListener("scroll", this.onScroll);
  }
}
define("site-header", SiteHeader);

class NewsletterForm extends HTMLElement {
  connectedCallback() {
    const form = this.querySelector("form");
    const input = this.querySelector("input[type='email']");
    const success = this.querySelector("[data-newsletter-success]");
    const error = this.querySelector("[data-newsletter-error]");

    const params = new URLSearchParams(window.location.search);
    if (params.get("contact_posted") === "true" && params.get("newsletter") === this.dataset.formId) {
      if (form) form.hidden = true;
      if (success) {
        success.hidden = false;
        success.setAttribute("tabindex", "-1");
        window.requestAnimationFrame(() => success.focus({ preventScroll: false }));
      }
      // Clean the address so a reload or a shared link does not show the message again.
      params.delete("contact_posted");
      params.delete("newsletter");
      const query = params.toString();
      const clean = window.location.pathname + (query ? `?${query}` : "");
      window.history.replaceState(window.history.state, "", clean);
    }

    if (form && input) {
      form.addEventListener("submit", (event) => {
        if (input.checkValidity()) return;
        event.preventDefault();
        input.setAttribute("aria-invalid", "true");
        if (error) error.hidden = false;
        input.focus();
      });
      input.addEventListener("input", () => {
        input.removeAttribute("aria-invalid");
        if (error) error.hidden = true;
      });
    }
  }
}
define("newsletter-form", NewsletterForm);
