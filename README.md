# Funnel Leaks

A static tool that finds where a marketing funnel is losing money, ranks the leaks in rupees per month, and names the likely cause.

Live: https://mayurmarketing.github.io/funnel-leaks/

## What it does

1. You enter the counts at each step of one funnel.
2. Each step is compared with a benchmark for Indian digital products priced 299 to 499 rupees.
3. Every step below the healthy line is valued in rupees: the extra sales it would make at the healthy line, multiplied by the average sale.
4. The tool reads the **pattern** across steps, not one step at a time, and names a diagnosis with the evidence that produced it, the likely causes with a way to check each one, and what to fix first.
5. A report screen produces a page that can be handed to someone who did not enter the numbers.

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
