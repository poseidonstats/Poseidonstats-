(() => {
  const offers = document.querySelectorAll("[data-pro-membership-promo]");
  if (!offers.length) return;

  // End time confirmed in Patreon, in Europe/Bucharest.
  const expiresAt = Date.parse("2026-12-07T12:34:00+02:00");
  let timer;

  function syncOffer() {
    clearTimeout(timer);
    const remaining = expiresAt - Date.now();
    for (const offer of offers) offer.hidden = remaining <= 0;
    if (remaining > 0) timer = setTimeout(syncOffer, Math.min(remaining, 2_147_483_647));
  }

  window.addEventListener("pageshow", syncOffer);
  document.addEventListener("visibilitychange", syncOffer);
  syncOffer();
})();
