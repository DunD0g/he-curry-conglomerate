"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MapPin, Plus, X } from "lucide-react";
import { SHEFFIELD_AREAS } from "./QueueTab";
import type {
  AppBootstrapPayload,
  MemberPublic,
  RestaurantRecord,
} from "@/types";

interface AddRestaurantModalProps {
  open: boolean;
  defaultStatus: "queued" | "visited";
  activeMember: MemberPublic | null;
  onClose: () => void;
  onCreated: (
    data: AppBootstrapPayload,
    created: RestaurantRecord
  ) => void;
}

export function AddRestaurantModal({
  open,
  defaultStatus,
  activeMember,
  onClose,
  onCreated,
}: AddRestaurantModalProps) {
  const [name, setName] = useState("");
  const [status, setStatus] = useState<"queued" | "visited">(defaultStatus);
  const [area, setArea] = useState(SHEFFIELD_AREAS[0].name);
  const [address, setAddress] = useState("");
  const [postcode, setPostcode] = useState(SHEFFIELD_AREAS[0].postcode);
  const [lat, setLat] = useState(String(SHEFFIELD_AREAS[0].lat));
  const [lng, setLng] = useState(String(SHEFFIELD_AREAS[0].lng));
  const [visitDate, setVisitDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [isByob, setIsByob] = useState(false);
  const [signatureDish, setSignatureDish] = useState("");
  const [triviaFact, setTriviaFact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setStatus(defaultStatus);
      setError(null);
    }
  }, [open, defaultStatus]);

  const applyAreaPreset = (preset: (typeof SHEFFIELD_AREAS)[number]) => {
    setArea(preset.name);
    setPostcode(preset.postcode);
    // Tiny jitter so multiple restaurants in the same neighborhood don't overlap identically on map
    const jitterLat = (Math.random() - 0.5) * 0.002;
    const jitterLng = (Math.random() - 0.5) * 0.002;
    setLat((preset.lat + jitterLat).toFixed(4));
    setLng((preset.lng + jitterLng).toFixed(4));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Enter the curry house name.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          address: address.trim() || `${area}, Sheffield, ${postcode}`,
          area,
          postcode: postcode.trim() || "S1",
          lat: Number(lat) || 53.3811,
          lng: Number(lng) || -1.4701,
          status,
          visitDate: status === "visited" ? visitDate : null,
          isByob,
          signatureDish: signatureDish.trim() || null,
          triviaFact: triviaFact.trim() || null,
          nominatedById: activeMember?.id ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not add curry house.");
        return;
      }
      setName("");
      setAddress("");
      setSignatureDish("");
      setTriviaFact("");
      setIsByob(false);
      onCreated(json.data, json.restaurant);
    } catch {
      setError("Network error while saving curry house.");
    } finally {
      setSubmitting(false);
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
          className="fixed inset-0 z-[108] bg-black/84 backdrop-blur-md flex items-end sm:items-center justify-center"
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#F59E0B]/30 bg-[#111117] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between bg-[#15151E]">
              <div>
                <p className="text-[10px] font-display uppercase tracking-[0.22em] text-[#F59E0B] font-bold">
                  Sheffield Intel Desk
                </p>
                <h2 className="font-display text-lg font-bold text-[#F5EFE6]">
                  {status === "visited"
                    ? "Log Visited Curry House"
                    : "Nominate Queue Target"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/8 text-[#A99D8C]"
                aria-label="Close add restaurant modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
              {/* Status Toggle */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#0B0B0E] border border-white/10">
                <button
                  type="button"
                  onClick={() => setStatus("queued")}
                  className={`py-2 rounded-xl text-xs font-bold transition ${
                    status === "queued"
                      ? "bg-[#F59E0B] text-[#0B0B0E]"
                      : "text-[#A99D8C]"
                  }`}
                >
                  Shopping List Queue
                </button>
                <button
                  type="button"
                  onClick={() => setStatus("visited")}
                  className={`py-2 rounded-xl text-xs font-bold transition ${
                    status === "visited"
                      ? "bg-[#D9381E] text-white"
                      : "text-[#A99D8C]"
                  }`}
                >
                  Visited (Ready to Rate)
                </button>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                  Curry House Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Akbars, Rajput, Mangla..."
                  className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                />
              </div>

              {/* Sheffield Area Quick Chips */}
              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] flex items-center gap-1 mb-1.5">
                  <MapPin className="w-3 h-3 text-[#F59E0B]" />
                  Sheffield Area Preset (Auto-Pins Map)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SHEFFIELD_AREAS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applyAreaPreset(preset)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                        area === preset.name
                          ? "bg-[#F59E0B]/20 border-[#F59E0B] text-[#FDE68A]"
                          : "bg-[#171720] border-white/10 text-[#A99D8C]"
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 241 Ecclesall Road, Sheffield"
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Postcode
                  </label>
                  <input
                    type="text"
                    value={postcode}
                    onChange={(e) => setPostcode(e.target.value)}
                    placeholder="S11 8TD"
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs font-mono-num uppercase text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs font-mono-num text-[#F5EFE6] outline-none"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs font-mono-num text-[#F5EFE6] outline-none"
                  />
                </div>
              </div>

              {status === "visited" && (
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                    Visit Date
                  </label>
                  <input
                    type="date"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs font-mono-num text-[#F5EFE6] outline-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-between rounded-2xl bg-[#16161F] border border-white/10 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-[#F5EFE6]">BYOB Venue</p>
                  <p className="text-[11px] text-[#8B8071]">
                    Bring your own beers / 0% cans allowed
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsByob(!isByob)}
                  className={`w-11 h-6 rounded-full transition relative ${
                    isByob ? "bg-emerald-500" : "bg-white/15"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-[#0B0B0E] transition-all ${
                      isByob ? "left-5" : "left-0.5"
                    }`}
                  />
                </button>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                  Signature Dish Hype
                </label>
                <input
                  type="text"
                  value={signatureDish}
                  onChange={(e) => setSignatureDish(e.target.value)}
                  placeholder="e.g. Giant Family Naan, Lamb Nihari..."
                  className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B]"
                />
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#A99D8C] block mb-1">
                  Sheffield Trivia / Intel (Optional)
                </label>
                <textarea
                  rows={2}
                  value={triviaFact}
                  onChange={(e) => setTriviaFact(e.target.value)}
                  placeholder="Fun local fact or why the Council must investigate..."
                  className="w-full rounded-xl bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs text-[#F5EFE6] outline-none focus:border-[#F59E0B] resize-none"
                />
              </div>

              {error && (
                <p className="text-xs text-red-400 text-center">{error}</p>
              )}
            </div>

            <div className="p-4 pb-safe border-t border-white/10 bg-[#15151E]">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-white font-display font-bold uppercase tracking-wider text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {submitting
                  ? "Logging Intel..."
                  : status === "visited"
                  ? "Log & Open Ballot"
                  : "Add to Shopping List"}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
