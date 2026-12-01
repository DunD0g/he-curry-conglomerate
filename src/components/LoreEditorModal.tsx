"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Plus, Trash2, X } from "lucide-react";
import type { AppBootstrapPayload, LoreEntryRecord } from "@/types";

interface LoreEditorModalProps {
  open: boolean;
  lore: LoreEntryRecord[];
  activeMemberId: string | null;
  onUpdated: (data: AppBootstrapPayload, msg: string) => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ value: LoreEntryRecord["category"]; label: string }> = [
  { value: "reaction", label: "Score Reaction" },
  { value: "toast", label: "Toast Message" },
  { value: "loading", label: "Loading Quote" },
  { value: "empty_state", label: "Empty State" },
  { value: "decree", label: "Sacred Decree" },
];

const TAGS: Array<{ value: LoreEntryRecord["triggerTag"]; label: string }> = [
  { value: "general", label: "General" },
  { value: "ginger_beer", label: "Ginger / Finer Beer" },
  { value: "zero_beer", label: "0% Beer Price" },
  { value: "no_wipes", label: "No Wipes" },
  { value: "boost_bar", label: "Boost Bar™" },
  { value: "woody", label: "Woody Liam" },
  { value: "high_score", label: "Top Score" },
];

export function LoreEditorModal({
  open,
  lore,
  activeMemberId,
  onUpdated,
  onClose,
}: LoreEditorModalProps) {
  const [quote, setQuote] = useState("");
  const [category, setCategory] = useState<LoreEntryRecord["category"]>("toast");
  const [triggerTag, setTriggerTag] =
    useState<LoreEntryRecord["triggerTag"]>("general");
  const [submitting, setSubmitting] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/lore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quote: quote.trim(),
          category,
          triggerTag,
          authorMemberId: activeMemberId,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setQuote("");
        onUpdated(json.data, "New Sacred Text inscribed into the Conglomerate.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (entry: LoreEntryRecord) => {
    const res = await fetch("/api/lore", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: entry.id, enabled: !entry.enabled }),
    });
    const json = await res.json();
    if (res.ok && json.data) {
      onUpdated(
        json.data,
        !entry.enabled ? "In-joke activated." : "In-joke muted."
      );
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/lore?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (res.ok && json.data) {
      onUpdated(json.data, "Sacred Text removed.");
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
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#F59E0B]" />
                <div>
                  <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                    In-App Lore Manager
                  </p>
                  <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
                    Sacred Texts & In-Jokes
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/5 text-[#A99D8C] hover:text-[#F5EFE6]"
                aria-label="Close sacred texts editor"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 pb-safe">
              {/* Add new quote */}
              <form
                onSubmit={handleAdd}
                className="rounded-2xl bg-[#191922] border border-[#F59E0B]/25 p-3.5 space-y-2.5"
              >
                <label className="text-[11px] uppercase tracking-wider text-[#F59E0B] font-bold block">
                  Inscribe New Group Quote
                </label>
                <textarea
                  rows={2}
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                  placeholder='e.g. "Where is the finer beer?!"'
                  className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-sm text-[#F5EFE6] outline-none focus:border-[#F59E0B] resize-none"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as LoreEntryRecord["category"])
                    }
                    className="rounded-xl bg-[#0B0B0E] border border-white/15 px-2.5 py-2 text-xs text-[#F5EFE6] outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={triggerTag}
                    onChange={(e) =>
                      setTriggerTag(
                        e.target.value as LoreEntryRecord["triggerTag"]
                      )
                    }
                    className="rounded-xl bg-[#0B0B0E] border border-white/15 px-2.5 py-2 text-xs text-[#F5EFE6] outline-none"
                  >
                    {TAGS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={submitting || !quote.trim()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-xs font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-45"
                >
                  <Plus className="w-4 h-4" />
                  {submitting ? "Inscribing..." : "Add to Sacred Texts"}
                </button>
              </form>

              {/* Existing entries */}
              <div className="space-y-2">
                {lore.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-3 flex items-start gap-3 transition ${
                      item.enabled
                        ? "bg-[#171720] border-white/10"
                        : "bg-[#121217] border-white/5 opacity-55"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggle(item)}
                      className={`mt-0.5 w-9 h-5 rounded-full transition relative shrink-0 ${
                        item.enabled ? "bg-[#F59E0B]" : "bg-white/15"
                      }`}
                      aria-label="Toggle quote"
                    >
                      <span
                        className={`absolute top-0.5 w-4 h-4 rounded-full bg-[#0B0B0E] transition-all ${
                          item.enabled ? "left-4" : "left-0.5"
                        }`}
                      />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#F5EFE6] leading-snug">
                        &ldquo;{item.quote}&rdquo;
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/8 text-[#B8AC99]">
                          {item.category.replace("_", " ")}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#D9381E]/20 text-[#FCA5A5]">
                          #{item.triggerTag}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="p-1.5 text-[#7D7366] hover:text-red-400"
                      aria-label="Delete quote"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
