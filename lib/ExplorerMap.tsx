"use client";
import {
  Map,
  MapMarker,
  MarkerContent,
  MapControls,
  MapGeoJSON,
  useMap,
  MarkerTooltip,
} from "./map";
import type { Place } from "./domain";
import { Search } from "lucide-react";
import {
  Component,
  useEffect,
  useState,
  useCallback,
  useMemo,
  type ReactNode,
} from "react";
class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
function SearchArea({
  onArea,
}: {
  onArea: (lat: number, lng: number) => void;
}) {
  const { map, isLoaded } = useMap();
  const [moved, setMoved] = useState(false);
  useEffect(() => {
    if (!map) return;
    const mark = () => setMoved(true);
    map.on("dragend", mark);
    return () => {
      map.off("dragend", mark);
    };
  }, [map]);
  if (!map || !isLoaded || !moved) return null;
  return (
    <button
      className="area-search"
      onClick={() => {
        const { lat, lng } = map.getCenter();
        onArea(lat, ((((lng + 180) % 360) + 360) % 360) - 180);
        setMoved(false);
      }}
    >
      <Search size={15} />
      Search this area
    </button>
  );
}
function Monitor({ fail }: { fail: () => void }) {
  const { map, isLoaded } = useMap();
  useEffect(() => {
    if (!map || isLoaded) return;
    const timer = setTimeout(() => {
      if (!map.isStyleLoaded()) fail();
    }, 3000);
    const handle = () => {
      if (!map.isStyleLoaded()) fail();
    };
    map.on("error", handle);
    return () => {
      clearTimeout(timer);
      map.off("error", handle);
    };
  }, [map, isLoaded, fail]);
  return null;
}
export default function ExplorerMap({
  rows,
  center,
  radius,
  open,
  active,
  onArea,
  sample,
}: {
  rows: Place[];
  center: number[];
  radius: number;
  open: (p: Place) => void;
  active: string;
  onArea: (lat: number, lng: number) => void;
  sample: boolean;
}) {
  const key = sample ? undefined : process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const [lat, lng] = center;
  const ring = useMemo(() => {
    const rad = Math.PI / 180,
      angular = radius / 6371;
    const points = Array.from({ length: 64 }, (_, i) => {
      const bearing = (2 * Math.PI * i) / 64;
      const y = Math.asin(
        Math.sin(lat * rad) * Math.cos(angular) +
          Math.cos(lat * rad) * Math.sin(angular) * Math.cos(bearing),
      );
      const x =
        lng * rad +
        Math.atan2(
          Math.sin(bearing) * Math.sin(angular) * Math.cos(lat * rad),
          Math.cos(angular) - Math.sin(lat * rad) * Math.sin(y),
        );
      return [x / rad, y / rad];
    });
    return { type: "Polygon" as const, coordinates: [[...points, points[0]]] };
  }, [lat, lng, radius]);
  const scale = Math.max(
    0.4,
    ...rows.map((p) =>
      Math.max(
        Math.abs(p.lng - center[1]) * 105,
        Math.abs(p.lat - center[0]) * 111,
      ),
    ),
  );
  function marker(p: Place) {
    return "marker " + (active === p.id ? "selected" : "");
  }
  const fallback = (
    <div className="relativeMap">
      <small>Street map unavailable · Relative positions · N ↑</small>
      {rows.map((p, i) => (
        <button
          key={p.id}
          style={{
            left: 50 + (39 * (p.lng - center[1]) * 105) / scale + "%",
            top: 53 - (34 * (p.lat - center[0]) * 111) / scale + "%",
          }}
          title={p.name}
          className={marker(p)}
          onClick={() => open(p)}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
  if (failed) return fallback;
  const fit =
    rows.length > 1
      ? {
          bounds: [
            Math.min(...rows.map((p) => p.lng)),
            Math.min(...rows.map((p) => p.lat)),
            Math.max(...rows.map((p) => p.lng)),
            Math.max(...rows.map((p) => p.lat)),
          ] as [number, number, number, number],
          fitBoundsOptions: { padding: 40, maxZoom: 15 },
        }
      : {};
  return (
    <Boundary fallback={fallback}>
      <Map
        key={
          center.join() +
          ":" +
          radius +
          ":" +
          rows
            .map((p) => p.id)
            .sort()
            .join()
        }
        theme="light"
        center={
          rows.length === 1
            ? [rows[0].lng, rows[0].lat]
            : [center[1], center[0]]
        }
        zoom={14.3 - Math.log2(radius)}
        {...fit}
        styles={
          key
            ? {
                light:
                  "https://maps.geoapify.com/v1/styles/positron/style.json?apiKey=" +
                  encodeURIComponent(key),
              }
            : undefined
        }
      >
        <Monitor fail={fail} />
        <MapGeoJSON
          data={ring}
          fillPaint={{ "fill-color": "#2563eb", "fill-opacity": 0.06 }}
          linePaint={{
            "line-color": "#2563eb",
            "line-width": 1.5,
            "line-dasharray": [3, 3],
          }}
        />
        <SearchArea onArea={onArea} />
        <MapControls showFullscreen />
        {rows.map((p, i) => (
          <MapMarker
            key={p.id}
            longitude={p.lng}
            latitude={p.lat}
            onClick={() => open(p)}
          >
            <MarkerContent>
              <button title={p.name} className={marker(p)}>
                {i + 1}
              </button>
            </MarkerContent>
            <MarkerTooltip>{p.name}</MarkerTooltip>
          </MapMarker>
        ))}
      </Map>
    </Boundary>
  );
}
