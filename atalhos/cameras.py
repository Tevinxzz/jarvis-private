"""Monta web/olho-cameras.json com câmeras de trânsito publicadas pelos próprios órgãos (dados abertos, sem chave).

    python atalhos/cameras.py
"""
import gzip
import json
import urllib.request
from pathlib import Path

SAIDA = Path(__file__).resolve().parent.parent / "web" / "olho-cameras.json"


def baixar(url):
    req = urllib.request.Request(url, headers={"Accept-Encoding": "gzip", "User-Agent": "cameras-publicas/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        dados = r.read()
    return json.loads(gzip.decompress(dados) if dados[:2] == b"\x1f\x8b" else dados)


def londres():
    for c in baixar("https://api.tfl.gov.uk/Place/Type/JamCam"):
        extra = {p["key"]: p["value"] for p in c.get("additionalProperties", [])}
        if extra.get("available") == "true" and extra.get("imageUrl"):
            yield c["commonName"], "Londres · TfL", c["lat"], c["lon"], extra["imageUrl"]


def california():
    for d in range(1, 13):
        try:
            lista = baixar(f"https://cwwp2.dot.ca.gov/data/d{d}/cctv/cctvStatusD{d:02d}.json")["data"]
        except Exception as erro:
            print("Caltrans distrito", d, "falhou:", erro)
            continue
        for item in lista:
            c = item["cctv"]
            lugar, url = c["location"], c.get("imageData", {}).get("static", {}).get("currentImageURL", "")
            if c.get("inService") == "true" and url.startswith("https://"):
                yield lugar["locationName"], "Califórnia · " + (lugar.get("nearbyPlace") or lugar.get("county", "")), lugar["latitude"], lugar["longitude"], url


def finlandia():
    for f in baixar("https://tie.digitraffic.fi/api/weathercam/v1/stations")["features"]:
        lon, lat = f["geometry"]["coordinates"][:2]
        nome = f["properties"]["name"].replace("_", " ")
        for n, p in enumerate([p for p in f["properties"].get("presets", []) if p.get("inCollection")][:3], 1):
            yield f"{nome} · {n}", "Finlândia · Digitraffic", lat, lon, f"https://weathercam.digitraffic.fi/{p['id']}.jpg"


def main():
    cameras = []
    for fonte in (londres, california, finlandia):
        try:
            novas = [[t[:70], r[:50], round(float(la), 5), round(float(lo), 5), u] for t, r, la, lo, u in fonte()]
            print(fonte.__name__, len(novas))
            cameras += novas
        except Exception as erro:
            print(fonte.__name__, "falhou:", erro)
    if not cameras:
        raise SystemExit("Nenhuma fonte respondeu; o arquivo antigo foi mantido.")
    SAIDA.write_text(json.dumps(cameras, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("total", len(cameras))


if __name__ == "__main__":
    main()
