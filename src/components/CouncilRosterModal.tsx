"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Database, KeyRound, Lock, Unlock, X } from "lucide-react";
import type { AppBootstrapPayload, MemberPublic } from "@/types";

interface CouncilRosterModalProps {
  open: boolean;
  members: MemberPublic[];
  activeMemberId: string | null;
  storageMode: AppBootstrapPayload["storageMode"];
  onUpdated: (data: AppBootstrapPayload, msg: string) => void;
  onClose: () => void;
}

const EMOJI_CHOICES = ["👑", "🍺", "🤠", "🌶️", "🍫", "🔥", "🍛", "🧄", "🦁", "🏆"];

export function CouncilRosterModal({
  open,
  members,
  activeMemberId,
  storageMode,
  onUpdated,
  onClose,
}: CouncilRosterModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [emoji, setEmoji] = useState("🌶️");
  const [pinMode, setPinMode] = useState<"keep" | "set" | "clear">("keep");
  const [newPin, setNewPin] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startEditing = (m: MemberPublic) => {
    setEditingId(m.id);
    setNickname(m.nickname);
    setEmoji(m.avatarEmoji);
    setPinMode("keep");
    setNewPin("");
    setCurrentPin("");
    setError(null);
  };

  const handleSave = async (member: MemberPublic) => {
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        memberId: member.id,
        nickname,
        avatarEmoji: emoji,
      };
      if (pinMode === "set") {
        if (!/^\d{4}$/.test(newPin)) {
          setError("PIN must be exactly 4 digits");
          setSaving(false);
          return;
        }
        payload.pin = newPin;
        if (member.hasPin) payload.currentPin = currentPin;
      } else if (pinMode === "clear") {
        payload.pin = null;
        if (member.hasPin) payload.currentPin = currentPin;
      }

      const res = await fetch("/api/members", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not save changes");
        return;
      }
      setEditingId(null);
      onUpdated(json.data, `${member.name}'s Council title updated.`);
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[105] bg-black/82 backdrop-blur-md flex items-end sm:items-center justify-center p-3"
        >
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-3xl border border-[#F59E0B]/25 bg-[#121218] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                  High Council Registry
                </p>
                <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
                  Nicknames, Titles & PIN Locks
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/5 text-[#A99D8C] hover:text-[#F5EFE6]"
                aria-label="Close roster"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 pb-safe">
              {members.map((member) => {
                const isEditing = editingId === member.id;
                const isMe = member.id === activeMemberId;
                return (
                  <div
                    key={member.id}
                    className={`rounded-2xl border p-3.5 transition ${
                      isEditing
                        ? "border-[#F59E0B]/55 bg-[#1B1A22]"
                        : "border-white/8 bg-[#16161E]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {member.isWoody ? (
                        <img
                          src="/images/woody-liam-curry.jpg"
                          alt={member.name}
                          className="w-11 h-11 rounded-xl object-cover border border-[#F59E0B]/45"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-white/5 flex items-center justify-center text-xl">
                          {member.avatarEmoji}
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#F5EFE6] text-sm">
                            {member.name}
                          </span>
                          {isMe && (
                            <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#D9381E]/30 text-[#FCA5A5] font-bold">
                              You
                            </span>
                          )}
                          {member.hasPin && (
                            <Lock className="w-3 h-3 text-[#F59E0B]" />
                          )}
                        </div>
                        <p className="text-xs text-[#F59E0B] truncate">
                          {member.nickname}
                        </p>
                      </div>
                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => startEditing(member)}
                          className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/12 text-xs font-semibold text-[#F5EFE6]"
                        >
                          Edit
                        </button>
                      )}
                    </div>

                    {isEditing && (
                      <div className="mt-3.5 pt-3.5 border-t border-white/10 space-y-3">
                        <div>
                          <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                            Council Title / Funny Nickname
                          </label>
                          <input
                            type="text"
                            value={nickname}
                            onChange={(e) => setNickname(e.target.value)}
                            maxLength={60}
                            placeholder="e.g. Grand Vizier of Popadoms"
                            className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2.5 text-sm text-[#F5EFE6] focus:border-[#F59E0B] outline-none"
                          />
                        </div>

                        {!member.isWoody && (
                          <div>
                            <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1.5">
                              Seat Sigil
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {EMOJI_CHOICES.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => setEmoji(em)}
                                  className={`w-9 h-9 rounded-xl text-base flex items-center justify-center border ${
                                    emoji === em
                                      ? "border-[#F59E0B] bg-[#F59E0B]/20"
                                      : "border-white/10 bg-[#0B0B0E]"
                                  }`}
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="rounded-xl bg-[#0B0B0E] border border-white/10 p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#F5EFE6] flex items-center gap-1.5">
                              <KeyRound className="w-3.5 h-3.5 text-[#F59E0B]" />
                              Anti-Sabotage 4-Digit PIN
                            </span>
                            <div className="flex gap-1">
                              <button
                                type="button"
                                onClick={() => setPinMode("set")}
                                className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                                  pinMode === "set"
                                    ? "bg-[#F59E0B] text-black"
                                    : "bg-white/8 text-[#A99D8C]"
                                }`}
                              >
                                {member.hasPin ? "Change" : "Set PIN"}
                              </button>
                              {member.hasPin && (
                                <button
                                  type="button"
                                  onClick={() => setPinMode("clear")}
                                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 ${
                                    pinMode === "clear"
                                      ? "bg-red-600 text-white"
                                      : "bg-white/8 text-[#A99D8C]"
                                  }`}
                                >
                                  <Unlock className="w-3 h-3" /> Remove
                                </button>
                              )}
                            </div>
                          </div>

                          {pinMode !== "keep" && member.hasPin && (
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={4}
                              value={currentPin}
                              onChange={(e) =>
                                setCurrentPin(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="Current 4-digit PIN"
                              className="w-full rounded-lg bg-[#15151D] border border-white/15 px-3 py-2 text-xs font-mono-num text-[#F5EFE6] outline-none"
                            />
                          )}

                          {pinMode === "set" && (
                            <input
                              type="password"
                              inputMode="numeric"
                              maxLength={4}
                              value={newPin}
                              onChange={(e) =>
                                setNewPin(e.target.value.replace(/\D/g, ""))
                              }
                              placeholder="New 4-digit PIN (e.g. 1889)"
                              className="w-full rounded-lg bg-[#15151D] border border-[#F59E0B]/40 px-3 py-2 text-xs font-mono-num text-[#F5EFE6] outline-none"
                            />
                          )}
                        </div>

                        {error && <p className="text-xs text-red-400">{error}</p>}

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="flex-1 py-2.5 rounded-xl bg-white/6 text-xs font-semibold text-[#A99D8C]"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleSave(member)}
                            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-xs font-bold text-white flex items-center justify-center gap-1.5"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {saving ? "Sealing..." : "Save Title"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Database Status Pill */}
              <div className="pt-2 flex items-center justify-between text-[11px] text-[#8B8071] px-1">
                <span className="flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Vault Engine:
                </span>
                <span
                  className={`font-mono-num font-semibold ${
                    storageMode === "neon-postgres"
                      ? "text-emerald-400"
                      : "text-[#F59E0B]"
                  }`}
                >
                  {storageMode === "neon-postgres"
                    ? "Neon Lakebase Postgres (Live)"
                    : "Local Preview Vault (Set DATABASE_URL for Neon)"}
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
