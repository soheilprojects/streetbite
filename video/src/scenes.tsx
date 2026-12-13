import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig, spring } from "remotion";
import {
  A, Backdrop, Browser, C, Chip, ClaudeMark, Crop, PinMark, RiseText, TavilyMark, TruckLogo,
  boxes, clamp, ease, fadeIn, grotesk, inter, kf, serif, useSpring, wf, sceneFrames,
} from "./lib";
import domains from "./domains.json";

const center = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const Label: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = C.ink }) => (
  <div style={{ position: "absolute", top: -22, left: 18, background: color, color: "#fff", fontFamily: inter, fontWeight: 600, fontSize: 18,
    padding: "7px 14px", borderRadius: 999, boxShadow: "0 6px 16px rgba(0,0,0,.18)", zIndex: 2 }}>{children}</div>
);

// ---------- 1. The problem ----------
const Card: React.FC<{ t: number; x: number; y: number; rot: number; from: [number, number]; gather: number; children: React.ReactNode }> = ({ t, x, y, rot, from, gather, children }) => {
  const f = useCurrentFrame();
  const p = useSpring(t, 15, 0.8);
  const g = interpolate(f, [gather, gather + 30], [0, 1], { ...clamp, easing: ease });
  const gx = x + (960 - x) * 0.42 * g, gy = y + (560 - y) * 0.42 * g;
  const bob = Math.sin((f + t) / 28) * 6;
  if (f < t) return null;
  return (
    <div style={{ position: "absolute", left: gx + from[0] * (1 - p), top: gy + from[1] * (1 - p) + bob, transform: `translate(-50%,-50%) rotate(${rot * (1 + g)}deg) scale(${1 - g * 0.22})`,
      filter: `blur(${g * 3}px)`, opacity: 1 - g * 0.45 }}>
      {children}
    </div>
  );
};
const paper: React.CSSProperties = { background: "#fff", borderRadius: 18, boxShadow: "0 30px 60px -18px rgba(20,22,26,.35), 0 0 0 1px rgba(20,22,26,.06)", position: "relative" };

export const S1: React.FC = () => {
  const f = useCurrentFrame();
  const tWeb = wf(1, "website"), tIg = wf(1, "instagram"), tCal = wf(1, "calendar"), tPhoto = wf(1, "photo"), tFind = wf(1, "finding");
  const photoOut = fadeIn(f, tWeb - 14, 16);
  const week = [["Sat 12", "Stoup Brewery · Ballard", "1–7:30 PM"], ["Tue 15", "Skyline · Bellevue", ""], ["Thu 17", "South Lake Union", "11 AM–2 PM"], ["Fri 18", "Downtown Seattle", ""], ["Fri 18", "Hellbent · Lake City", ""]];
  return (
    <AbsoluteFill>
      <Backdrop />
      <Card t={tWeb} x={520} y={330} rot={-4} from={[-1100, 0]} gather={tFind}>
        <div style={{ ...paper, width: 760, padding: 10 }}><Label>Truck website</Label>
          <Crop src="site_wyam" x={0} y={260} w={1600} h={640} width={740} style={{ borderRadius: 10 }} /></div>
      </Card>
      <Card t={tIg} x={1430} y={330} rot={5} from={[1000, -100]} gather={tFind}>
        <div style={{ ...paper, width: 430, padding: 0, overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", fontFamily: inter, fontWeight: 600, fontSize: 19 }}>
            <div style={{ width: 38, height: 38, borderRadius: 19, background: "linear-gradient(45deg,#F58529,#DD2A7B,#8134AF)" }} />whereyaatmatt</div>
          <Img src={staticFile("img/wyam_chef.webp")} style={{ width: 430, height: 300, objectFit: "cover", display: "block" }} />
          <div style={{ padding: "14px 16px", fontFamily: inter, fontSize: 18, color: C.ink2 }}>📍 Find us today, 11–2 at the Toy Drive!</div>
        </div>
      </Card>
      <Card t={tCal} x={540} y={790} rot={3} from={[-900, 500]} gather={tFind}>
        <div style={{ ...paper, width: 660, padding: "26px 24px 20px" }}><Label color="#1A73E8">Google Calendar</Label>
          <div style={{ fontFamily: inter, fontWeight: 700, fontSize: 22, marginBottom: 12 }}>Tat's Truck · this week</div>
          {week.map(([d, p, h], i) => (
            <div key={i} style={{ display: "flex", gap: 14, alignItems: "center", marginTop: 8, fontFamily: inter, fontSize: 18 }}>
              <div style={{ width: 70, color: C.muted, fontWeight: 600 }}>{d}</div>
              <div style={{ flex: 1, background: "#E8F0FE", color: "#174EA6", borderRadius: 8, padding: "7px 12px", fontWeight: 600, display: "flex", alignItems: "center", gap: 10 }}><span style={{ width: 9, height: 9, borderRadius: 5, background: "#1A73E8", flex: "none" }} />{p}{h ? <span style={{ fontWeight: 400 }}> · {h}</span> : null}</div>
            </div>
          ))}
        </div>
      </Card>
      <Card t={tPhoto} x={1400} y={800} rot={-3} from={[900, 500]} gather={tFind}>
        <div style={{ ...paper, width: 680, padding: 14, borderRadius: 8 }}><Label color={C.accent}>Schedule photo</Label>
          <Img src={staticFile("img/sched_freefood.jpg")} style={{ width: 652, display: "block" }} /></div>
      </Card>
      {/* Opening photo */}
      {photoOut < 1 ? (
        <AbsoluteFill style={{ opacity: 1 - photoOut }}>
          <Img src={staticFile("img/tats_truck.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${interpolate(f, [0, tWeb], [1.14, 1.0], clamp)})` }} />
          <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(10,11,14,.82) 0%, rgba(10,11,14,.45) 55%, rgba(10,11,14,.1) 100%)" }} />
          <div style={{ position: "absolute", left: 130, bottom: 190, width: 1100 }}>
            <RiseText text="Seattle has dozens of great food trucks." t={10} size={86} color="#fff" />
            <RiseText text="Every one posts its location somewhere different." t={wf(1, "every")} size={44} weight={500} font={inter} color="rgba(255,255,255,.86)" stagger={2} style={{ marginTop: 26 }} />
          </div>
        </AbsoluteFill>
      ) : null}
      {f >= tFind ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: C.ink, borderRadius: 28, padding: "34px 56px", opacity: fadeIn(f, tFind + 4, 12), boxShadow: "0 30px 80px rgba(0,0,0,.35)" }}>
            <RiseText text="Finding lunch means checking five places." t={tFind + 6} size={58} color="#fff" />
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- 2. One map ----------
export const S2: React.FC = () => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const enter = useSpring(0, 18, 0.9);
  const t0 = wf(2, "map");
  return (
    <AbsoluteFill>
      <Backdrop />
      <Browser shots={[{ t: 0, src: "map_nopins" }]} scale={0.8 + enter * 0.14} y={(1 - enter) * 60}
        cam={[{ t: 0, x: 930, y: 380, s: 1.0 }, { t: sceneFrames[1], x: 930, y: 360, s: 1.08 }]}>
        {boxes.pins.map((p, i) => {
          const t = t0 + i * 7;
          const d = spring({ frame: f - t, fps, config: { damping: 9, mass: 0.6, stiffness: 140 } });
          if (f < t) return null;
          return (
            <React.Fragment key={p.file}>
              <div style={{ position: "absolute", left: p.x + p.width / 2 - 26, top: p.y + p.height - 26, width: 52, height: 52, borderRadius: "50%",
                border: `3px solid ${C.accent}`, opacity: interpolate(f, [t + 6, t + 30], [0.8, 0], clamp), transform: `scale(${interpolate(f, [t + 6, t + 30], [0.2, 1.6], clamp)})` }} />
              <Img src={staticFile(`cap/pins/${p.file}`)} style={{ position: "absolute", left: p.x, top: p.y - (1 - d) * 90, width: p.width, height: p.height, opacity: Math.min(1, d * 2) }} />
            </React.Fragment>
          );
        })}
      </Browser>
      <Chip t={wf(2, "every")} x={150} y={58} color={C.accent} icon={<PinMark />} title="53 Seattle trucks" sub="Every stop, one map" />
    </AbsoluteFill>
  );
};

// ---------- 3. Paste a website ----------
export const S3: React.FC = () => {
  const f = useCurrentFrame();
  const tPaste = wf(3, "paste"), tTav = wf(3, "tavily"), tMenu = wf(3, "menu"), tClaude = wf(3, "claude"), tMoments = wf(3, "moments"), tMap = wf(3, "map");
  const url = "https://www.whereyaatmatt.com/";
  const typeStart = tPaste + 8, typeEnd = typeStart + 34;
  const shown = url.slice(0, Math.round(interpolate(f, [typeStart, typeEnd], [0, url.length], clamp)));
  const u = boxes.url, ok = center(boxes.owner), sub = center(boxes.submit);
  const clickCheck = typeEnd + 8, clickSubmit = Math.max(tTav, clickCheck + 10);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Browser
        shots={[{ t: 0, src: "owners_empty" }, { t: clickCheck + 2, src: "owners_filled", fade: 4 }, { t: clickSubmit + 3, src: "ingest_00" }, { t: tMenu, src: "ingest_01" },
          { t: Math.round((tMenu + tClaude) / 2), src: "ingest_02" }, { t: tClaude + 20, src: "ingest_03" }, { t: tMoments, src: "ingest_done" }, { t: tMap - 6, src: "detail", fade: 16 }]}
        cam={[{ t: 0, x: 640, y: 320, s: 1.5 }, { t: clickSubmit + 10, x: 640, y: 320, s: 1.5 }, { t: clickSubmit + 45, x: 640, y: 520, s: 1.5 },
          { t: tMap - 30, x: 640, y: 520, s: 1.5 }, { t: tMap + 4, x: 800, y: 450, s: 1.0 }, { t: sceneFrames[2], x: 760, y: 440, s: 1.05 }]}
        cursor={[{ t: tPaste - 14, x: 900, y: 560 }, { t: tPaste + 4, x: u.x + 260, y: u.y + 24 }, { t: clickCheck - 2, x: ok.x + 2, y: ok.y + 2 },
          { t: clickSubmit - 2, x: sub.x, y: sub.y + 4 }, { t: clickSubmit + 40, x: 1040, y: 760 }]}
        clicks={[tPaste + 6, clickCheck, clickSubmit]}>
        {f < clickCheck + 4 && f >= typeStart ? (
          <div style={{ position: "absolute", left: u.x + 13, top: u.y, height: u.h, display: "flex", alignItems: "center", fontFamily: inter, fontSize: 15, color: C.ink, background: "#fff", paddingRight: 4 }}>
            {shown}<span style={{ width: 1.5, height: 18, background: C.ink, marginLeft: 1, opacity: Math.floor(f / 8) % 2 ? 0 : 1 }} />
          </div>
        ) : null}
      </Browser>
      <Chip t={tTav} x={1330} y={210} color={C.tavily} icon={<TavilyMark />} title="Tavily Extract" sub="Reads the site, menu page & images" out={tMap - 10} />
      <Chip t={tClaude} x={1330} y={330} color={C.claude} icon={<ClaudeMark />} title="Claude" sub="Cuisine, dietary tags, menu items" out={tMap - 10} />
      <Chip t={tMoments} x={1330} y={450} color={C.teal} icon={<PinMark />} title="On the map" sub="Ingested in about 15 seconds" out={tMap - 10} />
    </AbsoluteFill>
  );
};

// ---------- 4. Schedules + wider web ----------
const Sweep: React.FC<{ t: number }> = ({ t }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [t + 6, t + 30], [-0.2, 1.1], clamp);
  if (f < t + 6 || f > t + 32) return null;
  return <div style={{ position: "absolute", inset: 0, borderRadius: 18, overflow: "hidden", pointerEvents: "none" }}>
    <div style={{ position: "absolute", top: 0, bottom: 0, left: `${p * 100}%`, width: "22%", background: "linear-gradient(90deg, transparent, rgba(47,91,255,.28), transparent)" }} /></div>;
};
const Slide: React.FC<{ t: number; out?: number; dx?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ t, out, dx = -40, style, children }) => {
  const f = useCurrentFrame();
  const p = useSpring(t, 16);
  const o = out ? fadeIn(f, out, 14) : 0;
  if (f < t) return null;
  return <div style={{ position: "absolute", opacity: p * (1 - o), transform: `translateX(${(1 - p) * dx + o * -80}px)`, ...style }}>{children}</div>;
};

export const S4: React.FC = () => {
  const f = useCurrentFrame();
  const tCal = wf(4, "calendars"), tEv = wf(4, "event"), tPh = wf(4, "photographed"), tCl = wf(4, "claude"), tThen = wf(4, "then"),
    tRev = wf(4, "reviews"), tSoc = wf(4, "socials"), tPhotos = wf(4, "photos"), tFull = wf(4, "full");
  const stops = [
    ["Sat 12/12", "11 AM – 2 PM", "Mule Equipment Toy Drive", "Where Ya At Matt", "Website event list"],
    ["Sun 12/13", "5 – 8 PM", "Ridgecrest Public House", "Where Ya At Matt", "Website event list"],
    ["Sat 12/12", "Noon – 9 PM", "Thai-U-Up, Burien", "Thai-U-Up", "Google Calendar"],
    ["Sat 12/12", "1 – 7:30 PM", "Stoup Brewery, Ballard", "Tat's Truck", "Google Calendar"],
  ];
  const results = [["Yelp", "yelp.com/biz/where-ya-at-matt-seattle", "#D32323"], ["Instagram", "instagram.com/whereyaatmatt", "#DD2A7B"],
    ["TikTok", "tiktok.com/@whereyaatmatt", "#111"], ["X", "twitter.com/WhereYaAtMatt", "#333"]];
  const query = "Where Ya At Matt food truck Seattle";
  const q = query.slice(0, Math.round(interpolate(f, [tThen + 10, tThen + 40], [0, query.length], clamp)));
  return (
    <AbsoluteFill>
      <Backdrop />
      <div style={{ position: "absolute", left: 120, top: 70, opacity: 1 - fadeIn(f, tThen, 10) }}><RiseText text="Schedules are the hard part." t={6} size={60} /></div>
      <div style={{ position: "absolute", left: 120, top: 70, opacity: fadeIn(f, tThen + 4, 10) }}>{f >= tThen ? <RiseText text="Then Tavily searches the wider web." t={tThen + 4} size={60} /> : null}</div>
      {/* sources Tavily finds */}
      <Slide t={tCal} out={tThen} style={{ left: 120, top: 210 }}>
        <div style={{ ...paper, width: 760, padding: "28px 24px 20px" }}><Label color="#1A73E8">Google Calendar · Thai-U-Up</Label>
          <div style={{ display: "flex", gap: 8 }}>{["Sat", "Sun", "Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
            <div key={d} style={{ flex: 1, fontFamily: inter, fontSize: 15, color: C.muted, textAlign: "center" }}>{d}
              <div style={{ height: 64, marginTop: 6, borderRadius: 6, background: [0, 1, 4, 5, 6].includes(i) ? "#E8F0FE" : "#F4F5F7", borderTop: [0, 1, 4, 5, 6].includes(i) ? "4px solid #1A73E8" : "none" }} /></div>))}</div>
          <Sweep t={tCal} /></div>
      </Slide>
      <Slide t={tEv} out={tThen} style={{ left: 120, top: 430 }}>
        <div style={{ ...paper, width: 760, padding: 10 }}><Label color={C.ink}>Event page · whereyaatmatt.com</Label>
          <Crop src="site_wyam" x={40} y={720} w={1120} h={180} width={740} style={{ borderRadius: 10 }} /><Sweep t={tEv} /></div>
      </Slide>
      <Slide t={tPh} out={tThen} style={{ left: 120, top: 640 }}>
        <div style={{ ...paper, width: 760, padding: 10 }}><Label color={C.accent}>Schedule photo</Label>
          <Img src={staticFile("img/sched_freefood.jpg")} style={{ width: 740, display: "block", borderRadius: 8 }} /><Sweep t={tPh} /></div>
      </Slide>
      <Chip t={tCal + 4} x={960} y={66} color={C.tavily} icon={<TavilyMark />} title="Tavily finds them" out={tThen} />
      {/* Claude turns them into stops */}
      <Chip t={tCl} x={1000} y={210} color={C.claude} icon={<ClaudeMark />} title="Claude reads them" sub="→ dated, mapped stops" out={tThen} />
      {stops.map(([d, h, p, n, src], i) => (
        <Slide key={i} t={tCl + 12 + i * 8} out={tThen} dx={60} style={{ left: 1000, top: 330 + i * 116 }}>
          <div style={{ ...paper, width: 800, padding: "18px 22px", display: "flex", alignItems: "center", gap: 18, fontFamily: inter }}>
            <div style={{ background: C.accentSoft, color: C.accent, fontWeight: 700, fontSize: 18, borderRadius: 10, padding: "10px 12px", textAlign: "center", width: 110 }}>{d}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: C.ink }}>{p}</div>
              <div style={{ fontSize: 17, color: C.muted, marginTop: 3 }}>{n} · {h}</div>
            </div>
            <div style={{ fontSize: 15, color: C.teal, background: "#E6F4F1", borderRadius: 999, padding: "6px 12px", fontWeight: 600 }}>{src}</div>
          </div>
        </Slide>
      ))}
      {/* wider web */}
      <Slide t={tThen + 6} style={{ left: 120, top: 220 }}>
        <div style={{ ...paper, width: 820, padding: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, border: `2px solid ${C.tavily}`, borderRadius: 14, padding: "14px 18px", fontFamily: inter, fontSize: 22 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: C.tavily, display: "flex", alignItems: "center", justifyContent: "center" }}><TavilyMark size={20} /></div>
            {q}<span style={{ width: 2, height: 24, background: C.ink, opacity: Math.floor(f / 8) % 2 ? 0 : 1 }} />
          </div>
          {results.map(([n, u, col], i) => {
            const t = [tRev, tRev + 12, tSoc, tSoc + 10][i];
            const p = fadeIn(f, t, 10);
            return f < t ? null : (
              <div key={n} style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 16, opacity: p, transform: `translateY(${(1 - p) * 14}px)`, fontFamily: inter }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: col, color: "#fff", fontWeight: 700, fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>{n[0]}</div>
                <div><div style={{ fontSize: 20, fontWeight: 600 }}>{n}</div><div style={{ fontSize: 16, color: C.tavily }}>{u}</div></div>
              </div>);
          })}
          {f >= tPhotos ? (
            <div style={{ display: "flex", gap: 12, marginTop: 18, opacity: fadeIn(f, tPhotos, 10) }}>
              <Img src={staticFile("img/wyam_chef.webp")} style={{ width: 180, height: 110, objectFit: "cover", borderRadius: 10 }} />
              <Crop src="site_wyam" x={300} y={260} w={700} h={420} width={184} style={{ borderRadius: 10 }} />
              <div style={{ alignSelf: "center", fontFamily: inter, fontSize: 18, color: C.muted }}>+ 6 more photos</div>
            </div>) : null}
        </div>
      </Slide>
      <Slide t={tFull - 6} dx={80} style={{ left: 1040, top: 240 }}>
        <div style={{ ...paper, width: 760, overflow: "hidden" }}>
          <Img src={staticFile("img/wyam_chef.webp")} style={{ width: 760, height: 260, objectFit: "cover", display: "block", borderRadius: "18px 18px 0 0" }} />
          <div style={{ padding: "22px 28px 26px", fontFamily: inter }}>
            <div style={{ fontSize: 15, letterSpacing: 1, color: C.accent, fontWeight: 700 }}>CAJUN/CREOLE · SOUTHERN · SANDWICHES</div>
            <div style={{ fontFamily: grotesk, fontSize: 44, fontWeight: 700, marginTop: 6 }}>Where Ya At Matt</div>
            <div style={{ display: "flex", gap: 14, marginTop: 18 }}>
              {[["32", "stops"], ["20", "menu items"], ["8", "photos"], ["4", "social links"]].map(([n, l]) => (
                <div key={l} style={{ flex: 1, background: "#F6F7F9", borderRadius: 12, padding: "12px 14px" }}>
                  <div style={{ fontSize: 30, fontWeight: 700 }}>{n}</div><div style={{ fontSize: 15, color: C.muted }}>{l}</div></div>))}
            </div>
          </div>
        </div>
      </Slide>
    </AbsoluteFill>
  );
};

// ---------- 5. Value prop ----------
export const S5: React.FC = () => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  const tScr = wf(5, "scrapers"), tWith = wf(5, "with", 1), tOne = wf(5, "one");
  const cols = 7;
  const big = spring({ frame: f - (tWith + 10), fps, config: { damping: 13, mass: 0.8 } });
  return (
    <AbsoluteFill>
      <Backdrop dark />
      <div style={{ position: "absolute", top: 90, width: "100%", textAlign: "center", opacity: 1 - fadeIn(f, tWith - 6, 10) }}>
        <RiseText text="Without Tavily: 49 different websites." t={4} size={58} color="#fff" style={{ display: "inline-block" }} />
        {f >= tScr ? <div style={{ fontFamily: inter, fontSize: 30, color: "#FF8A7A", marginTop: 14, opacity: fadeIn(f, tScr, 8) }}>= 49 custom scrapers to write and fix</div> : null}
      </div>
      {domains.map((d, i) => {
        const r = Math.floor(i / cols), c = i % cols;
        const x = 960 + (c - 3) * 238, y = 360 + r * 76;
        const order = (i * 17) % 49;
        const p = spring({ frame: f - 6 - order * 0.8, fps, config: { damping: 15 } });
        const g = interpolate(f, [tWith + order * 0.3, tWith + 14 + order * 0.3], [0, 1], { ...clamp, easing: ease });
        const shake = f > tScr && f < tWith ? Math.sin(f * 1.7 + i) * 2.5 : 0;
        return (
          <div key={d} style={{ position: "absolute", left: x + (960 - x) * g + shake, top: y + (560 - y) * g, transform: `translate(-50%,-50%) scale(${p * (1 - g * 0.8)})`, opacity: p * (1 - g),
            background: f > tScr ? "rgba(255,120,100,.14)" : "rgba(255,255,255,.08)", border: `1px solid ${f > tScr ? "rgba(255,120,100,.45)" : "rgba(255,255,255,.16)"}`,
            color: "rgba(255,255,255,.88)", fontFamily: inter, fontSize: 16, padding: "10px 14px", borderRadius: 10, width: 210, textAlign: "center", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d}</div>
        );
      })}
      {f >= tWith + 10 ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 26, padding: "34px 60px", borderRadius: 36, transform: `scale(${big})`,
            background: "linear-gradient(135deg, #2F5BFF, #6A3BFF)", boxShadow: `0 0 ${80 + Math.sin(f / 8) * 20}px rgba(47,91,255,.6)` }}>
            <TavilyMark size={84} /><span style={{ fontFamily: grotesk, fontSize: 110, fontWeight: 700, color: "#fff" }}>Tavily</span>
          </div>
          <div style={{ marginTop: 50, height: 80 }}>{f >= tOne ? <RiseText text="One API call." t={tOne} size={68} color="#fff" /> : null}</div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

// ---------- 6. Filters ----------
export const S6: React.FC = () => {
  const tFilter = wf(6, "filter"), tCuis = wf(6, "cuisine"), tVeg = wf(6, "vegan"), tSee = wf(6, "see"), tServ = wf(6, "serving");
  const now = center(boxes.now), today = center(boxes.today), veg = center(boxes.vegan);
  const cToday = tFilter + 4, cVeg = tVeg + 2, cVegOff = cVeg + 22, cNow = Math.max(tSee - 2, cVegOff + 16);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Browser
        shots={[{ t: 0, src: "map_all" }, { t: cToday + 2, src: "map_today" }, { t: cVeg + 2, src: "map_today_vegan" }, { t: cVegOff + 2, src: "map_today" }, { t: cNow + 2, src: "map_now" }]}
        cam={[{ t: 0, x: 800, y: 300, s: 1.0 }, { t: tFilter - 6, x: 700, y: 240, s: 1.3 }, { t: tCuis, x: 900, y: 240, s: 1.3 }, { t: cVegOff + 4, x: 800, y: 260, s: 1.25 },
          { t: tServ - 8, x: 280, y: 260, s: 1.6 }, { t: sceneFrames[5], x: 270, y: 270, s: 1.66 }]}
        cursor={[{ t: tFilter - 18, x: 820, y: 420 }, { t: cToday - 2, x: today.x, y: today.y }, { t: tCuis + 4, x: 985, y: 92 }, { t: cVeg - 2, x: veg.x, y: veg.y },
          { t: cVegOff, x: veg.x + 3, y: veg.y }, { t: cNow - 2, x: now.x, y: now.y }, { t: tServ + 6, x: 300, y: 520 }]}
        clicks={[cToday, cVeg, cVegOff, cNow]} />
    </AbsoluteFill>
  );
};

// ---------- 7. Truck detail ----------
export const S7: React.FC = () => {
  const f = useCurrentFrame();
  const tTap = wf(7, "tap"), tHours = wf(7, "hours"), tPhotos = wf(7, "photos"), tMenu = wf(7, "menu"), tRate = wf(7, "ratings"), tWhere = wf(7, "where");
  const row = center(boxes.row_wyam), hrs = center(boxes.hours);
  const ring = useSpring(tWhere + 4, 14);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Browser
        shots={[{ t: 0, src: "map_now" }, { t: tTap + 4, src: "detail" }, { t: tHours + 3, src: "detail_hours", fade: 6 }, { t: tMenu, src: "detail_menu" }, { t: tWhere - 6, src: "detail_sources" }]}
        cam={[{ t: 0, x: 280, y: 380, s: 1.4 }, { t: tTap + 8, x: 560, y: 360, s: 1.5 }, { t: tPhotos - 4, x: 560, y: 360, s: 1.5 }, { t: tPhotos + 14, x: 560, y: 560, s: 1.5 },
          { t: tMenu + 2, x: 560, y: 340, s: 1.55 }, { t: tWhere - 8, x: 560, y: 360, s: 1.55 }, { t: tWhere + 8, x: 560, y: 780, s: 1.6 }]}
        cursor={[{ t: 0, x: 330, y: 300 }, { t: tTap - 2, x: row.x, y: row.y }, { t: tHours - 4, x: hrs.x + 120, y: hrs.y }, { t: tPhotos + 10, x: 900, y: 640 }]}
        clicks={[tTap, tHours]}>
        {f >= tWhere + 4 ? <div style={{ position: "absolute", left: 382, top: 690, width: 364, height: 178, borderRadius: 14, border: `3px solid ${C.accent}`,
          opacity: ring, transform: `scale(${1.08 - ring * 0.08})`, boxShadow: "0 0 0 8px rgba(194,65,12,.12)" }} /> : null}
      </Browser>
      {f >= tRate - 2 ? (
        <div style={{ position: "absolute", left: 1220, top: 300, opacity: fadeIn(f, tRate - 2, 10) * (1 - fadeIn(f, tWhere - 8, 10)), transform: `translateY(${(1 - fadeIn(f, tRate - 2, 14)) * 30}px)` }}>
          <div style={{ ...paper, padding: "26px 22px 16px", width: 560 }}><Label color={C.star}>Ratings from review sites</Label>
            <Crop src="detail_rating" x={378} y={80} w={380} h={78} width={516} /></div>
        </div>) : null}
    </AbsoluteFill>
  );
};

// ---------- 8. Follow, profile, radius ----------
export const S8: React.FC = () => {
  const tSet = wf(8, "set"), tRad = wf(8, "radius"), tSee = wf(8, "see");
  const fol = center(boxes.follow);
  const rx = (v: number) => boxes.radius.x + boxes.radius.w * ((v - 0.25) / 4.75);
  const rStart = tRad - 4;
  const radius = Array.from({ length: 9 }, (_, i) => ({ t: rStart + i * 3, src: `radius_${String(i).padStart(2, "0")}`, fade: 4 }));
  return (
    <AbsoluteFill>
      <Backdrop />
      <Browser
        shots={[{ t: 0, src: "detail" }, { t: 12, src: "detail_followed", fade: 5 }, { t: tSet - 4, src: "profile_saved", fade: 10 }, ...radius, { t: tSee - 2, src: "map_profile", fade: 12 }]}
        cam={[{ t: 0, x: 540, y: 330, s: 1.55 }, { t: tSet - 8, x: 540, y: 330, s: 1.55 }, { t: tSet + 2, x: 790, y: 330, s: 1.3 }, { t: rStart - 6, x: 790, y: 330, s: 1.3 },
          { t: rStart, x: 1215, y: 250, s: 2.1 }, { t: tSee - 4, x: 1215, y: 250, s: 2.1 }, { t: tSee + 8, x: 1050, y: 500, s: 1.3 }, { t: sceneFrames[7], x: 1030, y: 520, s: 1.42 }]}
        cursor={[{ t: 0, x: 700, y: 520 }, { t: 9, x: fol.x, y: fol.y }, { t: tSet + 4, x: 1000, y: 520 }, { t: rStart - 4, x: rx(0.5), y: boxes.radius.y + 20 },
          { t: rStart + 24, x: rx(2.5), y: boxes.radius.y + 20 }, { t: tSee + 10, x: 1300, y: 640 }]}
        clicks={[11, rStart - 2]} />
    </AbsoluteFill>
  );
};

// ---------- 9. Vendor dashboard ----------
export const S9: React.FC = () => {
  const f = useCurrentFrame();
  const tHow = wf(9, "how"), tHood = wf(9, "neighborhoods"), tNever = wf(9, "never");
  const reveal = interpolate(f, [tHood - 18, tHood + 26], [0, 1], { ...clamp, easing: ease });
  const ring = useSpring(tHow, 14);
  return (
    <AbsoluteFill>
      <Backdrop />
      <Browser shots={[{ t: 0, src: "dashboard" }]}
        cam={[{ t: 0, x: 1217, y: 230, s: 2.2 }, { t: tHood - 24, x: 1217, y: 260, s: 2.2 }, { t: tHood + 6, x: 1217, y: 600, s: 2.2 }, { t: sceneFrames[8], x: 1217, y: 620, s: 2.3 }]}>
        {f >= tHow ? <div style={{ position: "absolute", left: 1068, top: 203, width: 146, height: 72, borderRadius: 10, border: `2.5px solid ${C.accent}`, opacity: ring * (1 - fadeIn(f, tHood - 10, 10)), transform: `scale(${1.1 - ring * 0.1})` }} /> : null}
        <div style={{ position: "absolute", left: 1074 + 290 * reveal, top: 468, width: 290 * (1 - reveal), height: 280, background: "#fff" }} />
      </Browser>
      <Chip t={tNever - 4} x={640} y={840} color={C.teal} title="Rounded to the neighborhood" sub="Never exact addresses"
        icon={<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>} />
    </AbsoluteFill>
  );
};

// ---------- 10. Claude ----------
const trucksToday = [
  ["Outsider BBQ", "Texas BBQ · 826 NW 49th St, Ballard", "1 – 8 PM", "3.3 mi", "#9A3412", "BBQ"],
  ["Tat's Truck", "Cheesesteaks & subs · Stoup Brewery, Ballard", "1 – 7:30 PM", "3.5 mi", "#14161A", "img"],
  ["Thai-U-Up", "Thai · 13450 1st Ave S, Burien", "Noon – 9 PM", "9.7 mi", "#0F766E", "TH"],
];
const Words: React.FC<{ text: string; t: number; per?: number }> = ({ text, t, per = 1.1 }) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  const n = Math.floor(interpolate(f, [t, t + words.length * per], [0, words.length], clamp));
  return <>{words.map((w, i) => <span key={i} style={{ opacity: i < n ? 1 : 0 }}>{w} </span>)}</>;
};
export const S10: React.FC = () => {
  const f = useCurrentFrame();
  const win = useSpring(0, 18, 0.9);
  const tAsk = wf(10, "just"), tAns = wf(10, "answers"), tData = wf(10, "data");
  const qText = "Where can I grab food truck lunch near my office today?";
  const typeEnd = tAsk + 34, send = typeEnd + 4;
  const typed = qText.slice(0, Math.round(interpolate(f, [tAsk, typeEnd], [0, qText.length], clamp)));
  const chat = fadeIn(f, send, 12);
  const tTool = send + 8, tToolDone = tTool + 22, tText = tToolDone + 4;
  const ink = "#1F1E1D", bg = "#FAF9F5";
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 1560, height: 920, borderRadius: 18, overflow: "hidden", background: bg, display: "flex", transform: `translateY(${(1 - win) * 60}px) scale(${0.92 + win * 0.08})`, opacity: win,
          boxShadow: "0 40px 90px -20px rgba(20,22,26,.35), 0 0 0 1px rgba(20,22,26,.08)", fontFamily: inter, color: ink }}>
          <div style={{ width: 270, background: "#F3F1EA", borderRight: "1px solid #E6E2D6", padding: "22px 18px" }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 30 }}>{["#FF5F57", "#FEBC2E", "#28C840"].map((c) => <div key={c} style={{ width: 13, height: 13, borderRadius: 7, background: c }} />)}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontFamily: serif, fontSize: 26, fontWeight: 600 }}><ClaudeMark size={26} color={C.claude} />Claude</div>
            <div style={{ marginTop: 30, background: "#fff", border: "1px solid #E6E2D6", borderRadius: 10, padding: "10px 12px", fontSize: 16 }}>+ New chat</div>
            <div style={{ marginTop: 26, fontSize: 14, color: "#8A867C", fontWeight: 600 }}>Recents</div>
            {["Weekend hike ideas", "Team offsite agenda", "Sourdough starter help"].map((r) => <div key={r} style={{ marginTop: 12, fontSize: 16, color: "#55524B" }}>{r}</div>)}
          </div>
          <div style={{ flex: 1, position: "relative" }}>
            {/* empty state */}
            <div style={{ position: "absolute", top: 250, width: "100%", textAlign: "center", opacity: 1 - chat }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 18, fontFamily: serif, fontSize: 52 }}><ClaudeMark size={48} color={C.claude} />Good afternoon, Sam</div>
            </div>
            {/* composer */}
            <div style={{ position: "absolute", left: 175, width: 940, top: interpolate(chat, [0, 1], [380, 780]), background: "#fff", borderRadius: 20, border: "1px solid #E6E2D6",
              boxShadow: "0 6px 24px rgba(0,0,0,.06)", padding: "22px 24px", minHeight: 110 }}>
              <div style={{ fontSize: 22, color: f < tAsk || f >= send ? "#9A968C" : ink }}>{f >= tAsk && f < send ? <>{typed}<span style={{ opacity: Math.floor(f / 8) % 2 ? 0 : 1 }}>|</span></> : "Reply to Claude…"}</div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 22 }}>
                <div style={{ fontSize: 15, background: "#F3F1EA", borderRadius: 8, padding: "6px 10px", color: "#55524B", display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 18, height: 18, borderRadius: 5, background: C.accent }} />Food Truck Finder</div>
                <div style={{ flex: 1 }} />
                <div style={{ width: 40, height: 40, borderRadius: 10, background: C.claude, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22 }}>↑</div>
              </div>
            </div>
            {/* conversation */}
            {f >= send ? (
              <div style={{ position: "absolute", left: 175, width: 940, top: 60, opacity: chat }}>
                <div style={{ display: "flex", justifyContent: "flex-end" }}><div style={{ background: "#F0EEE6", borderRadius: 16, padding: "14px 20px", fontSize: 22 }}>{qText}</div></div>
                {f >= tTool ? (
                  <div style={{ marginTop: 26, display: "inline-flex", alignItems: "center", gap: 10, border: "1px solid #E6E2D6", borderRadius: 10, padding: "9px 14px", fontSize: 17, color: "#55524B", opacity: fadeIn(f, tTool, 8) }}>
                    <div style={{ width: 20, height: 20, borderRadius: 6, background: C.accent, display: "flex", alignItems: "center", justifyContent: "center" }}><TruckLogo size={20} /></div>
                    {f < tToolDone ? "Searching Food Truck Finder…" : "Found 3 trucks serving today near 400 Fairview Ave N"}
                    <span style={{ color: f < tToolDone ? "#9A968C" : C.teal, fontWeight: 700 }}>{f < tToolDone ? "•••".slice(0, 1 + (Math.floor(f / 5) % 3)) : "✓"}</span>
                  </div>) : null}
                {f >= tText ? (
                  <div style={{ fontFamily: serif, fontSize: 25, lineHeight: 1.5, marginTop: 20 }}>
                    <Words text="Three trucks are serving near your office today:" t={tText} />
                    {trucksToday.map(([n, d, h, mi, col, tile], i) => {
                      const t = tText + 12 + i * 9, p = fadeIn(f, t, 10);
                      return f < t ? null : (
                        <div key={n} style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 14, background: "#fff", border: "1px solid #E6E2D6", borderRadius: 14, padding: "14px 18px",
                          opacity: p, transform: `translateY(${(1 - p) * 14}px)`, fontFamily: inter }}>
                          {tile === "img" ? <Img src={staticFile("img/tats_truck.jpg")} style={{ width: 58, height: 58, borderRadius: 12, objectFit: "cover" }} />
                            : <div style={{ width: 58, height: 58, borderRadius: 12, background: col, color: "#fff", fontWeight: 700, fontSize: 19, display: "flex", alignItems: "center", justifyContent: "center" }}>{tile}</div>}
                          <div style={{ flex: 1 }}><div style={{ fontSize: 22, fontWeight: 700 }}>{n}</div><div style={{ fontSize: 17, color: "#6B675E" }}>{d}</div></div>
                          <div style={{ textAlign: "right" }}><div style={{ fontSize: 19, fontWeight: 600, color: C.teal }}>{h}</div><div style={{ fontSize: 16, color: "#6B675E" }}>{mi} from work</div></div>
                        </div>);
                    })}
                    {f >= tText + 44 ? <div style={{ marginTop: 16 }}><Words text="Outsider BBQ and Tat's Truck are a few blocks apart in Ballard, and both open at 1 PM." t={tText + 44} per={0.9} /></div> : null}
                  </div>) : null}
              </div>) : null}
          </div>
        </div>
      </AbsoluteFill>
      <Chip t={tData - 4} x={1430} y={60} color={C.tavily} icon={<TavilyMark />} title="Live data" sub="Gathered by Tavily" />
    </AbsoluteFill>
  );
};

// ---------- 11. Outro ----------
export const S11: React.FC = () => {
  const f = useCurrentFrame();
  const logo = useSpring(2, 12, 0.8);
  const tPow = wf(11, "powered");
  const pow = useSpring(tPow, 13);
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column" }}>
        <div style={{ transform: `scale(${logo}) rotate(${(1 - logo) * -12}deg)` }}><TruckLogo size={150} /></div>
        <RiseText text="Seattle Food Truck Finder" t={wf(11, "seattle")} size={92} style={{ marginTop: 40 }} />
        <div style={{ marginTop: 50, display: "flex", alignItems: "center", gap: 22, opacity: pow, transform: `translateY(${(1 - pow) * 30}px)` }}>
          <span style={{ fontFamily: inter, fontSize: 34, color: C.muted, fontWeight: 500 }}>Powered by</span>
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 28px", borderRadius: 18, background: "linear-gradient(135deg, #2F5BFF, #6A3BFF)", boxShadow: "0 14px 40px rgba(47,91,255,.35)" }}>
            <TavilyMark size={40} /><span style={{ fontFamily: grotesk, fontSize: 48, fontWeight: 700, color: "#fff" }}>Tavily</span>
          </div>
        </div>
        <div style={{ marginTop: 30, display: "flex", alignItems: "center", gap: 10, fontFamily: inter, fontSize: 26, color: C.muted, opacity: fadeIn(f, tPow + 16, 14) }}>
          Built with <ClaudeMark size={26} color={C.claude} /> <span style={{ color: C.ink, fontWeight: 600 }}>Claude</span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11];
export { A };
