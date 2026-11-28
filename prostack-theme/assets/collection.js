// Collection page extras. A long description is cut to three lines with a "Read more" button;
// a short one is left alone and the button stays hidden. Without this script the whole text shows.

class CollectionReadMore extends HTMLElement {
  connectedCallback() {
    this.text = this.querySelector('.collection-read-more__text');
    this.button = this.querySelector('.collection-read-more__toggle');
    if (!this.text || !this.button || this.ready) return;
    this.ready = true;
    this.button.addEventListener('click', () => this.toggle());
    this.measure();
    if ('ResizeObserver' in window) {
      let width = this.clientWidth;
      this.observer = new ResizeObserver(() => {
        if (this.clientWidth === width) return;
        width = this.clientWidth;
        if (this.button.getAttribute('aria-expanded') !== 'true') this.measure();
      });
      this.observer.observe(this);
    }
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.ready = false;
  }

  // Clamp first, then see whether anything was hidden; only then is the button worth showing.
  measure() {
    this.classList.add('is-clamped');
    const overflows = this.text.scrollHeight - this.text.clientHeight > 2;
    this.classList.toggle('is-clamped', overflows);
    this.button.hidden = !overflows;
  }

  toggle() {
    const open = this.button.getAttribute('aria-expanded') !== 'true';
    this.button.setAttribute('aria-expanded', String(open));
    this.classList.toggle('is-clamped', !open);
    this.button.textContent = open ? this.button.dataset.less : this.button.dataset.more;
  }
}

if (!customElements.get('collection-read-more')) customElements.define('collection-read-more', CollectionReadMore);
