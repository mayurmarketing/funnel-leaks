/* Funnel Leaks - result, report, benchmark and log screens. */
(function () {
  'use strict';
  var F = window.FL;
  var app = document.getElementById('app');

  function strip(a) {
    var cls = a.profit >= 0 ? 'good' : 'leak';
    var h = '<div class="money"><div class="mrow"><div><div class="mk">Profit this month</div>' +
      '<div class="mv ' + cls + '">' + F.money(a.profit) + '</div></div>' +
      '<div class="rside"><div class="mk">ROAS</div><div class="mv2">' + (a.roas ? a.roas.toFixed(2) : '-') +
      (a.breakeven ? '<span class="beside">need ' + a.breakeven.toFixed(2) + '</span>' : '') + '</div></div></div>';
    h += '<div class="mfoot">' + F.money(a.revenue) + ' revenue \u00B7 ' + F.money(a.spend) + ' spend \u00B7 ' +
      F.money(a.revenue * a.margin) + ' gross margin' + (a.keepFactor < 0.999 ? ' \u00B7 after RTO and refunds' : '') + '</div></div>';
    return h;
  }

  function leakCard(o, i) {
    var width = Math.max(4, Math.min(100, o.inverse ? (o.bench.good / Math.max(o.rate, 0.001)) * 100 : (o.rate / o.bench.good) * 100));
    var col = o.status === 'leak' ? 'var(--leak)' : 'var(--watch)';
    var nowTxt = o.inverse ? pctInverse(o) : F.pct(o.rate) + ' now';
    var healthyTxt = o.inverse ? 'healthy under ' + F.pct(o.bench.good) : 'healthy ' + F.pct(o.bench.good) + '+';
    return '<div class="lk"><div class="r1"><span class="rank">' + (i + 1) + '</span>' +
      '<span class="name">' + F.esc(o.def.label) + '</span><span class="amt">' + F.money(o.value) + '</span></div>' +
      '<div class="r2"><span class="dot ' + o.status + '"></span><b>' + nowTxt + '</b> \u00B7 ' + healthyTxt + '</div>' +
      '<div class="bar"><i style="width:' + width + '%;background:' + col + '"></i></div>' +
      '<div class="mean">' + F.esc(oneLine(o)) + ' Fixing it to the healthy line is worth about ' + F.money(o.value) + ' a month in profit.</div></div>';
  }
  function pctInverse(o) { return F.pct(o.rate) + ' returned'; }
  function oneLine(o) {
    var m = { traffic: 'The ad is not earning the click.', arrival: 'Clicks that never reach the page.', interest: 'They arrive and stop before acting.',
      intent: 'They start the step and do not finish it.', quality: 'The wrong people are arriving.', payment: 'They reach the pay screen and do not finish.',
      fulfilment: 'Orders that come back instead of becoming revenue.', show: 'Booked calls that nobody turns up to.', close: 'Calls that happen and do not close.' };
    return m[o.def.family] || '';
  }

  function evidence(a) {
    var out = [], seen = {};
    a.leaks.slice(0, 2).forEach(function (o) {
      if (seen[o.key]) return; seen[o.key] = 1;
      if (o.inverse) out.push('<b>' + F.pct(o.rate) + '</b> of orders came back. Healthy is under ' + F.pct(o.bench.good) + '.');
      else out.push('<b>' + F.pct(o.rate) + '</b> of ' + F.inr(o.up) + ' ' + F.esc(o.def.denomLabel) + ' became ' + F.esc(o.def.short.split('\u2192')[1] || 'the next step') + '. Healthy is ' + F.pct(o.bench.good) + '+.');
    });
    var healthy = a.rates.filter(function (o) { return o.enough && o.status === 'good'; });
    if (healthy.length) {
      out.push('Steps that are fine: <b>' + healthy.map(function (o) { return F.esc(o.def.short) + ' at ' + F.pct(o.rate); }).join(', ') + '</b>. The leak is not there.');
    }
    if (a.roas && a.breakeven) out.push('ROAS is <b>' + a.roas.toFixed(2) + '</b> and break-even is <b>' + a.breakeven.toFixed(2) + '</b>.');
    return out;
  }

  function renderLeaks() {
    var a = F.analyze(), S = F.S();
    if (a.empty) {
      app.innerHTML = '<div class="hero"><h1>No numbers yet.</h1><p class="lead">Fill in the counts for this funnel and the leaks show up here.</p></div>' +
        '<div class="btnrow"><button class="btn primary" onclick="location.hash=\'numbers\'">Enter my numbers</button></div>';
      return;
    }
    var h = '<div class="headline"><div class="kicker">' + F.esc(a.f.name) + ' \u00B7 ' + F.PERIODS[S.period].label.toLowerCase() + ' numbers \u00B7 ' + F.today() + '</div>';
    if (a.profit < 0) {
      h += '<h2>You are <em>' + F.money(-a.profit) + ' down</em> this month.</h2><p class="sub">' +
        (a.top ? 'The biggest funnel leak is ' + F.money(a.top.value) + ' on ' + F.esc(a.top.def.short) + '. ' : '') +
        (a.profit + a.upper < 0
          ? 'Fixing every leak still leaves you ' + F.money(-(a.profit + a.upper)) + ' short, so the price or the cost per click is the real problem.'
          : 'Fixing the leaks below would put this back in profit.') + '</p>';
    } else if (a.top) {
      h += '<h2>You are leaving <em>' + F.money(a.top.value) + ' a month</em> on ' + F.esc(a.top.def.short) + '.</h2>' +
        '<p class="sub">That is profit, not revenue. ' + (a.leaks[1] ? 'Next biggest: ' + F.money(a.leaks[1].value) + ' on ' + F.esc(a.leaks[1].def.short) + '.' : 'Nothing else is worth fixing first.') + '</p>';
    } else {
      h += '<h2>No step is under the healthy line.</h2><p class="sub">Nothing to fix inside the funnel. See the read below.</p>';
    }
    h += '</div>';
    h += strip(a);

    if (a.thin) h += '<div class="caveat">Small sample: ' + Math.round(a.units) + ' results a month. Treat the order of these leaks as provisional and re-run it after a week of data.</div>';
    if (a.trivial.length) h += '<div class="caveat">' + a.trivial.map(function (o) { return F.esc(o.def.label) + ' is ' + F.pct(o.rate) + ' against a healthy ' + F.pct(o.bench.good) + '+'; }).join(', ') + '. That is inside the noise at this volume, so it is not in the ranking. Do not spend a week on it.</div>';
    var unknown = a.rates.filter(function (o) { return !o.enough && o.up > 0; });
    if (unknown.length) h += '<div class="caveat">' + unknown.map(function (o) { return F.esc(o.def.label) + ' needs ' + F.inr(o.needed) + ' more ' + F.esc(o.def.denomLabel) + ' before it can be judged'; }).join('. ') + '. Until then it is left out of the ranking.</div>';

    a.leaks.forEach(function (o, i) { h += leakCard(o, i); });

    if (a.read.title) {
      var ev = evidence(a), top = a.top;
      h += '<section class="dx"><div class="kicker">The read</div><h3>' + F.esc(a.read.title) + '</h3>' +
        '<p class="read">' + F.esc(a.read.read) + '</p>';
      if (ev.length) h += '<ul class="ev">' + ev.map(function (e) { return '<li>' + e + '</li>'; }).join('') + '</ul>';
      if (a.causes && a.causes.length) {
        h += '<div class="slabel">' + (a.top && a.pattern && a.pattern.id === 'top-leak' ? 'Most likely causes of ' + F.esc(a.top.def.label.toLowerCase()) : 'Most likely causes') + '</div><ul class="causes">';
        a.causes.forEach(function (c) { h += '<li><div class="ct">' + F.esc(c.t) + '</div><div class="ck"><b>Check:</b> ' + F.esc(c.c) + '</div></li>'; });
        h += '</ul><div class="slabel">Fix this week</div><ol class="fixes">';
        a.fixes.forEach(function (f, i) { h += '<li><span class="num">' + (i + 1) + '</span>' + F.esc(f) + '</li>'; });
        h += '</ol>';
      }
      h += '</section>';
    }

    if (a.upper > 0) h += '<div class="upper">If every judged step hit the healthy line at once: <b>' + F.money(a.upper) + ' more profit a month</b>. That is an upper bound, not a promise. Fix one step, re-measure, then look again.</div>';
    h += '<p class="hint" style="margin-top:22px"><a href="#benchmarks" style="color:var(--accent)">Benchmarks used \u2192</a> Every line here is arithmetic on your numbers plus a written list of causes. No model, no guessing.</p>';
    h += '<div class="btnrow"><button class="btn" id="saveReading">Save this reading</button><button class="btn primary" id="toReport">Make the report</button></div>';
    app.innerHTML = h;

    document.getElementById('toReport').onclick = function () { F.go('report'); };
    document.getElementById('saveReading').onclick = function () {
      S.log.unshift({ ts: Date.now(), funnel: S.funnel, period: S.period, temp: S.temp, price: S.price, margin: S.margin,
        counts: Object.assign({}, S.counts), direct: Object.assign({}, S.direct),
        value: a.top ? Math.round(a.top.value) : 0, key: a.top ? a.top.key : null, profit: Math.round(a.profit) });
      S.log = S.log.slice(0, 40); F.save();
      this.textContent = 'Saved'; this.disabled = true;
    };
  }

  function reportText(a, S) {
    var L = [], f = a.f;
    L.push('FUNNEL REPORT - ' + f.name);
    L.push(F.today() + ' \u00B7 numbers for one ' + F.PERIODS[S.period].label.toLowerCase() + ' \u00B7 ' + S.temp + ' traffic \u00B7 price ' + F.money(a.price) + ' \u00B7 margin ' + Math.round(a.margin * 100) + '%');
    L.push('');
    L.push('Stage'.padEnd(30) + 'Count'.padStart(10) + 'Rate'.padStart(10) + '   Healthy');
    f.stages.forEach(function (st) {
      var o = null; a.rates.forEach(function (r) { if (r.to === st.key) o = r; });
      L.push(st.label.padEnd(30) + String(Math.round(F.inr ? Number(String(S.counts[st.key] || 0).replace(/[^0-9.]/g, '')) : 0)).padStart(10) +
        (o ? F.pct(o.rate).padStart(10) + '   ' + F.pct(o.bench.good) + '+ ' + (o.status === 'good' ? 'ok' : o.status) : ''));
    });
    a.directRates.forEach(function (o) { L.push(o.def.label.padEnd(30) + (F.pct(o.rate)).padStart(10) + '   healthy under ' + F.pct(o.bench.good) + ' ' + o.status); });
    L.push('');
    L.push('Profit ' + F.money(a.profit) + ' \u00B7 revenue ' + F.money(a.revenue) + ' \u00B7 spend ' + F.money(a.spend) + ' \u00B7 ROAS ' + (a.roas ? a.roas.toFixed(2) : '-') + (a.breakeven ? ' (break-even ' + a.breakeven.toFixed(2) + ')' : ''));
    L.push('');
    if (a.top) L.push('Biggest leak: ' + F.money(a.top.value) + ' a month in profit on ' + a.top.def.short + ' (' + F.pct(a.top.rate) + ' against a healthy ' + F.pct(a.top.bench.good) + '+).');
    a.leaks.slice(1).forEach(function (o) { L.push('  next: ' + F.money(o.value) + ' a month on ' + o.def.short); });
    if (a.read.title) { L.push(''); L.push('The read: ' + a.read.title); L.push(a.read.read); }
    if (a.fixes && a.fixes.length) { L.push(''); L.push('Fix first:'); a.fixes.slice(0, 3).forEach(function (x, i) { L.push('  ' + (i + 1) + '. ' + x); }); }
    L.push('');
    L.push('Method: each step is compared with a benchmark for Indian paid traffic, adjusted for cold or warm traffic and for price band. Rupee values are the extra profit that step would make at the healthy line, times your margin. Steps are valued one at a time, so they do not add up to one total.');
    L.push('Numbers entered by hand. Not audited.');
    return L.join('\n');
  }

  function renderReport() {
    var a = F.analyze(), S = F.S();
    if (a.empty) { F.go('numbers'); return; }
    var f = a.f;
    var h = '<div class="sheet"><h2>Funnel report</h2>' +
      '<div class="meta">' + F.esc(f.name) + ' \u00B7 ' + F.today() + ' \u00B7 one ' + F.PERIODS[S.period].label.toLowerCase() +
      ' \u00B7 ' + (S.temp === 'cold' ? 'cold' : 'warm') + ' traffic \u00B7 price ' + F.money(a.price) + ' \u00B7 margin ' + Math.round(a.margin * 100) + '%</div>';
    h += '<table class="tbl"><thead><tr><th>Stage</th><th class="n">Count</th><th class="n">Rate</th><th class="n"></th></tr></thead><tbody>';
    f.stages.forEach(function (st) {
      var o = null; a.rates.forEach(function (r) { if (r.to === st.key) o = r; });
      var cnt = String(S.counts[st.key] == null ? '' : S.counts[st.key]);
      h += '<tr><td>' + F.esc(st.label) + '</td><td class="n">' + F.esc(cnt) + '</td>' +
        '<td class="n">' + (o ? '<b>' + F.pct(o.rate) + '</b><span class="hb">healthy ' + F.pct(o.bench.good) + '+</span>' : '') + '</td>' +
        '<td class="n">' + (o ? '<span class="st ' + (o.status === 'unknown' ? 'watch' : o.status) + '">' + (o.status === 'good' ? 'ok' : o.status === 'unknown' ? 'thin' : o.status) + '</span>' : '') + '</td></tr>';
    });
    a.directRates.forEach(function (o) {
      h += '<tr><td>' + F.esc(o.def.label) + '</td><td class="n">' + F.pct(o.rate) + '</td>' +
        '<td class="n"><span class="hb">healthy under ' + F.pct(o.bench.good) + '</span></td>' +
        '<td class="n"><span class="st ' + o.status + '">' + (o.status === 'good' ? 'ok' : o.status) + '</span></td></tr>';
    });
    h += '</tbody></table>';

    h += '<div class="money" style="margin-top:18px"><div class="mrow"><div><div class="mk">Profit this month</div>' +
      '<div class="mv ' + (a.profit >= 0 ? 'good' : 'leak') + '">' + F.money(a.profit) + '</div></div>' +
      '<div class="rside"><div class="mk">ROAS</div><div class="mv2">' + (a.roas ? a.roas.toFixed(2) : '-') +
      (a.breakeven ? '<span class="beside">need ' + a.breakeven.toFixed(2) + '</span>' : '') + '</div></div></div>' +
      '<div class="mfoot">' + F.money(a.revenue) + ' revenue \u00B7 ' + F.money(a.spend) + ' spend</div></div>';

    if (a.top) h += '<p class="callout">Biggest leak: <b>' + F.money(a.top.value) + ' a month</b> on ' + F.esc(a.top.def.short) + '.</p>';
    if (a.read.title) {
      h += '<p class="callout" style="margin-top:14px"><b>' + F.esc(a.read.title) + '</b></p>' +
        '<p style="font-size:.92rem;color:var(--muted);margin-top:8px;line-height:1.5">' + F.esc(a.read.read) + '</p>';
    }
    if (a.fixes && a.fixes.length) {
      h += '<p class="cap" style="margin-top:18px">Fix first</p><ol>';
      a.fixes.slice(0, 3).forEach(function (x) { h += '<li>' + F.esc(x) + '</li>'; });
      h += '</ol>';
    }
    if (a.leaks.length > 1) {
      h += '<p class="cap" style="margin-top:18px">All leaks, by rupees of profit</p><ol>';
      a.leaks.forEach(function (o) { h += '<li>' + F.esc(o.def.label) + ': ' + F.money(o.value) + ' a month</li>'; });
      h += '</ol>';
    }
    h += '<p class="foot">How this was worked out: each step is compared with a benchmark for Indian paid traffic, adjusted for cold or warm traffic and price band. The rupee value of a leak is the extra profit that step would make at the healthy line, times your margin. Steps are valued one at a time, so the numbers do not add up to one total. Benchmarks are published where available and marked as working assumptions where not. Numbers entered by hand, not audited.</p></div>';
    h += '<div class="btnrow"><button class="btn" id="copyReport">Copy as text</button><button class="btn" id="printReport">Save as PDF</button></div>';
    app.innerHTML = h;
    document.getElementById('printReport').onclick = function () { window.print(); };
    document.getElementById('copyReport').onclick = function () {
      var t = reportText(a, S), btn = this;
      function done() { btn.textContent = 'Copied'; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb);
      else fb();
      function fb() { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { btn.textContent = 'Copy failed'; } ta.remove(); }
    };
  }

  function renderBenchmarks() {
    var a = F.analyze(), S = F.S();
    var keys = FUNNELS[S.funnel].rates.concat(FUNNELS[S.funnel].direct || []);
    var h = '<div class="hero" style="padding-bottom:6px"><h1 style="font-size:1.5rem">What each step is compared against</h1>' +
      '<p class="lead" style="font-size:.95rem">These move with traffic temperature and price band. Cold, ' + F.esc(S.price ? F.money(Number(S.price)) : 'no price yet') +
      ' puts this funnel in the <b>' + BAND[bandOf(Number(S.price))].label + '</b> band and the <b>' + (S.temp) + '</b> column. Change any of them if your own data says better.</p></div>';
    keys.forEach(function (k) {
      var def = RATES[k], b = a.all.filter(function (o) { return o.key === k; })[0];
      var good = b ? b.bench.good : benchOf(def, { temp: S.temp, band: bandOf(Number(S.price)) }).good;
      var leak = b ? b.bench.leak : benchOf(def, { temp: S.temp, band: bandOf(Number(S.price)) }).leak;
      var tag = def.source.indexOf('Working assumption') === 0 ? 'assumption' : 'sourced';
      h += '<div class="bench"><div class="bh"><span class="bn">' + F.esc(def.label) + '</span>' +
        '<span class="tag ' + (tag === 'sourced' ? 'src' : 'asm') + '">' + tag + '</span></div>';
      h += '<div class="two"><div><span class="cap">Healthy</span><div class="numbox"><input inputmode="decimal" data-b="' + k + '" data-f="good" value="' + (good * 100).toFixed(1) + '"><span class="pre">%</span></div></div>' +
        '<div><span class="cap">Leak below</span><div class="numbox"><input inputmode="decimal" data-b="' + k + '" data-f="leak" value="' + (leak * 100).toFixed(1) + '"><span class="pre">%</span></div></div></div>';
      h += '<p class="src">' + F.esc(def.source) + '</p>';
      h += '<p class="src" style="color:#6f665c">Judged only after ' + F.inr(def.minDenom) + ' ' + F.esc(def.denomLabel) + '.</p>';
      if (b && b.bench.edited) h += '<button class="btn sm quiet" data-reset="' + k + '" style="margin-top:10px;border:1px solid var(--line)">Reset to default</button>';
      h += '</div>';
    });
    h += '<p class="foot" style="margin-top:26px">The two percentages on each row are the only tuning in this tool. Everything else is arithmetic.</p>';
    app.innerHTML = h;
    Array.prototype.forEach.call(app.querySelectorAll('[data-b]'), function (inp) {
      inp.onchange = function () {
        var k = inp.getAttribute('data-b'), f = inp.getAttribute('data-f');
        S.bench[k] = S.bench[k] || {}; S.bench[k][f] = F.pct2num(inp.value); F.save(); F.render();
      };
    });
    Array.prototype.forEach.call(app.querySelectorAll('[data-reset]'), function (btn) {
      btn.onclick = function () { delete S.bench[btn.getAttribute('data-reset')]; F.save(); F.render(); };
    });
  }

  function renderLog() {
    var S = F.S();
    var h = '<div class="hero" style="padding-bottom:6px"><h1 style="font-size:1.5rem">Saved readings</h1>' +
      '<p class="lead" style="font-size:.95rem">One row each time you saved. This is the record that shows a fix worked.</p></div>';
    if (!S.log.length) h += '<p class="empty">Nothing saved yet. Run the numbers, then hit Save this reading.</p>';
    S.log.forEach(function (r, i) {
      var prev = S.log[i + 1], delta = prev && prev.funnel === r.funnel ? r.value - prev.value : null;
      var when = new Date(r.ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      h += '<div class="rowlog"><span class="d">' + when + '</span><div class="m">' +
        '<div>' + F.esc(FUNNELS[r.funnel] ? FUNNELS[r.funnel].name : r.funnel) + ' \u00B7 <b>' + F.money(r.value) + '</b> leaking</div>' +
        '<div class="sub2">profit ' + F.money(r.profit) + (delta != null ? ' \u00B7 <span style="color:' + (delta < 0 ? 'var(--good)' : 'var(--watch)') + '">' + (delta < 0 ? F.money(-delta) + ' better' : F.money(delta) + ' worse') + '</span>' : '') + '</div></div>' +
        '<button class="x" data-del="' + r.ts + '">Delete</button></div>';
    });
    h += '<div class="btnrow"><button class="btn" onclick="location.hash=\'leaks\'">Back to the leaks</button></div>';
    app.innerHTML = h;
    Array.prototype.forEach.call(app.querySelectorAll('[data-del]'), function (b) {
      b.onclick = function () { S.log = S.log.filter(function (r) { return r.ts !== Number(b.getAttribute('data-del')); }); F.save(); renderLog(); };
    });
  }

  F.renderLeaks = renderLeaks; F.renderReport = renderReport; F.renderBenchmarks = renderBenchmarks; F.renderLog = renderLog;
  F.pct2num = function (v) { var n = parseFloat(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n / 100 : 0; };
})();
