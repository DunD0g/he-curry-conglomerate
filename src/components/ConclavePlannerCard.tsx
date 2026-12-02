"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  CalendarPlus,
  Check,
  Clock,
  Crown,
  Dices,
  Edit3,
  Plus,
  Share2,
  Trash2,
  Vote,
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
  onOpenBetLine?: (restaurant: RestaurantWithStats) => void;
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
  onOpenBetLine,
}: ConclavePlannerCardProps) {
  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const restMap = useMemo(
    () => new Map(restaurants.map((r) => [r.id, r])),
    [restaurants]
  );

  const queued = useMemo(
    () =>
      restaurants
        .filter((r) => r.status === "queued")
        .sort((a, b) => b.queuePower - a.queuePower),
    [restaurants]
  );

  const [editing, setEditing] = useState(false);
  const [addingSuggestion, setAddingSuggestion] = useState(false);
  const [suggestedVenueId, setSuggestedVenueId] = useState("");
  const [initialRestaurantId, setInitialRestaurantId] = useState<string>(
    queued[0]?.id ?? ""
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
  const [votingId, setVotingId] = useState<string | null>(null);

  // Tally democratic Venue Votes (each member gets 1 vote; nobody overwrites anyone else!)
  const venuePoll = useMemo(() => {
    const votes = conclave?.venueVotes ?? {};
    const grouped = new Map<string, string[]>();
    for (const [memberId, restId] of Object.entries(votes)) {
      const list = grouped.get(restId) ?? [];
      list.push(memberId);
      grouped.set(restId, list);
    }

    const items = Array.from(grouped.entries())
      .map(([restId, voterIds]) => ({
        restId,
        restaurant: restMap.get(restId) ?? null,
        voterIds,
        count: voterIds.length,
      }))
      .filter((x) => x.restaurant !== null)
      .sort((a, b) => b.count - a.count || a.restaurant!.name.localeCompare(b.restaurant!.name));

    const maxVotes = items[0]?.count ?? 0;
    const leaders = items.filter((x) => x.count === maxVotes && maxVotes > 0);
    const isTied = leaders.length > 1;
    const totalVotes = Object.keys(votes).length;

    return { items, maxVotes, leaders, isTied, totalVotes };
  }, [conclave?.venueVotes, restMap]);

  const leadingRest =
    !venuePoll.isTied && venuePoll.leaders[0]?.restaurant
      ? venuePoll.leaders[0].restaurant
      : conclave?.restaurantId
      ? restMap.get(conclave.restaurantId) ?? null
      : null;

  const openEditor = () => {
    setInitialRestaurantId(queued[0]?.id ?? "");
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
          // Only attach initial vote when creating a brand new Conclave; editing date/time preserves everyone's votes!
          restaurantId: !conclave ? initialRestaurantId || null : undefined,
          eventDate,
          eventTime,
          preDrinksNote,
          resetRsvps: !conclave,
          creatorMemberId: !conclave ? activeMember?.id ?? null : null,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setEditing(false);
        onDataUpdated(
          json.data,
          conclave
            ? "Curry Night date & details updated."
            : "Next Curry Night locked in — venue poll & RSVPs open!"
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleVoteVenue = async (restId: string) => {
    if (!activeMember || votingId) return;
    setVotingId(restId);
    try {
      const res = await fetch("/api/conclave", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: activeMember.id,
          venueRestaurantId: restId,
        }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        const restName = restMap.get(restId)?.name ?? "venue";
        setAddingSuggestion(false);
        setSuggestedVenueId("");
        const nowVoted =
          json.data.conclave?.venueVotes?.[activeMember.id] === restId;
        onDataUpdated(
          json.data,
          nowVoted
            ? `${activeMember.shortName} voted for ${restName}!`
            : `${activeMember.shortName} removed their venue vote.`
        );
      }
    } finally {
      setVotingId(null);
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
  const myVenueVote = activeMember
    ? conclave?.venueVotes?.[activeMember.id]
    : undefined;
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
                Set a date & vote on the venue — {members.length}-seat live poll
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-[#F59E0B] shrink-0">
            Schedule →
          </span>
        </button>
      ) : (
        <div className="rounded-3xl bg-gradient-to-br from-[#1C1812] via-[#15151F] to-[#121218] border border-[#F59E0B]/40 p-4 space-y-3 shadow-xl">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Next Conclave · {inCount}/
                {members.length} In
              </p>
              <h3 className="font-display text-lg font-extrabold text-[#F5EFE6] mt-0.5 truncate">
                {venuePoll.isTied
                  ? `Tied: ${venuePoll.leaders
                      .map((l) => l.restaurant?.name)
                      .join(" vs ")}`
                  : leadingRest?.name ?? "Vote for Venue Below"}
              </h3>
              <p className="text-xs text-[#C7BCAE] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5">
                <span className="font-mono-num text-[#FDE68A] font-semibold">
                  {conclave.eventDate} · {conclave.eventTime}
                </span>
                {venuePoll.isTied && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#FDE68A] font-bold">
                    ⚖️ Break the Tie!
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
              aria-label="Edit Curry Night date and time"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* === DEMOCRATIC VENUE VOTING POLL === */}
          <div className="rounded-2xl bg-[#0D0D14]/90 border border-white/8 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-wider font-bold text-[#F59E0B] flex items-center gap-1">
                <Vote className="w-3.5 h-3.5" /> Venue Vote (
                {venuePoll.totalVotes}/{members.length} Voted)
              </span>
              <button
                type="button"
                onClick={() => setAddingSuggestion(!addingSuggestion)}
                className="text-[10px] font-bold text-[#FDE68A] bg-white/8 hover:bg-white/12 px-2 py-1 rounded-lg flex items-center gap-1"
              >
                <Plus className="w-3 h-3" />
                Suggest Spot
              </button>
            </div>

            {/* Add / Nominate New Candidate Venue */}
            {addingSuggestion && (
              <div className="flex gap-1.5 pt-1">
                <select
                  value={suggestedVenueId}
                  onChange={(e) => setSuggestedVenueId(e.target.value)}
                  className="flex-1 rounded-xl bg-[#161622] border border-[#F59E0B]/40 px-2.5 py-2 text-xs text-[#F5EFE6] outline-none"
                >
                  <option value="">Pick a Sheffield spot to nominate...</option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.area})
                      {r.isByob ? " · BYOB" : ""}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!suggestedVenueId || votingId !== null}
                  onClick={() =>
                    suggestedVenueId && void handleVoteVenue(suggestedVenueId)
                  }
                  className="px-3 py-2 rounded-xl bg-[#F59E0B] text-[#0B0B0E] text-xs font-extrabold disabled:opacity-40"
                >
                  Vote
                </button>
              </div>
            )}

            {/* Candidate List */}
            {venuePoll.items.length === 0 ? (
              <p className="text-[11px] text-[#8B8071] py-1">
                No venues nominated yet — tap <strong>Suggest Spot</strong> to
                start the vote!
              </p>
            ) : (
              <div className="space-y-1.5">
                {venuePoll.items.map((item) => {
                  const isMine = myVenueVote === item.restId;
                  const isLeader =
                    !venuePoll.isTied && item.count === venuePoll.maxVotes;
                  const pct =
                    venuePoll.totalVotes > 0
                      ? Math.round((item.count / venuePoll.totalVotes) * 100)
                      : 0;

                  return (
                    <button
                      key={item.restId}
                      type="button"
                      disabled={votingId !== null}
                      onClick={() => void handleVoteVenue(item.restId)}
                      className={`w-full rounded-xl border p-2.5 text-left transition relative overflow-hidden active:scale-[0.99] ${
                        isMine
                          ? "border-[#F59E0B] bg-[#F59E0B]/12"
                          : "border-white/8 bg-[#15151E] hover:border-white/20"
                      }`}
                    >
                      {/* Subtle progress fill */}
                      <div
                        style={{ width: `${pct}%` }}
                        className={`absolute inset-y-0 left-0 pointer-events-none transition-all duration-300 ${
                          isMine ? "bg-[#F59E0B]/15" : "bg-white/[0.04]"
                        }`}
                      />
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isLeader && (
                              <Crown className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
                            )}
                            <span className="text-xs font-bold text-[#F5EFE6] truncate">
                              {item.restaurant!.name}
                            </span>
                            <span className="text-[10px] text-[#8B8071] truncate">
                              · {item.restaurant!.area}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1 mt-1">
                            {item.voterIds.map((vid) => {
                              const vm = memberMap.get(vid);
                              return (
                                <span
                                  key={vid}
                                  className="inline-flex items-center gap-1 text-[10px] pl-0.5 pr-1.5 py-0.5 rounded-full bg-black/50 text-[#D5C9B8] border border-white/8"
                                >
                                  {vm?.avatarImage ? (
                                    <img
                                      src={vm.avatarImage}
                                      alt={vm.shortName}
                                      className="w-4 h-4 rounded-full object-cover"
                                    />
                                  ) : (
                                    <span>{vm?.avatarEmoji ?? "🌶️"}</span>
                                  )}
                                  {vm?.shortName ?? vid}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span
                            className={`font-mono-num text-sm font-extrabold ${
                              isMine ? "text-[#F59E0B]" : "text-[#F5EFE6]"
                            }`}
                          >
                            {item.count}
                          </span>
                          <span className="block text-[9px] uppercase tracking-wider text-[#9E9384]">
                            {isMine ? "Your Vote" : "Vote"}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Pre-Curry Prediction Market ("Bet the Line") Trigger */}
            {onOpenBetLine && (leadingRest || venuePoll.items[0]?.restaurant) && (
              <button
                type="button"
                onClick={() =>
                  onOpenBetLine(
                    (leadingRest ?? venuePoll.items[0]!.restaurant)!
                  )
                }
                className="w-full mt-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#F59E0B]/18 to-[#D9381E]/18 border border-[#F59E0B]/40 text-xs font-bold text-[#FDE68A] flex items-center justify-between active:scale-[0.99] transition"
              >
                <span className="flex items-center gap-1.5">
                  <Dices className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Bet the Line:{" "}
                  {(leadingRest ?? venuePoll.items[0]!.restaurant)!.name}
                </span>
                <span className="font-mono-num text-[10px] bg-black/45 px-2 py-0.5 rounded-full">
                  {
                    (leadingRest ?? venuePoll.items[0]!.restaurant)!.predictions
                      .length
                  }
                  /{members.length} Slips →
                </span>
              </button>
            )}
          </div>

          {/* 6-Seat Live Attendance RSVP Grid */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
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
                  <div className="text-xs leading-none">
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
                  `Curry Conglomerate: ${leadingRest?.name ?? "Sheffield Curry Night"}`,
                  leadingRest?.address ?? "Sheffield",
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
                const pollSummary = venuePoll.items
                  .map(
                    (i) =>
                      `• ${i.restaurant?.name}: ${i.count} vote${
                        i.count === 1 ? "" : "s"
                      }`
                  )
                  .join("\n");
                const msg = `🌶️ NEXT CURRY NIGHT (${conclave.eventDate} @ ${
                  conclave.eventTime
                })\n${
                  pollSummary
                    ? `🗳️ Venue Poll:\n${pollSummary}\n`
                    : ""
                }${
                  conclave.preDrinksNote
                    ? `🍺 Pre-drinks: ${conclave.preDrinksNote}\n`
                    : ""
                }✅ ${inCount}/${members.length} In — cast your venue vote & RSVP!`;
                onShareText(msg, "Next Curry Night Poll");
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

      {/* Scheduler Modal (Date / Time / Pre-Drinks — NEVER overwrites other members' venue votes!) */}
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
                    {conclave
                      ? "Edit Date & Pre-Drinks"
                      : "Schedule Next Curry Night"}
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

              {!conclave && (
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Your Opening Venue Nomination
                  </label>
                  <select
                    value={initialRestaurantId}
                    onChange={(e) => setInitialRestaurantId(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2.5 text-xs text-[#F5EFE6] outline-none"
                  >
                    <option value="">Open Poll (No initial nomination)</option>
                    {restaurants.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.area})
                        {r.boostCount > 0 ? " ⚡" : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                  {saving
                    ? "Saving..."
                    : conclave
                    ? "Save Details"
                    : "Open Conclave Poll"}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
