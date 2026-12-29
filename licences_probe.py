"""Probe the public Moroccan digital mining cadastre (dmcm.mem.gov.ma) to learn which map service
its public map reads (ArcGIS / GeoServer / custom API). Read-only GETs of public pages, polite pace.
Writes data/licences_probe.txt."""
import re, time, urllib.parse, requests
BASE = "https://dmcm.mem.gov.ma"
H = {"User-Agent": "Mozilla/5.0 (Madar Minerals; licence-status lookup)", "Accept-Language": "fr,ar;q=0.8"}
out = []
def log(*a): out.append(" ".join(str(x) for x in a)); print(*a)
def get(u):
    time.sleep(1.0)
    try:
        r = requests.get(u, headers=H, timeout=40, allow_redirects=True)
        log(f"GET {u} -> {r.status_code} {r.headers.get('content-type','')} {len(r.content)}B final={r.url}")
        return r
    except Exception as e:
        log(f"GET {u} -> ERR {e}"); return None
pages = {}
for u in ["http://dmcm.mem.gov.ma/", "https://www.mem.gov.ma/", "https://mem.gov.ma/", "https://www.onhym.com/", "https://www.google.com/"]: get(u)
r = get(BASE + "/")
if r is not None:
    pages[r.url] = r.text; log("---- HOME (first 4000 chars) ----"); log(r.text[:4000])
    for p in ["/robots.txt", "/conditions", "/mentions-legales", "/cgu", "/carte", "/map", "/cartographie"]:
        x = get(BASE + p)
        if x is not None and x.status_code == 200: pages[x.url] = x.text; log(x.text[:1500])
urls = set()
for u, t in list(pages.items()):
    for m in re.findall(r'''(?:src|href)=["']([^"']+)["']''', t): urls.add(urllib.parse.urljoin(u, m))
log("---- LINKS ----"); [log(" ", u) for u in sorted(urls)[:200]]
js = [u for u in urls if u.split("?")[0].endswith(".js")][:40]
pat = re.compile(r'''https?://[^\s"'`<>\\]+|/(?:api|arcgis|geoserver|server|rest|wms|wfs|ows|services|gis|carto|map)[^\s"'`<>\\]*''', re.I)
key = re.compile(r"arcgis|geoserver|wms|wfs|ows|mapserver|featureserver|/api/|rest/services|tiles|titre|permis|cadastre|layer|geojson", re.I)
found = set()
for t in pages.values(): found |= {m[:300] for m in pat.findall(t) if key.search(m)}
for u in js:
    x = get(u)
    if x is not None and x.status_code == 200: found |= {m[:300] for m in pat.findall(x.text) if key.search(m)}
log("---- ENDPOINT CANDIDATES ----"); [log(" ", f) for f in sorted(found)[:400]]
for p in ["/arcgis/rest/services?f=json", "/server/rest/services?f=json", "/geoserver/ows?service=WFS&request=GetCapabilities", "/api"]:
    get(BASE + p)
open("data/licences_probe.txt", "w").write("\n".join(out))
