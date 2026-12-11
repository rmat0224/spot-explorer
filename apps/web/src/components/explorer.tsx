"use client";

import type { RuntimeConfig } from "@/lib/runtime-config";

type Props = { config: RuntimeConfig };

/** 地図・リスト・住所表示をまとめた画面（U5 以降で実装する） */
export function Explorer({ config }: Props) {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold">Spot Explorer</h1>
        <p className="mt-2 text-sm text-gray-500" data-testid="map-style-url">
          {config.mapStyleUrl}
        </p>
      </div>
    </main>
  );
}
