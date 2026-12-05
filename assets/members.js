/* POSEIDON — zona de membri pe site (28 sept 2026). Script clasic (fără module) ca să fie gata înaintea lui app.js.
   Basic ($5) = toate meciurile zilei cu probabilități + simulator; Pro ($20) = și analizele. Evidența cine plătește și
   până când o ține PATREON: la login worker-ul întreabă Patreon și dă un token semnat pe 7 zile; când expiră, un click
   „Intră cu Patreon” îl reînnoiește (Patreon ține sesiunea). Un abonament oprit se stinge deci în cel mult 7 zile. */
(function (root) {
  const MEMBERS_API = "https://poseidon-members.poseidonstats.workers.dev";                       // se completează după `wrangler deploy`: https://poseidon-members.<cont>.workers.dev
  const CHEIE = "poseidon_members_token";
  const WEB_FREE_DAY = "2026-11-22";
  const WEB_FREE_START = Date.parse("2026-11-22T00:00:00+02:00");
  const WEB_FREE_END = Date.parse("2026-11-23T00:00:00+02:00");

  function webFreeDay() {
    const now = Date.now();
    return now >= WEB_FREE_START && now < WEB_FREE_END && tierDinToken(token()) !== "pro"
      ? WEB_FREE_DAY : null;
  }

  function getWebFree(resource, signal) {
    const day = webFreeDay();
    if (!day || !/^(?:predictions|analize|dosare|dosar\/[1-9][0-9]*)$/.test(resource) ||
        (resource === "predictions" && tierDinToken(token()))) {
      throw new Error("Web offer unavailable");
    }
    return fetch(MEMBERS_API + "/api/web-free/" + day + "/" + resource, {
      credentials: "omit", cache: "no-store", signal,
    });
  }

  function tokenDinUrl(search) {
    try { return new URLSearchParams(search || "").get("members_token") || null; } catch { return null; }
  }
  // 29 sept 2026 — FIX cursă: app.js pornește renderIndex() la încărcarea scriptului (nu la DOMContentLoaded), deci tokenul din
  // URL trebuie salvat SINCRON, aici, înainte să se execute app.js; altfel prima pagină după login vine cu lacăte.
  function captureaza(search, storage) {
    const t = tokenDinUrl(search);
    if (t) { try { storage.setItem(CHEIE, t); } catch {} }
    return t;
  }
  function _unb64u(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/"); s += "=".repeat((4 - s.length % 4) % 4);
    return (typeof atob === "function") ? atob(s) : Buffer.from(s, "base64").toString("binary");
  }
  function tierDinToken(token, acum) {
    try {
      if (!token) return null;
      const p = JSON.parse(decodeURIComponent(escape(_unb64u(String(token).split(".")[0]))));
      const now = acum ?? Math.floor(Date.now() / 1000);
      return p && p.exp > now && (p.tier === "basic" || p.tier === "pro") ? p.tier : null;
    } catch { return null; }
  }
  async function incarcaPredictii({ api, token, publicUrl, fetchImpl, sterge, onAccess, edition, publicEdition }) {
    const f = fetchImpl || ((u, o) => fetch(u, o));
    const report = detail => { try { if (onAccess) onAccess(detail); } catch {} };
    let eroare = null;
    if (api && token) {
      let responseReceived = false;
      try {
        const path = /^\d{4}-\d{2}-\d{2}$/.test(edition) ? "/api/predictions/" + edition : "/api/predictions";
        const r = await f(api + path, { headers: { authorization: "Bearer " + token }, cache: "no-store" });
        responseReceived = true;
        if (r.ok) {
          const data = await r.json();
          if (r.status === 200) report({ outcome: "verified", status: 200 });
          return { sursa: "membru", data };
        }
        if (r.status === 401 || r.status === 403) sterge && sterge();
        eroare = r.status;                                   // 6 oct 2026: 404/5xx la un membru valid NU mai cade tăcut pe public
        report({ outcome: "failure", status: r.status });
      } catch (e) { console.warn("[membri] API indisponibil, cad pe public", e); eroare = "rețea"; report({ outcome: "failure", status: responseReceived ? "invalid-response" : "network" }); }
    }
    if (publicEdition!==undefined) return {sursa:"public",data:publicEdition,eroare};
    try {
      const r = await f(publicUrl, { cache: "no-cache" });
      return { sursa: "public", data: r.ok ? await r.json() : null, eroare };
    } catch { return { sursa: "public", data: null, eroare }; }
  }
  function textBara(tier, api) {
    // textele implicite sunt în română; app.js (applyI18n) le rescrie după limba aleasă, prin data-i18n
    if (!tier) return `<span class="members-hint" data-i18n="members.hint">Basic (5 USD/lună pe Patreon) deblochează piețele suplimentare și dosarele statistice. Pro include și analize scrise pentru meciurile selectate.</span>`
      + `<a class="members-sub" href="index.html#abonament" data-i18n="members.sub">Abonează-te</a>`
      + `<a class="members-login" href="${api}/login" data-i18n="members.login">🔑 Ai deja abonament? Intră cu Patreon</a>`;
    const et = tier === "pro" ? `<span class="members-badge" data-i18n="members.badge.pro">💎 Membru Pro</span>` : `<span class="members-badge" data-i18n="members.badge.basic">⭐ Membru Basic</span>`;
    return et + `<a class="members-logout" href="#" data-members-logout data-i18n="members.logout">Ieși</a>`;
  }

  // 15 oct 2026: după „Intră cu Patreon” fără abonament plătit, worker-ul întoarce ?members=none. Textul era fix, în română; acum e
  // traductibil (data-i18n members.none) și spune ce e de făcut: membrii gratuiți nu au acces, plată refuzată → cardul pe Patreon, apoi din nou login.
  function textNone() {
    return `<span class="members-hint members-none" data-i18n="members.none">Contul tău Patreon nu are un abonament activ Basic sau Pro. Membrii gratuiți nu au acces pe site. Dacă plata ți-a fost refuzată, actualizează cardul pe <a href="https://patreon.com/PoseidonPredictions">Patreon</a> și apasă din nou „Intră cu Patreon”.</span>`;
  }

  // ---- doar în browser
  function token() { try { return localStorage.getItem(CHEIE); } catch { return null; } }
  function sterge() { try { localStorage.removeItem(CHEIE); } catch {} }
  if (typeof window !== "undefined") {
    try {
      if (captureaza(window.location.search, localStorage)) history.replaceState({}, "", window.location.pathname + window.location.hash);
    } catch {}
  }
  let loginRequired = false;
  function refreshBar(relogin = loginRequired) {
    loginRequired = relogin;
    if (typeof window === "undefined") return;
    const bara = document.getElementById("members-bar");
    if (bara && MEMBERS_API) {
      const tier = tierDinToken(token());
      if (!tier) sterge();
      const noTier = new URLSearchParams(window.location.search).get("members") === "none";
      const state = tier || (relogin ? "login" : noTier ? "none" : "guest");
      if (bara.dataset.accountState === state) return;
      bara.dataset.accountState = state;
      bara.innerHTML = state === "login"
        ? `<a class="members-login" href="${MEMBERS_API}/login" data-i18n="simplify.activation.login">Intră cu Patreon</a>`
        : textBara(tier, MEMBERS_API) + (noTier ? textNone() : "");
      for (const item of bara.querySelectorAll("[data-i18n]")) {
        const key = item.dataset.i18n;
        const translation = root.t?.(key);
        if (translation && translation !== key) item.innerHTML = translation;
      }
      const out = bara.querySelector("[data-members-logout]");
      if (out) out.addEventListener("click", (e) => { e.preventDefault(); sterge(); location.reload(); });
    }
  }
  const api = {
    MEMBERS_API, tokenDinUrl, captureaza, tierDinToken, incarcaPredictii, textBara, textNone, refreshBar,
    tier: () => tierDinToken(token()),
    webFreeDay, getWebFree, webFreeEnd: WEB_FREE_END,
    getProtected: (path, signal) => fetch(MEMBERS_API + path, {
      headers: { authorization: "Bearer " + token() }, credentials: "omit", cache: "no-store", signal,
    }),
    incarca: async (publicUrl, isCurrent = () => true, edition, publicEdition) => {
      let session = token();
      const sameSession = () => token() === session;
      const result = await incarcaPredictii({
        api: MEMBERS_API, token: session, publicUrl, edition, publicEdition,
        sterge: () => {
          if (isCurrent() && sameSession()) {
            sterge();
            session = null;
          }
        },
        onAccess: detail => {
          if (isCurrent() && sameSession()) root.PoseidonConversion?.access(detail);
        },
      });
      return { ...result, sameSession };
    },
  };
  if (typeof window !== "undefined") { root.PoseidonMembers = api; document.addEventListener("DOMContentLoaded", () => refreshBar()); }
  if (typeof module !== "undefined" && module.exports) module.exports = { tokenDinUrl, captureaza, tierDinToken, incarcaPredictii, textBara, textNone };
})(typeof window !== "undefined" ? window : globalThis);
