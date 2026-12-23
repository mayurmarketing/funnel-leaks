# Funnel Leaks

A free marketing funnel calculator that finds where a funnel is losing money, prices each leak in rupees per month, and names the likely cause.

Live: https://mayur.digital/funnel-leaks/

## Who it is for

Performance marketers and founders running paid funnels for Indian digital products priced roughly 299 to 499 rupees. It is for the moment when the conversion rate looks bad but nobody can say which step is costing the most, or what to fix first.

## What it does

1. You enter the counts at each step of one funnel.
2. Each step is compared with a benchmark for Indian digital products priced 299 to 499 rupees.
3. Every step below the healthy line is valued in rupees: the extra sales it would make at the healthy line, multiplied by the average sale.
4. The tool reads the **pattern** across steps, not one step at a time, and names a diagnosis with the evidence that produced it, the likely causes with a way to check each one, and what to fix first.
5. A report screen produces a page that can be handed to someone who did not enter the numbers.

## Funnel types

Four: lead gen (ads, form, calls, closed deals), ecom (ads, product page, cart, order, delivery and RTO), VSL (ads into a video sales letter, then a checkout) and call booking (ads to a booking calendar, then a call).

## How to use it

Open the live link, pick the funnel type, and enter the counts for the period you are looking at. The tool tells you where to find each number, for example Ads Manager for spend and impressions, and your CRM or sheet for leads, calls and closes. It keeps your numbers in the browser between visits, so you can come back and edit them.

## No model, no backend

Every number and every sentence comes from arithmetic plus the written library in `data.js`. There is no API key, no network call, no login, and no server. Numbers are kept in the browser's localStorage.

## Files

- `index.html` - page shell
- `app.css` - styles (dark ground, single accent, phone first)
- `font.css` - Inter, embedded so the page has no external requests
- `data.js` - benchmarks, funnel definitions, diagnosis library
- `app.js` - the engine and the screens

## Benchmarks

Each benchmark is tagged in the tool as `sourced` or `assumption`, with its source shown on the Benchmarks screen and editable there.

- Click to page view: sourced (LeadEnforce, 2025)
- Page view to checkout: working assumption, anchored on community ecommerce data
- Checkout to payment: working assumption, anchored on Cashfree (2025), Shopify community data (2024) and Razorpay payment success rates (2025)
- Whole funnel conversion: sourced (Razorpay order conversion benchmarks, Jan 2025)

To change a benchmark, edit the `BENCH` object in `data.js` or use the Benchmarks screen in the app.

## Limits

- Numbers are entered by hand and not audited.
- Leaks are valued one step at a time, so they do not add up to a single total.
- A funnel with fewer than about 15 purchases a month is flagged as a small sample.
