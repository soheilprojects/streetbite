// StreetBite front end. Plain JS + Leaflet; all data comes from /api.
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : "");
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SEATTLE = [47.6205, -122.3493];
const desktop = matchMedia("(min-width: 960px)");

// ---------- local state ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem("ftf:" + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem("ftf:" + k, JSON.stringify(v)); },
};

const state = {
  trucks: null, // null while loading
  q: "",
  cat: "all",
  when: "today",
  sub: "", // today: "now" | "later"; week: a day's toDateString()
  until: 0, // open now: open at least until this hour
  route: true,
  trip: null, // phone: a truck's week shown as the list, with its route on the map
  tripStop: 0,
  sel: null,
  view: "explore",
  here: null,
  radius: 0, // miles; 0 = any distance
  place: null, // a place picked in "Where to look": { label, lat, lon }
  recent: store.get("recent", []),
  follows: store.get("follows", {}),
  profile: store.get("profile", {}),
};

// ---------- icons ----------
const LUCIDE = {
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  save: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  nav: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"/>',
  insta: '<rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.4A4 4 0 1 1 12.6 8 4 4 0 0 1 16 11.4zM17.5 6.5h.01"/>',
  pin: '<path d="M20 10c0 4.99-5.54 10.19-7.4 11.8a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
};
const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${LUCIDE[k]}</svg>`;

// Food categories, built from the cuisines trucks actually list. Order = tile order.
const CATS = [
  ["all", "All", "truck", null],
  ["mexican", "Mexican", "taco", /mexic|taco|burrito|tex-mex|latin|venezuel/i],
  ["asian", "Asian", "ramen", /korean|thai|chinese|sichuan|yunnan|taiwan|asian|filipino|indones|hawaii|nepal|momo|japan|vietnam/i],
  ["bbq", "BBQ", "bbq", /bbq|barbecue|texas|southern|cajun|creole/i],
  ["kebab", "Kebab", "kebab", /mediterr|middle east|kebab|persian|turkish|falafel|greek|gyro/i],
  ["pizza", "Pizza", "pizza", /pizza|italian|pasta/i],
  ["burgers", "Burgers", "burger", /burger|hot dog|american|comfort/i],
  ["sandwich", "Sandwiches", "sandwich", /sandwich|deli|cheesesteak/i],
  ["chicken", "Chicken", "chicken", /chicken|wings/i],
  ["seafood", "Seafood", "seafood", /seafood|fish|ceviche/i],
  ["indian", "Indian", "curry", /indian|kathi|fiji/i],
  ["sweets", "Sweets", "dessert", /dessert|crepe|bubble tea/i],
  ["breakfast", "Breakfast", "coffee", /breakfast/i],
  ["vegan", "Vegan", "vegan", /vegan|vegetarian/i],
];
const catIcon = (file) => `/icons/food/${file}.svg`;
const inCat = (t, c) => c[0] === "all" || (c[0] === "vegan" && t.vegan) || (t.cuisines || []).some((x) => c[3].test(x));
function mainCat(t) {
  for (const x of t.cuisines || []) for (const c of CATS.slice(1)) if (c[3].test(x)) return c;
  return CATS[0];
}

// ---------- time + distance ----------
const sameDay = (a, b) => a.toDateString() === b.toDateString();
const t12 = (ms) => new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(":00", "").replace(" ", "");
function dayLabel(ms) {
  const d = new Date(ms), now = new Date();
  if (sameDay(d, now)) return "Today";
  const tmr = new Date(now); tmr.setDate(now.getDate() + 1);
  if (sameDay(d, tmr)) return "Tomorrow";
  return ms - Date.now() > 6 * 864e5 ? fmtDay(ms) : DAYS[d.getDay()]; // a bare "Fri" a month out reads as this Friday
}
// "Sat Dec 19" past tomorrow, so a date never reads as this week.
const dateLabel = (ms) => { const l = dayLabel(ms); return l === "Today" || l === "Tomorrow" ? l : `${DAYS[new Date(ms).getDay()]} ${fmtDay(ms)}`; };
function ago(iso) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(m)) return "";
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}
function miles(a, b) {
  if (!a || !b) return null;
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const base = () => state.place || state.here || state.profile.workLoc || state.profile.homeLoc || null;
const placeName = () => state.place?.label || (state.here ? "Near me" : state.profile.workLoc ? "Near Work" : state.profile.homeLoc ? "Near Home" : "Seattle");
const geocode = (q) => (q ? fetch("/api/geocode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q }) }).then((r) => r.json()).catch(() => ({})) : Promise.resolve({}));
const fmtMi = (d) => (d == null ? "" : d < 10 ? d.toFixed(1) : Math.round(d) + "");

// Where a truck is now / next, from its stops.
function decorate(t) {
  const now = Date.now(), today = new Date();
  // A bare "Street Location" says nothing; the address does.
  const all = (t.stops || []).map((s) => ({ ...s, place: /^(street )?location$/i.test(s.place) && s.address ? s.address : s.place, t0: Date.parse(s.start), t1: s.end ? Date.parse(s.end) : Date.parse(s.start) + 3 * 3600e3 })).sort((a, b) => a.t0 - b.t0);
  // One visit can come from two sources (its calendar and the venue's site), sometimes an hour apart: keep the first.
  const stops = all.filter((s, i) => !all.slice(0, i).some((p) => s.t0 - p.t0 <= 3600e3 && p.lat != null && p.lat === s.lat && p.lon === s.lon));
  const cur = stops.find((s) => s.t0 <= now && now <= s.t1) || null;
  const upcoming = stops.filter((s) => s.t0 > now);
  const next = upcoming[0] || null;
  const past = stops.filter((s) => s.t1 < now);
  const here = cur || next || null;
  const usual = (t.usualSpots || []).find((u) => u.lat != null);
  // No posted stop: the usual spot from their own site still puts them on the map.
  const loc = here && here.lat != null ? { lat: here.lat, lon: here.lon } : usual ? { lat: usual.lat, lon: usual.lon } : null;
  const laterToday = !cur && next && sameDay(new Date(next.t0), today);
  const week = Boolean(cur) || upcoming.some((s) => s.t0 < now + 7 * 864e5);
  let status;
  if (cur) status = `Open now · till ${t12(cur.t1)}`;
  else if (laterToday) status = `Opens ${t12(next.t0)}`;
  else if (next) status = `${dayLabel(next.t0)} ${t12(next.t0)}`;
  else status = past.length ? "No new stops posted" : "No schedule posted";
  const dist = miles(base(), loc);
  const rank = cur ? 0 : laterToday ? 1 : week ? 2 : next ? 3 : 4;
  return { ...t, stopsX: stops, cur, next, upcoming, past, here, loc, open: Boolean(cur), laterToday, today: Boolean(cur) || laterToday, week, status, dist, rank, cat: mainCat(t) };
}
const statusLine = (t) => `${t.status}${t.dist != null && t.here ? ` · ${fmtMi(t.dist)} mi` : ""}`;

// "Seen on Google Calendar · 2h ago": where a stop came from and when we last read that source.
function seenLine(t, s) {
  if (!s) return "";
  const name = /calendar/i.test(s.source) ? "Google Calendar" : /website|text/i.test(s.source) ? "their website" : s.source || "their website";
  const checked = (t.sources || []).filter((x) => x.src === s.source || /stops/i.test(x.field)).map((x) => x.when).sort().pop() || t.updatedAt;
  return checked ? `Last verified ${ago(checked)}` : `From ${name}`;
}

// Food photos first: logos, banners and storefronts sink; dish words and menu items rise.
const BAD = /logo|icon|favicon|pattern|exterior|storefront|signage|banner|qr|staff|team|wedding|mahalo|thank|host your|catering|\.svg|\.gif/i;
const FOODY = /taco|burger|bbq|brisket|ribs?\b|pizza|sandwich|bowl|plate|dish|food|chicken|fries|noodle|rice|curry|gyro|falafel|crepe|dessert|slider|malasada|wrap|burrito|ceviche|fish|momo|egg|cheese|spread|meal|lunch|dinner|delicious|fresh/i;
function photosOf(t) {
  const items = (t.menu || []).map((m) => (m.item || "").toLowerCase()).filter((x) => x.length > 3);
  return (t.photos || []).filter((p) => safeUrl(p.url)).map((p, i) => {
    // Photos Claude has looked at carry a kind; trust it over the URL guesses below.
    const KIND = { food: 3, truck: 0, menu: -1, people: -1, place: -1, logo: -3, other: -3 };
    if (p.kind in KIND) return { ...p, s: KIND[p.kind], i };
    const hay = `${p.url} ${p.caption || ""}`.toLowerCase();
    let s = 0;
    if (BAD.test(hay)) s -= 2;
    if (/\.png(\?|$)/i.test(p.url)) s -= 1;
    if (FOODY.test(hay) || items.some((m) => hay.includes(m))) s += 2;
    return { ...p, s, i };
  }).sort((a, b) => b.s - a.s || a.i - b.i);
}
const heroPhoto = (t) => photosOf(t).find((p) => p.s >= 0) || null;

// ---------- filters ----------
const WHEN = [["today", "Today"], ["week", "This week"], ["all", "All trucks"]];
const stopDays = (t) => [t.cur, ...t.upcoming].filter(Boolean).map((s) => new Date(s === t.cur ? Date.now() : s.t0).toDateString());
function fits(t) {
  const q = state.q.trim().toLowerCase();
  if (q) {
    const hay = [t.name, ...(t.cuisines || []), t.here?.place, t.here?.address, ...(t.menu || []).map((m) => m.item)].join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (!inCat(t, CATS.find((c) => c[0] === state.cat))) return false;
  if (state.radius && !(t.dist != null && t.dist <= state.radius)) return false;
  if (state.when === "today") {
    if (state.sub === "now") return t.open && (!state.until || (new Date(t.cur.t1).getHours() || 24) >= state.until);
    if (state.sub === "later") return t.laterToday;
    return t.today;
  }
  if (state.when === "week") return state.sub ? stopDays(t).includes(state.sub) : t.week;
  return true;
}
const byRank = (a, b) => a.rank - b.rank || (a.dist ?? 1e3) - (b.dist ?? 1e3) || (a.next?.t0 ?? 9e15) - (b.next?.t0 ?? 9e15) || a.name.localeCompare(b.name);

function renderFilters() {
  const all = (state.trucks || []).map(decorate);
  const cats = CATS.filter((c) => c[0] === "all" || all.some((t) => inCat(t, c)));
  $("#cats").innerHTML = cats.map((c) => `<button class="cat" type="button" data-cat="${c[0]}" aria-pressed="${state.cat === c[0]}"><span class="tile"><img src="${catIcon(c[2])}" alt=""></span><span class="lbl">${c[1]}</span></button>`).join("");
  $("#when").innerHTML = WHEN.map(([k, l]) => `<button type="button" data-when="${k}" aria-pressed="${state.when === k}">${l}</button>`).join("");
  // Second row: what "today" or "this week" means right now.
  const chip = (v, l, n) => `<button type="button" class="chip" data-sub="${esc(v)}" aria-pressed="${state.sub === v}">${l}${n != null ? ` <span class="n">${n}</span>` : ""}</button>`;
  let sub = "";
  if (state.when === "today") {
    sub = chip("now", '<i class="dot-open"></i>Open now', all.filter((t) => t.open).length) + chip("later", "Later today", all.filter((t) => t.laterToday).length);
    if (state.sub === "now") sub += `<label class="until"><span class="sr-only">Open until</span><select id="until"><option value="0">Open until any time</option>${[15, 18, 20, 22].map((h) => `<option value="${h}"${state.until === h ? " selected" : ""}>Open till ${t12(new Date().setHours(h, 0, 0, 0))} or later</option>`).join("")}</select></label>`;
  } else if (state.when === "week") {
    sub = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; })
      .map((d, i) => chip(d.toDateString(), i === 0 ? "Today" : i === 1 ? "Tomorrow" : DAYS[d.getDay()], all.filter((t) => stopDays(t).includes(d.toDateString())).length)).join("");
  }
  $("#sub").innerHTML = sub;
  $("#sub").hidden = !sub;
  // Phone: every time filter lives in one "When" menu.
  const k = whenKey();
  $("#when-opts").innerHTML = WHEN_OPTS.map(([v, l]) => `<label class="opt"><span>${v === "now" ? '<i class="dot-open"></i>' : ""}${l}</span><input type="radio" name="when" value="${v}"${k === v ? " checked" : ""}></label>`).join("");
  $("#when-days").innerHTML = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }).map((d, i) => {
    const v = d.toDateString(), n = all.filter((t) => stopDays(t).includes(v)).length;
    return `<button type="button" data-day="${esc(v)}" aria-pressed="${k === "day" && state.sub === v}">${i === 0 ? "Today" : DAYS[d.getDay()]}<small>${d.getDate()} · ${n} ${n === 1 ? "truck" : "trucks"}</small></button>`;
  }).join("");
}
const WHEN_OPTS = [["now", "Open now"], ["later", "Later today"], ["today", "Today"], ["week", "This week"], ["all", "All trucks"]];
const whenKey = () => (state.when === "today" ? state.sub || "today" : state.when === "week" ? (state.sub ? "day" : "week") : "all");
function whenLabel() {
  const k = whenKey();
  return k === "day" ? dateLabel(Date.parse(state.sub)) : WHEN_OPTS.find(([v]) => v === k)[1];
}
function setWhen(k) {
  [state.when, state.sub] = k === "now" || k === "later" ? ["today", k] : [k, ""];
  state.until = 0;
  renderFilters(); render();
}

// ---------- map ----------
const map = L.map("map", { zoomControl: false, attributionControl: true, maxZoom: 18 }).setView(SEATTLE, 12);
const near = L.control({ position: "topright" });
near.onAdd = () => {
  const d = L.DomUtil.create("div", "near");
  d.innerHTML = `<button type="button" id="near-btn" aria-pressed="false">${icon("nav")}Near me</button>
    <select id="radius" aria-label="Show trucks within"><option value="0">Any distance</option>${[1, 3, 5, 10].map((n) => `<option value="${n}">Within ${n} mi</option>`).join("")}</select>`;
  L.DomEvent.disableClickPropagation(d);
  return d;
};
near.addTo(map);
const legend = L.control({ position: desktop.matches ? "bottomleft" : "topleft" });
legend.onAdd = () => {
  const d = L.DomUtil.create("div", "legend");
  d.innerHTML = '<span><i class="sw open"></i>Open now</span><span><i class="sw today"></i>Later today</span><span><i class="sw later"></i>Later this week</span>';
  return d;
};
legend.addTo(map);
L.control.zoom({ position: "topright" }).addTo(map);
map.attributionControl.setPosition("bottomright");
// Phone: the credit sits behind a small "i" just above the list (OpenStreetMap requires it to be reachable).
document.body.insertAdjacentHTML("beforeend", '<button type="button" class="credit-i" id="credit-i" aria-label="Map credits" aria-expanded="false">i</button>');
$("#credit-i").onclick = (e) => e.currentTarget.setAttribute("aria-expanded", document.body.classList.toggle("credits"));
// OpenFreeMap's minimal "Positron" map (free, no key), recolored like Google's or Airbnb's light maps:
// soft green parks, light blue water, white roads, few labels, so the truck pins are what stands out.
const MAP_COLORS = {
  background: { "background-color": "#f4f3f0" }, landuse_residential: { "fill-opacity": 0 },
  park: { "fill-color": "#d9ecc9" }, landcover_wood: { "fill-color": "#dcedcd" }, water: { "fill-color": "#b9dcf2" },
  building: { "fill-color": "#ecebe8", "fill-outline-color": "#e2e1dd" },
  highway_minor: { "line-color": "#ffffff" }, highway_major_casing: { "line-color": "#e2e0db" }, highway_motorway_casing: { "line-color": "#dedbd4" },
  highway_motorway_inner: { "line-color": "#fbfaf7" }, waterway: { "line-color": "#b9dcf2" },
};
const MAP_HIDE = /^(railway|highway-name-path|highway-name-minor|highway-shield-non-us|road_shield_us|aeroway|boundary_3)/;
const mapStyle = fetch("https://tiles.openfreemap.org/styles/positron").then((r) => r.json()).then((st) => {
  st.layers = st.layers.filter((l) => !MAP_HIDE.test(l.id)).map((l) => {
    l.paint = { ...l.paint, ...MAP_COLORS[l.id] };
    if (l.type === "symbol" && /^label_(city|town|village|other)|water_name/.test(l.id)) l.paint["text-color"] = /water/.test(l.id) ? "#6c94b0" : "#8a8783";
    return l;
  });
  return st;
});
function tiles(m, short = false) {
  const attribution = short ? "&copy; OpenFreeMap, OSM" : '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
  mapStyle.then((style) => L.maplibreGL({ style, attribution }).addTo(m));
}
tiles(map, !desktop.matches); // short credit on phones, where it sits under the zoom buttons
// Layer order when a truck is open: other (muted) pins, then its route line, then its own pins.
map.createPane("dimPins").style.zIndex = 450;
map.createPane("routeLine").style.zIndex = 620;
map.createPane("activePins").style.zIndex = 650;
const pinLayer = L.markerClusterGroup({
  maxClusterRadius: 44, showCoverageOnHover: false, spiderfyOnMaxZoom: true, spiderfyDistanceMultiplier: 2.2,
  // A marker can stand for several trucks at one spot (options.n), so count trucks, not markers.
  iconCreateFunction: (c) => { const n = c.getAllChildMarkers().reduce((a, m) => a + (m.options.n || 1), 0); return L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="cluster" aria-label="${n} trucks">${n}</div>` }); },
}).addTo(map);
const selLayer = L.layerGroup().addTo(map); // the open truck's pin is never folded into a bubble
let meMarker = null, radiusRing = null, didFit = false, pins = [], pinPts = [];

// Pin: the food icon on top, the truck's name, and a second line that says what the time means.
function pinWhen(t, s = t.cur || t.next) {
  if (!s) return "";
  if (s === t.cur) return `Today · open till ${t12(s.t1)}`;
  if (sameDay(new Date(s.t0), new Date())) return `Today · opens ${t12(s.t0)}`;
  return `${dateLabel(s.t0)} · ${t12(s.t0)}`;
}
const pinHtml = (t, cls, s) => `<div class="pin ${cls}"><img class="pin-ico" src="${catIcon(t.cat[2])}" alt=""><b>${esc(t.name)}<small>${esc(pinWhen(t, s))}</small></b><i></i></div>`;
// Several trucks at one spot (a brewery hosting a different truck each night): the next one is the pin,
// and the rest sit under it as day chips you can scroll, so a bare "+6" never hides who is coming.
let spots = new Map();
const chipDay = (t, s) => (!s ? "Usually" : s === t.cur ? "Now" : sameDay(new Date(s.t0), new Date()) ? `Today ${t12(s.t0)}` : `${DAYS[new Date(s.t0).getDay()]} ${new Date(s.t0).getDate()}`);
// A later stop of another truck at a spot on the map, under the current time filter.
function stopFits(s) {
  if (state.when === "today") return state.sub !== "now" && sameDay(new Date(s.t0), new Date());
  if (state.when === "week") return state.sub ? new Date(s.t0).toDateString() === state.sub : s.t0 < Date.now() + 7 * 864e5;
  return s.t0 < Date.now() + 14 * 864e5;
}
function spotHtml(k, g, cls) {
  const chips = g.items.slice(1).map((x, i) => `<button type="button" class="tl-chip" data-spot="${k}" data-chip="${i + 1}" aria-pressed="false" aria-label="${esc(`${x.t.name}, ${pinWhen(x.t, x.s) || "usual spot"}`)}"><img src="${catIcon(x.t.cat[2])}" alt="">${esc(chipDay(x.t, x.s))}</button>`).join("");
  return `<div class="spot">${pinHtml(g.items[0].t, cls, g.items[0].s)}<span class="spot-ttl" aria-hidden="true">Other trucks here this week</span><div class="spot-tl" role="group" aria-label="Other trucks here this week">${chips}</div></div>`;
}
let lastListHtml = "", lastMapSig = "";
function drawMap(list) {
  // The minute refresh redraws only when a pin would change; redrawing reloads every pin.
  const b0 = base(), sig = [state.sel, state.radius, b0?.lat, b0?.lon, state.here?.lat, ...list.map((t) => `${t.id}|${t.loc?.lat}|${t.status}|${t.cur?.t0}|${t.upcoming[0]?.t0}|${t.upcoming.length}`)].join(",");
  if (sig === lastMapSig) return;
  lastMapSig = sig;
  pinLayer.clearLayers();
  selLayer.clearLayers();
  pins = [];
  spots = new Map();
  const sorted = [...list].sort(byRank);
  for (const t of sorted) {
    if (!t.loc || t.id === state.sel) continue;
    const k = spotKey(t.loc);
    if (!spots.has(k)) spots.set(k, { loc: t.loc, items: [], n: 0 });
    spots.get(k).items.push({ t, s: t.here });
    spots.get(k).n++;
  }
  for (const t of sorted) for (const s of t.upcoming) {
    const g = s !== t.here && s.lat != null && stopFits(s) && spots.get(spotKey(s));
    if (g && !g.items.some((x) => x.t.id === t.id)) g.items.push({ t, s }); // chips are other trucks: one each, its next visit
  }
  const when = (x) => (!x.s ? 9e15 : x.s === x.t.cur ? 0 : x.s.t0);
  for (const [k, g] of spots) {
    g.items.sort((a, b) => when(a) - when(b));
    const { t, s } = g.items[0];
    const cls = (s && s === t.cur ? "open" : s && sameDay(new Date(s.t0), new Date()) ? "" : "later") + (state.sel ? " dim" : "");
    const many = g.items.length > 1;
    const icon = L.divIcon({ className: "", iconSize: [0, 0], iconAnchor: [0, 0], html: many ? spotHtml(k, g, cls) : pinHtml(t, cls, s) });
    const m = L.marker([g.loc.lat, g.loc.lon], { icon, n: g.n, pane: state.sel ? "dimPins" : "markerPane", zIndexOffset: s === t.cur ? 500 : cls.startsWith("later") ? 0 : 200, title: `${t.name}, ${pinWhen(t, s) || t.status}${many ? `, and ${g.items.length - 1} more here` : ""}`, keyboard: true })
      .on("click", () => (desktop.matches ? openTruck(t.id) : openSpot(k, 0, true))).addTo(pinLayer);
    pins.push({ m, sel: false, w: Math.max(t.name.length * 7, pinWhen(t, s).length * 6, many ? 240 : 0) + 22, h: many ? 44 : 0 });
  }
  const selT = state.sel && list.find((t) => t.id === state.sel && t.loc);
  if (selT) {
    const m = L.marker([selT.loc.lat, selT.loc.lon], { icon: L.divIcon({ className: "", iconSize: [0, 0], iconAnchor: [0, 0], html: pinHtml(selT, "sel") }), pane: "activePins", zIndexOffset: 1000, title: `${selT.name}, ${selT.status}`, keyboard: true })
      .on("click", () => openTruck(selT.id)).addTo(selLayer);
    pins.unshift({ m, sel: true, w: Math.max(selT.name.length * 7, pinWhen(selT).length * 6) + 22 });
  }
  if (spotOpen && !spots.has(spotOpen.k)) closeSpot();
  const b = base();
  if (meMarker) meMarker.remove();
  if (b && state.here) meMarker = L.marker([b.lat, b.lon], { icon: L.divIcon({ className: "", iconSize: [0, 0], html: '<div class="me"></div>' }), interactive: false, title: "You are here" }).addTo(map);
  if (radiusRing) radiusRing.remove();
  radiusRing = state.radius && b ? L.circle([b.lat, b.lon], { radius: state.radius * 1609.34, color: "#D63E22", weight: 1.5, dashArray: "4 6", fillOpacity: 0.04, interactive: false }).addTo(map) : null;
  // First view: the trucks around Seattle, not the one parked in Tacoma.
  pinPts = list.filter((t) => t.loc && miles({ lat: SEATTLE[0], lon: SEATTLE[1] }, t.loc) < 12).map((t) => [t.loc.lat, t.loc.lon]);
  declutter();
}
function fitOnce() {
  if (didFit || !state.trucks) return;
  if (state.sel && desktop.matches) { didFit = true; return; } // an open truck already framed its week
  map.invalidateSize(); // the filter row renders after the map, so its cached size is stale
  if (!pinPts.length) { map.setView(SEATTLE, 12); didFit = true; return; } // late at night nothing in town has a spot
  // clamp: before the sheet settles its top can read 0, and padding taller than the map zooms out to the whole state
  const covered = desktop.matches ? 0 : Math.min(map.getSize().y * 0.55, Math.max(0, innerHeight - 64 - sheet.getBoundingClientRect().top));
  const under = desktop.matches ? 16 : $(".filters").getBoundingClientRect().bottom + 8; // the floating search covers the top
  map.fitBounds(L.latLngBounds(pinPts).pad(0.15), { maxZoom: 14, paddingTopLeft: [16, under], paddingBottomRight: [16, covered + 16] });
  didFit = true;
}
// Every pin stays on the map. Zoomed out, pins show just their food icon; zoomed in, they show the name
// and time, and a pin whose label would cover a more useful one (selected, open, then soonest) stays an icon.
function declutter() {
  const taken = [], wide = map.getZoom() >= 13;
  for (const p of pins) {
    const el = p.m.getElement();
    if (!el) continue;
    const { x, y } = map.latLngToContainerPoint(p.m.getLatLng());
    const box = [x - p.w / 2, y - 64, x + p.w / 2, y + (p.h || 0)];
    const full = p.sel || (wide && !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]));
    el.firstElementChild?.classList.toggle("compact", !full);
    if (full) taken.push(box);
  }
  markChip();
}
// The cluster layer re-draws its pins after the map moves, so label them once it's done.
map.on("zoomend moveend", () => setTimeout(declutter));
pinLayer.on("animationend spiderfied", declutter);

// Tap a day chip: cards for every truck at that spot, swipeable, starting at the one tapped.
// The highlighted chip follows the card in front. Each card's small photo swipes through its food.
let spotOpen = null; // { k: spot key, i: card in front }
const cardsEl = $("#spotcards");
function spotCard(x, j) {
  const t = x.t, ph = photosOf(t).filter((p) => p.s >= 0).slice(0, 5);
  const when = !x.s ? "Usual spot" : x.s === t.cur ? `Open now · till ${t12(x.s.t1)}` : `${dateLabel(x.s.t0)} · ${t12(x.s.t0)}`;
  return `<article class="sc-card" data-open="${esc(t.id)}" data-i="${j}">
    <div class="sc-ph">${ph.length ? `<div class="sc-strip">${ph.map((p) => `<img src="${esc(p.url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`).join("")}</div>${ph.length > 1 ? `<span class="sc-dots">${ph.map((_, n) => `<i${n ? "" : ' class="on"'}></i>`).join("")}</span>` : ""}` : `<img class="sc-ico" src="${catIcon(t.cat[2])}" alt="">`}</div>
    <div class="sc-main"><b>${esc(t.name)}</b><span>${t.rating ? `★ ${t.rating.toFixed(1)} · ` : ""}${esc((t.cuisines || []).slice(0, 2).join(", ") || "Food truck")}</span><span class="caps">${esc(when)}</span></div>
    <button type="button" class="sc-go" data-open="${esc(t.id)}" aria-label="Open ${esc(t.name)}">${icon("chev")}</button>
    ${!desktop.matches && routeSpots(t) > 1 ? `<button type="button" class="sc-trip" data-trip="${esc(t.id)}">Route this week · ${routeStops(t).length} stops<span aria-hidden="true">›</span></button>` : ""}
  </article>`;
}
function openSpot(k, i, center) {
  const g = spots.get(k);
  if (!g) return;
  spotOpen = { k, i };
  cardsEl.innerHTML = `${g.items.length > 1 ? `<button type="button" class="sc-close" data-spot-close aria-label="Close">${icon("x")}</button>` : ""}<div class="sc-track${g.items.length > 1 ? "" : " one"}">${g.items.map(spotCard).join("")}</div>`;
  cardsEl.hidden = false;
  if (!desktop.matches) { snap = 2; setY(snaps[2]); } // drop the list so the cards sit above it
  const track = cardsEl.querySelector(".sc-track");
  track.scrollLeft = track.children[i].offsetLeft - track.children[0].offsetLeft;
  markChip();
  if (center) {
    // Phone pin tap: zoom in enough for the pin to show its name, centered above the card.
    const z = Math.max(map.getZoom(), 15), pt = map.project([g.loc.lat, g.loc.lon], z);
    const mid = ($(".filters").getBoundingClientRect().bottom + cardsEl.getBoundingClientRect().top) / 2, off = map.getSize().y / 2 - mid + 30;
    map.setView(map.unproject(pt.add([0, off]), z), z);
    return;
  }
  // Keep the pin and its chips clear of the cards.
  const y = map.latLngToContainerPoint([g.loc.lat, g.loc.lon]).y, room = cardsEl.offsetTop - 110;
  if (y > room) map.panBy([0, y - room]);
}
function closeSpot() {
  spotOpen = null;
  cardsEl.hidden = true;
  cardsEl.innerHTML = "";
  markChip();
}
function markChip() {
  document.querySelectorAll(".tl-chip").forEach((c) => c.setAttribute("aria-pressed", String(Boolean(spotOpen) && c.dataset.spot === spotOpen.k && +c.dataset.chip === spotOpen.i)));
}
cardsEl.addEventListener("scroll", (e) => {
  const el = e.target;
  const step = (el.firstElementChild?.offsetWidth || 1) + (el.classList.contains("sc-track") ? 10 : 0);
  const i = Math.round(el.scrollLeft / step);
  if (el.classList.contains("sc-track") && spotOpen && spotOpen.i !== i) { spotOpen.i = i; markChip(); }
  if (el.classList.contains("sc-strip")) el.nextElementSibling?.querySelectorAll("i").forEach((d, n) => d.classList.toggle("on", n === i));
}, true);
// Chips live inside a map marker: catch them before Leaflet does, so a tap opens cards (not the
// truck page) and a sideways swipe scrolls the chips instead of dragging the map.
const mapEl = map.getContainer();
mapEl.addEventListener("click", (e) => {
  const c = e.target.closest?.("[data-chip]");
  if (!c) return;
  e.stopPropagation();
  openSpot(c.dataset.spot, +c.dataset.chip);
}, true);
for (const ev of ["mousedown", "touchstart", "pointerdown", "wheel", "dblclick"]) {
  mapEl.addEventListener(ev, (e) => { if (e.target.closest?.(".spot-tl")) e.stopPropagation(); }, { capture: true, passive: true });
}
map.on("click", closeSpot);

// ---------- rows ----------
const saveBtn = (t) => `<button class="save" type="button" data-save="${esc(t.id)}" aria-pressed="${Boolean(state.follows[t.id])}" aria-label="${state.follows[t.id] ? "Unsave" : "Save"} ${esc(t.name)}">${icon("save")}</button>`;
function row(t, { rich = false, stop = null } = {}) {
  const ph = heroPhoto(t);
  const s = stop || t.here;
  const status = stop ? `${stop === t.cur ? `Open now · till ${t12(stop.t1)}` : `${dayLabel(stop.t0)} ${t12(stop.t0)}`}${t.dist != null ? ` · ${fmtMi(miles(base(), stop.lat != null ? stop : null) ?? t.dist)} mi` : ""}` : statusLine(t);
  const open = stop ? stop === t.cur : t.open;
  return `<div class="row${rich && ph ? " rich" : ""}${t.id === state.sel ? " sel" : ""}" data-open="${esc(t.id)}" role="link" tabindex="0" aria-label="${esc(t.name)}, ${esc(status)}">
    ${ph ? `<img class="ph" src="${esc(ph.url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ico',innerHTML:'<img src=&quot;${catIcon(t.cat[2])}&quot; alt=&quot;&quot;>'}))">` : `<span class="ico"><img src="${catIcon(t.cat[2])}" alt=""></span>`}
    <div class="row-main">
      <span class="row-name">${esc(t.name)}</span>
      <span class="row-sub">${ratingChip(t)}${priceOf(t) ? `<b class="price-tag">${priceOf(t)}</b> · ` : ""}${esc((t.cuisines || []).slice(0, 2).join(", ") || "Food truck")}${s ? ` · ${esc(s.place)}${s.lat == null ? " (location TBA)" : ""}` : ""}</span>
      <span class="caps status${open ? " open" : ""}">${esc(status)}</span>
      ${rich && s ? `<span class="row-src">${esc(seenLine(t, s))}</span>` : ""}
    </div>
    ${saveBtn(t)}
  </div>`;
}
const skeleton = () => Array.from({ length: 5 }, () => '<div class="skel" aria-hidden="true"><i></i><span><b></b><b></b><b></b></span></div>').join("");
function emptyBox(img, title, body, actions = "") {
  return `<div class="empty"><img src="${catIcon(img)}" alt=""><h3>${title}</h3><p>${body}</p>${actions ? `<div class="form-row">${actions}</div>` : ""}</div>`;
}

// ---------- views ----------
// List sections: Open now, Later today, Tomorrow, then weekdays, so it's clear when each truck is out.
const FULL_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function groupOf(t) {
  if (t.open) return [0, "Open now"];
  if (t.laterToday) return [1, "Later today"];
  if (!t.next) return [10, "No schedule posted yet"];
  const d = Math.round((new Date(t.next.t0).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return d <= 1 ? [2, "Tomorrow"] : d < 7 ? [d + 1, FULL_DAYS[new Date(t.next.t0).getDay()]] : [9, "Later"];
}

function renderExplore(all) {
  const list = all.filter(fits).sort((a, b) => groupOf(a)[0] - groupOf(b)[0] || byRank(a, b));
  const cat = CATS.find((c) => c[0] === state.cat);
  const n = list.length;
  const noun = state.cat === "all" ? (n === 1 ? "truck" : "trucks") : `${cat[1].replace(/es$|s$/, "")} ${n === 1 ? "truck" : "trucks"}`;
  const whenText = state.when === "today" ? { now: ` open now${state.until ? ` till ${t12(new Date().setHours(state.until, 0, 0, 0))} or later` : ""}`, later: " opening later today" }[state.sub] || " out today"
    : state.when === "week" ? (state.sub ? ` out ${dateLabel(Date.parse(state.sub)).replace(/^(Today|Tomorrow)$/, (x) => x.toLowerCase())}` : " out this week") : "";
  $("#list-title").textContent = `${n} ${noun}${whenText}${state.radius && base() ? ` within ${state.radius} mi` : ""}`;
  const latest = state.trucks.map((t) => t.updatedAt).filter(Boolean).sort().pop();
  $("#checked").textContent = latest ? `Checked ${ago(latest)}` : "";

  const sections = new Set(list.map((t) => groupOf(t)[1]));
  let html = "", last = "";
  for (const t of list) {
    const g = groupOf(t)[1];
    if (sections.size > 1 && g !== last) html += `<h3 class="list-sec">${g}</h3>`;
    last = g;
    html += row(t, { rich: t.open || t.laterToday });
  }
  if (!n) {
    const q = state.q.trim();
    if (!state.trucks.length) html = emptyBox("truck", "Couldn't load trucks", "Check your connection, then try again.", `<button class="btn small" onclick="location.reload()">Try again</button>`);
    else if (q) html = emptyBox("truck", `No trucks match “${esc(q)}”`, "Try a cuisine like tacos or a neighborhood like Fremont.", `<button class="btn small" data-clear>Clear search</button>`);
    else if (state.when !== "all") {
      const next = state.sub ? [state.when, state.when === "today" ? "all of today" : "the whole week"] : { today: ["week", "this week"], week: ["all", "all trucks"] }[state.when];
      html = emptyBox(cat[2], `No ${state.cat === "all" ? "trucks" : cat[1].toLowerCase()}${whenText}`, "Only some trucks post schedules we can read, so quiet times look emptier than they are.", `<button class="btn small" data-when="${next[0]}">See ${next[1]}</button>`);
    } else html = emptyBox(cat[2], `No ${cat[1].toLowerCase()} trucks yet`, "We haven't found one in Seattle. Try another food type.", `<button class="btn small" data-cat="all">Show all trucks</button>`);
  }
  if (html !== lastListHtml) $("#list").innerHTML = lastListHtml = html; // rebuilding reloads every photo
  document.querySelectorAll("[data-count]").forEach((b) => (b.textContent = `Show ${n} ${n === 1 ? "truck" : "trucks"}`));
  drawMap(list);
}

function renderToday(all) {
  const now = Date.now(), today = new Date();
  $("#today-date").textContent = today.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const entries = all.flatMap((t) => t.stopsX.filter((s) => s.t1 >= now && s.t0 < now + 7 * 864e5).map((s) => ({ t, s })));
  const groups = [
    ["Open now", entries.filter(({ s }) => s.t0 <= now)],
    ["Later today", entries.filter(({ s }) => s.t0 > now && sameDay(new Date(s.t0), today))],
    ["Coming up this week", entries.filter(({ s }) => !sameDay(new Date(s.t0), today) && s.t0 > now).slice(0, 40)],
  ].map(([label, list]) => [label, list.sort((a, b) => a.s.t0 - b.s.t0)]);
  const todayCount = groups[0][1].length + groups[1][1].length;
  let html = todayCount ? "" : emptyBox("truck", "Nothing posted for the rest of today", "These trucks have stops coming up later this week.");
  for (const [label, list] of groups) {
    if (!list.length) continue;
    html += `<div class="caps group-label">${label}</div>` + list.map(({ t, s }) => row({ ...t, cur: s.t0 <= now ? s : t.cur }, { stop: s.t0 <= now ? null : s })).join("");
  }
  if (!entries.length) html = emptyBox("truck", "No stops posted this week", "Trucks we follow haven't posted dates yet. Saved trucks will show here as soon as they do.");
  $("#today-list").innerHTML = html;
  drawMap(all.filter((t) => t.today));
}

function renderSaved(all) {
  const list = all.filter((t) => state.follows[t.id]).sort(byRank);
  $("#saved-list").innerHTML = list.length ? list.map((t) => row(t, { rich: t.open })).join("")
    : emptyBox("truck", "Nothing saved yet", "Tap the bookmark on any truck to keep it here and see where it parks next.", `<a class="btn small" href="#explore">Explore trucks</a>`);
  drawMap(list);
}

// ---------- ratings ----------
const STAR = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z";
const ratingFrom = (u) => (/yelp/i.test(u) ? "Yelp" : /google/i.test(u) ? "Google" : "reviews");
function stars(r) {
  let out = "";
  for (let i = 0; i < 5; i++) {
    const f = Math.round(Math.max(0, Math.min(1, r - i)) * 100), id = `st${i}-${f}`;
    out += `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="${id}"><stop offset="${f}%" stop-color="currentColor"/><stop offset="${f}%" stop-color="var(--line)"/></linearGradient></defs><path fill="url(#${id})" d="${STAR}"/></svg>`;
  }
  return `<span class="stars">${out}</span>`;
}
const ratingChip = (t) => (t.rating ? `<span class="rate"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR}"/></svg>${t.rating.toFixed(1)} <span class="muted">(${t.reviews ?? "?"})</span></span>` : "");

// ---------- quick facts ----------
// Price range: what the site says, else the median menu price.
function priceOf(t) {
  if (t.priceRange) return t.priceRange;
  const nums = (t.menu || []).map((m) => parseFloat(String(m.price).replace(/[^\d.]/g, ""))).filter((n) => n > 2 && n < 80).sort((a, b) => a - b);
  if (nums.length < 3) return "";
  const mid = nums[Math.floor(nums.length / 2)];
  return mid < 12 ? "$" : mid < 20 ? "$$" : "$$$";
}
const fmtDay = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
function confirmed(t) {
  const sched = (t.sources || []).filter((s) => /stops/i.test(s.field)).map((s) => s.when).sort().pop();
  return { sched, facts: t.factsCheckedAt || t.updatedAt };
}

// ---------- upcoming stops on the map ----------
// One pin per spot with its dates ("DEC 19 · DEC 20"), a dashed line joining the stops in time
// order, and gray dots where the truck has parked before.
const spotKey = (s) => `${s.lat.toFixed(4)},${s.lon.toFixed(4)}`;
const routeStops = (t) => [...(t.cur ? [t.cur] : []), ...t.upcoming].slice(0, 14).filter((s) => s.lat != null);
const routeSpots = (t) => new Set(routeStops(t).map(spotKey)).size;
function drawRoute(layer, t) {
  layer.clearLayers();
  const at = (s) => s && s.lat != null;
  const key = spotKey;
  const week = routeStops(t);
  const curKey = t.loc ? key(t.loc) : null; // the truck's own pin already marks its first spot
  const spots = new Map();
  for (const s of week) {
    const k = key(s);
    if (k === curKey) continue;
    const d = dateLabel(s.t0);
    const spot = spots.get(k) || { s, days: [] };
    if (!spot.days.includes(d)) spot.days.push(d);
    spots.set(k, spot);
  }
  const line = week.filter((s, i) => i === 0 || key(s) !== key(week[i - 1])).map((s) => [s.lat, s.lon]);
  if (line.length > 1) L.polyline(line, { pane: "routeLine", color: "#D63E22", weight: 3, dashArray: "6 6", lineCap: "round" }).addTo(layer);
  const seen = new Set([curKey, ...spots.keys()]);
  for (const s of t.past.filter(at).slice(-20)) {
    if (seen.has(key(s))) continue;
    seen.add(key(s));
    L.marker([s.lat, s.lon], { pane: "routeLine", icon: L.divIcon({ className: "", iconSize: [0, 0], html: '<div class="dot past"></div>' }), interactive: false, title: `Parked here before: ${s.place}` }).addTo(layer);
  }
  for (const { s, days } of spots.values()) {
    const label = days.length > 3 ? `${days.slice(0, 3).join(" · ")} +` : days.join(" · ");
    L.marker([s.lat, s.lon], { icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="pin day"><b>${esc(label.toUpperCase())}</b><i></i></div>` }), title: `${s.place}: ${days.join(", ")}`, pane: "activePins" }).addTo(layer);
  }
  const pts = week.map((s) => [s.lat, s.lon]);
  return pts.length ? pts : t.past.filter(at).slice(-6).map((s) => [s.lat, s.lon]);
}
const routeLayer = L.layerGroup().addTo(map);

// Phone itinerary: the list becomes one truck's week, each stop numbered by its spot, the same numbers on the map.
let tripDrawn = "", tripView = null;
function renderTrip(t) {
  const stops = routeStops(t), order = [...new Set(stops.map(spotKey))];
  const num = (s) => order.indexOf(spotKey(s)) + 1, sel = stops[state.tripStop] || stops[0];
  $("#list").innerHTML = lastListHtml = `<div class="trip-head"><button type="button" class="trip-back" data-trip-back aria-label="Back to all trucks">${icon("chev")}</button><h2>${esc(t.name)} this week</h2></div>` +
    stops.map((s, i) => `<button type="button" class="trip-row${s === sel ? " on" : ""}" data-trip-stop="${i}"><span class="trip-n">${num(s)}</span><span class="trip-main"><b>${esc(dateLabel(s.t0))}</b><span>${esc(s.place || "")}</span></span><span class="trip-t">${esc(t12(s.t0))}</span></button>`).join("");
  const key = `${t.id}|${state.tripStop}`;
  if (key === tripDrawn) return;
  const first = !tripDrawn.startsWith(`${t.id}|`);
  tripDrawn = key;
  lastMapSig = "";
  drawMap([]);
  routeLayer.clearLayers();
  const line = stops.filter((s, i) => i === 0 || spotKey(s) !== spotKey(stops[i - 1])).map((s) => [s.lat, s.lon]);
  L.polyline(line, { pane: "routeLine", color: "#D63E22", weight: 3, dashArray: "6 6", lineCap: "round" }).addTo(routeLayer);
  for (const k of order) {
    const s = stops.find((x) => spotKey(x) === k), on = spotKey(sel) === k;
    const tag = on ? `<b>${esc(dateLabel(sel.t0))} · ${esc(sel.place || "")}</b>` : "";
    L.marker([s.lat, s.lon], { pane: "activePins", zIndexOffset: on ? 1000 : 0, icon: L.divIcon({ className: "", iconSize: [0, 0], html: `<div class="trip-pin${on ? " on" : ""}">${tag}<i>${num(s)}</i></div>` }), title: `${num(s)}. ${s.place || ""}` })
      .on("click", () => { state.tripStop = stops.indexOf(s); render(); }).addTo(routeLayer);
  }
  if (first) {
    if (snap !== 1) { snap = 1; setY(snaps[1]); }
    // fit the route into the map left above the list
    const top = $(".filters").getBoundingClientRect().bottom; // explore's sheet starts at 0, so its top sits at the middle stop
    map.fitBounds(L.latLngBounds(line.length ? line : [[sel.lat, sel.lon]]), { paddingTopLeft: [100, top + 70], paddingBottomRight: [100, innerHeight - snaps[1] + 30], maxZoom: 15 });
  } else map.panTo([sel.lat, sel.lon]);
}
function closeTrip() {
  state.trip = null; state.tripStop = 0; tripDrawn = ""; lastMapSig = "";
  routeLayer.clearLayers();
  render();
  if (tripView) map.setView(...tripView); // back where you were before opening the route
  tripView = null;
}
let mini = null;

// ---------- detail ----------
// Say where "Popular" tags came from, e.g. "Popular tags: their website, most mentioned in reviews".
function popNote(menu) {
  const say = { "Their website": "their website", "Their ordering page": "their ordering page", "Most mentioned in reviews": "the dishes reviews mention most" };
  const from = [...new Set(menu.filter((m) => m.popular).map((m) => say[m.popularFrom || "Their website"] || "their website"))];
  return from.length ? `Popular tags are based on ${from.join(" and ")}.` : "";
}
const money = (p) => String(p || "").replace(/\.00\b/g, "");
function menuRow(m) {
  return `<div class="menu-item">${safeUrl(m.image) ? `<img src="${esc(m.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}
    <span class="mi-name">${esc(m.item)}${m.popular ? `<span class="tag pop" title="Popular: ${esc((m.popularFrom || "Their website").toLowerCase())}">POPULAR</span>` : ""}${m.vegan ? '<span class="tag">V</span>' : ""}${m.glutenFree ? '<span class="tag">GF</span>' : ""}</span><span class="price">${esc(money(m.price))}</span></div>`;
}
// One line on when: "Open now 12PM–9PM", "Today 5PM–9PM" or "Sat Dec 19 11AM–3PM".
const PRICE_NOTE = { $: "Under $12 a dish", $$: "$12–$20 a dish", $$$: "Over $20 a dish" };
// The menu's own range ("$5–$16") when it lists prices, else the typical price band.
function priceText(t) {
  const nums = (t.menu || []).map((m) => parseFloat(String(m.price).replace(/[^\d.]/g, ""))).filter((n) => n >= 3 && n < 80); // skip drinks and add-ons
  const fmt = (n) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;
  if (nums.length >= 3) { const lo = Math.min(...nums), hi = Math.max(...nums); return lo === hi ? fmt(lo) : `${fmt(lo)}–${fmt(hi)}`; }
  return PRICE_NOTE[priceOf(t)] || "";
}
function whenHtml(t) {
  const s = t.cur || t.next;
  if (!s) return '<span class="muted">No upcoming stops posted</span>';
  const hrs = `${t12(s.t0)}–${t12(s.t1)}`;
  const at = s.place ? ` <span class="muted">· ${esc(s.place)}</span>` : "";
  return t.cur ? `<b class="open-now">Open now</b> ${hrs}${at}` : `<b>${dateLabel(s.t0)}</b> ${hrs}${at}`;
}
// Where, said once: the address when the place name is just the street, and why a venue shows up.
const VENUE = /brew|taproom|hop shop|\bpub\b|public house|tavern|cider|beer|ale ?house|\bbar\b/i;
const VENUE_TIP = "Breweries and bars host food trucks so their guests can eat. Order from the truck and eat inside.";
const tip = (text) => `<button type="button" class="tip" aria-label="${esc(text)}" data-tip="${esc(text)}">i</button>`;
// Heading (with a tip for brewery stops), the address once, and a note when there is no address.
// "Saleh's, 2401 NW 80th St" under a "Saleh's" heading reads twice; drop the repeated name.
const stripPlace = (s) => (s.address.toLowerCase().startsWith(`${s.place.toLowerCase()}, `) ? s.address.slice(s.place.length + 2) : s.address);
function placeLines(s, title, tba = true) {
  const venue = (s.source && s.source === s.place) || VENUE.test(s.place);
  const sameAddr = !s.address || s.address === s.place || s.address.toLowerCase().startsWith(s.place.toLowerCase());
  return `<h2>${title}${venue ? tip(VENUE_TIP) : ""}</h2>
    ${s.address ? `<span class="addr">${esc(/^Usual/.test(title) ? (sameAddr ? s.address : `${s.place}, ${s.address}`) : stripPlace(s))}</span>` : ""}
    ${tba && s.lat == null ? '<span class="why">Location TBA: the truck hasn\'t posted an address for this stop, so it isn\'t on the map yet.</span>' : ""}`;
}
const stopRows = (list, withPlace) => list.map((s, i) => (i === 6 ? `<details class="more-stops"><summary class="btn small">Show ${list.length - 6} more</summary>` : "")
  + `<div class="stop"><b>${dateLabel(s.t0)} · ${t12(s.t0)}–${t12(s.t1)}</b>${withPlace ? `<span class="where">${esc(s.place)}</span>` : ""}</div>`).join("") + (list.length > 6 ? "</details>" : "");

/** Where the truck is: where it's parked right now, its usual spot (from its own site, or the place it
 *  returns to most), and special stops elsewhere. */
function placesHtml(t, stops, mini) {
  const spot = (s) => (s.lat != null ? spotKey(s) : s.place);
  // Two sources can post the same visit with different hours; keep the first.
  const all = stops.filter((s, i) => !stops.slice(0, i).some((o) => spot(o) === spot(s) && s.t0 < o.t1 && s.t1 > o.t0));
  let usual = (t.usualSpots || []).filter((u) => u.address || u.place), atUsual;
  if (usual.length) {
    const same = (s, u) => (s.lat != null && u.lat != null ? miles(s, u) < 0.1 : (s.place || "").toLowerCase() === (u.place || "").toLowerCase());
    atUsual = (s) => usual.some((u) => same(s, u));
  } else {
    const count = {};
    for (const s of all) count[spot(s)] = (count[spot(s)] || 0) + 1;
    const [key, n] = Object.entries(count).sort((a, b) => b[1] - a[1])[0] || [];
    atUsual = (s) => n >= 2 && spot(s) === key;
    usual = n >= 2 ? [all.find(atUsual)] : [];
  }
  const ref = t.cur || t.next;
  const verified = ref
    ? `<span class="src">${esc(seenLine(t, ref))}${t.dist != null ? ` · ${fmtMi(t.dist)} mi away` : ""}${safeUrl(ref.sourceUrl) && !/\.ics/i.test(ref.sourceUrl) ? ` · <a href="${esc(ref.sourceUrl)}" target="_blank" rel="noopener">check it</a>` : ""}</span>`
    : `<span class="src">From their website${t.dist != null ? ` · ${fmtMi(t.dist)} mi away` : ""}</span>`;
  const routeBtn = routeSpots(t) <= 1 ? "" : desktop.matches ? `<button class="btn small" type="button" data-route aria-pressed="${state.route}">${state.route ? "Hide on map" : "Show on map"}</button>` : `<button class="btn small" type="button" data-trip="${esc(t.id)}">See on map</button>`;
  const blocks = [];
  if (t.cur && !atUsual(t.cur)) blocks.push(`<div class="where-now">${placeLines(t.cur, `Currently parked at ${esc(t.cur.place)}`)}VERIFIED</div>${mini}`);
  if (usual.length) {
    const here = all.filter(atUsual);
    const one = usual.length === 1;
    blocks.push(`<div class="${blocks.length ? "d-section " : ""}where-now">${one ? placeLines(usual[0], "Usual location", false) + (usual[0].hours ? `<span class="addr">${esc(usual[0].hours)}</span>` : "")
      : `<h2>Locations</h2><ul class="locs">${usual.map((u) => `<li>${u.place ? `<b>${esc(u.place)}</b>` : ""}${u.address ? `<span class="addr">${esc(u.place ? stripPlace(u) : u.address)}</span>` : ""}${u.hours ? `<span class="addr">${esc(u.hours)}</span>` : ""}</li>`).join("")}</ul>`}VERIFIED</div>${blocks.length ? "" : mini}
      ${here.length ? `<div class="stops">${stopRows(here, usual.length > 1)}</div>` : ""}`);
  }
  const others = all.filter((s) => !atUsual(s) && s !== t.cur);
  if (others.length) blocks.push(`<div class="d-section"><div class="sec-head"><h2>${usual.length ? "Special stops" : "Upcoming stops"}</h2>${routeBtn}</div>${blocks.length ? "" : "VERIFIED"}<div class="stops">${stopRows(others, true)}</div></div>${blocks.length ? "" : mini}`);
  else if (usual.length && ref) blocks.push('<p class="more">No other stops posted.</p>');
  return blocks.map((b, i) => b.replace("VERIFIED", i === 0 ? verified : "")).join("");
}
function renderDetail(t) {
  const el = $("#detail");
  if (mini) { mini.remove(); mini = null; }
  if (!t) { el.hidden = true; el.innerHTML = ""; return; }
  const photos = photosOf(t).filter((p) => p.s > -2).slice(0, 13);
  const target = t.cur || t.next || (t.usualSpots || []).find((u) => u.address || u.place);
  const dirUrl = target ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(target.lat != null ? `${target.lat},${target.lon}` : target.address || target.place)}` : "";
  const saved = Boolean(state.follows[t.id]);
  const stops = [...(t.cur ? [t.cur] : []), ...t.upcoming].slice(0, 14);
  const menu = t.menu || [];
  const vegan = t.vegan || menu.some((m) => m.vegan), gf = t.glutenFree || menu.some((m) => m.glutenFree);
  const picks = [...menu].filter((m) => m.popular || safeUrl(m.image)).sort((a, b) => Number(Boolean(safeUrl(b.image))) - Number(Boolean(safeUrl(a.image))) || Number(Boolean(b.popular)) - Number(Boolean(a.popular))).slice(0, 6);
  const sections = [...new Set(menu.map((m) => m.section || ""))];
  const links = [
    ["Instagram", t.socials?.instagram, "instagram"], ["Facebook", t.socials?.facebook, "facebook"], ["Yelp", t.socials?.yelp, "yelp"],
    ["Google Maps", `https://www.google.com/maps/search/${encodeURIComponent(t.name + " food truck Seattle")}`, "googlemaps"],
  ].filter(([, u]) => safeUrl(u));

  el.innerHTML = `
    <div class="d-top">
      <button type="button" data-close aria-label="Close">${icon(desktop.matches ? "back" : "x")}</button>
      <button type="button" class="save" data-save="${esc(t.id)}" aria-pressed="${saved}" aria-label="${saved ? "Unsave" : "Save"} ${esc(t.name)}">${icon("save")}</button>
    </div>
    ${photos.length ? `<div class="gallery${photos.length < 3 ? " few" : ""}">${photos.map((p) => `<img src="${esc(p.url)}" alt="${esc(p.caption && p.caption.length > 3 && !/^https?:|\.(jpe?g|png|webp)/i.test(p.caption) ? p.caption : `Photo from ${t.name}`)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join("")}</div>${photos.some((p) => / on Google$/.test(p.caption || "")) ? `<p class="g-credit">Some photos from Google${(() => { const by = [...new Set(photos.filter((p) => / on Google$/.test(p.caption || "")).map((p) => (p.caption || "").match(/^Photo by (.+) on Google$/)?.[1]).filter(Boolean))]; return by.length ? `, by ${esc(by.join(", "))}` : ""; })()}</p>` : ""}`
      : `<div class="d-hero-icon"><img src="${catIcon(t.cat[2])}" alt=""></div>`}
    <div class="d-body">
      <div class="d-title">
        <h1>${esc(t.name)}</h1>
        <div class="cuisine">${esc((t.cuisines || []).join(" · ") || "Food truck")}</div>
        ${t.rating ? `<a class="rating" href="${esc(safeUrl(t.ratingSource) || "#")}" target="_blank" rel="noopener">${stars(t.rating)}<b>${t.rating.toFixed(1)}</b><span>${t.reviews ?? "?"} reviews on ${ratingFrom(t.ratingSource)}</span></a>` : ""}
        <div class="when-now">${whenHtml(t)}</div>
        <div class="facts">
          ${priceText(t) ? `<span class="fact"><span class="caps muted">Price</span>${esc(priceText(t))}</span>` : ""}
          ${vegan ? '<span class="fact diet">Vegan options</span>' : ""}
          ${gf ? '<span class="fact diet">Gluten-free options</span>' : ""}
        </div>
      </div>
      <div class="d-actions">
        ${dirUrl ? `<a class="btn primary" href="${esc(dirUrl)}" target="_blank" rel="noopener">${icon("nav")}Directions</a>` : ""}
        ${safeUrl(t.website) ? `<a class="btn" href="${esc(t.website)}" target="_blank" rel="noopener">${icon("globe")}Website</a>` : ""}
        ${t.phone ? `<a class="btn" href="tel:${esc(t.phone.replace(/[^\d+]/g, ""))}">${icon("phone")}Call</a>` : ""}
      </div>
      ${target ? placesHtml(t, stops, target.lat != null && !desktop.matches ? `<a class="mini" href="${esc(dirUrl)}" target="_blank" rel="noopener" aria-label="Directions to ${esc(target.place || target.address)}"><div id="mini"></div></a>` : "")
      : `<div class="card empty-card"><span class="place">No upcoming stops posted</span><span class="addr">${esc(t.name)} hasn't shared a schedule we can read. Their ${links.length ? links.map(([n]) => n).slice(0, 2).join(" or ") : "website"} usually says where they'll be.</span></div>`}
      ${picks.length ? `<div class="d-section"><h2>${picks.some((m) => m.popular) ? `Popular${popNote(menu) ? tip(popNote(menu)) : ""}` : "Highlights"}</h2><div class="picks">${picks.map((m) => `
        <div class="pick">${safeUrl(m.image) ? `<img src="${esc(m.image)}" alt="${esc(m.item)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'pick-ph'}))">` : `<span class="pick-ph"><img src="${catIcon(t.cat[2])}" alt=""></span>`}<span class="pick-name">${esc(m.item)}</span><span class="caps">${esc(money(m.price)) || "&nbsp;"}</span></div>`).join("")}</div></div>` : ""}
      ${menu.length ? `<div class="d-section"><h2>Menu <span class="count">${menu.length} items</span></h2>${(() => {
        const block = (items) => sections.map((sec) => { const rows = items.filter((m) => (m.section || "") === sec); return rows.length ? `${sec && sections.length > 1 ? `<div class="caps menu-sec">${esc(sec)}</div>` : ""}${rows.map(menuRow).join("")}` : ""; }).join("");
        return menu.length > 10 ? `${block(menu.slice(0, 8))}<details class="more-menu"><summary class="btn small">Show all ${menu.length} items</summary>${block(menu.slice(8))}</details>` : block(menu);
      })()}${menu.some((m) => m.price) ? "" : '<p class="more">Prices aren\'t posted for this menu.</p>'}</div>` : `<div class="d-section"><h2>Menu</h2><p class="more">We haven't found a menu for ${esc(t.name)} yet${safeUrl(t.website) ? `. Their <a href="${esc(t.website)}" target="_blank" rel="noopener">website</a> may have one` : ""}.</p></div>`}
      ${(() => {
        const c = t.catering || {}, cf = confirmed(t);
        const contact = [
          safeUrl(c.url) ? `<a class="btn small" href="${esc(c.url)}" target="_blank" rel="noopener">${icon("ext")}Request form</a>` : "",
          c.email ? `<a class="btn small" href="mailto:${esc(c.email)}">${icon("mail")}${esc(c.email)}</a>` : "",
          c.phone ? `<a class="btn small" href="tel:${esc(c.phone.replace(/[^\d+]/g, ""))}">${icon("phone")}${esc(c.phone)}</a>` : "",
        ].filter(Boolean);
        if (c.offered && !contact.length && t.email) contact.push(`<a class="btn small" href="mailto:${esc(t.email)}">${icon("mail")}${esc(t.email)}</a>`);
        return `<div class="d-section"><h2>Good to know</h2><dl class="info">
          ${priceText(t) ? "" : '<div><dt>Price</dt><dd><span class="muted">Not listed</span></dd></div>'}
          <div><dt>Diet</dt><dd>${[vegan && "Vegan options", gf && "Gluten-free options"].filter(Boolean).join(" · ") || '<span class="muted">No vegan or gluten-free options listed</span>'}</dd></div>
          <div><dt>Payment</dt><dd>${(t.payments || []).length ? esc(t.payments.join(", ")) : '<span class="muted">Not listed</span>'}</dd></div>
          <div><dt>Catering</dt><dd>${c.offered ? `Yes, they cater and book events${contact.length ? `<span class="links">${contact.join("")}</span>` : ""}` : '<span class="muted">Not listed</span>'}</dd></div>
          <div><dt>Last confirmed</dt><dd>${cf.sched ? `Schedule ${fmtDay(cf.sched)} <span class="muted">(${ago(cf.sched)})</span>` : '<span class="muted">No schedule source yet</span>'}${cf.facts ? `<br>Details ${fmtDay(cf.facts)} <span class="muted">(${ago(cf.facts)})</span>` : ""}</dd></div>
        </dl></div>`;
      })()}
      ${t.description ? `<div class="d-section"><h2>About</h2><p class="about">${esc(t.description)}</p></div>` : ""}
      ${links.length ? `<div class="d-section"><h2>Find them online</h2><div class="social-links">${links.map(([n, u, ic]) => `<a class="social" href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}" title="${n}"><img src="/icons/social/${ic}.svg" alt=""></a>`).join("")}</div></div>` : ""}
      <details class="sources"><summary>Where this info came from ${icon("chev")}</summary>
        ${(t.sources || []).map((s) => `<div class="src-row"><span>${safeUrl(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.src)}</a>` : esc(s.src)} · ${esc(s.field)}</span><span class="muted">${ago(s.when)}</span></div>`).join("")}
      </details>
    </div>`;
  el.hidden = false;

  const box = $("#mini");
  if (box) {
    mini = L.map(box, { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, tap: false });
    mini.attributionControl.setPrefix(false);
    tiles(mini, true);
    L.marker([target.lat, target.lon], { icon: L.divIcon({ className: "", iconSize: [0, 0], html: pinHtml(t, "sel") }), interactive: false, zIndexOffset: 1000 }).addTo(mini);
    mini.setView([target.lat, target.lon], 15);
    setTimeout(() => mini?.invalidateSize(), 0);
  }
  // Live Google lookups are off for the demo: ratings are a static snapshot (scripts/snapshot-google-ratings.js).
  // if (t.googlePlaceId) googleExtras(t, el);
}

// Google's terms: rating and photos are fetched live, never stored, and shown with credit.
async function googleExtras(t, el) {
  const g = await fetch(`/api/google/${encodeURIComponent(t.id)}`).then((r) => r.json()).catch(() => ({}));
  if (!el.querySelector(`[data-save="${CSS.escape(t.id)}"]`)) return; // user moved on
  if (g.rating) {
    el.querySelector(".d-title .rating")?.remove();
    el.querySelector(".d-title .when-now").insertAdjacentHTML("beforebegin",
      `<a class="rating" href="${esc(safeUrl(g.url) || "#")}" target="_blank" rel="noopener">${stars(g.rating)}<b>${g.rating.toFixed(1)}</b><span>${g.reviews ?? "?"} reviews on Google</span></a>`);
  }
  // The server only sends photos when the truck has no food photos of its own; put them first.
  const spot = el.querySelector(".d-hero-icon") || el.querySelector(".gallery");
  if (g.photos?.length && spot) {
    const by = [...new Map(g.photos.flatMap((p) => p.by || []).map((a) => [a.name, a])).values()];
    const own = spot.classList.contains("gallery") ? spot.innerHTML : "";
    spot.outerHTML = `<div class="gallery${own ? "" : " few"}">${g.photos.map((p) => `<img src="${esc(p.url)}" alt="Photo of ${esc(t.name)} from Google" referrerpolicy="no-referrer" onerror="this.remove()">`).join("")}${own}</div>
      <p class="g-credit">Photos from Google${by.length ? ` by ${by.map((a) => safeUrl(a.uri) ? `<a href="${esc(a.uri)}" target="_blank" rel="noopener">${esc(a.name)}</a>` : esc(a.name)).join(", ")}` : ""}</p>`;
  }
}

// ---------- render ----------
function render() {
  if (!state.trucks) { $("#list").innerHTML = skeleton(); return; }
  const all = state.trucks.map(decorate);
  const tripT = state.trip && !desktop.matches && state.view === "explore" && all.find((t) => t.id === state.trip);
  document.body.classList.toggle("trip", Boolean(tripT));
  if (tripT) renderTrip(tripT);
  else if (state.view === "explore") renderExplore(all);
  if (state.view === "today") renderToday(all);
  if (state.view === "saved") renderSaved(all);
  if (state.view === "profile") drawMap(all.filter((t) => t.today));
  const selT = state.sel && all.find((t) => t.id === state.sel);
  if (selT && !pins.some((p) => p.sel)) drawMap([selT]);
  renderDetail(selT);
  const routePts = selT && state.route && desktop.matches && routeSpots(selT) > 1 ? drawRoute(routeLayer, selT) : tripT ? [] : (routeLayer.clearLayers(), []);
  if (selT && desktop.matches && selT.id !== lastRouted) {
    map.invalidateSize();
    if (routePts.length > 1) map.fitBounds(L.latLngBounds(routePts).pad(0.2), { maxZoom: 15 });
    else if (selT.loc) map.flyTo([selT.loc.lat, selT.loc.lon], Math.max(map.getZoom(), 14), { duration: 0.5 });
    lastRouted = selT.id;
  }
  if (!selT) lastRouted = null;
  const b = base();
  $("#loc-label").textContent = state.place ? state.place.label : state.here ? "Near you" : b ? `Near ${state.profile.workLoc ? "Work" : "Home"}` : "Seattle";
  $("#sbtn-lbl").textContent = state.q ? `“${state.q}”` : "Search trucks or food";
  $("#where-lbl").textContent = state.radius ? `${placeName()} · ${state.radius} mi` : placeName();
  $("#when-lbl").textContent = whenLabel();
}

// ---------- routing ----------
let lastList = "#explore", fromList = false, lastRouted = null;
function route() {
  const [tab, id] = (location.hash.slice(1) || "explore").split("/");
  if (tab === "truck" && id) {
    fromList = !state.sel && Boolean(state.trucks);
    state.sel = decodeURIComponent(id);
  } else {
    state.sel = null;
    state.view = ["explore", "today", "saved", "profile"].includes(tab) ? tab : "explore";
    lastList = `#${state.view}`;
  }
  document.body.dataset.view = state.view;
  for (const v of ["explore", "today", "saved", "profile"]) $(`#view-${v}`).hidden = v !== state.view;
  document.querySelectorAll("[data-tab]").forEach((a) => {
    const on = a.dataset.tab === state.view;
    a.classList.toggle("active", on);
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  render();
  layoutSheet();
  fitOnce();
  if (state.sel) {
    $("#detail").scrollTop = 0;
    const t = state.trucks && decorate(state.trucks.find((x) => x.id === state.sel) || {});
  }
}
function openTruck(id) { location.hash = `#truck/${encodeURIComponent(id)}`; }
function closeTruck() {
  if (fromList) history.back(); else location.hash = lastList;
}
window.addEventListener("hashchange", route);

// ---------- phone bottom sheet ----------
const sheet = $("#sheet");
let snaps = [0, 0, 0], snap = 1, titleH = 83;
function layoutSheet() {
  if (desktop.matches) { setTimeout(() => map.invalidateSize(), 0); return; }
  const explore = state.view === "explore", head = $(".filters").getBoundingClientRect().bottom + 8;
  const top = explore ? 0 : $(".top").getBoundingClientRect().bottom + 8;
  document.documentElement.style.setProperty("--sheet-top", `${Math.round(top)}px`);
  document.documentElement.style.setProperty("--head-h", `${Math.round(head)}px`);
  const h = innerHeight - top - $(".tabbar").offsetHeight;
  // full: covers the map; middle: 1.5 trucks; low: just the title line
  // low stop shows exactly the handle and the title line, nothing of the row below
  // measured only when the sheet isn't full: full pads the handle by the header height and would push the low stop up to the middle
  if (!document.body.classList.contains("sheet-full") && $("#grab").offsetHeight && $("#view-explore .sheet-head")?.offsetHeight) titleH = $("#grab").offsetHeight + $("#view-explore .sheet-head").offsetHeight + 2;
  const row = $("#list .row")?.offsetHeight || 108, title = titleH;
  snaps = [0, Math.max(0, Math.round(h - title - 34 - row * 1.5)), Math.max(0, Math.round(h - title))];
  setY(snaps[snap]);
  setTimeout(() => map.invalidateSize(), 0);
}
function setY(y) {
  document.documentElement.style.setProperty("--y", `${y}px`);
  document.body.classList.toggle("sheet-full", !desktop.matches && state.view === "explore" && y < 8);
  $("#handle").setAttribute("aria-label", snap === 0 ? "Collapse list" : "Expand list");
}
// Drag from the handle or the title line. A flick moves one stop that way (a hard one goes all the way);
// a slow drag lands on the nearest stop.
let drag = null;
const dragZone = (e) => e.target.closest("#grab, #view-explore .sheet-head");
sheet.addEventListener("pointerdown", (e) => {
  if (desktop.matches || state.view !== "explore" || !dragZone(e) || e.button > 0) return;
  drag = { y0: e.clientY, from: snaps[snap], moved: false, pts: [[e.timeStamp, e.clientY]] };
  sheet.classList.add("dragging");
  sheet.setPointerCapture(e.pointerId);
});
sheet.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dy = e.clientY - drag.y0;
  if (Math.abs(dy) > 4) drag.moved = true;
  drag.pts.push([e.timeStamp, e.clientY]);
  if (drag.pts.length > 6) drag.pts.shift();
  setY(Math.min(snaps[2], Math.max(0, drag.from + dy)));
});
const endDrag = (e) => {
  if (!drag) return;
  sheet.classList.remove("dragging");
  const y = Math.min(snaps[2], Math.max(0, drag.from + e.clientY - drag.y0));
  const [t0, y0] = drag.pts.find((p) => e.timeStamp - p[0] < 120) || drag.pts[0];
  const v = e.timeStamp > t0 ? (e.clientY - y0) / (e.timeStamp - t0) : 0; // px/ms, + is down
  if (!drag.moved) snap = snap === 0 ? 2 : snap - 1; // tap: low → middle → full → low
  else if (Math.abs(v) > 1.5) snap = v < 0 ? 0 : 2;
  else if (Math.abs(v) > 0.3) { const i = v < 0 ? snaps.findLastIndex((s) => s < y - 4) : snaps.findIndex((s) => s > y + 4); snap = i < 0 ? (v < 0 ? 0 : 2) : i; }
  else snap = snaps.reduce((best, s, i) => (Math.abs(s - y) < Math.abs(snaps[best] - y) ? i : best), 0);
  drag = null;
  setY(snaps[snap]);
};
sheet.addEventListener("pointerup", endDrag);
sheet.addEventListener("pointercancel", endDrag);
addEventListener("resize", layoutSheet);
// A mouse wheel scrolls the category row sideways on desktop.
$("#cats").addEventListener("wheel", (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.currentTarget.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
desktop.addEventListener("change", route);

// ---------- events ----------
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-spot-close]")) return closeSpot();
  const pn = e.target.closest(".pane");
  if (pn && (e.target === pn || e.target.closest("[data-pane-close]"))) return closePane(pn);
  if (pn && e.target.closest("[data-open]")) closePane(pn); // a truck picked in search
  const d = e.target.closest("[data-day]");
  if (d) { state.when = "week"; state.sub = d.dataset.day; state.until = 0; renderFilters(); render(); return; }
  const di = e.target.closest("[data-dist]");
  if (di) { setRadius(+di.dataset.dist); renderWhere(); return; }
  const pl = e.target.closest("[data-place]");
  if (pl) { pickPlace(pl.dataset.place); return; }
  const sc = e.target.closest("[data-sp-cat]");
  if (sc) { state.cat = sc.dataset.spCat; state.q = ""; $("#q").value = ""; closePane($("#search-pane")); renderFilters(); render(); return; }
  if (e.target.closest("[data-sp-q]")) { $("#sp-form").requestSubmit(); return; }
  if (e.target.closest("[data-sp-place]")) { lookIn($("#sq").value.trim()); return; }
  const sv = e.target.closest("[data-save]");
  if (sv) { e.stopPropagation(); return toggleSave(sv.dataset.save); }
  const c = e.target.closest("[data-cat]");
  if (c) { state.cat = c.dataset.cat; renderFilters(); render(); c.scrollIntoView?.({ inline: "nearest", block: "nearest" }); return; }
  const w = e.target.closest("[data-when]");
  if (w) { state.when = w.dataset.when; state.sub = ""; state.until = 0; renderFilters(); render(); return; }
  const sb = e.target.closest("[data-sub]");
  if (sb) { state.sub = state.sub === sb.dataset.sub ? "" : sb.dataset.sub; state.until = 0; renderFilters(); render(); return; }
  if (e.target.closest("[data-route]")) { state.route = !state.route; lastRouted = null; render(); return; }
  const tr = e.target.closest("[data-trip]");
  if (tr) { tripView = tripView || [map.getCenter(), map.getZoom()]; closeSpot(); state.trip = tr.dataset.trip; state.tripStop = 0; tripDrawn = ""; if (state.sel) closeTruck(); render(); return; }
  if (e.target.closest("[data-trip-back]")) return closeTrip();
  const ts = e.target.closest("[data-trip-stop]");
  if (ts) { state.tripStop = +ts.dataset.tripStop; render(); return; }
  if (e.target.closest("[data-clear]")) { state.q = ""; $("#q").value = ""; $("#sq").value = ""; render(); return; }
  if (e.target.closest("[data-close]")) return closeTruck();
  const o = e.target.closest("[data-open]");
  if (o) openTruck(o.dataset.open);
});
document.addEventListener("keydown", (e) => {
  const pane = document.querySelector(".pane:not([hidden])");
  if (e.key === "Escape" && pane) return closePane(pane);
  if (e.key === "Escape" && spotOpen) return closeSpot();
  if (e.key === "Escape" && state.sel) closeTruck();
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".row[data-open]")) { e.preventDefault(); e.target.click(); }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "until") { state.until = +e.target.value; render(); }
  if (e.target.name === "when") setWhen(e.target.value);
});

// ---------- phone: search, when and where panes ----------
function openPane(id) {
  const p = $(id);
  p.classList.remove("closing");
  p.hidden = false;
  // Search opens the keyboard; the menus just take focus, so a phone keyboard doesn't cover them.
  const f = p.querySelector("#sq") || p.querySelector("h2");
  if (f.tagName === "H2") f.setAttribute("tabindex", "-1");
  f.focus({ preventScroll: true });
}
function closePane(p) {
  if (p.hidden || p.classList.contains("closing")) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { p.hidden = true; return; }
  p.classList.add("closing");
  const done = (e) => { if (e.target !== p) return; p.removeEventListener("animationend", done); p.hidden = true; p.classList.remove("closing"); };
  p.addEventListener("animationend", done);
}
$("#when-btn").onclick = () => { renderWhere(); openPane("#when-pane"); };
$("#sbtn").onclick = () => { $("#sq").value = state.q; renderSearch(); openPane("#search-pane"); };

function renderWhere() {
  const opt = (v, label, on) => `<button type="button" class="opt" data-place="${v}"><span>${label}</span>${on ? '<b aria-label="Selected">✓</b>' : ""}</button>`;
  $("#where-list").innerHTML = [
    opt("me", `${icon("nav")}Use my location`, !state.place && state.here),
    state.profile.homeLoc ? opt("home", "Home", state.place?.label === "Home") : "",
    state.profile.workLoc ? opt("work", "Work", state.place?.label === "Work") : "",
    ...state.recent.map((r, i) => opt(`r${i}`, esc(r.label), state.place?.label === r.label)),
  ].join("");
  $("#where-dist").innerHTML = [1, 3, 5, 10, 0].map((n) => `<button type="button" class="chip" data-dist="${n}" aria-pressed="${state.radius === n}">${n ? `${n} mi` : "Any"}</button>`).join("");
}
function setPlace(p) {
  state.place = p;
  render();
  if (p) map.fitBounds(radiusRing ? radiusRing.getBounds() : L.latLng(p.lat, p.lon).toBounds(2500), { ...pads(), maxZoom: 15 });
}
// The part of the map you can actually see: on a phone the search bar and the list cover some of it.
function pads() {
  if (desktop.matches) return { padding: [16, 16] };
  const covered = Math.max(0, innerHeight - 64 - sheet.getBoundingClientRect().top);
  return { paddingTopLeft: [16, $(".filters").getBoundingClientRect().bottom + 8], paddingBottomRight: [16, covered + 16] };
}
function pickPlace(v) {
  if (v === "me") { state.place = null; locate(() => { map.setView([state.here.lat, state.here.lon], 13); renderWhere(); }); }
  else setPlace(v === "home" ? { label: "Home", ...state.profile.homeLoc } : v === "work" ? { label: "Work", ...state.profile.workLoc } : state.recent[+v.slice(1)]);
  renderWhere();
}
// A typed neighborhood or address: find it, remember it, and look there.
async function lookIn(q) {
  if (!q) return;
  const msg = $("#where-msg");
  msg.textContent = "Finding it on the map…";
  const g = await geocode(q.includes("Seattle") || /\d/.test(q) ? q : `${q}, Seattle`);
  if (!g.lat) { msg.textContent = `Couldn't find “${q}”. Try a fuller address.`; return; }
  msg.textContent = "";
  const p = { label: q.replace(/^./, (c) => c.toUpperCase()), lat: g.lat, lon: g.lon };
  state.recent = [p, ...state.recent.filter((r) => r.label.toLowerCase() !== p.label.toLowerCase())].slice(0, 3);
  store.set("recent", state.recent);
  setPlace(p);
  closePane($("#search-pane"));
  renderWhere();
}
$("#where-form").onsubmit = (e) => { e.preventDefault(); lookIn($("#where-q").value.trim()); $("#where-q").value = ""; };

// Search finds food and trucks; a place only when you ask for it ("Look in Ballard").
function renderSearch() {
  const q = $("#sq").value.trim().toLowerCase();
  $("#sp-ctx").textContent = `${placeName()} · ${state.radius ? `${state.radius} mi` : "any distance"} · ${whenLabel()}`;
  if (!q) { $("#sp-results").innerHTML = '<p class="sp-hint">Try tacos, a truck name like Paparepas, or a dish.</p>'; return; }
  const all = (state.trucks || []).map(decorate);
  const hay = (t) => [t.name, ...(t.cuisines || []), ...(t.menu || []).map((m) => m.item)].join(" ").toLowerCase();
  const hits = all.filter((t) => hay(t).includes(q)).sort(byRank);
  const foods = CATS.slice(1).filter((c) => c[1].toLowerCase().includes(q) || c[3].test(q));
  const row = (attrs, img, title, sub) => `<button type="button" class="sp-row" ${attrs}><span class="sp-ic">${img}</span><span><b>${title}</b><small>${sub}</small></span></button>`;
  const img = (f) => `<img src="${catIcon(f)}" alt="">`;
  let html = "";
  if (foods.length || hits.length) {
    html += '<h3 class="sp-sec">Food</h3>';
    html += foods.map((c) => { const n = all.filter((t) => inCat(t, c)).length; return row(`data-sp-cat="${c[0]}"`, img(c[2]), c[1], `${n} ${n === 1 ? "truck" : "trucks"}`); }).join("");
    if (hits.length) html += row("data-sp-q", img("truck"), `Everything with “${esc(q)}”`, `${hits.length} ${hits.length === 1 ? "truck" : "trucks"}`);
  }
  if (hits.length) html += '<h3 class="sp-sec">Trucks</h3>' + hits.slice(0, 8).map((t) => row(`data-open="${esc(t.id)}"`, img(t.cat[2]), esc(t.name), esc(`${(t.cuisines || []).slice(0, 2).join(", ") || "Food truck"} · ${t.status}`))).join("");
  html += '<h3 class="sp-sec">Places</h3>' + row("data-sp-place", icon("pin"), `Look in “${esc(q)}”`, "Show trucks near this place instead");
  $("#sp-results").innerHTML = html;
}
$("#sq").addEventListener("input", renderSearch);
$("#sp-form").onsubmit = (e) => {
  e.preventDefault();
  state.q = $("#sq").value.trim();
  $("#q").value = state.q;
  closePane($("#search-pane"));
  if (state.view !== "explore") location.hash = "#explore"; else render();
};
$("#q").addEventListener("input", (e) => {
  state.q = e.target.value;
  if (state.view !== "explore") location.hash = "#explore"; else render();
});

function toggleSave(id) {
  state.follows[id] = !state.follows[id];
  store.set("follows", state.follows);
  render();
}

function locate(then = () => map.setView([state.here.lat, state.here.lon], 13)) {
  const label = $("#loc-label");
  if (!navigator.geolocation) { label.textContent = "Location unavailable"; return; }
  label.textContent = "Finding you…";
  navigator.geolocation.getCurrentPosition(
    (pos) => { state.here = { lat: pos.coords.latitude, lon: pos.coords.longitude }; render(); then(); },
    () => { label.textContent = "Location off"; state.radius = 0; $("#radius").value = "0"; $("#near-btn").setAttribute("aria-pressed", "false"); setTimeout(render, 2500); },
    { timeout: 10000 });
}
$("#loc-chip").onclick = () => locate();
// Near me: find the person, then show trucks within the chosen distance and frame that circle.
function setRadius(mi) {
  state.radius = mi;
  $("#radius").value = String(mi);
  $("#near-btn").setAttribute("aria-pressed", String(mi > 0));
  const frame = () => { render(); if (radiusRing) map.fitBounds(radiusRing.getBounds(), pads()); };
  if (mi && !state.here && !state.place) locate(frame); else frame();
}
$("#near-btn").onclick = () => setRadius(state.radius ? 0 : 3);
$("#radius").onchange = (e) => setRadius(+e.target.value);
// Show the person's dot without asking again if they already allowed location.
navigator.permissions?.query({ name: "geolocation" }).then((p) => { if (p.state === "granted") locate(() => {}); }).catch(() => {});

// ---------- profile ----------
const pf = $("#profile-form");
for (const k of ["home", "work"]) if (state.profile[k]) pf[k].value = state.profile[k];
pf.onsubmit = async (e) => {
  e.preventDefault();
  const msg = $("#profile-msg");
  msg.textContent = "Finding your places on the map…";
  const p = { ...state.profile, home: pf.home.value.trim(), work: pf.work.value.trim() };
  const [h, w] = await Promise.all([geocode(p.home), geocode(p.work)]);
  p.homeLoc = h.lat ? h : null;
  p.workLoc = w.lat ? w : null;
  state.profile = p;
  store.set("profile", p);
  const missing = [p.home && !p.homeLoc ? "Home" : "", p.work && !p.workLoc ? "Work" : ""].filter(Boolean);
  msg.textContent = missing.length ? `Saved, but we couldn't find ${missing.join(" and ")} on the map. Try a fuller address.` : "Saved. Distances now start from here.";
  render();
};

// ---------- start ----------
renderFilters();
route();
state.trucks = await fetch("/api/trucks").then((r) => r.json()).catch(() => []);
renderFilters();
route();
setInterval(render, 60_000); // keep "open now" honest

// Tooltips render in one floating box on <body>, so scrolling panels never clip them.
const tipBox = Object.assign(document.createElement("div"), { className: "tipbox", hidden: true });
tipBox.setAttribute("role", "tooltip");
document.body.append(tipBox);
function showTip(b) {
  tipBox.textContent = b.dataset.tip;
  tipBox.hidden = false;
  const r = b.getBoundingClientRect(), w = tipBox.offsetWidth, h = tipBox.offsetHeight;
  tipBox.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
  tipBox.style.top = `${r.top - h - 8 < 8 ? r.bottom + 8 : r.top - h - 8}px`;
}
const tipAt = (e) => e.target.closest?.(".tip");
document.addEventListener("mouseover", (e) => (tipAt(e) ? showTip(tipAt(e)) : (tipBox.hidden = true)));
document.addEventListener("focusin", (e) => tipAt(e) && showTip(tipAt(e)));
document.addEventListener("focusout", () => (tipBox.hidden = true));
document.addEventListener("click", (e) => { if (tipAt(e)) { e.preventDefault(); showTip(tipAt(e)); } }, true);
addEventListener("scroll", () => (tipBox.hidden = true), true);
