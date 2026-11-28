/*
 * Account pages: sign in panels, the region list of the address forms, delete confirmation and
 * reopening the address form that came back with errors. Everything here only improves pages
 * that already work without it.
 */

const ready = (fn) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn, { once: true }) : fn());
const t = (key, fallback = "") => (window.Theme && typeof window.Theme.t === "function" ? window.Theme.t(key) : "") || fallback;

/* Sign in page: switch between the sign in and forgotten password panels, focus the heading. */
function showPanel(card, name) {
  card.classList.toggle("is-recover", name === "recover");
  card.classList.toggle("is-login", name === "login");
  const panel = card.querySelector(`#${name}`);
  if (!panel) return;
  const heading = panel.querySelector("[data-panel-heading]");
  (heading || panel).focus({ preventScroll: true });
  const top = card.getBoundingClientRect().top;
  if (top < 0) card.scrollIntoView({ block: "start", behavior: window.Theme && window.Theme.reducedMotion && window.Theme.reducedMotion() ? "auto" : "smooth" });
}

function initAuth() {
  document.querySelectorAll("[data-customer-auth]").forEach((card) => {
    card.addEventListener("click", (event) => {
      const link = event.target.closest("[data-show-panel]");
      if (!link) return;
      event.preventDefault();
      const name = link.getAttribute("data-show-panel");
      history.replaceState(history.state, "", `#${name}`);
      showPanel(card, name);
    });
  });
  window.addEventListener("hashchange", () => {
    const name = location.hash.slice(1);
    if (name !== "recover" && name !== "login") return;
    document.querySelectorAll("[data-customer-auth]").forEach((card) => showPanel(card, name));
  });

  // A page that asked the shopper to sign in passes ?return_to=; send them back there afterwards.
  const back = new URLSearchParams(location.search).get("return_to");
  const login = document.getElementById("customer_login_form");
  if (login && back && back.startsWith("/") && !back.startsWith("//") && !login.querySelector('[name="return_to"]')) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "return_to";
    input.value = back;
    login.append(input);
  }

  const success = document.querySelector("[data-recover-success] [data-panel-heading]");
  if (success) success.focus({ preventScroll: true });
}

/* Address forms: the region list follows the chosen country. */
function fillRegions(form) {
  const country = form.querySelector("[data-country-select]");
  const field = form.querySelector("[data-province-field]");
  if (!country || !field) return;
  const input = field.querySelector("[data-province-input]");
  const select = field.querySelector("[data-province-select]");
  const label = field.querySelector("label");
  if (!input || !select) return;
  let regions = [];
  try {
    const option = country.options[country.selectedIndex];
    regions = JSON.parse((option && option.getAttribute("data-provinces")) || "[]");
  } catch {
    regions = [];
  }
  if (!Array.isArray(regions) || !regions.length) {
    select.hidden = true;
    select.disabled = true;
    input.hidden = false;
    input.disabled = false;
    if (label) label.htmlFor = input.id;
    return;
  }
  const wanted = (select.getAttribute("data-default") || input.value || "").trim().toLowerCase();
  select.replaceChildren();
  const blank = document.createElement("option");
  blank.value = "";
  blank.textContent = select.getAttribute("data-placeholder") || "";
  select.append(blank);
  for (const [code, name] of regions) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    if (wanted && (wanted === String(name).toLowerCase() || wanted === String(code).toLowerCase())) option.selected = true;
    select.append(option);
  }
  input.hidden = true;
  input.disabled = true;
  select.hidden = false;
  select.disabled = false;
  if (label) label.htmlFor = select.id;
}

/* The country list arrives as plain options: choose the saved country (a code or a name). */
function chooseCountry(select) {
  const wanted = (select.getAttribute("data-default") || "").trim().toLowerCase();
  if (!wanted) return;
  const match = [...select.options].find((o) => o.value.toLowerCase() === wanted || o.textContent.trim().toLowerCase() === wanted);
  if (match) select.value = match.value;
}

/* "Order again" that failed comes back to the account page with ?error=: show it. */
function initNotice() {
  const box = document.querySelector("[data-account-notice]");
  if (!box) return;
  const message = new URLSearchParams(location.search).get("error");
  if (!message) return;
  const text = document.createElement("p");
  text.textContent = message.slice(0, 300);
  box.replaceChildren(text);
  box.hidden = false;
  box.focus({ preventScroll: true });
  const url = new URL(location.href);
  url.searchParams.delete("error");
  history.replaceState(history.state, "", url);
}

function initAddresses() {
  document.querySelectorAll("[data-address-form]").forEach((form) => {
    const country = form.querySelector("[data-country-select]");
    if (country) chooseCountry(country);
    fillRegions(form);
    if (country) {
      country.addEventListener("change", () => {
        const select = form.querySelector("[data-province-select]");
        if (select) select.removeAttribute("data-default");
        fillRegions(form);
      });
    }
  });

  document.addEventListener("submit", (event) => {
    const form = event.target.closest("form[data-confirm]");
    if (!form) return;
    if (!window.confirm(form.getAttribute("data-confirm") || t("customer.addresses.delete_confirm"))) event.preventDefault();
  });

  // After a failed save the page comes back with the errors inside a closed dialog: open it.
  const errors = document.querySelector("dialog [data-form-errors]");
  if (errors) {
    const dialog = errors.closest("dialog");
    if (dialog && !dialog.open) {
      if (window.Theme && typeof window.Theme.openDialog === "function") window.Theme.openDialog(dialog);
      else if (typeof dialog.showModal === "function") dialog.showModal();
    }
    errors.focus({ preventScroll: true });
  } else {
    const inline = document.querySelector("[data-form-errors]");
    if (inline && !document.querySelector("[data-recover-success]")) inline.focus({ preventScroll: true });
  }
}

ready(() => {
  initAuth();
  initAddresses();
  initNotice();
});
