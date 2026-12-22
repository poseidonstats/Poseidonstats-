(() => {
  "use strict";
  const archive = document.querySelector("[data-archive-day]");
  if (!archive) return;
  const labels = {
    ro: ["Meci", "Pagina", "Pagina precedentă", "Pagina următoare", "Se încarcă…", "Pagina nu a putut fi încărcată.", "Reîncearcă"],
    en: ["Match", "Page", "Previous page", "Next page", "Loading…", "This page could not be loaded.", "Try again"],
    es: ["Partido", "Página", "Página anterior", "Página siguiente", "Cargando…", "No se pudo cargar la página.", "Reintentar"],
    it: ["Partita", "Pagina", "Pagina precedente", "Pagina successiva", "Caricamento…", "Impossibile caricare la pagina.", "Riprova"],
    fr: ["Match", "Page", "Page précédente", "Page suivante", "Chargement…", "Impossible de charger la page.", "Réessayer"],
    id: ["Pertandingan", "Halaman", "Halaman sebelumnya", "Halaman berikutnya", "Memuat…", "Halaman gagal dimuat.", "Coba lagi"],
  };
  const get = key => archive.querySelector("[data-archive-" + key + "]");
  const select = get("select"), cards = get("cards"), message = get("message"), retry = get("retry");
  const controls = get("controls"), prev = get("prev"), next = get("next");
  const pages = Number(archive.dataset.pages);
  // i18n-lite selects the UI language before this deferred module runs.
  const language = document.querySelector(".lang-select")?.value || (() => {
    let saved;
    try { saved = localStorage.getItem("poseidon_lang"); } catch (_) {}
    return [new URL(location.href).searchParams.get("lang"), saved, navigator.language?.slice(0,2), "en"].find(l => Object.hasOwn(labels,l));
  })();
  const copy = labels[language];
  get("label").textContent = copy[0];
  prev.setAttribute("aria-label", copy[2]);
  next.setAttribute("aria-label", copy[3]);
  retry.textContent = copy[6];
  controls.hidden = false;
  let page = 1, rendered = language === "ro" ? 1 : 0, sequence = 0;
  function navigate(url) {
    history.pushState(null,"",url);
    render();
  }
  function pageUrl(number) {
    const url = new URL(location.href);
    url.hash = "";
    if (number === 1) url.searchParams.delete("p");
    else url.searchParams.set("p",number);
    return url;
  }
  prev.onclick = () => navigate(pageUrl(page-1));
  next.onclick = () => navigate(pageUrl(page+1));
  select.onchange = () => {
    const option = select.selectedOptions[0];
    if (!option.dataset.page) return;
    const url = pageUrl(Number(option.dataset.page));
    url.hash = option.value;
    navigate(url);
  };
  retry.onclick = render;
  async function render() {
    const request = ++sequence;
    const url = new URL(location.href);
    const anchor = /^#m\d+$/.test(url.hash) ? url.hash.slice(1) : "";
    const target = anchor ? [...select.options].find(option => option.value === anchor) : null;
    const requested = Number(target?.dataset.page || url.searchParams.get("p") || 1);
    page = Number.isSafeInteger(requested) && requested >= 1 && requested <= pages ? requested : 1;
    select.value = target ? anchor : "";
    prev.disabled = page === 1;
    next.disabled = page === pages;
    get("page").textContent = copy[1] + " " + page + " / " + pages;
    retry.hidden = true;
    if (page !== rendered) {
      cards.hidden = true;
      message.hidden = false;
      message.textContent = copy[4];
      try {
        const response = await fetch("pagini/" + archive.dataset.archiveDay + "/" + language + "-" + page
          + ".json?v=" + archive.dataset.revision);
        if (!response.ok) throw Error();
        const body = await response.json();
        if (typeof body !== "string" || !body.startsWith('<div class="pro-archive-match"')) throw Error();
        if (request !== sequence) return;
        cards.innerHTML = body;
        rendered = page;
        window.dispatchEvent(new Event("poseidon:archive-page"));
      } catch (_) {
        if (request === sequence) { message.textContent = copy[5]; retry.hidden = false; }
        return;
      }
    }
    message.hidden = true;
    cards.hidden = false;
    if (target) requestAnimationFrame(() => {
      const match = document.getElementById(anchor);
      if (!match || request !== sequence) return;
      match.scrollIntoView();
      // The translated Pro panels can shrink the cards above a deep link.
      // Keep the heading visible during initial layout only, never after user input.
      if (typeof MutationObserver === "undefined" || match.querySelector("[data-pro-enhanced]")) return;
      const events = ["wheel", "touchstart", "pointerdown", "keydown"];
      let frame = 0;
      const observer = new MutationObserver(() => {
        if (!frame) frame = requestAnimationFrame(alignAfterRender);
      });
      const timeout = setTimeout(stop, 8000);
      function alignAfterRender() {
        frame = 0;
        if (request !== sequence || !match.isConnected) return stop();
        const top = match.getBoundingClientRect().top;
        if (top < -1 || top >= innerHeight) match.scrollIntoView();
        if (match.querySelector("[data-pro-enhanced]")) stop();
      }
      function stop() {
        clearTimeout(timeout);
        cancelAnimationFrame(frame);
        observer.disconnect();
        for (const name of events) window.removeEventListener(name, stop, true);
      }
      for (const name of events) window.addEventListener(name, stop, {capture:true, passive:true});
      observer.observe(cards, {subtree: true, childList: true, attributeFilter: ["data-pro-enhanced"]});
    });
  }
  window.addEventListener("popstate",render);
  window.addEventListener("hashchange",render);
  render();
})();
