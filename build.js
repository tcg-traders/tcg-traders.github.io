/* Builds the published site in _site/: the app, one page per card and set, the weekly recaps, and a sitemap.
   Run by the daily job after update.py. Needs the "sharp" package for recap images. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const Core = require("./core.js"), Funds = require("./funds.js"), { AFFILIATE_PREFIX, IMPACT_TAG, SUPABASE, COUNTER } = require("./config.js");
const OUT = "_site", NAME = "Riftbound Price Tracker", RECAPS_FROM = "2026-12-04"; // recaps cover each week ending Friday
const [owner, repo] = (process.env.GITHUB_REPOSITORY || "tcg-traders/tcg-traders.github.io").split("/");
const SITE = process.env.SITE_URL || `https://${owner.toLowerCase()}.github.io/${/\.github\.io$/i.test(repo) ? "" : repo + "/"}`; // set SITE_URL when you move to your own domain

// The site used to live in this folder. Old links there are sent on to the same page here.
const OLD = "/riftbound-tracker/", MOVED = new URL(SITE).pathname === OLD ? "" : `<script>(function(l,o){if(l.pathname.indexOf(o)===0)l.replace(${JSON.stringify(new URL(SITE).pathname)}+l.pathname.slice(o.length)+l.search+l.hash)})(location,${JSON.stringify(OLD)})</script>\n`;

const read = f => JSON.parse(fs.readFileSync(f, "utf8"));
const latest = read("data/latest.json"), D = Funds.prepare(latest, read("data/series.json"));
const { dates, cards, sets, released, sealed } = D, today = dates[dates.length - 1];
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = n => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const day = (d, y = true) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", ...(y && { year: "numeric" }), timeZone: "UTC" });
const num = x => Math.abs(x).toFixed(Math.abs(x) >= 100 ? 0 : 1);
const sign = x => (+x.toFixed(1) > 0 ? "+" : +x.toFixed(1) < 0 ? "-" : "") + num(x) + "%";
const chg = x => x == null ? '<span class="chg fl">–</span>' : `<span class="chg ${+x.toFixed(1) > 0 ? "up" : +x.toFixed(1) < 0 ? "dn" : "fl"}">${+x.toFixed(1) > 0 ? "▲ +" : +x.toFixed(1) < 0 ? "▼ -" : ""}${num(x)}%</span>`;
const inWords = x => +x.toFixed(1) === 0 ? "unchanged" : (x > 0 ? "up " : "down ") + num(x) + "%";
const https = u => /^https:\/\//.test(u || "") ? u : "";
const buyUrl = u => AFFILIATE_PREFIX ? AFFILIATE_PREFIX + encodeURIComponent(u) : u;
const AD = AFFILIATE_PREFIX || IMPACT_TAG, DISCLOSURE = AD ? '<div class="banner">Affiliate links: this site may earn a commission when you buy through its TCGplayer links.</div>' : "";

/* ---------- page shell ---------- */
const shell = fs.readFileSync("index.html", "utf8");
const ASSETS = ["style.css", "config.js", "core.js", "images.js", "funds.js", "indexes.js", "watchlist.js", "app.js", "daily.js"];
const V = crypto.createHash("sha1").update(ASSETS.map(f => fs.readFileSync(f)).join()).digest("hex").slice(0, 8);
const urls = [];
function write(p, text) { const f = path.join(OUT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); }
function page(p, o) { // p: "" or "card/x/"; o: title, desc, main, after, image, app, hidden
  const up = o.up || "../".repeat(p.split("/").length - 1) || "./", url = SITE + p, title = o.title ? `${o.title} | ${NAME}` : NAME;
  const pic = o.image || SITE + "share.png", wide = o.wide || !o.image;
  const head = o.hidden ? '<meta name="robots" content="noindex">\n' + (o.head || "") : `<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${esc(o.title || NAME)}"><meta property="og:description" content="${esc(o.desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:type" content="website"><meta property="og:site_name" content="${NAME}"><meta property="og:image" content="${esc(pic)}">${o.image ? "" : '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'}<meta name="twitter:card" content="${wide ? "summary_large_image" : "summary"}">
`;
  const foot = [...sets.map(s => `<a href="${up}set/${Funds.slugify(s)}/">${esc(s)}</a>`), `<a href="${up}sealed/">Sealed prices</a>`, `<a href="${up}your-own-index/">Build your own index</a>`, `<a href="${up}recap/">Weekly recap</a>`, `<a href="${up}privacy/">Privacy</a>`].join(" · ");
  let h = shell.replace("<!--head-->", () => head).replace(/<title>.*?<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/<main id="app">.*?<\/main>/s, () => `<main id="app">${o.main}</main>${o.after || ""}`).replace("<!--links-->", () => foot).replace('<div id="ad"></div>', () => `<div id="ad">${DISCLOSURE}</div>`)
    .replace('class="brand" href="./"', `class="brand" href="${up}"`).replace(/href="#\//g, `href="${up}#/`);
  for (const a of ASSETS) h = h.replace(`"${a}"`, `"${up}${a}?v=${V}"`);
  for (const f of ["icon.svg", "icon-180.png", "app.webmanifest", "fonts/geist.woff2"]) h = h.replace(`"${f}"`, `"${up}${f}"`);
  if (o.app === false) h = h.replace(/<script src=.*<\/script>\n/g, "").replace(/ {2}<form id="gsf"[\s\S]*?<\/form>\n/, "").replace('<span id="sub"></span> ', "").replace('class="wl"', 'class="wl" style="margin-left:auto"');
  if (COUNTER) h = h.replace("</body>", () => `${o.app === false ? "" : "<script>window.goatcounter={no_onload:true}</script>\n"}<script data-goatcounter="https://${COUNTER}.goatcounter.com/count" async src="https://gc.zgo.at/count.js"></script>\n</body>`);
  write(p + (p.endsWith(".html") ? "" : "index.html"), h);
  if (!o.hidden) urls.push([url, o.date || today]);
}

/* ---------- small static chart, replaced by the interactive one when the app loads ---------- */
function curve(s, w, h, pad = 4) {
  const pts = s.map((v, i) => [i, v]).filter(p => p[1] != null); if (pts.length < 2) return "";
  const lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), i0 = pts[0][0], n = s.length - 1 - i0;
  return pts.map(([i, v], k) => (k ? "L" : "M") + (pad + (w - 2 * pad) * (i - i0) / n).toFixed(1) + " " + (pad + (h - 2 * pad) * (1 - (v - lo) / (hi - lo || 1))).toFixed(1)).join("");
}

/* ---------- card pages ---------- */
const byChamp = {}; cards.forEach(c => { if (c.ch) (byChamp[c.ch] = byChamp[c.ch] || []).push(c); });
const links = (list, up, sets) => `<ul class="links">${list.map(c => `<li><a href="${up}card/${c.slug}/">${esc(c.n)}</a> <span class="meta">${sets ? esc(c.s) + " · " : ""}${money(c.p)}</span></li>`).join("")}</ul>`;
const WINDOWS = [["1 week", 7], ["1 month", 30], ["3 months", 91], ["6 months", 182], ["1 year", 365]];
const TEXT = fs.existsSync("data/text.json") ? read("data/text.json") : {}, slugs = new Set();
for (const c of cards) {
  if (slugs.has(c.slug)) throw new Error("Two cards share the address " + c.slug);
  slugs.add(c.slug);
  const moves = WINDOWS.map(([n, d]) => [n, Core.change(c.h, Core.startIndex(dates, d)), dates.length > d]).filter(m => m[1].pct != null && !m[1].partial && m[2]);
  const all = Core.stats(c.h, 0), first = dates[Core.change(c.h, 0).at], month = moves.find(m => m[0] === "1 month"), up = "../../";
  const main = `<div class="head">${https(c.img) ? `<img alt="${esc(c.n)}" src="${esc(c.img)}" width="120">` : ""}<div><h1 class="title">${esc(c.n)}</h1><p class="meta"><a href="${up}set/${Funds.slugify(c.s)}/">${esc(c.s)}</a> · ${esc(c.r)}</p><div class="big">${money(c.p)}</div><a class="cta" href="${esc(buyUrl(c.u))}" target="_blank" rel="noopener nofollow${AD ? " sponsored" : ""}">Buy on TCGplayer</a></div></div>
<p>${esc(c.n)} from ${esc(c.s)} has a TCGplayer market price of ${money(c.p)} as of ${day(today)}${month ? `, ${inWords(month[1].pct)} over the past month` : ""}. Since ${day(first)} it has ranged from ${money(all.low)} to ${money(all.high)}.</p>
${TEXT[c.id.split(":")[0]] ? `<div class="rules">${esc(TEXT[c.id.split(":")[0]].replace(/\n?Disclaimer:[\s\S]*$/, "")).replace(/\n/g, "<br>")}</div>` : ""}${c.t ? `<p class="meta">${esc([c.t.replace(/;/g, " "), c.d.join(" and "), c.e != null ? "Energy " + c.e : "", c.m ? "Might " + c.m : "", c.g.join(", ")].filter(Boolean).join(" · "))}</p>` : ""}
<section class="card hero"><svg viewBox="0 0 320 110" width="100%" role="img" aria-label="Price history since ${day(first)}"><path class="line" d="${curve(c.h, 320, 110)}"/></svg></section>
${moves.length ? `<table><thead><tr><th>Period</th><th>Price then</th><th>Change</th></tr></thead><tbody>${moves.map(m => `<tr><td>${m[0]}</td><td>${money(c.h[m[1].at])}</td><td>${chg(m[1].pct)}</td></tr>`).join("")}</tbody></table>` : ""}
${c.ch && byChamp[c.ch].length > 1 ? `<h2>Other ${esc(c.ch)} cards</h2>${links(byChamp[c.ch].filter(x => x !== c).slice(0, 24), up, true)}` : ""}`;
  page(`card/${c.slug}/`, { title: `${c.n} price`, image: https(c.img), main, desc: `${c.n} (${c.s}) is ${money(c.p)} on TCGplayer as of ${day(today)}${month ? `, ${inWords(month[1].pct)} in a month` : ""}. Price history chart, highs and lows.` });
}

/* ---------- set pages ---------- */
for (const s of sets) {
  const list = cards.filter(c => c.s === s), sum = list.reduce((a, c) => a + c.p, 0), top = list[0];
  page(`set/${Funds.slugify(s)}/`, {
    title: `${s} card prices`, image: https(top.img), desc: `Prices and history for ${list.length} ${s} cards. The most valuable is ${top.n} at ${money(top.p)}.`,
    main: `<h1 class="title">${esc(s)} card prices</h1><p>${list.length} tracked cards worth ${money(sum)} in total, one of each, as of ${day(today)}.</p>`,
    after: `<section id="setlist"><h2>Every tracked ${esc(s)} card</h2>${links(list, "../../")}</section>`
  });
}

/* ---------- sealed products ---------- */
for (const c of sealed) {
  const all = Core.stats(c.h, 0), first = dates[Core.change(c.h, 0).at], m = Core.change(c.h, Core.startIndex(dates, 30)), up = "../../", month = m.pct != null && !m.partial;
  page(`sealed/${c.slug}/`, { title: `${c.n} price`, image: https(c.img), desc: `${c.n} is ${money(c.p)} on TCGplayer as of ${day(today)}${month ? `, ${inWords(m.pct)} in a month` : ""}. Price history chart, highs and lows.`,
    main: `<div class="head">${https(c.img) ? `<img alt="${esc(c.n)}" src="${esc(c.img)}" width="130">` : ""}<div><h1 class="title">${esc(c.n)}</h1><p class="meta">${esc(c.s)}</p><div class="big">${money(c.p)}</div><a class="cta" href="${esc(buyUrl(c.u))}" target="_blank" rel="noopener nofollow${AD ? " sponsored" : ""}">Buy on TCGplayer</a></div></div><p>Since ${day(first)} it has ranged from ${money(all.low)} to ${money(all.high)}.</p><section class="card hero"><svg viewBox="0 0 320 110" width="100%" role="img" aria-label="Price history since ${day(first)}"><path class="line" d="${curve(c.h, 320, 110)}"/></svg></section>` });
}
page("sealed/", { title: "Riftbound booster box and sealed prices", app: false, desc: `Today’s prices for ${sealed.length} Riftbound booster boxes, decks and bundles, with price history.`,
  main: `<h1 class="title">Riftbound sealed product prices</h1><p>TCGplayer market prices as of ${day(today)}. Open one for its price history.</p><a class="cta" href="../#/sealed">Open with charts</a><ul class="links">${sealed.map(c => `<li><a href="${c.slug}/">${esc(c.n)}</a> <span class="meta">${money(c.p)}</span></li>`).join("")}</ul>` });

/* ---------- weekly recap ---------- */
const funds = Funds.build(cards, sets), at = (s, k) => s.slice(0, k + 1);
function recap(k) { // k: position of the Friday
  const ds = dates.slice(0, k + 1), w = Core.startIndex(ds, 7);
  const move = f => { const x = Core.change(at(f.lv, k), w); return x.pct == null || x.partial ? null : x.pct; };
  const mk = funds.find(f => f.id === "market"), t50 = funds.find(f => f.id === "top50");
  const byMove = list => list.map(f => [f.name, move(f)]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
  const mov = cards.filter(c => c.f[w] >= 10 && c.h[k] != null).map(c => [c, (c.h[k] / c.h[w] - 1) * 100]).sort((a, b) => b[1] - a[1]);
  return {
    date: dates[k], from: dates[w], market: move(mk), top50: move(t50), line: at(mk.lv, k).slice(Core.startIndex(ds, 91)),
    sets: byMove(funds.filter(f => f.set && !/promo|bundle|proving/i.test(f.set))).slice(0, 6), k,
    up: mov.filter(x => x[1] > 0).slice(0, 3), down: mov.filter(x => x[1] < 0).reverse().slice(0, 3)
  };
}
const fit = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
function picture(r) {
  const col = x => x == null ? "#93a8ac" : +x.toFixed(1) > 0 ? "#4cd68a" : +x.toFixed(1) < 0 ? "#ff7a7a" : "#93a8ac", F = 'font-family="Inter, DejaVu Sans, sans-serif"';
  const t = (x, y, s, size, o = {}) => `<text x="${x}" y="${y}" ${F} font-size="${size}" fill="${o.c || "#e6efee"}" font-weight="${o.w || 400}" text-anchor="${o.a || "start"}">${esc(s)}</text>`;
  const tile = (x, label, v) => `<rect x="${x}" y="210" width="510" height="170" rx="22" fill="#112429"/>` + t(x + 32, 264, label, 30, { c: "#93a8ac" }) + t(x + 32, 346, v == null ? "–" : sign(v), 68, { c: col(v), w: 700 });
  const rows = (x, title, list, name, val) => t(x, 712, title, 32, { w: 700 }) + list.map((e, i) => t(x, 768 + i * 48, fit(name(e), 21), 29) + t(x + 510, 768 + i * 48, sign(val(e)), 29, { c: col(val(e)), w: 600, a: "end" })).join("");
  const split = n => { const m = /^(.*?)((?: \([^)]*\))*)$/.exec(n.replace(/ \(Foil\)$/, "")); return [m[1], m[2].replace(/[()]/g, " ").trim().replace(/ {2,}/g, ", ")]; };
  const mover = (x, title, list) => t(x, 968, title, 32, { w: 700 }) + list.map(([c, v], i) => { const [n, ver] = split(c.n), y = 1030 + i * 88; return t(x, y, fit(n, 26), 28) + t(x + 510, y, sign(v), 29, { c: col(v), w: 600, a: "end" }) + t(x, y + 34, fit(money(c.h[r.k]) + (ver ? " · " + ver : ""), 42), 22, { c: "#93a8ac" }); }).join("");
  const half = Math.ceil(r.sets.length / 2), line = curve(r.line, 1060, 190, 6);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1350" viewBox="0 0 1200 1350"><rect width="1200" height="1350" fill="#0a171c"/>
${t(70, 110, "Riftbound market recap", 58, { w: 700 })}${t(70, 162, `Week ending ${day(r.date)}`, 32, { c: "#93a8ac" })}${tile(70, "Total Market", r.market)}${tile(620, "Rift 50", r.top50)}
<g transform="translate(70,420)"><path d="${line}" fill="none" stroke="#3fd0c9" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></g>${t(70, 640, "Total Market, past 3 months", 24, { c: "#93a8ac" })}
${r.sets.length ? rows(70, "Sets this week", r.sets.slice(0, half), e => e[0], e => e[1]) + rows(620, "", r.sets.slice(half), e => e[0], e => e[1]) : ""}
<line x1="70" x2="1130" y1="902" y2="902" stroke="#1f373d" stroke-width="2"/>${mover(70, "Biggest gainers", r.up)}${mover(620, "Biggest drops", r.down)}
${t(70, 1326, SITE.replace(/^https:\/\/|\/$/g, ""), 24, { c: "#3fd0c9", w: 600 })}${t(1130, 1326, "Cards $10+. Unofficial fan project.", 20, { c: "#93a8ac", a: "end" })}</svg>`;
}
function captions(r, url) {
  const nm = c => c.n.replace(/ \(Foil\)$/, ""), one = ([c, v]) => `${nm(c)}: ${sign(v)} to ${money(c.h[r.k])}`;
  const long = [`Riftbound market recap, week ending ${day(r.date)}`, "", `Total Market: ${r.market == null ? "–" : sign(r.market)}`, `Rift 50 (most valuable cards): ${r.top50 == null ? "–" : sign(r.top50)}`, "",
    ...(r.sets.length ? ["Sets:", ...r.sets.map(e => `- ${e[0]}: ${sign(e[1])}`), ""] : []), ...(r.up.length ? ["Biggest gainers:", ...r.up.map(x => "- " + one(x)), ""] : []), ...(r.down.length ? ["Biggest drops:", ...r.down.map(x => "- " + one(x)), ""] : []), `Charts and full history: ${url}`].join("\n");
  let short = `Riftbound this week: market ${r.market == null ? "flat" : sign(r.market)}, Rift 50 ${r.top50 == null ? "flat" : sign(r.top50)}.`;
  for (const [l, x] of [["Top gainer", r.up[0]], ["Biggest drop", r.down[0]]]) if (x) { const add = `\n${l}: ${nm(x[0])} ${sign(x[1])}`; if ((short + add).length < 230) short += add; } // links count as 23 on X
  return { long, short: short + "\n" + url };
}
async function recaps() {
  funds.forEach(f => { f.lv = Funds.levels(f, dates, "equal"); });
  const fridays = dates.map((d, k) => [d, k]).filter(([d, k]) => d >= RECAPS_FROM && new Date(d + "T12:00:00Z").getUTCDay() === 5 && k >= 7).reverse();
  const sharp = fridays.length ? require("sharp") : null;
  for (let i = 0; i < fridays.length; i++) {
    const r = recap(fridays[i][1]), p = `recap/${r.date}/`, url = SITE + p, cap = captions(r, url);
    write(p + "recap.png", await sharp(Buffer.from(picture(r))).png({ compressionLevel: 9 }).toBuffer());
    const list = (title, l) => l.length ? `<h2>${title}</h2><table><tbody>${l.map(([c, v]) => `<tr><td><a href="UP/card/${c.slug}/">${esc(c.n)}</a></td><td>${money(c.h[r.k])}</td><td>${chg(v)}</td></tr>`).join("")}</tbody></table>` : "";
    const body = up => `<h1 class="title">Riftbound market recap, week ending ${day(r.date)}</h1>
<p>The Total Market index was ${r.market == null ? "flat" : inWords(r.market)} this week, and the Rift 50, the 50 most valuable cards, was ${r.top50 == null ? "flat" : inWords(r.top50)}.</p>
<img class="shot" src="${up}${p}recap.png" width="1200" height="1350" alt="Riftbound market recap for the week ending ${day(r.date)}">
<a class="more" href="${up}${p}recap.png" download="riftbound-recap-${r.date}.png">Download the image</a>
${list("Biggest gainers", r.up)}${list("Biggest drops", r.down)}${r.sets.length ? `<h2>Sets this week</h2><table><tbody>${r.sets.map(e => `<tr><td><a href="UP/set/${Funds.slugify(e[0])}/">${esc(e[0])}</a></td><td>${chg(e[1])}</td></tr>`).join("")}</tbody></table>` : ""}
<a class="nudge" href="UP/#/my"><span class="grow"><b>How did your cards do?</b><span>Build your own index and see your collection on one chart.</span></span><span aria-hidden="true">›</span></a>
<p class="meta">Gainers and drops were worth $10 or more a week earlier. Fund changes put the same dollars in each card.</p>
<details><summary>Share this recap</summary><label>For Reddit or Discord<textarea readonly id="long">${esc(cap.long)}</textarea></label><button class="more" data-copy="long">Copy</button><label>For X<textarea readonly id="short">${esc(cap.short)}</textarea></label><button class="more" data-copy="short">Copy</button></details>`.replaceAll("UP/", up);
    const after = `<script>document.addEventListener("click",function(e){var i=e.target.dataset&&e.target.dataset.copy;if(!i)return;var t=document.getElementById(i);t.select();navigator.clipboard.writeText(t.value).then(function(){e.target.textContent="Copied"},function(){document.execCommand("copy");e.target.textContent="Copied"})})</script>`;
    const o = { title: `Market recap, ${day(r.date)}`, desc: `Riftbound card market for the week ending ${day(r.date)}: Total Market ${r.market == null ? "flat" : inWords(r.market)}, Rift 50 ${r.top50 == null ? "flat" : inWords(r.top50)}.`, image: url + "recap.png", wide: true, app: false, date: r.date, after };
    page(p, { ...o, main: body("../../") });
    if (!i) page("recap/", { ...o, title: "Weekly market recap", main: body("../") + (fridays.length > 1 ? `<h2>Earlier recaps</h2><ul class="links">${fridays.slice(1).map(f => `<li><a href="${f[0]}/">Week ending ${day(f[0])}</a></li>`).join("")}</ul>` : "") });
  }
  if (!fridays.length) page("recap/", { title: "Weekly market recap", desc: "A weekly recap of the Riftbound card market.", app: false, main: '<h1 class="title">Weekly market recap</h1><p>The first recap appears on Friday.</p>' });
  return fridays.length;
}

/* ---------- privacy, home, app files ---------- */
page("privacy/", {
  title: "Privacy", desc: "What this site stores and how to delete it.", app: false, main: `<h1 class="title">Privacy</h1>
<p>You can use every chart without an account.</p>
<h2>Without an account</h2><p>Your watchlist, target prices, daily game results and the indexes you build stay in your own browser, along with the date of your last visit. They aren’t sent to us. Clearing your browser data removes them.</p>
<h2>Public indexes</h2><p>If you make an index public, its name and cards are written into the link itself. Anyone you give the link to can see them. How many copies you own is included only if you choose that, and what you paid never is. We don’t keep a copy, so we can’t take back a link you’ve sent.</p>
${SUPABASE ? `<h2>With an account</h2><p>You can sign in with Google or Discord. They send us your email address, name, profile picture and account ID. We store those and your watchlist (the cards, the day you added each one, and its price that day). We use them only to sign you in and show your list on your devices. We don’t sell them or use them for ads, and we don’t send marketing email.</p>
<p>We never see your Google or Discord password, and we can’t read your messages, servers or files. Accounts run on Supabase, which stores this data and keeps sign-in records such as IP addresses. See <a href="https://supabase.com/privacy">Supabase’s privacy policy</a>.</p>
<h2>Deleting your data</h2><p>Open <a href="../#/watchlist">Watchlist</a> while signed in and choose <b>Delete my account</b>. Your account and saved list are deleted right away. Supabase may keep backups and logs for a limited time. You can also remove this site’s access in your Google or Discord settings.</p>` : ""}
<h2>Other services</h2><p>The site is hosted by GitHub Pages, and card pictures load from TCGplayer and Riot Games, so they receive your IP address.</p>
${COUNTER ? "<p>We count visits with <a href=\"https://www.goatcounter.com/help/privacy\">GoatCounter</a>: which page was opened, the site that linked here, and your browser, screen size and country. It doesn’t use cookies. Names and contents of your own indexes aren’t sent.</p>" : ""}
<p>Links to TCGplayer may be affiliate links, run by a company called Impact. Every page loads a script from Impact that records visits and clicks on those links, and it may use cookies or similar technology. This lets TCGplayer credit this site for purchases. Ad and tracker blockers can block the script, and the site still works without it.</p>
${SUPABASE ? "<h2>Children</h2><p>Accounts are for people 13 and older.</p>" : ""}
<h2>Questions</h2><p>Open an issue on <a href="https://github.com/${esc(owner)}/${esc(repo)}/issues">GitHub</a>. Issues are public, so don’t include private details.</p><p class="meta">Last updated January 2, 2027.</p>`
});
/* ---------- a page search engines can find for the index builder ---------- */
page("your-own-index/", {
  title: "Track your Riftbound collection with your own index", app: false,
  desc: "Free Riftbound collection tracker. Turn the cards you own, a deck or a champion into one price chart. Keep it private or share it. No account needed.",
  main: `<h1 class="title">Chart your Riftbound collection like a stock</h1>
<p>Turn any cards into your own index: one chart that shows how they have moved together. It’s free and you don’t need an account.</p><a class="cta" href="../#/new">Build my index</a>
<h2>What you can track</h2><div class="ways"><a class="way" href="../#/new?title=My+collection"><b>Your collection</b><span>Add the cards you own, with quantities. See what they’re worth and how much you’re up.</span></a><a class="way" href="../#/new?title=My+deck&amp;paste=1"><b>Your deck</b><span>Paste a decklist and follow what it costs.</span></a><a class="way" href="../#/my"><b>Your champion</b><span>Every Irelia, Ahri or Teemo card on one chart.</span></a><a class="way" href="../#/new?rules=1"><b>Your own rules</b><span>Mix sets, rarities, versions, champions and prices. New cards join by themselves.</span></a></div>
<h2>What you get</h2><p>Price history back to ${day(dates[0])} for ${cards.length.toLocaleString("en-US")} cards, updated daily. Compare your index with the whole Riftbound market, a set, or another of your indexes. See your best and worst cards, and download a picture of your chart.</p>
<h2>Private or public</h2><p>Every index starts private and stays in your own browser. Make it public to get a link you can send to anyone. What you paid is never shared.</p>
<h2>What the number means</h2><p>An index shows how a group of cards moved together, as a % change. “+27%” means $100 spread over those cards would have become $127.</p>`
});
const topCards = cards.slice(0, 30);
page("", {
  desc: `Daily prices, price history charts and index funds for ${cards.length.toLocaleString("en-US")} Riftbound cards. Track your collection, build your own index, and play the daily Price Check.`,
  main: `<h1 class="title">Riftbound card prices and collection tracking</h1><p>Daily price charts for ${cards.length.toLocaleString("en-US")} Riftbound cards, updated ${day(today)}.</p><p><a href="your-own-index/">build your own index</a> to track your collection, a deck or every card of one champion.</p><h2>Most valuable cards</h2>${links(topCards, "", true)}`
});
// Any other address: the app works out what was meant, for example a card whose name has changed.
page("404.html", { title: "Page not found", hidden: true, head: MOVED, up: new URL(SITE).pathname, main: '<div class="empty">Loading…</div>' });
if (MOVED) write(OLD.slice(1) + "index.html", `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>${NAME}</title><link rel="canonical" href="${SITE}">\n${MOVED}</head><body><a href="${SITE}">${NAME} has moved here</a></body></html>\n`);
for (const f of ASSETS) write(f, fs.readFileSync(f));
for (const f of ["latest.json", "series.json", "text.json"]) if (fs.existsSync("data/" + f)) write("data/" + f, fs.readFileSync("data/" + f));
for (const f of ["icon.svg", "fonts/geist.woff2", "fonts/bricolage.woff2"]) write(f, fs.readFileSync(f));
write("sw.js", fs.readFileSync("sw.js", "utf8").replace("VERSION", V));
write("app.webmanifest", JSON.stringify({ name: NAME, short_name: "Rift Prices", start_url: "./", scope: "./", display: "standalone", background_color: "#0b1316", theme_color: "#0b1316", description: "Riftbound card prices and collection tracking", icons: [["icon-192.png", "192x192"], ["icon-512.png", "512x512"]].map(([src, sizes]) => ({ src, sizes, type: "image/png", purpose: "any maskable" })) }));
// the picture shown when someone shares a link to the site, redrawn every day
async function share() {
  const mk = funds.find(f => f.id === "market"), m = Core.startIndex(dates, 30), F = 'font-family="Inter, DejaVu Sans, sans-serif"';
  const t = (x, y, s, size, c = "#e6efee", w = 400) => `<text x="${x}" y="${y}" ${F} font-size="${size}" fill="${c}" font-weight="${w}">${esc(s)}</text>`;
  const a = Funds.levels(mk, dates, "equal"), b = Funds.levels(mk, dates, "value"), col = v => v > 0 ? "#4cd68a" : "#ff7d7d", pa = Core.change(a, m).pct, pb = Core.change(b, m).pct;
  const reb = s => s.slice(m).map(v => v / s[m] * 100), A = reb(a), B = reb(b), lo = Math.min(...A, ...B), hi = Math.max(...A, ...B);
  const path = s => s.map((v, i) => (i ? "L" : "M") + (1060 * i / (s.length - 1)).toFixed(1) + " " + (200 * (1 - (v - lo) / (hi - lo || 1))).toFixed(1)).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#0b1316"/>${t(70, 108, NAME, 56, undefined, 700)}${t(70, 158, `Daily prices and charts for ${cards.length.toLocaleString("en-US")} cards`, 30, "#93a8ac")}
${t(70, 250, sign(pa), 60, col(pa), 700)}${t(70, 290, "Typical card, past month", 25, "#45d3cb")}${t(620, 250, sign(pb), 60, col(pb), 700)}${t(620, 290, "One of every card, past month", 25, "#e6b655")}
<g transform="translate(70,335)" fill="none" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"><path d="${path(B)}" stroke="#e6b655" stroke-dasharray="12 10"/><path d="${path(A)}" stroke="#45d3cb"/></g>
${t(70, 596, SITE.replace(/^https:\/\/|\/$/g, ""), 26, "#45d3cb", 600)}${t(900, 596, day(today), 24, "#93a8ac")}</svg>`;
  write("share.png", await require("sharp")(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer());
}
write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n`);
async function icons() { const sharp = require("sharp"), svg = fs.readFileSync("icon.svg"), full = Buffer.from(String(svg).replace('rx="112"', "")); for (const n of [180, 192, 512]) write(`icon-${n}.png`, await sharp(full, { density: 300 }).resize(n, n).png().toBuffer()); }
icons().then(share).then(recaps).then(n => {
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${esc(u[0])}</loc><lastmod>${u[1]}</lastmod></url>`).join("\n")}\n</urlset>\n`);
  console.log(`${urls.length} pages: ${cards.length} cards, ${sealed.length} sealed products, ${sets.length} sets, ${n} recaps`);
}).catch(e => { console.error(e); process.exit(1); });
