import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Crypto | JuiYuHung",
};

// The market monitor is a self-contained page (public/crypto/monitor.html) with
// its own styles and scripts, so it runs in a frame under the site header.
// Its MAX data comes through /api/max.
export default function Crypto() {
  return (
    <div className="pt-24 md:pt-16 bg-[#060405]">
      <iframe
        src="/crypto/monitor.html"
        title="BTC / ETH market monitor"
        className="block w-full border-0 border-t-2 border-[#f08724] h-[calc(100dvh-6rem)] md:h-[calc(100dvh-4rem)]"
      />
    </div>
  );
}
