/* Public responses only. Keep the homepage and its versioned assets together. */
const CACHE = "poseidon-v162";
const RELEASE = "20261229-count";
const PREVIOUS_CACHE = "poseidon-v161";
const PREVIOUS_RELEASE = "20261228-pro";
// Update with RELEASE when these static files change. The daily dictionary is validated separately.
const RELEASE_ASSET_SHA256 = {
  "assets/site-navigation.js": "93f3b74feef30a1125e28286f0feee0df70b6341380dd08d84c8f5b9246299d9",
  "assets/site-navigation.css": "d7d3b8b5a0851d54af7566b497d88c8a1090369ca896b31785d954fc761f9498",
  "assets/track-recent.js": "14dbafefe81b6f209beb67e7d18333b05dfa5a4f19f212add7a76575ab4e373e",
  "assets/home-fixtures.js": "59f8e56529a57d064ade26fec4f914df6c4b8765eeb9a43028fcb90b3d156bd8",
  "assets/home-fixtures.css": "76db5bf36909015cfde5bd8c1879fc5b1062465a3466a1f218054b4c5804e193",
  "assets/app.js": "3bb586f4c3ac666bf4440ec724e12f261417c8b57a26c26667cf905d0248f457",
  "assets/home-dashboard.js": "80d1aaf806261c360f3108eb6942d137d04e1e4285f98c0141fe4e5e985ebd2f",
  "assets/i18n-lite.js": "a9fd47489fe3ffb2ac5f57b889b81c1e56b53f25facca4c8a66449a65bf89995",
  "assets/member-dossier.css": "52cf82902b2790ee605e4d08e197db0504df3615e09da163fdd9d05e4e49ad78",
  "assets/member-dossier.js": "bb5a8c88e2d114b787b27a3115d5ed8f8fdaa5bef2acc74647fb3a1e80559a3f",
  "assets/pro-report.js": "78bb6fffda2238aac7cf918f0ec5fe00a8af03502084da426329d364728a38e2",
  "assets/pro-context.js": "85883d7956fd08c68addc2966880103308b678f902c92eb4a3c68d719c3c987c",
  "assets/home-modern.css": "c01eb31916b150d2d23bbbaefce418bb4aeb8cf01a506e34a9bd5b8a5336658e",
  "assets/members.js": "d16c6620879d2a4c3acc61e6247c2633488907a45bd559ecf2a11d118a6007e5",
  "assets/home-watchlist.js": "ab2473d038e3c2ac0f2d465dd35afd7ed616d38926a270c81ea9190465be35db",
  "assets/pro-report.css": "0354032afbda4e020f84c16c62960f6bf0d42256578e32b9843b76c3721b7939",
  "assets/conversion.js": "5acd35633ae6673de5b4c24f9d356a135c6bef2786cc893a236c06efeb9b9028",
  "assets/country-label.js": "8d2bc3956ddfab93f81fb7341b677a12ecb8525bdb603e05ca93b4401c8d34bd",
  "assets/home-visitor.css": "13ceb76712d5a83bdef25f2aab3b7c33515109ffa541bc7989083f30e4c59ca0",
  "assets/home-visitor.js": "e5229a877ac576adc5c7466a35d0356161c2adc4719c903b189c677e8a49cf6f",
  "assets/home-prematch.css": "649d9314ae304b56328c8dc25eee217128e1475f4e5770ed2d6ef41f2613fb38",
  "assets/home-prematch.js": "463709ac817683543915fc3a36c1feef039982151a5405538b9b2c47b6d369ad",
  "assets/home-ticket-search.js": "886a9cb3bc4d99f266b26f794cf08f235c5aa80e0738011557b39f4fcb085e3c",
  "assets/home-last-result.js": "5b305adaee6d0505a375eac3118207a0aa4d9a65217d92a50cf79c5d9fd42ff0",
  "assets/citire.js": "c04076fc22bc2e93904cba4d98c780302ba8d80b9d30798cb67c2e0e06a82f10",
  "assets/pages-modern.css": "d7235a941fc1ae9b47cd53e0df447dbddeb6164f36814f3f99ffedcf2c0e8983",
  "assets/archive-pages.js": "ec2af7d1c92ed9205423709c800bebca4bbb0b6c98a254e6835b3e37f611563b",
  "assets/pro-membership-promo.js": "8243237fa0502e7f21486a22e1a3d05c00456289603a92bd687ef23b23246e2a",
  "assets/pro-membership-promo.css": "a8c49ea1f8c7d15beef0cba82ff5384f74675305fe543bb36c6929c899e18c3a",
  "assets/app-offer.css": "3298fd3db4873bc7f5d04fb95ac7b399aa3beaeb69dab3af90ff42ddb176fc15",
  "assets/public-editorial-b.js": "b86ddf8a881833284c2252b1aa1188d9aba173a266dd2849c386185298150399"
};
const PREVIOUS_ASSET_SHA256 = {
  "assets/site-navigation.js": "93f3b74feef30a1125e28286f0feee0df70b6341380dd08d84c8f5b9246299d9",
  "assets/site-navigation.css": "d7d3b8b5a0851d54af7566b497d88c8a1090369ca896b31785d954fc761f9498",
  "assets/track-recent.js": "14dbafefe81b6f209beb67e7d18333b05dfa5a4f19f212add7a76575ab4e373e",
  "assets/home-fixtures.js": "9b3e49b24794e85a890efd7633c271894b0c606c9cb3d879fcea2bbd3e49b4e7",
  "assets/home-fixtures.css": "e80fa1f658faeb437d5b14c21208f63a4be3e77ddfa799b1bf3e55d626734ac0",
  "assets/app.js": "375d18da1ed28a86d497a6d30038ac8a3e71f2693899d856d967d140d7ad8161",
  "assets/home-dashboard.js": "80d1aaf806261c360f3108eb6942d137d04e1e4285f98c0141fe4e5e985ebd2f",
  "assets/i18n-lite.js": "a9fd47489fe3ffb2ac5f57b889b81c1e56b53f25facca4c8a66449a65bf89995",
  "assets/member-dossier.css": "52cf82902b2790ee605e4d08e197db0504df3615e09da163fdd9d05e4e49ad78",
  "assets/member-dossier.js": "bb5a8c88e2d114b787b27a3115d5ed8f8fdaa5bef2acc74647fb3a1e80559a3f",
  "assets/pro-report.js": "78bb6fffda2238aac7cf918f0ec5fe00a8af03502084da426329d364728a38e2",
  "assets/pro-context.js": "85883d7956fd08c68addc2966880103308b678f902c92eb4a3c68d719c3c987c",
  "assets/home-modern.css": "c01eb31916b150d2d23bbbaefce418bb4aeb8cf01a506e34a9bd5b8a5336658e",
  "assets/members.js": "d16c6620879d2a4c3acc61e6247c2633488907a45bd559ecf2a11d118a6007e5",
  "assets/home-watchlist.js": "ab2473d038e3c2ac0f2d465dd35afd7ed616d38926a270c81ea9190465be35db",
  "assets/pro-report.css": "0354032afbda4e020f84c16c62960f6bf0d42256578e32b9843b76c3721b7939",
  "assets/conversion.js": "5acd35633ae6673de5b4c24f9d356a135c6bef2786cc893a236c06efeb9b9028",
  "assets/country-label.js": "8d2bc3956ddfab93f81fb7341b677a12ecb8525bdb603e05ca93b4401c8d34bd",
  "assets/home-visitor.css": "13ceb76712d5a83bdef25f2aab3b7c33515109ffa541bc7989083f30e4c59ca0",
  "assets/home-visitor.js": "e5229a877ac576adc5c7466a35d0356161c2adc4719c903b189c677e8a49cf6f",
  "assets/home-prematch.css": "649d9314ae304b56328c8dc25eee217128e1475f4e5770ed2d6ef41f2613fb38",
  "assets/home-prematch.js": "463709ac817683543915fc3a36c1feef039982151a5405538b9b2c47b6d369ad",
  "assets/home-ticket-search.js": "886a9cb3bc4d99f266b26f794cf08f235c5aa80e0738011557b39f4fcb085e3c",
  "assets/home-last-result.js": "5b305adaee6d0505a375eac3118207a0aa4d9a65217d92a50cf79c5d9fd42ff0",
  "assets/citire.js": "c04076fc22bc2e93904cba4d98c780302ba8d80b9d30798cb67c2e0e06a82f10",
  "assets/pages-modern.css": "d7235a941fc1ae9b47cd53e0df447dbddeb6164f36814f3f99ffedcf2c0e8983",
  "assets/archive-pages.js": "ec2af7d1c92ed9205423709c800bebca4bbb0b6c98a254e6835b3e37f611563b",
  "assets/pro-membership-promo.js": "8243237fa0502e7f21486a22e1a3d05c00456289603a92bd687ef23b23246e2a",
  "assets/pro-membership-promo.css": "a8c49ea1f8c7d15beef0cba82ff5384f74675305fe543bb36c6929c899e18c3a",
  "assets/app-offer.css": "3298fd3db4873bc7f5d04fb95ac7b399aa3beaeb69dab3af90ff42ddb176fc15",
  "assets/public-editorial-b.js": "b86ddf8a881833284c2252b1aa1188d9aba173a266dd2849c386185298150399"
};
const HOME_PATHS = ["", "index.html", "meciuri.html"];
const HOME_ASSETS = [
  "assets/country-label.js",
  "assets/members.js",
  "assets/app.js",
  "assets/home-modern.css",
  "assets/home-visitor.css",
  "assets/home-visitor.js",
  "assets/home-dashboard.js",
  "assets/home-watchlist.js",
  "assets/conversion.js",
  "assets/member-dossier.css",
  "assets/member-dossier.js",
  "assets/pro-membership-promo.js",
  "assets/pro-membership-promo.css",
];
const FIXTURE_LIST_ASSETS = [
  "assets/app-offer.css",
  "assets/home-prematch.css",
  "assets/home-fixtures.css",
  "assets/home-fixtures.js",
  "assets/public-editorial-b.js",
];
const I18N_PATH = "assets/i18n.json";
const RELEASE_PATHS = new Set([...Object.keys(RELEASE_ASSET_SHA256), I18N_PATH]);
const SHELL = [
  "./",
  "./index.html",
  "./meciuri.html",
  "./simulator.html",
  "./istoric.html",
  "./track-record.html",
  "./metodologie.html",
  "./terms.html",
  "./assets/style.css",
  "./assets/home-modern.css",
  "./assets/app-store-badge.svg",
  "./assets/stadium-night.png",
  "./assets/prematch-stadium.webp",
  "./assets/pages-modern.css",
  "./assets/pro-report.css",
  "./assets/pro-report.js",
  "./assets/pro-context.js",
  "./assets/app.js",
  "./assets/i18n-lite.js",
  "./assets/i18n.json",
  "./assets/country-label.js",
  "./assets/citire.js",
  "./assets/conversion.js",
  "./assets/home-dashboard.js",
  "./assets/home-visitor.css",
  "./assets/home-visitor.js",
  "./assets/home-watchlist.js",
  "./assets/members.js",
  "./assets/member-dossier.js",
  "./assets/member-dossier.css",
  "./manifest.json",
];
const LEGACY_CACHE = "poseidon-v111";
const SCOPE = new URL(self.registration.scope);
const OFFLINE_COPY = {
  ro: ["Nu ai conexiune la internet", "Pagina cerută nu este disponibilă offline.", "Încearcă din nou", "Acasă"],
  en: ["You’re offline", "This page isn’t available offline.", "Try again", "Home"],
  es: ["No tienes conexión", "Esta página no está disponible sin conexión.", "Volver a intentar", "Inicio"],
  it: ["Sei offline", "Questa pagina non è disponibile offline.", "Riprova", "Home"],
  fr: ["Vous êtes hors ligne", "Cette page est indisponible hors ligne.", "Réessayer", "Accueil"],
  id: ["Anda sedang offline", "Halaman ini tidak tersedia saat offline.", "Coba lagi", "Beranda"],
};

function relativePath(url) {
  return url.origin === SCOPE.origin && url.pathname.startsWith(SCOPE.pathname)
    ? url.pathname.slice(SCOPE.pathname.length)
    : null;
}

function releaseUrl(path, version) {
  const url = new URL(path, SCOPE);
  url.searchParams.set("release", version);
  return url.href;
}

// A later deployment can deliver HTML while this worker is still active. Only
// earlier dated tags and the two earlier tags from this release day are aliases.
function isArchivedAssetVersion(url) {
  if (url.searchParams.size !== 1) return false;
  const version = url.searchParams.get("v") ?? url.searchParams.get("release");
  const dated = /^(\d{8})(?:[a-z][a-z0-9-]*|-[a-z0-9-]+)?$/i.exec(version || "");
  return Boolean(dated && (dated[1] < RELEASE.slice(0, 8)
    || version === "20261202" || version === "20261202-patreon"));
}

function isPublicPath(path) {
  return path !== null && (path === "" || path === "index" || path === "meciuri" || /^(?:assets|data|analize|predictii|en)\//.test(path)
    || /^(?:index|meciuri|simulator|istoric|track-record|metodologie|statistici-pariuri|terms|privacy)\.html$/.test(path)
    || path === "manifest.json");
}

function isPublicRequest(request) {
  const url = new URL(request.url);
  const path = relativePath(url);
  if (path === null || request.method !== "GET" || request.headers.has("authorization")
      || url.searchParams.has("members_token")) return false;
  return isPublicPath(path);
}

function cacheable(response) {
  return response.ok && !/\b(?:no-store|private)\b/i.test(response.headers.get("cache-control") || "")
    && (!response.url || isPublicPath(relativePath(new URL(response.url))));
}

async function hasDigest(response, expected) {
  const bytes = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
  const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
  return hash === expected;
}

async function matchesRelease(path, response, version = RELEASE) {
  if (!cacheable(response)) return false;
  if (HOME_PATHS.includes(path)) {
    const html = await response.clone().text();
    const assets = path === "meciuri.html" ? [...HOME_ASSETS, "assets/citire.js"] : [...HOME_ASSETS, ...FIXTURE_LIST_ASSETS];
    return assets.every(asset => html.includes(`${asset}?release=${RELEASE}"`));
  }
  if (path === I18N_PATH) {
    const dictionary = await response.clone().json().catch(() => null);
    if (!["ro", "en"].every(lang => Boolean(dictionary?.[lang]?.["redesign.edition.resultPending"]))) return false;
    return ["ro", "en", "es", "it", "fr", "id"]
      .every(lang => Boolean(dictionary?.[lang]?.["pro.search.one"] && dictionary?.[lang]?.["webfree.banner"]
        && dictionary?.[lang]?.["webfree.dossiers"] && dictionary?.[lang]?.["webfree.pro"]
        && dictionary?.[lang]?.["webfree.ended"] && dictionary?.[lang]?.["dashboard.market.btts"]
        && dictionary?.[lang]?.["dashboard.watch.title"] && dictionary?.[lang]?.["dashboard.analysis.preview.read"]
        && dictionary?.[lang]?.["matchlist.back"] && dictionary?.[lang]?.["matchlist.halfUnavailable"]
        && dictionary?.[lang]?.["matchlist.readFreePro"] && dictionary?.[lang]?.["visitor.home.started"]
        && dictionary?.[lang]?.["conversion.basic.summary"] && dictionary?.[lang]?.["conversion.pro.summary"]
        && dictionary?.[lang]?.["visitor.home.verifiedAnalyses"]
        && dictionary?.[lang]?.["prematch.title"]
        && dictionary?.[lang]?.["ist.dayTotal"]
        && (version === PREVIOUS_RELEASE || dictionary?.[lang]?.["proPromo.dec28End"])
        && (version === PREVIOUS_RELEASE || ["today.title", "today.freeOdds", "today.unlock", "today.noPro"].every(key => Boolean(dictionary?.[lang]?.[key])))
        && (version === PREVIOUS_RELEASE || ["visitor.home.proofTitle", "visitor.home.proofLink",
          "comparison.resultTitle", "comparison.membership", "comparison.webCheckout"]
          .every(key => Boolean(dictionary?.[lang]?.[key])))
        && (version === PREVIOUS_RELEASE || ["basicText", "pick", "homeText", "awayText", "result", "timing"]
          .every(key => Boolean(dictionary?.[lang]?.[`comparison.s04bvb.${key}`])))
        && (["title", "basic", "pro", "basicText", "proText", "result", "archive", "timing"]
          .every(key => Boolean(dictionary?.[lang]?.[`comparison.${key}`])) && dictionary?.[lang]?.["istoric.recent"] && dictionary?.[lang]?.["istoric.recentPeriod"]
          && ["freeTitle", "freeNote", "freeTotal"]
          .every(key => Boolean(dictionary?.[lang]?.[`dashboard.chart.${key}`]))
          && ["title", "freeTitle", "freeOne", "free", "empty", "basic", "pro", "lockedTitle", "lockedMore", "lockedLess", "previousEdition", "unlockBasic"]
            .every(key => Boolean(dictionary?.[lang]?.[`visitor.home.${key}`])))));
  }
  return hasDigest(response, RELEASE_ASSET_SHA256[path]);
}

async function fetchRelease(request, path, cache, fallbackKey = request) {
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (await matchesRelease(path, response)) {
      await cache.put(fallbackKey, response.clone());
      return response;
    }
  } catch (_) {
    // Use the installed release on a network or cache write failure.
  }
  return (await cache.match(fallbackKey)) || offlineResponse(request);
}

function offlineResponse(request) {
  const headers = { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" };
  if (request.mode !== "navigate") return new Response("", { status: 503, headers });
  headers["content-type"] = "text/html; charset=utf-8";
  return new Response(`<!doctype html>
<html lang="ro"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${OFFLINE_COPY.ro[0]} · POSEIDON</title>
<style>
  body{margin:0;background:#051725;color:#eef5f8;font:1rem/1.55 system-ui,sans-serif}
  main{max-width:34rem;padding:2rem;margin:clamp(2rem,14vh,9rem) auto}
  h1{line-height:1.2} .actions{display:flex;flex-wrap:wrap;gap:.8rem}
  .actions>*{display:inline-grid;place-items:center;min-height:44px;padding:0 .85rem;border:1px solid #b4d3e6;border-radius:.4rem;font:inherit}
  button{background:#d9eef9;color:#051725;cursor:pointer} a{color:#eef5f8}
  :focus-visible{outline:3px solid #f2dc98;outline-offset:3px}
</style>
</head><body><main>
<h1>${OFFLINE_COPY.ro[0]}</h1><p>${OFFLINE_COPY.ro[1]}</p>
<div class="actions"><button type="button">${OFFLINE_COPY.ro[2]}</button><a href="${SCOPE.pathname}">${OFFLINE_COPY.ro[3]}</a></div>
</main><script>
const messages=${JSON.stringify(OFFLINE_COPY)};
let preferred;
try { preferred=localStorage.getItem("poseidon_lang"); } catch {}
const fallback=(navigator.language||"ro").slice(0,2).toLowerCase();
const lang=Object.hasOwn(messages,preferred)?preferred:Object.hasOwn(messages,fallback)?fallback:"en";
const [title, explanation, retry, home]=messages[lang];
document.documentElement.lang=lang;
document.title=title+" · POSEIDON";
document.querySelector("h1").textContent=title;
document.querySelector("p").textContent=explanation;
document.querySelector("a").textContent=home;
const button=document.querySelector("button");
button.textContent=retry;
button.addEventListener("click",()=>location.reload());
</script></body></html>`, { status: 503, headers });
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // The home entry points, catalog and the scoped assets must be ready before activation.
    const requiredPaths = [...HOME_PATHS, ...RELEASE_PATHS];
    await Promise.all(requiredPaths.map(async path => {
      const request = new Request(RELEASE_PATHS.has(path) ? releaseUrl(path, RELEASE) : new URL(path, SCOPE),
        { cache: "reload" });
      const response = await fetch(request);
      if (!await matchesRelease(path, response)) throw new Error("Release resource unavailable: " + path);
      await cache.put(request, response.clone());
      if (RELEASE_PATHS.has(path)) await cache.put(new URL(path, SCOPE).href, response);
    }));
    await Promise.allSettled(SHELL.filter(path => !requiredPaths.includes(relativePath(new URL(path, SCOPE)))).map(async path => {
      const request = new Request(new URL(path, SCOPE), { cache: "reload" });
      const response = await fetch(request);
      if (cacheable(response)) await cache.put(request, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    if (keys.includes(PREVIOUS_CACHE)) {
      const [old, current] = await Promise.all([caches.open(PREVIOUS_CACHE), caches.open(CACHE)]);
      // An old URL may contain current bytes during rollout. Verify the body.
      await Promise.allSettled(Object.entries(PREVIOUS_ASSET_SHA256).map(async ([path, expected]) => {
        const url = releaseUrl(path, PREVIOUS_RELEASE);
        for (const key of [url, new URL(path, SCOPE).href]) {
          const response = await old.match(key);
          if (!response || !cacheable(response) || !await hasDigest(response, expected)) continue;
          await current.put(url, response);
          break;
        }
      }));
      const visits = (await old.keys()).filter(request => isPublicRequest(request) &&
        /^(?:analize|predictii|en|data)\//.test(relativePath(new URL(request.url))));
      await Promise.allSettled(visits.map(async request => {
        if (await current.match(request)) return;
        const response = await old.match(request);
        if (response && cacheable(response)) await current.put(request, response);
      }));
      const dictionaryUrl = releaseUrl(I18N_PATH, PREVIOUS_RELEASE);
      const dictionary = await old.match(dictionaryUrl);
      if (dictionary && await matchesRelease(I18N_PATH, dictionary, PREVIOUS_RELEASE)) await current.put(dictionaryUrl, dictionary);
    }
    if (keys.includes(LEGACY_CACHE)) {
      const [old, current] = await Promise.all([caches.open(LEGACY_CACHE), caches.open(CACHE)]);
      const requests = await old.keys();
      // Preserve previously visited public pages and their assets during the upgrade.
      await Promise.allSettled(requests.filter(isPublicRequest).map(async request => {
        if (await current.match(request)) return;
        const response = await old.match(request);
        if (response && cacheable(response)) await current.put(request, response);
      }));
    }
    await Promise.all(keys.filter(key => /^poseidon-v\d+$/.test(key) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (!isPublicRequest(request)) return;
  const url = new URL(request.url);
  const path = relativePath(url);
  const entry = path === "index" || path === "meciuri" ? path + ".html" : path;
  if (request.mode === "navigate" && HOME_PATHS.includes(entry)) {
    event.respondWith(caches.open(CACHE).then(cache => fetchRelease(request, entry, cache, new URL(entry, SCOPE).href)));
    return;
  }
  const singleVersion = url.searchParams.size === 1;
  const currentRelease = singleVersion && url.searchParams.get("release") === RELEASE;
  const previousRelease = singleVersion && url.searchParams.get("release") === PREVIOUS_RELEASE;
  if (RELEASE_PATHS.has(path) && (currentRelease || previousRelease)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      // The daily publisher also updates the public audit copy in the dictionary.
      if (path === I18N_PATH && currentRelease) return fetchRelease(request, path, cache);
      // Older pages must use the corrected Patreon deadline, including offline.
      if (previousRelease && path === "assets/pro-membership-promo.js") {
        const promoUrl = releaseUrl(path, RELEASE);
        return (await cache.match(promoUrl)) || fetchRelease(promoUrl, path, cache);
      }
      const existing = await cache.match(request);
      if (existing) return existing;
      // Older archived pages can reuse an asset when both releases expect identical bytes.
      if (previousRelease) {
        const expected = PREVIOUS_ASSET_SHA256[path];
        // Pages generated yesterday still request the same application and dictionary contracts.
        const compatible = path === I18N_PATH || [
          "assets/app.js", "assets/members.js", "assets/member-dossier.js", "assets/home-visitor.js"
        ].includes(path);
        if (!compatible && (!expected || expected !== RELEASE_ASSET_SHA256[path])) return offlineResponse(request);
        const currentUrl = releaseUrl(path, RELEASE);
        return (await cache.match(currentUrl)) || fetchRelease(currentUrl, path, cache);
      }
      return fetchRelease(request, path, cache);
    })());
    return;
  }
  // Older editorial HTML keeps its original asset query. These shared modules
  // are backwards compatible; use this installation's verified bytes, also offline.
  if (RELEASE_PATHS.has(path) && isArchivedAssetVersion(url)) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const current = releaseUrl(path, RELEASE);
      if (path === I18N_PATH) return fetchRelease(current, path, cache);
      return (await cache.match(current)) || fetchRelease(current, path, cache);
    }));
    return;
  }
  const network = fetch(request);
  const cache = caches.open(CACHE);
  event.waitUntil(network.then(async response => {
    if (cacheable(response)) {
      const copy = response.clone();
      await (await cache).put(request, copy);
    }
  }).catch(() => {}));
  event.respondWith(network.catch(async () => {
    const available = await cache;
    const fingerprinted = path.startsWith("assets/") && isArchivedAssetVersion(url);
    return (await available.match(request)) ||
      ((fingerprinted || (request.mode === "navigate" && singleVersion && url.searchParams.has("lang")))
        && await available.match(url.origin + url.pathname)) ||
      offlineResponse(request);
  }));
});
