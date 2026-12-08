"""
Move each zone with the forecast surface currents, from the time the satellite saw it to the time a
vessel leaving now would reach it. Fronts and plankton patches drift with the water; the captain goes
to where the patch should be on arrival, not where it was when the picture was taken.

Currents: Copernicus Marine global analysis & forecast, 1/12 deg, 6-hourly (falls back to daily).
"""
import datetime as dt
import math

import numpy as np

CUR_DATASETS = [
    ("cmems_mod_glo_phy-cur_anfc_0.083deg_PT6H-i", "6-hourly"),
    ("cmems_mod_glo_phy-cur_anfc_0.083deg_P1D-m", "daily"),
]
KM_PER_DEG = 111.32


_CACHE = {}


def load_currents(box, t0, t1):
    import copernicusmarine as cm

    c = _CACHE.get("ds")
    if c is not None and c[1] <= t0 and c[2] >= t1:   # one download per run, reused for every zone list
        return c[0], c[3]
    t0, t1 = t0 - dt.timedelta(hours=2), t1 + dt.timedelta(hours=24)

    last = None
    for ds_id, label in CUR_DATASETS:
        try:
            kw = dict(dataset_id=ds_id, variables=["uo", "vo"],
                      minimum_longitude=box["lon_min"] - 0.5, maximum_longitude=box["lon_max"] + 0.5,
                      minimum_latitude=box["lat_min"] - 0.5, maximum_latitude=box["lat_max"] + 0.5,
                      start_datetime=(t0 - dt.timedelta(hours=12)).strftime("%Y-%m-%dT%H:%M:%S"),
                      end_datetime=(t1 + dt.timedelta(hours=12)).strftime("%Y-%m-%dT%H:%M:%S"),
                      minimum_depth=0, maximum_depth=1)
            try:
                ds = cm.open_dataset(coordinates_selection_method="nearest", **kw)
            except TypeError:
                ds = cm.open_dataset(**kw)
            if "depth" in ds.dims:
                ds = ds.isel(depth=0)
            ds = ds.load()
            print(f"[drift] currents: {ds_id} ({label}), {ds.sizes['time']} time steps")
            _CACHE["ds"] = (ds, t0, t1, ds_id)
            return ds, ds_id
        except Exception as e:  # noqa: BLE001
            last = e
            print(f"[drift] {ds_id}: {e}")
    raise RuntimeError(f"no current forecast: {last}")


def velocity(ds, lat, lon, t):
    """Surface current (m/s, east and north) at a point and time, linear in space and time."""
    tt = np.datetime64(t.replace(tzinfo=None))
    times = ds["time"].values
    k = int(np.clip(np.searchsorted(times, tt), 1, len(times) - 1))
    span = (times[k] - times[k - 1]) / np.timedelta64(1, "s")
    w = float(np.clip((tt - times[k - 1]) / np.timedelta64(1, "s") / span, 0, 1)) if span else 0.0
    p = ds.interp(latitude=lat, longitude=lon)
    u = (1 - w) * float(p["uo"].isel(time=k - 1)) + w * float(p["uo"].isel(time=k))
    v = (1 - w) * float(p["vo"].isel(time=k - 1)) + w * float(p["vo"].isel(time=k))
    return (0.0 if math.isnan(u) else u), (0.0 if math.isnan(v) else v)


def advect(ds, lat, lon, t0, t1, step_h=1.0):
    """Midpoint (RK2) integration of a surface parcel from t0 to t1."""
    t, la, lo = t0, lat, lon
    dt_s = step_h * 3600
    while t < t1:
        h = min(dt_s, (t1 - t).total_seconds())
        u, v = velocity(ds, la, lo, t)
        mla = la + v * h / 2 / 1000 / KM_PER_DEG
        mlo = lo + u * h / 2 / 1000 / (KM_PER_DEG * math.cos(math.radians(la)))
        u, v = velocity(ds, mla, mlo, t + dt.timedelta(seconds=h / 2))
        la += v * h / 1000 / KM_PER_DEG
        lo += u * h / 1000 / (KM_PER_DEG * math.cos(math.radians(la)))
        t += dt.timedelta(seconds=h)
    return la, lo


def apply(zones, box, seen_at, port, speed_kn=10.0, now=None, valid_h=12, nm_between=None, bearing=None):
    """Add to each zone where it should be when a vessel leaving now arrives. Changes zones in place."""
    now = now or dt.datetime.utcnow()
    if not zones:
        return {}
    far = max(z["distance_nm"] for z in zones)
    ds, ds_id = load_currents(box, seen_at, now + dt.timedelta(hours=far / speed_kn + 2))
    for z in zones:
        travel_h = z["distance_nm"] / speed_kn
        arrive = now + dt.timedelta(hours=travel_h)
        la, lo = advect(ds, z["lat"], z["lon"], seen_at, arrive)
        moved_km = math.hypot((la - z["lat"]) * KM_PER_DEG, (lo - z["lon"]) * KM_PER_DEG * math.cos(math.radians(la)))
        moved_dir = (math.degrees(math.atan2((lo - z["lon"]) * math.cos(math.radians(la)), la - z["lat"])) + 360) % 360
        z["arrival"] = {
            "lat": round(la, 4), "lon": round(lo, 4),
            "moved_km": round(moved_km, 1), "moved_dir_deg": round(moved_dir),
            "hours_since_seen": round((arrive - seen_at).total_seconds() / 3600, 1),
            "arrive_utc": arrive.strftime("%Y-%m-%dT%H:%M"),
            "valid_until_utc": (arrive + dt.timedelta(hours=valid_h)).strftime("%Y-%m-%dT%H:%M"),
        }
        if nm_between and bearing:
            z["arrival"]["distance_nm"] = round(nm_between(port["lat"], port["lon"], la, lo))
            z["arrival"]["bearing_deg"] = round(bearing(port["lat"], port["lon"], la, lo))
    return {"currents": ds_id, "speed_kn": speed_kn, "computed_utc": now.strftime("%Y-%m-%dT%H:%M")}
