"use client";

/**
 * Leaflet map for /track. Load it with next/dynamic({ ssr: false }).
 * - great-circle route: travelled part solid sky blue, remaining part dashed grey
 * - plane marker rotated to the heading, moved every second with a CSS transition
 * - if OSM tiles fail (offline), the navy grid background keeps the route,
 *   markers and plane visible
 */
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { LatLng } from "@/lib/tracking";

type Port = { code: string; city: string; lat: number; lng: number };

const PLANE_SVG = `
<div class="plane-rot" style="width:34px;height:34px;transition:transform 1s linear;">
  <svg viewBox="0 0 24 24" width="34" height="34" style="filter:drop-shadow(0 2px 3px rgba(5,32,60,.45))">
    <path fill="#FF690F" stroke="#fff" stroke-width="1.1" stroke-linejoin="round"
      d="M12 1.6c.9 0 1.5 1 1.5 2.3v5.2l7.6 4.5c.4.2.6.6.6 1v1.3l-8.2-2.5v4.6l2.2 1.7v1.6L12 20.3l-3.7 1v-1.6l2.2-1.7v-4.6l-8.2 2.5v-1.3c0-.4.2-.8.6-1l7.6-4.5V3.9c0-1.3.6-2.3 1.5-2.3z"/>
  </svg>
</div>`;

function FitRoute({ points, fitKey }: { points: LatLng[]; fitKey: string }) {
  const map = useMap();
  useEffect(() => {
    if (points.length < 2) return;
    map.fitBounds(L.latLngBounds(points.map((p) => L.latLng(p[0], p[1]))), { padding: [48, 48], maxZoom: 7 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refit only when the flight changes
  }, [fitKey, map]);
  return null;
}

export default function TrackMap({
  points,
  index,
  position,
  heading,
  origin,
  destination,
  via,
  showPlane,
  fitKey,
  muted = false,
}: {
  points: LatLng[];
  index: number;
  position: LatLng;
  heading: number;
  origin: Port;
  destination: Port;
  via?: Port | null;
  showPlane: boolean;
  fitKey: string;
  /** grey everything out (cancelled booking) */
  muted?: boolean;
}) {
  const [tilesFailed, setTilesFailed] = useState(false);
  const markerRef = useRef<L.Marker | null>(null);
  const icon = useMemo(() => L.divIcon({ html: PLANE_SVG, className: "plane-icon", iconSize: [34, 34], iconAnchor: [17, 17] }), []);

  // rotate the existing icon element (no re-render → smooth CSS transition)
  useEffect(() => {
    const el = markerRef.current?.getElement()?.querySelector<HTMLElement>(".plane-rot");
    if (el) el.style.transform = `rotate(${heading}deg)`;
  }, [heading, showPlane]);

  const travelled = useMemo(() => [...points.slice(0, index + 1), position], [points, index, position]);
  const remaining = useMemo(() => [position, ...points.slice(index + 1)], [points, index, position]);

  return (
    <div className="track-map relative isolate z-0 h-full w-full overflow-hidden rounded-2xl">
      <MapContainer center={position} zoom={4} scrollWheelZoom={false} className="h-full w-full" worldCopyJump attributionControl>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{ tileerror: () => setTilesFailed(true) }}
        />
        <FitRoute points={points} fitKey={fitKey} />

        {muted ? (
          <Polyline positions={points} pathOptions={{ color: "#9AA3AF", weight: 3, dashArray: "6 8" }} />
        ) : (
          <>
            <Polyline positions={remaining} pathOptions={{ color: "#8A94A3", weight: 3, dashArray: "6 9", opacity: 0.9 }} />
            <Polyline positions={travelled} pathOptions={{ color: "#0770E3", weight: 4, opacity: 0.95, lineCap: "round" }} />
          </>
        )}

        {[origin, destination].map((p, i) => (
          <CircleMarker
            key={p.code}
            center={[p.lat, p.lng]}
            radius={7}
            pathOptions={{ color: "#fff", weight: 3, fillColor: i === 0 ? "#0770E3" : "#00A698", fillOpacity: 1 }}
          >
            <Tooltip permanent direction={i === 0 ? "left" : "right"} offset={[i === 0 ? -8 : 8, 0]} className="port-label">
              <b>{p.code}</b> {p.city}
            </Tooltip>
          </CircleMarker>
        ))}
        {via && (
          <CircleMarker center={[via.lat, via.lng]} radius={5} pathOptions={{ color: "#fff", weight: 2, fillColor: "#FF690F", fillOpacity: 1 }}>
            <Tooltip permanent direction="top" offset={[0, -6]} className="port-label">
              via <b>{via.code}</b>
            </Tooltip>
          </CircleMarker>
        )}

        {showPlane && !muted && <Marker ref={markerRef} position={position} icon={icon} zIndexOffset={1000} interactive={false} />}
      </MapContainer>

      {tilesFailed && (
        <span className="pointer-events-none absolute left-3 top-3 z-[500] rounded-full bg-navy/80 px-3 py-1 text-[11px] font-medium text-white">
          Offline map: showing route only
        </span>
      )}
    </div>
  );
}
