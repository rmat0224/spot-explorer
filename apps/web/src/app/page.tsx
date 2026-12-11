import { connection } from "next/server";
import { Suspense } from "react";
import { Explorer } from "@/components/explorer";
import { readRuntimeConfig } from "@/lib/runtime-config";

/** 実行時の環境変数は、リクエストを受けてから読む（ビルド時に埋め込まない。ADR-0006） */
async function ConfiguredExplorer() {
  await connection();
  return <Explorer config={readRuntimeConfig()} />;
}

export default function Home() {
  return (
    <Suspense fallback={<main className="min-h-screen" aria-busy="true" />}>
      <ConfiguredExplorer />
    </Suspense>
  );
}
