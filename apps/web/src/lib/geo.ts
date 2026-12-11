import distance from "@turf/distance";
import { point } from "@turf/helpers";

export type LatLng = { lat: number; lng: number };
export type Circle = { center: LatLng; radiusKm: number };

/**
 * 2 点間の距離（メートル）。地球を球体（半径 6,371,008.8 m）として計算する。
 * バック（PostGIS, use_spheroid = false）と計算モデルをそろえる（ADR-0004）。
 */
export const distanceMeters = (a: LatLng, b: LatLng): number =>
  distance(point([a.lng, a.lat]), point([b.lng, b.lat]), { units: "meters" });

/** 円の内側か（境界を含む。PostGIS の ST_DWithin と同じ） */
export const isInsideCircle = (circle: Circle, target: LatLng): boolean =>
  distanceMeters(circle.center, target) <= circle.radiusKm * 1000;
