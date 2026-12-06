/* Détour Absurde — version web du projet Python (Tkinter) de Gabriel Jauniau.
   Même base de données (aéroports + routes), même algorithme de recherche du trajet le plus long. */
(function () {
  "use strict";

  /* ------------------------------------------------------------------ constantes */
  var AVERAGE_SPEED_KMH = 850;
  var LAYOVER_HOURS = 2;
  var MAP_LAT_TOP = 80;
  var MAP_LAT_BOTTOM = -60;
  var SEGMENT_MS = 1100;

  var COLOR = {
    accent: "#38bdf8", accent2: "#7dd3fc", accent3: "#e0f2fe", success: "#22c55e", warning: "#f59e0b",
    error: "#ef4444", subtle: "#5d7f9c", muted: "#8fb0cb", water: "#05111c", frame: "#132c44",
    grid: "#0d2233", gridStrong: "#16354f", netDot: "#3a7fb0", glow: "#0b3a5c", badge: "#0a2033", outline: "#1e4466"
  };

  var CAPTCHA_BANK = [
    { word: "glace", instruction: "Sélectionne les 3 images de glace.", groups: ["glace_glacon", "glace_dessert"] },
    { word: "souris", instruction: "Sélectionne les 3 images de souris.", groups: ["souris_animal", "souris_objet"] },
    { word: "avocat", instruction: "Sélectionne les 3 images d'avocat.", groups: ["avocat_fruit", "avocat_metier"] }
  ];
  var CAPTCHA_FAIL_MESSAGES = [
    "Erreur de validation. Merci de réessayer.",
    "Validation refusée. Réessaie une nouvelle grille.",
    "Impossible de confirmer la sélection. Nouvelle tentative requise.",
    "La vérification a échoué. Recommence depuis le début."
  ];

  var AIRPORT_LABEL_OVERRIDES = {
    CDG: "Paris", ORY: "Paris", LYS: "Lyon", NCE: "Nice", MAD: "Madrid", BCN: "Barcelone", LHR: "Londres",
    MAN: "Manchester", FRA: "Francfort", MUC: "Munich", FCO: "Rome", AMS: "Amsterdam", IST: "Istanbul",
    JFK: "New York", LAX: "Los Angeles", SFO: "San Francisco", MIA: "Miami", ORD: "Chicago", YYZ: "Toronto",
    YVR: "Vancouver", MEX: "Mexico", GRU: "Sao Paulo", EZE: "Buenos Aires", SCL: "Santiago", CAI: "Le Caire",
    JNB: "Johannesburg", DXB: "Dubaï", DOH: "Doha", DEL: "Delhi", BOM: "Mumbai", PEK: "Pékin", HKG: "Hong Kong",
    NRT: "Tokyo", ICN: "Séoul", SIN: "Singapour", BKK: "Bangkok", SYD: "Sydney", MEL: "Melbourne", AKL: "Auckland"
  };
  var LABEL_SUFFIXES = [" Charles de Gaulle", " Orly", " Saint-Exupery", " Cote d'Azur", " Barajas", " El Prat",
    " Heathrow", " Fiumicino", " Schiphol", " Capital", " Changi", " Suvarnabhumi", " Narita", " Incheon",
    " Pearson", " Guarulhos", " Ezeiza", " JFK", " O'Hare", " International Airport", " Airport", " International"];

  var COUNTRY_FR = {
    "France": "France", "Spain": "Espagne", "United Kingdom": "Royaume-Uni", "Germany": "Allemagne", "Italy": "Italie",
    "Netherlands": "Pays-Bas", "Turkey": "Turquie", "United States": "États-Unis", "Canada": "Canada",
    "Mexico": "Mexique", "Brazil": "Brésil", "Argentina": "Argentine", "Chile": "Chili", "Egypt": "Égypte",
    "South Africa": "Afrique du Sud", "United Arab Emirates": "Émirats arabes unis", "Qatar": "Qatar", "India": "Inde",
    "China": "Chine", "Japan": "Japon", "South Korea": "Corée du Sud", "Singapore": "Singapour", "Thailand": "Thaïlande",
    "Australia": "Australie", "New Zealand": "Nouvelle-Zélande",
    "Algeria": "Algérie", "Austria": "Autriche", "Belgium": "Belgique", "Bulgaria": "Bulgarie", "Colombia": "Colombie",
    "Czech Republic": "République tchèque", "Denmark": "Danemark", "Ecuador": "Équateur", "Ethiopia": "Éthiopie",
    "Finland": "Finlande", "Ghana": "Ghana", "Greece": "Grèce", "Hungary": "Hongrie", "Indonesia": "Indonésie",
    "Ireland": "Irlande", "Israel": "Israël", "Jordan": "Jordanie", "Kenya": "Kenya", "Kuwait": "Koweït",
    "Malaysia": "Malaisie", "Morocco": "Maroc", "Nigeria": "Nigéria", "Norway": "Norvège", "Peru": "Pérou",
    "Philippines": "Philippines", "Poland": "Pologne", "Portugal": "Portugal", "Romania": "Roumanie",
    "Saudi Arabia": "Arabie saoudite", "Sweden": "Suède", "Switzerland": "Suisse", "Taiwan": "Taïwan",
    "Tanzania": "Tanzanie", "Tunisia": "Tunisie", "Uruguay": "Uruguay", "Vietnam": "Viêt Nam"
  };

  var ABSURD_COMMENTS = [
    [3.0, ["Chef-d'œuvre d'inefficacité. Ton manager va adorer la note de frais.",
           "Tu fais presque le tour de la planète pour aller à côté. Respect absolu."]],
    [1.8, ["Félicitations : une façon remarquablement inefficace de voyager.",
           "Ce trajet semble validé par un comité spécialisé dans la perte de temps."]],
    [1.25, ["Détour honorable. On sent la volonté, il manque juste un peu d'audace.",
            "Pas mal, mais un vrai professionnel du détour aurait ajouté une escale."]],
    [0.0, ["Presque direct… Le réseau ne permet pas de faire pire. Désolé.",
           "Même en cherchant le pire, ce trajet reste raisonnable. Quelle déception."]]
  ];
  var REASONABLE_COMMENTS = [
    "Trajet efficace. Franchement décevant pour une app absurde.",
    "Tu arriveras à l'heure et reposé. Quelle tristesse.",
    "Mode raisonnable activé : aucun sommeil rentabilisé aujourd'hui."
  ];
  var MODE_HINTS = {
    absurde: "Cherche le trajet le PLUS long possible dans la limite d'escales. Idéal pour dormir dans l'avion.",
    raisonnable: "Le moins de vols possible, puis la distance la plus courte. Pour les gens pressés (et ennuyeux)."
  };

  /* ------------------------------------------------------------------ utilitaires */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function stripAccents(s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function fmtKm(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " km"; }
  function formatDuration(hours) {
    var total = Math.round(hours * 60);
    return Math.floor(total / 60) + " h " + String(total % 60).padStart(2, "0");
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function parseCSV(text) {
    var rows = [], row = [], field = "", q = false;
    text = text.replace(/^﻿/, "");
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        if (row.length > 1 || row[0] !== "") rows.push(row);
        row = [];
      } else field += c;
    }
    if (field !== "" || row.length) { row.push(field); rows.push(row); }
    var head = (rows.shift() || []).map(function (h) { return h.trim(); });
    return { head: head, rows: rows };
  }

  /* ------------------------------------------------------------------ données */
  var D = {
    airports: {}, byCountry: {}, routes: {}, countries: [], depCountries: new Set(), arrCountries: new Set(),
    codes: [], idx: {}, dist: null, adj: [], n: 0
  };

  function loadAirports(text) {
    var csv = parseCSV(text);
    var need = ["iata", "name", "country", "latitude", "longitude"];
    if (!need.every(function (k) { return csv.head.indexOf(k) >= 0; }))
      throw new Error("Le fichier airports.csv doit contenir les colonnes : iata, name, country, latitude, longitude");
    var col = {}; need.forEach(function (k) { col[k] = csv.head.indexOf(k); });
    var airports = {}, byCountry = {};
    csv.rows.forEach(function (r) {
      var iata = (r[col.iata] || "").trim().toUpperCase(), name = (r[col.name] || "").trim();
      var country = (r[col.country] || "").trim();
      var lat = parseFloat(r[col.latitude]), lon = parseFloat(r[col.longitude]);
      if (iata.length !== 3 || !country || isNaN(lat) || isNaN(lon)) return;
      airports[iata] = { iata: iata, name: name, country: country, latitude: lat, longitude: lon };
      (byCountry[country.toLowerCase()] = byCountry[country.toLowerCase()] || []).push(iata);
    });
    if (!Object.keys(airports).length) throw new Error("Aucun aéroport valide n'a été trouvé dans le fichier.");
    D.airports = airports; D.byCountry = byCountry;
    var seen = {}; Object.keys(airports).forEach(function (c) { seen[airports[c].country] = 1; });
    D.countries = Object.keys(seen).sort();
    var kept = {};
    Object.keys(D.routes).forEach(function (s) {
      if (airports[s]) kept[s] = D.routes[s].filter(function (d) { return airports[d]; });
    });
    D.routes = kept;
    recompute();
  }

  function loadRoutes(text) {
    var csv = parseCSV(text);
    var is = csv.head.indexOf("source"), id = csv.head.indexOf("destination");
    if (is < 0 || id < 0) throw new Error("Le fichier routes.csv doit contenir les colonnes : source, destination");
    var routes = {}, count = 0;
    csv.rows.forEach(function (r) {
      var s = (r[is] || "").trim().toUpperCase(), d = (r[id] || "").trim().toUpperCase();
      if (!D.airports[s] || !D.airports[d]) return;
      routes[s] = routes[s] || [];
      if (routes[s].indexOf(d) < 0) { routes[s].push(d); count++; }
    });
    if (!count) throw new Error("Aucune route valide n'a été trouvée dans le fichier.");
    D.routes = routes;
    recompute();
  }

  function recompute() {
    D.depCountries = new Set(); D.arrCountries = new Set();
    Object.keys(D.routes).forEach(function (s) {
      if (D.routes[s].length && D.airports[s]) D.depCountries.add(D.airports[s].country);
      D.routes[s].forEach(function (d) { if (D.airports[d]) D.arrCountries.add(D.airports[d].country); });
    });
    // index numérique pour les calculs
    D.codes = Object.keys(D.airports); D.n = D.codes.length; D.idx = {};
    D.codes.forEach(function (c, i) { D.idx[c] = i; });
    D.dist = new Float64Array(D.n * D.n);
    for (var i = 0; i < D.n; i++) for (var j = 0; j < D.n; j++) D.dist[i * D.n + j] = haversine(D.codes[i], D.codes[j]);
    D.adj = D.codes.map(function (c) {
      return (D.routes[c] || []).filter(function (d) { return D.idx[d] !== undefined; }).map(function (d) { return D.idx[d]; });
    });
  }

  function countRoutes() {
    return Object.keys(D.routes).reduce(function (a, k) { return a + D.routes[k].length; }, 0);
  }
  function countryDisplay(c) { return c ? (COUNTRY_FR[c] || c) : ""; }
  function countryCodes(c) { return c ? (D.byCountry[c.toLowerCase()] || []) : []; }
  function airportLabel(code) {
    if (AIRPORT_LABEL_OVERRIDES[code]) return AIRPORT_LABEL_OVERRIDES[code];
    var name = D.airports[code].name.trim();
    for (var i = 0; i < LABEL_SUFFIXES.length; i++) {
      var s = LABEL_SUFFIXES[i];
      if (name.length > s.length && name.slice(-s.length) === s) return name.slice(0, -s.length).trim();
    }
    return name;
  }
  function formatAirport(code) {
    var a = D.airports[code];
    return a.name + " (" + a.iata + ", " + countryDisplay(a.country) + ")";
  }

  /* ------------------------------------------------------------------ calculs */
  function haversine(c1, c2) {
    var a1 = D.airports[c1], a2 = D.airports[c2], r = Math.PI / 180;
    var lat1 = a1.latitude * r, lon1 = a1.longitude * r, lat2 = a2.latitude * r, lon2 = a2.longitude * r;
    var dlat = lat2 - lat1, dlon = lon2 - lon1;
    var t = Math.sin(dlat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dlon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(t), Math.sqrt(1 - t));
  }
  function d2(c1, c2) { return D.dist[D.idx[c1] * D.n + D.idx[c2]]; }
  function pathDistance(path) {
    var s = 0;
    for (var i = 0; i < path.length - 1; i++) s += d2(path[i], path[i + 1]);
    return s;
  }
  function travelHours(path) {
    if (!path || path.length < 2) return 0;
    return pathDistance(path) / AVERAGE_SPEED_KMH + Math.max(0, path.length - 2) * LAYOVER_HOURS;
  }

  function airportsFor(country, label) {
    var list = countryCodes(country);
    if (!list.length) throw new Error("Aucun aéroport trouvé pour le pays " + label + " : " + country);
    return list;
  }

  /* Recherche du trajet le plus long (ou le plus simple) avec au plus maxStops escales. */
  function findBestPath(depCountry, arrCountry, preferLongest, maxStops) {
    var deps = airportsFor(depCountry, "de départ"), arrs = airportsFor(arrCountry, "d'arrivée");
    var n = D.n, dist = D.dist, adj = D.adj, maxFlights = maxStops + 1;
    var isArr = new Uint8Array(n); arrs.forEach(function (c) { isArr[D.idx[c]] = 1; });
    var used = new Uint8Array(n), path = new Int32Array(maxFlights + 1);
    var best = null, bestDist = 0, bestFlights = 0;

    function visit(depth, total) {
      var cur = path[depth];
      if (depth >= 1 && isArr[cur]) {
        var better = false;
        if (best === null) better = true;
        else if (preferLongest) better = total > bestDist + 1e-9 || (Math.abs(total - bestDist) <= 1e-9 && depth < bestFlights);
        else better = depth < bestFlights || (depth === bestFlights && total < bestDist);
        if (better) { best = Array.prototype.slice.call(path, 0, depth + 1); bestDist = total; bestFlights = depth; }
      }
      if (depth === maxFlights) return;
      var nb = adj[cur];
      for (var k = 0; k < nb.length; k++) {
        var nx = nb[k];
        if (used[nx]) continue;
        used[nx] = 1; path[depth + 1] = nx;
        visit(depth + 1, total + dist[cur * n + nx]);
        used[nx] = 0;
      }
    }
    deps.forEach(function (c) {
      var i = D.idx[c];
      used[i] = 1; path[0] = i;
      visit(0, 0);
      used[i] = 0;
    });
    if (!best) return null;
    return { path: best.map(function (i) { return D.codes[i]; }), distance: bestDist };
  }

  /* Plan B : le trajet le plus simple de toute la base, sans limite d'escales. */
  function findSimplestPath(depCountry, arrCountry) {
    var deps = airportsFor(depCountry, "de départ"), arrs = airportsFor(arrCountry, "d'arrivée");
    var arrSet = new Set(arrs), queue = deps.map(function (c) { return [c]; }), head = 0;
    var visited = new Set(deps.map(function (c) { return c + "|1"; })), candidates = [];
    while (head < queue.length) {
      var cur = queue[head++], last = cur[cur.length - 1];
      if (cur.length > 1 && arrSet.has(last)) { candidates.push(cur); continue; }
      var next = D.routes[last] || [];
      for (var k = 0; k < next.length; k++) {
        var nx = next[k];
        if (D.idx[nx] === undefined || cur.indexOf(nx) >= 0) continue;
        var state = nx + "|" + (cur.length + 1);
        if (visited.has(state)) continue;
        visited.add(state);
        queue.push(cur.concat(nx));
      }
    }
    if (!candidates.length) return null;
    var bestP = null, bestD = 0;
    candidates.forEach(function (p) {
      var dd = pathDistance(p);
      if (!bestP || p.length < bestP.length || (p.length === bestP.length && dd < bestD)) { bestP = p; bestD = dd; }
    });
    return { path: bestP, distance: bestD };
  }

  /* ------------------------------------------------------------------ état de l'interface */
  var S = { sel: { dep: null, arr: null }, active: "dep", mode: "absurde", maxStops: 2, result: null, items: [], hi: 0 };

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- toast & statut */
  var toastTimer = null;
  function toast(msg, kind, ms) {
    var colors = { info: COLOR.accent, success: COLOR.success, warning: COLOR.warning, error: COLOR.error };
    var t = $("#toast");
    t.textContent = msg; t.style.setProperty("--tc", colors[kind || "info"]); t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, ms || 3200);
  }
  $("#toast").addEventListener("click", function () { this.hidden = true; });

  function setStatus(text, kind) {
    var colors = { info: COLOR.accent, success: COLOR.success, warning: COLOR.warning, error: COLOR.error, muted: COLOR.subtle };
    $("#status-text").textContent = text;
    $("#status-dot").style.background = colors[kind || "info"];
  }

  /* ==================================================================== CAPTCHA TROLL */
  var cap = { selected: [], locked: false, fails: 0, previous: null, tiles: [], timers: [] };

  function capAfter(ms, fn) { cap.timers.push(setTimeout(fn, ms)); }
  function capClear() { cap.timers.forEach(clearTimeout); cap.timers = []; }

  function newCaptcha() {
    capClear();
    var pool = CAPTCHA_BANK.filter(function (c) { return c.word !== cap.previous; });
    var c = pick(pool);
    cap.previous = c.word; cap.selected = []; cap.locked = false;
    $("#captcha-instruction").textContent = c.instruction;
    var imgs = [];
    c.groups.forEach(function (g) { (window.CAPTCHA_FILES[g] || []).forEach(function (f) { imgs.push({ file: f, group: g }); }); });
    shuffle(imgs);
    var grid = $("#captcha-grid"); grid.textContent = "";
    cap.tiles = imgs.slice(0, 6).map(function (im, i) {
      var b = el("button", "tile"); b.type = "button"; b.setAttribute("aria-pressed", "false");
      var img = el("img"); img.src = "captcha/" + im.file; img.alt = "Image " + (i + 1); img.draggable = false;
      b.appendChild(img);
      b.addEventListener("click", function () { toggleTile(i); });
      grid.appendChild(b);
      return b;
    });
    updateCapProgress();
    setCapFeedback("Sélectionne 3 images pour lancer la vérification.", "");
  }

  function setCapFeedback(text, color) {
    var f = $("#captcha-feedback"); f.textContent = text; f.style.color = color || "";
  }

  function toggleTile(i) {
    if (cap.locked) return;
    var pos = cap.selected.indexOf(i);
    if (pos >= 0) cap.selected.splice(pos, 1);
    else if (cap.selected.length < 3) cap.selected.push(i);
    else { setCapFeedback("Déjà 3 images : re-clique sur une image pour la retirer.", COLOR.warning); return; }
    cap.tiles[i].classList.toggle("selected", cap.selected.indexOf(i) >= 0);
    cap.tiles[i].setAttribute("aria-pressed", cap.selected.indexOf(i) >= 0 ? "true" : "false");
    updateCapProgress();
    var n = cap.selected.length;
    setCapFeedback(n === 3 ? "Parfait. Clique sur « Vérifier » (ou appuie sur Entrée)." : "Sélection " + n + "/3 enregistrée.",
      n ? COLOR.accent2 : "");
  }

  function updateCapProgress() {
    var n = cap.selected.length;
    $$("#captcha-dots i").forEach(function (d, k) { d.classList.toggle("on", k < n); });
    $("#captcha-counter").textContent = n + " / 3";
    $("#captcha-counter").parentNode.classList.toggle("full", n === 3);
    $("#captcha-verify").disabled = !(n === 3 && !cap.locked);
  }

  function verifyCaptcha() {
    if (cap.locked || cap.selected.length !== 3) return;
    cap.locked = true; updateCapProgress();
    (function step(k) {
      if (k >= 6) { failCaptcha(); return; }
      setCapFeedback("Analyse de tes choix" + ".".repeat(k % 3 + 1), COLOR.accent2);
      capAfter(170, function () { step(k + 1); });
    })(0);
  }

  function failCaptcha() {
    cap.fails++;
    cap.selected.forEach(function (i) { cap.tiles[i].classList.remove("selected"); cap.tiles[i].classList.add("error"); });
    var msg = pick(CAPTCHA_FAIL_MESSAGES);
    if (cap.fails >= 3) { msg += "\nTentative n°" + cap.fails + ". Astuce : le bouton rouge fonctionne à 100 %."; pulseAbandon(0); }
    else if (cap.fails === 2) msg += "\nLe système commence à avoir des doutes sur ton humanité.";
    setCapFeedback(msg, COLOR.error);
    var card = $("#captcha-card");
    card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
    capAfter(1500, newCaptcha);
  }

  function pulseAbandon(step) {
    var b = $("#captcha-abandon");
    if (step >= 6) { b.classList.remove("pulse"); return; }
    b.classList.toggle("pulse", step % 2 === 0);
    capAfter(220, function () { pulseAbandon(step + 1); });
  }

  function enterApp() {
    capClear();
    $("#captcha").hidden = true;
    $("#app").hidden = false;
    document.removeEventListener("keydown", captchaKey);
    document.addEventListener("keydown", appKey);
    resizeMap();
    resetResultView();
    toast("Accès accordé après abandon du captcha. Ton statut officiel : bot probable.", "warning", 4200);
    setStatus("Accès accordé après abandon du captcha. Statut officiel : bot probable.", "warning");
  }

  function captchaKey(e) { if (e.key === "Enter") { e.preventDefault(); verifyCaptcha(); } }

  $("#captcha-new").addEventListener("click", newCaptcha);
  $("#captcha-verify").addEventListener("click", verifyCaptcha);
  $("#captcha-abandon").addEventListener("click", enterApp);
  document.addEventListener("keydown", captchaKey);

  /* ==================================================================== APPLICATION */

  /* ---- liste de pays */
  function refreshPicker() {
    var q = stripAccents($("#search").value.trim()).toLowerCase();
    var other = S.sel[S.active === "dep" ? "arr" : "dep"];
    var items = D.countries.filter(function (c) {
      if (c === other) return false;
      var hay = [countryDisplay(c), c].concat(countryCodes(c)).join(" ");
      return !q || stripAccents(hay).toLowerCase().indexOf(q) >= 0;
    });
    items.sort(function (a, b) { return stripAccents(countryDisplay(a)).toLowerCase().localeCompare(stripAccents(countryDisplay(b)).toLowerCase()); });
    S.items = items; S.hi = 0;
    var ul = $("#picker"); ul.textContent = "";
    if (!items.length) { ul.appendChild(el("li", "empty", "Aucun pays ne correspond…")); return; }
    var reach = S.active === "dep" ? D.depCountries : D.arrCountries;
    items.forEach(function (c, i) {
      var li = el("li"); li.setAttribute("role", "option");
      var n = countryCodes(c).length, ok = reach.has(c);
      li.appendChild(el("span", "", countryDisplay(c)));
      li.appendChild(el("small", "", n + " aéroport" + (n > 1 ? "s" : "") + (ok ? "" : " · " + (S.active === "dep" ? "aucun vol sortant" : "aucun vol entrant"))));
      if (!ok) li.classList.add("dim");
      if (c === S.sel[S.active]) li.classList.add("current");
      if (q && i === 0) li.classList.add("hi");
      li.addEventListener("click", function () { pickCountry(c); });
      ul.appendChild(li);
    });
    var cur = ul.querySelector('.current');
    if (cur) ul.scrollTop = Math.max(0, cur.offsetTop - ul.offsetTop - 60);
  }

  function moveHighlight(delta) {
    var lis = $$("#picker li:not(.empty)");
    if (!lis.length) return;
    lis.forEach(function (l) { l.classList.remove("hi"); });
    S.hi = (S.hi + delta + lis.length) % lis.length;
    lis[S.hi].classList.add("hi");
    lis[S.hi].scrollIntoView({ block: "nearest" });
  }

  function pickCountry(c) {
    var slot = S.active;
    S.sel[slot] = c;
    if (slot === "dep" && !S.sel.arr) S.active = "arr";
    else if (slot === "arr" && !S.sel.dep) S.active = "dep";
    $("#search").value = "";
    onSelectionChanged();
    $("#search").focus({ preventScroll: true });
  }

  function setActiveSlot(k) { S.active = k; updateSlots(); refreshPicker(); $("#search").focus({ preventScroll: true }); }

  function clearSlot(k) {
    if (!S.sel[k]) { setActiveSlot(k); return; }
    S.sel[k] = null; S.active = k;
    onSelectionChanged();
    $("#search").focus({ preventScroll: true });
  }

  function swapCountries() {
    var t = S.sel.dep; S.sel.dep = S.sel.arr; S.sel.arr = t;
    onSelectionChanged();
    if (S.sel.dep || S.sel.arr) toast("Départ et arrivée inversés.", "info", 1800);
  }

  function updateSlots() {
    ["dep", "arr"].forEach(function (k) {
      var c = S.sel[k], slot = $("#slot-" + k), codes = countryCodes(c), active = S.active === k;
      slot.classList.toggle("active", active); slot.classList.toggle("filled", !!c);
      $("#slot-" + k + "-value").textContent = c ? countryDisplay(c) : "Choisir un pays…";
      $("#slot-" + k + "-detail").textContent = c
        ? codes.length + " aéroport" + (codes.length > 1 ? "s" : "") + " : " + codes.slice(0, 5).join(", ") + (codes.length > 5 ? "…" : "")
        : (active ? "Tape un nom ci-dessous ou clique dans la liste" : "Clique ici pour le choisir");
    });
    var t = $("#picker-title");
    t.textContent = S.active === "dep" ? "Choisis le pays de départ" : "Choisis le pays d'arrivée";
    t.classList.toggle("arr", S.active === "arr");
  }

  function updateCalcState() {
    $("#calc").disabled = !(S.sel.dep && S.sel.arr && S.sel.dep !== S.sel.arr);
  }

  function onSelectionChanged() {
    updateSlots(); refreshPicker(); updateCalcState();
    var dep = S.sel.dep, arr = S.sel.arr;
    if (!S.result) { updateIdleHeader(); stopAnimation(); drawMap(); }
    if (dep && arr) {
      setStatus(S.result ? "Sélection modifiée : appuie sur Entrée pour recalculer."
        : "Itinéraire prêt : " + countryDisplay(dep) + " → " + countryDisplay(arr) + ". Appuie sur Entrée ou « Calculer le trajet ».",
        S.result ? "warning" : "info");
    } else if (dep) setStatus("Départ : " + countryDisplay(dep) + ". Choisis maintenant l'arrivée.", "info");
    else if (arr) setStatus("Arrivée : " + countryDisplay(arr) + ". Choisis maintenant le départ.", "info");
    if (S.result) drawMap();
  }

  function updateIdleHeader() {
    var dep = S.sel.dep, arr = S.sel.arr, k = $("#kicker");
    k.textContent = "Prêt au décollage"; k.style.color = COLOR.accent;
    if (dep && arr) {
      $("#result-title").textContent = countryDisplay(dep) + "  →  " + countryDisplay(arr);
      $("#result-subtitle").textContent = "Appuie sur Entrée ou « Calculer le trajet » pour lancer le détour.";
    } else if (dep) {
      $("#result-title").textContent = countryDisplay(dep) + "  →  ?";
      $("#result-subtitle").textContent = "Choisis maintenant le pays d'arrivée dans la liste.";
    } else {
      $("#result-title").textContent = "Où veux-tu (ne pas) aller ?";
      $("#result-subtitle").textContent = "Choisis un pays de départ et un pays d'arrivée.";
    }
  }

  function resetResultView() {
    S.result = null; route = null; timelinePath = null;
    stopAnimation(); updateIdleHeader();
    ["distance", "duration", "stops", "detour"].forEach(function (k) { setKpi(k, "—", ""); });
    $("#comment").textContent = "Le commentaire absurde du jour apparaîtra ici après le calcul.";
    renderReportPlaceholder(); renderTimeline(null, null);
    $("#map-info").textContent = "Choisis deux pays pour voir la carte des escales.";
    drawMap();
  }

  function setKpi(k, value, sub) { $("#kpi-" + k).textContent = value; $("#kpi-" + k + "-sub").textContent = sub || ""; }

  function resetAll() {
    S.sel = { dep: null, arr: null }; S.active = "dep"; S.result = null;
    $("#search").value = "";
    updateSlots(); refreshPicker(); updateCalcState(); resetResultView();
    setStatus("Tout est effacé. La piste attend le prochain vol absurde.", "muted");
  }

  function randomTrip() {
    var cs = D.countries.slice();
    if (cs.length < 2) return;
    var dep, arr, found = false;
    for (var i = 0; i < 80 && !found; i++) {
      var a = pick(cs), b = pick(cs);
      if (a === b) continue;
      try { if (findSimplestPath(a, b)) { dep = a; arr = b; found = true; } } catch (e) { /* pays sans aéroport */ }
    }
    if (!found) { toast("Impossible de trouver deux pays reliés dans la base actuelle.", "error"); return; }
    S.sel = { dep: dep, arr: arr }; S.active = "arr";
    updateSlots(); refreshPicker(); updateCalcState();
    calculateTrip();
  }

  /* ---- calcul */
  function pickComment(ratio, fallback) {
    if (fallback) return "Aucun trajet ne respecte la limite de " + S.maxStops + " escale(s) : voici le trajet le plus simple trouvé dans toute la base.";
    if (S.mode === "raisonnable") return pick(REASONABLE_COMMENTS);
    for (var i = 0; i < ABSURD_COMMENTS.length; i++) if (ratio >= ABSURD_COMMENTS[i][0]) return pick(ABSURD_COMMENTS[i][1]);
    return ABSURD_COMMENTS[ABSURD_COMMENTS.length - 1][1][0];
  }

  function calculateTrip() {
    var dep = S.sel.dep, arr = S.sel.arr;
    if (!dep || !arr) { toast("Choisis d'abord un pays de départ et un pays d'arrivée.", "warning"); return; }
    if (dep === arr) { toast("Le pays de départ et le pays d'arrivée doivent être différents.", "warning"); return; }
    if (!D.n || !countRoutes()) { toast("Les données ne sont pas chargées correctement.", "error"); return; }
    setStatus("Calcul en cours…", "info");
    setTimeout(function () {
      try {
        var res = findBestPath(dep, arr, S.mode === "absurde", S.maxStops), fallback = false;
        if (!res) { res = findSimplestPath(dep, arr); fallback = true; }
        if (!res) { showNoSolution(dep, arr); return; }
        showResult(res.path, res.distance, dep, arr, fallback);
      } catch (e) {
        setStatus(e.message, "error"); toast(e.message, "error");
      }
    }, 20);
  }

  function showNoSolution(dep, arr) {
    S.result = null; route = null; timelinePath = null; stopAnimation();
    ["distance", "duration", "stops", "detour"].forEach(function (k) { setKpi(k, "—", ""); });
    var k = $("#kicker"); k.textContent = "Aucune solution"; k.style.color = COLOR.error;
    $("#result-title").textContent = countryDisplay(dep) + "  ✕  " + countryDisplay(arr);
    $("#result-subtitle").textContent = "Aucune combinaison de vols ne relie ces deux pays dans la base actuelle.";
    $("#comment").textContent = "Même un comité spécialisé dans la perte de temps n'a rien trouvé.";
    renderTimeline(null, null); renderReportPlaceholder(); drawMap();
    setStatus("Aucun trajet trouvé entre ces deux pays.", "error");
    toast("Aucun trajet trouvé entre ces deux pays.", "error");
  }

  function showResult(path, distance, dep, arr, fallback) {
    var stops = path.length - 2, flights = path.length - 1;
    var direct = d2(path[0], path[path.length - 1]), ratio = direct > 0 ? distance / direct : 1;
    var travel = travelHours(path), comment = pickComment(ratio, fallback);
    var kicker, kcolor;
    if (fallback) { kicker = "Plan B · trajet le plus simple"; kcolor = COLOR.warning; }
    else if (S.mode === "absurde") { kicker = "Mode absurde · " + S.maxStops + " escale(s) max"; kcolor = COLOR.accent; }
    else { kicker = "Mode raisonnable · " + S.maxStops + " escale(s) max"; kcolor = COLOR.success; }

    S.result = { path: path, distance: distance, dep: dep, arr: arr, fallback: fallback };
    var kk = $("#kicker"); kk.textContent = kicker; kk.style.color = kcolor;
    $("#result-title").textContent = countryDisplay(dep) + "  →  " + countryDisplay(arr);
    $("#result-subtitle").textContent = path.join("  →  ") + "     ·     " + flights + " vol" + (flights > 1 ? "s" : "");

    setKpi("distance", fmtKm(distance), fmtKm(direct) + " à vol d'oiseau");
    setKpi("duration", formatDuration(travel), stops ? "dont " + formatDuration(stops * LAYOVER_HOURS) + " d'escale" : "sans escale");
    setKpi("stops", String(stops), fallback ? "limite dépassée" : "limite : " + S.maxStops);
    setKpi("detour", "×" + ratio.toFixed(1).replace(".", ","), "par rapport au vol d'oiseau");
    $("#comment").textContent = comment;
    renderReport(path, distance, direct, kicker, comment);
    timelinePath = path;
    $("#map-info").textContent = path.map(function (c) { return airportLabel(c); }).join("  →  ");

    buildRoute();
    startAnimation();

    if (fallback) {
      setStatus("Trajet absurde impossible avec cette limite : trajet le plus simple affiché.", "warning");
      toast("Pas de trajet dans la limite d'escales : voici le plus simple.", "warning");
    } else {
      setStatus("Trajet calculé : " + flights + " vol(s), " + fmtKm(distance) + ", " + formatDuration(travel) + " au total.", "success");
    }
  }

  /* ---- rapport */
  var reportText = "";
  function renderReportPlaceholder() {
    var box = $("#report"); box.textContent = "";
    box.appendChild(el("div", "r-title", "COCKPIT DU DÉTOUR ABSURDE"));
    box.appendChild(el("div", "r-muted", "Le rapport complet du vol s'affichera ici."));
    box.appendChild(el("div", "r-section", "MODE D'EMPLOI"));
    ["1. Clique sur « Départ » puis choisis un pays (recherche en FR, EN ou code IATA).",
     "2. Fais de même pour « Arrivée » (la liste bascule toute seule).",
     "3. Choisis le style (absurde / raisonnable) et le nombre d'escales.",
     "4. Appuie sur Entrée : l'avion traverse la carte, la frise suit l'animation."
    ].forEach(function (t) { box.appendChild(el("div", "r-value", t)); });
    reportText = "";
  }

  function renderReport(path, distance, direct, kicker, comment) {
    var box = $("#report"); box.textContent = "";
    var lines = [], stops = path.length - 2;
    function add(cls, text) { box.appendChild(el("div", cls, text)); lines.push(text); }
    function kv(label, value, cls) {
      var row = el("div", "r-kv"); row.appendChild(el("span", "", label)); row.appendChild(el("span", cls || "r-value", value));
      box.appendChild(row); lines.push(label.padEnd(24) + value);
    }
    add("r-title", countryDisplay(D.airports[path[0]].country) + " → " + countryDisplay(D.airports[path[path.length - 1]].country));
    add("r-muted", kicker.toUpperCase());
    add("r-section", "SYNTHÈSE");
    kv("Nombre de vols", String(path.length - 1), "r-success");
    kv("Nombre d'escales", String(stops), "r-success");
    kv("Distance totale", fmtKm(distance));
    kv("Distance à vol d'oiseau", fmtKm(direct));
    kv("Temps de vol cumulé", formatDuration(distance / AVERAGE_SPEED_KMH));
    if (stops) kv("Temps d'escale cumulé", formatDuration(stops * LAYOVER_HOURS), "r-warning");
    kv("Temps total estimé", formatDuration(travelHours(path)), "r-success");
    add("r-section", "ITINÉRAIRE");
    path.forEach(function (c, i) { add("r-value", (i + 1) + ". " + formatAirport(c)); });
    add("r-section", "DÉTAIL DES VOLS");
    for (var i = 0; i < path.length - 1; i++) {
      var seg = d2(path[i], path[i + 1]);
      add("r-value", "Vol " + (i + 1) + " : " + path[i] + " → " + path[i + 1] + "   " + fmtKm(seg).padStart(10) + "   " + formatDuration(seg / AVERAGE_SPEED_KMH).padStart(8));
    }
    add("r-section", "COMMENTAIRE ABSURDE");
    add("r-warning", comment);
    reportText = lines.join("\n");
  }

  function copyReport() {
    if (!reportText) { toast("Aucun rapport à copier pour le moment.", "warning"); return; }
    function fallback() {
      var ta = el("textarea"); ta.value = reportText; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) { /* ignoré */ }
      document.body.removeChild(ta);
      toast(ok ? "Rapport copié dans le presse-papiers." : "Copie impossible : sélectionne le texte du rapport à la main.", ok ? "success" : "warning");
    }
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(reportText).then(function () { toast("Rapport copié dans le presse-papiers.", "success"); }, fallback);
    else fallback();
  }

  /* ---- frise */
  var timelinePath = null;
  function renderTimeline(path, progress) {
    var tl = $("#timeline"); tl.textContent = "";
    if (!path || path.length < 2) { tl.appendChild(el("p", "tl-empty", "Ton itinéraire apparaîtra ici, escale par escale.")); return; }
    var n = path.length;
    path.forEach(function (code, i) {
      var color = i === 0 ? COLOR.accent : (i === n - 1 ? COLOR.success : COLOR.warning);
      var cap2 = i === 0 ? "DÉPART" : (i === n - 1 ? "ARRIVÉE" : "ESCALE +" + LAYOVER_HOURS + " h");
      var node = el("div", "tl-node" + ((progress === null || i <= progress) ? " reached" : ""));
      node.style.setProperty("--nc", color);
      node.appendChild(el("span", "tl-cap", cap2));
      node.appendChild(el("span", "tl-dot"));
      node.appendChild(el("span", "tl-code", code));
      node.appendChild(el("span", "tl-city", airportLabel(code)));
      tl.appendChild(node);
      if (i < n - 1) {
        var seg = d2(code, path[i + 1]);
        var state = progress === null || i < progress ? "done" : (i === progress ? "active" : "");
        var link = el("div", "tl-link " + state);
        link.appendChild(el("span", "tl-pill", formatDuration(seg / AVERAGE_SPEED_KMH)));
        link.appendChild(el("span", "tl-km", fmtKm(seg)));
        tl.appendChild(link);
      }
    });
  }

  /* ==================================================================== CARTE */
  var canvas = $("#map"), ctx = canvas.getContext("2d");
  var mapW = 860, mapH = 340;
  var mapBg = new Image(); mapBg.src = "assets/world_map_dark.jpg";
  mapBg.onload = function () { drawMap(); };
  var route = null;
  var anim = { running: false, t: 0, start: 0, raf: 0, lastSeg: -1 };

  function resizeMap() {
    var r = canvas.getBoundingClientRect();
    if (r.width < 50 || r.height < 50) return;
    var dpr = window.devicePixelRatio || 1;
    mapW = r.width; mapH = r.height;
    canvas.width = Math.round(mapW * dpr); canvas.height = Math.round(mapH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (S.result) buildRoute();
    drawMap();
  }
  if (window.ResizeObserver) new ResizeObserver(function () { resizeMap(); }).observe($(".map-wrap"));
  window.addEventListener("resize", resizeMap);

  function viewport() {
    var m = 14, aw = Math.max(mapW - 2 * m, 40), ah = Math.max(mapH - 2 * m, 20);
    var ratio = 360 / (MAP_LAT_TOP - MAP_LAT_BOTTOM), vw, vh;
    if (aw / ah > ratio) { vh = ah; vw = Math.min(aw, ah * ratio * 1.15); }
    else { vw = aw; vh = aw / ratio; }
    return { x: (mapW - vw) / 2, y: (mapH - vh) / 2, w: vw, h: vh };
  }
  function geo(lat, lon) {
    var v = viewport();
    lat = Math.max(MAP_LAT_BOTTOM, Math.min(MAP_LAT_TOP, lat));
    return [v.x + (lon + 180) / 360 * v.w, v.y + (MAP_LAT_TOP - lat) / (MAP_LAT_TOP - MAP_LAT_BOTTOM) * v.h];
  }

  function greatCircle(c1, c2, samples) {
    var a1 = D.airports[c1], a2 = D.airports[c2], r = Math.PI / 180;
    var la1 = a1.latitude * r, lo1 = a1.longitude * r, la2 = a2.latitude * r, lo2 = a2.longitude * r;
    var p1 = [Math.cos(la1) * Math.cos(lo1), Math.cos(la1) * Math.sin(lo1), Math.sin(la1)];
    var p2 = [Math.cos(la2) * Math.cos(lo2), Math.cos(la2) * Math.sin(lo2), Math.sin(la2)];
    var dot = Math.max(-1, Math.min(1, p1[0] * p2[0] + p1[1] * p2[1] + p1[2] * p2[2]));
    var om = Math.acos(dot);
    if (om < 1e-9 || Math.abs(Math.sin(om)) < 1e-9) return [[a1.latitude, a1.longitude], [a2.latitude, a2.longitude]];
    var pts = [];
    for (var i = 0; i <= samples; i++) {
      var t = i / samples, k1 = Math.sin((1 - t) * om) / Math.sin(om), k2 = Math.sin(t * om) / Math.sin(om);
      var x = k1 * p1[0] + k2 * p2[0], y = k1 * p1[1] + k2 * p2[1], z = k1 * p1[2] + k2 * p2[2];
      pts.push([Math.atan2(z, Math.hypot(x, y)) / r, Math.atan2(y, x) / r]);
    }
    return pts;
  }

  /* arc de grand cercle projeté, découpé s'il traverse l'antiméridien */
  function segmentPieces(c1, c2) {
    var g = greatCircle(c1, c2, 48), pieces = [[]], pl = null, po = null;
    g.forEach(function (p) {
      var lat = p[0], lon = p[1];
      if (po !== null && Math.abs(lon - po) > 180) {
        var out, inn, unw;
        if (po > 0) { out = 180; inn = -180; unw = lon + 360; } else { out = -180; inn = 180; unw = lon - 360; }
        var t = unw === po ? 0.5 : (out - po) / (unw - po), cl = pl + (lat - pl) * t;
        pieces[pieces.length - 1].push(geo(cl, out));
        pieces.push([geo(cl, inn)]);
      }
      pieces[pieces.length - 1].push(geo(lat, lon));
      pl = lat; po = lon;
    });
    pieces = pieces.filter(function (p) { return p.length >= 2; });
    if (!pieces.length) { var q = geo(g[0][0], g[0][1]); pieces = [[q, q]]; }
    return pieces;
  }

  function piecesLength(pieces) {
    var L = 0;
    pieces.forEach(function (p) { for (var i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); });
    return L;
  }
  /* morceaux tronqués à la fraction f ; renvoie aussi la pointe et sa direction */
  function piecesUpTo(pieces, f) {
    var total = piecesLength(pieces), target = total * f, acc = 0, out = [], head = null, ang = 0;
    for (var pi = 0; pi < pieces.length; pi++) {
      var p = pieces[pi], cur = [p[0]];
      head = p[0];
      for (var i = 1; i < p.length; i++) {
        var seg = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        if (acc + seg >= target) {
          var r = seg ? (target - acc) / seg : 0;
          var x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * r, y = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * r;
          cur.push([x, y]); out.push(cur); head = [x, y]; ang = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
          return { pieces: out, head: head, angle: ang };
        }
        acc += seg; cur.push(p[i]); head = p[i]; ang = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]);
      }
      out.push(cur);
    }
    return { pieces: out, head: head, angle: ang };
  }

  function buildRoute() {
    if (!S.result) { route = null; return; }
    var p = S.result.path, segs = [];
    for (var i = 0; i < p.length - 1; i++) segs.push({ pieces: segmentPieces(p[i], p[i + 1]) });
    route = { path: p, segs: segs, pts: p.map(function (c) { return geo(D.airports[c].latitude, D.airports[c].longitude); }) };
  }

  function strokePieces(pieces) {
    pieces.forEach(function (pc) {
      ctx.beginPath();
      pc.forEach(function (pt, i) { if (i) ctx.lineTo(pt[0], pt[1]); else ctx.moveTo(pt[0], pt[1]); });
      ctx.stroke();
    });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function badge(x, y, text, color) {
    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    var w = ctx.measureText(text).width + 14, h = 18, bx = x - w / 2, by = y - 30;
    if (by < 4) by = y + 12;
    bx = Math.max(4, Math.min(mapW - w - 4, bx));
    roundRect(bx, by, w, h, 9); ctx.fillStyle = COLOR.badge; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = color; ctx.stroke();
    ctx.fillStyle = COLOR.accent3; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, bx + w / 2, by + h / 2 + 0.5);
  }

  var PLANE = [[12, 0], [-2, -3], [-4, -11], [-7, -11], [-5, -2.5], [-10, -2], [-11, -5], [-13, -5], [-12, 0],
               [-13, 5], [-11, 5], [-10, 2], [-5, 2.5], [-7, 11], [-4, 11], [-2, 3]];
  function drawPlane(x, y, ang, scale) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(scale, scale);
    ctx.beginPath(); PLANE.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath();
    ctx.shadowColor = "#000a"; ctx.shadowBlur = 6; ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.restore();
  }

  function drawMap() {
    var v = viewport();
    ctx.clearRect(0, 0, mapW, mapH);
    ctx.fillStyle = COLOR.water; ctx.fillRect(0, 0, mapW, mapH);

    if (mapBg.complete && mapBg.naturalWidth) {
      var W = mapBg.naturalWidth, H = mapBg.naturalHeight;
      var sy = (90 - MAP_LAT_TOP) / 180 * H, sh = (MAP_LAT_TOP - MAP_LAT_BOTTOM) / 180 * H;
      ctx.drawImage(mapBg, 0, sy, W, sh, v.x, v.y, v.w, v.h);
    } else {
      ctx.setLineDash([2, 6]); ctx.lineWidth = 1;
      for (var lon = -180; lon <= 180; lon += 30) { var gx = geo(0, lon)[0]; ctx.strokeStyle = COLOR.grid; ctx.beginPath(); ctx.moveTo(gx, v.y); ctx.lineTo(gx, v.y + v.h); ctx.stroke(); }
      for (var lat = -60; lat <= 80; lat += 30) { var gy = geo(lat, 0)[1]; ctx.strokeStyle = lat === 0 ? COLOR.gridStrong : COLOR.grid; ctx.beginPath(); ctx.moveTo(v.x, gy); ctx.lineTo(v.x + v.w, gy); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = COLOR.frame; ctx.lineWidth = 1; ctx.strokeRect(v.x + 0.5, v.y + 0.5, v.w - 1, v.h - 1);
    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif"; ctx.fillStyle = COLOR.subtle; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("CARTE DES ESCALES", 16, 12);

    // tous les aéroports de la base
    D.codes.forEach(function (c) {
      var p = geo(D.airports[c].latitude, D.airports[c].longitude);
      ctx.beginPath(); ctx.arc(p[0], p[1], 1.8, 0, 6.283); ctx.fillStyle = COLOR.netDot; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
    });
    // pays choisis
    [["dep", COLOR.accent], ["arr", COLOR.success]].forEach(function (pair) {
      countryCodes(S.sel[pair[0]]).forEach(function (c) {
        var p = geo(D.airports[c].latitude, D.airports[c].longitude);
        ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 6.283); ctx.fillStyle = pair[1]; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
      });
    });

    if (!route) return;
    var nSeg = route.segs.length, t = anim.running ? anim.t : nSeg;
    t = Math.max(0, t);
    var full = Math.min(nSeg, Math.floor(t)), frac = Math.max(0, Math.min(1, t - full));
    var eased = 0.5 - 0.5 * Math.cos(Math.PI * frac);
    var head = null, ang = 0;

    function drawLine(pieces) {
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.lineWidth = 7; ctx.strokeStyle = COLOR.glow; ctx.globalAlpha = 0.9; strokePieces(pieces);
      ctx.globalAlpha = 1; ctx.lineWidth = 2.5; ctx.strokeStyle = COLOR.accent; strokePieces(pieces);
    }
    for (var i = 0; i < full; i++) drawLine(route.segs[i].pieces);
    if (full < nSeg && anim.running) {
      var part = piecesUpTo(route.segs[full].pieces, eased);
      drawLine(part.pieces); head = part.head; ang = part.angle;
    }

    // marqueurs
    route.path.forEach(function (c, i) {
      if (i > 0 && t < i) return;
      var p = route.pts[i], color = i === 0 ? COLOR.accent : (i === route.path.length - 1 ? COLOR.success : COLOR.warning);
      ctx.beginPath(); ctx.arc(p[0], p[1], 6.5, 0, 6.283); ctx.fillStyle = COLOR.water; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = color; ctx.stroke();
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.8, 0, 6.283); ctx.fillStyle = color; ctx.fill();
      badge(p[0], p[1], c, color);
    });
    if (head) drawPlane(head[0], head[1], ang, 0.95);
  }

  /* ---- animation */
  function stopAnimation() { anim.running = false; cancelAnimationFrame(anim.raf); }

  function startAnimation() {
    stopAnimation();
    if (!route) return;
    if (reduceMotion) { anim.running = false; renderTimeline(timelinePath, null); drawMap(); return; }
    anim.running = true; anim.start = performance.now(); anim.t = 0; anim.lastSeg = -1;
    anim.raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!anim.running || !route) return;
    var nSeg = route.segs.length, dur = nSeg * SEGMENT_MS;
    var elapsed = Math.max(0, now - anim.start);
    if (elapsed >= dur) { finishAnimation(); return; }
    anim.t = elapsed / SEGMENT_MS;
    var seg = Math.floor(anim.t);
    if (seg !== anim.lastSeg) { anim.lastSeg = seg; renderTimeline(timelinePath, seg); }
    drawMap();
    anim.raf = requestAnimationFrame(tick);
  }
  function finishAnimation() {
    stopAnimation();
    if (route) { renderTimeline(timelinePath, null); }
    drawMap();
  }

  /* ==================================================================== évènements */
  $$(".slot").forEach(function (b) {
    b.addEventListener("click", function (e) {
      var k = b.getAttribute("data-slot");
      if (e.target.classList.contains("slot-clear")) clearSlot(k); else setActiveSlot(k);
    });
  });
  $$(".slot-clear").forEach(function (b) {
    b.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); clearSlot(b.parentNode.getAttribute("data-slot")); } });
  });
  $("#swap").addEventListener("click", swapCountries);
  $("#search").addEventListener("input", refreshPicker);
  $("#search").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault(); e.stopPropagation();
      var lis = $$("#picker li:not(.empty)");
      if (this.value.trim() && lis.length) pickCountry(S.items[S.hi]);
      else if (S.sel.dep && S.sel.arr) calculateTrip();
    } else if (e.key === "ArrowDown") { e.preventDefault(); moveHighlight(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); moveHighlight(-1); }
  });

  function bindSegmented(id, cb) {
    $$("#" + id + " button").forEach(function (b) {
      b.addEventListener("click", function () {
        $$("#" + id + " button").forEach(function (o) { o.classList.toggle("on", o === b); });
        cb(b.getAttribute("data-value"));
      });
    });
  }
  bindSegmented("mode-seg", function (v) { S.mode = v; $("#mode-hint").textContent = MODE_HINTS[v]; if (S.result) calculateTrip(); });
  bindSegmented("stops-seg", function (v) { S.maxStops = parseInt(v, 10); if (S.result) calculateTrip(); });
  $("#mode-hint").textContent = MODE_HINTS.absurde;

  $("#calc").addEventListener("click", calculateTrip);
  $("#random").addEventListener("click", randomTrip);
  $("#reset").addEventListener("click", resetAll);
  $("#skip").addEventListener("click", function () { if (anim.running) finishAnimation(); });
  $("#replay").addEventListener("click", function () { if (route) startAnimation(); });
  canvas.addEventListener("click", function () { if (anim.running) finishAnimation(); });
  $("#copy").addEventListener("click", copyReport);

  $$(".tab").forEach(function (b) {
    b.addEventListener("click", function () {
      var key = b.getAttribute("data-tab");
      $$(".tab").forEach(function (o) { var on = o === b; o.classList.toggle("on", on); o.setAttribute("aria-selected", on ? "true" : "false"); });
      $("#tab-timeline").hidden = key !== "timeline"; $("#tab-report").hidden = key !== "report";
    });
  });

  // mode dev : charger ses propres CSV
  $("#dev-toggle").addEventListener("change", function () { $("#dev-panel").hidden = !this.checked; });
  function readFile(input, loader, okMsg) {
    input.addEventListener("change", function () {
      var f = input.files && input.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try { loader(String(r.result)); afterDataReload(okMsg); } catch (e) { toast(e.message, "error", 4500); setStatus(e.message, "error"); }
        input.value = "";
      };
      r.readAsText(f, "utf-8");
    });
  }
  readFile($("#file-airports"), loadAirports, "Aéroports chargés.");
  readFile($("#file-routes"), loadRoutes, "Routes chargées.");
  function afterDataReload(msg) {
    ["dep", "arr"].forEach(function (k) { if (S.sel[k] && D.countries.indexOf(S.sel[k]) < 0) S.sel[k] = null; });
    refreshStats(); updateSlots(); refreshPicker(); updateCalcState(); resetResultView();
    toast(msg, "success"); setStatus(msg, "success");
  }

  function refreshStats() {
    $("#stat-countries").textContent = D.countries.length;
    $("#stat-airports").textContent = D.n;
    $("#stat-routes").textContent = countRoutes();
  }

  function appKey(e) {
    var tag = (e.target && e.target.tagName) || "";
    if (e.ctrlKey && (e.key === "i" || e.key === "I")) { e.preventDefault(); swapCountries(); return; }
    if (e.ctrlKey && (e.key === "f" || e.key === "F")) { e.preventDefault(); $("#search").focus(); return; }
    if (e.key === "Escape") {
      var s = $("#search");
      if (s.value) { s.value = ""; refreshPicker(); } else resetAll();
      return;
    }
    if (e.key === "Enter" && tag !== "BUTTON" && tag !== "INPUT" && tag !== "LABEL") { calculateTrip(); }
  }

  /* ==================================================================== démarrage */
  loadAirports(window.AIRPORTS_CSV);
  loadRoutes(window.ROUTES_CSV);
  refreshStats(); updateSlots(); refreshPicker(); updateCalcState();
  renderReportPlaceholder(); renderTimeline(null, null);
  newCaptcha();

  // petit accès pour les tests automatiques
  window.__detour = { findBestPath: findBestPath, findSimplestPath: findSimplestPath, D: D };
})();
