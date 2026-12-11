import type { Metadata } from "next";
import BtcBacktest from "./btc-backtest";

// Fonts load in the browser rather than at build time, so a Google Fonts hiccup
// can never fail a deploy. System fonts are the fallback.
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Share+Tech+Mono&family=Noto+Serif+JP:wght@900&display=swap";

export const metadata: Metadata = {
  title: "Crypto | JuiYuHung",
};

// Animated status cluster: a light sweeps around the honeycomb, a red alert cell
// blinks, and two dashed scan rings rotate in opposite directions.
const HexStatus = () => {
  const r = 22;
  const w = Math.sqrt(3) * r;
  const pad = 16;
  // sweep: position in the light-sweep order (clockwise); null = alert cell
  const cells = [
    { q: 0, row: 0, sweep: 0 },
    { q: 1, row: 0, sweep: 1 },
    { q: 2, row: 0, sweep: 2 },
    { q: 1.5, row: 1, sweep: null },
    { q: 1, row: 2, sweep: 3 },
    { q: 0.5, row: 1, sweep: 4 },
  ];
  const step = 0.45;
  const cycle = step * 5;
  const hex = (cx: number, cy: number) =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }).join(" ");
  const cx0 = pad + r + 3 + w;
  const cy0 = pad + r + 3 + 1.5 * r;
  return (
    <div className="flex items-center gap-3">
      <svg width={w * 3 + 6 + pad * 2} height={r * 5.2 + pad * 2} aria-hidden="true">
        <circle cx={cx0} cy={cy0} r={r * 3.1} className="eva-hex-ring" />
        <circle cx={cx0} cy={cy0} r={r * 2.75} className="eva-hex-ring eva-hex-ring-rev" />
        {cells.map((c) => {
          const cx = pad + r + 3 + c.q * w;
          const cy = pad + r + 3 + c.row * r * 1.5;
          return c.sweep === null ? (
            <polygon key={`${c.q}-${c.row}`} points={hex(cx, cy)} className="eva-hex-alert eva-blink" />
          ) : (
            <polygon
              key={`${c.q}-${c.row}`}
              points={hex(cx, cy)}
              className="eva-hex-cell"
              style={{ animationDelay: `${c.sweep * step}s`, animationDuration: `${cycle}s` }}
            />
          );
        })}
      </svg>
      <div className="eva-mono text-[10px] md:text-xs leading-relaxed">
        <p className="eva-dim">STATUS</p>
        <p className="eva-green">
          ANALYSIS: ACTIVE<span className="eva-blink">_</span>
        </p>
        <p className="eva-red">RISK: MONITORED</p>
        <p className="eva-dim">
          SCAN <span className="eva-scan-bar" />
        </p>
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
