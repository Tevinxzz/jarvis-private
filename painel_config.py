"""Configuração do briefing (a tela "Configurações" do painel), agenda iCal e radar de notícias por assunto."""
import gzip
import json
import re
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ARQUIVO = Path(__file__).resolve().parent / ".estado" / "briefing.json"
PADRAO = {"cidade": "São Paulo", "assuntos": ["tecnologia", "games", "mercado financeiro"], "sites": [],
          "quantas": 2, "modulos": ["agenda", "mensagens", "noticias", "clima", "mercado"], "fotos": True,
          "automatico": False, "ical": "", "nome": "", "trato": "Senhor"}
MODULOS = PADRAO["modulos"]


def ler():
    try:
        salvo = json.loads(ARQUIVO.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        salvo = {}
    return {**PADRAO, **{k: v for k, v in salvo.items() if k in PADRAO}}


def salvar(novo):
    """Aceita só os campos conhecidos, com tipo e tamanho conferidos."""
    atual = ler()
    textos = lambda v, n: [str(x).strip()[:60] for x in v if str(x).strip()][:n] if isinstance(v, list) else None
    if isinstance(novo.get("cidade"), str):
        atual["cidade"] = re.sub(r"[^\w\s.'-]", "", novo["cidade"])[:60].strip() or PADRAO["cidade"]
    if isinstance(novo.get("nome"), str):
        atual["nome"] = re.sub(r"[^\w .'-]", "", novo["nome"])[:30].strip()
    if novo.get("trato") in ("Senhor", "Senhora"):
        atual["trato"] = novo["trato"]
    for chave, n in (("assuntos", 6), ("sites", 8)):
        v = textos(novo.get(chave), n)
        if v is not None:
            atual[chave] = v
    if isinstance(novo.get("quantas"), int):
        atual["quantas"] = max(1, min(5, novo["quantas"]))
    if isinstance(novo.get("modulos"), list):
        atual["modulos"] = [m for m in MODULOS if m in novo["modulos"]]
    for chave in ("fotos", "automatico"):
        if isinstance(novo.get(chave), bool):
            atual[chave] = novo[chave]
    if isinstance(novo.get("ical"), str):
        url = novo["ical"].strip()[:500]
        atual["ical"] = url if not url or url.startswith("https://") else atual["ical"]
    ARQUIVO.parent.mkdir(exist_ok=True)
    ARQUIVO.write_text(json.dumps(atual, ensure_ascii=False, indent=1), encoding="utf-8")
    return atual


def baixar(url, limite=3_000_000):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=8) as r:
        dados = r.read(limite)
    return gzip.decompress(dados) if dados[:2] == b"\x1f\x8b" else dados  # o G1 às vezes comprime sem pedir


def radar():
    """{assunto: [[fonte, título, link]]} pelo Google Notícias, só dos sites escolhidos se houver."""
    c, saida = ler(), {}
    filtro = " (" + " OR ".join("site:" + s for s in c["sites"]) + ")" if c["sites"] else ""
    for assunto in c["assuntos"]:
        url = ("https://news.google.com/rss/search?hl=pt-BR&gl=BR&ceid=BR:pt-419&q="
               + urllib.parse.quote(assunto + filtro + " when:2d"))
        try:
            itens = ET.fromstring(baixar(url)).findall("./channel/item")[:5]
        except (OSError, ET.ParseError):
            continue
        saida[assunto] = [[i.findtext("source", ""), i.findtext("title", "").rsplit(" - ", 1)[0], i.findtext("link", "")]
                          for i in itens]
    return saida


def agenda_de_hoje():
    """Compromissos de hoje do endereço iCal (só leitura). Não expande eventos que se repetem."""
    url = ler()["ical"]
    if not url:
        return []
    try:
        texto = re.sub(r"\r?\n[ \t]", "", baixar(url).decode("utf-8", "replace"))
    except OSError:
        return []
    hoje, achados = time.strftime("%Y%m%d"), []
    for evento in texto.split("BEGIN:VEVENT")[1:]:
        inicio = re.search(r"^DTSTART[^:\n]*:(\d{8})(?:T(\d{2})(\d{2})\d{2}(Z?))?", evento, re.M)
        nome = re.search(r"^SUMMARY[^:\n]*:(.*)$", evento, re.M)
        if not inicio or not nome:
            continue
        dia, h, m, utc = inicio.groups()
        if h and utc:  # horário universal: converte pro daqui
            import calendar
            local = time.localtime(calendar.timegm(time.strptime(dia + h + m, "%Y%m%d%H%M")))
            dia, h, m = time.strftime("%Y%m%d", local), time.strftime("%H", local), time.strftime("%M", local)
        if dia == hoje:
            achados.append((f"{h}:{m} " if h else "") + nome[1].replace("\\,", ",").strip()[:80])
    return sorted(achados)[:8]
