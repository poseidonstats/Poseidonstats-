(() => {
  const offers = document.querySelectorAll("[data-pro-membership-promo]");
  if (!offers.length) return;

  // Existing Patreon pages, including cached copies, have no explicit deadline.
  const patreonDeadline = "2026-12-07T12:34:00+02:00";
  const campaigns = Array.from(offers, offer => ({
    offer,
    expiresAt: Date.parse(offer.dataset.offerUntil ?? patreonDeadline)
  }));
  let timer;

  function syncOffer() {
    clearTimeout(timer);
    const now = Date.now();
    let nextExpiry = Infinity;
    for (const { offer, expiresAt } of campaigns) {
      offer.hidden = !(expiresAt > now);
      if (!offer.hidden) nextExpiry = Math.min(nextExpiry, expiresAt);
    }
    if (Number.isFinite(nextExpiry)) {
      timer = setTimeout(syncOffer, Math.min(nextExpiry - now, 2_147_483_647));
    }
  }

  window.addEventListener("pageshow", syncOffer);
  document.addEventListener("visibilitychange", syncOffer);
  syncOffer();
})();
