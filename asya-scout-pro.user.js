// ==UserScript==
// @updateURL    https://raw.githubusercontent.com/kibou0101/asyalogic-scout-sync/main/asya-scout-pro.user.js
// @downloadURL  https://raw.githubusercontent.com/kibou0101/asyalogic-scout-sync/main/asya-scout-pro.user.js
// @connect      raw.githubusercontent.com
// @name         Asyalogic Scout Pro | Maaş & Remove Mail
// @namespace    https://scout.asyalogic.org/
// @version      3.9.2
// @description  scout.asyalogic.org için Kategori 7 Maaş & İstatistik paneli ve tek tık Remove Mail taslağı.
// @author       İbrahim Kargı
// @match        https://scout.asyalogic.org/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_listValues
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @connect      wikipedia.org
// @connect      thesportsdb.com
// @connect      wikidata.org
// @connect      football-logos.cc
// @connect      a.espncdn.com
// @connect      transfermarkt.com
// @connect      tmssl.akamaized.net
// @connect      pflmma.com
// @connect      pflmma-prod.s3.amazonaws.com
// @connect      pflmma-prod.s3.us-east-1.amazonaws.com
// @connect      commons.wikimedia.org
// @connect      r2.thesportsdb.com
// @connect      upload.wikimedia.org
// @connect      *
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_RATES_KEY = 'asya_pro_cat7_rates_v1';
    const STORAGE_CACHE_KEY = 'asya_pro_matches_cache_v1';
    const GITHUB_SYNC_URL = 'https://raw.githubusercontent.com/kibou0101/asyalogic-scout-sync/main/asya-scout-sync.json';
    const ART_KEY = 'asya_art_v1:';

    const LEGACY_KEYS = [
        'asya_pro_team_logos_v1', 'asya_pro_team_logos_v2', 'asya_pro_team_logos_v3',
        'asya_pro_team_logos_v4', 'asya_pro_team_logos_v5', 'asya_pro_team_logos_v6',
        'asya_pro_team_logos_v7', 'asya_pro_team_logos_v8', 'asya_pro_team_logos_v9',
        'asya_pro_team_logos_v10', 'asya_pro_team_logos_v11', 'asya_pro_team_logos_v12',
        'asya_pro_team_logos_v13', 'asya_pro_team_colors_v14', 'asya_pro_team_logos_v15'
    ];

    const DEFAULT_CAT7_RATES = {
        "SR Aussie Rules": 967.5,
        "SR Badminton": 387.0,
        "SR Baseball": 1548.0,
        "SR Basketball": 774.0,
        "SR Basketball Ex": 967.5,
        "SR Beach Volley": 387.0,
        "SR Cricket": 1548.0,
        "SR Cricket Ex": 3096.0,
        "SR Cricket Long": 1548.0,
        "SR Cricket Short": 774.0,
        "SR E-Sport Basketball": 192.75,
        "SR E-Sport Basketball Ex": 387.0,
        "SR E-Sport Cricket": 324.0,
        "SR E-Sport Ice Hockey": 192.75,
        "SR E-Sport Soccer": 96.75,
        "SR E-Sport Volleyball": 648.0,
        "SR Field Hockey": 774.0,
        "SR Football": 1548.0,
        "SR Futsal": 774.0,
        "SR Handball": 774.0,
        "SR Ice Hockey": 967.5,
        "SR Ice Hockey Ex": 1161.0,
        "SR Ice Hockey Short": 387.0,
        "SR Padel": 774.0,
        "SR Rugby": 774.0,
        "SR Rugby Sevens": 96.75,
        "SR Soccer": 774.0,
        "SR Soccer 6x6": 387.0,
        "SR Table Tennis": 387.0,
        "SR Table Tennis Short": 192.75,
        "SR Tennis": 774.0,
        "SR Volleyball": 774.0,
        "SR MMA": 192.75,
        "RTS 3s Basketball": 192.75,
        "RTS Basketball": 774.0,
        "RTS Canadian Football": 1161.0,
        "RTS E-Sport Soccer": 94.5,
        "RTS Futsal": 774.0,
        "RTS Handball": 774.0,
        "RTS Ice Hockey": 967.5,
        "RTS Kabaddi": 387.0,
        "RTS Lacrosse": 774.0,
        "RTS Soccer": 774.0,
        "RTS Volleyball": 774.0,
        "RTS Water Polo": 483.75
    };

    const PALETTE = [
        "#5b8def", "#4ea885", "#8b7ec8", "#4b9eb3", "#c98a5b",
        "#b86b82", "#6d8ea0", "#7ca372", "#a382b8", "#94a3b8"
    ];

    const TR_MONTHS = [
        "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
        "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"
    ];

    function cleanupLegacyStorage() {
        LEGACY_KEYS.forEach((k) => {
            try { localStorage.removeItem(k); } catch (e) {}
        });
    }

    function getRates() {
        try {
            const saved = localStorage.getItem(STORAGE_RATES_KEY);
            if (saved) return Object.assign({}, DEFAULT_CAT7_RATES, JSON.parse(saved));
        } catch (e) {}
        return Object.assign({}, DEFAULT_CAT7_RATES);
    }

    function saveRates(ratesObj) {
        try { localStorage.setItem(STORAGE_RATES_KEY, JSON.stringify(ratesObj)); } catch (e) {}
    }

    function normalizeArtKey(keyOrTeam) {
        const raw = String(keyOrTeam || '');
        if (raw.startsWith(ART_KEY)) return raw;
        return ART_KEY + cleanName(raw);
    }

    function parseSyncArtValue(val) {
        if (!val) return null;
        if (typeof val === 'string') {
            const cleaned = val.replace(/^o(?=\{)/, '');
            try { return JSON.parse(cleaned); } catch (e) { return null; }
        }
        return typeof val === 'object' ? val : null;
    }

    function pullGithubSync(onDone) {
        if (!GITHUB_SYNC_URL || GITHUB_SYNC_URL.includes('<')) {
            if (typeof onDone === 'function') onDone(false);
            return;
        }
        GM_xmlhttpRequest({
            method: 'GET',
            url: GITHUB_SYNC_URL + '?t=' + Date.now(),
            timeout: 12000,
            onload: (r) => {
                if (r.status < 200 || r.status >= 300) {
                    if (typeof onDone === 'function') onDone(false);
                    return;
                }
                try {
                    const data = JSON.parse(r.responseText || '{}');
                    if (data.rates && typeof data.rates === 'object' && Object.keys(data.rates).length) {
                        saveRates(Object.assign({}, DEFAULT_CAT7_RATES, getRates(), data.rates));
                    }
                    let imported = 0;
                    if (data.logos && typeof data.logos === 'object') {
                        Object.entries(data.logos).forEach(([key, val]) => {
                            const fullKey = normalizeArtKey(key);
                            const parsedVal = parseSyncArtValue(val);
                            if (parsedVal && parsedVal.data) {
                                GM_setValue(fullKey, Object.assign({}, parsedVal, { manual: true }));
                                imported++;
                            }
                        });
                    }
                    if (imported > 0) {
                        artMemory.clear();
                        note(`GitHub sync: ${imported} logo aktarıldı`);
                    }
                    if (typeof onDone === 'function') onDone(true, imported);
                } catch (e) {
                    if (typeof onDone === 'function') onDone(false);
                }
            },
            onerror: () => { if (typeof onDone === 'function') onDone(false); },
            ontimeout: () => { if (typeof onDone === 'function') onDone(false); }
        });
    }

    function exportManualSyncJson() {
        const logos = {};
        GM_listValues().filter(k => k.startsWith(ART_KEY)).forEach((k) => {
            const val = GM_getValue(k, null);
            if (val && val.data && val.manual) {
                logos[k] = val;
            }
        });
        return JSON.stringify({
            version: '3.9.2',
            updatedAt: new Date().toISOString(),
            rates: getRates(),
            logos
        }, null, 2);
    }

    function formatTL(val) {
        return Number(val || 0).toLocaleString('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }) + ' ₺';
    }

    function esc(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function normalizeTeam(name) {
        return String(name || '')
            .toLowerCase()
            .replace(/\b(fc|sc|cf|ac|sk|fk|bk|jk|afc|cfc|if|ik|sv|vfl|vfb|tsg|rc|cd|ud|sd|ca|as|us|ss|ssc|club|team|hc|bc|vk|ok|nk)\b/g, '')
            .replace(/[^a-z0-9ğüşöçıİ\s]/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function berlinToDate(y, m, d, h, min) {
        const approx = new Date(Date.UTC(y, m - 1, d, h, min));
        try {
            const parts = new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Berlin',
                year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', hour12: false
            }).formatToParts(approx);
            const map = {};
            parts.forEach(p => { map[p.type] = p.value; });
            const asBerlin = Date.UTC(
                parseInt(map.year, 10),
                parseInt(map.month, 10) - 1,
                parseInt(map.day, 10),
                parseInt(map.hour === '24' ? '0' : map.hour, 10),
                parseInt(map.minute, 10)
            );
            return new Date(approx.getTime() - (asBerlin - approx.getTime()));
        } catch (e) {
            return new Date(Date.UTC(y, m - 1, d, h - 1, min));
        }
    }

    function calculateEarning(m, rates) {
        const sport = (m.sport || '').trim();
        const base = rates[sport] !== undefined ? Number(rates[sport]) : 0;
        const noshow = String(m.noshow || '').trim().toLowerCase();
        const inc = String(m.incomplete || '').trim().toLowerCase();

        if (noshow) return 0;
        if (inc.includes('rem-u')) return 0;
        if (inc.includes('rem-e')) return base * 0.5;
        return base;
    }

    async function apiGet(path) {
        const res = await fetch(path, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Accept': 'application/json' }
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    }

    const state = {
        matches: [],
        loading: false,
        error: '',
        activeTab: 'salary',
        selectedYM: '',
        lastSync: '',
        isOpen: false
    };

    function mergeMatches(list) {
        const map = new Map();
        state.matches.forEach(m => {
            const uid = String(m.uid || m.id || '');
            if (uid) map.set(uid, m);
        });
        list.forEach(m => {
            const uid = String(m.uid || m.id || '');
            if (!uid) return;
            map.set(uid, Object.assign({}, map.get(uid) || {}, m));
        });
        state.matches = Array.from(map.values());
        try {
            localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify({ ts: Date.now(), matches: state.matches }));
        } catch (e) {}
    }

    function loadCache() {
        try {
            const raw = localStorage.getItem(STORAGE_CACHE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.matches) && parsed.matches.length > 0) {
                state.matches = parsed.matches;
                const d = new Date(parsed.ts || Date.now());
                state.lastSync = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
            }
        } catch (e) {}
    }

    async function syncAllData() {
        state.loading = true;
        state.error = '';
        renderModalContent();

        try {
            const now = new Date();
            const curY = now.getFullYear();
            const curM0 = now.getMonth();
            const prev1 = new Date(curY, curM0 - 1, 1);
            const prev2 = new Date(curY, curM0 - 2, 1);

            const [activeRes, histThis, histLast, calCur, calPrev1, calPrev2] = await Promise.all([
                apiGet('/api/matches?scope=my&search=&sports=').catch(() => ({ matches: [] })),
                apiGet('/api/matches/history?range=this-month').catch(() => ({ matches: [] })),
                apiGet('/api/matches/history?range=last-month').catch(() => ({ matches: [] })),
                apiGet(`/api/matches/calendar?year=${curY}&month=${curM0}`).catch(() => ({ days: [] })),
                apiGet(`/api/matches/calendar?year=${prev1.getFullYear()}&month=${prev1.getMonth()}`).catch(() => ({ days: [] })),
                apiGet(`/api/matches/calendar?year=${prev2.getFullYear()}&month=${prev2.getMonth()}`).catch(() => ({ days: [] }))
            ]);

            const collected = [];
            if (Array.isArray(activeRes.matches)) collected.push(...activeRes.matches);
            if (Array.isArray(histThis.matches)) collected.push(...histThis.matches);
            if (Array.isArray(histLast.matches)) collected.push(...histLast.matches);
            [calCur, calPrev1, calPrev2].forEach(cal => {
                if (cal && Array.isArray(cal.days)) {
                    cal.days.forEach(day => {
                        if (Array.isArray(day.matches)) collected.push(...day.matches);
                    });
                }
            });

            mergeMatches(collected);
            const d = new Date();
            state.lastSync = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
        } catch (err) {
            state.error = 'Veriler çekilemedi: ' + (err.message || err);
        } finally {
            state.loading = false;
            renderModalContent();
        }
    }

    async function fetchExtraMonth(ymStr) {
        const [yStr, mStr] = ymStr.split('-');
        state.loading = true;
        renderModalContent();
        try {
            const cal = await apiGet(`/api/matches/calendar?year=${parseInt(yStr, 10)}&month=${parseInt(mStr, 10) - 1}`);
            const collected = [];
            if (cal && Array.isArray(cal.days)) {
                cal.days.forEach(day => {
                    if (Array.isArray(day.matches)) collected.push(...day.matches);
                });
            }
            if (collected.length > 0) mergeMatches(collected);
        } catch (e) {}
        state.loading = false;
        renderModalContent();
    }

    function findApiMatch(homeName, awayName) {
        const nh = normalizeTeam(homeName);
        const na = normalizeTeam(awayName);
        if (!nh || !na) return null;
        for (const m of state.matches) {
            const mh = normalizeTeam(m.home || m.homeTeam || m.team1 || '');
            const ma = normalizeTeam(m.away || m.awayTeam || m.team2 || '');
            if (mh && ma && (mh.includes(nh) || nh.includes(mh)) && (ma.includes(na) || na.includes(ma))) return m;
        }
        return null;
    }

    function buildMailTemplateText(cardData) {
        const m = cardData.apiMatch || {};
        const id = m.id || m.matchId || m.uid || '-';
        const dateStr = (m.day && m.month && m.year)
            ? `${pad2(m.day)}/${pad2(m.month)}/${m.year}`
            : new Date().toLocaleDateString('en-GB');
        const timeStr = (m.hour !== undefined && m.minute !== undefined)
            ? `${pad2(m.hour)}:${pad2(m.minute)} CET`
            : '-';
        const lines = [
            `ID: ${id}`,
            `Date: ${dateStr}`,
            `Time: ${timeStr}`,
            `Type: ${m.type || cardData.domType || 'Production'}`,
            `Sport: ${m.sport || cardData.domSport || '-'}`
        ];
        if (m.category || m.country) lines.push(`Country: ${m.category || m.country}`);
        lines.push(
            `Tournament: ${m.tournament || m.league || cardData.domLeague || '-'}`,
            `Home Team: ${cardData.homeName}`,
            `Away Team: ${cardData.awayName}`,
            `Source: ${(Array.isArray(m.sources) && m.sources.length) ? m.sources.join(', ') : (cardData.domSource || '-')}`,
            ``,
            `Comments: ${m.comments || m.comment || 'Match was removed due to no source, scout was ready.'}`
        );
        return lines.join('\n');
    }

    function copyToClipboard(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).catch(() => {});
        }
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
    }

    let activePopover = null;
    function closeMailPopover() {
        if (activePopover) {
            activePopover.remove();
            activePopover = null;
        }
    }

    function openMailPopover(anchorBtn, cardData) {
        closeMailPopover();
        const templateText = buildMailTemplateText(cardData);
        copyToClipboard(templateText);

        const pop = document.createElement('div');
        pop.className = 'asya-mail-popover';
        pop.innerHTML = `
            <div class="amp-head">
                <span class="amp-title">Removal Mail Template</span>
                <button type="button" class="amp-copy-btn">Copy</button>
            </div>
            <textarea class="amp-text" spellcheck="false">${esc(templateText)}</textarea>
            <div class="amp-toast">✓ Kopyalandı</div>
        `;
        document.body.appendChild(pop);
        activePopover = pop;

        const rect = anchorBtn.getBoundingClientRect();
        const popW = 360;
        const left = Math.max(16, rect.right - popW);
        let top = rect.bottom + 8;
        if (top + 320 > window.innerHeight - 16) top = Math.max(16, rect.top - 328);
        pop.style.left = `${left}px`;
        pop.style.top = `${top}px`;

        const ta = pop.querySelector('.amp-text');
        pop.querySelector('.amp-copy-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            copyToClipboard(ta.value);
        });
        pop.addEventListener('click', (e) => e.stopPropagation());
    }

    document.addEventListener('click', (e) => {
        if (activePopover && !activePopover.contains(e.target) && !e.target.closest('.asya-mail-btn')) {
            closeMailPopover();
        }
    });

    const artMemory = new Map();
    const waiting = [];
    const later = [];
    let active = 0;
    let deepActive = 0;

    function pump() {
        while (active < 4 && waiting.length) {
            active++;
            waiting.shift()().finally(() => { active--; pump(); });
        }
        if (!waiting.length && !deepActive && later.length) {
            deepActive++;
            later.shift()().finally(() => { deepActive--; pump(); });
        }
    }

    function cleanName(name) {
        return String(name || '')
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/aa/g, 'a')
            .replace(/\([^)]*\)/g, ' ')
            .replace(/\./g, '')
            .replace(/[^a-z0-9]+/g, ' ')
            .split(' ')
            .filter(w => w && !['fc', 'sc', 'cf', 'fk', 'sk', 'afc', 'club'].includes(w))
            .join(' ');
    }

    const artLog = [];
    function note(text) {
        artLog.push(text);
        if (artLog.length > 400) artLog.shift();
    }

    function request(url, responseType) {
        return new Promise((resolve, reject) => {
            const fail = (msg, status, wait) => reject(Object.assign(new Error(msg), { status, wait }));
            GM_xmlhttpRequest({
                method: 'GET', url, responseType, timeout: 10000,
                onload: r => {
                    if (r.status >= 200 && r.status < 300) return resolve(r.response);
                    const retry = /retry-after:\s*(\d+)/i.exec(r.responseHeaders || '');
                    fail('HTTP ' + r.status, r.status, retry ? Number(retry[1]) * 1000 : 0);
                },
                onerror: () => fail('bağlantı hatası / izin yok'),
                ontimeout: () => fail('zaman aşımı')
            });
        });
    }

    const hostQueues = new Map();
    function gmGet(url, responseType) {
        const host = new URL(url).hostname;
        const pause = ms => new Promise(r => setTimeout(r, ms));
        const run = async () => {
            for (let attempt = 0; ; attempt++) {
                try {
                    const res = await request(url, responseType);
                    await pause(host.includes('thesportsdb') ? 2100 : 150);
                    return res;
                } catch (e) {
                    if (attempt >= 2 || (e.status !== 429 && e.status !== 503)) {
                        if (e.status !== 404) note(`${host}: ${e.message}`);
                        throw e;
                    }
                    await pause(Math.min(e.wait || 3000 * (attempt + 1), 30000));
                }
            }
        };
        const job = (hostQueues.get(host) || Promise.resolve()).then(run, run);
        hostQueues.set(host, job.catch(() => {}));
        return job;
    }

    const INDIVIDUAL = /tennis|badminton|mma|padel/i;
    const LOGO_FILE = /logo|crest|badge|emblem|wappen|escudo|emblema|herb|stemma|grb|amblem/i;
    const BAD_FILE = /chart|graph|diagram|performance|position|platz|placer|tabell|statist|map|karte|kit|shirt|stadium|arena|hall|squad|photo/i;
    const CLUB_DESC = /club|team|klub|klubb|verein|equipo|clube|squadra|société|drużyna|kulüb|takım|idrott|förening/i;
    const PLAYER_DESC = /player|fighter|martial artist|athlete/i;

    function imageOk(p, person) {
        const t = p.thumbnail;
        if (!t) return false;
        if (person) return PLAYER_DESC.test(p.description || '');
        const file = p.pageimage || '';
        const ratio = t.width / t.height;
        if (ratio < 0.5 || ratio > 2 || BAD_FILE.test(file)) return false;
        return LOGO_FILE.test(file) || (CLUB_DESC.test(p.description || '') && !/\.jpe?g$/i.test(file));
    }

    const FIXED = {
        nhl: 'ana:Anaheim Ducks,bos:Boston Bruins,buf:Buffalo Sabres,cgy:Calgary Flames,car:Carolina Hurricanes,chi:Chicago Blackhawks,col:Colorado Avalanche,cbj:Columbus Blue Jackets,dal:Dallas Stars,det:Detroit Red Wings,edm:Edmonton Oilers,fla:Florida Panthers,la:Los Angeles Kings,min:Minnesota Wild,mtl:Montreal Canadiens,nsh:Nashville Predators,nj:New Jersey Devils,nyi:New York Islanders,nyr:New York Rangers,ott:Ottawa Senators,phi:Philadelphia Flyers,pit:Pittsburgh Penguins,sj:San Jose Sharks,sea:Seattle Kraken,stl:St. Louis Blues,tb:Tampa Bay Lightning,tor:Toronto Maple Leafs,utah:Utah Mammoth,van:Vancouver Canucks,vgk:Vegas Golden Knights,wsh:Washington Capitals,wpg:Winnipeg Jets',
        nba: 'atl:Atlanta Hawks,bos:Boston Celtics,bkn:Brooklyn Nets,cha:Charlotte Hornets,chi:Chicago Bulls,cle:Cleveland Cavaliers,dal:Dallas Mavericks,den:Denver Nuggets,det:Detroit Pistons,gs:Golden State Warriors,hou:Houston Rockets,ind:Indiana Pacers,lac:Los Angeles Clippers,lal:Los Angeles Lakers,mem:Memphis Grizzlies,mia:Miami Heat,mil:Milwaukee Bucks,min:Minnesota Timberwolves,no:New Orleans Pelicans,ny:New York Knicks,okc:Oklahoma City Thunder,orl:Orlando Magic,phi:Philadelphia 76ers,phx:Phoenix Suns,por:Portland Trail Blazers,sac:Sacramento Kings,sa:San Antonio Spurs,tor:Toronto Raptors,utah:Utah Jazz,wsh:Washington Wizards'
    };

    function fixedLogo(team) {
        const wanted = cleanName(team);
        for (const [league, list] of Object.entries(FIXED)) {
            for (const item of list.split(',')) {
                const [code, name] = item.split(':');
                if (cleanName(name) === wanted) return `https://a.espncdn.com/i/teamlogos/${league}/500/${code}.png`;
            }
        }
        return '';
    }

    async function searchTransfermarkt(team, wanted) {
        const html = await gmGet('https://www.transfermarkt.com/schnellsuche/ergebnis/schnellsuche?query=' + encodeURIComponent(team), 'text');
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const img = [...doc.querySelectorAll('img[src*="/wappen/"]')].find(el => {
            const name = el.getAttribute('title') || el.getAttribute('alt') || '';
            return nameMatches(wanted, name) && !/\bU\d\d\b| II$| B$/.test(name);
        });
        return img ? img.getAttribute('src').replace(/\/wappen\/[a-z]+\//, '/wappen/head/') : '';
    }

    function nameMatches(wanted, title) {
        const words = cleanName(title).split(' ');
        return wanted.every(w => words.includes(w))
            && !/season|women|reserve|academy|under-|\bU\d\d\b|list of|history|stadium|arena|rivalry/i.test(title);
    }

    async function searchWiki(lang, query, wanted, person, clubOnly) {
        const api = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&generator=search&gsrlimit=8`
            + '&prop=pageimages%7Credirects%7Cdescription&rdlimit=max&pilimit=max&piprop=thumbnail%7Cname&pithumbsize=250&pilicense=any&gsrsearch='
            + encodeURIComponent(query);
        const res = JSON.parse(await gmGet(api, 'text'));
        const hit = Object.values((res.query && res.query.pages) || {})
            .filter(p => imageOk(p, person) && (!clubOnly || CLUB_DESC.test(p.description || '') || /handball|basketball|volleyball/i.test(p.description || '')) && [p, ...(p.redirects || [])].some(t => nameMatches(wanted, t.title)))
            .sort((a, b) => a.index - b.index)[0];
        return hit ? hit.thumbnail.source : '';
    }

    async function searchSportsDb(team, wanted) {
        const api = 'https://www.thesportsdb.com/api/v1/json/123/searchteams.php?t=' + encodeURIComponent(team);
        const res = JSON.parse(await gmGet(api, 'text'));
        const hit = (res.teams || []).find(t => t.strBadge
            && [t.strTeam, ...String(t.strTeamAlternate || '').split(',')].some(n => nameMatches(wanted, n)));
        return hit ? hit.strBadge : '';
    }

    async function searchWikidata(team, wanted) {
        const base = 'https://www.wikidata.org/w/api.php?format=json&';
        const found = JSON.parse(await gmGet(base + 'action=wbsearchentities&language=en&uselang=en&type=item&limit=7&search=' + encodeURIComponent(team), 'text'));
        const ids = (found.search || [])
            .filter(e => CLUB_DESC.test(e.description || '') && nameMatches(wanted, (e.match && e.match.text) || e.label || ''))
            .map(e => e.id);
        if (!ids.length) return '';
        const data = JSON.parse(await gmGet(base + 'action=wbgetentities&props=claims%7Csitelinks&ids=' + ids.join('%7C'), 'text'));
        for (const id of ids) {
            const claim = (((data.entities[id] || {}).claims || {}).P154 || [])[0];
            const file = claim && claim.mainsnak.datavalue && claim.mainsnak.datavalue.value;
            if (file) return 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(file) + '?width=250';
        }
        const links = Object.values((data.entities[ids[0]] || {}).sitelinks || {})
            .filter(l => /^[a-z]{2,3}wiki$/.test(l.site))
            .slice(0, 8);
        for (const link of links) {
            const lang = link.site.slice(0, -4);
            const res = JSON.parse(await gmGet(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&prop=pageimages&piprop=thumbnail%7Cname&pithumbsize=250&pilicense=any&titles=${encodeURIComponent(link.title)}`, 'text'));
            const page = Object.values((res.query && res.query.pages) || {})[0];
            if (page && imageOk({ ...page, description: 'club' }, false)) return page.thumbnail.source;
        }
        return '';
    }

    async function searchPlayer(name, wanted) {
        const api = 'https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=' + encodeURIComponent(name);
        const res = JSON.parse(await gmGet(api, 'text'));
        const hit = (res.player || []).find(p => (p.strCutout || p.strThumb) && nameMatches(wanted, p.strPlayer));
        return hit ? (hit.strCutout || hit.strThumb) : '';
    }

    async function searchPfl(name) {
        const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
            .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        let error = null;
        for (const path of ['mena-fighter', 'wt-fighter', 'fighter', 'africa-fighter', 'europe-fighter', 'regular-fighter']) {
            try {
                const html = await gmGet(`https://pflmma.com/${path}/${slug}`, 'text');
                const hit = html.match(/https:\/\/pflmma-prod\.s3[^"'\s)]*\/fighters\/bodyshots\/[^"'\s)]+\.(?:png|jpe?g|webp)/i);
                if (hit && !/default/i.test(hit[0])) return hit[0];
            } catch (e) {
                if (!/HTTP 404/.test(e.message)) error = e;
            }
        }
        if (error) throw error;
        return '';
    }

    async function shrink(dataUrl) {
        const bitmap = await dataUrlToBitmap(dataUrl);
        const scale = Math.min(1, 300 / Math.max(bitmap.width, bitmap.height));
        const c = document.createElement('canvas');
        c.width = Math.round(bitmap.width * scale);
        c.height = Math.round(bitmap.height * scale);
        c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
        return c.toDataURL('image/png');
    }

    async function findLogo(team, sport, pfl, download, deep) {
        const hint = /hockey/i.test(sport) ? 'ice hockey'
            : /basket/i.test(sport) ? 'basketball'
            : /volley/i.test(sport) ? 'volleyball'
            : /handball/i.test(sport) ? 'handball'
            : /soccer|futsal/i.test(sport) ? 'football club' : 'team';
        const wanted = cleanName(team).split(' ');
        const person = INDIVIDUAL.test(sport);
        const name = team.includes(',') ? team.split(',').reverse().join(' ').trim() : team;
        const personHint = /table/i.test(sport) ? 'table tennis player'
            : /mma/i.test(sport) ? 'mixed martial artist'
            : `${sport.toLowerCase()} player`;
        const generic = ['haandbold', 'handbold', 'handball', 'hh', 'hk', 'basket', 'basketball', 'volley', 'volleyball'].map(cleanName);
        const core = wanted.filter(w => !generic.includes(w));
        const tiers = person ? [
            pfl ? [() => searchPfl(name)] : [],
            [() => searchPlayer(name, wanted), () => searchWiki('en', `${name} ${personHint}`, wanted, true)],
            [() => searchWiki('en', name, wanted, true)]
        ] : [
            [() => searchWiki('en', `${team} ${hint}`, wanted), () => searchWikidata(team, wanted),
                ...(/soccer|futsal/i.test(sport) ? [() => searchTransfermarkt(team, wanted)] : [])],
            [() => searchSportsDb(team, wanted)],
            ['en', 'da', 'no', 'sv', 'de', 'es', 'pt', 'fr', 'it', 'nl'].map(lang => () => searchWiki(lang, team, wanted)),
            ['hr', 'bs', 'sr', 'sl', 'tr', 'pl', 'cs', 'sk', 'hu', 'ro', 'el', 'bg', 'ru', 'uk', 'fi', 'he', 'ar', 'fa'].map(lang => () => searchWiki(lang, team, wanted)),
            core.length && core.length < wanted.length
                ? [() => searchWiki('en', `${core.join(' ')} ${hint}`, core, false, true)] : []
        ];
        const fast = person ? 2 : 1;
        let failed = false;
        for (const tier of deep ? tiers.slice(fast) : tiers.slice(0, fast)) {
            const results = await Promise.allSettled(tier.map(attempt => attempt()));
            for (const r of results) {
                if (r.status === 'rejected') { failed = true; continue; }
                if (!r.value) continue;
                try {
                    const art = await download(r.value);
                    note(`${team}: bulundu → ${r.value}`);
                    return art;
                } catch (e) {
                    failed = true;
                    note(`${team}: görsel indirilemedi (${e.message}) → ${r.value}`);
                }
            }
        }
        if (!deep) return null;
        note(`${team}: ${failed ? 'arama hatalarla bitti' : 'hiçbir kaynakta bulunamadı'}`);
        if (failed) throw new Error('arama tamamlanamadı');
        return null;
    }

    function initialsBadge(team) {
        const c = document.createElement('canvas');
        c.width = c.height = 200;
        const ctx = c.getContext('2d');
        const words = cleanName(team).split(' ');
        const text = (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
        ctx.strokeStyle = ctx.fillStyle = '#e2e8f0';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(100, 100, 92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = 'bold 80px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 100, 104);
        const hue = [...words.join('')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 0);
        ctx.fillStyle = `hsl(${hue}, 55%, 45%)`;
        const probe = document.createElement('canvas').getContext('2d');
        probe.fillStyle = ctx.fillStyle;
        const hex = probe.fillStyle;
        const color = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
        return { data: c.toDataURL('image/png'), color };
    }

    function blobToDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    }

    async function dataUrlToBitmap(dataUrl) {
        const [head, body] = dataUrl.split(',');
        const bytes = Uint8Array.from(atob(body), c => c.charCodeAt(0));
        return createImageBitmap(new Blob([bytes], { type: head.slice(5).split(';')[0] }));
    }

    function dominantColor(bitmap) {
        const c = document.createElement('canvas');
        c.width = c.height = 40;
        const ctx = c.getContext('2d');
        ctx.drawImage(bitmap, 0, 0, 40, 40);
        const px = ctx.getImageData(0, 0, 40, 40).data;
        const buckets = {};
        for (let i = 0; i < px.length; i += 4) {
            const [r, g, b, a] = [px[i], px[i + 1], px[i + 2], px[i + 3]];
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            if (a < 200 || max < 50 || (max - min) / max < 0.35) continue;
            const key = `${r >> 6},${g >> 6},${b >> 6}`;
            const k = buckets[key] || (buckets[key] = [0, 0, 0, 0]);
            k[0] += r; k[1] += g; k[2] += b; k[3]++;
        }
        const top = Object.values(buckets).sort((a, b) => b[3] - a[3])[0];
        return top ? top.slice(0, 3).map(v => Math.round(v / top[3])).join(',') : '100,116,139';
    }

    async function loadArt(team, sport, manualUrl, pfl, deep) {
        const key = ART_KEY + cleanName(team);
        if (!manualUrl) {
            const saved = GM_getValue(key, null);
            if (saved && saved.data && (saved.manual || saved.v >= 3)) return saved;
            if (saved && saved.v === 9 && Date.now() - saved.ts < 86400000) return null;
        }
        const download = async url => {
            const data = await shrink(await blobToDataUrl(await gmGet(url, 'blob')));
            return { data, person: INDIVIDUAL.test(sport), color: dominantColor(await dataUrlToBitmap(data)), ts: Date.now(), v: 3, manual: !!manualUrl };
        };
        const art = manualUrl ? await download(manualUrl) : await findLogo(team, sport, pfl, download, deep);
        if (!art) {
            if (!deep) return 'deeper';
            GM_setValue(key, { ts: Date.now(), v: 9 });
            return null;
        }
        GM_setValue(key, art);
        return art;
    }

    const FL_BASE = 'https://football-logos.cc';
    const FL_KEY = 'asya_fl_index_v1';
    let flIndexJob = null;

    function flIndex() {
        if (flIndexJob) return flIndexJob;
        const saved = GM_getValue(FL_KEY, null);
        if (saved && Date.now() - saved.ts < 7 * 86400000) return (flIndexJob = Promise.resolve(saved.teams));
        flIndexJob = (async () => {
            const skip = /^(all|national-teams|collections|map|new|request|submit|tournaments|brands|video-games|dls|logo-maker|kit-maker|wallpapers|blog|license|es|pt|ar)$/;
            const all = await request(FL_BASE + '/all/', 'text');
            const countries = [...new Set([...all.matchAll(/href="(?:https:\/\/football-logos\.cc)?\/([a-z0-9-]+)\/"/g)].map(m => m[1]))]
                .filter(c => !skip.test(c));
            const teams = {};
            let next = 0;
            const worker = async () => {
                while (next < countries.length) {
                    const country = countries[next++];
                    try {
                        const html = await request(`${FL_BASE}/${country}/`, 'text');
                        const re = new RegExp(`assets\\.football-logos\\.cc/logos/${country}/\\d+x\\d+/([a-z0-9-]+)\\.[a-f0-9]+\\.png`, 'g');
                        for (const m of html.matchAll(re)) {
                            if (m[1].includes('--')) continue;
                            const list = teams[m[1]] || (teams[m[1]] = []);
                            if (!list.includes(country)) list.push(country);
                        }
                    } catch (e) { note(`football-logos ${country}: ${e.message}`); }
                }
            };
            await Promise.all([worker(), worker(), worker()]);
            const count = Object.keys(teams).length;
            note(`football-logos listesi: ${countries.length} ülke, ${count} kulüp`);
            if (count > 500) GM_setValue(FL_KEY, { ts: Date.now(), teams });
            return teams;
        })().catch(e => {
            note('football-logos listesi alınamadı: ' + e.message);
            flIndexJob = null;
            return {};
        });
        return flIndexJob;
    }

    function flMatch(teams, team) {
        const wanted = cleanName(team).split(' ');
        const hits = [];
        for (const [slug, countries] of Object.entries(teams)) {
            const words = cleanName(slug.replace(/-/g, ' ')).split(' ');
            if (!wanted.every(w => words.includes(w))) continue;
            const extra = words.filter(w => !wanted.includes(w));
            if (extra.length > 1 || extra.some(w => /^(women|b|ii|u\d\d)$/.test(w))) continue;
            countries.forEach(country => hits.push({ slug, country, extra: extra.length }));
        }
        const best = Math.min(...hits.map(h => h.extra));
        const top = hits.filter(h => h.extra === best);
        return top.length === 1 ? top[0] : null;
    }

    async function loadFootballLogo(team) {
        const hit = flMatch(await flIndex(), team);
        if (!hit) return null;
        const html = await gmGet(`${FL_BASE}/${hit.country}/${hit.slug}/`, 'text');
        const url = html.match(new RegExp(`https://assets\\.football-logos\\.cc/logos/${hit.country}/256x256/${hit.slug}\\.[a-f0-9]+\\.png`));
        if (!url) return null;
        const art = await loadFixed(team, url[0]);
        art.source = 'fl';
        GM_setValue(ART_KEY + cleanName(team), art);
        note(`${team}: bulundu (football-logos.cc) → ${url[0]}`);
        return art;
    }

    function showCredit() {
        if (document.getElementById('asya-credit')) return;
        const a = document.createElement('a');
        a.id = 'asya-credit';
        a.href = FL_BASE;
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'Kulüp logoları: football-logos.cc';
        a.style.cssText = 'position:fixed;right:10px;bottom:8px;z-index:9999;font-size:11px;color:#94a3b8;';
        document.body.appendChild(a);
    }

    async function loadFixed(team, url) {
        const data = await shrink(await blobToDataUrl(await gmGet(url, 'blob')));
        const art = { data, color: dominantColor(await dataUrlToBitmap(data)), ts: Date.now(), v: 3 };
        GM_setValue(ART_KEY + cleanName(team), art);
        return art;
    }

    function getArt(team, sport, pfl) {
        team = team.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
        const key = cleanName(team);
        if (!key) return Promise.resolve(null);
        if (artMemory.has(key)) return artMemory.get(key);

        const saved = GM_getValue(ART_KEY + key, null);
        const failed = () => { artMemory.delete(key); return null; };
        let job;
        if (saved && saved.data && (saved.manual || saved.v >= 3)) {
            job = Promise.resolve(saved);
        } else if (fixedLogo(team)) {
            job = loadFixed(team, fixedLogo(team)).catch(failed);
        } else {
            const search = () => new Promise(resolve => {
                const run = deep => () => loadArt(team, sport, undefined, pfl, deep).then(art => {
                    if (art === 'deeper') later.push(run(true));
                    else resolve(art);
                }, () => resolve(failed()));
                waiting.push(run(false));
                pump();
            });
            job = /soccer|futsal/i.test(sport)
                ? loadFootballLogo(team).catch(() => null).then(art => art || search())
                : search();
        }
        artMemory.set(key, job);
        return job;
    }

    async function paintSide(layer, side, art) {
        const placeholder = !art;
        if (!art) art = initialsBadge(layer.dataset.sig.split('||')[side === 'home' ? 0 : 1]);
        const bitmap = await dataUrlToBitmap(art.data);
        const canvas = document.createElement('canvas');
        if (placeholder && layer.querySelector('.asya-logo-' + side)) return;
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        canvas.className = 'asya-logo asya-logo-' + side + (art.person ? ' asya-person' : '');
        if (art.source === 'fl') showCredit();
        layer.style.setProperty('--asya-' + side, art.color);
        layer.querySelectorAll('.asya-logo-' + side).forEach(n => n.remove());
        layer.appendChild(canvas);
    }

    function applyTeamArt(card, home, away) {
        const sig = `${home}||${away}`;
        const old = card.querySelector(':scope > .asya-art');
        if (old && old.dataset.sig === sig) return;
        if (old) old.remove();

        const layer = document.createElement('div');
        layer.className = 'asya-art';
        layer.dataset.sig = sig;
        layer.setAttribute('aria-hidden', 'true');
        if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
        card.style.isolation = 'isolate';
        card.appendChild(layer);

        const sport = (card.innerText.match(/ice hockey|hockey|basket|volley|handball|futsal|soccer|table tennis|tennis|badminton|mma|padel/i) || [''])[0];
        const pfl = /\bPFL\b/i.test(card.innerText);
        [['home', home], ['away', away]].forEach(([side, team]) => {
            let done = false;
            getArt(team, sport, pfl).then(a => { done = true; return paintSide(layer, side, a); }).catch(() => {});
            setTimeout(() => { if (!done) paintSide(layer, side, null).catch(() => {}); }, 50);
        });

        if (card.dataset.asyaArtClick) return;
        card.dataset.asyaArtClick = '1';
        card.addEventListener('click', async (e) => {
            if (!e.altKey) return;
            e.preventDefault();
            e.stopPropagation();
            const current = card.querySelector(':scope > .asya-art');
            if (!current) return;
            const r = card.getBoundingClientRect();
            const side = e.clientX < r.left + r.width / 2 ? 'home' : 'away';
            const team = current.dataset.sig.split('||')[side === 'home' ? 0 : 1];
            if (e.shiftKey) {
                GM_setValue(ART_KEY + cleanName(team), { ...initialsBadge(team), v: 3, manual: true });
                artMemory.set(cleanName(team), Promise.resolve(GM_getValue(ART_KEY + cleanName(team))));
                await paintSide(current, side, await artMemory.get(cleanName(team)));
                return;
            }
            const url = window.prompt(`${team} için logo görsel adresi (https://...):`);
            if (!url) return;
            try {
                const art = await loadArt(team, sport, url.trim());
                artMemory.set(cleanName(team), Promise.resolve(art));
                await paintSide(current, side, art);
            } catch (err) {
                window.alert('Logo yüklenemedi. Doğrudan bir görsel adresi deneyin.');
            }
        }, true);
    }

    function findCardContainer(startEl) {
        let cur = startEl.parentElement;
        for (let depth = 0; depth < 7 && cur && cur !== document.body; depth++) {
            const r = cur.getBoundingClientRect();
            if (r.width > 300 && r.height >= 55 && r.height <= 220) {
                const cs = window.getComputedStyle(cur);
                if (parseFloat(cs.borderRadius || '0') >= 6) return cur;
            }
            cur = cur.parentElement;
        }
        return null;
    }

    function enhanceMatchCards() {
        const seen = new Set();
        const els = document.querySelectorAll('span, div, p, h3, h4');
        for (const el of els) {
            if (el.closest('#asya-pro-overlay') || el.closest('.asya-mail-popover') || el.children.length > 0) continue;
            const txt = (el.textContent || '').trim();
            let homeName = '', awayName = '';

            if (/^vs\.?$/i.test(txt) && el.previousElementSibling && el.nextElementSibling) {
                homeName = (el.previousElementSibling.textContent || '').trim();
                awayName = (el.nextElementSibling.textContent || '').trim();
            } else if (txt.length >= 5 && txt.length <= 120 && /\s+vs\.?\s+/i.test(txt)) {
                const parts = txt.split(/\s+vs\.?\s+/i);
                if (parts.length === 2) { homeName = parts[0].trim(); awayName = parts[1].trim(); }
            }
            if (!homeName || !awayName) continue;

            const card = findCardContainer(el);
            if (!card || seen.has(card)) continue;
            seen.add(card);
            applyTeamArt(card, homeName, awayName);

            const sig = `${homeName}||${awayName}`;
            if (card.dataset.asyaMailSig === sig && card.querySelector('.asya-mail-btn')) continue;
            card.dataset.asyaMailSig = sig;
            card.querySelectorAll('.asya-mail-btn').forEach(n => n.remove());

            const fullText = card.innerText || '';
            const hasDuzelt = /düzelt/i.test(fullText);
            const isExpanded = /maç id|platform|kaynaklar/i.test(fullText);

            const mailBtn = document.createElement('button');
            mailBtn.type = 'button';
            mailBtn.className = 'asya-mail-btn';
            mailBtn.title = 'Removal Mail Template Kopyala';
            if (hasDuzelt) {
                mailBtn.style.top = '34px';
                mailBtn.style.transform = 'none';
            } else if (isExpanded) {
                mailBtn.style.top = '52%';
                mailBtn.style.right = '22px';
            }
            mailBtn.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
            mailBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                const lines = fullText.split('\n').map(s => s.trim()).filter(Boolean);
                openMailPopover(mailBtn, {
                    homeName,
                    awayName,
                    apiMatch: findApiMatch(homeName, awayName),
                    domType: /observer/i.test(fullText) ? 'Observer' : (/split/i.test(fullText) ? 'Split' : 'Production'),
                    domSource: lines.find(l => /\(stream\)|venue call|tv|betradar|ctv/i.test(l)) || '',
                    domSport: lines.find(l => /soccer|hockey|basket|volley|tennis|handball|futsal|baseball|rugby|badminton|cricket|mma|padel/i.test(l) && !/vs/i.test(l)) || '',
                    domLeague: lines.find(l => l !== homeName && l !== awayName && !/^vs$/i.test(l) && l.length > 2) || ''
                });
            });

            if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
            card.appendChild(mailBtn);
        }
    }

    function injectStyles() {
        if (document.getElementById('asya-pro-style')) return;
        const style = document.createElement('style');
        style.id = 'asya-pro-style';
        style.textContent = `
            #asya-pro-nav-btn {
                display: inline-flex; align-items: center; justify-content: center;
                background: transparent; border: 1px solid transparent;
                cursor: pointer; white-space: nowrap;
            }
            #asya-pro-nav-btn:hover { background: rgba(255,255,255,0.05); }
            #asya-pro-nav-btn[aria-expanded="true"] { color: #fff; background: rgba(255,255,255,0.08); }
            .asya-art {
                position: absolute; inset: 0; z-index: -1; overflow: hidden;
                border-radius: inherit; pointer-events: none;
                background: linear-gradient(90deg,
                    rgba(var(--asya-home, 100,116,139), 0.34) 0%,
                    rgba(var(--asya-home, 100,116,139), 0.22) 42%,
                    rgba(var(--asya-away, 100,116,139), 0.22) 56%,
                    rgba(var(--asya-away, 100,116,139), 0.34) 100%);
            }
            .asya-logo {
                position: absolute; top: 50%; transform: translate(-50%, -50%);
                height: 165%; width: auto; max-width: 24%; object-fit: contain; opacity: 0.3;
            }
            .asya-person { height: 100%; aspect-ratio: 1; object-fit: cover; object-position: top; border-radius: 50%; opacity: 0.5; }
            .asya-logo-home { left: 34%; }
            .asya-logo-away { left: 73%; }
            .asya-mail-btn {
                position: absolute; top: 50%; right: 46px; transform: translateY(-50%);
                z-index: 5; width: 24px; height: 24px; padding: 0; border: none;
                background: transparent; color: #94a3b8; display: inline-flex;
                align-items: center; justify-content: center; cursor: pointer;
            }
            .asya-mail-btn:hover { color: #93c5fd; transform: translateY(-50%) scale(1.08); }
            .asya-mail-popover {
                position: fixed; z-index: 100005; width: 360px; background: #121622;
                border: 1px solid rgba(91,141,239,0.4); border-radius: 14px; padding: 14px;
                box-shadow: 0 20px 50px rgba(0,0,0,0.72); color: #e4e4e7;
            }
            .amp-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
            .amp-title { font-size: 13px; font-weight: 700; color: #f8fafc; }
            .amp-copy-btn {
                padding: 5px 10px; border-radius: 8px; border: 1px solid rgba(91,141,239,0.45);
                background: rgba(91,141,239,0.18); color: #e0e7ff; font-size: 11.5px; font-weight: 600; cursor: pointer;
            }
            .amp-text {
                width: 100%; height: 210px; background: #0b0e16; border: 1px solid rgba(255,255,255,0.08);
                border-radius: 10px; padding: 10px; color: #cbd5e1; font-family: ui-monospace, monospace;
                font-size: 12px; resize: vertical; box-sizing: border-box;
            }
            .amp-toast {
                margin-top: 8px; padding: 6px 10px; border-radius: 8px;
                background: rgba(78,168,133,0.16); color: #6ee7b7; font-size: 12px; font-weight: 600;
            }
            #asya-pro-overlay {
                position: fixed; inset: 0; z-index: 99999; background: rgba(6,8,13,0.76);
                backdrop-filter: blur(8px); display: none; align-items: center; justify-content: center; padding: 20px;
            }
            #asya-pro-overlay.open { display: flex; }
            #asya-pro-modal {
                width: min(1200px, 96vw); height: min(86vh, 840px);
                background: linear-gradient(180deg, #11141d 0%, #0b0d13 100%);
                border: 1px solid rgba(255,255,255,0.09); border-radius: 20px;
                display: flex; flex-direction: column; overflow: hidden; color: #e4e4e7;
            }
            .ap-header {
                display: flex; justify-content: space-between; align-items: center;
                padding: 16px 24px; border-bottom: 1px solid rgba(255,255,255,0.07); gap: 12px; flex-wrap: wrap;
            }
            .ap-nav { display: flex; gap: 6px; }
            .ap-tab-btn {
                padding: 7px 14px; border-radius: 9px; border: 1px solid transparent;
                background: transparent; color: #94a3b8; font-size: 13px; font-weight: 600; cursor: pointer;
            }
            .ap-tab-btn.active { background: rgba(91,141,239,0.18); border-color: rgba(91,141,239,0.4); color: #fff; }
            .ap-btn {
                padding: 7px 13px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.1);
                background: rgba(255,255,255,0.05); color: #e2e8f0; font-size: 12.5px; font-weight: 600; cursor: pointer;
            }
            .ap-body { padding: 22px 26px; overflow-y: auto; flex: 1; }
            .ap-hero {
                background: linear-gradient(135deg, rgba(78,168,133,0.16) 0%, rgba(91,141,239,0.14) 52%, rgba(16,20,31,0.96) 100%);
                border: 1px solid rgba(110,231,183,0.20);
                border-radius: 18px; padding: 22px 26px; margin-bottom: 16px;
                display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;
                box-shadow: 0 12px 32px rgba(0,0,0,0.32);
            }
            .ap-hero-big {
                font-size: 34px; font-weight: 800; letter-spacing: -0.03em;
                background: linear-gradient(90deg, #ffffff 0%, #a7f3d0 65%, #93c5fd 100%);
                -webkit-background-clip: text; -webkit-text-fill-color: transparent;
                line-height: 1.1;
            }
            .ap-kpi-grid {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
                gap: 12px; margin-bottom: 16px;
            }
            .ap-kpi {
                background: rgba(20,24,36,0.92);
                border: 1px solid rgba(255,255,255,0.08);
                border-top: 2px solid var(--kpi-accent, #5b8def);
                border-radius: 14px; padding: 14px 16px;
            }
            .ap-kpi-lbl { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: #94a3b8; }
            .ap-kpi-val { font-size: 20px; font-weight: 800; color: #f8fafc; margin-top: 4px; }
            .ap-kpi-sub { font-size: 11.5px; color: #64748b; margin-top: 2px; }
            .ap-pills { display: flex; gap: 8px; flex-wrap: wrap; }
            .ap-pill {
                background: rgba(11,14,22,0.72); border: 1px solid rgba(255,255,255,0.09);
                border-radius: 10px; padding: 8px 12px; font-size: 12.5px; color: #cbd5e1;
            }
            .ap-row-meta { display: flex; align-items: center; gap: 8px; }
            .ap-pct {
                font-size: 11px; font-weight: 700; color: #94a3b8;
                background: rgba(255,255,255,0.05); padding: 2px 7px; border-radius: 999px;
            }
            .ap-track { width: 100%; height: 8px; background: rgba(255,255,255,0.06); border-radius: 999px; overflow: hidden; }
            .ap-fill { height: 100%; border-radius: 999px; box-shadow: 0 0 12px rgba(91,141,239,0.22); }
            .ap-two-col { display: grid; grid-template-columns: 1.25fr 1fr; gap: 16px; }
            @media (max-width: 820px) { .ap-two-col { grid-template-columns: 1fr; } }
            .ap-card { background: #141824; border: 1px solid rgba(255,255,255,0.07); border-radius: 16px; padding: 18px 20px; }
            .ap-row { margin-bottom: 10px; }
            .ap-row-top { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px; }

            .ap-rates-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 10px; }
            .ap-rate-item {
                display: flex; justify-content: space-between; align-items: center;
                background: #161b29; border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; padding: 8px 12px; font-size: 12.5px;
            }
            .ap-rate-item input {
                width: 84px; text-align: right; background: #0d1018; border: 1px solid rgba(255,255,255,0.12);
                border-radius: 7px; color: #f8fafc; padding: 4px 7px; font-size: 12.5px;
            }
        `;
        document.head.appendChild(style);
    }

    function ensureModal() {
        if (document.getElementById('asya-pro-overlay')) return;
        const overlay = document.createElement('div');
        overlay.id = 'asya-pro-overlay';
        overlay.innerHTML = `
            <div id="asya-pro-modal">
                <div class="ap-header">
                    <strong>⚡ Scout Pro • Kategori 7</strong>
                    <div class="ap-nav">
                        <button class="ap-tab-btn active" data-tab="salary">Maaş</button>
                        <button class="ap-tab-btn" data-tab="stats">İstatistikler</button>
                        <button class="ap-tab-btn" data-tab="rates">Ücret Tablosu</button>
                    </div>
                    <div style="display:flex;gap:8px;align-items:center;">
                        <span id="ap-sync-lbl" style="font-size:11.5px;color:#64748b;"></span>
                        <button class="ap-btn" id="ap-refresh-btn">Güncelle</button>
                        <button class="ap-btn" id="ap-close-btn">✕</button>
                    </div>
                </div>
                <div class="ap-body" id="ap-body"></div>
            </div>
        `;
        document.body.appendChild(overlay);
        overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
        document.getElementById('ap-close-btn').addEventListener('click', closeModal);
        document.getElementById('ap-refresh-btn').addEventListener('click', syncAllData);
        overlay.querySelectorAll('.ap-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                state.activeTab = btn.getAttribute('data-tab');
                overlay.querySelectorAll('.ap-tab-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                renderModalContent();
            });
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (activePopover) closeMailPopover();
                else if (state.isOpen) closeModal();
            }
        });
    }

    function openModal() {
        ensureModal();
        state.isOpen = true;
        document.getElementById('asya-pro-overlay').classList.add('open');
        const nb = document.getElementById('asya-pro-nav-btn');
        if (nb) nb.setAttribute('aria-expanded', 'true');
        if (state.matches.length === 0) syncAllData();
        else renderModalContent();
    }

    function closeModal() {
        state.isOpen = false;
        const ov = document.getElementById('asya-pro-overlay');
        if (ov) ov.classList.remove('open');
        const nb = document.getElementById('asya-pro-nav-btn');
        if (nb) nb.setAttribute('aria-expanded', 'false');
    }

    function renderModalContent() {
        const body = document.getElementById('ap-body');
        const syncLbl = document.getElementById('ap-sync-lbl');
        if (!body) return;
        if (syncLbl) syncLbl.textContent = state.loading ? 'Yükleniyor...' : (state.lastSync ? `Son: ${state.lastSync}` : '');
        if (state.loading && state.matches.length === 0) {
            body.innerHTML = `<div style="text-align:center;padding:60px 0;color:#94a3b8;">Maç verileri yükleniyor...</div>`;
            return;
        }
        if (state.error) {
            body.innerHTML = `<div style="color:#fb7185;">${esc(state.error)}</div>`;
            return;
        }

        const rates = getRates();
        const now = new Date();
        const curYM = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
        const enriched = state.matches.map(m => {
            const dt = berlinToDate(Number(m.year), Number(m.month), Number(m.day), Number(m.hour || 0), Number(m.minute || 0));
            return {
                ym: `${Number(m.year)}-${pad2(Number(m.month))}`,
                isPast: dt.getTime() <= now.getTime(),
                sport: (m.sport || 'Diğer').trim(),
                earning: calculateEarning(m, rates)
            };
        });

        const months = Array.from(new Set([...enriched.map(x => x.ym), curYM])).sort().reverse();
        if (!state.selectedYM || !months.includes(state.selectedYM)) state.selectedYM = curYM;

        if (state.activeTab === 'salary') {
            const mList = enriched.filter(x => x.ym === state.selectedYM);
            const confirmed = mList.filter(x => x.isPast);
            const planned = mList.filter(x => !x.isPast);
            const confTL = confirmed.reduce((s, x) => s + x.earning, 0);
            const planTL = planned.reduce((s, x) => s + x.earning, 0);

            const spMap = {};
            mList.forEach(x => {
                if (!spMap[x.sport]) spMap[x.sport] = { count: 0, total: 0 };
                spMap[x.sport].count += 1;
                spMap[x.sport].total += x.earning;
            });
            const spSorted = Object.entries(spMap).sort((a, b) => b[1].total - a[1].total);
            const maxSp = spSorted.length ? Math.max(spSorted[0][1].total, 1) : 1;

            body.innerHTML = `
                <div style="display:flex;gap:10px;align-items:center;margin-bottom:16px;">
                    <select id="ap-month-sel" class="ap-btn">${months.map(ym => {
                        const [yy, mm] = ym.split('-');
                        return `<option value="${ym}" ${ym === state.selectedYM ? 'selected' : ''}>${TR_MONTHS[parseInt(mm, 10) - 1] || mm} ${yy}</option>`;
                    }).join('')}</select>
                    <button id="ap-fetch-month-btn" class="ap-btn">Bu Ayı Çek</button>
                </div>
                <div class="ap-hero">
                    <div>
                        <div style="font-size:11.5px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#94a3b8;">${esc(state.selectedYM)} • Kesinleşen Kazanç</div>
                        <div class="ap-hero-big">${formatTL(confTL)}</div>
                        <div style="font-size:13px;color:#cbd5e1;margin-top:6px;">
                            Tahmini Ay Sonu: <strong style="color:#93c5fd;">${formatTL(confTL + planTL)}</strong>
                            &nbsp;•&nbsp; Maç Başı Ort.: <strong style="color:#6ee7b7;">${formatTL(confirmed.length ? confTL / confirmed.length : 0)}</strong>
                        </div>
                    </div>
                    <div class="ap-pills">
                        <div class="ap-pill">Tamamlanan: <strong style="color:#6ee7b7;">${confirmed.length}</strong></div>
                        <div class="ap-pill">Planlı: <strong style="color:#93c5fd;">${planned.length}</strong></div>
                        <div class="ap-pill">Toplam: <strong>${mList.length}</strong></div>
                    </div>
                </div>
                <div class="ap-kpi-grid">
                    <div class="ap-kpi" style="--kpi-accent:#4ea885;">
                        <div class="ap-kpi-lbl">Kesinleşen</div>
                        <div class="ap-kpi-val">${formatTL(confTL)}</div>
                        <div class="ap-kpi-sub">${confirmed.length} maç</div>
                    </div>
                    <div class="ap-kpi" style="--kpi-accent:#5b8def;">
                        <div class="ap-kpi-lbl">Planlı Kazanç</div>
                        <div class="ap-kpi-val">${formatTL(planTL)}</div>
                        <div class="ap-kpi-sub">${planned.length} maç</div>
                    </div>
                    <div class="ap-kpi" style="--kpi-accent:#4b9eb3;">
                        <div class="ap-kpi-lbl">Maç Başı Ort.</div>
                        <div class="ap-kpi-val">${formatTL(confirmed.length ? confTL / confirmed.length : 0)}</div>
                        <div class="ap-kpi-sub">Tamamlanan ortalaması</div>
                    </div>
                    <div class="ap-kpi" style="--kpi-accent:#8b7ec8;">
                        <div class="ap-kpi-lbl">Branş Sayısı</div>
                        <div class="ap-kpi-val">${spSorted.length}</div>
                        <div class="ap-kpi-sub">Aktif kategori</div>
                    </div>
                </div>
                <div class="ap-two-col">
                    <div class="ap-card">
                        <div style="font-size:13.5px;font-weight:700;color:#f8fafc;margin-bottom:14px;">Branş Bazlı Kazanç</div>
                        ${spSorted.map(([sp, info], i) => {
                            const pctBar = ((info.total / maxSp) * 100).toFixed(1);
                            const share = confTL + planTL > 0 ? ((info.total / (confTL + planTL)) * 100).toFixed(1) : '0.0';
                            const col = PALETTE[i % PALETTE.length];
                            return `
                                <div class="ap-row">
                                    <div class="ap-row-top">
                                        <span><strong style="color:#f1f5f9;">${esc(sp)}</strong> <span style="color:#64748b;">(${info.count})</span></span>
                                        <span class="ap-row-meta"><span class="ap-pct">%${share}</span><strong style="color:#e2e8f0;">${formatTL(info.total)}</strong></span>
                                    </div>
                                    <div class="ap-track"><div class="ap-fill" style="width:${pctBar}%;background:${col};"></div></div>
                                </div>
                            `;
                        }).join('') || '<div style="color:#64748b;">Bu ay kayıt yok.</div>'}
                    </div>
                    <div class="ap-card">
                        <div style="font-size:13.5px;font-weight:700;color:#f8fafc;margin-bottom:14px;">Aylık Özet</div>
                        ${months.slice(0, 6).map((ym) => {
                            const list = enriched.filter(x => x.ym === ym);
                            const total = list.reduce((s, x) => s + x.earning, 0);
                            const [yy, mm] = ym.split('-');
                            const lbl = `${TR_MONTHS[parseInt(mm, 10) - 1] || mm} ${yy}`;
                            const active = ym === state.selectedYM;
                            return `
                                <div class="ap-row">
                                    <div class="ap-row-top">
                                        <span style="${active ? 'color:#6ee7b7;font-weight:700;' : 'color:#cbd5e1;'}">${esc(lbl)} (${list.length})</span>
                                        <strong style="color:#f8fafc;">${formatTL(total)}</strong>
                                    </div>
                                    <div class="ap-track"><div class="ap-fill" style="width:${Math.min(100, Math.max(8, (total / Math.max(confTL + planTL, 1)) * 75)).toFixed(1)}%;background:${active ? '#4ea885' : '#5b8def'};"></div></div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
            document.getElementById('ap-month-sel').addEventListener('change', (e) => { state.selectedYM = e.target.value; renderModalContent(); });
            document.getElementById('ap-fetch-month-btn').addEventListener('click', () => fetchExtraMonth(state.selectedYM));
        } else if (state.activeTab === 'stats') {
            const spMap = {};
            enriched.forEach(x => { spMap[x.sport] = (spMap[x.sport] || 0) + 1; });
            const top = Object.entries(spMap).sort((a, b) => b[1] - a[1]).slice(0, 12);
            const maxC = top.length ? Math.max(top[0][1], 1) : 1;
            body.innerHTML = `<div class="ap-card">${top.map(([sp, cnt], i) => `
                <div class="ap-row">
                    <div class="ap-row-top"><span>${esc(sp)}</span><span>${cnt} maç</span></div>
                    <div class="ap-track"><div class="ap-fill" style="width:${((cnt / maxC) * 100).toFixed(1)}%;background:${PALETTE[i % PALETTE.length]};"></div></div>
                </div>
            `).join('')}</div>`;
        } else {
            const entries = Object.entries(rates).sort((a, b) => a[0].localeCompare(b[0]));
            body.innerHTML = `
                <div style="display:flex;justify-content:flex-end;gap:8px;margin-bottom:14px;">
                    <button id="ap-reset-rates" class="ap-btn">Varsayılan</button>
                    <button id="ap-save-rates" class="ap-btn">Kaydet</button>
                </div>
                <div class="ap-rates-grid">${entries.map(([sp, price]) => `
                    <div class="ap-rate-item"><span>${esc(sp)}</span><input type="number" step="0.25" data-sport="${esc(sp)}" value="${price}"></div>
                `).join('')}</div>
            `;
            document.getElementById('ap-save-rates').addEventListener('click', () => {
                const updated = {};
                body.querySelectorAll('input').forEach(inp => {
                    const val = parseFloat(inp.value);
                    if (!isNaN(val)) updated[inp.getAttribute('data-sport')] = val;
                });
                saveRates(updated);
                renderModalContent();
            });
            document.getElementById('ap-reset-rates').addEventListener('click', () => {
                localStorage.removeItem(STORAGE_RATES_KEY);
                renderModalContent();
            });
        }
    }

    function mountNavButton() {
        injectStyles();
        if (document.getElementById('asya-pro-nav-btn')) return;
        const nav = document.querySelector('header nav') || document.querySelector('nav');
        if (!nav) return;

        const btn = document.createElement('button');
        btn.id = 'asya-pro-nav-btn';
        btn.type = 'button';
        btn.textContent = 'Maaş & İstatistik';
        btn.setAttribute('aria-expanded', 'false');

        const siblings = Array.from(nav.querySelectorAll('a, button')).filter(el => el.id !== 'asya-pro-nav-btn');
        const refEl = siblings[siblings.length - 1];
        if (refEl) {
            const cs = window.getComputedStyle(refEl);
            btn.className = refEl.className || '';
            btn.style.fontFamily = cs.fontFamily;
            btn.style.fontSize = cs.fontSize;
            btn.style.fontWeight = cs.fontWeight;
            btn.style.lineHeight = cs.lineHeight;
            btn.style.letterSpacing = cs.letterSpacing;
            btn.style.padding = cs.padding;
            btn.style.height = cs.height;
            btn.style.borderRadius = cs.borderRadius;
            btn.style.color = cs.color;
        }
        btn.addEventListener('click', openModal);
        nav.appendChild(btn);
    }

    GM_registerMenuCommand('Logo raporunu kopyala', () => {
        copyToClipboard(['Sürüm 3.9.2', ...artLog].join('\n'));
        window.alert(`Rapor kopyalandı (${artLog.length} satır).`);
    });
    GM_registerMenuCommand('GitHub sync JSON kopyala (manuel logolar + ücretler)', () => {
        const json = exportManualSyncJson();
        copyToClipboard(json);
        window.alert('GitHub sync JSON panoya kopyalandı. Repodaki asya-scout-sync.json dosyasına yapıştırabilirsin.');
    });
    GM_registerMenuCommand('GitHub synci şimdi çek', () => {
        pullGithubSync((ok, count) => {
            window.alert(ok ? `GitHub sync tamamlandı (${count} logo güncellendi).` : 'GitHub sync başarısız oldu.');
            if (ok) window.location.reload();
        });
    });
    GM_registerMenuCommand('Logo önbelleğini temizle (elle eklenenler kalır)', () => {
        GM_listValues().filter(k => k.startsWith(ART_KEY) && !(GM_getValue(k) || {}).manual).forEach(k => GM_deleteValue(k));
        window.location.reload();
    });

    cleanupLegacyStorage();
    loadCache();

    let timer = null;
    const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
            mountNavButton();
            enhanceMatchCards();
        }, 350);
    };

    const boot = () => {
        mountNavButton();
        enhanceMatchCards();
        pullGithubSync((ok, count) => {
            if (ok && count > 0) enhanceMatchCards();
        });
        if (state.matches.length === 0) syncAllData();
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    };

    if (document.readyState === 'complete') setTimeout(boot, 600);
    else window.addEventListener('load', () => setTimeout(boot, 600), { once: true });
})();
