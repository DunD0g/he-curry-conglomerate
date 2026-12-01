"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X, Zap } from "lucide-react";

export interface ToastItem {
  id: string;
  title: string;
  subtitle?: string;
  tone?: "crimson" | "gold" | "boost" | "alert";
}

export interface CelebrationPayload {
  type: "ballot" | "top_score" | "boost_bar" | "woody_feast";
  headline: string;
  subline: string;
  score?: number | null;
}

interface EffectsOverlayProps {
  toasts: ToastItem[];
  onDismissToast: (id: string) => void;
  celebration: CelebrationPayload | null;
  onCloseCelebration: () => void;
  boostCount: number;
}

const SPICE_PARTICLES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  angle: (i / 24) * Math.PI * 2,
  distance: 95 + (i % 4) * 42,
  size: 6 + (i % 3) * 4,
  color:
    i % 3 === 0
      ? "#F59E0B"
      : i % 3 === 1
      ? "#D9381E"
      : "#FDE68A",
  delay: (i % 5) * 0.04,
}));

const BOOST_SPARKS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: -140 + ((i * 37) % 280),
  y: -150 + ((i * 53) % 260),
  delay: (i % 6) * 0.05,
  color: i % 2 === 0 ? "#38BDF8" : "#F59E0B",
}));

export function EffectsOverlay({
  toasts,
  onDismissToast,
  celebration,
  onCloseCelebration,
  boostCount,
}: EffectsOverlayProps) {
  return (
    <>
      {/* Toast Stack */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] w-[calc(100%-24px)] max-w-md pointer-events-none flex flex-col gap-2 pt-safe">
        <AnimatePresence>
          {toasts.map((toast) => {
            const borderTone =
              toast.tone === "boost"
                ? "border-sky-400/50 bg-[#0F172A]/95"
                : toast.tone === "alert"
                ? "border-red-500/60 bg-[#231012]/95"
                : toast.tone === "gold"
                ? "border-[#F59E0B]/55 bg-[#1B1610]/95"
                : "border-[#D9381E]/55 bg-[#1A1315]/95";

            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -24, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -18, scale: 0.94 }}
                transition={{ type: "spring", stiffness: 420, damping: 28 }}
                className={`pointer-events-auto rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-md flex items-start gap-3 ${borderTone}`}
              >
                <div className="mt-0.5 shrink-0">
                  {toast.tone === "boost" ? (
                    <Zap className="w-4 h-4 text-sky-400" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#F59E0B]" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#F5EFE6] leading-snug">
                    {toast.title}
                  </p>
                  {toast.subtitle && (
                    <p className="text-xs text-[#B8AC99] mt-0.5 leading-snug">
                      {toast.subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDismissToast(toast.id)}
                  className="text-[#8B8071] hover:text-[#F5EFE6] p-1 -m-1"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Fullscreen Celebrations: Woody Liam Curry Feast & Boost Bar™ Drop */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCloseCelebration}
            className="fixed inset-0 z-[130] bg-black/82 backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.72, y: 36, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.82, y: 24, opacity: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-3xl border border-[#F59E0B]/35 bg-[#121218] p-6 text-center shadow-[0_25px_80px_rgba(0,0,0,0.9)] overflow-hidden"
            >
              {/* Particle Burst */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                {celebration.type === "boost_bar"
                  ? BOOST_SPARKS.map((p) => (
                      <motion.span
                        key={p.id}
                        initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                        animate={{
                          x: p.x,
                          y: p.y,
                          scale: [0, 1.4, 0],
                          opacity: [1, 1, 0],
                        }}
                        transition={{
                          duration: 1.15,
                          delay: p.delay,
                          repeat: Infinity,
                          repeatDelay: 0.6,
                        }}
                        className="absolute w-2.5 h-2.5 rounded-full"
                        style={{
                          backgroundColor: p.color,
                          boxShadow: `0 0 12px ${p.color}`,
                        }}
                      />
                    ))
                  : SPICE_PARTICLES.map((p) => (
                      <motion.span
                        key={p.id}
                        initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                        animate={{
                          x: Math.cos(p.angle) * p.distance,
                          y: Math.sin(p.angle) * p.distance,
                          scale: [0, 1.3, 0.2],
                          opacity: [1, 0.95, 0],
                        }}
                        transition={{
                          duration: 1.25,
                          delay: p.delay,
                          ease: "easeOut",
                        }}
                        className="absolute rounded-full"
                        style={{
                          width: p.size,
                          height: p.size,
                          backgroundColor: p.color,
                          boxShadow: `0 0 10px ${p.color}`,
                        }}
                      />
                    ))}
              </div>

              {celebration.type === "boost_bar" ? (
                /* BOOST BAR™ HYPER-DROP ANIMATION */
                <div className="relative z-10 flex flex-col items-center">
                  <motion.div
                    initial={{ rotate: -22, scale: 0.4, y: -70 }}
                    animate={{
                      rotate: [-8, 6, -4, 0],
                      scale: [1, 1.07, 1],
                      y: [0, -8, 0],
                    }}
                    transition={{
                      duration: 1.8,
                      repeat: Infinity,
                      repeatType: "mirror",
                      ease: "easeInOut",
                    }}
                    className="relative w-44 h-44 rounded-3xl overflow-hidden border-2 border-sky-400/70 shadow-[0_0_40px_rgba(56,189,248,0.45)] mb-4"
                  >
                    <img
                      src="/images/boost-bar.jpg"
                      alt="Sacred Boost Bar™"
                      className="w-full h-full object-cover"
                    />
                  </motion.div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] font-bold uppercase tracking-widest mb-2">
                    <Zap className="w-3.5 h-3.5" /> Official Boost Bar™ Protocol
                  </span>
                  <h3 className="font-display text-2xl font-bold text-[#F5EFE6] tracking-wide">
                    {celebration.headline}
                  </h3>
                  <p className="text-sm text-[#B8AC99] mt-1.5 leading-relaxed">
                    {celebration.subline}
                  </p>

                  {/* Animated Glucose Recovery Bar */}
                  <div className="w-full mt-4 bg-[#0B0B0E] rounded-2xl p-3 border border-sky-400/25">
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-wider mb-1.5">
                      <span className="text-sky-300 font-semibold">
                        Conglomerate Boost Level
                      </span>
                      <span className="font-mono-num text-[#F59E0B] font-bold">
                        100% BOOSTED (#{boostCount})
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <motion.div
                        initial={{ width: "0%" }}
                        animate={{ width: "100%" }}
                        transition={{ duration: 0.9, ease: "easeOut" }}
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-400 to-[#F59E0B]"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                /* WOODY LIAM EATING CURRY CELEBRATION ANIMATION */
                <div className="relative z-10 flex flex-col items-center">
                  <div className="relative mb-4">
                    {/* Animated Steam Wisps */}
                    <motion.div
                      animate={{ y: [-2, -16, -2], opacity: [0.3, 0.85, 0.3] }}
                      transition={{ duration: 2.1, repeat: Infinity }}
                      className="absolute -top-3 left-1/2 -translate-x-1/2 text-lg pointer-events-none"
                    >
                      🌶️ ✨ 🍛
                    </motion.div>

                    {/* Woody Liam animated eating bob & chew */}
                    <motion.div
                      animate={{
                        y: [0, -7, 0, -4, 0],
                        rotate: [-2.5, 2.5, -1.5, 2, -2.5],
                        scale: [1, 1.04, 0.99, 1.03, 1],
                      }}
                      transition={{
                        duration: 1.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="w-44 h-44 rounded-3xl overflow-hidden border-2 border-[#F59E0B]/70 shadow-[0_0_40px_rgba(217,56,30,0.45)]"
                    >
                      <img
                        src="/images/woody-liam-curry.jpg"
                        alt="Sheriff Woody Liam eating curry"
                        className="w-full h-full object-cover"
                      />
                    </motion.div>

                    {/* Wax Seal Stamp Slam */}
                    {celebration.score !== undefined &&
                      celebration.score !== null && (
                        <motion.div
                          initial={{ scale: 2.6, rotate: -25, opacity: 0 }}
                          animate={{ scale: 1, rotate: -8, opacity: 1 }}
                          transition={{
                            delay: 0.25,
                            type: "spring",
                            stiffness: 420,
                            damping: 18,
                          }}
                          className="absolute -bottom-3 -right-3 w-16 h-16 rounded-full bg-gradient-to-br from-[#D9381E] to-[#7F1D1D] border-2 border-[#F59E0B] flex flex-col items-center justify-center shadow-[0_6px_24px_rgba(217,56,30,0.6)]"
                        >
                          <span className="font-mono-num text-lg font-extrabold text-[#F5EFE6] leading-none">
                            {celebration.score.toFixed(1)}
                          </span>
                          <span className="text-[8px] uppercase tracking-wider text-[#FDE68A] font-bold">
                            SEALED
                          </span>
                        </motion.div>
                      )}
                  </div>

                  <span className="text-[11px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold mb-1">
                    {celebration.type === "top_score"
                      ? "New Supreme Leader Crowned"
                      : celebration.type === "woody_feast"
                      ? "Sheriff Woody Approves"
                      : "Council Wax Seal Applied"}
                  </span>
                  <h3 className="font-display text-2xl font-bold text-[#F5EFE6]">
                    {celebration.headline}
                  </h3>
                  <p className="text-sm text-[#B8AC99] mt-1.5 leading-relaxed">
                    {celebration.subline}
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={onCloseCelebration}
                className="relative z-10 mt-5 w-full py-3 rounded-2xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-[#F5EFE6] font-semibold text-sm tracking-wide shadow-lg active:scale-[0.98] transition"
              >
                Return to Council Chambers
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
