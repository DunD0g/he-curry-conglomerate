"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Edit3,
  MapPin,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import type {
  AppBootstrapPayload,
  ConclavePlan,
  MemberPublic,
  RestaurantWithStats,
  RsvpStatus,
} from "@/types";

interface ConclavePlannerCardProps {
  conclave: ConclavePlan | null;
  restaurants: RestaurantWithStats[];
  members: MemberPublic[];
  activeMember: MemberPublic | null;
  onDataUpdated: (data: AppBootstrapPayload, toastMsg?: string) => void;
  onShareText: (text: string, label: string) => void;
}

function downloadIcs(
  title: string,
  location: string,
  description: string,
  dateStr: string,
  timeStr: string
) {
  const [y, m, d] = dateStr.split("-");
  const [hh, mm] = (timeStr || "19:30").split(":");
  const start = `${y}${m}${d}T${hh}${mm}00`;
  const endHour = String(Math.min(23, Number(hh) + 2)).padStart(2, "0");
  const end = `${y}${m}${d}T${endHour}${mm}00`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//The Curry Conglomerate//Sheffield//EN",
    "BEGIN:VEVENT",
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${title}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description.replace(/\n/g, "\\n")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `curry-conclave-${dateStr}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ConclavePlannerCard({
  conclave,
  restaurants,
  members,
  activeMember,
  onDataUpdated,
  onShareText,
}: ConclavePlannerCardProps) {
  const queued = useMemo(
    () =>
      restaurants
        .filter((r) => r.status === "queued")
        .sort((a, b) => b.queuePower - a.queuePower),
    [restaurants]
  );

  const [editing, setEditing] = useState(false);
  const [restaurantId, setRestaurantId] = useState<string>(
    conclave?.restaurantId ?? queued[0]?.id ?? ""
  );
  const [eventDate, setEventDate] = useState(
    conclave?.eventDate ??
      new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
  );
  const [eventTime, setEventTime] = useState(conclave?.eventTime ?? "19:30");
  const [preDrinksNote, setPreDrinksNote] = useState(
    conclave?.preDrinksNote ?? ""
  );
  const [saving, setSaving] = useState(false);

  const targetRest = useMemo(
    () => restaurants.find((r) => r.id === conclave?.restaurantId) ?? null,
    [restaurants, conclave]
  );

  const openEditor = () => {
    setRestaurantId(conclave?.restaurantId ?? queued[0]?.id ?? "");
    setEventDate(
      conclave?.eventDate ??
        new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)
    );
    setEventTime(conclave?.eventTime ?? "19:30");
    setPreDrinksNote(conclave?.preDrinksNote ?? "");
    setEditing(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/conclave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: restaurantId || null,
          eventDate,
          eventTime,
          preDrinksNote,
          resetRsvps: !conclave,
          creatorMemberId: activeMember?.id ?? null,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setEditing(false);
        onDataUpdated(json.data, "Next Curry Night locked in — RSVPs open!");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRsvp = async (status: RsvpStatus) => {
    if (!activeMember) return;
    const res = await fetch("/api/conclave", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memberId: activeMember.id, status }),
    });
    const json = await res.json();
    if (res.ok && json.data) {
      onDataUpdated(
        json.data,
        status === "in"
          ? `${activeMember.shortName} is IN for Curry Night!`
          : status === "maybe"
          ? `${activeMember.shortName} marked Maybe.`
          : `${activeMember.shortName} can't make this one.`
      );
    }
  };

  const handleClear = async () => {
    const res = await fetch("/api/conclave", { method: "DELETE" });
    const json = await res.json();
    if (res.ok && json.data) {
      setEditing(false);
      onDataUpdated(json.data, "Curry Night plan cleared.");
    }
  };

  const myRsvp = activeMember ? conclave?.rsvps[activeMember.id] : undefined;
  const inCount = conclave
    ? Object.values(conclave.rsvps).filter((v) => v === "in").length
    : 0;

  return (
    <>
      {!conclave ? (
        <button
          type="button"
          onClick={openEditor}
          className="w-full rounded-2xl bg-[#15151E] border border-[#F59E0B]/25 hover:border-[#F59E0B]/50 px-4 py-3 flex items-center justify-between text-left active:scale-[0.99] transition"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/35 flex items-center justify-center">
              <Calendar className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#F5EFE6]">
                Plan Next Curry Night
              </p>
              <p className="text-[11px] text-[#9E9384]">
                Pick a date, venue & pre-drinks pub — live 5-seat RSVP
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-[#F59E0B] shrink-0">
            Schedule →
          </span>
        </button>
      ) : (
        <div className="rounded-3xl bg-gradient-to-br from-[#1C1812] via-[#15151F] to-[#121218] border border-[#F59E0B]/40 p-4 space-y-3 shadow-xl">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Next Conclave · {inCount}/5 In
              </p>
              <h3 className="font-display text-lg font-extrabold text-[#F5EFE6] mt-0.5 truncate">
                {targetRest?.name ?? "Venue TBC"}
              </h3>
              <p className="text-xs text-[#C7BCAE] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                <span className="font-mono-num text-[#FDE68A] font-semibold">
                  {conclave.eventDate} · {conclave.eventTime}
                </span>
                {targetRest && (
                  <span className="flex items-center gap-0.5 text-[#A99D8C]">
                    <MapPin className="w-3 h-3 text-[#D9381E]" />
                    {targetRest.area}
                  </span>
                )}
              </p>
              {conclave.preDrinksNote && (
                <p className="text-[11px] text-[#A99D8C] mt-1">
                  🍺 Pre-drinks: {conclave.preDrinksNote}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={openEditor}
              className="p-2 rounded-xl bg-white/8 text-[#A99D8C] hover:text-[#F5EFE6]"
              aria-label="Edit Curry Night plan"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* 5-Seat Live RSVP Row */}
          <div className="grid grid-cols-5 gap-1.5">
            {members.map((m) => {
              const st = conclave.rsvps[m.id];
              return (
                <div
                  key={m.id}
                  className={`rounded-xl p-1.5 text-center border ${
                    st === "in"
                      ? "bg-emerald-500/18 border-emerald-400/50"
                      : st === "maybe"
                      ? "bg-amber-500/15 border-amber-400/40"
                      : st === "out"
                      ? "bg-red-600/18 border-red-500/40 opacity-70"
                      : "bg-[#0D0D13] border-white/8 opacity-55"
                  }`}
                >
                  <div className="text-sm leading-none">
                    {st === "in"
                      ? "✅"
                      : st === "maybe"
                      ? "🤔"
                      : st === "out"
                      ? "❌"
                      : "⏳"}
                  </div>
                  <div className="text-[10px] font-bold text-[#F5EFE6] truncate mt-1">
                    {m.shortName}
                  </div>
                </div>
              );
            })}
          </div>

          {/* My RSVP Controls + Calendar & Share */}
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "in", label: "In ✅" },
                { id: "maybe", label: "Maybe 🤔" },
                { id: "out", label: "Out ❌" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleRsvp(opt.id)}
                className={`flex-1 py-2 rounded-xl text-[11px] font-bold border transition active:scale-95 ${
                  myRsvp === opt.id
                    ? opt.id === "in"
                      ? "bg-emerald-500 text-black border-emerald-300"
                      : opt.id === "maybe"
                      ? "bg-[#F59E0B] text-black border-[#FDE68A]"
                      : "bg-red-600 text-white border-red-400"
                    : "bg-white/6 border-white/10 text-[#C7BCAE]"
                }`}
              >
                {opt.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() =>
                downloadIcs(
                  `Curry Conglomerate: ${targetRest?.name ?? "Sheffield Curry Night"}`,
                  targetRest?.address ?? "Sheffield",
                  conclave.preDrinksNote
                    ? `Pre-drinks: ${conclave.preDrinksNote}`
                    : "Official Sheffield Curry Council Conclave.",
                  conclave.eventDate,
                  conclave.eventTime
                )
              }
              title="Add to iPhone Calendar (.ics)"
              className="p-2 rounded-xl bg-white/8 border border-white/12 text-[#FDE68A]"
              aria-label="Download calendar invite"
            >
              <CalendarPlus className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                const msg = `🌶️ NEXT CURRY NIGHT LOCKED IN\n📍 *${
                  targetRest?.name ?? "TBC"
                }* (${targetRest?.address ?? "Sheffield"})\n🗓️ ${
                  conclave.eventDate
                } @ ${conclave.eventTime}${
                  conclave.preDrinksNote
                    ? `\n🍺 Pre-drinks: ${conclave.preDrinksNote}`
                    : ""
                }\n✅ ${inCount}/5 In — RSVP on the app!`;
                onShareText(msg, "Next Curry Night");
              }}
              title="Share to WhatsApp"
              className="p-2 rounded-xl bg-white/8 border border-white/12 text-[#F5EFE6]"
              aria-label="Share Curry Night"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Scheduler Modal */}
      <AnimatePresence>
        {editing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setEditing(false)}
            className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-3"
          >
            <motion.form
              onSubmit={handleSavePlan}
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#F59E0B]/30 bg-[#121218] p-5 pb-safe shadow-2xl space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                    Conclave Scheduler
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#F5EFE6]">
                    Schedule Next Curry Night
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="p-2 rounded-xl bg-white/8 text-[#A99D8C]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                  Target Curry House
                </label>
                <select
                  value={restaurantId}
                  onChange={(e) => setRestaurantId(e.target.value)}
                  className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2.5 text-xs text-[#F5EFE6] outline-none"
                >
                  <option value="">Venue TBC</option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.area})
                      {r.boostCount > 0 ? " ⚡" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs font-mono-num text-[#F5EFE6] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] flex items-center gap-1 mb-1">
                    <Clock className="w-3 h-3" /> Time
                  </label>
                  <input
                    type="time"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs font-mono-num text-[#F5EFE6] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                  Pre-Drinks Pub / Note (Optional)
                </label>
                <input
                  type="text"
                  value={preDrinksNote}
                  onChange={(e) => setPreDrinksNote(e.target.value)}
                  placeholder="e.g. Meet at The Lescar @ 18:30"
                  className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2.5 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                />
              </div>

              <div className="flex gap-2 pt-1">
                {conclave && (
                  <button
                    type="button"
                    onClick={() => void handleClear()}
                    className="px-3.5 py-3 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-300 text-xs font-bold flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-white font-display font-bold uppercase tracking-wider text-xs flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  {saving ? "Locking In..." : "Lock In Curry Night"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
