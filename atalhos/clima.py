#!/usr/bin/env python3
"""Clima agora e previsão de hoje e amanhã, numa linha só, em graus Celsius.

Uso: python atalhos/clima.py [cidade]   (sem cidade, usa a CIDADE abaixo)
Fonte grátis, sem chave: wttr.in
"""
import json
import sys
import urllib.parse
import urllib.request

CIDADE = "São Paulo"

cidade = " ".join(sys.argv[1:]) or CIDADE
url = "https://wttr.in/" + urllib.parse.quote(cidade) + "?format=j1&lang=pt"
req = urllib.request.Request(url, headers={"User-Agent": "curl/8"})
with urllib.request.urlopen(req, timeout=7) as r:
    d = json.loads(r.read().decode("utf-8"))
a = d["current_condition"][0]
desc = (a.get("lang_pt") or a.get("weatherDesc") or [{"value": ""}])[0]["value"]
partes = [f"{cidade} agora: {desc.lower()}, {a['temp_C']} graus Celsius, sensação de {a['FeelsLikeC']}, umidade {a['humidity']}%."]
for rotulo, dia in zip(("Hoje", "Amanhã"), d.get("weather", [])[:2]):
    chuva = max(int(h.get("chanceofrain", 0)) for h in dia.get("hourly", [{}]))
    partes.append(f"{rotulo}: mínima {dia['mintempC']}, máxima {dia['maxtempC']}, chance de chuva até {chuva}%.")
print(" ".join(partes))
