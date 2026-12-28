(() => {
  const offers = document.querySelectorAll("[data-pro-membership-promo]");

  const patreonStarts = Date.parse("2026-12-15T07:31:00+02:00");
  const patreonExpires = Date.parse("2026-12-29T00:00:00+02:00");
  const campaigns = Array.from(offers, offer => {
    // The app and Patreon offers end together but have different start dates.
    const mobile = offer.id === "oferta-aplicatii";
    const deadline = Date.parse(offer.dataset.offerUntil);
    return {
      offer,
      startsAt: mobile ? -Infinity : patreonStarts,
      // Stale pages may still advertise the previous Patreon end date.
      expiresAt: mobile ? deadline : Math.min(deadline, patreonExpires)
    };
  });
  const prices = {
    ro: ["Pe Patreon: 3 USD prima lună pentru abonații noi eligibili. Reînnoire automată la 20 USD/lună, înainte de taxe. Cod PRODEC85. Până la sfârșitul zilei de 28 decembrie 2026, ora României.", "20 USD/lună pe site · plată prin Patreon"],
    en: ["On Patreon: US$3 for the first month for eligible new subscribers. Renews automatically at US$20/month before tax. Use PRODEC85. Until the end of 28 December 2026, Bucharest time.", "US$20/month on the website · payment via Patreon"],
    es: ["En Patreon: 3 USD el primer mes para nuevos suscriptores que cumplan los requisitos. Renovación automática por 20 USD al mes, antes de impuestos. Usa PRODEC85. Hasta el final del 28 de diciembre de 2026, hora de Bucarest.", "20 USD/mes en la web · pago a través de Patreon"],
    it: ["Su Patreon: 3 USD il primo mese per i nuovi abbonati idonei. Rinnovo automatico a 20 USD al mese, imposte escluse. Usa PRODEC85. Fino alla fine del 28 dicembre 2026, ora di Bucarest.", "20 USD/mese sul sito · pagamento tramite Patreon"],
    fr: ["Sur Patreon : 3 USD le premier mois pour les nouveaux abonnés éligibles. Renouvellement automatique à 20 USD par mois, hors taxes. Utilisez PRODEC85. Jusqu’à la fin du 28 décembre 2026, heure de Bucarest.", "20 USD/mois sur le site · paiement via Patreon"],
    id: ["Di Patreon: 3 USD untuk bulan pertama bagi pelanggan baru yang memenuhi syarat. Diperpanjang otomatis dengan biaya 20 USD per bulan sebelum pajak. Gunakan PRODEC85. Berlaku hingga akhir 28 Desember 2026, waktu Bukares.", "20 USD/bulan di situs · pembayaran melalui Patreon"]
  };
  const labels = new Set();
  let timer;
  function updateLabel(node) {
    const lang = document.documentElement.lang;
    const label = (prices[lang] || prices.en)[Date.now() >= patreonStarts && Date.now() < patreonExpires ? 0 : 1];
    if (node.textContent !== label) node.textContent = label;
  }
  if (window.customElements) {
    customElements.define("poseidon-patreon-price", class extends HTMLElement {
      connectedCallback() {
        labels.add(this);
        syncOffer();
      }
      disconnectedCallback() { labels.delete(this); }
    });
    new MutationObserver(() => labels.forEach(updateLabel))
      .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  }

  function syncOffer() {
    clearTimeout(timer);
    const now = Date.now();
    labels.forEach(updateLabel);
    let nextExpiry = labels.size && now < patreonExpires ? patreonExpires : Infinity;
    if (now < patreonStarts && (labels.size || campaigns.some(c => c.startsAt === patreonStarts && c.expiresAt > patreonStarts))) nextExpiry = patreonStarts;
    for (const { offer, startsAt, expiresAt } of campaigns) {
      offer.hidden = !(startsAt <= now && now < expiresAt);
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
