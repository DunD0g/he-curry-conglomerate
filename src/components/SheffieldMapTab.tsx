"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Compass,
  Flame,
  MapPin,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import { RadialScoreRing, WaxSealVerdict } from "./RadialScoreRing";
import type { RestaurantWithStats } from "@/types";

interface SheffieldMapTabProps {
  restaurants: RestaurantWithStats[];
  onSelectDossier: (r: RestaurantWithStats) => void;
  onCastBallot: (r: RestaurantWithStats) => void;
}

const NEIGHBORHOODS = [
  { label: "All Sheffield", lat: 53.376, lng: -1.478, zoom: 12 },
  { label: "Hillsborough & S6", lat: 53.401, lng: -1.504, zoom: 14 },
  { label: "Ecclesall Rd", lat: 53.368, lng: -1.497, zoom: 14 },
  { label: "Broomhill & Crookes", lat: 53.38, lng: -1.505, zoom: 13 },
  { label: "City & Kelham", lat: 53.382, lng: -1.475, zoom: 15 },
  { label: "London & Abbeydale", lat: 53.365, lng: -1.476, zoom: 14 },
  { label: "Dore & Woodseats", lat: 53.336, lng: -1.498, zoom: 13 },
  { label: "East & North", lat: 53.394, lng: -1.44, zoom: 12 },
];

type MapFilter = "all" | "visited" | "queued" | "byob" | "boosted";

export function SheffieldMapTab({
  restaurants,
  onSelectDossier,
  onCastBallot,
}: SheffieldMapTabProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersLayerRef = useRef<any>(null);

  const [selectedPin, setSelectedPin] = useState<RestaurantWithStats | null>(
    null
  );
  const [activeHood, setActiveHood] = useState("All Sheffield");
  const [mapFilter, setMapFilter] = useState<MapFilter>("all");

  const visibleRestaurants = useMemo(() => {
    return restaurants.filter((r) => {
      if (mapFilter === "visited") return r.status === "visited";
      if (mapFilter === "queued") return r.status === "queued";
      if (mapFilter === "byob") return r.isByob;
      if (mapFilter === "boosted") return r.boostCount > 0;
      return true;
    });
  }, [restaurants, mapFilter]);

  useEffect(() => {
    let isMounted = true;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function renderMarkers(L: any) {
      if (!markersLayerRef.current || !mapInstanceRef.current) return;
      markersLayerRef.current.clearLayers();

      for (const rest of visibleRestaurants) {
        const isVisited = rest.status === "visited";
        const isBoosted = !isVisited && rest.boostCount > 0;
        const scoreText =
          rest.stats.overallAverage !== null
            ? rest.stats.overallAverage.toFixed(1)
            : "NEW";

        const html = isVisited
          ? `<div class="cult-pin-visited"><span>${scoreText}</span></div>`
          : isBoosted
          ? `<div class="cult-pin-boosted">⚡</div>`
          : `<div class="cult-pin-queued">★</div>`;

        const size: [number, number] = isVisited
          ? [44, 44]
          : isBoosted
          ? [38, 38]
          : [34, 34];

        const icon = L.divIcon({
          html,
          className: "",
          iconSize: size,
          iconAnchor: [size[0] / 2, size[1] / 2],
        });

        const marker = L.marker([rest.lat, rest.lng], {
          icon,
          zIndexOffset: isVisited ? 600 : isBoosted ? 400 : 100,
        });
        marker.on("click", () => {
          setSelectedPin(rest);
          mapInstanceRef.current?.flyTo([rest.lat, rest.lng], 15, {
            duration: 0.9,
          });
        });
        marker.addTo(markersLayerRef.current);
      }
    }

    async function initMap() {
      if (!mapContainerRef.current || mapInstanceRef.current) return;
      const L = (await import("leaflet")).default;
      if (!isMounted || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [53.3745, -1.484],
        zoom: 12,
        zoomControl: false,
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;

      renderMarkers(L);
    }

    if (mapInstanceRef.current) {
      import("leaflet").then(({ default: L }) => renderMarkers(L));
    } else {
      void initMap();
    }

    return () => {
      isMounted = false;
    };
  }, [visibleRestaurants]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  const flyToHood = (hood: (typeof NEIGHBORHOODS)[number]) => {
    setActiveHood(hood.label);
    setSelectedPin(null);
    mapInstanceRef.current?.flyTo([hood.lat, hood.lng], hood.zoom, {
      duration: 1.0,
    });
  };

  const visitedCount = restaurants.filter((r) => r.status === "visited").length;
  const queuedCount = restaurants.filter((r) => r.status === "queued").length;
  const byobCount = restaurants.filter((r) => r.isByob).length;
  const boostedCount = restaurants.filter((r) => r.boostCount > 0).length;

  return (
    <div className="space-y-2.5 pb-28">
      {/* Map Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: "all", label: `All (${restaurants.length})` },
          { id: "visited", label: `Rated (${visitedCount})` },
          { id: "queued", label: `Queue (${queuedCount})` },
          { id: "boosted", label: `⚡ Boosted (${boostedCount})` },
          { id: "byob", label: `🍺 BYOB (${byobCount})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setMapFilter(f.id as MapFilter);
              setSelectedPin(null);
            }}
            className={`whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-bold border transition shrink-0 ${
              mapFilter === f.id
                ? "bg-[#F59E0B] border-[#FDE68A] text-[#0B0B0E]"
                : "bg-[#15151D] border-white/10 text-[#A99D8C]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Neighborhood Fly-To Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {NEIGHBORHOODS.map((hood) => (
          <button
            key={hood.label}
            type="button"
            onClick={() => flyToHood(hood)}
            className={`whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-semibold border transition shrink-0 flex items-center gap-1 ${
              activeHood === hood.label
                ? "bg-[#D9381E] border-[#F59E0B]/70 text-[#F5EFE6]"
                : "bg-[#121218] border-white/8 text-[#8B8071]"
            }`}
          >
            <Compass className="w-3 h-3" />
            {hood.label}
          </button>
        ))}
      </div>

      {/* Interactive Dark-Mode Sheffield Map Container */}
      <div className="relative rounded-3xl overflow-hidden border border-[#F59E0B]/25 shadow-2xl h-[62dvh] min-h-[420px] bg-[#0B0B0E]">
        <div ref={mapContainerRef} className="w-full h-full z-0" />

        {/* Conquest Legend Overlay */}
        <div className="absolute top-3 left-3 z-[400] flex items-center gap-2 bg-[#0B0B0E]/90 backdrop-blur-md border border-white/12 rounded-2xl px-3 py-1.5 text-[10px]">
          <span className="flex items-center gap-1 text-[#F5EFE6] font-bold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D9381E] ring-1 ring-[#F59E0B]" />
            {visitedCount}/{restaurants.length} Conquered
          </span>
          <span className="text-white/20">|</span>
          <span className="flex items-center gap-1 text-sky-300 font-semibold">
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            Boosted
          </span>
          <span className="text-white/20">|</span>
          <span className="flex items-center gap-1 text-[#FDE68A] font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" />
            Queue
          </span>
        </div>

        {/* Slide-Up Pin Dossier Preview Card */}
        <AnimatePresence>
          {selectedPin && (
            <motion.div
              key={selectedPin.id}
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="absolute bottom-3 left-3 right-3 z-[450] rounded-2xl border border-[#F59E0B]/40 bg-[#121218]/96 backdrop-blur-lg p-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.88)]"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    {selectedPin.status === "visited" ? (
                      <WaxSealVerdict
                        score={selectedPin.stats.overallAverage}
                        compact
                      />
                    ) : (
                      <span className="text-[10px] font-display uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#FDE68A] border border-[#F59E0B]/45 font-bold">
                        Queue Power: {selectedPin.queuePower}
                      </span>
                    )}
                    {selectedPin.boostCount > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/25 text-sky-300 flex items-center gap-0.5">
                        <Zap className="w-3 h-3" /> BOOSTED
                      </span>
                    )}
                    {selectedPin.isByob && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                        BYOB
                      </span>
                    )}
                    {selectedPin.stats.noWipesViolations > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600/30 text-red-300 flex items-center gap-0.5">
                        <AlertTriangle className="w-3 h-3" /> NO WIPES
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#F5EFE6] leading-tight">
                    {selectedPin.name}
                  </h3>
                  <p className="text-xs text-[#A99D8C] flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3 h-3 text-[#D9381E] shrink-0" />
                    {selectedPin.address}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedPin.status === "visited" && (
                    <RadialScoreRing
                      score={selectedPin.stats.overallAverage}
                      size={52}
                      strokeWidth={4}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedPin(null)}
                    className="p-1.5 rounded-xl bg-white/8 text-[#A99D8C]"
                    aria-label="Dismiss map card"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {selectedPin.signatureDish && (
                <p className="text-[11px] text-[#D5C9B8] mt-2 line-clamp-1">
                  🍛 {selectedPin.signatureDish}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => onSelectDossier(selectedPin)}
                  className="py-2 rounded-xl bg-white/10 text-xs font-bold text-[#F5EFE6] flex items-center justify-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Full Dossier
                </button>
                {selectedPin.status === "visited" ? (
                  <button
                    type="button"
                    onClick={() => onCastBallot(selectedPin)}
                    className="py-2 rounded-xl bg-gradient-to-r from-[#D9381E] to-[#B91C1C] text-xs font-bold text-white flex items-center justify-center gap-1"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Cast Ballot
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectDossier(selectedPin)}
                    className="py-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-xs font-extrabold text-[#0B0B0E] flex items-center justify-center gap-1"
                  >
                    Inspect & Rate
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
