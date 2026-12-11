# Funnel maps (Week 1 deliverable)

All three templates share one engine: events → daily series → funnel stages →
channels. Each stage is a tracked event, so the website tracker feeds the funnel
directly.

## Business — leads & enquiries
`impression` → `pageview` → `lead_submitted` → `deal_won`

| Stage | Event | Benchmark step rate | Key question |
| --- | --- | --- | --- |
| Discovery | impression | — | Are we visible where buyers look? |
| Website visit | pageview | 3% | Does our message earn the click? |
| Enquiry | lead_submitted | 5% | Is it clear what to do next? |
| Customer | deal_won | 20% | Are we attracting the right enquiries? |

KPIs: website visits, engagement rate, enquiries, customers, cost per enquiry.

## Website / E-commerce — visitors & purchases
`pageview` → `product_viewed` → `added_to_cart` → `checkout_started` → `order_completed`

| Stage | Event | Benchmark | Common leak |
| --- | --- | --- | --- |
| Product view | product_viewed | 55% | Weak landing pages, slow mobile |
| Add to cart | added_to_cart | 12% | Price shock, missing trust signals |
| Checkout | checkout_started | 55% | Shipping cost surprise |
| Purchase | order_completed | 60% | Forced account creation, payment friction |

KPIs: sessions, engagement rate, conversion rate, purchases, revenue.

## Creator — audience & engagement
`impression` → `profile_visit` → `link_click` → `subscribed`

| Stage | Event | Benchmark | Key question |
| --- | --- | --- | --- |
| Profile visit | profile_visit | 3% | Does the content make people curious about *me*? |
| Link click | link_click | 20% | Does the bio give a reason to click? |
| Subscriber | subscribed | 25% | Is the offer worth an email address? |

KPIs: reach, engagement rate, profile visits, link clicks, new subscribers.
