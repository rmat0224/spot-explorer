"use client";

import circle from "@turf/circle";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SpotResult } from "@/lib/api/types";
import type { Circle, LatLng } from "@/lib/geo";
import { messages } from "@/lib/messages";

type Props = {
  styleUrl: string;
  initialCenter: LatLng;
  initialZoom: number;
  spots: SpotResult[];
  searchCircle?: Circle;
  selectedId?: string;
  /** 地図を動かしている間（高頻度） */
  onMove: (center: LatLng) => void;
  /** 地図の移動が止まったとき */
  onMoveEnd: (center: LatLng) => void;
  onSelect: (spotId: string) => void;
  /** 地図の中心を移動させる（リストの選択・現在地） */
  flyTo?: { center: LatLng; key: number };
};

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
// このアプリが追加するソース（地図のタイルではない）
const OWN_SOURCES = new Set(["spots", "search-circle"]);

const spotsToGeoJson = (spots: SpotResult[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: spots.map((spot) => ({
    type: "Feature",
    id: spot.id,
    properties: { id: spot.id, name: spot.name },
    geometry: { type: "Point", coordinates: [spot.lng, spot.lat] },
  })),
});

/** 検索円は測地線上の円として描く（画面上の円は、半径が大きいほど・高緯度ほど実際の範囲とずれる。ADR-0004） */
const circleToGeoJson = (c?: Circle): GeoJSON.FeatureCollection =>
  c
    ? { type: "FeatureCollection", features: [circle([c.center.lng, c.center.lat], c.radiusKm, { steps: 128, units: "kilometers" })] }
    : EMPTY;

/** MapLibre GL JS の地図。マーカーは GeoJSON のレイヤーで描く（件数が増えても DOM を増やさない） */
export function SpotMap(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [tileError, setTileError] = useState(false);
  // コールバックは最新のものを参照する（地図のイベントは一度だけ登録する）
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let disposed = false;
    // MapLibre はブラウザでのみ動くため、マウント後に読み込む
    void import("maplibre-gl").then(({ Map, NavigationControl, getVersion, setWorkerUrl }) => {
      if (disposed || !container.current) return;
      // ワーカーは public/ に置いたものを使う（scripts/copy-maplibre-worker.mjs）
      setWorkerUrl(`/maplibre/maplibre-gl-worker.mjs?v=${getVersion()}`);
      const { styleUrl, initialCenter, initialZoom } = latest.current;
      const instance = new Map({
        container: container.current,
        style: styleUrl,
        center: [initialCenter.lng, initialCenter.lat],
        zoom: initialZoom,
      });
      map.current = instance;
      instance.addControl(new NavigationControl({ showCompass: false }), "bottom-right");

      const centerOf = (): LatLng => {
        const { lat, lng } = instance.getCenter();
        return { lat, lng };
      };
      instance.on("move", () => latest.current.onMove(centerOf()));
      instance.on("moveend", () => latest.current.onMoveEnd(centerOf()));
      // タイル・スタイルの取得失敗（広告ブロッカー・提供停止など）は、無言の空白にせず知らせる（ADR-0006）
      instance.on("error", () => setTileError(true));
      // 一時的な失敗（移動中の通信エラーなど）の後でも、地図のタイルを取得できたら表示を戻す。
      // - 取得に失敗したタイルでも data イベントは発生するため、読み込めたタイルに限る
      // - このアプリの GeoJSON（スポット・検索円）も内部でタイルになるため、地図のタイルに限る
      instance.on("data", (event) => {
        if (
          event.dataType === "source" &&
          "sourceId" in event &&
          !OWN_SOURCES.has(event.sourceId) &&
          "tile" in event &&
          event.tile?.state === "loaded"
        ) {
          setTileError(false);
        }
      });

      instance.on("load", () => {
        instance.addSource("search-circle", { type: "geojson", data: EMPTY });
        instance.addLayer({
          id: "search-circle-fill",
          type: "fill",
          source: "search-circle",
          paint: { "fill-color": "#2563eb", "fill-opacity": 0.08 },
        });
        instance.addLayer({
          id: "search-circle-line",
          type: "line",
          source: "search-circle",
          paint: { "line-color": "#2563eb", "line-width": 1.5, "line-dasharray": [2, 2] },
        });
        instance.addSource("spots", { type: "geojson", data: EMPTY, promoteId: "id" });
        instance.addLayer({
          id: "spots",
          type: "circle",
          source: "spots",
          paint: {
            "circle-radius": ["case", ["boolean", ["feature-state", "selected"], false], 9, 6],
            "circle-color": ["case", ["boolean", ["feature-state", "selected"], false], "#dc2626", "#2563eb"],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        });
        instance.on("click", "spots", (event) => {
          const id = event.features?.[0]?.properties?.id;
          if (typeof id === "string") latest.current.onSelect(id);
        });
        instance.on("mouseenter", "spots", () => {
          instance.getCanvas().style.cursor = "pointer";
        });
        instance.on("mouseleave", "spots", () => {
          instance.getCanvas().style.cursor = "";
        });
        setLoaded(true);
        // 初期位置でも検索が始まるように、現在の中心を通知する
        latest.current.onMoveEnd(centerOf());
      });
    });

    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    (map.current?.getSource("spots") as GeoJSONSource | undefined)?.setData(spotsToGeoJson(props.spots));
  }, [loaded, props.spots]);

  useEffect(() => {
    if (!loaded) return;
    (map.current?.getSource("search-circle") as GeoJSONSource | undefined)?.setData(circleToGeoJson(props.searchCircle));
  }, [loaded, props.searchCircle]);

  useEffect(() => {
    const instance = map.current;
    if (!loaded || !instance || !props.selectedId) return;
    instance.setFeatureState({ source: "spots", id: props.selectedId }, { selected: true });
    return () => {
      if (instance.getSource("spots")) instance.setFeatureState({ source: "spots", id: props.selectedId }, { selected: false });
    };
  }, [loaded, props.selectedId, props.spots]);

  const flyTo = props.flyTo;
  useEffect(() => {
    if (!flyTo || !map.current) return;
    map.current.flyTo({ center: [flyTo.center.lng, flyTo.center.lat], zoom: Math.max(map.current.getZoom(), 13) });
  }, [flyTo]);

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" data-testid="map" />
      {/* 地図の中心（住所を表示している地点） */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="h-5 w-5 rounded-full border-2 border-gray-900/70 bg-white/40" />
      </div>
      {tileError && (
        <p role="alert" className="absolute inset-x-3 bottom-3 rounded-md bg-white/95 p-3 text-sm text-gray-800 shadow">
          {messages.ui.mapUnavailable}
        </p>
      )}
    </div>
  );
}
