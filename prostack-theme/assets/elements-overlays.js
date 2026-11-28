/*
 * Bazaar overlays: <toast-region>, <details-modal>, <theme-drawer>, <menu-drawer>.
 * Opening and closing <dialog>s by [data-open] and [data-close] lives in theme.js.
 */

const Theme = window.Theme;

const CLOSE_ICON =
  '<svg class="icon icon-close icon--sm" aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

const define = (name, cls) => {
  if (!customElements.get(name)) customElements.define(name, cls);
};

/**
 * <toast-region class="toast-region" aria-live="polite">
 * Shows short messages: Theme.toast(message, 'success' | 'error' | 'info').
 * It sits in the top layer (a manual popover) so a toast stays visible and clickable above an
 * open drawer, whose backdrop makes the rest of the page inert.
 */
class ToastRegion extends HTMLElement {
  connectedCallback() {
    this.classList.add("toast-region");
    if (!this.hasAttribute("aria-live")) this.setAttribute("aria-live", "polite");
    const label = Theme.t("accessibility.notifications");
    if (label && !this.hasAttribute("aria-label")) this.setAttribute("aria-label", label);
    if ("popover" in HTMLElement.prototype && !this.hasAttribute("popover")) this.setAttribute("popover", "manual");
  }

  /** Raise the region above whatever opened last (a drawer opened after it would cover it). */
  raise() {
    if (!this.hasAttribute("popover")) return;
    try {
      if (this.matches(":popover-open")) this.hidePopover();
      this.showPopover();
    } catch {}
  }

  show(message, tone = "info", { timeout, action } = {}) {
    const item = document.createElement("div");
    item.className = `toast toast--${["success", "error", "info"].includes(tone) ? tone : "info"}`;
    item.setAttribute("role", tone === "error" ? "alert" : "status");

    const text = document.createElement("p");
    text.className = "toast__message";
    text.textContent = String(message);
    item.append(text);

    if (action && action.label && action.url) {
      const link = document.createElement("a");
      link.className = "toast__action link";
      link.href = action.url;
      link.textContent = action.label;
      item.append(link);
    }

    const close = document.createElement("button");
    close.type = "button";
    close.className = "icon-button icon-button--sm toast__close";
    close.setAttribute("aria-label", Theme.t("general.close"));
    close.innerHTML = CLOSE_ICON;
    close.addEventListener("click", () => this.dismiss(item));
    item.append(close);

    // Keep at most three on screen.
    const items = this.querySelectorAll(".toast:not(.is-leaving)");
    if (items.length >= 3) this.dismiss(items[0]);

    this.append(item);
    this.raise();
    requestAnimationFrame(() => item.classList.add("is-visible"));

    const wait = timeout ?? (tone === "error" ? 7000 : 4000);
    let timer = setTimeout(() => this.dismiss(item), wait);
    // Hold still while the shopper reads or reaches for it.
    const pause = () => clearTimeout(timer);
    const resume = () => {
      clearTimeout(timer);
      timer = setTimeout(() => this.dismiss(item), 2000);
    };
    item.addEventListener("mouseenter", pause);
    item.addEventListener("mouseleave", resume);
    item.addEventListener("focusin", pause);
    item.addEventListener("focusout", resume);
    return item;
  }

  dismiss(item) {
    if (!item || !item.isConnected || item.classList.contains("is-leaving")) return;
    item.classList.add("is-leaving");
    item.classList.remove("is-visible");
    const done = () => {
      item.remove();
      if (!this.querySelector(".toast") && this.hasAttribute("popover")) {
        try {
          this.hidePopover();
        } catch {}
      }
    };
    if (Theme.reducedMotion()) done();
    else setTimeout(done, 240);
  }
}
define("toast-region", ToastRegion);

/**
 * <details-modal> wrapping <details> > <summary> + a panel. The panel behaves like a small modal:
 * Escape and a click outside close it, Tab stays inside, focus goes back to the summary.
 */
class DetailsModal extends HTMLElement {
  connectedCallback() {
    this.details = this.querySelector("details");
    this.summary = this.details && this.details.querySelector("summary");
    if (!this.details || !this.summary) return;
    this.summary.setAttribute("aria-expanded", String(this.details.open));
    this.onToggle = () => this.toggled();
    this.onKey = (event) => {
      if (event.key === "Escape" && this.details.open) {
        event.preventDefault();
        event.stopPropagation();
        this.close(true);
      }
    };
    this.onOutside = (event) => {
      if (this.details.open && !this.details.contains(event.target)) this.close(false);
    };
    this.details.addEventListener("toggle", this.onToggle);
    this.addEventListener("keydown", this.onKey);
    this.querySelectorAll("[data-close]").forEach((el) =>
      el.addEventListener("click", (event) => {
        event.preventDefault();
        this.close(true);
      }),
    );
  }

  disconnectedCallback() {
    if (!this.details) return;
    this.details.removeEventListener("toggle", this.onToggle);
    document.removeEventListener("click", this.onOutside);
    if (this.release) this.release();
  }

  toggled() {
    const open = this.details.open;
    this.summary.setAttribute("aria-expanded", String(open));
    if (open) {
      document.addEventListener("click", this.onOutside);
      const panel = this.details.querySelector(":scope > :not(summary)") || this.details;
      this.release = Theme.trapFocus(panel);
      this.dispatchEvent(new CustomEvent("details-modal:open", { bubbles: true }));
    } else {
      document.removeEventListener("click", this.onOutside);
      if (this.release) this.release();
      this.release = null;
    }
  }

  open() {
    if (this.details) this.details.open = true;
  }

  close(returnFocus = true) {
    if (!this.details || !this.details.open) return;
    this.details.open = false;
    if (returnFocus) this.summary.focus({ preventScroll: true });
  }
}
define("details-modal", DetailsModal);

/**
 * <theme-drawer for="DialogId"> around a button: opens that <dialog>. The same as a [data-open]
 * button; kept for sections that prefer an element.
 */
class ThemeDrawer extends HTMLElement {
  connectedCallback() {
    this.addEventListener("click", (event) => {
      const id = this.getAttribute("for");
      if (!id || !document.getElementById(id)) return;
      event.preventDefault();
      Theme.openDialog(id, event.target.closest("button, a") || this);
    });
    const trigger = this.querySelector("button, a");
    if (trigger && this.getAttribute("for")) {
      trigger.setAttribute("aria-haspopup", "dialog");
      trigger.setAttribute("aria-controls", this.getAttribute("for"));
      trigger.setAttribute("aria-expanded", "false");
    }
  }
}
define("theme-drawer", ThemeDrawer);

/**
 * <menu-drawer> inside the mobile menu dialog. Submenus are <details>: opening one closes its
 * siblings, Escape inside an open submenu closes only that submenu, and following a link on this
 * page (#anchor) closes the drawer.
 */
class MenuDrawer extends HTMLElement {
  connectedCallback() {
    this.addEventListener("toggle", (event) => this.onToggle(event), true);
    this.addEventListener("keydown", (event) => this.onKey(event));
    this.addEventListener("click", (event) => {
      const link = event.target.closest("a[href]");
      if (!link) return;
      const href = link.getAttribute("href") || "";
      if (href.startsWith("#") || (link.pathname === location.pathname && link.hash)) {
        const dialog = this.closest("dialog");
        if (dialog) dialog.close();
      }
    });
    this.querySelectorAll("details > summary").forEach((summary) => summary.setAttribute("aria-expanded", String(summary.parentElement.open)));
  }

  onToggle(event) {
    const details = event.target;
    if (!(details instanceof HTMLDetailsElement)) return;
    const summary = details.querySelector(":scope > summary");
    if (summary) summary.setAttribute("aria-expanded", String(details.open));
    if (!details.open) return;
    const parent = details.parentElement;
    if (!parent) return;
    [...parent.parentElement.querySelectorAll(":scope > * > details[open], :scope > details[open]")].forEach((other) => {
      if (other !== details && !other.contains(details)) other.open = false;
    });
  }

  onKey(event) {
    if (event.key !== "Escape") return;
    const open = event.target.closest && event.target.closest("details[open]");
    if (!open || !this.contains(open)) return;
    // Close the innermost submenu, not the whole drawer.
    event.preventDefault();
    event.stopPropagation();
    open.open = false;
    const summary = open.querySelector(":scope > summary");
    if (summary) summary.focus();
  }
}
define("menu-drawer", MenuDrawer);
