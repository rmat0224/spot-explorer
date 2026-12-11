"use client";

import { useCallback, useState } from "react";
import { useSpotSearch } from "@/hooks/use-spot-search";
import type { SpotResult } from "@/lib/api/types";
import type { LatLng } from "@/lib/geo";
import { messages } from "@/lib/messages";
import type { RuntimeConfig } from "@/lib/runtime-config";
import { searchSpots } from "@/lib/search-spots";
import { AddressBar } from "./address-bar";
import { CurrentLocationButton } from "./current-location-button";
import { ImportNotifier } from "./import-notifier";
import { RadiusControl } from "./radius-control";
import { SearchStatusMessage } from "./search-status";
import { SpotList } from "./spot-list";
import { SpotMap } from "./spot-map";

// 初期の中心は東京駅、半径は 10 km（データが疎なため。ADR-0004）
const TOKYO_STATION: LatLng = { lat: 35.681236, lng: 139.767125 };
const INITIAL_RADIUS_KM = 10;
const INITIAL_ZOOM = 11;
const MAX_RESULTS = 100;

type Props = { config: RuntimeConfig };

/** 地図・検索・リストをまとめた画面 */
export function Explorer({ config }: Props) {
  // 地図の中心は「動かしている間（住所表示用）」と「止まったとき（検索用）」で分けて持つ（ADR-0005）
  const [liveCenter, setLiveCenter] = useState<LatLng>(TOKYO_STATION);
  const [settledCenter, setSettledCenter] = useState<LatLng>(TOKYO_STATION);
  const [radiusKm, setRadiusKm] = useState(INITIAL_RADIUS_KM);
  const [selectedId, setSelectedId] = useState<string>();
  const [flyTo, setFlyTo] = useState<{ center: LatLng; key: number }>();
  const [listOpen, setListOpen] = useState(false);

  const search = useSpotSearch({ center: settledCenter, radiusKm }, searchSpots);

  const selectFromList = useCallback((spot: SpotResult) => {
    setSelectedId(spot.id);
    setFlyTo({ center: { lat: spot.lat, lng: spot.lng }, key: Date.now() });
  }, []);
  const selectFromMap = useCallback((spotId: string) => {
    setSelectedId(spotId);
    setListOpen(true);
  }, []);

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <ImportNotifier />
      <div className="relative min-h-0 flex-1">
        <SpotMap
          styleUrl={config.mapStyleUrl}
          initialCenter={TOKYO_STATION}
          initialZoom={INITIAL_ZOOM}
          spots={search.items}
          searchCircle={search.circle}
          selectedId={selectedId}
          onMove={setLiveCenter}
          onMoveEnd={setSettledCenter}
          onSelect={selectFromMap}
          flyTo={flyTo}
        />
        <AddressBar center={liveCenter} />
        {/* スマートフォンでは地図の出典表示（OpenStreetMap のライセンスで必須）と重ならない高さに置く */}
        <div className="absolute bottom-28 left-3 md:bottom-10">
          <CurrentLocationButton onLocated={(center) => setFlyTo({ center, key: Date.now() })} />
        </div>
        {search.status === "loading" && (
          <p
            role="status"
            className="absolute right-3 top-16 rounded-full bg-white/95 px-3 py-1 text-sm shadow md:top-3"
          >
            {messages.ui.searching}
          </p>
        )}
      </div>

      {/* PC: 右側のパネル / スマートフォン: 下から引き出すパネル（ADR-0006） */}
      <aside
        className={`flex flex-col border-t border-gray-200 bg-white md:h-auto md:w-96 md:border-l md:border-t-0 ${
          listOpen ? "h-[55dvh]" : "h-auto"
        }`}
      >
        <div className="space-y-3 border-b border-gray-100 p-4">
          <h1 className="hidden text-lg font-bold md:block">{messages.ui.title}</h1>
          <RadiusControl radiusKm={radiusKm} onChange={setRadiusKm} />
          <SearchStatusMessage
            status={search.status}
            count={search.items.length}
            truncated={search.truncated}
            maxResults={MAX_RESULTS}
            radiusKm={radiusKm}
            errorCode={search.errorCode}
            errorReferenceId={search.errorReferenceId}
            onWiden={setRadiusKm}
          />
          <button
            type="button"
            onClick={() => setListOpen((open) => !open)}
            className="w-full rounded-md border border-gray-300 py-1.5 text-sm md:hidden"
          >
            {listOpen ? messages.ui.closeList : messages.ui.openList(search.items.length)}
          </button>
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto ${listOpen ? "block" : "hidden"} md:block`}>
          <SpotList spots={search.items} selectedId={selectedId} onSelect={selectFromList} />
        </div>
      </aside>
    </div>
  );
}
