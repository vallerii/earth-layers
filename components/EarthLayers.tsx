"use client";
import { useEffect, useRef, useState, useCallback } from "react";
 
// ─── Config ────────────────────────────────────────────────────────────────
 
const TOTAL_FRAMES      = 297;
const SCROLL_HEIGHT     = 3800;
const FRAME_CARDS_START = 100;
const FRAME_CARDS_END   = 200;
const FRAME_OUTRO_START = 200;
const FRAME_OUTRO_END   = 297;
 
const P_CARDS_START = (FRAME_CARDS_START - 1) / (TOTAL_FRAMES - 1);
const P_CARDS_END   = (FRAME_CARDS_END   - 1) / (TOTAL_FRAMES - 1);
const P_OUTRO_START = P_CARDS_END;
const P_OUTRO_END   = 1.0;
 
// ─── Layers ────────────────────────────────────────────────────────────────
//
// anchorYr  — vertical center of the slice (0=top, 1=bottom of canvas)
//             measured on frame ~200 (fully exploded state).
//             Image center ≈ 0.35 from top, burger spreads ~0.10–0.85
//
// hug       — how far the card is pushed horizontally toward the image edge
//             as a fraction of half-canvas-width. 0 = far edge, 1 = image edge.
//             Cards "hug" more in the middle of the burger, less at top/bottom.
//
// cardSide  — which side the card appears on
 
const LAYERS_BASE = [
  {
    id: "atmosphere",
    name: "Atmosphere",
    nameRu: "Атмосфера",
    depth: "0 – 10 000 km",
    color: "#A8D8EA",
    description: "A thin envelope of gases — nitrogen (78%), oxygen (21%), traces of argon and CO₂. It shields life from solar radiation, retains heat, and makes weather possible.",
    cardSide: "right" as const,
    anchorYr: 0.12,   // top slice — near top of canvas
    hug: 0.30,        // relatively far from image (top of burger is narrow)
    frameIn: 100,
  },
  {
    id: "crust",
    name: "Crust",
    nameRu: "Земная кора",
    depth: "0 – 70 km",
    color: "#6BAED6",
    description: "The outermost solid layer. Oceanic crust is dense basalt (~7 km thick); continental crust is lighter granite reaching 70 km under mountain ranges.",
    cardSide: "left" as const,
    anchorYr: 0.26,
    hug: 0.50,
    frameIn: 113,
  },
  {
    id: "upper-mantle",
    name: "Upper Mantle",
    nameRu: "Верхняя мантия",
    depth: "70 – 410 km",
    color: "#C8A96E",
    description: "Solid peridotite rock. Together with the crust it forms the rigid lithosphere. Below ~100 km the rock becomes warm enough to flow very slowly.",
    cardSide: "right" as const,
    anchorYr: 0.38,
    hug: 0.65,        // middle of burger — widest point, cards hug most
    frameIn: 126,
  },
  {
    id: "transition-zone",
    name: "Transition Zone",
    nameRu: "Переходная зона",
    depth: "410 – 660 km",
    color: "#74C476",
    description: "Minerals collapse into denser crystal structures at two sharp pressure boundaries (410 km and 660 km). Acts as a barrier to mantle convection.",
    cardSide: "left" as const,
    anchorYr: 0.50,
    hug: 0.65,
    frameIn: 139,
  },
  {
    id: "lower-mantle",
    name: "Lower Mantle",
    nameRu: "Нижняя мантия",
    depth: "660 – 2 900 km",
    color: "#A78BCA",
    description: "The largest layer by volume. Dense bridgmanite and ferropericlase under immense pressure. Slow convection here drives tectonic plate motion above.",
    cardSide: "right" as const,
    anchorYr: 0.61,
    hug: 0.58,
    frameIn: 152,
  },
  {
    id: "outer-core",
    name: "Outer Core",
    nameRu: "Внешнее ядро",
    depth: "2 900 – 5 150 km",
    color: "#FD8D3C",
    description: "Liquid iron & nickel at ~4 000–5 000 °C. Turbulent electrical currents generate the geodynamo — Earth's magnetic field that deflects solar wind.",
    cardSide: "left" as const,
    anchorYr: 0.72,
    hug: 0.45,
    frameIn: 165,
  },
  {
    id: "inner-core",
    name: "Inner Core",
    nameRu: "Внутреннее ядро",
    depth: "5 150 – 6 371 km",
    color: "#FECC5C",
    description: "A solid iron-nickel sphere ~1 220 km in radius. Temperature ~5 400 °C — as hot as the Sun's surface — yet kept solid by immense pressure (~360 GPa).",
    cardSide: "right" as const,
    anchorYr: 0.82,
    hug: 0.30,        // bottom sphere is narrow again
    frameIn: 178,
  },
];
 
const LAYERS = LAYERS_BASE.map((l) => ({
  ...l,
  revealAt: (l.frameIn - 1) / (TOTAL_FRAMES - 1),
}));
 
// ─── Helpers ───────────────────────────────────────────────────────────────
 
function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}
function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}
function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}
function mapRange(v: number, i0: number, i1: number, o0: number, o1: number) {
  return o0 + easeOut(clamp((v - i0) / (i1 - i0), 0, 1)) * (o1 - o0);
}
function useScrollProgress(ref: React.RefObject<HTMLElement | null>) {
  const [p, setP] = useState(0);
  useEffect(() => {
    const fn = () => {
      const el = ref.current;
      if (!el) return;
      const { top, height } = el.getBoundingClientRect();
      setP(clamp(-top / (height - window.innerHeight), 0, 1));
    };
    window.addEventListener("scroll", fn, { passive: true });
    fn();
    return () => window.removeEventListener("scroll", fn);
  }, [ref]);
  return p;
}
 
// ─── Card geometry ─────────────────────────────────────────────────────────
 
const CARD_W_DESK  = 230;
const CARD_H_DESK  = 138;
const CARD_W_MOB   = 150;
const CARD_H_MOB   = 120;
 
interface CardProps {
  layer: (typeof LAYERS)[number];
  progress: number;
  canvasW: number;
  canvasH: number;
  isMobile: boolean;
}
 
function LayerCard({ layer, progress, canvasW, canvasH, isMobile }: CardProps) {
  const isR     = layer.cardSide === "right";
  const CARD_W  = isMobile ? CARD_W_MOB : CARD_W_DESK;
  const CARD_H  = isMobile ? CARD_H_MOB : CARD_H_DESK;
 
  // Anchor: horizontal position hugs the image edge based on hug factor.
  // Image occupies roughly the centre 50% of canvas width (cover-scaled).
  // Half-image-width ≈ canvasH * 0.42 (the burger aspect ratio).
  const halfImg  = Math.min(canvasW * 0.30, canvasH * 0.42);
  const side     = isR ? 1 : -1;
 
  // anchorX: starts at image edge, then cards hug inward by hug factor
  const anchorX  = canvasW / 2 + side * halfImg * (0.85 + layer.hug * 0.18);
  const anchorY  = canvasH * layer.anchorYr;
 
  // Card X: right next to the anchor, small gap
  const gap      = isMobile ? 6 : 12;
  const cardX    = isR
    ? anchorX + gap
    : anchorX - gap - CARD_W;
  const cardY    = anchorY - CARD_H / 2;
 
  // Connector: short horizontal line from card edge to anchor dot
  const lineX1   = isR ? cardX : cardX + CARD_W;
 
  const fadeIn   = mapRange(progress, layer.revealAt, layer.revealAt + 0.025, 0, 1);
  const fadeOut  = 1 - mapRange(progress, P_OUTRO_START + 0.04, P_OUTRO_START + 0.14, 0, 1);
  const alpha    = fadeIn * fadeOut;
 
  if (alpha <= 0.005) return null;
 
  const fontSize = isMobile ? 9 : 10.5;
 
  return (
    <g style={{ opacity: alpha }}>
      {/* Short connector line */}
      <line
        x1={lineX1} y1={anchorY}
        x2={anchorX} y2={anchorY}
        stroke={layer.color} strokeWidth="1"
        strokeDasharray="4 3" opacity="0.65"
      />
      {/* Anchor dot */}
      <circle cx={anchorX} cy={anchorY} r="9"  fill={layer.color} opacity="0.13" />
      <circle cx={anchorX} cy={anchorY} r="4"  fill={layer.color} opacity="0.95" />
 
      <foreignObject x={cardX} y={cardY} width={CARD_W} height={CARD_H + 16}>
        <div style={{
          background: "rgba(2,5,16,.90)",
          border: `1px solid ${layer.color}28`,
          borderLeft:  isR ? `3px solid ${layer.color}` : `1px solid ${layer.color}28`,
          borderRight: !isR ? `3px solid ${layer.color}` : `1px solid ${layer.color}28`,
          borderRadius: 7,
          padding: isMobile ? "7px 9px" : "10px 13px",
          height: CARD_H,
          fontFamily: "'DM Sans','Segoe UI',sans-serif",
          overflow: "hidden",
        }}>
          <p style={{
            fontSize: 8, letterSpacing: "0.14em", color: layer.color,
            textTransform: "uppercase", fontWeight: 700, margin: "0 0 2px",
          }}>
            {layer.depth}
          </p>
          <p style={{
            fontSize: isMobile ? 13 : 15, fontWeight: 700, color: "#fff",
            margin: "0 0 1px",
            fontFamily: "'Playfair Display',Georgia,serif", lineHeight: 1.15,
          }}>
            {layer.name}
          </p>
          <p style={{
            fontSize: 10, color: layer.color, opacity: 0.75,
            margin: "0 0 4px", fontStyle: "italic",
          }}>
            {layer.name}
          </p>
          {!isMobile && (
            <p style={{
              fontSize: fontSize, color: "rgba(255,255,255,.50)",
              lineHeight: 1.55, margin: 0,
            }}>
              {layer.description}
            </p>
          )}
        </div>
      </foreignObject>
    </g>
  );
}
 
// ─── Main ──────────────────────────────────────────────────────────────────
 
export default function EarthLayers() {
  const sceneRef  = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef   = useRef<HTMLDivElement>(null);
  const imgsRef   = useRef<HTMLImageElement[]>([]);
  const [loaded, setLoaded]           = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [size, setSize]               = useState({ w: 1280, h: 720 });
  const [isMobile, setIsMobile]       = useState(false);
 
  const progress = useScrollProgress(sceneRef);
 
  const frameIndex = (() => {
    if (progress <= P_CARDS_END) {
      const t = progress / P_CARDS_END;
      return Math.round(easeInOut(t) * (FRAME_CARDS_END - 1));
    } else {
      const t = (progress - P_OUTRO_START) / (P_OUTRO_END - P_OUTRO_START);
      return FRAME_OUTRO_START - 1 + Math.round(easeInOut(t) * (FRAME_OUTRO_END - FRAME_OUTRO_START));
    }
  })();
 
  const sceneAlpha = 1 - mapRange(progress, 0.93, 1.0, 0, 1);
 
  // Preload
  useEffect(() => {
    let count = 0;
    const imgs: HTMLImageElement[] = [];
    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = `/frames/ezgif-frame-${String(i).padStart(3, "0")}.png`;
      img.onload = img.onerror = () => {
        count++;
        setLoadedCount(count);
        if (count === TOTAL_FRAMES) setLoaded(true);
      };
      imgs.push(img);
    }
    imgsRef.current = imgs;
  }, []);
 
  // Resize
  useEffect(() => {
    const fn = () => {
      if (!wrapRef.current) return;
      const w = wrapRef.current.clientWidth;
      const h = window.innerHeight;
      setSize({ w, h });
      setIsMobile(w < 600);
    };
    fn();
    window.addEventListener("resize", fn);
    return () => window.removeEventListener("resize", fn);
  }, []);
 
  // Draw
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const img = imgsRef.current[frameIndex];
    if (!img?.complete || !img.naturalWidth) return;
    // Cover mode
    const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
    const dw = img.naturalWidth  * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
  }, [frameIndex]);
 
  useEffect(() => { draw(); }, [draw, size]);
 
  const titleOpacity = mapRange(progress, 0, 0.05, 1, 0);
  const showCards    = progress >= P_CARDS_START;
  const progressPct  = `${Math.round(progress * 100)}%`;
  const loadPct      = Math.round((loadedCount / TOTAL_FRAMES) * 100);
 
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: auto; }
        body { background: #000; }
        @keyframes spin  { to { transform: rotate(360deg); } }
        @keyframes nudge {
          0%,100% { transform: translateX(-50%) translateY(0); }
          50%      { transform: translateX(-50%) translateY(8px); }
        }
      `}</style>
 
      <div ref={sceneRef} style={{ height: `${SCROLL_HEIGHT}vh`, background: "#000", position: "relative" }}>
        <div
          ref={wrapRef}
          style={{
            position: "sticky", top: 0, height: "100vh",
            overflow: "hidden", background: "#000",
            opacity: sceneAlpha,
          }}
        >
          {/* Stars */}
          <svg aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
            {Array.from({ length: 100 }).map((_, i) => (
              <circle key={i}
                cx={`${(i * 131.7) % 100}%`} cy={`${(i * 79.3) % 100}%`}
                r={i % 7 === 0 ? 1.2 : 0.6} fill="white"
                opacity={0.04 + (i % 5) * 0.04}
              />
            ))}
          </svg>
 
          {/* Canvas */}
          <canvas
            ref={canvasRef}
            width={size.w} height={size.h}
            style={{
              position: "absolute", inset: 0,
              width: "100%", height: "100%",
              opacity: loaded ? 1 : 0,
              transition: "opacity 0.4s",
            }}
          />
 
          {/* Cards */}
          {showCards && (
            <svg width={size.w} height={size.h}
              style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              {LAYERS.map((layer) => (
                <LayerCard
                  key={layer.id}
                  layer={layer}
                  progress={progress}
                  canvasW={size.w}
                  canvasH={size.h}
                  isMobile={isMobile}
                />
              ))}
            </svg>
          )}
 
          {/* Title */}
          <div style={{
            position: "absolute", top: "10%", left: "50%",
            transform: "translateX(-50%)", textAlign: "center",
            opacity: titleOpacity, pointerEvents: "none", whiteSpace: "nowrap",
          }}>
            <p style={{
              fontSize: 10, letterSpacing: "0.24em", color: "#A8D8EA",
              textTransform: "uppercase", fontFamily: "'DM Sans',sans-serif",
              fontWeight: 600, marginBottom: 10,
            }}>
              A journey to the center
            </p>
            <h1 style={{
              fontFamily: "'Playfair Display',serif",
              fontSize: "clamp(22px,4vw,52px)",
              fontWeight: 700, color: "#fff", lineHeight: 1.1,
            }}>
              Layers of the Earth
            </h1>
          </div>
 
          {/* Loading */}
          {!loaded && (
            <div style={{
              position: "absolute", inset: 0, display: "flex",
              alignItems: "center", justifyContent: "center",
              flexDirection: "column", gap: 16, background: "#000",
            }}>
              <div style={{
                width: 44, height: 44,
                border: "2px solid rgba(255,255,255,.07)",
                borderTop: "2px solid #A8D8EA",
                borderRadius: "50%", animation: "spin 0.9s linear infinite",
              }} />
              <p style={{ color: "rgba(255,255,255,.4)", fontSize: 13,
                fontFamily: "'DM Sans',sans-serif" }}>
                Loading… {loadPct}%
              </p>
              <div style={{ width: 160, height: 2, background: "rgba(255,255,255,.08)", borderRadius: 2 }}>
                <div style={{
                  height: "100%", width: `${loadPct}%`,
                  background: "#A8D8EA", borderRadius: 2, transition: "width 0.2s",
                }} />
              </div>
            </div>
          )}
 
          {/* Scroll hint */}
          <div style={{
            position: "absolute", bottom: 56, left: "50%",
            opacity: progress < 0.03 ? 1 : 0, transition: "opacity 0.5s",
            animation: "nudge 2s ease-in-out infinite",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
            pointerEvents: "none",
          }}>
            <p style={{ fontSize: 10, letterSpacing: "0.16em",
              color: "rgba(255,255,255,.3)", fontFamily: "'DM Sans',sans-serif",
              textTransform: "uppercase" }}>
              Scroll to explore
            </p>
            <svg width="18" height="28" viewBox="0 0 18 28">
              <rect x="1" y="1" width="16" height="26" rx="8"
                fill="none" stroke="rgba(255,255,255,.2)" strokeWidth="1.5" />
              <circle cx="9" cy="8" r="2" fill="#A8D8EA">
                <animate attributeName="cy" values="7;19;7" dur="1.8s" repeatCount="indefinite"/>
                <animate attributeName="opacity" values="1;0;1" dur="1.8s" repeatCount="indefinite"/>
              </circle>
            </svg>
          </div>
 
          {/* Progress bar */}
          <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 2, background: "rgba(255,255,255,.05)" }}>
            <div style={{
              height: "100%", width: progressPct,
              background: "linear-gradient(90deg,#A8D8EA,#6BAED6 20%,#74C476 45%,#A78BCA 60%,#FD8D3C 80%,#FECC5C)",
              transition: "width 0.05s linear",
            }} />
          </div>
 
          {/* Nav dots */}
          <div style={{
            position: "absolute", right: isMobile ? 8 : 18, top: "50%",
            transform: "translateY(-50%)",
            display: "flex", flexDirection: "column", gap: 9,
          }}>
            {LAYERS.map((l) => {
              const active = progress >= l.revealAt && progress < P_OUTRO_START + 0.08;
              return (
                <div key={l.id} title={l.name} style={{
                  width: active ? 7 : 4, height: active ? 7 : 4,
                  borderRadius: "50%",
                  background: active ? l.color : "rgba(255,255,255,.15)",
                  boxShadow: active ? `0 0 8px ${l.color}80` : "none",
                  transition: "all 0.3s ease",
                }} />
              );
            })}
          </div>
 
          {/* Dev counter */}
          <p style={{
            position: "absolute", top: 12, left: 14, fontSize: 10,
            fontFamily: "monospace", color: "rgba(255,255,255,.18)",
            pointerEvents: "none",
          }}>
            frame {frameIndex + 1}/{TOTAL_FRAMES} · {progressPct}
          </p>
        </div>
      </div>
    </>
  );
}