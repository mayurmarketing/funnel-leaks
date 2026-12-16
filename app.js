/* Funnel Leaks - all logic runs in the browser. No network calls. */
(function () {
  'use strict';

  var KEY = 'funnelLeaks.v1';
  var PERIODS = { day: { label: 'Day', mult: 30 }, week: { label: 'Week', mult: 4.345 }, month: { label: 'Month', mult: 1 } };
  var MEANING = {
    load: 'Clicks that never reach the page.',
    page: 'People who read the page and leave without starting a checkout.',
    pay: 'People who reach the pay screen and never finish.'
  };
  var WHERE = { load: 'on the way to your page', page: 'between the page and the checkout', pay: 'at checkout' };
  var STAGE_LABEL = { clicks: 'clicks', views: 'page views', checkouts: 'checkouts started', purchases: 'purchases' };
  var SHORTNAME = { load: 'Clicks \u2192 page', page: 'Page \u2192 checkout', pay: 'Checkout \u2192 paid' };
  var TO_LABEL = { clicks: 'clicks', views: 'page views', checkouts: 'a checkout', purchases: 'a payment' };

  var S = null;
  var demo = /[?&]demo=1/.test(location.search);

  /* ---------- state ---------- */
  function blank() {
    return { funnel: 'ad', period: 'month', label: '', aov: 449, counts: { clicks: '', views: '', checkouts: '', purchases: '' }, bench: {}, log: [] };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var s = JSON.parse(raw);
      var b = blank();
      for (var k in b) if (!(k in s)) s[k] = b[k];
      s.counts = s.counts || {};
      s.bench = s.bench || {};
      s.log = s.log || [];
      return s;
    } catch (e) { return blank(); }
  }
  function save() {
    if (demo) return;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  }
  function num(v) {
    var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, ''));
    return isFinite(n) ? n : 0;
  }
  function money(n) {
    n = Math.round(n);
    if (n >= 100000) n = Math.round(n / 1000) * 1000;
    else if (n >= 10000) n = Math.round(n / 100) * 100;
    else if (n >= 1000) n = Math.round(n / 10) * 10;
    return '\u20B9' + n.toLocaleString('en-IN');
  }
  function pct(x, d) {
    if (x == null) return 'no data';
    var v = x * 100;
    return (v >= 10 ? v.toFixed(0) : v.toFixed(d == null ? 1 : d)) + '%';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function today() {
    return new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* ---------- engine ---------- */
  function benchFor(key) {
    var b = BENCH[key], o = (S.bench || {})[key] || {};
    return {
      id: key, name: b.name, short: b.short, why: b.why, source: b.source, tag: b.tag,
      good: o.good != null ? o.good : b.good,
      leak: o.leak != null ? o.leak : b.leak,
      edited: o.good != null || o.leak != null
    };
  }
  function statusOf(rate, b) {
    if (rate == null) return 'none';
    return rate >= b.good ? 'good' : (rate >= b.leak ? 'watch' : 'leak');
  }

  function analyze() {
    var f = FUNNELS[S.funnel];
    var mult = PERIODS[S.period].mult;
    var aov = num(S.aov);
    var c = S.counts || {};

    var rates = f.rates.map(function (r) {
      var up = num(c[r.from]), down = num(c[r.to]);
      var b = benchFor(r.key);
      var rate = up > 0 ? down / up : null;
      return { key: r.key, from: r.from, to: r.to, up: up, down: down, rate: rate, bench: b, status: statusOf(rate, b), value: 0, extra: 0 };
    });

    rates.forEach(function (r, i) {
      if (r.rate == null) return;
      var gap = r.bench.good - r.rate;
      if (gap <= 0) return;
      var extraAtNext = r.up * gap;
      var downstream = 1;
      for (var j = i + 1; j < rates.length; j++) downstream *= (rates[j].rate == null ? 0 : rates[j].rate);
      r.extra = extraAtNext * downstream;
      r.value = r.extra * mult * aov;
    });

    var leaks = rates.filter(function (r) { return r.value > 0; }).sort(function (a, b) { return b.value - a.value; });

    var ob = benchFor(f.overall.bench);
    var ovUp = num(c[f.overall.from]), ovDown = num(c[f.overall.to]);
    var overall = { up: ovUp, down: ovDown, rate: ovUp > 0 ? ovDown / ovUp : null, bench: ob };
    overall.status = statusOf(overall.rate, ob);

    var purchasesMonth = num(c[f.overall.to]) * mult;
    var ideal = num(c[f.stages[0].key]);
    rates.forEach(function (r) { ideal *= Math.max(r.rate || 0, r.bench.good); });
    var idealMonth = ideal * mult;

    /* The read: the exact set of steps that are under the healthy line. */
    var weak = rates.filter(function (r) { return r.status === 'leak' || r.status === 'watch'; });
    var key = weak.map(function (r) { return r.key; }).join('+');
    var allWatch = weak.length > 0 && weak.every(function (r) { return r.status === 'watch'; });
    var cands = RULES.filter(function (r) { return r.weak.join('+') === key; });
    var rule = null;
    if (allWatch && overall.status !== 'good') {
      /* Nothing broken, everything a little under: the audience/price read beats the per-step ones. */
      rule = RULES.filter(function (r) { return r.id === 'drift'; })[0] || null;
    }
    if (!rule) {
      if (cands.length === 1) rule = cands[0];
      else if (cands.length > 1) {
        rule = cands.filter(function (r) { return r.id === (overall.status === 'good' ? 'healthy' : 'audience'); })[0] || cands[0];
      }
    }
    var covered = rule ? leaks.filter(function (r) { return rule.weak.indexOf(r.key) >= 0; }) : [];
    var dxValue = covered.reduce(function (t, r) { return t + r.value; }, 0);

    var problems = [];
    if (S.funnel === 'ad' && num(c.views) > num(c.clicks) && num(c.clicks) > 0) problems.push('More page views than clicks. Check the two numbers.');
    if (num(c.checkouts) > num(c.views) && num(c.views) > 0) problems.push('More checkouts than page views. Check the two numbers.');
    if (num(c.purchases) > num(c.checkouts) && num(c.checkouts) > 0) problems.push('More purchases than checkouts. Check the two numbers.');

    return {
      funnel: f, mult: mult, aov: aov, rates: rates, overall: overall, leaks: leaks,
      purchasesMonth: purchasesMonth, idealMonth: idealMonth,
      gapValue: Math.max(0, idealMonth - purchasesMonth) * aov,
      rule: rule, dxValue: dxValue, problems: problems, weak: weak, allWatch: allWatch,
      thin: purchasesMonth > 0 && purchasesMonth < 15,
      empty: num(c[f.overall.to]) === 0
    };
  }

  /* ---------- views ---------- */
  var app = document.getElementById('app');
  var backBtn = document.getElementById('back');
  var tabbar = document.getElementById('tabbar');
  var menu = document.getElementById('menu');

  function go(hash) { location.hash = hash; }

  function render() {
    var v = (location.hash || '#start').slice(1);
    if (['numbers', 'leaks', 'report', 'benchmarks', 'log'].indexOf(v) < 0) v = 'start';
    menu.hidden = true;
    document.getElementById('menuBtn').setAttribute('aria-expanded', 'false');
    tabbar.hidden = (v === 'start');
    Array.prototype.forEach.call(tabbar.querySelectorAll('a'), function (a) {
      a.setAttribute('aria-current', a.getAttribute('data-tab') === v ? 'true' : 'false');
    });
    backBtn.hidden = (v === 'start');
    window.scrollTo(0, 0);
    if (v === 'numbers') renderNumbers();
    else if (v === 'leaks') renderLeaks();
    else if (v === 'report') renderReport();
    else if (v === 'benchmarks') renderBenchmarks();
    else if (v === 'log') renderLog();
    else renderStart();
  }

  function renderStart() {
    var hasData = num(S.counts.purchases) > 0 || num(S.counts.checkouts) > 0;
    var a = hasData ? analyze() : null;
    var top = a && a.leaks.length ? a.leaks[0] : null;
    var h = '';
    h += '<section class="hero"><h1>Find where the money is leaking.</h1>';
    h += '<p class="lead">Put in your numbers. It ranks the leaks in rupees per month, then names the most likely cause and what to fix first.</p></section>';

    if (top) {
      h += '<button class="resume" id="resume"><div><div class="rk">Your last reading</div>' +
        '<div class="rv"><b>' + money(top.value) + '</b> a month leaking ' + WHERE[top.key] + '</div></div>' +
        '<div class="arrow">\u2192</div></button>';
    }

    h += '<div class="slabel">Which funnel</div>';
    ['ad', 'page'].forEach(function (k) {
      var f = FUNNELS[k];
      h += '<button class="pick" data-funnel="' + k + '" aria-pressed="' + (S.funnel === k) + '">' +
        '<div class="pt">' + esc(f.name) + '</div>' +
        '<div class="ps">' + esc(f.sub) + '.</div>' +
        '<div class="tagline">' + f.stages.length + ' numbers</div></button>';
    });
    h += '<div class="btnrow"><button class="btn primary" id="goNumbers">Enter my numbers</button></div>';
    h += '<button class="btn quiet" id="demoBtn" style="margin-top:10px">See it with example numbers</button>';
    h += '<p class="foot" style="margin-top:26px">No accounts, no keys, nothing sent anywhere. The arithmetic runs in this page and your numbers stay in this browser.</p>';
    app.innerHTML = h;

    Array.prototype.forEach.call(app.querySelectorAll('[data-funnel]'), function (b) {
      b.onclick = function () {
        S.funnel = b.getAttribute('data-funnel');
        save(); renderStart();
      };
    });
    document.getElementById('goNumbers').onclick = function () { go('numbers'); };
    document.getElementById('demoBtn').onclick = function () {
      var ex = EXAMPLES[S.funnel];
      S.period = ex.period; S.aov = ex.aov; S.counts = Object.assign({}, ex.counts);
      save(); go('leaks');
    };
    if (top) document.getElementById('resume').onclick = function () { go('leaks'); };
  }

  function renderNumbers() {
    var f = FUNNELS[S.funnel];
    var a = analyze();
    var h = '';
    h += '<div class="slabel">' + esc(f.name) + '</div>';
    h += '<p class="hint" style="margin-top:2px">' + esc(f.where) + '</p>';

    h += '<div class="field"><span class="flabel">Your numbers are for one</span><div class="seg" id="period">';
    Object.keys(PERIODS).forEach(function (k) {
      h += '<button data-period="' + k + '" aria-pressed="' + (S.period === k) + '">' + PERIODS[k].label + '</button>';
    });
    h += '</div></div>';

    h += '<div class="field"><label for="label">What is this for</label>' +
      '<div class="numbox textbox"><input id="label" type="text" value="' + esc(S.label || '') + '" placeholder="PM bundle" autocomplete="off"></div></div>';

    h += '<div class="field"><label for="aov">Average sale value</label>' +
      '<div class="numbox"><span class="pre">\u20B9</span><input id="aov" inputmode="numeric" value="' + esc(S.aov) + '" placeholder="449"></div>' +
      '<p class="hint">Include your order bump. \u20B9299 plus a \u20B950 bump is about \u20B9349.</p></div>';

    f.stages.forEach(function (st, i) {
      var rate = a.rates[i - 1];
      h += '<div class="stage"><div class="sl"><span class="n">' + (i + 1) + '</span><span class="t">' + esc(st.label) + '</span></div>';
      h += '<div class="where">' + esc(st.where) + '</div>';
      h += '<div class="numbox"><input inputmode="numeric" data-stage="' + st.key + '" value="' + esc(S.counts[st.key] == null ? '' : S.counts[st.key]) + '" placeholder="' + st.ph + '"></div>';
      if (rate) {
        h += '<div class="rate ' + rate.status + '"><span class="dot ' + rate.status + '"></span><b>' + pct(rate.rate) + '</b>' +
          '<span class="flow">' + rate.bench.short.replace(' to ', ' \u2192 ') + '</span>' +
          '<span class="verdict">healthy ' + pct(rate.bench.good) + '+</span></div>';
      }
      h += '</div>';
    });

    a.problems.forEach(function (p) { h += '<p class="bad">' + esc(p) + '</p>'; });

    h += '<p class="hint" id="monthly" style="margin-top:16px">At this setting: <b style="color:var(--ink)">' +
      Math.round(a.purchasesMonth).toLocaleString('en-IN') + ' purchases a month</b>, about ' +
      money(Math.round(a.purchasesMonth * a.aov)) + ' of revenue.</p>';

    h += '<p class="hint" style="margin-top:24px">Not sure where a number lives? Tap Menu, then Benchmarks, to see what each step is compared against.</p>';
    h += '<div class="actionbar"><button class="btn primary" id="showLeaks">Show me the leaks</button></div>';
    app.innerHTML = h;

    Array.prototype.forEach.call(app.querySelectorAll('[data-period]'), function (b) {
      b.onclick = function () { S.period = b.getAttribute('data-period'); save(); renderNumbers(); };
    });
    var labelEl = document.getElementById('label');
    labelEl.oninput = function () { S.label = labelEl.value; save(); };
    var aovEl = document.getElementById('aov');
    aovEl.oninput = function () { S.aov = aovEl.value; save(); softUpdate(); };
    Array.prototype.forEach.call(app.querySelectorAll('[data-stage]'), function (inp) {
      inp.oninput = function () { S.counts[inp.getAttribute('data-stage')] = inp.value; save(); softUpdate(); };
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') {
          var all = Array.prototype.slice.call(app.querySelectorAll('[data-stage]'));
          var idx = all.indexOf(inp);
          if (idx >= 0 && idx < all.length - 1) all[idx + 1].focus(); else inp.blur();
        }
      };
    });
    document.getElementById('showLeaks').onclick = function () { go('leaks'); };

    function softUpdate() {
      var aa = analyze();
      var rates = app.querySelectorAll('.stage');
      f.stages.forEach(function (st, i) {
        var r = aa.rates[i - 1];
        var box = rates[i];
        if (!box) return;
        var old = box.querySelector('.rate');
        if (!r) { if (old) old.remove(); return; }
        var html = '<span class="dot ' + r.status + '"></span><b>' + pct(r.rate) + '</b>' +
          '<span class="flow">' + r.bench.short.replace(' to ', ' \u2192 ') + '</span>' +
          '<span class="verdict">healthy ' + pct(r.bench.good) + '+</span>';
        if (old) { old.className = 'rate ' + r.status; old.innerHTML = html; }
        else { var d = document.createElement('div'); d.className = 'rate ' + r.status; d.innerHTML = html; box.appendChild(d); }
      });
      var mo = document.getElementById('monthly');
      if (mo) mo.innerHTML = 'At this setting: <b style="color:var(--ink)">' + Math.round(aa.purchasesMonth).toLocaleString('en-IN') +
        ' purchases a month</b>, about ' + money(Math.round(aa.purchasesMonth * aa.aov)) + ' of revenue.';
      Array.prototype.forEach.call(app.querySelectorAll('.bad'), function (n) { n.remove(); });
      if (aa.problems.length) {
        aa.problems.forEach(function (p) {
          var el = document.createElement('p'); el.className = 'bad'; el.textContent = p; app.appendChild(el);
        });
      }
    }
  }

  function renderLeaks() {
    var a = analyze();
    if (a.empty) {
      app.innerHTML = '<div class="hero"><h1>No purchases in these numbers.</h1><p class="lead">Put in the counts at every step, including purchases, then come back.</p></div>' +
        '<div class="btnrow"><button class="btn primary" onclick="location.hash=\'numbers\'">Enter my numbers</button></div>';
      return;
    }
    var top = a.leaks[0] || null;
    var h = '';
    h += '<div class="headline"><div class="kicker">' + esc(S.label ? S.label + ' \u00B7 ' : '') + esc(a.funnel.name) + ' \u00B7 ' + PERIODS[S.period].label.toLowerCase() + ' numbers \u00B7 ' + today() + '</div>';
    if (top) {
      var second = a.leaks[1];
      h += '<h2>You are losing <em>' + money(top.value) + ' a month</em> ' + WHERE[top.key] + '.</h2>';
      h += '<p class="sub">That is about ' + Math.round(top.extra * a.mult) + ' sales a month you are not making.' +
        (second ? ' Next biggest: ' + money(second.value) + ' ' + WHERE[second.key] + '.' : '') + '</p>';
    } else {
      h += '<h2>No step is under the healthy line.</h2><p class="sub">Nothing to fix in the funnel itself. See the read below.</p>';
    }
    h += '</div>';

    if (a.thin) {
      h += '<div class="caveat">Small sample: ' + Math.round(a.purchasesMonth) + ' purchases a month. Treat the order of these leaks as provisional and re-run it after a week of data.</div>';
    }
    if (a.allWatch) {
      h += '<div class="caveat">Nothing here is badly broken. Every weak step is close to the healthy line, so read the rupee numbers as what a small improvement is worth, not as a hole in the floor.</div>';
    }

    a.leaks.forEach(function (r, i) {
      var width = Math.max(4, Math.min(100, (r.rate / r.bench.good) * 100));
      var col = r.status === 'leak' ? 'var(--leak)' : 'var(--watch)';
      h += '<div class="lk"><div class="r1"><span class="rank">' + (i + 1) + '</span>' +
        '<span class="name">' + esc(SHORTNAME[r.key]) + '</span>' +
        '<span class="amt">' + money(r.value) + '</span></div>' +
        '<div class="r2"><span class="dot ' + r.status + '"></span><b>' + pct(r.rate) + '</b> now \u00B7 healthy is ' + pct(r.bench.good) + '+</div>' +
        '<div class="bar"><i style="width:' + width + '%;background:' + col + '"></i></div>' +
        '<div class="mean">' + esc(MEANING[r.key]) + ' At the healthy line you would make ' + Math.round(r.extra * a.mult) + ' more sales a month.</div></div>';
    });

    if (a.rule) {
      var ev = [];
      a.rule.weak.forEach(function (k) {
        var r = a.rates.filter(function (x) { return x.key === k; })[0];
        if (!r || r.rate == null) return;
        ev.push('<b>' + pct(r.rate) + '</b> of ' + r.up.toLocaleString('en-IN') + ' ' + STAGE_LABEL[r.from] + ' became ' + TO_LABEL[r.to] + '. Healthy is ' + pct(r.bench.good) + '+.');
      });
      if (a.dxValue > 0) ev.push('Together that is <b>' + money(a.dxValue) + ' a month</b>, ' + Math.round(a.dxValue / Math.max(1, a.aov)) + ' sales at your average sale value.');

      h += '<section class="dx"><div class="kicker">The read</div><h3>' + esc(a.rule.title) + '</h3>';
      h += '<p class="read">' + esc(a.rule.read) + '</p>';
      if (ev.length) h += '<ul class="ev">' + ev.map(function (e) { return '<li>' + e + '</li>'; }).join('') + '</ul>';
      h += '<div class="slabel">Most likely causes</div><ul class="causes">';
      a.rule.causes.forEach(function (c) {
        h += '<li><div class="ct">' + esc(c.t) + '</div><div class="ck"><b>Check:</b> ' + esc(c.c) + '</div></li>';
      });
      h += '</ul><div class="slabel">Fix this week</div><ol class="fixes">';
      a.rule.fixes.forEach(function (f, i) { h += '<li><span class="num">' + (i + 1) + '</span>' + esc(f) + '</li>'; });
      h += '</ol></section>';
    }

    if (a.gapValue > 0) {
      h += '<div class="upper">If every leak hit the healthy line at the same time: <b>' + money(a.gapValue) + ' more a month</b>. ' +
        'That is an upper bound, not a promise. Fix one step, re-measure, then look again.</div>';
    }

    h += '<p class="hint" style="margin-top:22px"><a href="#benchmarks" style="color:var(--accent)">Benchmarks used \u2192</a> Every line of this is arithmetic on your numbers, plus a written list of causes. Nothing was guessed by a model.</p>';
    h += '<div class="btnrow"><button class="btn" id="saveReading">Save this reading</button><button class="btn primary" id="toReport">Make the report</button></div>';
    app.innerHTML = h;
    document.getElementById('toReport').onclick = function () { go('report'); };
    document.getElementById('saveReading').onclick = function () {
      S.log.unshift({
        ts: Date.now(), funnel: S.funnel, period: S.period, aov: S.aov, label: S.label,
        counts: Object.assign({}, S.counts), bench: JSON.parse(JSON.stringify(S.bench)),
        value: top ? Math.round(top.value) : 0, topKey: top ? top.key : null,
        title: a.rule ? a.rule.title : ''
      });
      S.log = S.log.slice(0, 40);
      save();
      document.getElementById('saveReading').textContent = 'Saved';
      document.getElementById('saveReading').disabled = true;
    };
  }

  function reportText(a) {
    var f = a.funnel;
    var lines = [];
    lines.push('FUNNEL REPORT - ' + (S.label ? S.label + ' - ' : '') + f.name);
    lines.push(today() + ' \u00B7 numbers for one ' + PERIODS[S.period].label.toLowerCase() + ' \u00B7 average sale ' + money(a.aov));
    lines.push('');
    lines.push('Stage'.padEnd(26) + 'Count'.padStart(9) + 'Rate'.padStart(9) + '  Healthy');
    f.stages.forEach(function (st, i) {
      var r = a.rates[i - 1];
      var rate = r ? pct(r.rate) : '-';
      var healthy = r ? pct(r.bench.good) + '+' : '';
      var status = r ? (r.status === 'good' ? 'ok' : r.status === 'watch' ? 'below' : 'LEAK') : '';
      lines.push(st.label.padEnd(26) + String(num(S.counts[st.key])).padStart(9) + rate.padStart(9) + '  ' + healthy + ' ' + status);
    });
    lines.push('');
    if (a.leaks.length) {
      var t = a.leaks[0];
      lines.push('Biggest leak: ' + money(t.value) + ' a month ' + WHERE[t.key] + ' (' + Math.round(t.extra * a.mult) + ' sales).');
      a.leaks.slice(1).forEach(function (r) {
        lines.push('  next: ' + money(r.value) + ' a month ' + WHERE[r.key]);
      });
    } else {
      lines.push('No step is under the healthy line.');
    }
    if (a.rule) {
      lines.push('');
      lines.push('The read: ' + a.rule.title);
      lines.push(a.rule.read);
      lines.push('');
      lines.push('Fix first:');
      a.rule.fixes.slice(0, 3).forEach(function (x, i) { lines.push('  ' + (i + 1) + '. ' + x); });
    }
    lines.push('');
    lines.push('Method: your numbers, compared step by step against published and working-assumption benchmarks. Rupee values are the extra sales each step would make at the healthy line, times your average sale.');
    lines.push('Numbers entered by hand. Not audited.');
    return lines.join('\n');
  }

  function renderReport() {
    var a = analyze();
    if (a.empty) { go('numbers'); return; }
    var f = a.funnel;
    var top = a.leaks[0];
    var h = '<div class="sheet"><h2>Funnel report</h2>';
    h += '<div class="meta">' + (S.label ? '<b style="color:var(--ink)">' + esc(S.label) + '</b> \u00B7 ' : '') + esc(f.name) + ' \u00B7 ' + today() + ' \u00B7 numbers for one ' + PERIODS[S.period].label.toLowerCase() + ' \u00B7 average sale ' + money(a.aov) + '</div>';

    h += '<table class="tbl"><thead><tr><th>Stage</th><th class="n">Count</th><th class="n">Rate</th><th class="n"></th></tr></thead><tbody>';
    f.stages.forEach(function (st, i) {
      var r = a.rates[i - 1];
      h += '<tr><td>' + esc(st.label) + '</td><td class="n">' + num(S.counts[st.key]).toLocaleString('en-IN') + '</td>' +
        '<td class="n">' + (r ? '<b>' + pct(r.rate) + '</b><span class="hb">healthy ' + pct(r.bench.good) + '+</span>' : '') + '</td>' +
        '<td class="n">' + (r ? '<span class="st ' + r.status + '">' + (r.status === 'good' ? 'ok' : r.status === 'watch' ? 'below' : 'leak') + '</span>' : '') + '</td></tr>';
    });
    h += '</tbody></table>';

    if (top) {
      h += '<p class="callout">Biggest leak: <b>' + money(top.value) + ' a month</b> ' + WHERE[top.key] + '. About ' + Math.round(top.extra * a.mult) + ' sales a month.</p>';
    }
    if (a.rule) {
      h += '<p class="callout" style="margin-top:14px"><b>' + esc(a.rule.title) + '</b></p>';
      h += '<p style="font-size:.92rem;color:var(--muted);margin-top:8px;line-height:1.5">' + esc(a.rule.read) + '</p>';
      h += '<p style="font-size:.72rem;letter-spacing:.13em;text-transform:uppercase;color:var(--muted);font-weight:600;margin-top:18px">Fix first</p><ol>';
      a.rule.fixes.slice(0, 3).forEach(function (x) { h += '<li>' + esc(x) + '</li>'; });
      h += '</ol>';
    }
    if (a.leaks.length > 1) {
      h += '<p style="font-size:.72rem;letter-spacing:.13em;text-transform:uppercase;color:var(--muted);font-weight:600;margin-top:18px">All leaks, by rupees</p><ol>';
      a.leaks.forEach(function (r) { h += '<li>' + esc(SHORTNAME[r.key]) + ': ' + money(r.value) + ' a month</li>'; });
      h += '</ol>';
    }
    h += '<p class="foot">How this was worked out: each step is compared with a benchmark, and the rupee value is the extra sales that step would make at the healthy line, multiplied by the average sale. Steps are valued one at a time, so the numbers do not add up to a single total. Benchmarks: published where available, working assumptions marked in the tool. Numbers entered by hand, not audited.</p>';
    h += '</div>';

    h += '<div class="btnrow"><button class="btn" id="copyReport">Copy as text</button><button class="btn" id="printReport">Save as PDF</button></div>';
    app.innerHTML = h;
    document.getElementById('printReport').onclick = function () { window.print(); };
    document.getElementById('copyReport').onclick = function () {
      var t = reportText(a);
      var btn = document.getElementById('copyReport');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { btn.textContent = 'Copied'; }, function () { fallback(t, btn); });
      } else fallback(t, btn);
      function fallback(txt, b) {
        var ta = document.createElement('textarea');
        ta.value = txt; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); b.textContent = 'Copied'; } catch (e) { b.textContent = 'Select and copy'; }
        ta.remove();
      }
    };
  }

  function renderBenchmarks() {
    var h = '<div class="hero" style="padding-bottom:6px"><h1 style="font-size:1.5rem">What each step is compared against</h1>' +
      '<p class="lead" style="font-size:.95rem">Two lines matter: the healthy line, and the line below which a step counts as a leak. Change either if your own data says better.</p></div>';
    ['load', 'page', 'pay', 'overall'].forEach(function (k) {
      var b = benchFor(k);
      h += '<div class="bench"><div class="bh"><span class="bn">' + esc(b.name) + '</span>' +
        '<span class="tag ' + (b.tag === 'sourced' ? 'src' : 'asm') + '">' + (b.tag === 'sourced' ? 'sourced' : 'assumption') + '</span></div>';
      h += '<div class="two"><div><span class="cap">Healthy</span><div class="numbox"><input inputmode="decimal" data-b="' + k + '" data-f="good" value="' + (b.good * 100).toFixed(1) + '"><span class="pre">%</span></div></div>' +
        '<div><span class="cap">Leak below</span><div class="numbox"><input inputmode="decimal" data-b="' + k + '" data-f="leak" value="' + (b.leak * 100).toFixed(1) + '"><span class="pre">%</span></div></div></div>';
      h += '<p class="src">' + esc(b.why) + '</p>';
      h += '<p class="src" style="margin-top:6px;color:#7d7368">' + esc(b.source) + '</p>';
      if (b.edited) h += '<button class="btn sm quiet" data-reset="' + k + '" style="margin-top:10px;border:1px solid var(--line)">Reset to default</button>';
      h += '</div>';
    });
    h += '<p class="foot" style="margin-top:26px">The two percentages on each row are the only tuning in this tool. Everything else is arithmetic.</p>';
    app.innerHTML = h;
    Array.prototype.forEach.call(app.querySelectorAll('[data-b]'), function (inp) {
      inp.onchange = function () {
        var k = inp.getAttribute('data-b'), f = inp.getAttribute('data-f');
        var v = num(inp.value) / 100;
        S.bench[k] = S.bench[k] || {};
        S.bench[k][f] = v;
        save(); renderBenchmarks();
      };
    });
    Array.prototype.forEach.call(app.querySelectorAll('[data-reset]'), function (btn) {
      btn.onclick = function () { delete S.bench[btn.getAttribute('data-reset')]; save(); renderBenchmarks(); };
    });
  }

  function renderLog() {
    var h = '<div class="hero" style="padding-bottom:6px"><h1 style="font-size:1.5rem">Saved readings</h1>' +
      '<p class="lead" style="font-size:.95rem">One row each time you saved. This is the record that shows a fix worked.</p></div>';
    if (!S.log.length) {
      h += '<p class="empty">Nothing saved yet. Run the numbers, then hit Save this reading on the leaks screen.</p>';
    } else {
      S.log.forEach(function (r, i) {
        var prev = S.log[i + 1];
        var delta = prev && prev.funnel === r.funnel && prev.value ? r.value - prev.value : null;
        var when = new Date(r.ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
        h += '<div class="rowlog"><span class="d">' + when + '</span><div class="m">' + (r.label ? esc(r.label) + ' \u00B7 ' : '') + money(r.value) + ' a month' +
          (r.topKey ? ' ' + WHERE[r.topKey] : '') +
          (delta != null ? ' <span style="color:' + (delta < 0 ? 'var(--good)' : 'var(--watch)') + '">' + (delta < 0 ? '\u2193 ' + money(-delta) + ' better' : '\u2191 ' + money(delta) + ' worse') + '</span>' : '') +
          '</div><button class="x" data-del="' + r.ts + '">Delete</button></div>';
      });
    }
    h += '<div class="btnrow"><button class="btn" onclick="location.hash=\'leaks\'">Back to the leaks</button></div>';
    app.innerHTML = h;
    Array.prototype.forEach.call(app.querySelectorAll('[data-del]'), function (b) {
      b.onclick = function () {
        var ts = Number(b.getAttribute('data-del'));
        S.log = S.log.filter(function (r) { return r.ts !== ts; });
        save(); renderLog();
      };
    });
  }

  /* ---------- boot ---------- */
  S = load();
  if (demo) {
    var ex = EXAMPLES[S.funnel];
    S.period = ex.period; S.aov = ex.aov; S.counts = Object.assign({}, ex.counts);
  }
  backBtn.onclick = function () {
    var v = (location.hash || '#start').slice(1);
    if (v === 'report') go('leaks');
    else if (v === 'leaks') go('numbers');
    else go('start');
  };
  document.getElementById('menuBtn').onclick = function () {
    var open = menu.hidden;
    menu.hidden = !open;
    this.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  document.addEventListener('click', function (e) {
    if (!menu.hidden && !menu.contains(e.target) && e.target.id !== 'menuBtn') menu.hidden = true;
  });
  window.addEventListener('hashchange', render);
  render();
})();
