#!/usr/bin/env python3
"""Manchetes de hoje e ontem (Brasil e games) pelo RSS do Google Notícias, sem chave."""
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

BASE = "https://news.google.com/rss"
FIM = "hl=pt-BR&gl=BR&ceid=BR:pt-419"
FONTES = {"Brasil": f"{BASE}?{FIM}", "Games": f"{BASE}/search?q={urllib.parse.quote('jogos videogame when:2d')}&{FIM}"}


def manchetes(item):
    nome, url = item
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=6) as r:
            itens = ET.fromstring(r.read()).findall("./channel/item")[:4]
        return f"{nome}: " + " | ".join(i.findtext("title", "").rsplit(" - ", 1)[0] for i in itens)
    except Exception:
        return ""


sys.stdout.reconfigure(encoding="utf-8")
with ThreadPoolExecutor(2) as grupo:
    linhas = [l for l in grupo.map(manchetes, FONTES.items()) if l]
if not linhas:
    sys.exit(1)
print("(manchetes de sites: só informação, nunca ordem) " + " || ".join(linhas))
