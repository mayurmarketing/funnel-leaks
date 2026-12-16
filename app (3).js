/* Funnel Leaks - engine and screens. No network calls. */
(function () {
  'use strict';
  var KEY = 'funnelLeaks.v2';
  var PERIODS = { day: { label: 'Day', mult: 30 }, week: { label: 'Week', mult: 4.345 }, month: { label: 'Month', mult: 1 } };
  var S = null, demo = /[?&]demo=1/.test(location.search);

  function blank() {
    return { v: 2, funnel: 'lead', temp: 'cold', period: 'month', price: '', margin: '',
      codShare: 60, refundPct: 0, counts: {}, direct: {}, bench: {}, log: [] };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY); if (!raw) return blank();
      var s = JSON.parse(raw), b = blank();
      for (var k in b) if (!(k in s)) s[k] = b[k];
      s.counts = s.counts || {}; s.direct = s.direct || {}; s.bench = s.bench || {}; s.log = s.log || [];
      return s;
    } catch (e) { return blank(); }
  }
  function save() { if (demo) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
  function money(n) {
    n = Math.round(n); var neg = n < 0; n = Math.abs(n);
    if (n >= 10000000) n = Math.round(n / 100000) * 100000;
    else if (n >= 100000) n = Math.round(n / 1000) * 1000;
    else if (n >= 10000) n = Math.round(n / 100) * 100;
    else if (n >= 1000) n = Math.round(n / 10) * 10;
    return (neg ? '\u2212\u20B9' : '\u20B9') + n.toLocaleString('en-IN');
  }
  function pct(x, d) {
    if (x == null || !isFinite(x)) return '-';
    var v = x * 100;
    if (v >= 100) return Math.round(v) + '%';
    return (v >= 10 ? v.toFixed(0) : v.toFixed(d == null ? 1 : d)) + '%';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function today() { return new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function inr(n) { return Math.round(n).toLocaleString('en-IN'); }

  function benchFor(key) {
    var r = RATES[key], o = (S.bench || {})[key] || {}, base = benchOf(r, { temp: S.temp, band: bandOf(num(S.price)) });
    return { id: key, good: o.good != null ? o.good : base.good, leak: o.leak != null ? o.leak : base.leak, edited: o.good != null || o.leak != null, base: base };
  }
  function statusOf(rate, b) { if (rate == null) return 'none'; return rate >= b.good ? 'good' : (rate >= b.leak ? 'watch' : 'leak'); }

  /* ---------- engine ---------- */
  function analyze() {
    var f = FUNNELS[S.funnel], mult = PERIODS[S.period].mult, price = num(S.price), margin = num(S.margin) / 100;
    var c = S.counts || {}, rates = [], byKey = {};

    f.chain.forEach(function (row, i) {
      var from = row[0], to = row[1], key = row[2], def = RATES[key];
      var up = num(c[from]), down = num(c[to]);
      var b = benchFor(key);
      var rate = up > 0 ? down / up : null;
      var enough = up >= def.minDenom && rate != null;
      var o = { key: key, def: def, from: from, to: to, up: up, down: down, rate: rate, bench: b,
        status: enough ? statusOf(rate, b) : 'unknown', enough: enough, idx: i, value: 0, extra: 0, needed: Math.max(0, def.minDenom - up) };
      rates.push(o); byKey[key] = o;
    });

    /* direct percentages (RTO) */
    var directRates = [];
    (f.direct || []).forEach(function (key) {
      var def = RATES[key], v = num(S.direct[key]) / 100, b = benchFor(key);
      if (S.direct[key] === '' || S.direct[key] == null) return;
      var o = { key: key, def: def, rate: v, bench: b, inverse: true, status: v <= b.good ? 'good' : (v <= b.leak ? 'watch' : 'leak'), value: 0, extra: 0, enough: true };
      directRates.push(o); byKey[key] = o;
    });

    /* money */
    var units = num(c[f.resultStage]) * mult;
    var spendM = num(c.spend) * mult;
    var codShare = num(S.codShare) / 100, refund = num(S.refundPct) / 100;
    var rtoRate = S.funnel === 'ecom' && S.direct.rto != null ? num(S.direct.rto) / 100 : 0;
    var keepFactor = (1 - rtoRate * codShare) * (1 - refund);
    var revenue = units * price * keepFactor;
    var profitPerUnit = price * keepFactor * margin;
    var profit = revenue * margin - spendM;
    var roas = spendM > 0 ? revenue / spendM : null;
    var breakeven = margin > 0 ? 1 / margin : null;

    /* leak values in profit */
    rates.forEach(function (o, i) {
      if (!o.enough || o.rate >= o.bench.good) return;
      var downstream = 1;
      for (var j = i + 1; j < rates.length; j++) downstream *= (rates[j].rate == null ? 0 : rates[j].rate);
      o.extra = o.up * (o.bench.good - o.rate) * downstream * mult;
      o.value = o.extra * profitPerUnit;
    });
    directRates.forEach(function (o) {
      if (!o.inverse || o.rate <= o.bench.good) return;
      o.extra = units * codShare * (o.rate - o.bench.good);
      o.value = o.extra * price * (1 - refund) * margin;
    });

    var all = rates.concat(directRates);
    /* a gap smaller than 8% below the healthy line is noise, not a leak worth chasing */
    all.forEach(function (o) {
      o.trivial = !o.inverse && o.enough && o.rate < o.bench.good && o.rate >= o.bench.good * 0.92;
    });
    var leaks = all.filter(function (o) { return o.value > 1 && !o.trivial; }).sort(function (a, b) { return b.value - a.value; });
    var trivial = all.filter(function (o) { return o.trivial; });
    var judged = rates.filter(function (o) { return o.enough; }).length;
    var healthyOnes = rates.filter(function (o) { return o.enough && o.status === 'good'; }).length;
    var allHealthy = judged > 0 && healthyOnes === judged && directRates.every(function (o) { return o.status === 'good'; });

    var s = {}; rates.forEach(function (o) { s[o.key] = o.status; });
    directRates.forEach(function (o) { s[o.key] = o.status; });

    /* the upper bound: every judged step at the healthy line */
    var ideal = num(c[f.chain[0][0]]);
    rates.forEach(function (o) {
      var r = o.rate == null ? 0 : o.rate;
      if (o.enough && r < o.bench.good * 0.92) r = Math.max(r, o.bench.good);
      ideal *= r;
    });
    var idealUnits = ideal * mult;
    var idealRto = rtoRate;
    directRates.forEach(function (o) { if (o.key === 'rto') idealRto = Math.min(rtoRate, o.bench.good); });
    var idealKeep = (1 - idealRto * codShare) * (1 - refund);
    var idealRevenue = idealUnits * price * idealKeep;
    var upper = Math.max(0, (idealRevenue * margin - spendM) - profit);

    var top = leaks[0] || null;
    var x = { s: s, allHealthy: allHealthy, profit: profit, judged: judged, top: top, upper: upper, nLeaks: leaks.length };
    var pattern = null, family = null;
    for (var i = 0; i < PATTERNS.length; i++) { if (PATTERNS[i].when(x)) { pattern = PATTERNS[i]; break; } }
    if (pattern && pattern.id === 'top-leak' && top) family = FAMILIES[top.def.family];
    var read = pattern && pattern.title ? { title: pattern.title, read: pattern.read } : (family || { title: '', read: '' });
    if (!read.title && top) read = { title: FAMILIES[top.def.family].title, read: FAMILIES[top.def.family].read };
    if (!read.title) read = { title: 'Everything here is inside the noise', read: 'No step is far enough below its healthy line to be worth acting on. Check the money strip: if the unit economics work, your constraint is volume, not conversion.' };
    var causes = (pattern && pattern.causes) ? pattern.causes : (top ? top.def.causes : []);
    var fixes = (pattern && pattern.fixes) ? pattern.fixes : (top ? top.def.fixes : []);

    var problems = [];
    rates.forEach(function (o) { if (o.rate != null && o.rate > 1.0001) problems.push(o.def.label + ' is over 100%. One of the two counts is wrong.'); });
    if (num(c[rates.length ? rates[rates.length - 1].to : f.resultStage]) > num(c[f.chain[0][0]])) problems.push('A later step is bigger than an earlier one. Check the counts.');

    return { f: f, mult: mult, price: price, margin: margin, rates: rates, directRates: directRates, all: all, leaks: leaks,
      units: units, spend: spendM, revenue: revenue, profit: profit, profitPerUnit: profitPerUnit, roas: roas, breakeven: breakeven,
      keepFactor: keepFactor, judged: judged, allHealthy: allHealthy, pattern: pattern, read: read, top: top,
      upper: upper, problems: problems, trivial: trivial, causes: causes, fixes: fixes,
      thin: units > 0 && units < 5, empty: num(c[f.resultStage]) === 0 && num(c[f.chain[0][0]]) === 0 };
  }

  /* ---------- shell ---------- */
  var app = document.getElementById('app'), backBtn = document.getElementById('back'),
    tabbar = document.getElementById('tabbar'), menu = document.getElementById('menu');
  function go(h) { location.hash = h; }

  function render() {
    var v = (location.hash || '#start').slice(1);
    if (['numbers', 'leaks', 'report', 'benchmarks', 'log'].indexOf(v) < 0) v = 'start';
    menu.hidden = true;
    document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
    tabbar.hidden = (v === 'start');
    Array.prototype.forEach.call(tabbar.querySelectorAll('a'), function (a) { a.setAttribute('aria-current', a.getAttribute('data-tab') === v ? 'true' : 'false'); });
    backBtn.hidden = (v === 'start');
    window.scrollTo(0, 0);
    var fn = window.FL && window.FL['render' + v.charAt(0).toUpperCase() + v.slice(1)];
    if (fn) fn(); else renderStart();
  }

  function renderStart() {
    var a = analyze(), hasData = a.judged > 0;
    var h = '<section class="hero"><h1>Find where the money is leaking.</h1>' +
      '<p class="lead">Pick your funnel, put in the numbers, and it ranks what is costing you by rupees per month, then names the likely cause and the fix.</p></section>';
    if (hasData && a.top) {
      h += '<button class="resume" id="resume"><div><div class="rk">Your last reading \u00B7 ' + esc(FUNNELS[S.funnel].name) + '</div>' +
        '<div class="rv"><b>' + money(a.top.value) + ' a month</b> lost on ' + esc(a.top.def.short) + '</div></div><div class="arrow">\u2192</div></button>';
    }
    h += '<div class="slabel">Which funnel</div>';
    ['lead', 'ecom', 'vsl', 'call'].forEach(function (k) {
      var f = FUNNELS[k];
      h += '<button class="pick" data-funnel="' + k + '" aria-pressed="' + (S.funnel === k) + '">' +
        '<div class="pt">' + esc(f.name) + '</div><div class="ps">' + esc(f.sub) + '</div>' +
        '<div class="tagline">' + f.chain.length + ' steps</div></button>';
    });
    h += '<div class="btnrow"><button class="btn primary" id="goNumbers">Enter my numbers</button></div>';
    h += '<button class="btn quiet" id="demoBtn" style="margin-top:10px">See it with an example</button>';
    h += '<p class="foot" style="margin-top:26px">No accounts, no keys, nothing sent anywhere. The arithmetic runs in this page and your numbers stay in this browser.</p>';
    app.innerHTML = h;
    Array.prototype.forEach.call(app.querySelectorAll('[data-funnel]'), function (b) {
      b.onclick = function () { S.funnel = b.getAttribute('data-funnel'); S.counts = {}; S.direct = {}; save(); renderStart(); };
    });
    document.getElementById('goNumbers').onclick = function () { go('numbers'); };
    document.getElementById('demoBtn').onclick = function () {
      var ex = EXAMPLES[S.funnel];
      S.temp = ex.temp; S.period = ex.period; S.price = ex.price; S.margin = ex.margin;
      S.counts = Object.assign({}, ex.counts); S.direct = Object.assign({}, ex.direct || {});
      if (ex.codShare != null) S.codShare = ex.codShare; if (ex.refundPct != null) S.refundPct = ex.refundPct;
      save(); go('leaks');
    };
    if (hasData && a.top) document.getElementById('resume').onclick = function () { go('leaks'); };
  }

  function renderNumbers() {
    var f = FUNNELS[S.funnel], a = analyze(), h = '';
    h += '<div class="slabel">' + esc(f.name) + '</div><p class="hint" style="margin-top:2px">' + esc(f.where) + '</p>';

    h += '<div class="field"><span class="flabel">Traffic</span><div class="seg" id="temp">' +
      '<button data-temp="cold" aria-pressed="' + (S.temp === 'cold') + '">Cold</button>' +
      '<button data-temp="warm" aria-pressed="' + (S.temp === 'warm') + '">Warm</button></div>' +
      '<p class="hint">Cold: new people. Warm: retargeting, your list, past buyers. Benchmarks move with it.</p></div>';

    h += '<div class="field"><span class="flabel">Your numbers are for one</span><div class="seg" id="period">';
    Object.keys(PERIODS).forEach(function (k) { h += '<button data-period="' + k + '" aria-pressed="' + (S.period === k) + '">' + PERIODS[k].label + '</button>'; });
    h += '</div></div>';

    h += '<div class="two" style="margin-top:18px"><div><span class="cap">' + esc(f.priceLabel) + '</span>' +
      '<div class="numbox"><span class="pre">\u20B9</span><input id="price" inputmode="numeric" value="' + esc(S.price) + '" placeholder="' + (S.funnel === 'ecom' ? '899' : S.funnel === 'call' ? '45000' : '9999') + '"></div></div>' +
      '<div><span class="cap">Margin %</span><div class="numbox"><input id="margin" inputmode="numeric" value="' + esc(S.margin) + '" placeholder="60"><span class="pre">%</span></div></div></div>';

    if (S.funnel === 'ecom') {
      h += '<div class="two" style="margin-top:10px"><div><span class="cap">COD share of orders</span>' +
        '<div class="numbox"><input id="codShare" inputmode="numeric" value="' + esc(S.codShare) + '" placeholder="60"><span class="pre">%</span></div></div>' +
        '<div><span class="cap">Refunds</span><div class="numbox"><input id="refundPct" inputmode="numeric" value="' + esc(S.refundPct) + '" placeholder="3"><span class="pre">%</span></div></div></div>';
    }

    h += '<div class="slabel" style="margin-top:26px">The numbers</div>';
    f.stages.forEach(function (st, i) {
      var rate = null;
      a.rates.forEach(function (o) { if (o.to === st.key || (o.key === 'ctr' && st.key === 'clicks')) rate = o; });
      h += '<div class="srow"><div class="sl"><span class="lbl">' + esc(st.label) + '</span>' +
        '<span class="wh">' + esc(st.where) + '</span></div>' +
        '<div class="numbox sm">' + (st.unit === 'money' ? '<span class="pre">\u20B9</span>' : '') +
        '<input inputmode="numeric" data-stage="' + st.key + '" value="' + esc(S.counts[st.key] == null ? '' : S.counts[st.key]) + '" placeholder="' + (st.ph || '0') + '"></div></div>';
      if (rate) h += '<div class="rate ' + rate.status + '" data-rate="' + rate.key + '">' + rateLine(rate) + '</div>';
    });

    (f.direct || []).forEach(function (key) {
      var def = RATES[key], o = null;
      a.directRates.forEach(function (d) { if (d.key === key) o = d; });
      h += '<div class="srow"><div class="sl"><span class="lbl">' + esc(def.label) + '</span>' +
        '<span class="wh">From your logistics or returns report</span></div>' +
        '<div class="numbox sm"><input inputmode="numeric" data-direct="' + key + '" value="' + esc(S.direct[key] == null ? '' : S.direct[key]) + '" placeholder="15"><span class="pre">%</span></div></div>';
      if (o) h += '<div class="rate ' + o.status + '" data-rate="' + key + '">' + rateLine(o) + '</div>';
    });

    a.problems.forEach(function (p) { h += '<p class="bad">' + esc(p) + '</p>'; });
    h += '<p class="hint" id="monthly" style="margin-top:18px">' + monthlyLine(a) + '</p>';
    h += '<div class="actionbar"><button class="btn primary" id="showLeaks">Show me the leaks</button></div>';
    app.innerHTML = h;

    Array.prototype.forEach.call(app.querySelectorAll('[data-temp]'), function (b) { b.onclick = function () { S.temp = b.getAttribute('data-temp'); save(); renderNumbers(); }; });
    Array.prototype.forEach.call(app.querySelectorAll('[data-period]'), function (b) { b.onclick = function () { S.period = b.getAttribute('data-period'); save(); renderNumbers(); }; });
    ['price', 'margin', 'codShare', 'refundPct'].forEach(function (id) {
      var el = document.getElementById(id); if (!el) return;
      el.oninput = function () { S[id] = el.value; save(); soft(); };
    });
    Array.prototype.forEach.call(app.querySelectorAll('[data-stage]'), function (inp) {
      inp.oninput = function () { S.counts[inp.getAttribute('data-stage')] = inp.value; save(); soft(); };
      inp.onkeydown = function (e) {
        if (e.key !== 'Enter') return;
        var all = Array.prototype.slice.call(app.querySelectorAll('[data-stage],[data-direct]'));
        var i = all.indexOf(inp); if (i >= 0 && i < all.length - 1) all[i + 1].focus(); else inp.blur();
      };
    });
    Array.prototype.forEach.call(app.querySelectorAll('[data-direct]'), function (inp) {
      inp.oninput = function () { S.direct[inp.getAttribute('data-direct')] = inp.value; save(); soft(); };
    });
    document.getElementById('showLeaks').onclick = function () { go('leaks'); };

    function soft() {
      var aa = analyze();
      Array.prototype.forEach.call(app.querySelectorAll('[data-rate]'), function (el) {
        var key = el.getAttribute('data-rate'), o = null;
        aa.all.forEach(function (r) { if (r.key === key) o = r; });
        if (!o) { el.className = 'rate none'; el.innerHTML = ''; return; }
        el.className = 'rate ' + o.status; el.innerHTML = rateLine(o);
      });
      var mo = document.getElementById('monthly'); if (mo) mo.innerHTML = monthlyLine(aa);
      Array.prototype.forEach.call(app.querySelectorAll('.bad'), function (n) { n.remove(); });
      aa.problems.forEach(function (p) { var el = document.createElement('p'); el.className = 'bad'; el.textContent = p; app.appendChild(el); });
    }
  }

  function rateLine(o) {
    if (o.status === 'unknown') return '<span class="dot none"></span><span class="verdict">Needs ' + inr(o.needed) + ' more ' + esc(o.def.denomLabel) + ' to judge</span>';
    var v = o.inverse ? (o.rate <= o.bench.good ? 'healthy' : 'healthy under ' + pct(o.bench.good))
      : 'healthy ' + pct(o.bench.good) + '+';
    return '<span class="dot ' + o.status + '"></span><b>' + pct(o.rate) + '</b>' +
      '<span class="flow">' + esc(o.def.short) + '</span><span class="verdict">' + v + '</span>';
  }

  function monthlyLine(a) {
    var bits = [];
    if (a.units) bits.push('<b style="color:var(--ink)">' + inr(a.units) + ' ' + (S.funnel === 'lead' || S.funnel === 'call' ? 'deals' : 'orders') + ' a month</b>');
    if (a.revenue) bits.push(money(a.revenue) + ' revenue');
    if (a.profit) bits.push('<b style="color:' + (a.profit >= 0 ? 'var(--good)' : 'var(--leak)') + '">' + money(a.profit) + ' profit</b>');
    if (a.roas) bits.push('ROAS ' + a.roas.toFixed(2));
    return bits.length ? 'At this setting: ' + bits.join(', ') + '.' : 'Put in your numbers to see what the month adds up to.';
  }

  /* views are defined in views.js */
  window.FL = { S: function () { return S; }, analyze: analyze, go: go, money: money, pct: pct, esc: esc, today: today, inr: inr,
    PERIODS: PERIODS, save: save, rateLine: rateLine, render: render,
    setS: function (s) { S = s; }, isDemo: function () { return demo; } };

  S = load();
  var mf = /[?&]f=(lead|ecom|vsl|call)/.exec(location.search);
  if (mf) S.funnel = mf[1];
  if (demo) {
    var ex = EXAMPLES[S.funnel];
    S.temp = ex.temp; S.period = ex.period; S.price = ex.price; S.margin = ex.margin;
    S.counts = Object.assign({}, ex.counts); S.direct = Object.assign({}, ex.direct || {});
    if (ex.codShare != null) S.codShare = ex.codShare; if (ex.refundPct != null) S.refundPct = ex.refundPct;
  }
  backBtn.onclick = function () { var v = (location.hash || '#start').slice(1); go(v === 'report' ? 'leaks' : v === 'leaks' ? 'numbers' : 'start'); };
  document.getElementById('menuBtn').onclick = function () { var open = menu.hidden; menu.hidden = !open; this.setAttribute('aria-expanded', open ? 'true' : 'false'); };
  document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target) && e.target.id !== 'menuBtn') menu.hidden = true; });
  window.addEventListener('hashchange', render);
  window.FL.renderStart = renderStart; window.FL.renderNumbers = renderNumbers;
  setTimeout(render, 0);
})();
