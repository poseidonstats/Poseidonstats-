import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

function simulatePromo(now) {
  const script = readFileSync(new URL("../assets/pro-membership-promo.js", import.meta.url), "utf8");
  const blocks = [{ hidden: true }, { hidden: true }];
  const timers = new Map();
  const handlers = new Map();
  let nextTimer = 0;
  runInNewContext(script, {
    Date: class extends Date { static now() { return now; } },
    document: {
      querySelectorAll(selector) {
        assert.equal(selector, "[data-pro-membership-promo]");
        return blocks;
      },
      addEventListener(name, handler) { handlers.set(name, handler); },
    },
    window: { addEventListener(name, handler) { handlers.set(name, handler); } },
    setTimeout(handler, delay) {
      timers.set(++nextTimer, { handler, delay });
      return nextTimer;
    },
    clearTimeout(id) { timers.delete(id); },
  });
  return { blocks, timers, handlers, advance: (timestamp) => { now = timestamp; } };
}

const expires = Date.parse("2026-12-07T12:34:00+02:00");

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
  for (const html of [home, catalogue]) {
    assert.match(html, /data-pro-membership-promo hidden/);
    assert.match(html, /src="assets\/pro-membership-promo\.js"/);
  }
  assert.match(home, /href="meciuri\.html#abonament-pro" data-visitor-language/);
  const pro = catalogue.match(/<article class="conversion-plan conversion-plan-pro"[\s\S]*?<\/article>/)[0];
  assert.match(pro, /<code>PROFIRST85<\/code>/);
  assert.match(pro, /href="https:\/\/www\.patreon\.com\/checkout\/PoseidonPredictions\?rid=28975836"/);
  assert.doesNotMatch(catalogue.match(/<article class="conversion-plan conversion-plan-basic"[\s\S]*?<\/article>/)[0], /data-pro-membership-promo/);
  for (const locale of ["ro", "en", "es", "it", "fr", "id"]) {
    assert.equal(home.split(`data-promo-locale="${locale}"`).length - 1, 2);
    for (const key of ["price", "code", "end"]) assert.ok(dictionary[locale][`proPromo.${key}`]);
  }
});
