// Content pages. Text carried over from the original DailyDash site; the
// "one shop per order" wording is updated because one cart can now hold both shops.

export type Block =
  | { h: string }
  | { p: string; link?: { text: string; href: string } }
  | { ol: string[] }
  | { note: string }
  | { partner: { kicker: string; name: string; text: string; cta: string; href: string } }
  | { faq: { q: string; a: string; link?: { text: string; href: string } }[] }
  | { contactForm: true };

export const PAGES: Record<string, { title: string; blocks: Block[] }> = {
  about: {
    title: "Our merchant partners",
    blocks: [
      { p: "DailyDash brings you products from trusted merchant partners. Each partner owns its stock and prepares every order; DailyDash handles ordering, delivery and support." },
      { partner: { kicker: "Grocery partner", name: "Day2Day Supermarket", text: "Rice and staples, oils and masala, dairy and eggs, fresh fruits and vegetables, bakery, snacks, tea and coffee, and home and personal care.", cta: "Shop Day2Day", href: "/collections/day2day-supermarket" } },
      { partner: { kicker: "Food partner", name: "Maakku's Grillex", text: "Alfaham and shawaya, mandhi rice, shawarma, platters, burgers, pasta, loaded fries, shakes and juices, cooked when you order.", cta: "Order from Grillex", href: "/collections/maakkus-grillex" } },
      { p: "Interested in becoming a merchant partner?", link: { text: "Contact us", href: "/pages/contact" } },
    ],
  },
  contact: {
    title: "Contact us",
    blocks: [
      { p: "DailyDash handles all order questions first and contacts the shop for you." },
      { p: "Use the form below, or reach us by phone or WhatsApp during service hours. Please include your order number if your message is about an order." },
      { contactForm: true },
    ],
  },
  delivery: {
    title: "Delivery information",
    blocks: [
      { p: "DailyDash delivers orders from our merchant partners: Day2Day Supermarket for groceries and daily needs, and Maakku's Grillex for food." },
      { h: "Your address" },
      { p: "Save your address with a pin on the map, plus a landmark, so the rider can find you easily." },
      { h: "How your order reaches you" },
      { ol: [
        "You place the order on DailyDash.",
        "The shop confirms it and starts packing your groceries or cooking your food.",
        "A DailyDash rider collects it as soon as it is ready.",
        "It arrives at your door. Please keep your phone nearby so the rider can reach you.",
      ] },
      { h: "One cart, one order per shop" },
      { p: "You can add groceries and food to the same cart. At checkout they are placed as separate orders, one for each shop, because each shop prepares and hands over its own order." },
      { h: "Paying" },
      { p: "Pay by cash when your order arrives. Your total is shown at checkout before you confirm." },
      { h: "Need help?" },
      { p: "Our team handles every question about your order and speaks to the shop or rider for you.", link: { text: "Contact us", href: "/pages/contact" } },
    ],
  },
  faqs: {
    title: "Frequently Asked Questions",
    blocks: [
      { faq: [
        { q: "Which shops can I order from?", a: "Day2Day Supermarket for groceries and daily needs, and Maakku's Grillex for food." },
        { q: "Can I order groceries and food together?", a: "Yes. Add both to one cart. At checkout they become two orders, one from each shop, and each is delivered when it's ready." },
        { q: "How does delivery work?", a: "The shop prepares your order and a DailyDash rider brings it to your door.", link: { text: "See Delivery information", href: "/pages/delivery" } },
        { q: "How do I pay?", a: "Cash on delivery." },
        { q: "What if an item is out of stock?", a: "The shop will tell us and we will contact you. We never replace an item or change a price without asking you first." },
        { q: "Can I cancel?", a: "Yes, until the shop starts preparing your order. After that, contact us and we will help.", link: { text: "See the Refund and Cancellation Policy", href: "/pages/refund-policy" } },
        { q: "Who do I contact about my order?", a: "DailyDash support. We will speak to the shop or rider for you.", link: { text: "Contact us", href: "/pages/contact" } },
      ] },
    ],
  },
  "privacy-policy": {
    title: "Privacy Policy",
    blocks: [
      { note: "Draft – to be reviewed by a qualified adviser before launch." },
      { h: "What we collect" },
      { p: "Your name, mobile number, delivery address, landmark and delivery notes, and the details of your orders." },
      { h: "Why we use it" },
      { p: "To deliver your orders, contact you about them, provide support and improve our service. We share only what is needed with the shop preparing your order and the rider delivering it." },
      { h: "What we do not do" },
      { p: "We do not sell your personal data. We do not store card details." },
      { h: "How long we keep it" },
      { p: "We keep order records for as long as needed for service, accounting and legal reasons." },
      { h: "Your choices" },
      { p: "You can ask us to update or delete your account information by contacting us.", link: { text: "Contact us", href: "/pages/contact" } },
    ],
  },
  "refund-policy": {
    title: "Refund and Cancellation Policy",
    blocks: [
      { note: "Draft – to be reviewed before launch." },
      { h: "Cancelling an order" },
      { p: "You can cancel free of charge until the shop starts picking or preparing your order. After that, contact DailyDash support; whether a cancellation is possible depends on how far the order has progressed." },
      { h: "If the shop cannot accept your order" },
      { p: "If a shop rejects or cannot fulfil your order, it is cancelled and you are not charged." },
      { h: "Missing, wrong or damaged items" },
      { p: "Tell us within 24 hours of delivery with your order number and, where possible, a photo. We will check with the shop and arrange a replacement, a refund for the affected items, or another fair resolution." },
      { h: "Food orders" },
      { p: "Because food is prepared fresh, food orders cannot be cancelled once preparation has started. Report quality problems to us as soon as possible." },
      { h: "Price or stock changes" },
      { p: "We never substitute an item or charge a different price without your approval." },
      { h: "Cash on delivery" },
      { p: "For COD orders, refunds for items already paid for are handled by DailyDash support." },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    blocks: [
      { note: "Draft – to be reviewed by a qualified adviser before launch." },
      { h: "The service" },
      { p: "DailyDash lets you order from our merchant partners and arranges delivery. Products are sold and prepared by the partner shop named on each product." },
      { h: "Orders" },
      { p: "An order is confirmed only when the shop accepts it. A cart with items from more than one shop is placed as one order per shop. Prices and availability are set by the shop and confirmed at checkout." },
      { h: "Delivery" },
      { p: "Please give an accurate address, landmark and a reachable phone number." },
      { h: "Payment" },
      { p: "Orders are currently paid by cash on delivery." },
      { h: "Cancellations and refunds" },
      { p: "See our Refund and Cancellation Policy.", link: { text: "Refund and Cancellation Policy", href: "/pages/refund-policy" } },
      { h: "Contact" },
      { p: "Questions?", link: { text: "Contact us", href: "/pages/contact" } },
    ],
  },
};
