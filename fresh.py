"""
Freshest-data layer for Madar Offshore.

The daily map is built on gap-free "L4" products (no holes under clouds), but those arrive about a day
late. This module lays the newest clear-sky observations on top of them, where the sky was clear:

  1. NOAA CoastWatch near-real-time products (no account needed, through ERDDAP):
       - SST: ACSPO super-collated L3S from all polar satellites (VIIRS, AVHRR...), 0.02 deg
       - Chlorophyll: VIIRS S-NPP + NOAA-20, 4 km
  2. Sentinel-3 straight from EUMETSAT, about 3 hours after the satellite passes
     (OLCI chlorophyll 300 m, SLSTR SST 1 km). Needs a free EUMETSAT account:
     GitHub secrets EUMETSAT_KEY and EUMETSAT_SECRET. Skipped without them.

Each fresh field is bias-matched to the base field on the pixels both see (skin vs foundation
temperature, sensor differences), then copied in where it has data. Cloudy pixels keep the base value.
"""
import datetime as dt
import json
import os
import tempfile
import zipfile

import numpy as np

UA = {"User-Agent": "Mozilla/5.0 (dakhla-radar; +https://github.com/Negjir/dakhla-radar)"}

# The NOAA West Coast node (pfeg) answers GitHub's servers faster than the central one: it goes first.
FRESH_SST_ERDDAP = [
    {"name": "NOAA VIIRS SST NRT", "base": "https://coastwatch.pfeg.noaa.gov/erddap/griddap/nesdisVHNsstDaily"},
    {"name": "NOAA ACSPO L3S NRT", "base": "https://coastwatch.noaa.gov/erddap/griddap/noaacwLEOACSPOSSTL3SnrtCDaily"},
]
FRESH_CHL_ERDDAP = [
    {"name": "NOAA VIIRS CHL NRT", "base": "https://coastwatch.pfeg.noaa.gov/erddap/griddap/nesdisVHNchlaDaily"},
    {"name": "NOAA VIIRS CHL NRT", "base": "https://coastwatch.noaa.gov/erddap/griddap/noaacwNPPN20VIIRSchlociDaily"},
]


def _get(url, timeout=90):
    import urllib.request

    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def _info(base):
    """Variables, their dimensions and the latitude order of an ERDDAP griddap dataset."""
    rows = json.loads(_get(base.replace("/griddap/", "/info/") + "/index.json", 60))["table"]["rows"]
    dims, variables, lat_range = [], {}, None
    for row_type, var, attr, _dtype, value in rows:
        if row_type == "dimension":
            dims.append(var)
        elif row_type == "variable":
            variables[var] = value   # value = comma-separated dimension names
        elif row_type == "attribute" and var in ("latitude", "lat") and attr == "actual_range":
            lat_range = [float(x) for x in value.split(",")]
    return dims, variables, lat_range


def _pick(variables, words):
    for w in words:
        for v in variables:
            if w in v.lower() and "quality" not in v.lower() and "flag" not in v.lower():
                return v
    raise RuntimeError(f"no variable like {words}")


def erddap_latest(src, box, words):
    """Newest day of an ERDDAP dataset over the box. Returns (lats, lons, field, date) or raises."""
    import xarray as xr

    dims, variables, lat_range = _info(src["base"])
    var = _pick(variables, words)
    vdims = [d.strip() for d in variables[var].split(",")]
    lat_name = "latitude" if "latitude" in vdims else "lat"
    lon_name = "longitude" if "longitude" in vdims else "lon"
    lat_desc = bool(lat_range) and lat_range[0] > lat_range[1]
    la = (box["lat_max"], box["lat_min"]) if lat_desc else (box["lat_min"], box["lat_max"])
    parts = []
    for d in vdims:
        if d == "time":
            parts.append("[(last)]")
        elif d == lat_name:
            parts.append(f"[({la[0]}):1:({la[1]})]")
        elif d == lon_name:
            parts.append(f"[({box['lon_min']}):1:({box['lon_max']})]")
        else:
            parts.append("[0]")
    data = _get(f"{src['base']}.nc?{var}{''.join(parts)}")
    with tempfile.NamedTemporaryFile(suffix=".nc", delete=False) as f:
        f.write(data)
        path = f.name
    ds = xr.open_dataset(path)
    da = ds[var]
    for d in [x for x in da.dims if x not in (lat_name, lon_name)]:
        da = da.isel({d: 0})
    used = str(np.datetime_as_string(ds["time"].values[0], unit="m"))
    return da[lat_name].values, da[lon_name].values, da.values.astype("float32"), used


def regrid(src_lats, src_lons, field, lats, lons):
    """Average a finer field into the target grid cells (nearest cell for coarser fields)."""
    out_sum = np.zeros((lats.size, lons.size), "float64")
    out_n = np.zeros((lats.size, lons.size), "float64")
    la2, lo2 = (np.meshgrid(src_lats, src_lons, indexing="ij") if field.ndim == 2 and src_lats.ndim == 1
                else (src_lats, src_lons))
    ok = np.isfinite(field) & np.isfinite(la2) & np.isfinite(lo2)
    if not ok.any():
        return np.full((lats.size, lons.size), np.nan, "float32")
    fl, la_v, lo_v = field[ok], la2[ok], lo2[ok]
    lat_sorted = np.sort(lats)
    dlat = abs(float(np.median(np.diff(lat_sorted)))) if lats.size > 1 else 0.05
    dlon = abs(float(np.median(np.diff(lons)))) if lons.size > 1 else 0.05
    j = np.searchsorted(lat_sorted, la_v).clip(1, lats.size - 1)
    j = np.where(np.abs(lat_sorted[j - 1] - la_v) < np.abs(lat_sorted[j] - la_v), j - 1, j)
    i = np.searchsorted(lons, lo_v).clip(1, lons.size - 1)
    i = np.where(np.abs(lons[i - 1] - lo_v) < np.abs(lons[i] - lo_v), i - 1, i)
    inside = (np.abs(lat_sorted[j] - la_v) <= dlat) & (np.abs(lons[i] - lo_v) <= dlon)
    if lats[0] > lats[-1]:   # target grid runs north to south
        j = lats.size - 1 - j
    np.add.at(out_sum, (j[inside], i[inside]), fl[inside])
    np.add.at(out_n, (j[inside], i[inside]), 1)
    with np.errstate(invalid="ignore"):
        return (out_sum / out_n).astype("float32")


def merge(base, fresh, log=False):
    """Bias-match fresh to base on shared pixels, then use fresh where it has data. Returns (merged, share)."""
    b = np.log10(np.clip(base, 1e-3, None)) if log else base
    f = np.log10(np.clip(fresh, 1e-3, None)) if log else fresh
    both = np.isfinite(b) & np.isfinite(f)
    if both.sum() < 30:
        return base, 0.0
    f = f - float(np.median(f[both] - b[both]))
    use = np.isfinite(f) & np.isfinite(b)
    m = np.where(use, f, b)
    share = float(use.sum() / max(np.isfinite(b).sum(), 1))
    return (10 ** m if log else m).astype("float32"), share


# ------------------------------------------------------------------ Sentinel-3 straight from EUMETSAT
S3_COLLECTIONS = {"chl": "EO:EUM:DAT:0407",   # OLCI Level-2 Water Full Resolution (300 m)
                  "sst": "EO:EUM:DAT:0412"}   # SLSTR Level-2 Water Surface Temperature (1 km)


def _s3_entries(product, wanted):
    names = list(getattr(product, "entries", []) or [])
    return [n for n in names if any(n.endswith(w) for w in wanted)]


def sentinel3(box, lats, lons, since_hours=30):
    """Newest Sentinel-3 NRT passes over the box (last `since_hours`), regridded. {} without an account."""
    key, secret = os.environ.get("EUMETSAT_KEY"), os.environ.get("EUMETSAT_SECRET")
    if not (key and secret):
        print("[fresh] Sentinel-3: no EUMETSAT account set (secrets EUMETSAT_KEY / EUMETSAT_SECRET), skipped")
        return {}
    import eumdac
    import xarray as xr

    store = eumdac.DataStore(eumdac.AccessToken((key, secret)))
    now = dt.datetime.utcnow()
    poly = (f"POLYGON(({box['lon_min']} {box['lat_min']},{box['lon_max']} {box['lat_min']},"
            f"{box['lon_max']} {box['lat_max']},{box['lon_min']} {box['lat_max']},{box['lon_min']} {box['lat_min']}))")
    out = {}
    for kind, cid in S3_COLLECTIONS.items():
        try:
            prods = list(store.get_collection(cid).search(geo=poly, dtstart=now - dt.timedelta(hours=since_hours),
                                                          dtend=now, timeliness="NR"))
        except Exception as e:  # noqa: BLE001
            print(f"[fresh] Sentinel-3 {kind}: search failed -> {e}")
            continue
        prods.sort(key=lambda p: p.sensing_start, reverse=True)
        acc_sum = np.zeros((lats.size, lons.size)); acc_n = np.zeros_like(acc_sum); newest = None
        for p in prods[:4]:
            try:
                tmp = tempfile.mkdtemp()
                wanted = ["chl_nn.nc", "geo_coordinates.nc", "wqsf.nc"] if kind == "chl" else [".nc"]
                files = {}
                for entry in _s3_entries(p, wanted) or wanted:
                    with p.open(entry=entry) as fsrc:
                        path = os.path.join(tmp, os.path.basename(entry))
                        with open(path, "wb") as fdst:
                            fdst.write(fsrc.read())
                    files[os.path.basename(entry)] = path
                if kind == "chl":
                    geo = xr.open_dataset(files["geo_coordinates.nc"])
                    chl = xr.open_dataset(files["chl_nn.nc"])
                    v = [x for x in chl.data_vars if "chl" in x.lower() and "err" not in x.lower()][0]
                    field = 10 ** chl[v].values.astype("float64")   # stored as log10(mg/m3)
                    la2, lo2 = geo["latitude"].values, geo["longitude"].values
                else:
                    nc = [f for n, f in files.items() if "L2P" in n or "WST" in n.upper()] or list(files.values())
                    ds = xr.open_dataset(nc[0])
                    sst = ds["sea_surface_temperature"]
                    q = ds["quality_level"] if "quality_level" in ds else None
                    sst = sst.isel(time=0) if "time" in sst.dims else sst
                    field = sst.values.astype("float64") - 273.15
                    if q is not None:
                        qv = q.isel(time=0).values if "time" in q.dims else q.values
                        field = np.where(qv >= 4, field, np.nan)
                    la2, lo2 = ds["lat"].values, ds["lon"].values
                g = regrid(la2, lo2, field, lats, lons)
                ok = np.isfinite(g)
                acc_sum[ok] += g[ok]; acc_n[ok] += 1
                newest = newest or p.sensing_start
            except Exception as e:  # noqa: BLE001
                print(f"[fresh] Sentinel-3 {kind}: {p} -> {e}")
        if acc_n.any():
            with np.errstate(invalid="ignore"):
                out[kind] = ((acc_sum / acc_n).astype("float32"), newest.strftime("%Y-%m-%dT%H:%M"))
            print(f"[fresh] Sentinel-3 {kind}: newest pass {out[kind][1]} UTC")
    return out


# ------------------------------------------------------------------ Sentinel-3 from Copernicus Data Space
CDSE_TOKEN = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"
CDSE_CAT = "https://catalogue.dataspace.copernicus.eu/odata/v1/Products"
CDSE_DL = "https://download.dataspace.copernicus.eu/odata/v1/Products"
CDSE_TYPES = {"chl": "OL_2_WFR___", "sst": "SL_2_WST___"}


def _cdse_token(user, pw):
    import urllib.parse
    import urllib.request

    body = urllib.parse.urlencode({"client_id": "cdse-public", "grant_type": "password",
                                   "username": user, "password": pw}).encode()
    with urllib.request.urlopen(urllib.request.Request(CDSE_TOKEN, data=body, headers=UA), timeout=60) as r:
        return json.loads(r.read())["access_token"]


def _cdse_get(url, token, timeout=300):
    import urllib.request

    req = urllib.request.Request(url, headers={**UA, "Authorization": f"Bearer {token}"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def _read_s3(kind, files):
    """(lat, lon, field) from the files of one Sentinel-3 product."""
    import xarray as xr

    if kind == "chl":
        geo = xr.open_dataset(files["geo_coordinates.nc"])
        chl = xr.open_dataset(files["chl_nn.nc"])
        v = [x for x in chl.data_vars if "chl" in x.lower() and "err" not in x.lower()][0]
        field = 10 ** chl[v].values.astype("float64")   # stored as log10(mg/m3)
        if "wqsf.nc" in files:   # drop land, cloud, glint and failed retrievals (OLCI quality flags)
            fl = xr.open_dataset(files["wqsf.nc"], mask_and_scale=False)
            w = fl[[x for x in fl.data_vars if "wqsf" in x.lower()][0]]
            masks = np.atleast_1d(w.attrs.get("flag_masks", []))
            names = str(w.attrs.get("flag_meanings", "")).split()
            bad = {"INVALID", "LAND", "CLOUD", "CLOUD_AMBIGUOUS", "CLOUD_MARGIN", "SNOW_ICE", "HIGHGLINT",
                   "OCNN_FAIL", "COSMETIC", "SUSPECT", "AC_FAIL", "WHITECAPS", "ADJAC", "HIGHRW"}
            m = np.uint64(0)
            for n, k in zip(names, masks):
                if n in bad:
                    m |= np.uint64(k)
            if m:
                field = np.where((w.values.astype("uint64") & m) == 0, field, np.nan)
        field = np.where((field > 0.01) & (field < 100), field, np.nan)
        return geo["latitude"].values, geo["longitude"].values, field
    nc = [f for n, f in files.items() if "L2P" in n or "WST" in n.upper()] or list(files.values())
    ds = xr.open_dataset(nc[0])
    sst = ds["sea_surface_temperature"]
    sst = sst.isel(time=0) if "time" in sst.dims else sst
    field = sst.values.astype("float64") - 273.15
    if "quality_level" in ds:
        q = ds["quality_level"]
        qv = q.isel(time=0).values if "time" in q.dims else q.values
        field = np.where(qv >= 3, field, np.nan)
    return ds["lat"].values, ds["lon"].values, field


def sentinel3_cdse(box, lats, lons, since_hours=30, skip=()):
    """Same Sentinel-3 NRT passes, from the Copernicus Data Space Ecosystem. {} without an account."""
    import urllib.parse

    user, pw = os.environ.get("CDSE_USER"), os.environ.get("CDSE_PASS")
    if not (user and pw):
        print("[fresh] Copernicus Data Space: no account set (secrets CDSE_USER / CDSE_PASS), skipped")
        return {}
    token = _cdse_token(user, pw)
    since = (dt.datetime.utcnow() - dt.timedelta(hours=since_hours)).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    poly = (f"POLYGON(({box['lon_min']} {box['lat_min']},{box['lon_max']} {box['lat_min']},{box['lon_max']} {box['lat_max']},"
            f"{box['lon_min']} {box['lat_max']},{box['lon_min']} {box['lat_min']}))")
    out = {}
    for kind, ptype in CDSE_TYPES.items():
        if kind in skip:
            continue
        flt = (f"Collection/Name eq 'SENTINEL-3' and contains(Name,'{ptype}') and contains(Name,'_NR_') "
               f"and OData.CSC.Intersects(area=geography'SRID=4326;{poly}') and ContentDate/Start gt {since}")
        q = urllib.parse.urlencode({"$filter": flt, "$orderby": "ContentDate/Start desc", "$top": "4"})
        try:
            prods = json.loads(_get(f"{CDSE_CAT}?{q}", 90)).get("value", [])
        except Exception as e:  # noqa: BLE001
            print(f"[fresh] CDSE {kind}: search failed -> {e}")
            continue
        acc_sum = np.zeros((lats.size, lons.size)); acc_n = np.zeros_like(acc_sum); newest = None
        for p in prods:
            try:
                base = f"{CDSE_DL}({p['Id']})/Nodes({p['Name']})/Nodes"
                listing = json.loads(_cdse_get(base, token, 90))
                names = [n["Name"] for n in listing.get("result", listing.get("value", []))]
                wanted = (["chl_nn.nc", "geo_coordinates.nc", "wqsf.nc"] if kind == "chl"
                          else [n for n in names if n.endswith(".nc") and ("L2P" in n or "WST" in n.upper())][:1])
                tmp = tempfile.mkdtemp()
                files = {}
                for w in wanted:
                    path = os.path.join(tmp, w)
                    with open(path, "wb") as f:
                        f.write(_cdse_get(f"{base}({w})/$value", token))
                    files[w] = path
                la2, lo2, field = _read_s3(kind, files)
                g = regrid(la2, lo2, field, lats, lons)
                ok = np.isfinite(g)
                print(f"[fresh] CDSE {kind}: {p['Name'][:40]} valid in swath {np.isfinite(field).mean():.0%}, "
                      f"on our map {ok.mean():.0%}, mean {np.nanmean(g) if ok.any() else float('nan'):.2f}")
                acc_sum[ok] += g[ok]; acc_n[ok] += 1
                newest = newest or p["ContentDate"]["Start"][:16]
            except Exception as e:  # noqa: BLE001
                print(f"[fresh] CDSE {kind}: {p.get('Name', '?')} -> {e}")
        if acc_n.any():
            with np.errstate(invalid="ignore"):
                out[kind] = ((acc_sum / acc_n).astype("float32"), newest)
            print(f"[fresh] CDSE Sentinel-3 {kind}: newest pass {newest} UTC")
    return out


# ------------------------------------------------------------------ main entry
def apply(lats, lons, sst, chl, base_day, box):
    """Lay the freshest clear-sky observations over the L4 fields. Returns (sst, chl, info)."""
    info = {"base_day": base_day}
    layers = []   # (kind, field, when, source) - Sentinel-3 last so it wins where it is newest
    for kind, lst, words in (("sst", FRESH_SST_ERDDAP, ["sea_surface_temperature", "sst"]),
                             ("chl", FRESH_CHL_ERDDAP, ["chlor_a", "chl"])):
        for src in lst:
            try:
                la, lo, f, used = erddap_latest(src, box, words)
                if kind == "sst" and np.nanmean(f) > 200:
                    f = f - 273.15
                if used[:10] < base_day:
                    print(f"[fresh] {src['name']}: newest {used} is not newer than the base ({base_day}), skipped")
                    continue
                layers.append((kind, regrid(la, lo, f, lats, lons), used, src["name"]))
                print(f"[fresh] {src['name']}: {used}")
                break
            except Exception as e:  # noqa: BLE001
                print(f"[fresh] {src['name']}: {e}")
    got = {}
    try:
        got = sentinel3(box, lats, lons)
        for kind, (f, when) in got.items():
            layers.append((kind, f, when, "Sentinel-3 NRT (EUMETSAT)"))
    except Exception as e:  # noqa: BLE001
        print("[fresh] Sentinel-3 EUMETSAT:", e)
    try:   # the Copernicus Data Space fills in whatever EUMETSAT could not give
        for kind, (f, when) in sentinel3_cdse(box, lats, lons, skip=tuple(got)).items():
            layers.append((kind, f, when, "Sentinel-3 NRT (Copernicus)"))
    except Exception as e:  # noqa: BLE001
        print("[fresh] Sentinel-3 Copernicus Data Space:", e)
    for kind, f, when, name in layers:
        if kind == "sst":
            sst, share = merge(sst, f)
        else:
            chl, share = merge(chl, f, log=True)
        print(f"[fresh] {kind}: {name} {when} replaces {share:.0%} of the map")
        if share > 0:
            info[kind] = {"source": name, "time": when, "share": round(share, 2)}
    return sst, chl, info
