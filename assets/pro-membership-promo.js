(() => {
  const offers = document.querySelectorAll("[data-pro-membership-promo]");

  // Existing Patreon pages, including cached copies, have no explicit deadline.
  const patreonDeadline = "2026-12-07T12:34:00+02:00";
  const campaigns = Array.from(offers, offer => ({
    offer,
    expiresAt: Date.parse(offer.dataset.offerUntil ?? patreonDeadline)
  }));
  const patreonExpires = Date.parse(patreonDeadline);
  const prices = {
    ro: ["Pe Patreon: 3 USD prima lună pentru abonații noi eligibili, apoi 20 USD/lună, înainte de taxe. Cod PROFIRST85 până pe 7 decembrie, ora 12:34 a României.", "20 USD/lună pe site · plată prin Patreon"],
    en: ["On Patreon: US$3 for the first month for eligible new subscribers, then US$20/month before tax. Use PROFIRST85 by December 7 at 12:34 EET.", "US$20/month on the website · payment via Patreon"],
    es: ["En Patreon: 3 USD el primer mes para nuevos suscriptores que cumplan los requisitos y después 20 USD al mes, antes de impuestos. Usa PROFIRST85 hasta el 7 de diciembre a las 12:34 EET.", "20 USD/mes en la web · pago a través de Patreon"],
    it: ["Su Patreon: 3 USD il primo mese per i nuovi abbonati idonei, poi 20 USD al mese prima delle imposte. Usa PROFIRST85 entro il 7 dicembre alle 12:34 EET.", "20 USD/mese sul sito · pagamento tramite Patreon"],
    fr: ["Sur Patreon : 3 USD le premier mois pour les nouveaux abonnés éligibles, puis 20 USD par mois hors taxes. Utilisez PROFIRST85 avant le 7 décembre à 12 h 34 EET.", "20 USD/mois sur le site · paiement via Patreon"],
    id: ["Di Patreon: 3 USD untuk bulan pertama bagi pelanggan baru yang memenuhi syarat, lalu 20 USD per bulan sebelum pajak. Gunakan PROFIRST85 sebelum 7 Desember pukul 12.34 EET.", "20 USD/bulan di situs · pembayaran melalui Patreon"]
  };
  const labels = new Set();
  let timer;
  function updateLabel(node) {
    const lang = document.documentElement.lang;
    const label = (prices[lang] || prices.en)[Date.now() < patreonExpires ? 0 : 1];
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
