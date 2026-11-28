/*
 * <wishlist-page>: draws the products saved in this browser's wishlist (Theme.wishlist, kept in
 * localStorage by elements-ui.js) from /products/<handle>.js into the section's <template>.
 * Each card has a remove button; the list redraws when the wishlist changes in another tab.
 */
const Theme = window.Theme;

const fill = (text, vars) => String(text || "").replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => (vars[k] === undefined ? "" : String(vars[k])));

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

class WishlistPage extends HTMLElement {
  connectedCallback() {
    if (!Theme || !Theme.wishlist) return;
    try {
      this.strings = JSON.parse(this.querySelector("[data-wishlist-strings]")?.textContent || "{}");
    } catch {
      this.strings = {};
    }
    this.list = this.querySelector("[data-wishlist-list]");
    this.template = this.list?.querySelector("template");
    this.empty = this.querySelector("[data-wishlist-empty]");
    this.loading = this.querySelector("[data-wishlist-loading]");
    this.status = this.querySelector("[data-wishlist-status]");
    this.limit = Number.parseInt(this.dataset.limit || "24", 10) || 24;
    this.draw();
    // Removing here also fires the event: only redraw when the saved list no longer matches the page.
    this.off = Theme.on("wishlist:changed", () => {
      if (this.drawn !== Theme.wishlist.get().slice(0, this.limit).join(",")) this.draw();
    });
  }

  disconnectedCallback() {
    if (this.off) this.off();
  }

  async draw() {
    const handles = Theme.wishlist.get().slice(0, this.limit);
    this.drawn = handles.join(",");
    if (!handles.length) return this.show([]);
    const results = await Promise.all(
      handles.map((h) =>
        Theme.loadProduct(h).catch((err) => {
          // No longer for sale here: forget it so the count stays honest.
          if (err && err.status === 404) Theme.wishlist.remove(h);
          return null;
        }),
      ),
    );
    this.show(results.filter(Boolean));
  }

  show(products) {
    if (this.loading) this.loading.hidden = true;
    this.list.querySelectorAll("[data-wishlist-item]").forEach((el) => el.remove());
    const fragment = document.createDocumentFragment();
    products.forEach((p) => fragment.append(this.card(p)));
    this.list.append(fragment);
    this.list.hidden = !products.length;
    if (this.empty) this.empty.hidden = products.length > 0;
    this.announce(products.length);
  }

  announce(count) {
    if (!this.status) return;
    const key = count === 1 ? "count_one" : "count_other";
    this.status.textContent = fill(this.strings[key], { count });
  }

  card(product) {
    const node = this.template.content.cloneNode(true);
    const item = node.firstElementChild;
    item.setAttribute("data-wishlist-item", "");
    item.dataset.handle = product.handle;
    const url = product.url || Theme.url(`products/${product.handle}`);
    node.querySelectorAll("[data-field]").forEach((el) => {
      switch (el.dataset.field) {
        case "url":
          el.setAttribute("href", url);
          break;
        case "title":
          el.textContent = product.title || "";
          break;
        case "price": {
          const varies = product.price_varies || product.price_min !== product.price_max;
          const amount = Theme.money(product.price_min ?? product.price);
          el.textContent = varies ? fill(this.strings.from_price, { price: amount }) || amount : Theme.money(product.price);
          break;
        }
        case "image": {
          const src = product.featured_image || (product.media && product.media[0] && product.media[0].src) || "";
          if (!src) {
            el.hidden = true;
            break;
          }
          el.src = sized(src, 480);
          el.srcset = `${sized(src, 240)} 240w, ${sized(src, 480)} 480w, ${sized(src, 720)} 720w`;
          el.alt = product.title || "";
          el.loading = "lazy";
          break;
        }
        case "soldout":
          el.hidden = product.available !== false;
          break;
        case "seller":
          if (product.seller && product.seller.name) {
            el.textContent = product.seller.name;
            if (product.seller.url) el.setAttribute("href", product.seller.url);
          } else el.hidden = true;
          break;
        case "remove-label":
          el.textContent = fill(this.strings.remove, { title: product.title || "" });
          break;
        case "remove":
          el.addEventListener("click", () => this.remove(product.handle, item));
          break;
        default:
          break;
      }
    });
    return node;
  }

  remove(handle, item) {
    const next = item.nextElementSibling || item.previousElementSibling;
    item.remove();
    Theme.wishlist.remove(handle);
    this.drawn = Theme.wishlist.get().slice(0, this.limit).join(",");
    const left = this.list.querySelectorAll("[data-wishlist-item]").length;
    if (!left) {
      this.list.hidden = true;
      if (this.empty) this.empty.hidden = false;
    }
    if (this.strings.removed) Theme.toast(this.strings.removed, "success");
    this.announce(left);
    // Keep the keyboard where it was: on the next card's remove button, else the heading.
    const focusTarget = next?.querySelector("[data-field='remove']") || this.empty?.querySelector("a");
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }
}

if (!customElements.get("wishlist-page")) customElements.define("wishlist-page", WishlistPage);
