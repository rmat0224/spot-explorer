import type { components } from "./schema";

// API の型は OpenAPI から生成したもの（schema.d.ts）を唯一の情報源にする（ADR-0006）
export type Schemas = components["schemas"];
export type ErrorResponse = Schemas["ErrorResponse"];
export type SpotResult = Schemas["SpotResult"];
export type SearchSpotsResponse = Schemas["SearchSpotsResponse"];
export type ReverseGeocodeResponse = Schemas["ReverseGeocodeResponse"];
export type LatestImportResponse = Schemas["LatestImportResponse"];

/** API が返すエラーコード */
export type ApiErrorCode = ErrorResponse["code"];
/** Web（API の中継）で発生するエラーコード */
export type WebErrorCode = "API_UNAVAILABLE" | "API_TIMEOUT";
export type ErrorCode = ApiErrorCode | WebErrorCode;
