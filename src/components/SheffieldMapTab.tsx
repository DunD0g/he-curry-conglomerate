"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Compass,
  Flame,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
import { RadialScoreRing, WaxSealVerdict } from "./RadialScoreRing";
import type { RestaurantWithStats } from "@/types";

interface SheffieldMapTabProps {
  restaurants: RestaurantWithStats[];
  onSelectDossier: (r: RestaurantWithStats) => void;
  onCastBallot: (r: RestaurantWithStats) => void;
}

const NEIGHBORHOODS = [
  { label: "All Sheffield", lat: 53.3811, lng: -1.484, zoom: 13 },
  { label: "Ecclesall Rd", lat: 53.3702, lng: -1.4945, zoom: 15 },
  { label: "Broomhill / Glossop", lat: 53.3795, lng: -1.486, zoom: 15 },
  { label: "Hillsborough", lat: 53.4041, lng: -1.5037, zoom: 15 },
  { label: "Kelham Island", lat: 53.3894, lng: -1.4741, zoom: 15 },
  { label: "London Rd", lat: 53.3698, lng: -1.4748, zoom: 15 },
  { label: "City Centre", lat: 53.3818, lng: -1.474, zoom: 15 },
];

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

  useEffect(() => {
    let isMounted = true;

    async function initMap() {
      if (!mapContainerRef.current || mapInstanceRef.current) return;
      const L = (await import("leaflet")).default;
      if (!isMounted || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [53.3811, -1.484],
        zoom: 13,
        zoomControl: false,
      });

      L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }
      ).addTo(map);

      markersLayerRef.current = L.layerGroup().addTo(map);
      mapInstanceRef.current = map;

      renderMarkers(L);
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    function renderMarkers(L: any) {
      if (!markersLayerRef.current || !mapInstanceRef.current) return;
      markersLayerRef.current.clearLayers();

      for (const rest of restaurants) {
        const isVisited = rest.status === "visited";
        const scoreText =
          rest.stats.overallAverage !== null
            ? rest.stats.overallAverage.toFixed(1)
            : "NEW";

        const html = isVisited
          ? `<div class="cult-pin-visited"><span>${scoreText}</span></div>`
          : `<div class="cult-pin-queued">★</div>`;

        const icon = L.divIcon({
          html,
          className: "",
          iconSize: isVisited ? [44, 44] : [36, 36],
          iconAnchor: isVisited ? [22, 22] : [18, 18],
        });

        const marker = L.marker([rest.lat, rest.lng], {
          icon,
          zIndexOffset: isVisited ? 500 : 100,
        });
        marker.on("click", () => {
          setSelectedPin(rest);
          mapInstanceRef.current?.flyTo([rest.lat, rest.lng], 15, {
            duration: 1.0,
          });
        });
        marker.addTo(markersLayerRef.current);
      }
    }

    if (mapInstanceRef.current) {
      import("leaflet").then(({ default: L }) => renderMarkers(L));
    } else {
      void initMap();
    }

    return () => {
      isMounted = false;
    };
  }, [restaurants]);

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
      duration: 1.1,
    });
  };

  const visitedCount = restaurants.filter((r) => r.status === "visited").length;
  const queuedCount = restaurants.filter((r) => r.status === "queued").length;

  return (
    <div className="space-y-3 pb-28">
      {/* Neighborhood Fly-To Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
        {NEIGHBORHOODS.map((hood) => (
          <button
            key={hood.label}
            type="button"
            onClick={() => flyToHood(hood)}
            className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold border transition shrink-0 flex items-center gap-1 ${
              activeHood === hood.label
                ? "bg-[#D9381E] border-[#F59E0B]/70 text-[#F5EFE6] shadow-[0_0_14px_rgba(217,56,30,0.45)]"
                : "bg-[#15151D] border-white/10 text-[#A99D8C]"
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

        {/* Map Legend Overlay */}
        <div className="absolute top-3 left-3 z-[400] flex items-center gap-2 bg-[#0B0B0E]/88 backdrop-blur-md border border-white/12 rounded-2xl px-3 py-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 text-[#F5EFE6] font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D9381E] ring-2 ring-[#F59E0B]" />
            Rated ({visitedCount})
          </span>
          <span className="text-white/20">|</span>
          <span className="flex items-center gap-1.5 text-[#FDE68A] font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] ring-1 ring-white" />
            Queue ({queuedCount})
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
                  <div className="flex items-center gap-1.5 mb-1">
                    {selectedPin.status === "visited" ? (
                      <WaxSealVerdict
                        score={selectedPin.stats.overallAverage}
                        compact
                      />
                    ) : (
                      <span className="text-[10px] font-display uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#FDE68A] border border-[#F59E0B]/45 font-bold">
                        Queued Target · {selectedPin.upvoteCount} votes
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

              {selectedPin.triviaFact && (
                <p className="text-[11px] text-[#C7BCAE] mt-2 line-clamp-2 leading-relaxed">
                  {selectedPin.triviaFact}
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
                    Inspect Target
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
