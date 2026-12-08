"""Teste (înaintea codului) pentru gen_pro_sample: exemplul de analiză Pro de pe site, reîmprospătat zilnic cu analiza de ieri + rezultatul real."""
import pytest

import gen_pro_sample as G

TEXT = """## 💎 ESMTK – Dabas · NB III - Southeast · 2026-09-27

⚡ **Verdict:** ESMTK (locul 4, 15p) primește o Dabas în cădere liberă. Modelul dă 78% gazdelor.

📊 **Context:** ESMTK 4 (17:9) vs Dabas 10 (12:18). Forma gazdelor: 3 victorii. H2H: ESMTK a luat 4 din 5. Fără absențe.

🧮 **Modelul vs realitate:** Datele verificate confirmă modelul, nu îl contrazic.

🎯 **Picks:**
🔒 **Bază:** 1X (ESMTK nu pierde) — **91%**. Cea mai mare probabilitate din meci.
🎯 **Principal:** Peste 1.5 goluri — **86%**. Banda 85-100% a livrat 87.1%.
💎 **Curajos:** Peste 2.5 goluri — **68%** *(pick de cotă, cu risc asumat)*.
*(Informativ: modelul indică 2-0 ca scor cel mai probabil.)*

👁️ **De urmărit:** Dacă Dabas înscrie prima, ESMTK se deschide.

*informativ · nu sfat de pariere · 18+* """


def test_parseaza_sectiunile():
    p = G.parseaza(TEXT)
    assert p["verdict"].startswith("ESMTK (locul 4, 15p)") and "78%" in p["verdict"]
    assert p["context"].startswith("ESMTK 4 (17:9)") and p["model"].startswith("Datele verificate")
    assert p["picks"][0].startswith("🔒") and len(p["picks"]) == 3 and p["urmarit"].startswith("Dacă Dabas")
    assert G.piata_baza(p["picks"]) == "1X (ESMTK nu pierde)"


@pytest.mark.parametrize("piata,scor,ok", [
    ("1X (ESMTK nu pierde)", (6, 0), True), ("1X", (0, 1), False), ("X2", (1, 1), True), ("12", (2, 2), False),
    ("Peste 1.5 goluri", (1, 0), False), ("Peste 1.5 goluri", (2, 0), True), ("Sub 2.5 goluri", (1, 1), True), ("Sub 2,5 goluri", (2, 1), False),
    ("Ambele înscriu", (1, 1), True), ("GG", (1, 0), False), ("Victorie gazde", (2, 1), True), ("2 (Dabas câștigă)", (0, 3), True),
    ("ESMTK peste 0.5 goluri", (1, 0), None), ("Egal", (1, 1), True),
])
def test_evalueaza_piata(piata, scor, ok):
    assert G.evalueaza(piata, *scor, home="ESMTK", away="Dabas") is ok


def test_alege_prefera_analiza_cu_baza_iesita_si_rezultat_cunoscut():
    items = [{"match": {"fixture_id": 1, "home": "A", "away": "B"}, "analysis": TEXT.replace("1X (ESMTK nu pierde)", "2 (B câștigă)")},
             {"match": {"fixture_id": 2, "home": "C", "away": "D"}, "analysis": TEXT},
             {"match": {"fixture_id": 3, "home": "ESMTK", "away": "Dabas"}, "analysis": TEXT}]
    rez = {1: (3, 0), 3: (2, 0)}                                     # fid 2 fără rezultat; fid 1 baza a picat; fid 3 baza a ieșit
    it, scor, baza, ok = G.alege(items, rez)
    assert it["match"]["fixture_id"] == 3 and scor == (2, 0) and baza == "1X (ESMTK nu pierde)" and ok is True
    it, scor, baza, ok = G.alege(items[:1], rez)                     # doar una cu rezultat, chiar dacă baza a picat
    assert it["match"]["fixture_id"] == 1 and ok is False
    assert G.alege([items[1]], rez) is None                           # fără rezultat → nimic de publicat


def test_html_card_verifica_principalul_si_leaga_acelasi_meci():
    it = {"match": {"fixture_id": 3, "home": "ESMTK", "away": "Dabas", "league": "NB III - Southeast", "country": "Hungary", "date": "2026-09-27"}, "analysis": TEXT}
    h = G.html_card(it, "2026-09-27", (6, 0), True)
    assert "ESMTK – Dabas" in h and "27 septembrie 2026" in h and "rezultat final 6-0" in h
    assert "a ieșit" in h and 'href="analize/2026-09-27.html#m3"' in h
    assert '<strong>Peste 1.5 goluri · 86%</strong>' in h
    assert all(text not in h for text in ("1X (ESMTK nu pierde)", "Curajos:", "91%", "**", "<script"))


def test_preview_static_keeps_one_control_and_full_sourced_details():
    day = "2026-09-27"
    item = {"match": {"fixture_id": 3, "home": "ESMTK", "away": "Dabas", "date": day}, "analysis": TEXT}
    html = G.html_card(item, day, (2, 0), True, compact=True)
    preview, full = html.split('<details class="dossier-context">', 1)
    assert 'class="dashboard-pro-summary pro-card"' in preview
    assert 'Peste 1.5 goluri' in preview and 'ESMTK – Dabas' in preview
    assert all(phrase not in preview for phrase in ('<p>', '86%', 'a ieșit', 'De urmărit', 'publicarea'))
    assert 'Vezi analiza' in full and 'Context:' in full and 'a ieșit' in full
    assert 'Banda 85-100% a livrat 87.1%.' in full
    assert 'Dacă Dabas înscrie prima, ESMTK se deschide.' in full
    assert 'Probabilitatea modelului' in full and '86%' in full
    assert 'pro.card.archived' in full


def test_preview_and_source_markers_refresh_together():
    html = f'{G.PREVIEW_START}prev vechi{G.PREVIEW_END} separat {G.START}card vechi{G.END}'
    refresh = G.injecteaza(html, 'card nou', preview='prev nou')
    assert 'prev nou' in refresh and 'card nou' in refresh and 'separat' in refresh and 'vechi' not in refresh
    assert G.injecteaza(refresh, 'card nou', preview='prev nou') == refresh
    with pytest.raises(SystemExit):
        G.injecteaza(f'{G.START}vechi{G.END}', 'nou', preview='prev')


def test_injecteaza_refuza_fara_markeri_si_e_idempotent_cu_markeri():
    # 6 oct 2026: fără markeri → abort (fallback-ul vechi ștergea blocul „Ce primești pentru 20 $” dintre .pro-card și .pro-disclaimer)
    import pytest
    vechi = ('  <section class="pro-sample">\n    <div class="pro-card">VECHI</div>\n    <div class="plans-pro-detail">BANI</div>\n'
             '    <p class="pro-disclaimer" data-i18n="pro.disclaimer">d</p>\n  </section>\n')
    with pytest.raises(SystemExit):
        G.injecteaza(vechi, '<div class="pro-card">NOU</div>')
    cu = vechi.replace('<div class="pro-card">VECHI</div>', f'{G.START}\n    <div class="pro-card">VECHI</div>\n    {G.END}')
    nou = G.injecteaza(cu, '<div class="pro-card">NOU</div>')
    assert "VECHI" not in nou and "NOU" in nou and "BANI" in nou and 'data-i18n="pro.disclaimer"' in nou
    nou2 = G.injecteaza(nou, '<div class="pro-card">NOU2</div>')
    assert "NOU2" in nou2 and "NOU<" not in nou2 and "BANI" in nou2 and nou2.count(G.START) == 1 and nou2.count(G.END) == 1


def test_piata_baza_scoate_steluțele_din_formatul_real():
    assert G.piata_baza(["🔒 **Bază:** **Peste 1.5 goluri — 88%.** text"]) == "Peste 1.5 goluri"
    assert G.piata_baza(["🔒 **Bază:** 1X (dublă șansă) — **91%**"]) == "1X (dublă șansă)"
    assert G.evalueaza(G.piata_baza(["🔒 **Bază:** **Peste 1.5 goluri — 88%.**"]), 1, 1) is True


def test_lista_pro_azi_cu_lacat_si_injectare_idempotenta():
    rows = [{"home": "ESMTK", "away": "Dabas", "league": "NB III - Southeast", "country": "Hungary", "date": "2026-09-28", "match_date": "2026-09-28T13:00:00Z"},
            {"home": "Kassel", "away": "Hanau", "league": "Oberliga - Hessen", "country": "Germany", "date": "2026-09-28", "match_date": "2026-09-28T16:00:00Z"}]
    h = G.html_lista_pro(rows)
    assert "2 analize" in h and "ESMTK – Dabas" in h and "Kassel – Hanau" in h and "16:00" in h and "19:00" in h and h.count("🔒") >= 2 and "<script" not in h
    assert G.html_lista_pro([]) == ""
    pagina = "<section class=\"pro-sample\">\n    " + G.START + "\n    card\n    " + G.END + "\n    <p class=\"pro-disclaimer\" data-i18n=\"pro.disclaimer\">d</p>\n  </section>"
    p1 = G.injecteaza_lista(pagina, "<div class='pro-today'>L1</div>")
    assert "L1" in p1 and G.LISTA_START in p1 and p1.index(G.END) < p1.index(G.LISTA_START) < p1.index("pro-disclaimer")
    p2 = G.injecteaza_lista(p1, "<div class='pro-today'>L2</div>")
    assert "L2" in p2 and "L1" not in p2 and p2.count(G.LISTA_START) == 1
    assert G.injecteaza_lista(p2, "") == p2                                                  # fără listă → pagina rămâne


def test_html_card_variante_pe_limba_cand_exista_traducere():
    # 7 oct 2026: cu analysis_en cardul are grup de limbi; fără traducere, un singur corp (fără grup)
    it = {"match": {"fixture_id": 3, "home": "ESMTK", "away": "Dabas", "league": "NB III", "country": "Hungary", "date": "2026-09-27"}, "analysis": TEXT}
    h1 = G.html_card(it, "2026-09-27", None)
    assert "data-lang-grup" not in h1 and h1.count('class="pro-visible"') == 1 and 'data-i18n="arhiva.fararez"' in h1
    en = TEXT.replace("**Verdict:**", "**Verdict:** EN-VERSION")
    h2 = G.html_card({**it, "analysis_en": en, "analysis_es": ""}, "2026-09-27", None)
    assert "data-lang-grup" in h2 and 'data-lang="en" hidden' in h2 and 'data-lang="es"' not in h2
    assert "EN-VERSION" in h2 and h2.count('class="pro-visible"') == 2 and 'data-i18n="arhiva.sect.verdict"' in h2


def test_parserul_gaseste_picks_urile_si_in_traduceri():
    """24 oct 2026 (audit): titlul „🎯 **Picks**” e tradus („Pronostici”, „Pilihan”) și parserul literal pierdea picks-urile."""
    import gen_pro_sample as G
    ro = "⚡ **Verdict:** x\n📊 **Context:** y\n🧮 **Model:** z\n🎯 **Picks**\n🔒 **Bază:** **Peste 1.5 — 88%.** a\n🎯 **Principal:** **Peste 2.5 — 70%.** b\n👁️ **De urmărit:** w\n*informativ*"
    it = "⚡ **Verdetto:** x\n📊 **Contesto:** y\n🧮 **Modello:** z\n🎯 **Pronostici**\n🔒 **Base:** **Over 1.5 — 88%.** a\n🎯 **Principale:** **Over 2.5 — 70%.** b\n👁️ **Da seguire:** w\n*informativo*"
    assert len(G.parseaza(ro)["picks"]) == 2 and len(G.parseaza(it)["picks"]) == 2
    assert G.parseaza(it)["model"].startswith("z") and "Pronostici" not in G.parseaza(it)["model"]


def test_exemplul_public_pastreaza_selectia_cand_apare_chitanta(monkeypatch, tmp_path):
    import json

    day = "2026-09-27"
    item = G.PP.cu_provenienta(
        {"analysis": TEXT, "match": {"fixture_id": 3, "home": "ESMTK", "away": "Dabas",
                                    "date": day, "match_date": day + "T12:00:00Z"}},
        {"picks": [{"rol": "Principal", "key": "over_1_5", "piata": "Peste 1,5 goluri", "p": 86}]},
        "a" * 64, captured_at=day + "T04:00:00Z", generated_at=day + "T04:15:00Z",
    )
    path = tmp_path / f"{day}.json"
    path.write_text(json.dumps({"items": [item]}))
    monkeypatch.setattr(G, "ARHIVA", tmp_path)
    monkeypatch.setattr(G, "_public_sample", lambda _: item)

    before, _ = G._incarca(day)
    html_before = G.html_card(before, day, None)
    assert 'data-i18n="pro.card.archived"' in html_before
    assert 'data-i18n="pro.card.publicata0"' not in html_before
    assert '<strong>Peste 1,5 goluri în meci · 86%</strong>' in html_before

    G.PP.marcheaza_livrare(path, [0], "discord", at=day + "T04:25:00Z")
    assert G._incarca(day)[0]["_public_site_delivery"] is None
    G.PP.marcheaza_livrare(path, [0], "site", at=day + "T04:30:00Z")
    after, _ = G._incarca(day)
    assert after["_public_site_delivery"] == day + "T04:30:00+00:00"
    html_after = G.html_card(after, day, None)
    assert 'data-i18n="pro.card.publicata0"' in html_after
    assert '<strong>Peste 1,5 goluri în meci · 86%</strong>' in html_after
    assert all(text not in html_after for text in ("04:30", "archive_sha256", "pro_market_record"))

    receipt = G.PP.citeste_livrari(path)
    site = next(row for row in receipt["deliveries"] if row["channel"] == "site")
    for wrong in ({"fixture_id": 321}, {"prediction_id": "other"},
                  {"original_kickoff_utc": day + "T11:00:00Z"},
                  {"published_at_utc": item["match"]["match_date"]}):
        bad = {**receipt, "deliveries": [{**site, **wrong}]}
        assert G._site_delivery(item, bad) is None

    path.write_text(path.read_text() + "\n")
    assert G._incarca(day)[0]["_public_site_delivery"] is None
    monkeypatch.setattr(G, "_public_sample", lambda _: {**item, "analysis": "altă fișă"})
    assert G._incarca(day) == (None, "")
    monkeypatch.setattr(G, "_public_sample", lambda _: None)
    assert G._incarca(day) == (None, "")


def test_incarca_accepta_proiectia_exacta_fara_sa_schimbe_arhiva(tmp_path, monkeypatch):
    import json

    day = "2026-11-21"
    item = {
        "match": {"fixture_id": 3},
        "provenance": {"inputs": {"baseline": {"k": 40, "n": 77}}},
        "analysis": TEXT + "\naPi-footBalL, sezonul curent: 40 din 77.",
        "analysis_fr": TEXT + "\nSur 77 dans API Football.",
    }
    projected = {
        **item,
        "analysis": TEXT + "\nsezonul curent: 40 din 77.",
        "analysis_fr": TEXT + "\nSur 77 dans données de la compétition.",
    }
    archive = tmp_path / f"{day}.json"
    archive.write_text(json.dumps({"items": [item]}))
    monkeypatch.setattr(G, "ARHIVA", tmp_path)
    monkeypatch.setattr(G, "_public_sample", lambda _: projected)

    public, _ = G._incarca(day)
    assert public["analysis"] == item["analysis"]
    assert public["analysis_fr"] == item["analysis_fr"]

    for altered in (
        {**projected, "analysis": projected["analysis"].replace("40 din 77", "41 din 77")},
        {**projected, "match": {"fixture_id": 4}},
        {**projected, "provenance": {"inputs": {"baseline": {"k": 41, "n": 77}}}},
    ):
        monkeypatch.setattr(G, "_public_sample", lambda _: altered)
        assert G._incarca(day) == (None, "")
    assert json.loads(archive.read_text()) == {"items": [item]}


def test_daily_pro_list_projects_the_complete_canonical_archive(tmp_path, monkeypatch):
    import json

    day = "2026-11-21"
    monkeypatch.setattr(G, "ARHIVA", tmp_path)
    assert G.lista_pro_azi(day) == []
    archive = tmp_path / f"{day}.json"
    archive.write_text(
        json.dumps(
            {
                "date": day,
                "items": [
                    {
                        "match": {
                            "fixture_id": number,
                            "home": f"Team {number}",
                            "away": "Opp",
                            "_context_secret": 999,
                        },
                        "analysis": "Text editorial confidențial",
                        "provenance": {"original_kickoff_utc": f"{day}T13:00:00Z"},
                    }
                    for number in range(1, 17)
                ],
            }
        )
    )
    rows = G.lista_pro_azi(day)
    assert [row["fixture_id"] for row in rows] == list(range(1, 17))
    assert set(rows[0]) == {
        "fixture_id",
        "home",
        "away",
        "league",
        "country",
        "match_date",
    }
    assert rows[-1]["match_date"] == f"{day}T13:00:00Z"
    assert "Text editorial confidențial" not in G.html_lista_pro(rows, fara_fid=1)
    assert "Team 16" in G.html_lista_pro(rows, fara_fid=1)
    assert "Team 1 –" not in G.html_lista_pro(rows, fara_fid=1)


def test_daily_archive_can_refresh_the_locked_list_during_sample_confirmation_outage(tmp_path, monkeypatch):
    day = "2026-11-21"
    sample = f'<div data-sample-fixture="1" data-sample-day="{day}">Exemplul confirmat</div>'
    preview = f"{G.PREVIEW_START}Mostra generată{G.PREVIEW_END}"
    index = tmp_path / "index.html"
    index.write_text(f"{preview}\n{G.START}\n{sample}\n{G.END}")
    monkeypatch.setattr(G, "INDEX", index)
    monkeypatch.setattr(G, "_incarca", lambda day: (None, ""))
    monkeypatch.setattr(G, "lista_pro_azi", lambda day: [
        {"fixture_id": 1, "home": "Mostra", "away": "Publică"},
        {"fixture_id": 2, "home": "Analiza", "away": "Membrilor"},
    ])
    monkeypatch.setattr(G, "stat_30_zile", lambda day: None)
    monkeypatch.setattr("sys.argv", ["gen_pro_sample.py", "--date", day])
    G.main()
    updated = index.read_text()
    assert sample in updated
    assert preview in updated
    assert "Analiza – Membrilor" in updated
    assert "Mostra – Publică" not in updated


def test_public_editorial_projection_requires_every_public_field(tmp_path, monkeypatch):
    import copy
    import json

    day = "2026-12-08"
    match = dict(fixture_id=12, date=day, match_date=day + "T20:00:00Z",
                 country="World", league="Cup", home="A", away="B")
    pick = dict(rol="principal", key="over25", piata="Peste 2,5", p=0.56)
    proof = dict(prediction_id="sample", generated_at_utc=day + "T04:30:00Z",
                 inputs_captured_at_utc=day + "T04:00:00Z", original_kickoff_utc=match["match_date"])
    public = dict(match=match, analysis=TEXT, provenance={
        **proof, "inputs": {"selection_mode": "context", "picks": [pick]}})
    original = copy.deepcopy(public)
    original["match"]["xg_home"] = 1.55
    original["provenance"]["inputs"]["picks"][0]["context"] = {"private": True}
    archive = tmp_path / (day + ".json")
    archive.write_text(json.dumps({"items": [original]}))
    monkeypatch.setattr(G, "ARHIVA", tmp_path)
    monkeypatch.setattr(G, "_public_sample", lambda _: public)
    item, _ = G._incarca(day)
    assert item is not None and item["_public_site_delivery"] is None
    for key_path, value in [
        (("match", "away"), "C"), (("match", "date"), None),
        (("provenance", "prediction_id"), "another"),
        (("provenance", "inputs", "picks", 0, "p"), 0.57),
        (("provenance", "inputs", "picks"), []),
        (("provenance", "inputs", "other"), "extra"), (("analysis",), "changed"),
    ]:
        bad = copy.deepcopy(public)
        node = bad
        for key in key_path[:-1]:
            node = node[key]
        if value is None:
            del node[key_path[-1]]
        else:
            node[key_path[-1]] = value
        monkeypatch.setattr(G, "_public_sample", lambda _: bad)
        assert G._incarca(day) == (None, "")
