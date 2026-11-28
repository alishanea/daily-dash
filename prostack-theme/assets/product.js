/*
 * Bazaar product page extras, on top of the core elements:
 * - <product-waitlist>: the "tell me when it is back" form, sent without leaving the page.
 * - <product-recommendations data-url>: loads its section after the page and draws it in place.
 * - Previous and next arrows in the product picture lightbox.
 * Uses window.Theme only.
 */

const Theme = window.Theme;

const define = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};

/** Remove one-time flags such as ?waitlist_joined=true from the address after reading them. */
function takeFlag(name) {
  const url = new URL(location.href);
  if (!url.searchParams.has(name)) return null;
  const value = url.searchParams.get(name);
  url.searchParams.delete(name);
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  return value;
}

/**
 * <product-waitlist> > form[action=/waitlist] with input[name=email], input[name=variant_id],
 * [data-waitlist-error] and [data-waitlist-success]. Messages come from data attributes on the
 * form's error box (data-text-invalid, data-text-busy, data-text-generic), so nothing here is
 * written in English.
 */
class ProductWaitlist extends HTMLElement {
  connectedCallback() {
    this.form = this.querySelector("form");
    if (!this.form) return;
    this.form.addEventListener("submit", (event) => this.onSubmit(event));
    const flag = takeFlag("waitlist_joined");
    if (flag === "true") this.done();
    else if (flag === "false") this.fail(this.text("generic"));
  }

  get errorBox() {
    return this.querySelector("[data-waitlist-error]");
  }

  text(kind) {
    const box = this.errorBox;
    return (box && box.dataset[`text${kind[0].toUpperCase()}${kind.slice(1)}`]) || Theme.t("errors.generic");
  }

  fail(message) {
    const box = this.errorBox;
    if (!box) return Theme.toast(message, "error");
    box.textContent = message;
    box.hidden = false;
  }

  done() {
    this.classList.add("is-done");
    const ok = this.querySelector("[data-waitlist-success]");
    if (ok) {
      ok.hidden = false;
      ok.setAttribute("tabindex", "-1");
      ok.focus({ preventScroll: true });
    }
    if (this.errorBox) this.errorBox.hidden = true;
  }

  async onSubmit(event) {
    event.preventDefault();
    const email = this.form.querySelector("[name='email']");
    if (email && !email.checkValidity()) {
      email.setAttribute("aria-invalid", "true");
      this.fail(this.text("invalid"));
      email.focus();
      return;
    }
    if (email) email.removeAttribute("aria-invalid");
    const button = this.form.querySelector("[type='submit']");
    const data = Object.fromEntries(new FormData(this.form).entries());
    if (button) {
      button.setAttribute("aria-busy", "true");
      button.disabled = true;
    }
    try {
      const res = await Theme.request(this.form.getAttribute("action") || Theme.url("waitlist"), { method: "POST", body: data });
      if (res && res.ok === false) throw new Error(this.text("generic"));
      this.done();
    } catch (err) {
      this.fail(err && err.status === 429 ? this.text("busy") : this.text("generic"));
    } finally {
      if (button) {
        button.removeAttribute("aria-busy");
        button.disabled = false;
      }
    }
  }
}
define("product-waitlist", ProductWaitlist);

/**
 * <product-recommendations data-url="/recommendations/products?product_id=&limit=&section_id=">:
 * fetches its own section once it comes near the screen and puts the result inside itself.
 * Removes the whole section when there is nothing to recommend.
 */
class ProductRecommendations extends HTMLElement {
  connectedCallback() {
    if (this.loaded || !this.dataset.url) return;
    const load = () => this.load();
    if (!("IntersectionObserver" in window)) return load();
    this.observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        this.observer.disconnect();
        load();
      },
      { rootMargin: "0px 0px 600px 0px" },
    );
    this.observer.observe(this);
  }

  disconnectedCallback() {
    if (this.observer) this.observer.disconnect();
  }

  async load() {
    this.loaded = true;
    try {
      const res = await fetch(this.dataset.url, { credentials: "same-origin", headers: { Accept: "text/html" } });
      if (!res.ok) throw new Error(String(res.status));
      const doc = new DOMParser().parseFromString(await res.text(), "text/html");
      const fresh = doc.querySelector("product-recommendations");
      if (fresh && fresh.querySelector("[data-recommendation]")) {
        this.innerHTML = fresh.innerHTML;
        this.classList.add("is-loaded");
        this.dispatchEvent(new CustomEvent("recommendations:loaded", { bubbles: true }));
      } else this.hideSection();
    } catch {
      this.hideSection();
    }
  }

  hideSection() {
    const section = this.closest(".shopify-section") || this;
    section.hidden = true;
  }
}
define("product-recommendations", ProductRecommendations);

/** Arrows inside the picture lightbox: move one picture at a time, the right way round in RTL. */
document.addEventListener("click", (event) => {
  const arrow = event.target.closest("[data-lightbox-prev], [data-lightbox-next]");
  if (!arrow) return;
  const box = arrow.closest("dialog.lightbox");
  const track = box && box.querySelector(".lightbox__track");
  if (!track) return;
  const forward = arrow.hasAttribute("data-lightbox-next");
  const direction = (forward ? 1 : -1) * (Theme && Theme.isRtl && Theme.isRtl() ? -1 : 1);
  const reduced = Theme && Theme.reducedMotion ? Theme.reducedMotion() : false;
  track.scrollBy({ left: track.clientWidth * direction, behavior: reduced ? "auto" : "smooth" });
});
