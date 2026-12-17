/**
 * GA4 recommended ecommerce events: the shapes, a small demo catalogue and
 * builders that produce dataLayer pushes in the format Google Tag Manager
 * expects (`{ event, ecommerce: { currency, value, items, ... } }`).
 *
 * Reference: GA4 "Measure ecommerce" recommended events.
 */

export interface EcomItem {
  item_id?: string;
  item_name?: string;
  item_brand?: string;
  item_category?: string;
  item_variant?: string;
  price?: number;
  quantity?: number;
  discount?: number;
  index?: number;
}

export interface Ecommerce {
  currency?: string;
  value?: number;
  transaction_id?: string;
  tax?: number;
  shipping?: number;
  coupon?: string;
  shipping_tier?: string;
  payment_type?: string;
  items?: EcomItem[];
}

/** The checkout journey in the order GA4 documents it. */
export const ECOM_FLOW = [
  "view_item",
  "add_to_cart",
  "begin_checkout",
  "add_shipping_info",
  "add_payment_info",
  "purchase",
] as const;
export type EcomEvent = (typeof ECOM_FLOW)[number];

/** Parameters each event must carry for GA4 ecommerce reports to fill in. */
export const REQUIRED_PARAMS: Record<EcomEvent, (keyof Ecommerce)[]> = {
  view_item: ["currency", "value", "items"],
  add_to_cart: ["currency", "value", "items"],
  begin_checkout: ["currency", "value", "items"],
  add_shipping_info: ["currency", "value", "items", "shipping_tier"],
  add_payment_info: ["currency", "value", "items", "payment_type"],
  purchase: ["transaction_id", "currency", "value", "items"],
};

/** Which earlier event each step expects within the same session. */
export const PREREQUISITE: Partial<Record<EcomEvent, EcomEvent>> = {
  begin_checkout: "add_to_cart",
  add_shipping_info: "begin_checkout",
  add_payment_info: "begin_checkout",
  purchase: "begin_checkout",
};

/** SignalFlow's original custom names, and the GA4 recommended name for each. */
export const LEGACY_NAMES: Record<string, string> = {
  pageview: "page_view",
  product_viewed: "view_item",
  added_to_cart: "add_to_cart",
  checkout_started: "begin_checkout",
  order_completed: "purchase",
};

export const isEcomEvent = (name: string): name is EcomEvent => (ECOM_FLOW as readonly string[]).includes(name);

/** A fictional shop, priced in INR. */
export const CATALOG: Required<Pick<EcomItem, "item_id" | "item_name" | "item_brand" | "item_category" | "price">>[] = [
  { item_id: "LAMP_001", item_name: "Modern Table Lamp", item_brand: "Lumen & Oak", item_category: "Lighting", price: 2499 },
  { item_id: "MUG_014", item_name: "Stoneware Mug Set", item_brand: "Lumen & Oak", item_category: "Kitchen", price: 899 },
  { item_id: "THROW_007", item_name: "Cotton Throw Blanket", item_brand: "Lumen & Oak", item_category: "Textiles", price: 1599 },
];

export interface CartLine {
  item_id: string;
  quantity: number;
}

/** Deliberate tracking bugs the lab can switch on, to show what QA catches. */
export type Fault =
  | "wrong-currency"
  | "missing-item-id"
  | "value-mismatch"
  | "duplicate-transaction"
  | "skip-checkout"
  | "untagged-campaign";

export const FAULTS: { id: Fault; label: string; detail: string }[] = [
  { id: "wrong-currency", label: "Lower-case currency", detail: "Sends currency as \u201cinr\u201d instead of the ISO 4217 code \u201cINR\u201d." },
  { id: "missing-item-id", label: "Missing item_id", detail: "Drops item_id from items, so products can't be joined to the catalogue." },
  { id: "value-mismatch", label: "Wrong purchase value", detail: "Sends value including shipping, so it no longer matches the items." },
  { id: "duplicate-transaction", label: "Reused transaction_id", detail: "Every purchase reuses one ID, as a page reload often does." },
  { id: "skip-checkout", label: "begin_checkout not fired", detail: "The checkout button's tag never fires, breaking the sequence." },
  { id: "untagged-campaign", label: "UTM without campaign", detail: "Ad link has utm_source and utm_medium but no utm_campaign." },
];

const round2 = (n: number) => Math.round(n * 100) / 100;

export function lineItems(cart: CartLine[], faults: ReadonlySet<Fault> = new Set()): EcomItem[] {
  return cart.flatMap((line, index) => {
    const p = CATALOG.find((c) => c.item_id === line.item_id);
    if (!p) return [];
    const item: EcomItem = { ...p, quantity: line.quantity, index };
    if (faults.has("missing-item-id")) delete item.item_id;
    return [item];
  });
}

export const itemsValue = (items: EcomItem[]) =>
  round2(items.reduce((s, i) => s + (i.price ?? 0) * (i.quantity ?? 1) - (i.discount ?? 0), 0));

export interface BuildOptions {
  faults?: ReadonlySet<Fault>;
  shippingTier?: string;
  paymentType?: string;
  shipping?: number;
  transactionId?: string;
}

export const SHIPPING_COST = 99;

/** Builds the `ecommerce` object for one step of the flow. */
export function buildEcommerce(event: EcomEvent, cart: CartLine[], o: BuildOptions = {}): Ecommerce {
  const faults = o.faults ?? new Set<Fault>();
  const items = lineItems(cart, faults);
  const value = itemsValue(items);
  const e: Ecommerce = { currency: faults.has("wrong-currency") ? "inr" : "INR", value, items };
  if (event === "add_shipping_info") e.shipping_tier = o.shippingTier ?? "Standard";
  if (event === "add_payment_info") e.payment_type = o.paymentType ?? "UPI";
  if (event === "purchase") {
    e.transaction_id = faults.has("duplicate-transaction") ? "T_DUPLICATE_0001" : (o.transactionId ?? "T_" + Date.now().toString(36).toUpperCase());
    e.shipping = o.shipping ?? SHIPPING_COST;
    e.tax = round2(value * 0.18);
    if (faults.has("value-mismatch")) e.value = round2(value + (e.shipping ?? 0));
  }
  return e;
}

/** The two pushes GTM documentation recommends: clear the previous ecommerce object, then push the event. */
export function dataLayerPushes(event: EcomEvent, ecommerce: Ecommerce) {
  return [{ ecommerce: null }, { event, ecommerce }] as const;
}

/* ------------------------------------------------------------------ */
/* Google Tag Manager setup, rendered as documentation in the lab.     */
/* ------------------------------------------------------------------ */

export const GTM_VARIABLES = [
  { name: "DLV - ecommerce.currency", type: "Data Layer Variable", value: "ecommerce.currency", note: "Version 2" },
  { name: "DLV - ecommerce.value", type: "Data Layer Variable", value: "ecommerce.value", note: "Version 2" },
  { name: "DLV - ecommerce.transaction_id", type: "Data Layer Variable", value: "ecommerce.transaction_id", note: "Only set on purchase" },
  { name: "DLV - ecommerce.items", type: "Data Layer Variable", value: "ecommerce.items", note: "Array of item objects" },
  { name: "DLV - ecommerce.shipping_tier", type: "Data Layer Variable", value: "ecommerce.shipping_tier", note: "add_shipping_info" },
  { name: "DLV - ecommerce.payment_type", type: "Data Layer Variable", value: "ecommerce.payment_type", note: "add_payment_info" },
];

export const GTM_TRIGGERS = [
  {
    name: "CE - GA4 ecommerce",
    type: "Custom Event",
    value: "^(view_item|add_to_cart|begin_checkout|add_shipping_info|add_payment_info|purchase)$",
    note: "Use regex matching; fires on all ecommerce pushes",
  },
  { name: "CE - purchase", type: "Custom Event", value: "purchase", note: "Optional: a separate trigger if purchase needs its own tag" },
];

export const GTM_TAGS = [
  { name: "GA4 - Google tag", type: "Google Tag", value: "G-XXXXXXX (your measurement ID)", note: "Trigger: Initialization - All Pages" },
  {
    name: "GA4 - ecommerce events",
    type: "Google Analytics: GA4 Event",
    value: "Event name: {{Event}} · \u201cSend Ecommerce data\u201d on, data source: Data Layer",
    note: "Trigger: CE - GA4 ecommerce",
  },
];
