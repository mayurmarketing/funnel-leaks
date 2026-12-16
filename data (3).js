/* Funnel Leaks - benchmarks and the cause library.
   No network calls and no model at runtime. Arithmetic plus the written library below. */

/* ---------- how benchmarks move ---------- */
var TEMP = {
  cold: { label: 'Cold', mult: 1, note: 'People who have never heard of you.' },
  warm: { label: 'Warm', mult: 1.35, note: 'Retargeting, email list, past buyers, followers.' }
};
var BAND = {
  low:  { label: 'under \u20B9500', mult: 1.15 },
  mid:  { label: '\u20B9500 to \u20B95,000', mult: 1 },
  high: { label: 'above \u20B95,000', mult: 0.6 }
};
function bandOf(price) {
  if (!price || price < 500) return price ? 'low' : 'mid';
  if (price <= 5000) return 'mid';
  return 'high';
}
function benchOf(rate, ctx) {
  var t = TEMP[ctx.temp] || TEMP.cold;
  var b = BAND[ctx.band] || BAND.mid;
  var m = t.mult * (rate.bandSensitive ? b.mult : 1);
  return {
    good: Math.min(0.98, rate.good * m),
    leak: Math.min(0.95, rate.leak * m),
    temp: ctx.temp, band: ctx.band
  };
}

/* ---------- the rate library ----------
   family drives which diagnosis block the read comes from.
   minDenom is the smallest denominator worth judging: below it the tool refuses to diagnose. */
var RATES = {
  ctr: {
    key: 'ctr', label: 'Click rate', short: 'impressions \u2192 clicks', family: 'traffic',
    good: 0.015, leak: 0.008, minDenom: 2000, denomLabel: 'impressions',
    source: 'Working assumption for Indian paid social on a cold audience: 1.5% link-through is healthy, under 0.8% is a creative or audience problem. Warm audiences run higher.',
    causes: [
      { t: 'The first three seconds say nothing. The hook is a logo, a brand line, or a slow intro.', c: 'Watch your own ad with the sound off and count what happens in the first 3 seconds. If it is not the buyer\'s problem, that is the leak.' },
      { t: 'The creative is aimed at nobody in particular, so it is aimed at nobody.', c: 'Read the ad. Does it name the buyer (working professionals, final-year students, shop owners)?' },
      { t: 'Too many creatives in one ad set, so nothing gets enough delivery to learn.', c: 'Count the ads in the ad set. More than 4 on a small budget means none of them learn.' },
      { t: 'It looks like an ad. Stock photos, a border, a discount sticker.', c: 'Put your ad next to a friend\'s organic post. Does yours look like the ad in the pair?' }
    ],
    fixes: [
      'Test 3 hooks against one audience, not 10 ads at once. Keep the one with the highest click rate after 1,000 impressions.',
      'Name the buyer in the first three words.',
      'Kill any creative under 0.8% click rate once it has 1,000 impressions. Do not wait for the week to end.',
      'Shoot the creative the way the feed looks: vertical, natural light, no borders.'
    ]
  },
  load: {
    key: 'load', label: 'Clicks that reach the page', short: 'click \u2192 page', family: 'arrival',
    good: 0.85, leak: 0.70, minDenom: 100, denomLabel: 'clicks',
    source: 'LeadEnforce, "Click-to-Landing Page Drop-Off" (2025): a 5-15% drop is normal, 15-20% means room to improve, over 20% is urgent.',
    causes: [
      { t: 'A slow first screen on mobile. A hero video, a big image, three fonts.', c: 'Open the page on 4G with the cache cleared. If the first screen is not readable in 3 seconds, that is it.' },
      { t: 'The ad promises one thing and the page opens with another.', c: 'Read the ad\'s first line, then the page\'s first line. If they differ, people leave.' },
      { t: 'Tracking, not people. The page does not fire the pixel on load, so real visitors look lost.', c: 'Compare landing page views in Ads Manager with sessions in analytics for the same day.' },
      { t: 'A redirect in the middle: a link shortener, a UTM wrapper, a link-in-bio hop.', c: 'Count the hops from the ad destination to the page.' }
    ],
    fixes: [
      'Compress the hero image under 200 KB and drop the hero video on mobile.',
      'Put the ad\'s exact promise in the page headline, word for word.',
      'Point the ad straight at the page. No shortener, no middle hop.',
      'Test the ad from inside the Instagram app, not from a browser.'
    ]
  },
  formstart: {
    key: 'formstart', label: 'Page views that start the form', short: 'page \u2192 form start', family: 'interest',
    good: 0.15, leak: 0.07, minDenom: 100, denomLabel: 'page views', bandSensitive: true,
    source: 'Working assumption for Indian lead-gen landing pages: 1 in 7 visitors starting the form is healthy, under 1 in 14 means the page is not selling the next step.',
    causes: [
      { t: 'The form is below the fold or behind a button that says something vague.', c: 'Open the page on a phone. Can you see the first field without scrolling?' },
      { t: 'Too many fields before any value is shown.', c: 'Count the fields. Above 4 on a cold audience is friction you are paying for.' },
      { t: 'No reason to act now. Nothing is at stake in not filling it.', c: 'Read the page for a reason to act today. If there is none, add one that is true.' },
      { t: 'The offer is a mystery. "Enquire now" does not say what happens next.', c: 'Does the page say what they get and what happens after they submit?' }
    ],
    fixes: [
      'Move the form above the fold on mobile, and label the button with the outcome ("Get my plan"), not the action.',
      'Cut the form to name, phone, and one qualifying question.',
      'Say what happens next in one line: "We call within 30 minutes."',
      'Add one proof element next to the form: a count, a testimonial, a face.'
    ]
  },
  lead: {
    key: 'lead', label: 'Form starts that become leads', short: 'form start \u2192 lead', family: 'intent',
    good: 0.60, leak: 0.40, minDenom: 30, denomLabel: 'form starts',
    source: 'Working assumption: 3 in 5 people who start a short Indian lead form finish it. Below 2 in 5 is form friction, not intent.',
    causes: [
      { t: 'OTP or verification friction. The code does not arrive, or arrives late.', c: 'Fill your own form with a fresh number and time the OTP.' },
      { t: 'A field that makes people stop: company, budget, or a dropdown with 40 options.', c: 'Look at where people stop. Remove the field that asks for effort without payoff.' },
      { t: 'The submit button does not confirm, so people press it twice and give up.', c: 'Submit your own form and watch what happens in the next 5 seconds.' },
      { t: 'The form asks for something people are not ready to give on a first touch.', c: 'Read your fields. Would you give that to a stranger who has not earned it?' }
    ],
    fixes: [
      'Drop OTP for a callback instead. Verify by calling, not by code.',
      'Remove every field that is not used by the sales team in the first 5 minutes.',
      'Show a clear thank-you state with what happens next.',
      'Test the form on your own phone once a week, with a number you have never used.'
    ]
  },
  qual: {
    key: 'qual', label: 'Leads that qualify', short: 'lead \u2192 qualified', family: 'quality',
    good: 0.45, leak: 0.22, minDenom: 30, denomLabel: 'leads',
    source: 'Working assumption: under a quarter of leads qualifying means the ad is buying the wrong person, not that the sales team is lazy.',
    causes: [
      { t: 'No qualifying question, so everyone who clicks becomes a "lead".', c: 'Count how many questions on the form or call actually screen for fit.' },
      { t: 'Broad targeting with a specific offer.', c: 'Open the ad set. Does it name the buyer, or is it broad?' },
      { t: 'The hook attracts freebie seekers: "free", "cheapest", "anyone can".', c: 'Read the comments. Price questions are good, "send details" is not your buyer.' },
      { t: 'Sales marks everything junk because response is slow.', c: 'Time from lead to first call attempt. Over an hour and quality collapses.' }
    ],
    fixes: [
      'Add one qualifying question to the form that a non-buyer cannot answer.',
      'Rewrite the hook to name the buyer and the outcome.',
      'Call every new lead within 15 minutes for a week and watch the qualified rate move.',
      'Stop counting raw leads as the number. Count qualified leads.'
    ]
  }
};

RATES.booked = {
  key: 'booked', label: 'Qualified leads that book a call', short: 'qualified \u2192 booked', family: 'interest',
  good: 0.40, leak: 0.18, minDenom: 20, denomLabel: 'qualified leads', bandSensitive: true,
  source: 'Working assumption for Indian high-ticket services: 2 in 5 qualified leads booking a slot is healthy, under 1 in 5 is a friction problem, not a demand problem.',
  causes: [
    { t: 'There is no calendar on the page, only "we will call you".', c: 'Can a lead pick a time without a human replying? If not, you lose the ones who decide at 11 pm.' },
    { t: 'The calling window does not match the buyer. Calls at 11 am to people at work.', c: 'Look at when your buyers actually answer. Offer those slots.' },
    { t: 'No WhatsApp follow-up. In India the call is second, the WhatsApp is first.', c: 'Check whether a booked-but-unconfirmed lead gets a WhatsApp within 5 minutes.' },
    { t: 'First response is slow. The lead books elsewhere while waiting.', c: 'Measure minutes from lead to first contact attempt.' }
  ],
  fixes: [
    'Put a booking calendar on the thank-you screen, not a promise of a callback.',
    'Send a WhatsApp confirmation within 5 minutes with the time and a reschedule link.',
    'Offer evening slots, and a slot within the next 24 hours.',
    'Call within 15 minutes of a form fill for a week and compare the booking rate.'
  ]
};

RATES.shown = {
  key: 'shown', label: 'Booked calls that show up', short: 'booked \u2192 shown', family: 'show',
  good: 0.70, leak: 0.45, minDenom: 20, denomLabel: 'booked calls', bandSensitive: true,
  source: 'Working assumption: 7 in 10 booked calls showing up is healthy in India with reminders, under 5 in 10 means the booking was never real.',
  causes: [
    { t: 'No reminders. One confirmation at booking is not a reminder.', c: 'Count how many messages a lead gets between booking and the call. Fewer than two is the leak.' },
    { t: 'The call is too far out. Anything past 48 hours leaks.', c: 'Look at the average gap between booking and call.' },
    { t: 'Nobody human confirmed it. A calendar invite is not a commitment.', c: 'Does a person send one message before the call?' },
    { t: 'No-shows are never rebooked, so one no-show becomes a lost lead.', c: 'Check whether there is a same-day rebook message after a no-show.' }
  ],
  fixes: [
    'Two reminders: 24 hours before, and 1 hour before, both on WhatsApp.',
    'Call within the same day wherever possible. Same-day shows far better than next-week.',
    'Add a human confirmation message the day before.',
    'Send one rebook message to every no-show within an hour of the missed slot.'
  ]
};

RATES.close = {
  key: 'close', label: 'Shown calls that close', short: 'shown \u2192 closed', family: 'close',
  good: 0.25, leak: 0.10, minDenom: 10, denomLabel: 'shown calls', bandSensitive: true,
  source: 'Working assumption: a quarter of shown calls closing is healthy for a 5,000-50,000 rupee offer sold on a call. Above 5,000 rupees it drops, which the price band already applies.',
  causes: [
    { t: 'No offer on the call. The call ends with "I will send details".', c: 'Listen to your last 3 calls. Did each end with a specific price and a next step?' },
    { t: 'The wrong person on the call. A user without the budget.', c: 'Check whether the qualifying question screens for who pays.' },
    { t: 'No follow-up after a no-decision. Most closes happen on the second touch.', c: 'Count follow-ups after the call. Zero is the leak.' },
    { t: 'Price lands before the problem is agreed.', c: 'On your last call, at what minute did the price come up, and had they agreed the problem by then?' }
  ],
  fixes: [
    'End every call with a specific next step and a date, not "I will send details".',
    'Add a qualifying question that screens for who decides and who pays.',
    'Follow up twice in 48 hours after a no-decision, by WhatsApp and then a call.',
    'Build a 6-line call structure: their situation, the cost of it, the outcome, the proof, the price, the next step.'
  ]
};

RATES.atc = {
  key: 'atc', label: 'Product views that add to cart', short: 'view \u2192 cart', family: 'interest',
  good: 0.08, leak: 0.035, minDenom: 150, denomLabel: 'product views', bandSensitive: true,
  source: 'Working assumption, anchored on Shopify community benchmarks (2024): add-to-cart averages about 4% of sessions with 8-10% strong. Indian COD-heavy stores run higher.',
  causes: [
    { t: 'The price is clear but the value is not. No reviews, no size or fit help, no reason to pick you.', c: 'Open the product page on a phone. Count the proof elements above the price.' },
    { t: 'No COD badge. In India a large share of buyers will not pay online first.', c: 'Is "Cash on delivery available" visible before the add-to-cart button?' },
    { t: 'Weak images. One flat photo of the product on white.', c: 'Count the images. Fewer than 4, with no lifestyle shot, is the leak.' },
    { t: 'Shipping cost or delivery date only appears at checkout.', c: 'Check whether delivery time and shipping cost are on the product page.' }
  ],
  fixes: [
    'Put COD availability, delivery time and returns in one line above the button.',
    'Add 3 reviews with names and photos, and one lifestyle image.',
    'Show shipping cost on the product page, not at checkout.',
    'Test a bundle or a 2-pack to lift the cart value at the same traffic.'
  ]
};

RATES.checkout = {
  key: 'checkout', label: 'Carts that start a checkout', short: 'cart \u2192 checkout', family: 'intent',
  good: 0.55, leak: 0.32, minDenom: 50, denomLabel: 'add to carts',
  source: 'Working assumption: over half of Indian carts should reach the checkout step. Under a third means a surprise between cart and checkout.',
  causes: [
    { t: 'Shipping cost appears for the first time at checkout.', c: 'Add to cart yourself and look at what changes on the next screen.' },
    { t: 'A forced account before payment.', c: 'Is guest checkout available? If not, that is the leak.' },
    { t: 'COD disappears at checkout, or only shows for some pincodes.', c: 'Test checkout with a pincode outside a metro.' },
    { t: 'The cart page is slow, or the button does not respond on a phone.', c: 'Time the cart to checkout step on 4G.' }
  ],
  fixes: [
    'Show shipping cost on the product page and in the cart.',
    'Turn on guest checkout.',
    'Show COD availability before the address step, and a pincode checker early.',
    'Cut the cart page to a summary and one button.'
  ]
};

RATES.order = {
  key: 'order', label: 'Checkouts that become paid orders', short: 'checkout \u2192 order', family: 'payment',
  good: 0.60, leak: 0.45, minDenom: 30, denomLabel: 'checkouts',
  source: 'Working assumption, anchored on Cashfree (Aug 2025) 50-60% average checkout abandonment in India, Shopify community (2024) about 45% completion, and Razorpay (Dec 2025) 85-90% payment success, 90-95% on UPI.',
  causes: [
    { t: 'Gateway failures. UPI succeeds about 90-95% of the time in India, cards 85-90%.', c: 'Open the gateway dashboard and read the success rate for the last 30 days. Below 85% is the leak.' },
    { t: 'No UPI intent, so paying means a redirect, an app switch and re-entering the amount.', c: 'Pay 1 rupee on your own phone and count the app switches.' },
    { t: 'The amount changes at the last screen: shipping, GST, a fee.', c: 'Compare the total on the page with the total on the pay screen.' },
    { t: 'Nobody trusts a card form on a site they met ten seconds ago.', c: 'Is there a refund line, a support contact and a real name on the page?' }
  ],
  fixes: [
    'Turn on UPI intent and wallets. UPI is how most Indian buyers pay.',
    'Read the 30-day success rate. Under 85% is a gateway conversation, not a page change.',
    'Show the final total before the pay screen.',
    'Send a payment link to every abandoned checkout within an hour.'
  ]
};

RATES.rto = {
  key: 'rto', label: 'Orders returned to origin', short: 'orders \u2192 RTO', family: 'fulfilment',
  inverse: true,
  good: 0.12, leak: 0.25, minDenom: 30, denomLabel: 'orders',
  source: 'Working assumption for Indian COD ecommerce: 10-15% RTO is normal on COD-heavy stores, over 25% is where the money dies. Prepaid orders return far less.',
  causes: [
    { t: 'COD with no confirmation. Nobody checked the order was real.', c: 'Does every COD order get a WhatsApp or call confirmation before dispatch?' },
    { t: 'The wrong courier for the pincode. Serviceability is not the same as delivery.', c: 'Pull RTO by courier and by pincode for the last 30 days.' },
    { t: 'No prepaid incentive, so every order defaults to COD.', c: 'Is there a reason to pay first? A 30-rupee discount beats a 300-rupee return.' },
    { t: 'Delivery promise not met, so the buyer refuses at the door.', c: 'Compare promised delivery days with actual for the last month.' }
  ],
  fixes: [
    'Confirm every COD order on WhatsApp before dispatch. Cancellations before shipping are free; RTOs are not.',
    'Add a prepaid discount and show it at the payment step.',
    'Cut COD for pincodes with high RTO, keep prepaid open everywhere.',
    'Change courier for the worst two pincodes and re-measure in 3 weeks.'
  ]
};

RATES.play = {
  key: 'play', label: 'Page views that start the video', short: 'page \u2192 play', family: 'interest',
  good: 0.55, leak: 0.30, minDenom: 100, denomLabel: 'page views',
  source: 'Working assumption for a video sales letter with the player above the fold: over half of page views should start it.',
  causes: [
    { t: 'The video does not autoplay and the play button is below the fold.', c: 'Open the page on a phone. Is the play button visible without scrolling?' },
    { t: 'No reason to press play. No headline, no length, no promise.', c: 'Read the text above the player. Does it say what the video will answer?' },
    { t: 'Slow start. A long buffer on the first frame.', c: 'Load the page on 4G and time to the first frame.' },
    { t: 'No captions and the traffic is in a feed with the sound off.', c: 'Is there a captioned version or on-screen text?' }
  ],
  fixes: [
    'Move the player above the fold and add a one-line promise next to it.',
    'Show the length ("6 minutes") so people know the cost.',
    'Self-host or preload the first 2 seconds so the video starts instantly.',
    'Add captions and a visible headline inside the video frame.'
  ]
};

RATES.watch50 = {
  key: 'watch50', label: 'Plays that reach halfway', short: 'play \u2192 50%', family: 'interest',
  good: 0.45, leak: 0.22, minDenom: 50, denomLabel: 'plays',
  source: 'Working assumption for a 5-10 minute VSL: under a quarter reaching halfway means the first minute is not earning the second.',
  causes: [
    { t: 'The first 30 seconds are an intro, not a promise.', c: 'Watch your first 30 seconds. Is the payoff stated before the name and the logo?' },
    { t: 'No pattern break. The same pace and framing for minutes.', c: 'Count the visual changes in the first minute.' },
    { t: 'Too long for the traffic. A 12-minute video on cold Instagram traffic.', c: 'Compare length with the drop-off point. The leak is at the minute where people leave.' },
    { t: 'No reason to stay: no proof, no story, no numbers early.', c: 'Find the first concrete number in your script. If it is after minute 2, move it.' }
  ],
  fixes: [
    'Cut the intro. Open on the outcome and the buyer.',
    'Put one concrete number or proof in the first 45 seconds.',
    'Make a 90-second cut of the same script and test it against the long one.',
    'Add a chapter marker or a text overlay every 20 seconds.'
  ]
};

RATES.watch100 = {
  key: 'watch100', label: 'Halfway viewers that finish', short: '50% \u2192 100%', family: 'interest',
  good: 0.35, leak: 0.15, minDenom: 30, denomLabel: 'halfway viewers',
  source: 'Working assumption: a third of halfway viewers finishing is healthy. Below a sixth, the middle of the video is losing the people the start won.',
  causes: [
    { t: 'The middle is the pitch, not the proof.', c: 'Watch minutes 2 to 5. Is it argument or offer?' },
    { t: 'One long feature list with no story.', c: 'Count the stories in the middle. Zero is the leak.' },
    { t: 'The CTA comes only at the end, so nobody gets there.', c: 'Is there a CTA before the halfway mark?' }
  ],
  fixes: [
    'Move the offer to after the first proof, and keep proof running through the middle.',
    'Add a soft CTA at the halfway point for the people who are already sold.',
    'Cut the middle by 30%. Most VSLs lose more than they gain in the middle.'
  ]
};

RATES.cta = {
  key: 'cta', label: 'Finishers that click the CTA', short: '100% \u2192 CTA', family: 'intent',
  good: 0.12, leak: 0.04, minDenom: 20, denomLabel: 'finishers',
  source: 'Working assumption: about 1 in 8 people who finish a VSL click through. Under 1 in 25 means the close is not landing.',
  causes: [
    { t: 'No button on the page. The CTA is only spoken in the video.', c: 'Is there a visible button under the player, and a sticky one on mobile?' },
    { t: 'The price is not stated, so clicking feels like a trap.', c: 'Does the page say the price before the button?' },
    { t: 'The button label is vague: "Submit", "Learn more".', c: 'Read your button. Does it say what happens next?' }
  ],
  fixes: [
    'Put a button under the player and a sticky bar on mobile that appears after the first minute.',
    'State the price on the page. Hiding it costs more clicks than it saves.',
    'Label the button with the outcome: "Get the bundle, \u20B9299".'
  ]
};

RATES.bookingstart = {
  key: 'bookingstart', label: 'Page views that start booking', short: 'page \u2192 booking start', family: 'interest',
  good: 0.12, leak: 0.05, minDenom: 100, denomLabel: 'page views', bandSensitive: true,
  source: 'Working assumption: about 1 in 8 visitors starting a booking flow is healthy for a high-ticket call offer, under 1 in 20 is a page problem.',
  causes: [
    { t: 'No calendar visible. Only a form, and a promise of a callback.', c: 'Can someone pick a slot without talking to a human?' },
    { t: 'No price range and no duration. People do not know what they are booking.', c: 'Does the page say how long the call is and what it costs?' },
    { t: 'No proof that the call is worth an hour.', c: 'Count the proof elements above the calendar.' },
    { t: 'A long form before the calendar.', c: 'Count the fields before someone can see available slots.' }
  ],
  fixes: [
    'Embed the calendar on the page. No form first, no callback promise.',
    'State the duration and the price range next to the calendar.',
    'Add one testimonial from a call, not from the product.',
    'Cut every field before the calendar to zero.'
  ]
};

/* ---------- funnels ---------- */
var FUNNELS = {
  lead: {
    id: 'lead', name: 'Lead Gen',
    sub: 'Ads, a form, then calls. Money arrives when a call closes.',
    where: 'Ads Manager for spend, impressions, clicks and page views. Your CRM or sheet for forms, leads, calls and closes.',
    stages: [
      { key: 'spend', label: 'Ad spend', unit: 'money', where: 'Amount spent, Ads Manager' },
      { key: 'impressions', label: 'Impressions', where: 'Ads Manager', ph: '120000' },
      { key: 'clicks', label: 'Link clicks', where: 'Ads Manager', ph: '1800' },
      { key: 'pageViews', label: 'Landing page views', where: 'Ads Manager', ph: '1600' },
      { key: 'formStarts', label: 'Form starts', where: 'Page analytics or form tool', ph: '190' },
      { key: 'leads', label: 'Leads', where: 'Form submissions', ph: '150' },
      { key: 'qualified', label: 'Qualified leads', where: 'CRM or sheet', ph: '62' },
      { key: 'booked', label: 'Calls booked', where: 'Calendar or CRM', ph: '31' },
      { key: 'shown', label: 'Calls shown', where: 'CRM or call notes', ph: '21' },
      { key: 'closes', label: 'Closed deals', where: 'Payments received', ph: '6' }
    ],
    rates: ['ctr', 'load', 'formstart', 'lead', 'qual', 'booked', 'shown', 'close'],
    chain: [['impressions', 'clicks', 'ctr'], ['clicks', 'pageViews', 'load'], ['pageViews', 'formStarts', 'formstart'],
            ['formStarts', 'leads', 'lead'], ['leads', 'qualified', 'qual'], ['qualified', 'booked', 'booked'],
            ['booked', 'shown', 'shown'], ['shown', 'closes', 'close']],
    resultStage: 'closes', priceLabel: 'Price per closed deal'
  },
  ecom: {
    id: 'ecom', name: 'Ecom',
    sub: 'Ads, product page, cart, order, delivery. RTO is where Indian money dies.',
    where: 'Ads Manager for spend and clicks. Your store dashboard for carts, checkouts and orders. Logistics report for RTO.',
    stages: [
      { key: 'spend', label: 'Ad spend', unit: 'money', where: 'Amount spent, Ads Manager' },
      { key: 'impressions', label: 'Impressions', where: 'Ads Manager', ph: '300000' },
      { key: 'clicks', label: 'Link clicks', where: 'Ads Manager', ph: '4200' },
      { key: 'pageViews', label: 'Product page views', where: 'Ads Manager or store analytics', ph: '3800' },
      { key: 'carts', label: 'Add to carts', where: 'Store analytics', ph: '280' },
      { key: 'checkouts', label: 'Checkouts started', where: 'Store analytics', ph: '150' },
      { key: 'orders', label: 'Orders placed', where: 'Store dashboard', ph: '95' }
    ],
    rates: ['ctr', 'load', 'atc', 'checkout', 'order'],
    chain: [['impressions', 'clicks', 'ctr'], ['clicks', 'pageViews', 'load'], ['pageViews', 'carts', 'atc'],
            ['carts', 'checkouts', 'checkout'], ['checkouts', 'orders', 'order']],
    direct: ['rto'],
    resultStage: 'orders', priceLabel: 'Average order value'
  },
  vsl: {
    id: 'vsl', name: 'VSL',
    sub: 'Ads into a video sales letter, then a checkout.',
    where: 'Ads Manager for spend and clicks. Your video host for plays and watch depth. Store for checkouts and orders.',
    stages: [
      { key: 'spend', label: 'Ad spend', unit: 'money', where: 'Amount spent, Ads Manager' },
      { key: 'impressions', label: 'Impressions', where: 'Ads Manager', ph: '200000' },
      { key: 'clicks', label: 'Link clicks', where: 'Ads Manager', ph: '2600' },
      { key: 'pageViews', label: 'Page views', where: 'Page analytics', ph: '2300' },
      { key: 'plays', label: 'Video plays', where: 'Video host or player analytics', ph: '1200' },
      { key: 'watch50', label: 'Reached 50%', where: 'Player analytics', ph: '520' },
      { key: 'watch100', label: 'Reached 100%', where: 'Player analytics', ph: '190' },
      { key: 'ctaClicks', label: 'CTA clicks', where: 'Button clicks or UTM on checkout', ph: '24' },
      { key: 'checkouts', label: 'Checkouts started', where: 'Store analytics', ph: '11' },
      { key: 'orders', label: 'Orders placed', where: 'Store dashboard', ph: '7' }
    ],
    rates: ['ctr', 'load', 'play', 'watch50', 'watch100', 'cta', 'checkout', 'order'],
    chain: [['impressions', 'clicks', 'ctr'], ['clicks', 'pageViews', 'load'], ['pageViews', 'plays', 'play'],
            ['plays', 'watch50', 'watch50'], ['watch50', 'watch100', 'watch100'], ['watch100', 'ctaClicks', 'cta'],
            ['ctaClicks', 'checkouts', 'checkout'], ['checkouts', 'orders', 'order']],
    resultStage: 'orders', priceLabel: 'Price per order'
  },
  call: {
    id: 'call', name: 'Call Booking',
    sub: 'Ads to a booking calendar, then a call. No-shows are usually the biggest leak.',
    where: 'Ads Manager for spend and clicks. Your booking tool for slots booked. CRM for shows and closes.',
    stages: [
      { key: 'spend', label: 'Ad spend', unit: 'money', where: 'Amount spent, Ads Manager' },
      { key: 'impressions', label: 'Impressions', where: 'Ads Manager', ph: '150000' },
      { key: 'clicks', label: 'Link clicks', where: 'Ads Manager', ph: '2200' },
      { key: 'pageViews', label: 'Landing page views', where: 'Ads Manager', ph: '1950' },
      { key: 'bookingStarts', label: 'Booking starts', where: 'Booking tool', ph: '220' },
      { key: 'bookings', label: 'Bookings confirmed', where: 'Calendar', ph: '120' },
      { key: 'shows', label: 'Calls shown', where: 'Call notes', ph: '66' },
      { key: 'closes', label: 'Closed deals', where: 'Payments received', ph: '14' }
    ],
    rates: ['ctr', 'load', 'bookingstart', 'booked', 'shown', 'close'],
    chain: [['impressions', 'clicks', 'ctr'], ['clicks', 'pageViews', 'load'], ['pageViews', 'bookingStarts', 'bookingstart'],
            ['bookingStarts', 'bookings', 'booked'], ['bookings', 'shows', 'shown'], ['shows', 'closes', 'close']],
    resultStage: 'closes', priceLabel: 'Price per closed deal'
  }
};

/* ---------- diagnosis blocks, keyed by the family of the biggest leak ---------- */
var FAMILIES = {
  traffic: {
    title: 'The ad is not earning the click',
    read: 'People see the ad and do not click. Nothing downstream is broken yet, because almost nobody arrives. This is a creative and audience problem, and it is the cheapest leak to fix because it sits before everything you pay for.',
    extra: []
  },
  arrival: {
    title: 'The ad and the page are saying different things',
    read: 'People click and do not reach the page, or reach it and find something other than what they clicked on. The offer downstream is not the problem yet.',
    extra: []
  },
  interest: {
    title: 'They arrive, they look, they do not act',
    read: 'Traffic gets to the decision point at a normal rate and stops there. Either the value is not clear enough at the moment of deciding, or the price looks wrong for the proof on the page.',
    extra: []
  },
  intent: {
    title: 'They start, and then they stall',
    read: 'People take the first step and do not finish it. That is friction, not persuasion. Something between the first click and the submit is costing you people who had already decided.',
    extra: []
  },
  quality: {
    title: 'You are buying the wrong people',
    read: 'The volume is there and the fit is not. Money is being spent on leads who were never going to buy, which shows up as a weak rate here and a weak close later.',
    extra: []
  },
  payment: {
    title: 'They reach the pay screen and do not finish',
    read: 'Your page did its job and the money did not move. That is almost never an offer problem. It is the gateway, the payment options, or trust at the last second.',
    extra: []
  },
  fulfilment: {
    title: 'The orders come back',
    read: 'You are paying to acquire orders that do not turn into delivered revenue. In Indian COD ecommerce this is usually the largest single leak, and no page change fixes it.',
    extra: []
  },
  show: {
    title: 'The bookings are not turning into conversations',
    read: 'People book and do not show. The traffic and the offer were good enough to get a slot in the calendar, then the appointment leaked. This is a follow-up problem, not an ad problem.',
    extra: []
  },
  close: {
    title: 'The calls happen and do not close',
    read: 'The funnel is delivering conversations and the conversation is not converting. Everything before this step is working, which is why fixing the sales call is the highest-value change available.',
    extra: []
  }
};

/* ---------- cross-step patterns. First match wins. ---------- */
var PATTERNS = [
  {
    id: 'no-data',
    when: function (x) { return x.judged < 2; },
    title: 'Not enough data to call it yet',
    read: 'Every step is below the amount of traffic worth judging. A rate off a handful of events is noise, and acting on noise is how funnels get broken. Put in more days of data before reading anything here.',
    causes: [
      { t: 'The sample is too small to separate a bad step from a bad day.', c: 'Look at the "needs more" lines under the numbers. That is exactly how much more traffic each step needs.' },
      { t: 'The period is too short for the money spent.', c: 'A day of data at this budget cannot judge anything below the click. Pull a month.' }
    ],
    fixes: [
      'Leave it running and come back with a month of numbers.',
      'Save this reading now so the next one has something to compare against.',
      'Do not change the page or the creative yet. You will not know which change worked.'
    ]
  },
  {
    id: 'underwater',
    when: function (x) { return x.nLeaks > 0 && x.profit < 0 && x.profit + x.upper < 0; },
    title: 'The leaks are real, and fixing them does not save this',
    read: 'Even with every step at the healthy line this funnel still loses money. So the leak ranking below is worth doing, but it is not the reason you are underwater. The price, the margin, or what you pay per click is. Fix the unit economics first, then come back to the funnel.',
    causes: [
      { t: 'The price is below what this traffic costs to buy. Break-even ROAS is 1 divided by your margin.', c: 'Compare your ROAS with the break-even figure on the money strip. If ROAS is under it, no conversion fix saves this.' },
      { t: 'The margin you entered is not the real margin. Ads, GST, shipping and returns all sit inside it.', c: 'Recalculate margin as (price minus every variable cost) divided by price. Most people overstate it by 10-15 points.' },
      { t: 'The average order is too small for the cost per click in this category.', c: 'Divide cost per click by your conversion rate to get cost per order. If that is near the price, the math cannot work.' },
      { t: 'Returns are eating the revenue after the sale.', c: 'Check RTO and refunds against the money strip. A 22% RTO on COD halves the value of every third order.' }
    ],
    fixes: [
      'Raise the price or add a bundle before touching the funnel. A 20% price rise beats a 20% conversion gain because it costs nothing.',
      'Cut the cost per click: narrow the audience, kill the weakest creatives, test a cheaper placement.',
      'Add an order bump or a higher tier so the average order rises without more traffic.',
      'Recalculate the margin honestly, then re-run these numbers with the real figure.'
    ]
  },
  {
    id: 'economics',
    when: function (x) { return x.nLeaks === 0 && x.profit < 0 && x.judged >= 2; },
    title: 'Nothing is leaking except the economics',
    read: 'Every step is inside the healthy band and you are still losing money. The funnel is not the problem. The price, the margin or the cost per click is.',
    causes: [
      { t: 'Break-even ROAS is above what this traffic can produce at this price.', c: 'Compare ROAS with break-even on the money strip.' },
      { t: 'The margin is thinner than you think once returns and ad costs land.', c: 'Rebuild the margin from the actual invoice, not from memory.' },
      { t: 'The average order is too small for the category cost per click.', c: 'Cost per order against price. If they are close, the price is the lever.' }
    ],
    fixes: [
      'Raise the price or the average order, not the traffic.',
      'Cut the weakest ad sets and move the budget to the one with the lowest cost per purchase.',
      'Add a bump or a second tier to lift the average order.'
    ]
  },
  {
    id: 'healthy',
    when: function (x) { return x.nLeaks === 0 && x.profit >= 0 && x.judged >= 2; },
    title: 'No leak worth chasing',
    read: 'Every step is at or above the healthy line and the unit economics work. There is nothing to fix here. Your constraint is volume or price, not conversion.',
    causes: [
      { t: 'You are looking at a funnel that already works. The limit is spend or reach.', c: 'Look at spend and impressions, not conversion rates.' },
      { t: 'The average order is the lever, not the funnel.', c: 'Check how many buyers take the bump. Half your buyers taking a 50-rupee bump beats a 1-point page gain.' }
    ],
    fixes: [
      'Scale spend in small steps and watch cost per purchase, not the conversion rate.',
      'Add or improve an order bump to raise the average sale.',
      'Save this reading as the baseline for the next change you make.'
    ]
  },
  {
    id: 'promise',
    when: function (x) { return x.s.ctr === 'good' && x.s.load && x.s.load !== 'good'; },
    title: 'The ad promises one thing and the page another',
    read: 'The ad is earning the click and the page is losing it. People were interested enough to tap and then did not find what they tapped for. Fix the handoff before touching the offer.'
  },
  {
    id: 'weak-end',
    when: function (x) { return x.s.order && x.s.order !== 'good' && x.s.rto === 'leak'; },
    title: 'You are buying orders that come back',
    read: 'Payments are failing at the same time as returns are high. Some of what looks like a checkout problem is really a buyer-quality problem: people who were never going to keep the order also do not complete payment cleanly.'
  },
  {
    id: 'call-problem',
    when: function (x) { return (x.s.shown === 'leak' || x.s.close === 'leak') && x.s.load === 'good' && x.s.ctr === 'good'; },
    title: 'The traffic is fine, the call is the leak',
    read: 'Clicks and page views are healthy, so the ad is doing its job. The money is being lost after the booking: either people do not show, or they show and do not buy.'
  },
  {
    id: 'drift',
    when: function (x) {
      var vals = Object.keys(x.s).map(function (k) { return x.s[k]; }).filter(function (v) { return v !== 'unknown' && v !== 'none'; });
      var watch = vals.filter(function (v) { return v === 'watch'; }).length;
      var leak = vals.filter(function (v) { return v === 'leak'; }).length;
      return x.judged >= 3 && leak === 0 && watch >= 2 && x.profit < 0;
    },
    title: 'Every step is a little under par, and together that is the loss',
    read: 'No single step is broken. Each is slightly below the healthy line, and small gaps multiply: five steps each 10% short is a funnel 40% short. That pattern is usually the offer or the audience, not one broken page.',
    causes: [
      { t: 'The offer is generic, so it is urgent for nobody and every step pays a small tax.', c: 'Read your headline. Could a competitor put their name on it? If yes, it is too generic.' },
      { t: 'The audience is close to the buyer but not the buyer.', c: 'Compare who comments with who buys. If they are different people, that is the leak.' },
      { t: 'The price sits just above what this audience pays without thinking.', c: 'Ask what this buyer spent on the last thing like this. Under your price is the gap.' },
      { t: 'Nobody has tested one variable at a time, so every step carries an old guess.', c: 'Look at the date of the last change to the page and the creative. If it is months old, that is it.' }
    ],
    fixes: [
      'Pick the one step with the largest rupee value and fix only that, for a week.',
      'Rewrite the promise around one buyer and one outcome.',
      'Test a lower entry price on the same traffic before changing the product.',
      'Add an order bump or a higher tier so the average order rises without more traffic.'
    ]
  },
  {
    id: 'top-leak',
    when: function () { return true; },
    title: null,
    read: null
  }
];

var EXAMPLES = {
  lead: { temp: 'cold', period: 'month', price: 24000, margin: 70, counts: { spend: 30000, impressions: 120000, clicks: 1800, pageViews: 1600, formStarts: 190, leads: 150, qualified: 62, booked: 31, shown: 21, closes: 6 } },
  ecom: { temp: 'cold', period: 'month', price: 899, margin: 45, codShare: 60, refundPct: 3, counts: { spend: 45000, impressions: 300000, clicks: 4200, pageViews: 3800, carts: 280, checkouts: 150, orders: 95 }, direct: { rto: 22 } },
  vsl: { temp: 'cold', period: 'month', price: 1499, margin: 80, counts: { spend: 20000, impressions: 200000, clicks: 2600, pageViews: 2300, plays: 1200, watch50: 520, watch100: 190, ctaClicks: 24, checkouts: 11, orders: 7 } },
  call: { temp: 'cold', period: 'month', price: 45000, margin: 75, counts: { spend: 40000, impressions: 150000, clicks: 2200, pageViews: 1950, bookingStarts: 220, bookings: 120, shows: 66, closes: 14 } }
};
