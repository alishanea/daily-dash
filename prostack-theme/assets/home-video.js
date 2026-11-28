// <home-video data-type="youtube|vimeo" data-id data-title>: shows a cover with a play button and
// only builds the player from YouTube or Vimeo when the shopper presses play, so the page stays
// fast and nothing is loaded from the video site before that. Focus moves into the player.
const embedUrl = (type, id) => {
  const safe = encodeURIComponent(id);
  if (type === "vimeo") return `https://player.vimeo.com/video/${safe}?autoplay=1&dnt=1`;
  if (type === "youtube") return `https://www.youtube.com/embed/${safe}?autoplay=1&rel=0&playsinline=1&modestbranding=1`;
  return null;
};

class HomeVideo extends HTMLElement {
  connectedCallback() {
    const button = this.querySelector("[data-video-play]");
    if (!button || this.dataset.ready) return;
    this.dataset.ready = "true";
    button.addEventListener("click", () => this.play());
  }

  play() {
    if (this.classList.contains("is-playing")) return;
    const src = embedUrl(this.dataset.type, this.dataset.id || "");
    if (!src) return;
    const frame = document.createElement("iframe");
    frame.src = src;
    frame.title = this.dataset.title || "";
    frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    this.append(frame);
    this.classList.add("is-playing");
    frame.focus();
  }
}

if (!customElements.get("home-video")) customElements.define("home-video", HomeVideo);
