"""距離の判定の共有フィクスチャ（fixtures/distance-cases.json）を生成する。

フロント（turf.js）とバック（PostGIS, use_spheroid = false）で「円の内側か」の判定が
一致することを確かめるため、検索円の境界の ±0.5 m に地点を置く（ADR-0004）。
地球は球体（半径 6,371,008.8 m。turf.js と同じ平均半径）として計算する。

実行: python3 scripts/generate-distance-cases.py > fixtures/distance-cases.json
"""
import json
import math

EARTH_RADIUS_M = 6_371_008.8
MARGIN_M = 0.5

CENTERS = [
    ("東京駅", 35.681236, 139.767125, 10_000),
    ("札幌（高緯度・大きな半径）", 43.062593, 141.35357, 300_000),
    ("那覇（小さな半径）", 26.217032, 127.719488, 1_000),
]
BEARINGS = [0, 45, 90, 135, 180, 225, 270, 315]


def destination(lat, lng, bearing_deg, distance_m):
    d = distance_m / EARTH_RADIUS_M
    b = math.radians(bearing_deg)
    p1, l1 = math.radians(lat), math.radians(lng)
    p2 = math.asin(math.sin(p1) * math.cos(d) + math.cos(p1) * math.sin(d) * math.cos(b))
    l2 = l1 + math.atan2(math.sin(b) * math.sin(d) * math.cos(p1), math.cos(d) - math.sin(p1) * math.sin(p2))
    return round(math.degrees(p2), 9), round(math.degrees(l2), 9)


cases = []
for label, lat, lng, radius in CENTERS:
    for bearing in BEARINGS:
        for inside, offset in ((True, -MARGIN_M), (False, MARGIN_M)):
            p_lat, p_lng = destination(lat, lng, bearing, radius + offset)
            cases.append({
                "label": f"{label} 半径{radius}m 方位{bearing}° {'内側' if inside else '外側'}",
                "center": {"lat": lat, "lng": lng},
                "radiusMeters": radius,
                "point": {"lat": p_lat, "lng": p_lng},
                "inside": inside,
            })

print(json.dumps({"earthRadiusMeters": EARTH_RADIUS_M, "cases": cases}, ensure_ascii=False, indent=2))
