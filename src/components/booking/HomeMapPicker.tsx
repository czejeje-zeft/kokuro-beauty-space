"use client";

import { useEffect, useRef } from "react";
import { MapPin } from "lucide-react";
import "leaflet/dist/leaflet.css";

interface HomeMapPickerProps {
  latitude: number;
  longitude: number;
  onChange: (coords: {
    latitude: number;
    longitude: number;
    areaPreset?: string;
  }) => void;
}

const JAKARTA_PRESETS = [
  { label: "Kemang, Jakarta Selatan", lat: -6.2607, lng: 106.8132 },
  { label: "Senopati / SCBD, Jakarta Selatan", lat: -6.2314, lng: 106.8096 },
  { label: "Menteng, Jakarta Pusat", lat: -6.1944, lng: 106.8295 },
  { label: "Pondok Indah, Jakarta Selatan", lat: -6.2655, lng: 106.7844 },
  { label: "PIK / Pluit, Jakarta Utara", lat: -6.1095, lng: 106.7408 },
];

export function HomeMapPicker({
  latitude,
  longitude,
  onChange,
}: HomeMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").CircleMarker | null>(null);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let active = true;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [latitude, longitude],
        zoom: 14,
        scrollWheelZoom: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);

      const marker = L.circleMarker([latitude, longitude], {
        radius: 10,
        color: "#0F2B4D",
        weight: 3,
        fillColor: "#1A94F3",
        fillOpacity: 0.85,
      }).addTo(map);

      map.on("click", (e) => {
        const lat = Number(e.latlng.lat.toFixed(6));
        const lng = Number(e.latlng.lng.toFixed(6));
        marker.setLatLng([lat, lng]);
        onChangeRef.current({ latitude: lat, longitude: lng });
      });

      mapRef.current = map;
      markerRef.current = marker;
    }

    initMap();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // Initialize map once; coordinate updates are synced in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      markerRef.current.setLatLng([latitude, longitude]);
      mapRef.current.setView([latitude, longitude], mapRef.current.getZoom(), {
        animate: true,
      });
    }
  }, [latitude, longitude]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {JAKARTA_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() =>
              onChange({
                latitude: preset.lat,
                longitude: preset.lng,
                areaPreset: preset.label,
              })
            }
            className="rounded-full border border-border-soft bg-surface-soft px-3 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-azure hover:text-ink"
          >
            {preset.label.split(",")[0]}
          </button>
        ))}
      </div>

      <div
        ref={containerRef}
        className="h-64 w-full overflow-hidden rounded-2xl border border-border-strong bg-surface-soft"
        aria-label="Interactive home-service location map"
      />

      <p className="flex items-center gap-1.5 text-xs text-ink-muted">
        <MapPin className="h-3.5 w-3.5 text-azure" />
        Click anywhere on the map to pin your home visit location:{" "}
        <span className="font-mono text-ink">
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </span>
      </p>
    </div>
  );
}
