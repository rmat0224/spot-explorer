// MapLibre GL JS v6 は、ライブラリ本体と同じ場所にワーカー（maplibre-gl-worker.mjs）がある前提で読み込む。
// バンドル後はその場所に存在しないため、public/ に置いて setWorkerUrl() で場所を指定する。
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("maplibre-gl/dist/maplibre-gl.css"));
const out = join(import.meta.dirname, "../public/maplibre");
mkdirSync(out, { recursive: true });
copyFileSync(join(dist, "maplibre-gl-worker.mjs"), join(out, "maplibre-gl-worker.mjs"));
console.log("MapLibre のワーカーを public/maplibre/ にコピーしました");
