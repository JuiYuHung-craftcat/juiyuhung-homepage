import type { Metadata } from "next";
import BtcBacktest from "./btc-backtest";

// Fonts load in the browser rather than at build time, so a Google Fonts hiccup
// can never fail a deploy. System fonts are the fallback.
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Share+Tech+Mono&family=Noto+Serif+JP:wght@900&display=swap";

export const metadata: Metadata = {
  title: "Crypto | JuiYuHung",
};

// Decorative status cluster: a honeycomb of hexagons with a blinking alert cell.
const HexStatus = () => {
  const r = 22;
  const w = Math.sqrt(3) * r;
  const cells = [
    { q: 0, row: 0, state: "on" },
    { q: 1, row: 0, state: "off" },
    { q: 2, row: 0, state: "on" },
    { q: 0.5, row: 1, state: "off" },
    { q: 1.5, row: 1, state: "alert" },
    { q: 1, row: 2, state: "on" },
  ];
  const hex = (cx: number, cy: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
  return (
    <div className="flex items-center gap-3">
      <svg width={w * 3 + 6} height={r * 5.2} aria-hidden="true">
        {cells.map((c) => {
          const cx = r + 3 + c.q * w;
          const cy = r + 3 + c.row * r * 1.5;
          return (
            <polygon
              key={`${c.q}-${c.row}`}
              points={hex(cx, cy)}
              className={c.state === "alert" ? "eva-hex-alert eva-blink" : c.state === "on" ? "eva-hex-on" : "eva-hex-off"}
            />
          );
        })}
      </svg>
      <div className="eva-mono text-[10px] md:text-xs leading-relaxed">
        <p className="eva-dim">STATUS</p>
        <p className="eva-green">ANALYSIS: ACTIVE</p>
        <p className="eva-red">RISK: MONITORED</p>
        <p className="eva-dim">CODE 01-BTC</p>
      </div>
    </div>
  );
};

export default function Crypto() {
  return (
    <div className="eva">
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href={FONTS_URL} precedence="default" />
      <section className="pt-24 pb-12 px-4 mx-auto max-w-5xl relative z-10">
        <div className="eva-stripes h-3 mb-5" />
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div>
            <p className="eva-dim text-[10px] md:text-xs tracking-[0.35em]">SIDE PROJECT // SYSTEM 01</p>
            <h1 className="eva-display eva-title">Crypto</h1>
            <p className="eva-display text-base md:text-2xl tracking-[0.25em] eva-text">
              BTC / USDT strategy &amp; backtest
            </p>
          </div>
          <HexStatus />
        </div>
        <div className="eva-rule my-5" />
        <BtcBacktest />
        <div className="eva-stripes h-3 mt-10" />
      </section>
    </div>
  );
}
