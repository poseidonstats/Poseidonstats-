#!/bin/bash
# POSEIDON site — publicare zilnică pe GitHub Pages.
# Apelat de self-heal după predicții și de publicarea de rezervă de la 06:10.
#
# Pași:
#   1. Regenerează JSON-urile publice din ~/football_predictor/data/
#   2. git add + commit + push (doar dacă datele s-au schimbat)
#
# Logs: ~/poseidon-site/logs/publish.log

# 🆕 13 iun 2026 — R2: -E (errtrace) ca trap-ul ERR să se propage; orice comandă
# care pică sub set -e trece acum prin on_err → log + alertă ❌ Telegram pe calea
# STANDALONE (de pe calea self-heal alertează părintele, aici doar logăm).
set -eE
LOG=~/poseidon-site/logs/publish.log
mkdir -p ~/poseidon-site/logs

PY=~/football_predictor/.venv/bin/python3
# Același mutex ca self-heal/freeze/resolve; ținut pe întreaga publicare.
LOCK_HELPER=~/football_predictor/scripts/poseidon/pipeline_lock.py
if ! "$PY" "$LOCK_HELPER" --check-held; then
    exec "$PY" "$LOCK_HELPER" --run /bin/bash "$0" "$@"
fi
ts() { date '+%Y-%m-%d %H:%M:%S'; }

# Trimiterea Telegram trece prin helper-ul comun (citește ~/football_v7/.telegram_config.json).
TG_HELPER=~/football_predictor/scripts/poseidon/telegram_alert.py
tg_send_quick() {
    # Transport via helper-ul comun (singura cale). Best-effort: stdout (message_id)
    # ignorat, doar erorile (stderr) ajung în log; `|| true` ca să nu cadă sub set -eE.
    "$PY" "$TG_HELPER" "$1" > /dev/null 2>> "$LOG" || true
}

on_err() {
    local rc=$? line=$1
    echo "[$(ts)] [ERR] daily_publish FAIL rc=$rc la linia $line ${PUBLISH_STAGE:-}" >> "$LOG"
    if [ "$POSEIDON_FROM_SELF_HEAL" != "1" ]; then
        tg_send_quick "❌ <b>POSEIDON daily_publish (standalone) FAIL</b>
rc=$rc la linia $line ${PUBLISH_STAGE:-}
Verifică ~/poseidon-site/logs/publish.log"
    fi
}
trap 'on_err $LINENO' ERR

echo "[$(ts)] === POSEIDON publish cycle ===" >> "$LOG"

# Store the pending commit in the repository's private Git directory. A failed
# CDN check can then resume without rebuilding the edition or repeating its uploads.
PUBLISH_DAY=$(TZ=Europe/Bucharest date +%F)
SITE_REPO=~/poseidon-site
PENDING_PAGES="$(git -C "$SITE_REPO" rev-parse --absolute-git-dir)/poseidon-pages-pending"
PUBLISH_PATHS=(data/ ':(exclude)data/home-edition.json' ':(exclude)data/citire.json' meciuri.html sitemap.xml predictii/ en/ track-record.html statistici-pariuri.html analize/ assets/i18n.json)

check_pages() {
    PUBLISH_STAGE="Verificare HTTP GitHub Pages pentru commitul $1"
    "$PY" "$SITE_REPO/scripts/prepare_public_readings.py" --check-served "$1" >> "$LOG" 2>&1
    PUBLISH_STAGE=""
}

finish_publication() {
    cd "$SITE_REPO"
    # Lista obișnuită este deja publicată. Pro reutilizează exportul verificat mai sus.
    # Joburile programate pot relua arhiva originală dacă un serviciu e indisponibil.
    PRO_DAY=$(TZ=Europe/Bucharest date +%F)
    if "$PY" scripts/prepare_daily_pro.py "$PRO_DAY" >> "$LOG" 2>&1 &&
        /bin/bash scripts/publish_pro_sample.sh "$PRO_DAY" >> "$LOG" 2>&1; then
        echo "[$(ts)] [pro] Publicarea după export s-a încheiat pentru $PRO_DAY." >> "$LOG"
    else
        echo "[$(ts)] [WARN] Publicarea imediată Pro a eșuat pentru $PRO_DAY; reîncercările programate rămân active." >> "$LOG"
    fi

    # 3. Telegram notify — plasă siguranță (nu blochează publish dacă cade)
    $PY ~/poseidon-site/scripts/notify_publish.py >> "$LOG" 2>&1 || \
        echo "[$(ts)] [WARN] notify_publish failed (publish OK, doar Telegram)" >> "$LOG"

    # 🆕 6 oct 2026 — WARN-urile „best-effort” din ciclul ăsta ajung pe Telegram (4 zile de „gen_pro_sample failed” n-au fost citite de nimeni).
    WARNS=$(awk -v start="$(date +%Y-%m-%d)" '$0 ~ "^\\[" start {blk=1} blk && /\[WARN\]/' "$LOG" | tail -n 20)
    if [ -n "$WARNS" ]; then
        ~/odds_decoder/scripts/tg_trimite.sh "⚠️ POSEIDON publish: avertismente în ciclul de azi (site publicat, dar verifică):
$WARNS" >/dev/null 2>&1 || true
    fi
}

complete_pending_publication() {
    local revision=$1
    cd "$SITE_REPO"
    # An interrupted push may already have updated the remote. An exact, non-forced
    # refspec never uploads an unrelated local commit. No push is needed on a CDN retry.
    if ! git merge-base --is-ancestor "$revision" origin/main; then
        PUBLISH_STAGE="Push al ediției $revision"
        # Refresh the tracking branch in case a previous push succeeded before
        # the local ref was updated and another GitHub Pages commit followed.
        git fetch -q origin refs/heads/main:refs/remotes/origin/main >> "$LOG" 2>&1
        if ! git merge-base --is-ancestor "$revision" origin/main; then
            git push origin "$revision:refs/heads/main" >> "$LOG" 2>&1
        fi
    fi
    check_pages "$revision"
    rm -f "$PENDING_PAGES"
    echo "[$(ts)] Published and verified: $revision." >> "$LOG"
    finish_publication
}

if [ -f "$PENDING_PAGES" ]; then
    read -r pending_day pending_revision < "$PENDING_PAGES"
    if [ "$pending_day" = "$PUBLISH_DAY" ]; then
        echo "[$(ts)] [RETRY] Reiau confirmarea ediției $pending_revision." >> "$LOG"
        complete_pending_publication "$pending_revision"
        exit 0
    fi
    echo "[$(ts)] [WARN] Ediția $pending_day a rămas neconfirmată. Continui cu ediția $PUBLISH_DAY." >> "$LOG"
fi

# 🆕 10 iun 2026 — Anti-dublă-publicare (Opțiunea 3 flag-based).
# Cauza: cronul publish 07:50 + self-heal 07:15-08:01 generau 2 publicări (146 incompletă + 964 completă).
# Soluție: skip publish dacă (a) self-heal activ (lock) SAU (b) CSV deja proaspăt <45 min (self-heal a publicat).
# Safety net păstrat: dacă self-heal NU a rulat azi (CSV vechi de ieri), publish-ul rulează normal.
#
# 🆕 11 iun 2026 — Fix self-deadlock: când self-heal cheamă ACEST script (pas 4c),
# lock-ul e ținut chiar de părintele lui → guard (a) făcea SKIP și nimeni nu publica
# (incident 11 iun: alertă ✅ pe date de ieri, site stale în ziua de start Mondial).
# Guard (b) ar fi blocat la fel (CSV scris de self-heal cu secunde înainte).
# Marker POSEIDON_FROM_SELF_HEAL=1 → ambele guard-uri se sar, cu urmă explicită în log.
CSV=~/football_predictor/data/poisson_advanced_predictions.csv

if [ "$POSEIDON_FROM_SELF_HEAL" = "1" ]; then
    echo "[$(ts)] [BYPASS] guards bypassed: called from self-heal (parent PID $PPID)" >> "$LOG"
else
    # (b) CSV proaspăt <45 min → self-heal tocmai a publicat → SKIP (evită dublu commit)
    # 🆕 13 iun — R1: SKIP doar dacă publish-ul e CONFIRMAT (marker E2E scris de
    # self-heal). CSV proaspăt FĂRĂ marker = self-heal a crăpat între predict și
    # publish → acest cron devine plasa de siguranță imediată și publică.
    # (Dacă self-heal e încă în lucru, guard-ul (a) de mai sus l-a prins deja.)
    PUBLISH_MARKER="$HOME/.football_predictor/publish_done_$(date +%Y-%m-%d)"
    if [ -f "$CSV" ]; then
        MTIME=$(stat -f %m "$CSV" 2>/dev/null || echo 0)
        NOW=$(date +%s)
        AGE_MIN=$(( (NOW - MTIME) / 60 ))
        if [ "$AGE_MIN" -lt 45 ]; then
            if [ -f "$PUBLISH_MARKER" ] && "$PY" ~/poseidon-site/scripts/prepare_public_readings.py --check-committed >> "$LOG" 2>&1; then
                check_pages "$(git -C "$SITE_REPO" rev-parse HEAD)"
                echo "[$(ts)] [SKIP] CSV publicat recent (${AGE_MIN}min < 45) + marker E2E prezent — self-heal a finalizat lanțul" >> "$LOG"
                exit 0
            fi
            echo "[$(ts)] [INFO] CSV recent (${AGE_MIN}min) dar ediția publicată nu este confirmată — continui publish" >> "$LOG"
        fi
    fi
fi

# (c) 🆕 8 sept 2026 (audit) — un CSV generat în ALTĂ zi NU se publică drept „predicțiile de azi".
# Incident 8 sept: predict blocat dimineața (flag sync stale după somn pe baterie), înghețul a
# refuzat corect CSV-ul din 7 sept („stale cross-day"), dar acest script l-a împins pe site cu
# generated_at de azi → site + Discord cu predicții vechi de o zi, datate azi. Aceeași regulă ca
# în freeze_predictions.py: ziua din coloana generated_at a CSV-ului vs ziua de azi (UTC).
# Pe calea self-heal (POSEIDON_FROM_SELF_HEAL=1) CSV-ul e scris cu secunde înainte → nu se verifică.
if [ "$POSEIDON_FROM_SELF_HEAL" != "1" ] && [ -f "$CSV" ]; then
    CSV_DAY=$("$PY" - "$CSV" <<'PYEOF' 2>>"$LOG" || true
import sys
import pandas as pd
df = pd.read_csv(sys.argv[1], usecols=["generated_at"], nrows=5)
ts = pd.to_datetime(df["generated_at"].dropna().iloc[0], utc=True, errors="coerce")
print("" if pd.isna(ts) else ts.strftime("%Y-%m-%d"))
PYEOF
)
    TODAY_UTC=$(date -u +%Y-%m-%d)
    if [ -n "$CSV_DAY" ] && [ "$CSV_DAY" != "$TODAY_UTC" ]; then
        echo "[$(ts)] [BLOCK] CSV generat în $CSV_DAY, azi e $TODAY_UTC (UTC) — NU public predicții vechi ca fiind de azi; site-ul rămâne la ultima publicare corectă" >> "$LOG"
        tg_send_quick "⚠️ <b>POSEIDON publish SĂRIT</b>
CSV-ul de predicții e din <code>$CSV_DAY</code>, azi e <code>$TODAY_UTC</code> (predict blocat dimineața).
Site-ul rămâne la ultima publicare corectă; self-heal reîncearcă la următorul slot."
        exit 0
    fi
fi

# Cazul normal (safety net): self-heal nu a rulat sau a eșuat → continue publish pe CSV existent

# 0. Curăță fixturi cu microsecunde (.000000) — pas defensiv.
# API-Football adaugă uneori microsecunde la backfill; Fix B le acceptă,
# dar le curățăm la sursă ca să rămână DB curat.
sqlite3 ~/football_predictor/football.db \
  "UPDATE fixtures SET date = SUBSTR(date, 1, 19) WHERE date LIKE '%.000000';" \
  >> "$LOG" 2>&1

# 1. Build JSON-uri
# (13 iun — R2: verificarea RC1 de aici era COD MORT sub set -e; eșecul e
#  gestionat acum de trap ERR → log + alertă.)
cd ~/football_predictor
$PY scripts/poseidon/build_public_json.py >> "$LOG" 2>&1

# 1a. 🆕 29 aug 2026 — FREEMIUM (decizia Andreei): copiază FULL-ul intern
# (predictions_full.json, sursa Discord/pro_cron/clipuri) și REDUCE fișierul
# public la 5 meciuri gratuite + restul locked. FĂRĂ || true: dacă reducerea
# crapă, set -e + trap ERR opresc publish-ul — NU publicăm fullul din greșeală.
$PY ~/poseidon-site/scripts/make_public_predictions.py >> "$LOG" 2>&1

# Freeze the verified bytes after free fixture selection. The separate 05:50
# writer can change the working file while the remaining publication gates run.
READINGS_TMP=$(mktemp "$(git -C ~/poseidon-site rev-parse --absolute-git-dir)/poseidon-citire.XXXXXX")
trap 'rm -f "$READINGS_TMP"' EXIT
"$PY" ~/poseidon-site/scripts/prepare_public_readings.py --output "$READINGS_TMP" >> "$LOG" 2>&1
READINGS_BLOB=$(git -C ~/poseidon-site hash-object -w "$READINGS_TMP")
mv "$READINGS_TMP" ~/poseidon-site/data/citire.json

# Lista de pe homepage citește doar predicțiile publice, bilanțuri agregate și scoruri confirmate.
$PY ~/poseidon-site/scripts/gen_dashboard_market_history.py >> "$LOG" 2>&1 || \
    echo "[$(ts)] [WARN] gen_dashboard_market_history failed (exportul anterior rămâne)" >> "$LOG"

# Istoricul vizibil păstrează selecțiile edițiilor publice, decontate din scorurile verificate.
# Nu publicăm zilele reconstruite inerent de build_public_json în tabelul rând cu rând.
$PY ~/poseidon-site/scripts/restore_public_recent_history.py >> "$LOG" 2>&1

# 🆕 29 sept 2026 — AUDIT public (Brier / log loss / ECE / intervale / vs piață) pe track-record.html, din jurnalul înghețat; best-effort.
# 24 oct 2026 (audit): rulează ÎNAINTEA rezumatului static, ca cifrele de pe prima pagină să fie cele din auditul de azi (erau cu o zi în urmă).
$PY ~/poseidon-site/scripts/gen_audit.py >> "$LOG" 2>&1 || echo "[$(ts)] [WARN] gen_audit failed (auditul de ieri rămâne)" >> "$LOG"

# 1b. 🆕 3 aug 2026 — conținut static zilnic (SEO): secțiunea „repere azi" în
# meciuri.html + lastmod la zi în sitemap.xml. Best-effort: un eșec aici nu
# blochează publicarea datelor (secțiunea veche rămâne, datele merg).
$PY ~/poseidon-site/scripts/gen_static_daily.py >> "$LOG" 2>&1 || \
    echo "[$(ts)] [WARN] gen_static_daily failed (publish continuă fără refresh static)" >> "$LOG"

# 🆕 28 sept 2026 (cerința Andreei: „o analiză Pro pe site în fiecare zi, ca exemplu") — cardul „Exemplu de analiză Pro"
# din meciuri.html = analiza eligibilă a ediției curente; best-effort (cardul vechi rămâne la eșec).
$PY ~/poseidon-site/scripts/gen_pro_sample.py >> "$LOG" 2>&1 || \
    echo "[$(ts)] [WARN] gen_pro_sample failed (cardul Pro rămâne cel de ieri)" >> "$LOG"

# Archive generation must complete before sitemap generation or staging the edition.
"$PY" ~/poseidon-site/scripts/gen_pro_arhiva.py >> "$LOG" 2>&1

# Pagini SEO per ligă, arhiva predicțiilor și sitemap — după arhiva Pro, ca sitemapul să includă ziua nouă.
$PY ~/poseidon-site/scripts/gen_seo_pages.py >> "$LOG" 2>&1 || \
    echo "[$(ts)] [WARN] gen_seo_pages failed (publish continuă)" >> "$LOG"

# 🆕 29 sept 2026 — lunea: reîmprospătez maparea meci ↔ eveniment la casă (validată prin scor), folosită de audit (cota de închidere) și de dataset; ~3 min, best-effort.
if [ "$(TZ=Europe/Bucharest date +%u)" = "1" ]; then
    $PY ~/odds_decoder/scripts/build_sb_matched_ext.py >> "$LOG" 2>&1 || echo "[$(ts)] [WARN] build_sb_matched_ext failed (maparea veche rămâne)" >> "$LOG"
fi

# (auditul rulează mai sus, înaintea rezumatului static — 24 oct 2026)

# 🆕 1 oct 2026 — „Statistici pariuri fotbal” (RO + EN) din cotele de închidere; best-effort.
$PY ~/poseidon-site/scripts/gen_statistici_pariuri.py >> "$LOG" 2>&1 || echo "[$(ts)] [WARN] gen_statistici_pariuri failed (pagina de ieri rămâne)" >> "$LOG"

# 🆕 29 sept 2026 — DATASET public (data/dataset/jurnal_YYYY-MM.csv + index.json + platt_calibration.json + blocul „Date deschise" de pe track-record); best-effort.
$PY ~/poseidon-site/scripts/gen_dataset.py >> "$LOG" 2>&1 || echo "[$(ts)] [WARN] gen_dataset failed (datasetul de ieri rămâne)" >> "$LOG"

# (24 oct 2026, audit: upload-ul KV pentru membri s-a mutat DUPĂ gate-urile de sanitate — un gate picat nu mai lasă în KV date deja urcate.)

# 2. Git add/commit/push
cd ~/poseidon-site
# 19 nov 2026 — badge-ul Google Play se activează în aceeași publicare cu meciuri.html.
"$PY" scripts/google_play_badge.py meciuri.html >> "$LOG" 2>&1 || \
    echo "[$(ts)] [WARN] Google Play badge refresh failed (publish continuă)" >> "$LOG"
if [ -z "$(git status --porcelain -- "${PUBLISH_PATHS[@]}")" ] &&
   [ "$READINGS_BLOB" = "$(git rev-parse HEAD:data/citire.json)" ] &&
   [ "$(git rev-list --count origin/main..HEAD)" = "0" ]; then
    check_pages "$(git rev-parse HEAD)"
    echo "[$(ts)] No changes to publish." >> "$LOG"
    exit 0
fi

# 🆕 13 iun (Val 2, task #3) — Gate de sanitate ÎNAINTE de git add: nu publica date
# goale/degenerate. Vechiul guard de mai sus verifica DOAR că datele s-au schimbat, nu că
# sunt valide → un predictions.json gol/invalid (build exit 0 pe upstream gol) era împins
# tăcut. Gate-ul ABORTEAZĂ push-ul la eșec (fără `|| true` — un eșec aici lasă date GREȘITE
# să treacă); alerta Telegram rămâne best-effort (canal lateral). `|| GATE_RC=$?` capturează
# RC fără ca set -eE să omoare scriptul înainte de a-l citi.
MIN_MATCHES=20
VALIDATOR=~/football_predictor/scripts/poseidon/validate_public_json.py
GATE_RC=0
GATE_OUT=$("$PY" "$VALIDATOR" ~/poseidon-site/data/predictions.json --min-matches "$MIN_MATCHES" --max-skew 5.0 2>&1) || GATE_RC=$?
if [ "$GATE_RC" -ne 0 ]; then
    echo "[$(ts)] [GATE] BLOCAT push: $GATE_OUT" >> "$LOG"
    tg_send_quick "❌ <b>POSEIDON publish BLOCAT — gate sanitate</b>
$GATE_OUT
NU s-a făcut push (date goale/invalide). Verifică build_public_json + predict_daily."
    exit 1
fi
echo "[$(ts)] [GATE] OK: $GATE_OUT" >> "$LOG"

# 🆕 6 oct 2026 — Gate HTML: meciuri.html trebuie să aibă toate secțiunile/markerii și cel puțin atâtea <section> ca în HEAD.
# Pe 3 oct gen_static_daily a șters „Exemplul Pro” și s-a publicat 3 zile fără el. Eșec = NU se publică + Telegram.
HTML_RC=0
HTML_OUT=$(for page in index.html meciuri.html; do
    "$PY" scripts/gate_html.py "$page" --vs HEAD || exit 1
done 2>&1) || HTML_RC=$?
if [ "$HTML_RC" -ne 0 ]; then
    echo "[$(ts)] [GATE HTML] BLOCAT push: $HTML_OUT" >> "$LOG"
    tg_send_quick "❌ <b>POSEIDON publish BLOCAT — gate HTML</b>
$HTML_OUT
NU s-a făcut push. Pagina sau catalogul a picat verificarea HTML; site-ul rămâne pe versiunea de ieri."
    exit 1
fi
echo "[$(ts)] [GATE HTML] $HTML_OUT" >> "$LOG"

# 🆕 28 sept 2026 — zona de membri: datele plătite (toate meciurile + analizele Pro de ieri) în KV-ul worker-ului.
# 24 oct 2026 (audit): rulează abia după ce gate-urile au trecut. Best-effort: fără wrangler/token iese 0 cu mesaj; nu blochează publicarea.
~/poseidon-members/scripts/upload_members_data.sh "$(TZ=Europe/Bucharest date -v-1d +%Y-%m-%d)" >> "$LOG" 2>&1 || true
~/poseidon-members/scripts/upload_members_data.sh >> "$LOG" 2>&1 || true

# (13 iun — R2: verificarea RC2 era COD MORT sub set -e; push eșuat → trap ERR.)
# 15 oct 2026: și assets/i18n.json — gen_static_daily scrie acolo proof.metrici în 6 limbi; fără add, cifrele de pe site rămâneau cu o zi în urmă
git add -- "${PUBLISH_PATHS[@]}"
git update-index --cacheinfo 100644 "$READINGS_BLOB" data/citire.json
if ! git diff --cached --quiet; then
    git commit -m "data: $(date +%Y-%m-%d) refresh predicții + jurnal" >> "$LOG" 2>&1
fi
revision=$(git rev-parse HEAD)
pending_tmp=$(mktemp "${PENDING_PAGES}.XXXXXX")
printf '%s %s\n' "$PUBLISH_DAY" "$revision" > "$pending_tmp"
mv "$pending_tmp" "$PENDING_PAGES"
complete_pending_publication "$revision"
