// <home-newsletter data-section-id>: after a sign up the platform sends the shopper back to
// this page with ?newsletter=<section id>&contact_posted=true. Only the section that sent the
// form shows its thank you message, then the flags are taken out of the address so a reload
// or a shared link does not show it again.
class HomeNewsletter extends HTMLElement {
  connectedCallback() {
    const form = this.querySelector("form");
    if (form) {
      form.addEventListener("submit", () => {
        const button = form.querySelector('[type="submit"]');
        if (button) {
          button.classList.add("is-loading");
          button.setAttribute("aria-busy", "true");
        }
      });
    }
    let params;
    try {
      params = new URLSearchParams(window.location.search);
    } catch {
      return;
    }
    if (params.get("contact_posted") !== "true" || params.get("newsletter") !== this.dataset.sectionId) return;
    const fields = this.querySelector("[data-newsletter-fields]");
    const success = this.querySelector("[data-newsletter-success]");
    if (fields) fields.hidden = true;
    if (success) success.hidden = false;
    requestAnimationFrame(() => this.scrollIntoView({ block: "center", behavior: "auto" }));
    params.delete("contact_posted");
    params.delete("newsletter");
    const query = params.toString();
    const clean = window.location.pathname + (query ? `?${query}` : "");
    try {
      window.history.replaceState(window.history.state, "", clean);
    } catch {
      // Some embedded browsers refuse history changes; the message still shows.
    }
  }
}

if (!customElements.get("home-newsletter")) customElements.define("home-newsletter", HomeNewsletter);
