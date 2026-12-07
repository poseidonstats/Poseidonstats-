// Teste (înaintea codului) — assets/members.js: tokenul din URL, tier-ul afișat, încărcarea datelor complete cu revenire la public.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { tierDinToken, incarcaPredictii, textBara, textNone } from "../assets/members.js";

const b64u = (o) => Buffer.from(JSON.stringify(o)).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const tokBasic = b64u({ sub: "u1", tier: "basic", exp: 1_900_000_000 }) + ".sig";
const tokExpirat = b64u({ sub: "u1", tier: "basic", exp: 1 }) + ".sig";

function tab(existing) {
  const storage = () => {const m=new Map(); return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
  const localStorage=storage(),sessionStorage=storage(),key="poseidon_members_token";
  if(existing)localStorage.setItem(key,existing);
  const window={location:{search:"?members_token="+tokBasic}};
  runInNewContext(readFileSync(new URL("../assets/members.js",import.meta.url),"utf8"),{
    window,localStorage,sessionStorage,document:{addEventListener(){}},URLSearchParams,atob
  });
  return {api:window.PoseidonMembers,localStorage,sessionStorage,key};
}
test("an unsigned URL cannot establish a member session",()=>{
  const {api,localStorage,sessionStorage,key}=tab();
  assert.equal(api.tier(),null);
  assert.equal(localStorage.getItem(key),null);
  assert.equal(sessionStorage.getItem(key),null);
});

test("tier-ul se citește din token pentru afișare; expirat sau stricat → null", () => {
  assert.equal(tierDinToken(tokBasic, 1_800_000_000), "basic");
  assert.equal(tierDinToken(tokExpirat, 1_800_000_000), null);
  assert.equal(tierDinToken("gunoi", 1_800_000_000), null);
  assert.equal(tierDinToken(null, 1_800_000_000), null);
});

test("membru → datele complete de la API; 401/403 → token șters și date publice; fără token → public", async () => {
  const full = { matches: [{ home_team: "A", prob_home: 0.5 }, { home_team: "B", prob_home: 0.4 }] };
  const pub = { matches: [{ home_team: "A", locked: true }] };
  const fetchImpl = async (url, opt) => {
    if (String(url).endsWith("/api/predictions")) {
      const ok = (opt?.headers?.authorization || "") === "Bearer " + tokBasic;
      return new Response(JSON.stringify(ok ? full : { error: "x" }), { status: ok ? 200 : 401 });
    }
    return new Response(JSON.stringify(pub), { status: 200 });
  };
  const sters = [];
  const r1 = await incarcaPredictii({ api: "https://m.example", token: tokBasic, publicUrl: "data/predictions.json", fetchImpl, sterge: () => sters.push(1) });
  assert.equal(r1.sursa, "membru"); assert.equal(r1.data.matches.length, 2); assert.equal(sters.length, 0);
  const r2 = await incarcaPredictii({ api: "https://m.example", token: "alt.tok", publicUrl: "data/predictions.json", fetchImpl, sterge: () => sters.push(1) });
  assert.equal(r2.sursa, "public"); assert.equal(r2.data.matches[0].locked, true); assert.equal(sters.length, 1);
  const r3 = await incarcaPredictii({ api: "https://m.example", token: null, publicUrl: "data/predictions.json", fetchImpl, sterge: () => sters.push(1) });
  assert.equal(r3.sursa, "public"); assert.equal(sters.length, 1);
  const r4 = await incarcaPredictii({ api: "", token: tokBasic, publicUrl: "data/predictions.json", fetchImpl, sterge: () => {} });
  assert.equal(r4.sursa, "public");                                                     // API neconfigurat încă → public
});

test("un 403 întârziat de la o cerere înlocuită nu șterge sesiunea curentă", async () => {
  let saved = tokBasic;
  let current = true;
  const pending = [];
  const outcomes = [];
  const window = { location: { search: "" }, PoseidonConversion: { access: x => outcomes.push(x.status) } };
  runInNewContext(readFileSync(new URL("../assets/members.js", import.meta.url), "utf8"), {
    window, document: { addEventListener() {} },
    localStorage: { getItem: () => saved, removeItem: () => { saved = null; } },
    fetch: url => url.endsWith("/api/predictions")
      ? new Promise(resolve => pending.push(resolve))
      : Promise.resolve(Response.json({ matches: [] })),
  });
  const older = window.PoseidonMembers.incarca("data/predictions.json", () => current);
  current = false;
  const newer = window.PoseidonMembers.incarca("data/predictions.json");
  pending[1](Response.json({ matches: [] }));
  const accepted = await newer;
  pending[0](new Response(null, { status: 403 }));
  await older;
  assert.equal(saved, tokBasic);
  assert(accepted.sameSession());
  assert.deepEqual(outcomes, [200]);

  saved = "replacement-token";
  assert(!accepted.sameSession());
  const denied = window.PoseidonMembers.incarca("data/predictions.json");
  pending[2](new Response(null, { status: 403 }));
  const fallback = await denied;
  assert.equal(saved, null);
  assert.equal(fallback.sursa, "public");
  assert(fallback.sameSession());
  assert.deepEqual(outcomes, [200, 403]);
});

test("textul din bară: neautentificat → buton de login; basic/pro → etichetă + ieșire", () => {
  const h = textBara(null, "https://m.example");
  assert.match(h, /Basic \(5 USD\/lună pe Patreon\) deblochează piețele suplimentare și dosarele statistice/);
  assert.match(h, /Pro include și analize scrise pentru meciurile selectate/);
  assert.match(h, /href="index.html#abonament"[^>]*>[^<]*Abonează-te/);
  assert.match(h, /Ai deja abonament\? Intră cu Patreon/);
  assert.match(h, /https:\/\/m\.example\/login/);
  assert.match(textBara("basic", "https://m.example"), /Basic/);
  assert.match(textBara("pro", "https://m.example"), /Pro/);
  assert.match(textBara("basic", "https://m.example"), /Ieși/);
});


test("bara de membri e traductibilă: chei data-i18n prezente în toate cele 4 limbi", async () => {
  const fs = await import("node:fs"); const i18n = JSON.parse(fs.readFileSync(new URL("../assets/i18n.json", import.meta.url), "utf8"));
  const h0 = textBara(null, "https://m.example"), hb = textBara("basic", "https://m.example"), hp = textBara("pro", "https://m.example");
  for (const k of ["members.hint", "members.sub", "members.login"]) assert.match(h0, new RegExp(`data-i18n="${k}"`));
  assert.match(hb, /data-i18n="members.badge.basic"/); assert.match(hp, /data-i18n="members.badge.pro"/); assert.match(hb, /data-i18n="members.logout"/);
  for (const lang of ["ro", "en", "es", "it"]) for (const k of ["members.hint", "members.sub", "members.login", "members.badge.basic", "members.badge.pro", "members.logout"]) assert.ok(i18n[lang][k], `${lang} ${k}`);
  assert.match(i18n.en["members.login"], /Sign in with Patreon/);
});

test("legacy saved session migrates to this tab without using URL credentials",()=>{
  const {api,localStorage,sessionStorage,key}=tab(tokBasic);
  assert.equal(api.tier(),"basic");
  assert.equal(localStorage.getItem(key),null);
  assert.equal(sessionStorage.getItem(key),tokBasic);
});

test("după login fără abonament (?members=none) mesajul e traductibil în toate cele 6 limbi și spune ce e de făcut", async () => {
  const fs = await import("node:fs"); const i18n = JSON.parse(fs.readFileSync(new URL("../assets/i18n.json", import.meta.url), "utf8"));
  const h = textNone();
  assert.match(h, /data-i18n="members.none"/); assert.match(h, /patreon\.com\/PoseidonPredictions/);
  for (const lang of ["ro", "en", "es", "it", "fr", "id"]) {
    assert.ok(i18n[lang]["members.none"], `${lang} members.none`);
    assert.match(i18n[lang]["members.none"], /patreon\.com\/PoseidonPredictions/, `${lang}: link spre Patreon`);
    assert.ok(i18n[lang]["members.none"].includes(i18n[lang]["members.login"].split("? ").pop()), `${lang}: numește butonul de login exact ca în bară`);
  }
});


test("selected previous edition supplies only public data to guests and uses dated private endpoint for both member tiers", async () => {
  const day="2026-12-04", feed={matches:[{fixture_id:7,locked:true}]};
  for (const tier of ["guest","basic","pro"]) {
    const paths=[];
    const result=await incarcaPredictii({api:"https://m.example",edition:day,token:tier==="guest" ? null : "test-"+tier,
      publicEdition:feed, fetchImpl:async(url,options)=>{
        paths.push(url);assert.equal(options.headers.authorization,"Bearer test-"+tier);
        return Response.json({matches:[{fixture_id:7,prob_btts:0.6}]});
      }});
    assert.deepEqual(paths,tier==="guest" ? [] : ["https://m.example/api/predictions/"+day]);
    assert.equal(result.sursa,tier==="guest" ? "public" : "membru");
    assert.equal(result.data.matches[0].prob_btts,tier==="guest" ? undefined : 0.6);
  }
  const rejected=await incarcaPredictii({api:"https://m.example",edition:day,token:"test-basic",publicEdition:feed,
    fetchImpl:async()=>new Response(null,{status:403})});
  assert.equal(rejected.sursa,"public");assert.equal(rejected.data,feed);
});
