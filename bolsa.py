"""'Como está a bolsa?' como no vídeo: falado em partes, cada uma com título, valor e gráfico reais.

Teste:  python bolsa.py
"""
import json
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor

PEDIDO = re.compile(r"^(?:(?:ei|ok|oi|jarvis)[ ,.!]+)*(?:como (?:est[aá]|anda|ta|t[aá]) (?:a |o )?(?:bolsa|mercado)"
                    r"(?: de valores| financeiro)?(?: hoje| agora)?)(?:[ ,.!]+jarvis)?[ ?.!]*$", re.I)
# nome: (símbolo no Yahoo, casas decimais)
ATIVOS = {"Ibovespa": ("%5EBVSP", 0), "Dólar": ("BRL=X", 4), "S&P 500": ("%5EGSPC", 2), "Nasdaq": ("%5EIXIC", 2)}


def numero(v, casas):
    return f"{v:,.{casas}f}".replace(",", "X").replace(".", ",").replace("X", ".")


def baixar(item):
    nome, (simbolo, casas) = item
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{simbolo}?range=1d&interval=5m"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=8) as r:
            d = json.load(r)["chart"]["result"][0]
        meta = d["meta"]
        atual, antes = meta["regularMarketPrice"], meta.get("chartPreviousClose") or meta["previousClose"]
        serie = [round(x, 4) for x in d["indicators"]["quote"][0].get("close", []) if x is not None]
        return nome, {"valor": atual, "pct": (atual / antes - 1) * 100, "serie": serie, "casas": casas}
    except Exception:
        return nome, None


def buscar():
    with ThreadPoolExecutor(len(ATIVOS)) as grupo:
        return {n: d for n, d in grupo.map(baixar, ATIVOS.items()) if d}


def montar(dados=None):
    """Lista de (frase falada, título, linhas, extra do cartão)."""
    d = dados if dados is not None else buscar()
    partes = []

    def movimento(pct):
        return f"{'sobe' if pct >= 0 else 'cai'} {numero(abs(pct), 2)} por cento"

    def extra(nome, chapeu, rotulo, linha):
        a = d[nome]
        texto = numero(a["valor"], a["casas"])
        return {"chapeu": chapeu, "nome": nome, "linha": linha, "rotulo": rotulo,
                "valor": "R$ " + texto if nome == "Dólar" else texto,
                "variacao": ("+" if a["pct"] >= 0 else "-") + numero(abs(a["pct"]), 2) + "%", "serie": a["serie"]}

    if "Ibovespa" in d:
        a = d["Ibovespa"]
        pontos = numero(a["valor"], 0)
        partes.append((f"Senhor, o Ibovespa está em {pontos} pontos e {movimento(a['pct'])}.", "Ibovespa",
                       [f"{pontos} pontos"], extra("Ibovespa", "Bolsa brasileira", "Último valor", f"{pontos} pontos")))
    if "Dólar" in d:
        a = d["Dólar"]
        partes.append((f"O dólar está em {numero(a['valor'], 2)} reais e {movimento(a['pct'])}.", "Dólar",
                       [f"R$ {numero(a['valor'], 4)}"], extra("Dólar", "Câmbio", "Dólar", f"R$ {numero(a['valor'], 4)}")))
    fora = [n for n in ("S&P 500", "Nasdaq") if n in d]
    for i, nome in enumerate(fora):
        a = d[nome]
        inicio = "No exterior, o " if i == 0 else "O "
        partes.append((f"{inicio}{nome} {movimento(a['pct'])}.", nome, [numero(a["valor"], 2)],
                       extra(nome, "Exterior", nome, f"{nome} {movimento(a['pct'])}")))
    if not partes:
        return [("Senhor, não consegui buscar as cotações agora.", "Mercado", ["Sem conexão com a fonte"], {})]
    for i, parte in enumerate(partes):
        parte[3].update(passo=i + 1, total=len(partes), fonte="Yahoo Finance")
    return partes


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    for frase, titulo, linhas, x in montar():
        print(f"[{titulo} · {x.get('valor')} {x.get('variacao')} · {len(x.get('serie', []))} pontos] {frase}")
