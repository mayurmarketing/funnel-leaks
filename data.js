/* Funnel Leaks - benchmarks and the diagnosis library.
   No network calls and no model at runtime. Arithmetic plus the written library below. */

var BENCH = {
  load: {
    id: 'load', name: 'Clicks that reach the page', short: 'click to page',
    good: 0.85, leak: 0.70, tag: 'sourced',
    source: 'LeadEnforce, "Click-to-Landing Page Drop-Off" (2025): a 5-15% click-to-page drop is normal, 15-20% means room to improve, over 20% is an urgent problem.',
    why: 'Meta counts a tap as a click. The page counts a view when it loads. A small gap between the two is normal.'
  },
  page: {
    id: 'page', name: 'Page views that start a checkout', short: 'page to checkout',
    good: 0.05, leak: 0.03, tag: 'assumption',
    source: 'Working assumption. Anchored on community-reported ecommerce data (Shopify community benchmark thread, 2024): initiate-checkout runs about 3-4% of sessions, 8-10% is strong. A single-product page with one buy button should beat a multi-step cart store, so the healthy line here is 5%.',
    why: 'For a 299-499 rupee digital product sold on one page, 1 in 20 visitors starting a checkout is a fair bar. Below 1 in 33 is a leak.'
  },
  pay: {
    id: 'pay', name: 'Checkouts that turn into payments', short: 'checkout to paid',
    good: 0.60, leak: 0.45, tag: 'assumption',
    source: 'Working assumption. Anchored on: Cashfree (Aug 2025) 50-60% average checkout abandonment in India, Shopify community (2024) about 45% checkout completion, and Razorpay (Dec 2025) 85-90% payment success in India, 90-95% on UPI. A digital product skips address and shipping, so the healthy line is set at 60%.',
    why: 'Once someone has reached the pay screen, 3 in 5 should get through on a healthy Indian UPI checkout.'
  },
  overall: {
    id: 'overall', name: 'Page views that end in a sale', short: 'page to sale',
    good: 0.025, leak: 0.012, tag: 'sourced',
    source: 'Razorpay, "Order Conversion Rate Benchmarks" (Jan 2025): ecommerce averages 2.94% on mobile and 4.14% on desktop.',
    why: 'The whole-funnel sanity check. It is what you get when you multiply the steps.'
  }
};

var FUNNELS = {
  ad: {
    id: 'ad', name: 'Ad to sale',
    sub: 'Instagram or Meta ad, landing page, checkout, payment',
    where: 'Clicks and page views from Ads Manager. Checkouts and payments from your gateway or Superprofile.',
    stages: [
      { key: 'clicks', label: 'Ad clicks', where: 'Link clicks, Ads Manager', ph: '6000' },
      { key: 'views', label: 'Landing page views', where: 'Landing page views, Ads Manager', ph: '5200' },
      { key: 'checkouts', label: 'Checkouts started', where: 'Payment page opened, gateway dashboard', ph: '208' },
      { key: 'purchases', label: 'Purchases', where: 'Paid orders, gateway or Superprofile', ph: '93' }
    ],
    rates: [
      { key: 'load', from: 'clicks', to: 'views' },
      { key: 'page', from: 'views', to: 'checkouts' },
      { key: 'pay', from: 'checkouts', to: 'purchases' }
    ],
    overall: { from: 'views', to: 'purchases', bench: 'overall' }
  },
  page: {
    id: 'page', name: 'Product page to sale',
    sub: 'No ads, just the page and the checkout',
    where: 'Page views from your site or Superprofile. Checkouts and payments from the gateway.',
    stages: [
      { key: 'views', label: 'Page views', where: 'Visitors to the product page', ph: '5200' },
      { key: 'checkouts', label: 'Checkouts started', where: 'Payment page opened', ph: '208' },
      { key: 'purchases', label: 'Purchases', where: 'Paid orders', ph: '93' }
    ],
    rates: [
      { key: 'page', from: 'views', to: 'checkouts' },
      { key: 'pay', from: 'checkouts', to: 'purchases' }
    ],
    overall: { from: 'views', to: 'purchases', bench: 'overall' }
  }
};

/* Diagnosis library.
   `weak` is the exact set of steps that are below the healthy line. Every combination
   is covered, so the tool always produces a read rather than a bare list of rates.
   Rules are tried in order and the first matching set wins. */
var RULES = [
  {
    id: 'arrival', weak: ['load'],
    title: 'The ad and the page are saying different things',
    read: 'Clicks are not reaching the page, and the people who do arrive buy at a normal rate. The money is going missing in the handoff between the ad and the page. It is not the offer.',
    causes: [
      { t: 'A slow first screen on mobile. A hero video, a big image, or three fonts doing nothing.',
        c: 'Open the page on 4G with the cache cleared. If the first screen is not readable in 3 seconds, that is the leak.' },
      { t: 'The ad promises one thing, the page opens with another.',
        c: 'Read your ad\'s first line, then the page\'s first line. If they are not saying the same thing, people leave.' },
      { t: 'Tracking, not people. If the page does not fire the pixel or analytics on load, real visitors look lost.',
        c: 'Compare landing page views in Ads Manager with sessions in your analytics for the same day. A big gap with sales still coming in is a tracking gap, not a traffic gap.' },
      { t: 'A redirect in the middle. A link shortener, a UTM wrapper, or a link-in-bio hop.',
        c: 'Count the hops from the ad destination to the page. One is fine. Three is losing people.' },
      { t: 'The Instagram in-app browser breaking the page.',
        c: 'Tap the ad from inside the Instagram app itself, not from Chrome.' }
    ],
    fixes: [
      'Cut the first screen down to a headline, one line of proof, and the buy button. Nothing else above the fold.',
      'Put the ad\'s exact promise in the page headline, word for word.',
      'Point the ad at the page directly. Remove the shortener and any intermediate redirect.',
      'Compress the hero image under 200 KB, and drop the hero video on mobile.'
    ]
  },
  {
    id: 'offer', weak: ['page'],
    title: 'They arrive, read, and leave: the offer is not landing',
    read: 'Traffic reaches the page at a normal rate, and the people who start paying mostly finish. The break is between reading and deciding. Either the price looks wrong for the proof on the page, or what they get is not clear enough to act on.',
    causes: [
      { t: 'The price is the first thing they meet, before any value.',
        c: 'Open the page as a stranger. Is the first screen about what they get, or about the price?' },
      { t: 'No proof above the fold. No buyer count, no testimonial, no before and after.',
        c: 'Screenshot the first screen on a phone. Can a stranger see one reason to believe you without scrolling?' },
      { t: 'The deliverable is vague. How many files, what format, how do they get access.',
        c: 'Read the page looking only for the answer to "what exactly do I get". If you have to hunt, rewrite that line.' },
      { t: 'The buy button is buried. Several scrolls down, no sticky bar on mobile.',
        c: 'Count the scrolls to the first buy button on a phone. More than one is a problem.' },
      { t: 'Cold traffic asked for the full price with no warm-up.',
        c: 'Check whether this ad set is broad or retargeting. Broad traffic needs more proof before the price.' }
    ],
    fixes: [
      'Rewrite the first screen: what it is, who it is for, what they get, and the buy button. Price comes after one line of proof.',
      'Add one concrete proof line: a buyer count, or three short testimonials with names.',
      'State the deliverable in one line: "8 PDFs, 240 pages, instant download".',
      'Put a sticky buy bar on mobile, and add a price anchor: worth X, yours for 299.'
    ]
  },
  {
    id: 'payment', weak: ['pay'],
    title: 'They start paying and do not finish: friction at the last screen',
    read: 'The page converts normally, then people drop between the pay screen and the money. That is almost never an offer problem. It is the gateway, the payment options, or trust at the last second.',
    causes: [
      { t: 'Gateway failures. UPI succeeds about 90-95% of the time in India, cards 85-90%. A weak route or a struggling bank page drags you under that.',
        c: 'Open your Razorpay or Cashfree dashboard and read the payment success rate for the last 30 days. Below 85% is your leak, and no page change fixes it.' },
      { t: 'No UPI intent flow, so paying means a redirect, an app switch, and re-entering the amount.',
        c: 'Pay 1 rupee on your own phone. Count the taps and the app switches. More than two switches loses people.' },
      { t: 'The amount changes at the last screen. GST, a convenience fee, or a currency surprise.',
        c: 'Check whether the total on the pay screen matches the price on the page.' },
      { t: 'Nobody wants to put a card into a page they met ten seconds ago.',
        c: 'Look at the pay screen as a stranger. Is there a refund line, a support contact, and a real name behind the product?' },
      { t: 'The in-app browser breaks the return from the bank, so the payment lands but the page never confirms it.',
        c: 'Complete one payment inside the Instagram in-app browser. If the money is taken and the thank-you page never shows, that is it.' }
    ],
    fixes: [
      'Turn on UPI intent and wallets in the gateway. UPI is how most of your buyers will pay.',
      'Read the 30-day success rate. If it is under 85%, ask the gateway for a better route before touching the page.',
      'Put a refund line and a support contact right next to the buy button.',
      'Send a payment link to everyone who started a checkout and did not finish, within an hour.'
    ]
  },
  {
    id: 'arrival_offer', weak: ['load', 'page'],
    title: 'The wrong people are arriving, and the page is not holding the ones who do',
    read: 'Both the arrival step and the page step are weak. When those two fail together it is usually one problem, not two: the creative is pulling in people who were never going to buy, so they leave on the way in or leave on the first screen.',
    causes: [
      { t: 'Broad targeting with a specific product. Everyone sees the ad, few are the buyer.',
        c: 'Open the ad set and read the audience. Does it name the buyer (working professionals, final-year students) or is it broad?' },
      { t: 'The hook is curiosity bait, so it pulls clicks from people with no need.',
        c: 'Read the comments on the ad. Are people asking the price, or asking what it even is?' },
      { t: 'The promise is bigger than the product, so the page cannot keep it.',
        c: 'Put the ad\'s claim next to the page\'s first line. If the page has to soften it, the ad is overselling.' },
      { t: 'Two separate faults stacked: a slow page and a page that does not match the ad.',
        c: 'Fix the load time first, then re-measure before rewriting the copy.' }
    ],
    fixes: [
      'Narrow the ad set to the buyer. One clear audience beats a broad one at this price.',
      'Rewrite the hook to name the buyer in the first three words.',
      'Fix page load before touching the copy, then re-measure with fresh numbers.',
      'Run the same creative to two audiences for a week and keep the one that reaches checkout.'
    ]
  },
  {
    id: 'offer_trust', weak: ['page', 'pay'],
    title: 'They arrive and do not believe the offer',
    read: 'People reach the page and stop before starting a checkout, and the few who start it do not finish paying. Weak on both sides of the price is a belief problem, not a traffic problem. They do not trust the product enough to pay, and not the checkout enough to complete.',
    causes: [
      { t: 'No proof anywhere: no buyers, no testimonials, no samples.',
        c: 'Count the proof elements on the page. If it is zero, that is the answer.' },
      { t: 'The price sits above what this audience pays in this category, with nothing to justify the jump.',
        c: 'Look at three competitors at the same price. Do they show more, or the same?' },
      { t: 'An unknown brand asking for card details.',
        c: 'Is there a face, a name, a support contact, and a refund line on the page?' },
      { t: 'The checkout looks different from the page: different colours, a redirect, a third-party domain.',
        c: 'Screenshot the page and the pay screen side by side. If they look like two different businesses, that is it.' }
    ],
    fixes: [
      'Add proof before the price: a buyer count, three testimonials, one sample page from the product.',
      'Add a refund line and a support contact next to the buy button.',
      'Keep the checkout on the same domain and the same colours as the page.',
      'If the price is right, do not discount. Add proof instead.'
    ]
  },
  {
    id: 'two_leaks', weak: ['load', 'pay'],
    title: 'Two separate leaks: they do not arrive, and they do not finish paying',
    read: 'The middle of the funnel is healthy. You are losing people on the way in, and again at the payment screen. These are two different fixes, and neither one is about the offer.',
    causes: [
      { t: 'Page load or a redirect losing clicks on the way in.',
        c: 'Open the page on 4G and time the first screen.' },
      { t: 'Gateway failures or a clunky UPI flow losing payments at the end.',
        c: 'Read the 30-day success rate in the gateway dashboard.' },
      { t: 'One cause can produce both: a slow or broken page can also break the payment return.',
        c: 'Test the full journey on one phone, from ad tap to thank-you page.' }
    ],
    fixes: [
      'Fix the arrival step first. It is cheaper and it feeds everything downstream.',
      'Then test one payment end to end on your own phone and read the gateway success rate.',
      'Re-measure after both, one at a time, so you know which one worked.'
    ]
  },
  {
    id: 'all_weak', weak: ['load', 'page', 'pay'],
    title: 'The funnel is weak in more than one place',
    read: 'Every step is under the healthy line. Do not rebuild everything at once. Fix the biggest rupee leak, leave it a week, then re-measure. The numbers change after every fix, and the next biggest leak is often not the one you expected.',
    causes: [
      { t: 'The page was never built for paid traffic. It reads like a product description, not a sales page.',
        c: 'Open the page on a phone. Is there a promise, proof, and a buy button in the first two screens?' },
      { t: 'The audience and the offer do not match.',
        c: 'Read the ad, then the page, then the price. Do they describe the same person?' },
      { t: 'The checkout was never tested on a phone.',
        c: 'Buy your own product for 1 rupee from your phone, once a week.' }
    ],
    fixes: [
      'Fix the step with the largest rupee loss first, and only that one.',
      'Re-measure after a week with fresh numbers before changing anything else.',
      'Save a reading each week so you can see whether the fix worked.'
    ]
  },
  {
    id: 'drift', weak: [],
    title: 'Every step is a little under par, and no single step is broken',
    read: 'Nothing here is badly broken. Each step is only slightly below the healthy line, but small losses multiply, so the whole funnel ends up under par. That pattern is usually the audience or the price, not one broken page. Rewriting the page alone will not move it much.',
    causes: [
      { t: 'The audience is close to the buyer but not the buyer. Broad targeting gives you a lot of almost-right people, and almost-right people do not pay.',
        c: 'Look at who is commenting and who is buying. If the two are different people, the targeting is the leak.' },
      { t: 'The price sits just above what this audience pays without thinking.',
        c: 'Ask what the same buyer spent on the last thing like this. If the answer is under your price, that is the gap.' },
      { t: 'The offer is generic. It works for anyone, so it is urgent for no one.',
        c: 'Read your headline. Could a competitor put their name on it and sell their product? If yes, it is too generic.' },
      { t: 'The average sale is too low to survive the ad cost.',
        c: 'Divide your cost per purchase by your average sale. If the ratio is thin, the funnel is not the problem, the price is.' }
    ],
    fixes: [
      'Narrow the audience to one buyer, and say who it is for in the first three words of the ad.',
      'Add an order bump so the average sale rises without touching the funnel.',
      'Make the offer specific to one outcome, not useful to everyone.',
      'Fix one step at a time and re-measure. Small gains on every step is a slower road than one real gain.'
    ]
  },
  {
    id: 'audience', weak: [],
    title: 'Nothing is broken except who you are selling to',
    read: 'Every step is inside the healthy band and the whole funnel still converts below par. That is the signature of the wrong audience, not a broken page. Fixing the page will not move this.',
    causes: [
      { t: 'Broad targeting with a specific product.',
        c: 'What share of the people seeing this ad are the actual buyer? If you cannot answer that, that is the leak.' },
      { t: 'The creative attracts people who want it free.',
        c: 'Read the comments. Price questions are good. "Send free" and "DM" are not your buyer.' },
      { t: 'The campaign is optimising for the wrong event.',
        c: 'Check the campaign objective and the optimisation event. Landing page views and clicks will never find buyers.' },
      { t: 'The price is above what this audience pays in this category.',
        c: 'Compare with three products this audience already buys.' }
    ],
    fixes: [
      'Narrow the audience to the buyer, and put a qualifying line in the first frame of the ad.',
      'Optimise for purchase, not for clicks or landing page views.',
      'Test a cheaper entry price on the same traffic before changing the product.'
    ]
  },
  {
    id: 'healthy', weak: [],
    title: 'No leak worth chasing',
    read: 'Every step is at or above the healthy line, and the whole funnel converts where it should. There is no leak here to fix. Your constraint is volume or price, not conversion.',
    causes: [
      { t: 'The funnel already works, and the real limit is spend or reach.',
        c: 'Look at spend and impressions, not at conversion rates.' },
      { t: 'The average sale is the lever, not the funnel.',
        c: 'Check how many buyers take the order bump. A 50-rupee bump taken by half your buyers moves revenue more than a 1% page gain.' }
    ],
    fixes: [
      'Scale spend in small steps and watch the cost per purchase, not the conversion rate.',
      'Add or improve an order bump to raise the average sale.',
      'Save this reading so you have a baseline for the next change you make.'
    ]
  }
];

var EXAMPLES = {
  ad: { period: 'month', aov: 449, counts: { clicks: 6000, views: 5200, checkouts: 208, purchases: 93 } },
  page: { period: 'month', aov: 349, counts: { views: 5200, checkouts: 208, purchases: 93 } }
};
