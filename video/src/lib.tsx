import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadSerif } from "@remotion/google-fonts/SourceSerif4";
import vo from "./vo.json";
import boxes from "../public/cap/boxes.json";

export { vo, boxes };
export const inter = loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
export const grotesk = loadGrotesk("normal", { weights: ["500", "600", "700"], subsets: ["latin"] }).fontFamily;
export const serif = loadSerif("normal", { weights: ["400", "600"], subsets: ["latin"] }).fontFamily;

export const C = {
  ink: "#14161A", ink2: "#3A3F4A", muted: "#5B6170", line: "#E3E5EA",
  cream: "#FBF6EF", accent: "#C2410C", accentSoft: "#FFEDD5", teal: "#0F766E", star: "#F5B301",
  tavily: "#2F5BFF", claude: "#D97757",
};

export const FPS = 30;
export const A = 12; // voiceover starts this many frames into each scene
export const FADE = 15; // cross-fade between scenes
const TAIL = [16, 14, 18, 18, 22, 16, 16, 16, 18, 26, 50];
export const sceneFrames = vo.map((v, i) => A + Math.ceil(v.duration * FPS) + TAIL[i]);
export const totalFrames = sceneFrames.reduce((a, b) => a + b, 0) - FADE * (sceneFrames.length - 1);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9'-]/g, "");
/** Frame (scene-relative) where `word` is spoken in scene n (1-based). */
export function wf(n: number, word: string, nth = 0): number {
  const hits = vo[n - 1].words.filter((w) => norm(w.w).startsWith(norm(word)));
  if (!hits[nth]) throw new Error(`scene ${n}: word "${word}" not found`);
  return A + Math.round(hits[nth].s * FPS);
}

export const ease = Easing.bezier(0.45, 0, 0.15, 1);
/** Piecewise eased interpolation through [frame, value] keys. */
export function kf(f: number, keys: [number, number][], easing = ease): number {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
    if (f <= t1) return t1 === t0 ? v1 : interpolate(f, [t0, t1], [v0, v1], { easing });
  }
  return keys[keys.length - 1][1];
}
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const fadeIn = (f: number, t: number, d = 12) => interpolate(f, [t, t + d], [0, 1], { ...clamp, easing: ease });
export function useSpring(t: number, damping = 16, mass = 0.7) {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  return spring({ frame: f - t, fps, config: { damping, mass, stiffness: 120 } });
}

// ---------- background ----------
export const Backdrop: React.FC<{ dark?: boolean }> = ({ dark }) => {
  const f = useCurrentFrame();
  const bx = Math.sin(f / 90) * 60, by = Math.cos(f / 110) * 40;
  return (
    <AbsoluteFill style={{ background: dark ? "#0E1014" : C.cream, overflow: "hidden" }}>
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", left: -300 + bx, top: -420 + by,
        background: dark ? "radial-gradient(circle, rgba(47,91,255,.28), transparent 65%)" : "radial-gradient(circle, rgba(194,65,12,.13), transparent 65%)" }} />
      <div style={{ position: "absolute", width: 1000, height: 1000, borderRadius: "50%", right: -320 - bx, bottom: -460 - by,
        background: dark ? "radial-gradient(circle, rgba(217,119,87,.22), transparent 65%)" : "radial-gradient(circle, rgba(15,118,110,.10), transparent 65%)" }} />
    </AbsoluteFill>
  );
};

// ---------- browser window with camera ----------
export const VW = 1600, VH = 900; // capture viewport (CSS px)
export type Shot = { t: number; src: string; fade?: number };
export type Cam = { t: number; x: number; y: number; s: number };
export type CursorKey = { t: number; x: number; y: number };

function camAt(f: number, cam: Cam[]) {
  const s = kf(f, cam.map((k) => [k.t, k.s]));
  let x = kf(f, cam.map((k) => [k.t, k.x])), y = kf(f, cam.map((k) => [k.t, k.y]));
  x = Math.min(Math.max(x, VW / (2 * s)), VW - VW / (2 * s));
  y = Math.min(Math.max(y, VH / (2 * s)), VH - VH / (2 * s));
  return { x, y, s };
}

export const Shots: React.FC<{ shots: Shot[] }> = ({ shots }) => {
  const f = useCurrentFrame();
  // Draw from the last fully opaque shot up to the newest visible one.
  let base = 0;
  shots.forEach((s, i) => { if (f >= s.t + (s.fade ?? 9)) base = i; });
  return (
    <>
      {shots.map((s, i) => (i < base || f < s.t - 1 ? null : (
        <Img key={s.src + i} src={staticFile(`cap/${s.src}.png`)}
          style={{ position: "absolute", inset: 0, width: VW, height: VH, opacity: i === base ? 1 : fadeIn(f, s.t, s.fade ?? 9) }} />
      )))}
    </>
  );
};

export const Cursor: React.FC<{ keys: CursorKey[]; clicks?: number[] }> = ({ keys, clicks = [] }) => {
  const f = useCurrentFrame();
  if (!keys.length || f < keys[0].t - 12) return null;
  const x = kf(f, keys.map((k) => [k.t, k.x])), y = kf(f, keys.map((k) => [k.t, k.y]));
  const press = clicks.some((c) => f >= c && f < c + 6);
  return (
    <div style={{ position: "absolute", left: x, top: y, opacity: fadeIn(f, keys[0].t - 12, 10), zIndex: 50 }}>
      {clicks.map((c) => f >= c && f < c + 20 ? (
        <div key={c} style={{ position: "absolute", left: -22, top: -22, width: 44, height: 44, borderRadius: "50%",
          border: `3px solid ${C.accent}`, opacity: interpolate(f, [c, c + 20], [0.9, 0]), transform: `scale(${interpolate(f, [c, c + 20], [0.3, 1.4])})` }} />
      ) : null)}
      <svg width="26" height="30" viewBox="0 0 26 30" style={{ transform: `scale(${press ? 0.86 : 1})`, transformOrigin: "0 0", filter: "drop-shadow(0 3px 6px rgba(0,0,0,.3))" }}>
        <path d="M2 2l20 11.5-9 2.2-4.6 8.6z" fill="#14161A" stroke="#fff" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    </div>
  );
};

/** A browser window showing app captures, with an eased camera (zoom/pan inside the page). */
export const Browser: React.FC<{
  shots: Shot[]; cam?: Cam[]; cursor?: CursorKey[]; clicks?: number[]; scale?: number; y?: number;
  children?: React.ReactNode; style?: React.CSSProperties; url?: string;
}> = ({ shots, cam = [{ t: 0, x: VW / 2, y: VH / 2, s: 1 }], cursor = [], clicks = [], scale = 0.94, y = 0, children, style, url = "localhost:3000" }) => {
  const f = useCurrentFrame();
  const c = camAt(f, cam);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: VW, borderRadius: 16, overflow: "hidden", background: "#fff", transform: `translateY(${y}px) scale(${scale})`,
        boxShadow: "0 40px 90px -20px rgba(20,22,26,.35), 0 0 0 1px rgba(20,22,26,.08)", ...style }}>
        <div style={{ height: 46, background: "#F1F2F4", display: "flex", alignItems: "center", padding: "0 18px", gap: 8, borderBottom: "1px solid #E3E5EA" }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map((col) => <div key={col} style={{ width: 13, height: 13, borderRadius: 7, background: col }} />)}
          <div style={{ marginLeft: 120, flex: "0 0 520px", height: 28, borderRadius: 8, background: "#fff", fontFamily: inter, fontSize: 14,
            color: C.muted, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid #E3E5EA" }}>{url}</div>
        </div>
        <div style={{ position: "relative", width: VW, height: VH, overflow: "hidden" }}>
          <div style={{ position: "absolute", width: VW, height: VH, transformOrigin: "0 0",
            transform: `translate(${VW / 2 - c.x * c.s}px, ${VH / 2 - c.y * c.s}px) scale(${c.s})` }}>
            <Shots shots={shots} />
            {children}
            <Cursor keys={cursor} clicks={clicks} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- overlays ----------
export const Chip: React.FC<{ t: number; x: number; y: number; color: string; title: string; sub?: string; icon?: React.ReactNode; out?: number }> =
  ({ t, x, y, color, title, sub, icon, out }) => {
    const f = useCurrentFrame();
    const p = useSpring(t, 14);
    const o = out ? 1 - fadeIn(f, out, 10) : 1;
    if (f < t) return null;
    return (
      <div style={{ position: "absolute", left: x, top: y, opacity: p * o, transform: `translateY(${(1 - p) * 24}px) scale(${0.9 + p * 0.1})`,
        display: "flex", gap: 14, alignItems: "center", background: "#fff", borderRadius: 18, padding: "16px 22px 16px 16px",
        boxShadow: "0 18px 40px -12px rgba(20,22,26,.28), 0 0 0 1px rgba(20,22,26,.06)", fontFamily: inter, zIndex: 60 }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: color, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 20 }}>{icon}</div>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700, color: C.ink }}>{title}</div>
          {sub ? <div style={{ fontSize: 17, color: C.muted, marginTop: 2 }}>{sub}</div> : null}
        </div>
      </div>
    );
  };

export const TavilyMark: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></svg>
);
export const ClaudeMark: React.FC<{ size?: number; color?: string }> = ({ size = 22, color = "#fff" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2, r1 = 2.2, r2 = i % 2 ? 9 : 10.5;
      return <line key={i} x1={12 + Math.cos(a) * r1} y1={12 + Math.sin(a) * r1} x2={12 + Math.cos(a) * r2} y2={12 + Math.sin(a) * r2} stroke={color} strokeWidth="2.3" strokeLinecap="round" />;
    })}
  </svg>
);
export const PinMark: React.FC<{ size?: number }> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></svg>
);
export const TruckLogo: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 34 34"><rect width="34" height="34" rx="9" fill={C.accent} /><path d="M7 21V12h13v9M20 15h4l3 3v3h-7" fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /><circle cx="12" cy="23" r="2" fill="#fff" /><circle cx="23" cy="23" r="2" fill="#fff" /></svg>
);

/** Shows a region (CSS px) of a capture, scaled to `w` wide. */
export const Crop: React.FC<{ src: string; x: number; y: number; w: number; h: number; width: number; style?: React.CSSProperties }> = ({ src, x, y, w, h, width, style }) => {
  const k = width / w;
  return (
    <div style={{ width, height: h * k, overflow: "hidden", position: "relative", ...style }}>
      <Img src={staticFile(`cap/${src}.png`)} style={{ position: "absolute", width: VW * k, height: VH * k, left: -x * k, top: -y * k }} />
    </div>
  );
};

/** Words that rise in one after another. */
export const RiseText: React.FC<{ text: string; t: number; size?: number; color?: string; weight?: number; font?: string; stagger?: number; style?: React.CSSProperties }> =
  ({ text, t, size = 64, color = C.ink, weight = 700, font = grotesk, stagger = 3, style }) => {
    const f = useCurrentFrame(), { fps } = useVideoConfig();
    return (
      <div style={{ fontFamily: font, fontSize: size, fontWeight: weight, color, lineHeight: 1.12, letterSpacing: -0.5, ...style }}>
        {text.split(" ").map((w, i) => {
          const p = spring({ frame: f - t - i * stagger, fps, config: { damping: 18, mass: 0.6 } });
          return <span key={i} style={{ display: "inline-block", opacity: p, transform: `translateY(${(1 - p) * 0.5 * size}px)`, marginRight: size * 0.26 }}>{w}</span>;
        })}
      </div>
    );
  };
