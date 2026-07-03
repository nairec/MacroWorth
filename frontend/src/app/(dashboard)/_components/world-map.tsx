"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ReactECharts from "echarts-for-react";
import * as echarts from "echarts";
import { feature } from "topojson-client";

import { useMediaQuery } from "@/hooks/use-media-query";
import { normalizeCountryName } from "./country-name-map";

interface WorldMapProps {
  data: { country: string; weight: number }[];
}

const TOPO_URL =
  "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json";

// ── Polygon winding-order fix ──────────────────────────────────────────
// Some polygons in the TopoJSON have clockwise winding instead of the
// GeoJSON-required counter-clockwise for outer rings.  This causes
// horizontal "inside-out" stripes across countries like Russia and Fiji.
function ccw(ring: number[][]): number[][] {
  // Signed area via shoelace formula (positive → counter-clockwise ✓)
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += (ring[j][0] - ring[i][0]) * (ring[i][1] + ring[j][1]);
  }
  if (area >= 0) return ring;         // already CCW
  return [...ring].reverse();          // fix winding
}

function fixWinding(geom: Record<string, unknown>): Record<string, unknown> {
  const coords = geom.coordinates as unknown as number[][][] | number[][][][];
  if (geom.type === "Polygon") {
    coords[0] = ccw(coords[0] as number[][]);
  } else if (geom.type === "MultiPolygon") {
    for (const poly of coords as number[][][][]) {
      poly[0] = ccw(poly[0] as number[][]);
    }
  }
  return geom;
}

export default function WorldMap({ data }: WorldMapProps) {
  const [ready, setReady] = useState(false);
  const chartRef = useRef<ReactECharts>(null);
  const isWide = useMediaQuery("(min-width: 640px)");

  useEffect(() => {
    let cancelled = false;
    fetch(TOPO_URL)
      .then((res) => res.json())
      .then((topo) => {
        if (cancelled) return;
        const geoJSON = feature(topo, topo.objects.countries) as unknown as Record<string, unknown>;

        // Fix winding order + remove Antarctica
        const feats = geoJSON.features as Record<string, unknown>[] | undefined;
        if (feats) {
          for (const f of feats) {
            if (f.geometry) fixWinding(f.geometry as Record<string, unknown>);
          }
          geoJSON.features = feats.filter(
            (f) =>
              (f.properties as Record<string, unknown> | undefined)?.name !==
                "Antarctica" && f.id !== "ATA",
          );
        }

        echarts.registerMap("world", geoJSON as unknown as Parameters<typeof echarts.registerMap>[1]);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const maxWeight = useMemo(
    () => (data?.length ? Math.max(...data.map((d) => d.weight)) : 0),
    [data],
  );

  const mapData = useMemo(
    () =>
      (data ?? []).map((d) => ({
        name: normalizeCountryName(d.country),
        value: d.weight,
      })),
    [data],
  );

  const option = useMemo(
    () => ({
      tooltip: {
        trigger: "item" as const,
        formatter: (params: { name: string; value?: number }) => {
          if (params.value == null) return `${params.name}: —`;
          return `${params.name}: <strong>${params.value}%</strong>`;
        },
        backgroundColor: "rgba(10, 14, 23, 0.95)",
        borderColor: "rgba(26, 39, 68, 0.6)",
        borderWidth: 1,
        textStyle: { color: "#ccc", fontSize: 12 },
      },
      visualMap: {
        min: 0,
        max: maxWeight || 1,
        calculable: true,
        text: ["High", "Low"] as [string, string],
        textStyle: { color: "#888" },
        inRange: {
          color: ["#0d1421", "#1a2744", "#005580", "#0088aa", "#00d4ff"],
        },
        itemWidth: 10,
        itemHeight: isWide ? 120 : 80,
        left: isWide ? ("left" as const) : ("center" as const),
        bottom: isWide ? 20 : 8,
        orient: isWide ? ("vertical" as const) : ("horizontal" as const),
      },
      series: [
        {
          type: "map" as const,
          map: "world",
          roam: true,
          data: mapData,
          selectedMode: false as const,
          label: { show: false },
          boundingCoords: [[-180, -55], [180, 75]],
          center: [10, 25],
          zoom: 1.1,
          itemStyle: {
            borderColor: "#1a2744",
            borderWidth: 0.3,
            areaColor: "#0d1421",
          },
          emphasis: {
            label: { show: true, color: "#fff", fontSize: 11 },
            itemStyle: { areaColor: "#00d4ff" },
          },
        },
      ],
      backgroundColor: "transparent",
    }),
    [isWide, mapData, maxWeight],
  );

  if (!ready || !data || data.length === 0) return null;

  return (
    <div className="aspect-[4/3] w-full sm:aspect-[16/9]">
      <ReactECharts
        ref={chartRef}
        option={option}
        style={{ height: "100%", width: "100%" }}
        notMerge
        lazyUpdate
      />
    </div>
  );
}
