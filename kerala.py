"""
"Kerala method" layer for Madar Offshore: the Indian INCOIS potential fishing zone (PFZ) idea, kept simple
so it can be compared with Madar's full model on real fishing positions.

  Fishing zone = where a sea-surface-temperature front and a chlorophyll front sit in the same place,
  on today's pictures only. No time lags, no species models, no currents in the score.

Score per cell = geometric mean of the two normalised front strengths, after letting each front spread
~10 km (the two edges rarely fall on the exact same pixel). Zones are the strongest local peaks.
"""
import math

import numpy as np


def _front(field, ocean, step_km, coslat, smooth=1.2):
    from scipy.ndimage import gaussian_filter, sobel

    w = gaussian_filter(ocean.astype("float32"), smooth)
    f = np.where(ocean & np.isfinite(field), field, 0)
    have = (ocean & np.isfinite(field)).astype("float32")
    sm = gaussian_filter(f, smooth) / np.maximum(gaussian_filter(have, smooth), 1e-3)
    sm = np.where(gaussian_filter(have, smooth) > 0.5, sm, np.nan)
    sm = np.where(np.isfinite(sm), sm, np.nanmean(sm))
    g = np.hypot(sobel(sm, axis=1) / (8 * step_km * coslat), sobel(sm, axis=0) / (8 * step_km))
    g[~ocean] = 0
    g[w < 0.85] = 0          # last cells before land are not reliable
    ref = np.nanpercentile(g[ocean], 97) or 1e-6
    return np.clip(g / ref, 0, 1)


def build(lats, lons, sst, chl, min_offshore_km=6):
    from scipy.ndimage import distance_transform_edt, maximum_filter

    ocean = np.isfinite(sst)
    step_km = abs(float(lats[1] - lats[0])) * 111
    coslat = math.cos(math.radians(float(np.mean(lats))))
    sst_f = _front(sst, ocean, step_km, coslat)
    if chl is None or (np.isfinite(chl) & ocean).mean() < 0.15:
        return None, "no chlorophyll today"
    chl_f = _front(np.log10(np.where(np.isfinite(chl) & (chl > 0), chl, np.nan)), ocean, step_km, coslat)
    r = max(1, int(round(10 / step_km)))          # ~10 km tolerance between the two edges
    sst_d, chl_d = maximum_filter(sst_f, size=2 * r + 1), maximum_filter(chl_f, size=2 * r + 1)
    score = np.sqrt(sst_d * chl_d) * np.minimum(sst_f + chl_f, 1)   # both fronts near, at least one right here
    dist_km = distance_transform_edt(ocean) * step_km
    score[(dist_km < min_offshore_km) | ~ocean] = 0
    mx = float(score.max()) or 1.0
    return (score / mx).astype("float32"), None


def zones(lats, lons, score, port, nm_between, bearing, max_nm=150, n=5):
    from scipy.ndimage import maximum_filter

    peaks = (score == maximum_filter(score, size=7)) & (score > 0.3)
    cand = []
    for j, i in zip(*np.nonzero(peaks)):
        la, lo = float(lats[j]), float(lons[i])
        d = nm_between(port["lat"], port["lon"], la, lo)
        if d <= max_nm:
            cand.append((float(score[j, i]), la, lo, d))
    cand.sort(reverse=True)
    out = []
    for v, la, lo, d in cand:
        if all(math.hypot(la - z["lat"], (lo - z["lon"]) * 0.92) > 0.45 for z in out):
            out.append({"id": f"K{len(out) + 1}", "lat": round(la, 4), "lon": round(lo, 4), "confidence": round(v * 100),
                        "distance_nm": round(d), "bearing_deg": round(bearing(port["lat"], port["lon"], la, lo))})
        if len(out) == n:
            break
    return out
