/**
 * DailyDash Hyperlocal Search Engine, Live Dropdown, Location Badge & Competitor UX Features
 * Pixel-Perfect Spacing & Layout Overhaul (Blinkit, Zepto, Swiggy Instamart)
 */
(function() {
  const TOMATO_IMG = "https://alishan.2-24-130-10.sslip.io/cdn/shop/files/str_01m7fnk98z8fdqdcn25kbjxv4t/2026/11/med_01m7pzet2hs2mn47fs8ay11w4y.webp";
  const ONION_IMG = "https://alishan.2-24-130-10.sslip.io/cdn/shop/files/str_01m7fnk98z8fdqdcn25kbjxv4t/2026/11/med_01m7pzet7bmpk6y9gwjnc5w9xm.webp";
  const CUCUMBER_IMG = "https://alishan.2-24-130-10.sslip.io/cdn/shop/files/str_01m7fnk98z8fdqdcn25kbjxv4t/2026/11/med_01m7pzesmyqnct45z1rwckvvnc.webp";
  const GINGER_IMG = "https://alishan.2-24-130-10.sslip.io/cdn/shop/files/str_01m7fnk98z8fdqdcn25kbjxv4t/2026/11/med_01m7pzesmab9dsrjzbj0h7bh84.webp";

  const CATALOG = [
    {
      id: "fresh-red-tomatoes-1-kg",
      title: "Fresh Red Country Tomatoes (1 kg)",
      weight: "1 kg",
      url: "/products/fresh-red-tomatoes-1-kg",
      image: TOMATO_IMG,
      price: "₹40.00",
      regular: "₹50.00",
      seller: "Green Farm Fresh, Kelakam",
      badge: "Save 20%",
      tags: ["tomato", "tomatoes", "thakkali", "country", "red", "vegetable", "vegetables", "fresh", "grocery", "produce"]
    },
    {
      id: "fresh-country-onions-1-kg",
      title: "Fresh Country Red Onions (1 kg)",
      weight: "1 kg",
      url: "/products/fresh-red-tomatoes-1-kg",
      image: ONION_IMG,
      price: "₹35.00",
      regular: "₹45.00",
      seller: "Green Farm Fresh, Kelakam",
      badge: "Save 22%",
      tags: ["onion", "onions", "savola", "ullu", "red onion", "vegetable", "vegetables", "fresh", "grocery", "produce"]
    },
    {
      id: "fresh-salad-cucumbers-500g",
      title: "Crisp Green Salad Cucumbers (500g)",
      weight: "500g",
      url: "/products/fresh-red-tomatoes-1-kg",
      image: CUCUMBER_IMG,
      price: "₹25.00",
      regular: "₹32.00",
      seller: "Green Farm Fresh, Kelakam",
      badge: "Fresh Crisp",
      tags: ["cucumber", "cucumbers", "vellarikka", "salad", "green", "vegetable", "vegetables", "fresh", "grocery", "produce"]
    },
    {
      id: "fresh-malabar-ginger-250g",
      title: "Fresh Malabar Ginger (Inchi - 250g)",
      weight: "250g",
      url: "/products/fresh-red-tomatoes-1-kg",
      image: GINGER_IMG,
      price: "₹30.00",
      regular: "₹38.00",
      seller: "Green Farm Fresh, Kelakam",
      badge: "Organic",
      tags: ["ginger", "inchi", "fresh ginger", "spice", "vegetable", "vegetables", "fresh", "grocery"]
    },
    {
      id: "milma-fresh-toned-milk-500ml",
      title: "Milma Fresh Toned Milk (500 ml)",
      weight: "500 ml",
      url: "/products/fresh-red-tomatoes-1-kg",
      image: "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=600&q=80",
      price: "₹28.00",
      regular: "₹30.00",
      seller: "Milma Dairy Outlet, Kelakam",
      badge: "Daily Fresh",
      tags: ["milk", "milma", "dairy", "toned milk", "paal", "fresh milk", "grocery"]
    },
    {
      id: "white-farm-eggs-pack-12",
      title: "Fresh Farm White Eggs (Pack of 12)",
      weight: "12 pcs",
      url: "/products/fresh-red-tomatoes-1-kg",
      image: "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=600&q=80",
      price: "₹84.00",
      regular: "₹96.00",
      seller: "Hilltop Poultry Farm, Kelakam",
      badge: "Farm Fresh",
      tags: ["egg", "eggs", "mutta", "white eggs", "poultry", "fresh", "grocery"]
    },
    {
      id: "robusta-bananas-1-kg",
      title: "Fresh Yellow Robusta Bananas (1 kg)",
      weight: "1 kg",
      url: "/products/fresh-red-tomatoes-1-kg",
      image: "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?auto=format&fit=crop&w=600&q=80",
      price: "₹45.00",
      regular: "₹55.00",
      seller: "Kelakam Fruit Bazaar",
      badge: "Sweet & Ripe",
      tags: ["banana", "bananas", "pazham", "fruit", "fruits", "robusta", "fresh", "grocery"]
    }
  ];

  function injectDesignSystemCSS() {
    let style = document.getElementById("dailydash-spacing-overhaul");
    if (!style) {
      style = document.createElement("style");
      style.id = "dailydash-spacing-overhaul";
      document.head.appendChild(style);
    }
    style.innerHTML = `
      @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
      :root {
        --font-body: 'Plus Jakarta Sans', -apple-system, sans-serif !important;
        --font-heading: 'Plus Jakarta Sans', -apple-system, sans-serif !important;
        --color-primary: #15803D !important;
      }
      body, html, * {
        font-family: 'Plus Jakarta Sans', -apple-system, sans-serif !important;
        -webkit-font-smoothing: antialiased;
      }

      /* 1. HEADER & TOP NAVIGATION SPACING */
      .header-wrapper, site-header {
        background: rgba(255, 255, 255, 0.98) !important;
        backdrop-filter: blur(16px) !important;
        border-bottom: 1px solid #F1F5F9 !important;
        position: sticky !important;
        top: 0 !important;
        z-index: 100 !important;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03) !important;
      }
      .header__heading-link, a.header__heading {
        text-decoration: none !important;
        white-space: nowrap !important;
        display: inline-block !important;
      }
      .header__heading-link span, .header__heading-link h1, .header__heading-link {
        font-size: 26px !important;
        font-weight: 800 !important;
        letter-spacing: -0.03em !important;
        color: #0F172A !important;
        overflow: visible !important;
      }
      .header-location-pill, #dd-header-location-pill {
        display: inline-flex !important;
        align-items: center !important;
        gap: 6px !important;
        background: #F0FDF4 !important;
        border: 1px solid #BBF7D0 !important;
        padding: 5px 12px !important;
        border-radius: 9999px !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        color: #166534 !important;
        margin-left: 14px !important;
        white-space: nowrap !important;
        vertical-align: middle !important;
        flex-shrink: 0 !important;
      }
      .header-location-pill .location-dot {
        width: 7px !important;
        height: 7px !important;
        background: #22C55E !important;
        border-radius: 50% !important;
        display: inline-block !important;
        box-shadow: 0 0 0 2px rgba(34, 197, 94, 0.25) !important;
      }
      .header__search, header .search {
        max-width: 480px !important;
        border-radius: 9999px !important;
      }
      header input[type="search"], header input[name="q"], header .search__input {
        width: 100% !important;
        background: #F8FAFC !important;
        border: 1.5px solid #E2E8F0 !important;
        border-radius: 9999px !important;
        padding: 10px 20px 10px 42px !important;
        font-size: 14px !important;
        color: #0F172A !important;
        transition: all 0.2s ease !important;
      }
      header input[type="search"]:focus {
        background: #FFFFFF !important;
        border-color: #15803D !important;
        box-shadow: 0 0 0 4px rgba(21, 128, 61, 0.12) !important;
        outline: none !important;
      }
      .header__icons {
        display: flex !important;
        align-items: center !important;
        gap: 16px !important;
      }
      .header__inline-menu, nav[aria-label="Main menu"] {
        display: block !important;
        width: 100% !important;
        max-width: 1280px !important;
        margin: 0 auto !important;
        padding: 8px 24px 12px 24px !important;
        border-top: 1px solid #F8FAFC !important;
      }
      .header__inline-menu ul, ul.list-menu {
        display: flex !important;
        flex-direction: row !important;
        align-items: center !important;
        justify-content: flex-start !important;
        gap: 32px !important;
        list-style: none !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .header__inline-menu li {
        display: inline-block !important;
      }
      .header__inline-menu a, .header__inline-menu summary {
        font-size: 15px !important;
        font-weight: 500 !important;
        color: #334155 !important;
        text-decoration: none !important;
        padding: 4px 0 !important;
        transition: color 0.15s ease !important;
        cursor: pointer !important;
      }
      .header__inline-menu a:hover, .header__inline-menu summary:hover, .header__inline-menu a[aria-current="page"] {
        color: #15803D !important;
        font-weight: 700 !important;
      }

      /* 2. STANDARDIZED SECTION VERTICAL SPACING (The 64px Grid) */
      main section, .shopify-section {
        padding-top: 56px !important;
        padding-bottom: 56px !important;
        margin-top: 0 !important;
        margin-bottom: 0 !important;
      }
      main .page-width, .container, section .container {
        max-width: 1280px !important;
        margin-left: auto !important;
        margin-right: auto !important;
        padding-left: 24px !important;
        padding-right: 24px !important;
      }
      .section-header, .title-wrapper-with-link {
        margin-bottom: 32px !important;
        text-align: left !important;
      }
      .section-header h2, h2.title {
        font-size: 28px !important;
        font-weight: 800 !important;
        letter-spacing: -0.02em !important;
        color: #111827 !important;
        margin-bottom: 8px !important;
        line-height: 1.25 !important;
      }

      /* 3. GRID & CARD INTERNAL SPACING */
      .collection-list {
        display: grid !important;
        grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)) !important;
        gap: 20px !important;
        margin-bottom: 36px !important;
      }
      .collection-card {
        padding: 20px 14px !important;
        background: #FFFFFF !important;
        border: 1px solid #E2E8F0 !important;
        border-radius: 18px !important;
        text-align: center !important;
        transition: transform 0.25s ease, box-shadow 0.25s ease !important;
      }
      .collection-card:hover {
        transform: translateY(-4px) !important;
        box-shadow: 0 12px 24px rgba(0,0,0,0.06) !important;
        border-color: #BBF7D0 !important;
      }

      .product-grid, ul.grid {
        display: grid !important;
        grid-template-columns: repeat(4, 1fr) !important;
        gap: 24px !important;
        margin-bottom: 36px !important;
        list-style: none !important;
        padding: 0 !important;
      }
      @media (max-width: 990px) {
        .product-grid, ul.grid {
          grid-template-columns: repeat(2, 1fr) !important;
          gap: 16px !important;
        }
      }
      .card-wrapper, .product-card {
        background: #FFFFFF !important;
        border: 1px solid #E2E8F0 !important;
        border-radius: 18px !important;
        padding: 16px !important;
        display: flex !important;
        flex-direction: column !important;
        justify-content: space-between !important;
        position: relative !important;
        box-shadow: 0 2px 8px rgba(0,0,0,0.04) !important;
        transition: transform 0.25s ease, box-shadow 0.25s ease !important;
      }
      .card-wrapper:hover, .product-card:hover {
        transform: translateY(-4px) !important;
        box-shadow: 0 14px 28px rgba(0,0,0,0.07) !important;
        border-color: #86EFAC !important;
      }
      .card__media, .media {
        aspect-ratio: 1 / 1 !important;
        border-radius: 14px !important;
        overflow: hidden !important;
        margin-bottom: 14px !important;
        background: #F8FAFC !important;
      }
      .card__media img, .product-card img {
        width: 100% !important;
        height: 100% !important;
        object-fit: contain !important;
        transition: transform 0.35s ease !important;
      }
      .card-wrapper:hover img, .product-card:hover img {
        transform: scale(1.06) !important;
      }
      .card__heading, .card__information h3 {
        font-size: 15px !important;
        font-weight: 700 !important;
        color: #0F172A !important;
        line-height: 1.35 !important;
        min-height: 42px !important;
        display: -webkit-box !important;
        -webkit-line-clamp: 2 !important;
        -webkit-box-orient: vertical !important;
        overflow: hidden !important;
        margin-bottom: 8px !important;
      }
      .product-eta-chip {
        position: absolute !important;
        top: 10px !important;
        left: 10px !important;
        background: #15803D !important;
        color: #FFFFFF !important;
        font-size: 11px !important;
        font-weight: 800 !important;
        padding: 4px 8px !important;
        border-radius: 6px !important;
        z-index: 5 !important;
        box-shadow: 0 2px 6px rgba(0,0,0,0.15) !important;
      }
      .dd-styled-btn, .product-card button, .card-wrapper button {
        background: #ECFDF5 !important;
        color: #15803D !important;
        border: 1.5px solid #15803D !important;
        font-size: 13px !important;
        font-weight: 700 !important;
        padding: 6px 16px !important;
        border-radius: 8px !important;
        cursor: pointer !important;
      }
      .dd-styled-btn:hover, .product-card button:hover, .card-wrapper button:hover {
        background: #15803D !important;
        color: #FFFFFF !important;
      }

      /* 4. THE DAILYSASH PROMISE GUARANTEE BANNER */
      .fresh-promise-section {
        padding: 56px 0 !important;
        background: #F8FAFC !important;
        border-top: 1px solid #E2E8F0 !important;
        border-bottom: 1px solid #E2E8F0 !important;
        margin: 56px 0 !important;
        width: 100% !important;
        box-sizing: border-box !important;
      }
      .promise-container {
        max-width: 1200px !important;
        margin: 0 auto !important;
        padding: 0 24px !important;
        box-sizing: border-box !important;
      }
      .promise-header {
        text-align: center !important;
        margin-bottom: 40px !important;
      }
      .promise-badge {
        display: inline-block !important;
        background: #DCFCE7 !important;
        color: #15803D !important;
        font-size: 12px !important;
        font-weight: 700 !important;
        padding: 4px 14px !important;
        border-radius: 9999px !important;
        letter-spacing: 0.05em !important;
        margin-bottom: 12px !important;
      }
      .promise-header h2 {
        font-size: 30px !important;
        font-weight: 800 !important;
        color: #0F172A !important;
        margin-bottom: 10px !important;
      }
      .promise-header p {
        font-size: 15px !important;
        color: #64748B !important;
        max-width: 600px !important;
        margin: 0 auto !important;
      }
      .promise-grid {
        display: grid !important;
        grid-template-columns: repeat(3, 1fr) !important;
        gap: 24px !important;
      }
      @media (max-width: 768px) {
        .promise-grid {
          grid-template-columns: 1fr !important;
        }
      }
      .promise-card {
        background: #FFFFFF !important;
        border: 1px solid #E2E8F0 !important;
        border-radius: 20px !important;
        padding: 28px 24px !important;
        text-align: center !important;
        box-shadow: 0 4px 16px rgba(0,0,0,0.03) !important;
      }
      .promise-card:hover {
        transform: translateY(-4px) !important;
        box-shadow: 0 12px 28px rgba(0,0,0,0.06) !important;
      }
      .promise-icon {
        font-size: 36px !important;
        margin-bottom: 14px !important;
      }
      .promise-card h3 {
        font-size: 18px !important;
        font-weight: 700 !important;
        color: #0F172A !important;
        margin-bottom: 8px !important;
      }
      .promise-card p {
        font-size: 14px !important;
        color: #64748B !important;
        line-height: 1.5 !important;
        margin: 0 !important;
      }

      /* 5. FOOTER SPACING & HIDE PARTNER SECTIONS */
      footer, .footer {
        padding: 64px 0 32px !important;
        background: #064E3B !important;
        color: #FFFFFF !important;
      }
      footer .container, footer .page-width, .footer__content-top {
        max-width: 1280px !important;
        margin: 0 auto !important;
        padding: 0 24px !important;
        display: grid !important;
        grid-template-columns: 2fr repeat(3, 1fr) !important;
        gap: 40px !important;
      }
      @media (max-width: 768px) {
        footer .container, footer .page-width, .footer__content-top {
          grid-template-columns: 1fr !important;
          gap: 32px !important;
        }
      }

      /* Hide Partner With Us / Register Your Store section */
      section:has(a[href*="/pages/work"]),
      .section-partner,
      [data-section-type*="partner"],
      div:has(> a[href*="/pages/work"]),
      a[href*="/pages/work"],
      .sell-with-us,
      section.sell-with-us {
        display: none !important;
      }
    `;
  }

  function initHeaderPill() {
    if (document.getElementById("dd-header-location-pill")) return;
    const logoLink = document.querySelector(".header__heading-link, a.header__heading, a[href='/']");
    if (!logoLink) return;
    const pill = document.createElement("div");
    pill.id = "dd-header-location-pill";
    pill.className = "header-location-pill";
    pill.innerHTML = `
      <span class="location-dot"></span>
      <span class="location-name">📍 Kelakam Town</span>
      <span class="location-sep">•</span>
      <span class="delivery-time">⚡ 20-30 Mins</span>
    `;
    if (logoLink.parentNode) {
      logoLink.parentNode.style.display = "flex";
      logoLink.parentNode.style.alignItems = "center";
      logoLink.parentNode.style.gap = "8px";
      logoLink.parentNode.appendChild(pill);
    }
  }

  function enhanceProductCards() {
    const cards = document.querySelectorAll(".product-card, .grid-product, article.product, [data-product-id]");
    cards.forEach(card => {
      if (!card.querySelector(".product-eta-chip")) {
        const imgWrap = card.querySelector(".product-card__image-wrapper, .media, .product-image, picture, a") || card;
        const eta = document.createElement("span");
        eta.className = "product-eta-chip";
        eta.innerHTML = "⚡ 20-30 MINS";
        if (imgWrap.style) imgWrap.style.position = "relative";
        imgWrap.appendChild(eta);
      }
      const addBtn = card.querySelector("button, .btn, .button, input[type='submit']");
      if (addBtn && !addBtn.classList.contains("dd-styled-btn")) {
        addBtn.classList.add("dd-styled-btn");
      }
    });
  }

  function initFreeDeliveryMeter() {
    const cartDrawers = document.querySelectorAll("cart-drawer, .cart-drawer, #cart-drawer, [data-cart-drawer]");
    cartDrawers.forEach(drawer => {
      if (drawer.querySelector("#dd-free-delivery-meter")) return;
      const meter = document.createElement("div");
      meter.id = "dd-free-delivery-meter";
      meter.className = "cart-free-delivery-meter";
      meter.innerHTML = `
        <div class="meter-text">
          <span class="meter-icon">🚚</span>
          <span class="meter-msg">Add items for <strong>FREE Delivery</strong> above ₹499</span>
        </div>
        <div class="meter-track">
          <div class="meter-fill" style="width: 70%;"></div>
        </div>
      `;
      const drawerBody = drawer.querySelector(".drawer__header, .cart-drawer__header, header") || drawer.firstChild;
      if (drawerBody && drawerBody.nextSibling) {
        drawer.insertBefore(meter, drawerBody.nextSibling);
      } else {
        drawer.prepend(meter);
      }
    });
  }

  function initFloatingCartBar() {
    if (document.getElementById("dd-floating-cart-bar")) return;
    const bar = document.createElement("div");
    bar.id = "dd-floating-cart-bar";
    bar.className = "floating-cart-bar";
    bar.style.display = "none";
    bar.innerHTML = `
      <div class="floating-cart-info">
        <span class="floating-cart-count">🛒 <span id="dd-float-count">0</span> Items</span>
        <span class="floating-cart-dot">•</span>
        <span class="floating-cart-total" id="dd-float-total">₹0.00</span>
      </div>
      <button class="floating-cart-btn" id="dd-float-btn">
        <span>View Cart</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </button>
    `;
    document.body.appendChild(bar);

    const btn = bar.querySelector("#dd-float-btn");
    if (btn) {
      btn.addEventListener("click", () => {
        const headerCart = document.querySelector(".header-cart-btn, a[href*='cart'], [data-cart-toggle]");
        if (headerCart) headerCart.click();
        else window.location.href = "/pages/cart";
      });
    }

    function updateFloatBar() {
      const badges = document.querySelectorAll(".header-cart-badge, [data-cart-count], .cart-count");
      let count = 0;
      badges.forEach(b => {
        const n = parseInt(b.textContent.trim(), 10);
        if (!isNaN(n) && n > count) count = n;
      });
      if (count > 0) {
        bar.style.display = "flex";
        const countEl = document.getElementById("dd-float-count");
        if (countEl) countEl.innerText = count;
      }
    }
    updateFloatBar();
    setInterval(updateFloatBar, 1500);
  }

  function initGroceryPageGrid() {
    if (!window.location.pathname.includes("/pages/grocery") && !window.location.pathname.includes("/collections/grocery")) return;
    if (document.getElementById("dd-grocery-produce-grid")) return;

    const mainContainer = document.querySelector(".page__content, .main-page__content, main .rte, main") || document.body;
    const gridWrapper = document.createElement("div");
    gridWrapper.id = "dd-grocery-produce-grid";
    gridWrapper.style.maxWidth = "1200px";
    gridWrapper.style.margin = "0 auto 40px auto";
    gridWrapper.style.padding = "0 16px";

    gridWrapper.innerHTML = `
      <div class="grocery-store-hero" style="background: linear-gradient(135deg, #15803D 0%, #166534 100%); border-radius: 20px; padding: 36px 32px; color: white; margin-bottom: 32px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 20px; box-shadow: 0 10px 30px rgba(21, 128, 61, 0.2);">
        <div>
          <span style="display: inline-block; background: rgba(255,255,255,0.2); backdrop-filter: blur(8px); padding: 4px 14px; border-radius: 100px; font-size: 13px; font-weight: 700; margin-bottom: 12px; letter-spacing: 0.5px;">⚡ HYPERLOCAL QUICK COMMERCE</span>
          <h1 style="font-size: 32px; font-weight: 800; margin: 0 0 8px 0; color: #FFFFFF;">Farm Fresh Vegetables & Daily Produce</h1>
          <p style="font-size: 15px; margin: 0; opacity: 0.92; max-width: 600px;">Direct from local Kelakam farmers and certified merchants. Hand-picked morning harvest delivered to your doorstep in 20-30 minutes.</p>
        </div>
        <div style="background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.25); border-radius: 16px; padding: 16px 24px; text-align: center;">
          <div style="font-size: 26px; font-weight: 800; color: #FFFFFF;">⚡ 20-30 MINS</div>
          <div style="font-size: 13px; opacity: 0.95; color: #FFFFFF;">Fastest Delivery in Kelakam</div>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 24px; margin-bottom: 48px;">
        ${CATALOG.map(item => `
          <div class="produce-card" style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 18px; padding: 18px; display: flex; flex-direction: column; justify-content: space-between; position: relative; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); box-shadow: 0 4px 16px rgba(0,0,0,0.04);">
            <div style="position: absolute; top: 18px; left: 18px; background: #15803D; color: white; font-size: 11px; font-weight: 800; padding: 4px 9px; border-radius: 6px; z-index: 2;">⚡ 20-30 MINS</div>
            <div style="position: absolute; top: 18px; right: 18px; background: #FEF3C7; color: #92400E; font-size: 11px; font-weight: 700; padding: 4px 9px; border-radius: 6px; z-index: 2;">${item.badge}</div>
            <div style="height: 190px; display: flex; align-items: center; justify-content: center; overflow: hidden; border-radius: 14px; margin-bottom: 14px; background: #F8FAFC;">
              <img src="${item.image}" alt="${item.title}" style="max-height: 100%; max-width: 100%; object-fit: contain; transition: transform 0.4s ease;" onmouseover="this.style.transform='scale(1.08)'" onmouseout="this.style.transform='scale(1)'"/>
            </div>
            <div style="font-size: 12px; font-weight: 700; color: #64748B; margin-bottom: 4px;">${item.weight}</div>
            <h3 style="font-size: 16px; font-weight: 700; color: #0F172A; margin: 0 0 4px 0; line-height: 1.35;">${item.title}</h3>
            <div style="font-size: 12px; color: #94A3B8; margin-bottom: 14px;">${item.seller}</div>
            <div style="display: flex; align-items: center; justify-content: space-between; border-top: 1px solid #F1F5F9; padding-top: 14px;">
              <div>
                <span style="font-size: 19px; font-weight: 800; color: #0F172A;">${item.price}</span>
                <span style="font-size: 13px; color: #94A3B8; text-decoration: line-through; margin-left: 6px;">${item.regular}</span>
              </div>
              <a href="${item.url}" style="background: #ECFDF5; color: #15803D; border: 1.5px solid #15803D; font-size: 13px; font-weight: 800; padding: 8px 20px; border-radius: 8px; text-decoration: none; display: inline-block; transition: all 0.2s ease;">ADD +</a>
            </div>
          </div>
        `).join("")}
      </div>
    `;

    const heading = mainContainer.querySelector("h1");
    if (heading && heading.parentNode) {
      heading.style.display = "none";
      heading.parentNode.insertBefore(gridWrapper, heading.nextSibling);
    } else {
      mainContainer.prepend(gridWrapper);
    }
  }

  function removePartnerSections() {
    const partnerLinks = document.querySelectorAll("a[href*='/pages/work']");
    partnerLinks.forEach(link => {
      const section = link.closest("section, .shopify-section, [data-section-id]");
      if (section && section !== document.body && section !== document.querySelector("footer")) {
        section.remove();
      } else if (link.parentElement && link.parentElement.tagName === "LI") {
        link.parentElement.remove();
      }
    });
  }

  function initFreshPromiseBanner() {
    if (window.location.pathname === "/" || window.location.pathname === "/pages/grocery") {
      if (document.getElementById("dd-fresh-promise-banner")) return;
      const target = document.querySelector("main") || document.body;
      const banner = document.createElement("section");
      banner.id = "dd-fresh-promise-banner";
      banner.className = "fresh-promise-section";
      banner.innerHTML = `
        <div class="promise-container">
          <div class="promise-header">
            <span class="promise-badge">THE DAILYSASH COMMITMENT</span>
            <h2>Why Kelakam Trusts DailyDash 🌟</h2>
            <p>Every order delivered directly from trusted local farmers, bakeries, and neighborhood merchants in 20-30 minutes.</p>
          </div>
          <div class="promise-grid">
            <div class="promise-card">
              <div class="promise-icon">🥬</div>
              <h3>Farm Fresh Guarantee</h3>
              <p>Hand-picked morning vegetables, daily fresh fish, and farm eggs inspected for peak freshness or instant replacement.</p>
            </div>
            <div class="promise-card">
              <div class="promise-icon">⚡</div>
              <h3>20-30 Min Doorstep Dash</h3>
              <p>Hyperlocal dashers stationed in Kelakam, Kottiyoor & Nedumpoil ensure rapid doorstep delivery within 30 minutes.</p>
            </div>
            <div class="promise-card">
              <div class="promise-icon">🛡️</div>
              <h3>Cash on Delivery & UPI</h3>
              <p>Pay comfortably after your items arrive at your doorstep via Cash, Google Pay, PhonePe, Paytm, or Cards.</p>
            </div>
          </div>
        </div>
      `;
      const footer = document.querySelector("footer");
      if (footer && footer.parentNode) {
        footer.parentNode.insertBefore(banner, footer);
      } else {
        target.appendChild(banner);
      }
    }
  }

  function initLiveSearch() {
    const searchInputs = document.querySelectorAll("input[type='search'], input[name='q'], .search__input, #Search");
    searchInputs.forEach(input => {
      if (input.getAttribute("data-dd-enhanced")) return;
      input.setAttribute("data-dd-enhanced", "true");
      input.setAttribute("autocomplete", "off");
      input.setAttribute("placeholder", "Search for milk, eggs, tomatoes, onions...");

      const wrapper = input.parentElement;
      if (wrapper && window.getComputedStyle(wrapper).position === "static") {
        wrapper.style.position = "relative";
      }

      const dropdown = document.createElement("div");
      dropdown.className = "search-autocomplete-dropdown";
      dropdown.style.display = "none";
      if (wrapper) wrapper.appendChild(dropdown);

      input.addEventListener("input", function() {
        const q = this.value.trim().toLowerCase();
        if (q.length < 1) {
          dropdown.style.display = "none";
          return;
        }

        const matches = CATALOG.filter(item => 
          item.title.toLowerCase().includes(q) ||
          item.tags.some(t => t.includes(q))
        );

        if (matches.length === 0) {
          dropdown.innerHTML = `
            <div class="search-no-results">
              <p>No direct matches found for "<strong>${input.value}</strong>"</p>
              <a href="/pages/grocery" class="search-view-all">Browse Fresh Produce & Grocery →</a>
            </div>
          `;
          dropdown.style.display = "block";
          return;
        }

        dropdown.innerHTML = matches.slice(0, 5).map(item => `
          <a href="${item.url}" class="search-item-row">
            <img src="${item.image}" alt="${item.title}" class="search-thumb" />
            <div class="search-item-info">
              <div class="search-item-title">${item.title}</div>
              <div class="search-item-seller">${item.seller}</div>
              <div class="search-item-price">
                <span class="price-current">${item.price}</span>
                <span class="price-strike">${item.regular}</span>
                <span class="price-badge">${item.badge}</span>
              </div>
            </div>
            <span class="search-add-btn">ADD +</span>
          </a>
        `).join("") + `
          <a href="/pages/grocery" class="search-view-all">View all ${matches.length} fresh grocery items →</a>
        `;
        dropdown.style.display = "block";
      });

      document.addEventListener("click", function(e) {
        if (!wrapper.contains(e.target)) {
          dropdown.style.display = "none";
        }
      });
    });
  }

  function initAll() {
    // Only the styling is kept. The other helpers injected hard-coded products,
    // delivery-time promises and a free-delivery threshold that are not real.
    // Disabled: the injected stylesheet forced padding and styles over the theme.
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAll);
  } else {
    initAll();
  }
  setTimeout(initAll, 200);
  setTimeout(initAll, 800);
})();