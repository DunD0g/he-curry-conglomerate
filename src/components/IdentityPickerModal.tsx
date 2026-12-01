"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, ShieldCheck, X } from "lucide-react";
import type { MemberPublic } from "@/types";

interface IdentityPickerModalProps {
  open: boolean;
  canDismiss: boolean;
  members: MemberPublic[];
  activeMemberId: string | null;
  onSelect: (memberId: string) => void;
  onClose: () => void;
}

export function IdentityPickerModal({
  open,
  canDismiss,
  members,
  activeMemberId,
  onSelect,
  onClose,
}: IdentityPickerModalProps) {
  const [pinTarget, setPinTarget] = useState<MemberPublic | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleSeatClick = (member: MemberPublic) => {
    if (member.id === activeMemberId) {
      onClose();
      return;
    }
    if (member.hasPin) {
      setPinTarget(member);
      setPinInput("");
      setPinError(null);
    } else {
      onSelect(member.id);
    }
  };

  const handleVerifyPin = async (code: string) => {
    if (!pinTarget) return;
    setVerifying(true);
    setPinError(null);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: pinTarget.id, pin: code }),
      });
      if (!res.ok) {
        setPinError("Wrong 4-digit seal PIN. No ballot sabotage allowed.");
        setPinInput("");
        return;
      }
      const chosenId = pinTarget.id;
      setPinTarget(null);
      setPinInput("");
      onSelect(chosenId);
    } catch {
      setPinError("Connection error while checking PIN.");
    } finally {
      setVerifying(false);
    }
  };

  const handleDigit = (d: string) => {
    if (verifying || pinInput.length >= 4) return;
    const next = pinInput + d;
    setPinInput(next);
    setPinError(null);
    if (next.length === 4) {
      void handleVerifyPin(next);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
        >
          <motion.div
            initial={{ y: 50, scale: 0.96, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 40, scale: 0.96, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-md rounded-3xl border border-[#F59E0B]/25 bg-[#121218] p-5 pb-safe shadow-2xl"
          >
            {!pinTarget ? (
              <>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src="/images/wax-seal.jpg"
                      alt="The Curry Conglomerate Seal"
                      className="w-12 h-12 rounded-2xl border border-[#F59E0B]/40 object-cover"
                    />
                    <div>
                      <p className="text-[10px] font-display uppercase tracking-[0.25em] text-[#F59E0B] font-bold">
                        The Curry Conglomerate
                      </p>
                      <h2 className="font-display text-xl font-bold text-[#F5EFE6]">
                        Claim Your Council Seat
                      </h2>
                    </div>
                  </div>
                  {canDismiss && (
                    <button
                      type="button"
                      onClick={onClose}
                      className="p-2 rounded-xl bg-white/5 text-[#A99D8C] hover:text-[#F5EFE6]"
                      aria-label="Close seat selector"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#A99D8C] mb-4 leading-relaxed">
                  Select who you are so your ballots, upvotes, and spice decrees
                  are signed under your name. Switch anytime from the top bar.
                </p>

                <div className="space-y-2.5">
                  {members.map((member) => {
                    const isActive = member.id === activeMemberId;
                    return (
                      <motion.button
                        key={member.id}
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleSeatClick(member)}
                        className={`w-full flex items-center gap-3.5 p-3.5 rounded-2xl border text-left transition ${
                          isActive
                            ? "bg-[#D9381E]/18 border-[#D9381E]/70 shadow-[0_0_20px_rgba(217,56,30,0.2)]"
                            : "bg-[#191922] border-white/8 hover:border-[#F59E0B]/35"
                        }`}
                      >
                        {member.isWoody ? (
                          <img
                            src="/images/woody-liam-curry.jpg"
                            alt={member.name}
                            className="w-11 h-11 rounded-xl object-cover border border-[#F59E0B]/50 shrink-0"
                          />
                        ) : (
                          <div
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 border border-white/10"
                            style={{ backgroundColor: `${member.accentColor}22` }}
                          >
                            {member.avatarEmoji}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#F5EFE6] text-base">
                              {member.name}
                            </span>
                            {isActive && (
                              <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#D9381E] text-white font-bold">
                                Active
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#F59E0B] truncate">
                            {member.nickname}
                          </p>
                        </div>
                        {member.hasPin ? (
                          <div className="flex items-center gap-1 text-[11px] text-[#A99D8C] bg-white/5 px-2.5 py-1 rounded-full">
                            <Lock className="w-3 h-3 text-[#F59E0B]" />
                            PIN
                          </div>
                        ) : (
                          <ShieldCheck className="w-4 h-4 text-[#7D7366] shrink-0" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </>
            ) : (
              /* 4-DIGIT PIN UNLOCK PAD */
              <div className="text-center">
                <div className="flex items-center justify-between mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setPinTarget(null);
                      setPinInput("");
                      setPinError(null);
                    }}
                    className="text-xs text-[#A99D8C] hover:text-[#F5EFE6] px-2 py-1"
                  >
                    ← Back
                  </button>
                  <span className="text-xs font-display uppercase tracking-widest text-[#F59E0B]">
                    Seat Protected
                  </span>
                  <div className="w-10" />
                </div>

                <h3 className="font-display text-lg font-bold text-[#F5EFE6]">
                  Unlock {pinTarget.name}&apos;s Seat
                </h3>
                <p className="text-xs text-[#A99D8C] mt-1">
                  Enter 4-digit Council PIN
                </p>

                <div className="flex justify-center gap-3 my-5">
                  {[0, 1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className={`w-11 h-12 rounded-2xl border flex items-center justify-center font-mono-num text-xl font-bold ${
                        pinInput.length > idx
                          ? "border-[#F59E0B] bg-[#F59E0B]/15 text-[#F5EFE6]"
                          : "border-white/15 bg-[#191922] text-[#525263]"
                      }`}
                    >
                      {pinInput.length > idx ? "•" : ""}
                    </div>
                  ))}
                </div>

                {pinError && (
                  <p className="text-xs text-red-400 mb-3">{pinError}</p>
                )}

                <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map(
                    (key, idx) =>
                      key === "" ? (
                        <div key={idx} />
                      ) : (
                        <button
                          key={key}
                          type="button"
                          disabled={verifying}
                          onClick={() =>
                            key === "⌫"
                              ? setPinInput((prev) => prev.slice(0, -1))
                              : handleDigit(key)
                          }
                          className="h-14 rounded-2xl bg-[#1B1B24] border border-white/10 text-lg font-mono-num font-bold text-[#F5EFE6] active:scale-95 transition"
                        >
                          {key}
                        </button>
                      )
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
