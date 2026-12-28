import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

function simulatePromo(now, deadlines = [deadline, deadline], mobileIndex = -1) {
  const script = readFileSync(new URL("../assets/pro-membership-promo.js", import.meta.url), "utf8");
  const blocks = deadlines.map((offerUntil, i) => ({ id: i === mobileIndex ? "oferta-aplicatii" : "", hidden: true, dataset: { offerUntil } }));
  const timers = new Map();
  const handlers = new Map();
  let nextTimer = 0;
  let PriceElement, changedLanguage;
  const html = {lang: 'ro'};
  const customElements = { define(name, element) {
    assert.equal(name, "poseidon-patreon-price");
    PriceElement = element;
  }};
  runInNewContext(script, {
    Date: class extends Date { static now() { return now; } },
    customElements,
    HTMLElement: class {},
    MutationObserver: class {
      constructor(fn) { changedLanguage = fn; }
      observe(node, options) { assert.equal(node, html); assert.equal(options.attributeFilter.join(), 'lang'); }
    },
    document: {
      documentElement: html,
      querySelectorAll(selector) {
        assert.equal(selector, "[data-pro-membership-promo]");
        return blocks;
      },
      addEventListener(name, handler) { handlers.set(name, handler); },
    },
    window: { customElements, addEventListener(name, handler) { handlers.set(name, handler); } },
    setTimeout(handler, delay) {
      timers.set(++nextTimer, { handler, delay });
      return nextTimer;
    },
    clearTimeout(id) { timers.delete(id); },
  });
  return {
    blocks, timers, handlers,
    advance(timestamp) { now = timestamp; },
    addPrice() { const price = new PriceElement(); price.connectedCallback(); return price; },
    setLanguage(lang) { html.lang = lang; changedLanguage(); }
  };
}

const deadline = "2026-12-29T00:00:00+02:00";
const expires = Date.parse(deadline);
const appDeadline = "2026-12-29T00:00:00+02:00";

test("the mobile and Patreon campaigns end together at midnight Bucharest time", () => {
  const appExpires = Date.parse(appDeadline);
  const promo = simulatePromo(appExpires - 1000, [deadline, appDeadline, undefined], 1);
  assert.deepEqual(promo.blocks.map(b=>b.hidden), [false,false,true]);
  assert.equal([...promo.timers.values()][0].delay,1000);
  promo.advance(appExpires);
  [...promo.timers.values()][0].handler();
  assert.deepEqual(promo.blocks.map(b=>b.hidden), [true,true,true]);
  promo.advance(expires);
  promo.handlers.get("pageshow")();
  assert.ok(promo.blocks.every(b=>b.hidden));
  assert.equal(promo.timers.size, 0);
  promo.advance(expires + 1);
  promo.handlers.get("pageshow")();
  assert.ok(promo.blocks.every(b=>b.hidden));
});

test("a long mobile offer waits in safe timer intervals and fails closed on an invalid deadline", () => {
  const day = 86_400_000;
  const appExpires = Date.parse(appDeadline);
  const start = appExpires - 30 * day;
  const promo = simulatePromo(start, [appDeadline, "invalid"], 0);
  const [timer] = promo.timers.values();
  assert.equal(timer.delay, 2_147_483_647);
  assert.deepEqual(promo.blocks.map(block => block.hidden), [false, true]);
  promo.advance(start + timer.delay);
  timer.handler();
  assert.equal([...promo.timers.values()][0].delay, appExpires - (start + timer.delay));
  promo.advance(appExpires);
  promo.handlers.get("visibilitychange")();
  assert.ok(promo.blocks.every(block => block.hidden));
  assert.equal(promo.timers.size, 0);
});

test("Pro promotion hides at the exact Patreon expiration in pages left open", () => {
  const promo = simulatePromo(expires - 1000);
  assert.ok(promo.blocks.every(block => !block.hidden));
  const [timer] = promo.timers.values();
  assert.equal(timer.delay, 1000);
  promo.advance(expires);
  timer.handler();
  assert.ok(promo.blocks.every(block => block.hidden));
  assert.equal(promo.timers.size, 0);
});

test("expired offers stay hidden on a fresh or cached navigation", () => {
  const expired = simulatePromo(expires);
  assert.ok(expired.blocks.every(block => block.hidden));
  assert.equal(expired.timers.size, 0);

  for (const event of ["pageshow", "visibilitychange"]) {
    const promo = simulatePromo(expires - 1000);
    promo.advance(expires + 1000);
    promo.handlers.get(event)();
    assert.ok(promo.blocks.every(block => block.hidden));
    assert.equal(promo.timers.size, 0);
  }
});

test("both promotions start hidden, link to the existing Pro checkout and provide localized copy", () => {
  const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const catalogue = readFileSync(new URL("../meciuri.html", import.meta.url), "utf8");
  const dictionary = JSON.parse(readFileSync(new URL("../assets/i18n.json", import.meta.url), "utf8"));
  const worker = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const release = worker.match(/^const RELEASE = "([^"]+)";/m)[1];
  for (const html of [home, catalogue]) {
    assert.match(html, /data-pro-membership-promo hidden/);
    assert.ok(html.includes(`src="assets/pro-membership-promo.js?release=${release}"`));
  }
  assert.match(home, /href="meciuri\.html#abonament-pro" data-visitor-language/);
  const pro = catalogue.match(/<article class="conversion-plan conversion-plan-pro"[\s\S]*?<\/article>/)[0];
  assert.match(pro, /<code>PRODEC85<\/code>/);
  assert.match(pro, /href="https:\/\/www\.patreon\.com\/checkout\/PoseidonPredictions\?rid=28975836"/);
  assert.doesNotMatch(catalogue.match(/<article class="conversion-plan conversion-plan-basic"[\s\S]*?<\/article>/)[0], /data-pro-membership-promo/);
  for (const locale of ["ro", "en", "es", "it", "fr", "id"]) {
    assert.equal(home.split(`data-promo-locale="${locale}"`).length - 1, 2);
    for (const key of ["price", "code", "dec85End", "dec28End", "autoRenew"]) assert.ok(dictionary[locale][`proPromo.${key}`]);
  }
});

test("every standalone sample and both legacy Pro checkouts display the same expiring Patreon price", () => {
  const catalogue = readFileSync(new URL("../meciuri.html", import.meta.url), "utf8");
  const registry = JSON.parse(readFileSync(new URL("../data/public-pro-samples.json", import.meta.url)));
  for (const sample of registry.samples) for (const lang of sample.languages) {
    const page = readFileSync(new URL(`../analize/meci/${sample.fixture_id}/${lang}.html`, import.meta.url), "utf8");
    assert.match(page, /<poseidon-patreon-price>/);
    assert.match(page, /src="\.\.\/\.\.\/\.\.\/assets\/pro-membership-promo\.js\?v=/);
  }
  assert.match(catalogue, /<poseidon-patreon-price>[\s\S]+?<p class="plans-steps pro-cta-inline">/);
  assert.match(catalogue, /class="plan plan-featured">[\s\S]+?class="plan-price patreon-price-heading">/);
});


test("standalone and dynamically added price labels change language and return to the standard price at the deadline", () => {
  const page = simulatePromo(expires - 1000, []);
  const price = page.addPrice();
  const locales = ['ro','en','es','it','fr','id'];
  const sale = new Set(), regular = new Set();
  for (const lang of locales) {
    page.setLanguage(lang);
    assert.match(price.textContent, /PRODEC85/);
    assert.ok(price.textContent.includes(JSON.parse(readFileSync(new URL("../assets/i18n.json",import.meta.url),"utf8"))[lang]["proPromo.autoRenew"]));
    assert.match(price.textContent, /3/);
    assert.match(price.textContent, /20/);
    sale.add(price.textContent);
  }
  assert.equal(sale.size, locales.length);
  const [timer] = page.timers.values();
  assert.equal(timer.delay, 1000);
  page.advance(expires);
  timer.handler();
  for (const lang of locales) {
    page.setLanguage(lang);
    assert.match(price.textContent, /20/);
    assert.doesNotMatch(price.textContent, /PRODEC85/);
    regular.add(price.textContent);
  }
  assert.equal(regular.size, locales.length);
});

test("the two actual Pro price headings lead with the offer during the campaign and with the monthly rate at expiry", () => {
  const html = readFileSync(new URL("../meciuri.html", import.meta.url), "utf8");
  const headings = [...html.matchAll(/<div class="(?:conversion-price|plan-price) patreon-price-heading">([\s\S]*?)\n\s*<\/div>(?=<\/div>|\n)/g)];
  assert.equal(headings.length, 2);
  const css = readFileSync(new URL("../assets/pro-membership-promo.css", import.meta.url), "utf8");
  assert.match(css, /\[data-pro-membership-promo\]:not\(\[hidden\]\)\s*\+\s*\.patreon-standard-price\s*\{\s*display:\s*none;/);
  for (const [, heading] of headings) {
    const offer = heading.match(/<div data-pro-membership-promo hidden data-offer-until="2026-12-29T00:00:00\+02:00">([^<]+) <span data-i18n="proPromo.firstMonth">([^<]+)<\/span><\/div>/);
    const standard = heading.match(/<div class="patreon-standard-price">([^<]+) <span data-i18n="plans.per">([^<]+)<\/span><\/div>/);
    assert.ok(offer && standard);
    const page = simulatePromo(expires - 1, [deadline]);
    const headingText = () => (page.blocks[0].hidden ? standard : offer).slice(1).join(' ');
    assert.equal(headingText(), '3 USD prima lună');
    page.advance(expires);
    page.timers.values().next().value.handler();
    assert.equal(headingText(), '20 USD / lună');
  }
});

test("equal deadlines do not give mobile and Patreon the same start", () => {
  const starts = Date.parse("2026-12-15T07:31:00+02:00");
  const page = simulatePromo(starts - 1000, [appDeadline, deadline], 0);
  assert.deepEqual(page.blocks.map(b => b.hidden), [false, true]);
  page.advance(starts);
  page.timers.values().next().value.handler();
  assert.ok(page.blocks.every(b => !b.hidden));
});

test("stale Patreon HTML cannot extend the sale while the mobile deadline stays independent", () => {
  const stale = "2027-01-14T07:31:00+02:00";
  const page = simulatePromo(expires, [stale, stale, deadline], 1);
  assert.deepEqual(page.blocks.map(b => b.hidden), [true, false, true]);
});

test("both published templates and all six translations use the December deadline", () => {
  const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const catalogue = readFileSync(new URL("../meciuri.html", import.meta.url), "utf8");
  for (const [markup, expected] of [[home, 2], [catalogue, 4]]) {
    const dates = [...markup.matchAll(/data-offer-until="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(dates, Array(expected).fill(deadline));
  }
  const translations = JSON.parse(readFileSync(new URL("../assets/i18n.json", import.meta.url), "utf8"));
  const page = simulatePromo(expires - 1, []);
  const price = page.addPrice();
  for (const lang of ["ro", "en", "es", "it", "fr", "id"]) {
    page.setLanguage(lang);
    const copy = translations[lang]["proPromo.dec28End"];
    assert.match(copy, /28/);
    assert.match(copy, /2026/);
    assert.doesNotMatch(copy, /2027|07:31/);
    assert.ok(price.textContent.endsWith(copy), lang);
  }
  assert.equal(catalogue.split('data-i18n="proPromo.dec28End"').length - 1, 2);
  assert.doesNotMatch(catalogue, /proPromo\.dec85End/);
  assert.equal(catalogue.split(translations.ro["proPromo.dec28End"]).length - 1, 2);
});

test("the new release needs all six deadline translations and still accepts the old dictionary for previous pages", async () => {
  const script = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const scope = {URL, self: {registration: {scope: "https://test.invalid/"}, addEventListener() {}}};
  const {check, previous} = runInNewContext(script + "\n;({check: matchesRelease, previous: PREVIOUS_RELEASE})", scope);
  const translations = JSON.parse(readFileSync(new URL("../assets/i18n.json", import.meta.url), "utf8"));
  assert.equal(await check("assets/i18n.json", Response.json(translations)), true);
  for (const lang of ["ro", "en", "es", "it", "fr", "id"]) {
    const incomplete = structuredClone(translations);
    delete incomplete[lang]["proPromo.dec28End"];
    assert.equal(await check("assets/i18n.json", Response.json(incomplete)), false, lang);
    assert.equal(await check("assets/i18n.json", Response.json(incomplete), previous), true, lang);
  }
});

test("the installed worker serves the corrected promo timer even when a page requests the previous one", async () => {
  const script = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const handlers = {};
  const root = "https://test.invalid/";
  const cache = new Map();
  const scope = {
    URL,
    self: {registration: {scope: root}, addEventListener(type, cb) { handlers[type] = cb; }},
    caches: {async open() { return {match: key => cache.get(typeof key === "string" ? key : key.url)}; }}
  };
  const {current, previous} = runInNewContext(script + "\n;({current: RELEASE, previous: PREVIOUS_RELEASE})", scope);
  const url = root + "assets/pro-membership-promo.js?release=";
  cache.set(url + previous, new Response("outdated deadline"));
  cache.set(url + current, new Response("corrected deadline"));
  let result;
  handlers.fetch({request: new Request(url + previous), respondWith(promise) { result = promise; }});
  assert.equal(await (await result).text(), "corrected deadline");
});
