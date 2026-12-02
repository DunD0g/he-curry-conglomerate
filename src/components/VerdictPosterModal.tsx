"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Newspaper, Share2, X } from "lucide-react";
import { getVerdictLabel, SCORE_CATEGORIES } from "@/lib/scoring";
import type { RestaurantWithStats } from "@/types";

interface VerdictPosterModalProps {
  restaurant: RestaurantWithStats | null;
  onClose: () => void;
  onToast: (title: string, subtitle?: string) => void;
}

function buildAutoHeadline(r: RestaurantWithStats): string {
  const { stats } = r;
  if (stats.noWipesViolations > 0 && (stats.avgZeroBeerPrice ?? 0) >= 4) {
    return `EXPOSED: NO WIPES & £${stats.avgZeroBeerPrice!.toFixed(
      2
    )} 0% PINT ROBBERY`;
  }
  if (stats.noWipesViolations > 0) {
    return `SCANDAL: ${stats.noWipesViolations} NO-WIPES VIOLATIONS RECORDED`;
  }
  if ((stats.overallAverage ?? 0) >= 8.2) {
    return `SHEFFIELD ROYALTY: COUNCIL CROWNED AN ELITE FEAST`;
  }
  if (stats.controversyScore >= 55) {
    return `COUNCIL DIVIDED: ${stats.controversyScore}% CONTROVERSY CLASH`;
  }
  if ((stats.avgZeroBeerPrice ?? 0) >= 4) {
    return `DRINKS AUDIT: £${stats.avgZeroBeerPrice!.toFixed(
      2
    )} FOR A 0% SPARKS OUTRAGE`;
  }
  return `OFFICIAL SHEFFIELD COUNCIL AUDIT COMPLETED`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function VerdictPosterModal({
  restaurant,
  onClose,
  onToast,
}: VerdictPosterModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [headline, setHeadline] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);

  const defaultHeadline = useMemo(
    () => (restaurant ? buildAutoHeadline(restaurant) : ""),
    [restaurant]
  );

  useEffect(() => {
    if (restaurant) {
      setHeadline(defaultHeadline);
    }
  }, [restaurant, defaultHeadline]);

  useEffect(() => {
    if (!restaurant) return;
    let cancelled = false;

    async function renderPoster() {
      if (!restaurant) return;
      setRendering(true);
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 1080;
      const H = 1350;
      const { stats } = restaurant;
      const verdict = getVerdictLabel(stats.overallAverage);

      // 1. Deep Obsidian Base + Crimson/Saffron Radial Glows
      ctx.fillStyle = "#0B0B0E";
      ctx.fillRect(0, 0, W, H);

      const g1 = ctx.createRadialGradient(180, 120, 10, 180, 120, 560);
      g1.addColorStop(0, "rgba(217, 56, 30, 0.28)");
      g1.addColorStop(1, "rgba(11, 11, 14, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const g2 = ctx.createRadialGradient(920, 1200, 10, 920, 1200, 540);
      g2.addColorStop(0, "rgba(245, 158, 11, 0.22)");
      g2.addColorStop(1, "rgba(11, 11, 14, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      // Ornate Gold Outer Frame
      ctx.strokeStyle = "rgba(245, 158, 11, 0.42)";
      ctx.lineWidth = 4;
      drawRoundedRect(ctx, 32, 32, W - 64, H - 64, 34);
      ctx.stroke();

      ctx.strokeStyle = "rgba(217, 56, 30, 0.35)";
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 28);
      ctx.stroke();

      // 2. Top Syndicate Masthead
      ctx.textAlign = "center";
      ctx.fillStyle = "#F59E0B";
      ctx.font = "700 22px Georgia, serif";
      ctx.fillText(
        "THE CURRY CONGLOMERATE  ·  SHEFFIELD OFFICIAL VERDICT",
        W / 2,
        96
      );

      ctx.fillStyle = "#A99D8C";
      ctx.font = "600 18px system-ui, -apple-system, sans-serif";
      const dateLine = `${restaurant.area.toUpperCase()} (${restaurant.postcode})${
        restaurant.visitDate ? `  ·  CONCLAVE ${restaurant.visitDate}` : ""
      }`;
      ctx.fillText(dateLine, W / 2, 128);

      // 3. Hero Image (Group Photo or Crimson Wax Seal)
      const heroX = 76;
      const heroY = 156;
      const heroW = W - 152;
      const heroH = 420;
      const groupPhoto =
        restaurant.photos.find((p) => p.kind === "group") ??
        restaurant.photos[0] ??
        null;

      ctx.save();
      drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 28);
      ctx.clip();

      ctx.fillStyle = "#14141C";
      ctx.fillRect(heroX, heroY, heroW, heroH);

      try {
        const imgSrc = groupPhoto ? groupPhoto.dataUrl : "/images/wax-seal.jpg";
        const img = await loadImage(imgSrc);
        if (groupPhoto) {
          // Cover crop
          const scale = Math.max(heroW / img.width, heroH / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(
            img,
            heroX + (heroW - dw) / 2,
            heroY + (heroH - dh) / 2,
            dw,
            dh
          );
        } else {
          // Centered wax seal artwork
          const sealSize = 330;
          ctx.drawImage(
            img,
            W / 2 - sealSize / 2,
            heroY + (heroH - sealSize) / 2 - 10,
            sealSize,
            sealSize
          );
        }
      } catch {
        // Fallback solid card
      }

      // Vignette overlay at bottom of hero
      const vig = ctx.createLinearGradient(0, heroY + 180, 0, heroY + heroH);
      vig.addColorStop(0, "rgba(11, 11, 14, 0)");
      vig.addColorStop(1, "rgba(11, 11, 14, 0.92)");
      ctx.fillStyle = vig;
      ctx.fillRect(heroX, heroY, heroW, heroH);

      // Restaurant Title overlaid at bottom-left of Hero
      ctx.textAlign = "left";
      ctx.fillStyle = "#F5EFE6";
      ctx.font = "800 54px Georgia, serif";
      ctx.fillText(restaurant.name.toUpperCase(), heroX + 30, heroY + heroH - 58);

      ctx.fillStyle = "#FDE68A";
      ctx.font = "700 20px system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `${verdict.title.toUpperCase()}  ·  ${stats.ballotsCast}/${stats.totalCouncil} COUNCIL BALLOTS`,
        heroX + 32,
        heroY + heroH - 24
      );
      ctx.restore();

      // Hero frame border
      ctx.strokeStyle = "rgba(245, 158, 11, 0.35)";
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 28);
      ctx.stroke();

      // 4. Wax-Seal Score Stamp (Top-Right over Hero)
      const stampX = heroX + heroW - 104;
      const stampY = heroY + 104;
      const stampR = 78;

      ctx.save();
      ctx.shadowColor = "rgba(217, 56, 30, 0.7)";
      ctx.shadowBlur = 28;
      const sealGrad = ctx.createLinearGradient(
        stampX - stampR,
        stampY - stampR,
        stampX + stampR,
        stampY + stampR
      );
      sealGrad.addColorStop(0, "#EF4444");
      sealGrad.addColorStop(0.55, "#B91C1C");
      sealGrad.addColorStop(1, "#7F1D1D");
      ctx.fillStyle = sealGrad;
      ctx.beginPath();
      ctx.arc(stampX, stampY, stampR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = "#F59E0B";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(stampX, stampY, stampR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#F5EFE6";
      ctx.font = "800 52px ui-monospace, Menlo, monospace";
      ctx.fillText(
        stats.overallAverage !== null ? stats.overallAverage.toFixed(2) : "—",
        stampX,
        stampY + 12
      );
      ctx.fillStyle = "#FDE68A";
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.fillText("OUT OF 10", stampX, stampY + 40);

      // 5. Punchy Newspaper Headline Strip
      const hlY = 606;
      ctx.fillStyle = "#191316";
      drawRoundedRect(ctx, 76, hlY, W - 152, 74, 18);
      ctx.fill();
      ctx.strokeStyle = "rgba(217, 56, 30, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#F5EFE6";
      ctx.font = "800 25px system-ui, -apple-system, sans-serif";
      const displayHeadline = (headline || defaultHeadline).slice(0, 52);
      ctx.fillText(displayHeadline, W / 2, hlY + 46);

      // 6. Audit Pill Row
      const pills: Array<{ text: string; bg: string; color: string }> = [];
      if (stats.avgPricePerPerson !== null) {
        pills.push({
          text: `£${stats.avgPricePerPerson.toFixed(0)} PER PERSON`,
          bg: "#1D1D28",
          color: "#F5EFE6",
        });
      }
      if (stats.pricePerPoint !== null) {
        pills.push({
          text: `£${stats.pricePerPoint.toFixed(2)} / POINT`,
          bg: "#282012",
          color: "#FDE68A",
        });
      }
      if (stats.noWipesViolations > 0) {
        pills.push({
          text: `NO WIPES (${stats.noWipesViolations})`,
          bg: "#3B1214",
          color: "#FCA5A5",
        });
      } else if (stats.hotWipesConfirmations > 0) {
        pills.push({
          text: "HOT WIPES CONFIRMED",
          bg: "#112920",
          color: "#6EE7B7",
        });
      }
      if (stats.avgZeroBeerPrice !== null) {
        pills.push({
          text: `0% PINT: £${stats.avgZeroBeerPrice.toFixed(2)}`,
          bg: stats.avgZeroBeerPrice >= 4 ? "#3B1513" : "#1D1D28",
          color: stats.avgZeroBeerPrice >= 4 ? "#FCA5A5" : "#F5EFE6",
        });
      }

      if (pills.length > 0) {
        const pillY = 702;
        const pillH = 44;
        const gap = 14;
        ctx.font = "700 17px ui-monospace, monospace";
        const widths = pills.map((p) => ctx.measureText(p.text).width + 38);
        const totalW =
          widths.reduce((a, b) => a + b, 0) + gap * (pills.length - 1);
        let curX = (W - totalW) / 2;

        pills.forEach((pill, i) => {
          const pw = widths[i];
          ctx.fillStyle = pill.bg;
          drawRoundedRect(ctx, curX, pillY, pw, pillH, 22);
          ctx.fill();
          ctx.fillStyle = pill.color;
          ctx.textAlign = "center";
          ctx.fillText(pill.text, curX + pw / 2, pillY + 28);
          curX += pw + gap;
        });
      }

      // 7. 8-Category Breakdown Grid (2 columns × 4 rows)
      const gridTop = 776;
      const colW = (W - 152 - 28) / 2;
      SCORE_CATEGORIES.forEach((cat, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 76 + col * (colW + 28);
        const y = gridTop + row * 72;
        const val = stats.categoryAverages[cat.key];

        ctx.fillStyle = "#14141D";
        drawRoundedRect(ctx, x, y, colW, 58, 16);
        ctx.fill();

        ctx.textAlign = "left";
        ctx.fillStyle = "#C7BCAE";
        ctx.font = "600 19px system-ui, sans-serif";
        ctx.fillText(cat.label, x + 18, y + 28);

        ctx.textAlign = "right";
        ctx.fillStyle = "#F5EFE6";
        ctx.font = "800 22px ui-monospace, monospace";
        ctx.fillText(val !== null ? val.toFixed(1) : "—", x + colW - 18, y + 29);

        // Bar track
        const barX = x + 18;
        const barY = y + 40;
        const barW = colW - 36;
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        drawRoundedRect(ctx, barX, barY, barW, 8, 4);
        ctx.fill();

        if (val !== null) {
          const fillW = Math.max(12, (val / 10) * barW);
          const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
          barGrad.addColorStop(0, "#D9381E");
          barGrad.addColorStop(1, "#F59E0B");
          ctx.fillStyle = barGrad;
          drawRoundedRect(ctx, barX, barY, fillW, 8, 4);
          ctx.fill();
        }
      });

      // 8. Bottom Syndicate Callout Cards (Most Generous / Harshest Critic / Controversy)
      const botY = 1084;
      const cardW = (W - 152 - 32) / 3;
      const cards = [
        {
          label: "MOST GENEROUS",
          title: stats.mostGenerous?.memberName ?? "—",
          sub: stats.mostGenerous
            ? `${stats.mostGenerous.average.toFixed(2)} / 10`
            : "—",
          accent: "#34D399",
        },
        {
          label: "HARSHEST CRITIC",
          title: stats.harshestCritic?.memberName ?? "—",
          sub: stats.harshestCritic
            ? `${stats.harshestCritic.average.toFixed(2)} / 10`
            : "—",
          accent: "#F87171",
        },
        {
          label: "CONTROVERSY",
          title: `${stats.controversyScore}%`,
          sub: stats.controversyLabel,
          accent: "#F59E0B",
        },
      ];

      cards.forEach((c, idx) => {
        const cx = 76 + idx * (cardW + 16);
        ctx.fillStyle = "#15151F";
        drawRoundedRect(ctx, cx, botY, cardW, 134, 20);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.1)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = c.accent;
        ctx.font = "800 15px system-ui, sans-serif";
        ctx.fillText(c.label, cx + cardW / 2, botY + 34);

        ctx.fillStyle = "#F5EFE6";
        ctx.font = "800 26px Georgia, serif";
        ctx.fillText(c.title.slice(0, 15), cx + cardW / 2, botY + 76);

        ctx.fillStyle = "#B8AC99";
        ctx.font = "700 18px ui-monospace, monospace";
        ctx.fillText(c.sub, cx + cardW / 2, botY + 108);
      });

      // Footer Signature
      ctx.textAlign = "center";
      ctx.fillStyle = "#7D7366";
      ctx.font = "600 17px ui-monospace, monospace";
      ctx.fillText(
        "SEALED BY THE SHEFFIELD CURRY COUNCIL  ·  the-curry-conglomerate.vercel.app",
        W / 2,
        1274
      );

      if (!cancelled) {
        canvasRef.current = canvas;
        setPreviewUrl(canvas.toDataURL("image/png"));
        setRendering(false);
      }
    }

    void renderPoster();
    return () => {
      cancelled = true;
    };
  }, [restaurant, headline, defaultHeadline]);

  const handleSaveOrShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !restaurant) return;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png")
    );
    if (!blob) return;

    const filename = `${restaurant.id}-verdict.png`;
    const file = new File([blob], filename, { type: "image/png" });

    // Try native iPhone Share Sheet (Save Image / WhatsApp / IG Stories) first!
    if (
      typeof navigator !== "undefined" &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          title: `${restaurant.name} — Official Curry Conglomerate Verdict`,
          files: [file],
        });
        return;
      } catch {
        // Fallback to download if user dismissed or unsupported
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onToast(
      "Verdict Poster Saved!",
      `${filename} ready to drop into WhatsApp.`
    );
  };

  return (
    <AnimatePresence>
      {restaurant && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-[135] bg-black/90 backdrop-blur-md flex items-end sm:items-center justify-center p-3"
        >
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-3xl border border-[#F59E0B]/35 bg-[#121218] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-[#F59E0B]" />
                <div>
                  <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                    Syndicate Press
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
                    Verdict Poster PNG
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/8 text-[#A99D8C]"
                aria-label="Close poster generator"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div>
                <label className="text-[10px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                  Front-Page Headline (Editable)
                </label>
                <input
                  type="text"
                  maxLength={52}
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs font-bold text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                />
              </div>

              <div className="rounded-2xl overflow-hidden border border-white/12 bg-[#0B0B0E] aspect-[4/5] flex items-center justify-center">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={`${restaurant.name} Syndicate Verdict Poster`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <p className="text-xs text-[#8B8071]">
                    {rendering ? "Printing Syndicate Front Page..." : "Preparing..."}
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 pb-safe border-t border-white/10 bg-[#15151E]">
              <button
                type="button"
                disabled={!previewUrl}
                onClick={() => void handleSaveOrShare()}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-white font-display font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition disabled:opacity-45"
              >
                <Share2 className="w-4 h-4 text-[#FDE68A]" />
                <Download className="w-4 h-4 text-[#FDE68A]" />
                Save / Share Verdict Poster (PNG)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
