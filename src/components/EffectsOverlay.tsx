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
  type: "ballot" | "top_score" | "boost_bar";
  headline: string;
  subline: string;
  score?: number | null;
  badgeText?: string;
}

interface EffectsOverlayProps {
  toasts: ToastItem[];
  onDismissToast: (id: string) => void;
  celebration: CelebrationPayload | null;
  onCloseCelebration: () => void;
}

const SPICE_PARTICLES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  angle: (i / 24) * Math.PI * 2,
  distance: 95 + (i % 4) * 42,
  size: 6 + (i % 3) * 4,
  color: i % 3 === 0 ? "#F59E0B" : i % 3 === 1 ? "#D9381E" : "#FDE68A",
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

      {/* Functional Celebrations: Boost Bar™ Queue Super-Charge & Sheriff Woody Ballot Seal */}
      <AnimatePresence>
        {celebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onCloseCelebration}
            className="fixed inset-0 z-[130] bg-black/86 backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 0.8, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.88, y: 18, opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 24 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-sm rounded-3xl border border-[#F59E0B]/35 bg-[#121218] p-6 text-center shadow-[0_25px_80px_rgba(0,0,0,0.92)] overflow-hidden"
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
                          repeatDelay: 0.5,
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
                /* REAL BOOST BAR™ (+3 QUEUE POWER) ANIMATION */
                <div className="relative z-10 flex flex-col items-center">
                  <motion.div
                    initial={{ rotate: -20, scale: 0.45, y: -55 }}
                    animate={{
                      rotate: [-6, 5, -3, 0],
                      scale: [1, 1.06, 1],
                      y: [0, -7, 0],
                    }}
                    transition={{
                      duration: 1.8,
                      repeat: Infinity,
                      repeatType: "mirror",
                      ease: "easeInOut",
                    }}
                    className="relative w-40 h-40 rounded-3xl overflow-hidden border-2 border-sky-400/75 shadow-[0_0_40px_rgba(56,189,248,0.45)] mb-4"
                  >
                    <img
                      src="/images/boost-bar.jpg"
                      alt="Boost Bar™ Power-Up"
                      className="w-full h-full object-cover"
                    />
                  </motion.div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/45 text-sky-300 text-[11px] font-bold uppercase tracking-widest mb-2">
                    <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
                    {celebration.badgeText ?? "+3 Queue Power Locked In"}
                  </span>
                  <h3 className="font-display text-2xl font-bold text-[#F5EFE6]">
                    {celebration.headline}
                  </h3>
                  <p className="text-sm text-[#B8AC99] mt-1.5 leading-relaxed">
                    {celebration.subline}
                  </p>
                </div>
              ) : (
                /* SHERIFF WOODY LIAM DYNAMIC BALLOT VERDICT ANIMATION */
                <div className="relative z-10 flex flex-col items-center">
                  <div className="relative mb-4">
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
                      className="w-40 h-40 rounded-3xl overflow-hidden border-2 border-[#F59E0B]/70 shadow-[0_0_38px_rgba(217,56,30,0.45)]"
                    >
                      <img
                        src="/images/woody-liam-curry.jpg"
                        alt="Sheriff Woody Liam Verdict"
                        className="w-full h-full object-cover"
                      />
                    </motion.div>

                    {celebration.score !== undefined &&
                      celebration.score !== null && (
                        <motion.div
                          initial={{ scale: 2.4, rotate: -22, opacity: 0 }}
                          animate={{ scale: 1, rotate: -8, opacity: 1 }}
                          transition={{
                            delay: 0.2,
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
                      ? "New Sheffield #1 Crowned"
                      : "Sheriff Woody's Ballot Reaction"}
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
                Continue
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
