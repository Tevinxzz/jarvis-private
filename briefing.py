"""O "bom dia" dos vídeos: falado em partes, cada uma com o seu cartão. Só dados buscados agora, sem o Claude.

Teste:  python briefing.py
"""
import json
import re
import time
from concurrent.futures import ThreadPoolExecutor

import hud
import painel_config
import urllib.request
import xml.etree.ElementTree as ET

PEDIDO = re.compile(r"^(?:(?:ei|ok|oi|jarvis)[ ,.!]+)*bom dia(?:[ ,.!]+jarvis)?[ .!]*$", re.I)


def falado(numero):
    return numero.replace("R$ ", "").strip() + " reais"


FEEDS = (("tecnologia", "https://g1.globo.com/rss/g1/tecnologia/", "Na tecnologia"),
         ("destaque do dia", "https://g1.globo.com/rss/g1/", "Entre os destaques"))
MIDIA = "{http://search.yahoo.com/mrss/}content"


def materias():
    """Uma matéria por tema, com a foto e o link reais do G1."""
    saida = []
    for tema, url, abertura in FEEDS:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=8) as r:
                itens = ET.fromstring(r.read()).findall("./channel/item")
        except (OSError, ET.ParseError):
            continue
        for item in itens[:15]:
            titulo, link = item.findtext("title", "").strip(), item.findtext("link", "")
            foto = item.find(MIDIA)
            if titulo and foto is not None and link.startswith("https://") and not titulo.startswith(("VÍDEO", "FOTOS", "AO VIVO")):
                saida.append({"tema": tema, "titulo": titulo, "link": link, "foto": foto.get("url", ""), "abertura": abertura})
                break
    return saida


def clima_da_cidade():
    r = hud.subprocess.run([hud.sys.executable, str(hud.RAIZ / "atalhos" / "clima.py"), painel_config.ler()["cidade"]],
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=15,
                           env={**hud.os.environ, "PYTHONIOENCODING": "utf-8"}, creationflags=hud.SEM_JANELA)
    return r.stdout.strip() if r.returncode == 0 else ""


def buscar():
    tarefas = {"clima": clima_da_cidade, "radar": painel_config.radar, "ical": painel_config.agenda_de_hoje, "mercado": lambda: hud._rodar("mercado.py"),
               "noticias": hud._manchetes, "materias": materias}
    with ThreadPoolExecutor(len(tarefas)) as grupo:
        futuros = {n: grupo.submit(f) for n, f in tarefas.items()}
    saida = {}
    for nome, futuro in futuros.items():
        try:
            saida[nome] = futuro.result()
        except Exception:
            saida[nome] = None
    return saida


def recentes():
    """Quem mandou mensagem hoje (só nomes: o texto não é falado)."""
    arquivo = hud.ESTADO / "ultimas-msgs.txt"
    try:
        if time.strftime("%Y%m%d", time.localtime(arquivo.stat().st_mtime)) != time.strftime("%Y%m%d"):
            return []
    except OSError:
        return []
    partes = [l.split(" | ", 3) for l in hud._linhas("ultimas-msgs.txt", 12)]
    return list(dict.fromkeys(p[2] for p in partes if len(p) == 4))


def lembretes():
    try:
        itens = json.loads((hud.ESTADO / "lembretes.json").read_text(encoding="utf-8"))
        return [str(i.get("texto", "")) for i in itens if i.get("texto")][:5]
    except (FileNotFoundError, ValueError, AttributeError, TypeError):
        return []


def montar(dados=None):
    """Lista de (frase falada, título do cartão, linhas do cartão)."""
    d = dados if dados is not None else buscar()
    agora = time.localtime()
    saudacao = "Bom dia" if agora.tm_hour < 12 else "Boa tarde" if agora.tm_hour < 18 else "Boa noite"
    hora = f"{agora.tm_hour} e {agora.tm_min:02d}" if agora.tm_min else f"{agora.tm_hour} horas"
    hoje = time.strftime("%d/%m")
    partes = [(f"{saudacao}, Senhor. São {hora}. Revisei o que há para hoje.", "Resumo", [hoje],
               {"tipo": "painel", "destaque": time.strftime("%H:%M"), "legenda": f"{saudacao}, Senhor · {hoje}",
                "abas": ["Agenda", "Mensagens", "Notícias", "Clima", "Prioridades"]})]
    if d.get("clima"):
        linhas = [l for l in re.split(r"(?<=\.)\s+", d["clima"]) if l]
        m = re.search(r"^(.+?) agora: (.*?), (-?\d+) graus.*?sensação de (-?\d+), umidade (\d+)%.*?"
                      r"Hoje: mínima (-?\d+), máxima (-?\d+), chance de chuva até (\d+)", d["clima"])
        extra, frase = {}, " ".join(linhas[:2])
        if m:
            cidade, ceu, temp, sens, umid, minima, maxima, chuva = m.groups()
            frase = (f"Em {cidade}, a temperatura mínima será de {minima} graus e a máxima de {maxima}, "
                     f"com chance de chuva de {chuva} por cento.")
            extra = {"tipo": "clima", "cidade": cidade, "ceu": ceu, "temp": temp, "minima": minima, "maxima": maxima,
                     "sensacao": sens, "umidade": umid, "chuva": chuva}
        partes.append((frase, "Clima", linhas, extra))
    cfg = painel_config.ler()
    agenda = (d.get("ical") or []) + lembretes()
    partes.append((f"Há {len(agenda)} lembretes. O primeiro: {agenda[0]}." if len(agenda) > 1 else
                   f"Há um lembrete: {agenda[0]}." if agenda else "A agenda de hoje está livre, Senhor.",
                   "Agenda", agenda or ["Nada agendado"], {"tipo": "agenda", "compromissos": agenda}))
    quem = recentes()
    if quem:
        nomes = ", ".join(quem[:3]) + (" e outros" if len(quem) > 3 else "")
        todas = [l.split(" | ", 3) for l in hud._linhas("ultimas-msgs.txt", 12)]
        ultimas = {p[2]: p[3] for p in todas if len(p) == 4}
        partes.append((f"Há mensagens de {nomes}. Essas pedem a sua atenção.", "Pedem sua atenção", quem[:6],
                       {"tipo": "mensagens", "total": len(todas), "pessoas": len(quem),
                        "lista": [[n, ultimas.get(n, "")] for n in quem[:3]]}))
    for m in d.get("materias") or []:
        partes.append((f"{m['abertura']}: {m['titulo'].rstrip('.')}. A informação é do G1.", m["tema"], [m["titulo"]],
                       {"tipo": "noticia", "tema": m["tema"], "manchete": m["titulo"], "foto": m["foto"], "link": m["link"], "fonte": "G1"}))
    for assunto, itens in list((d.get("radar") or {}).items())[:4]:
        titulos = [t for _, t, _ in itens]
        if titulos:
            partes.append((f"Em {assunto}: " + ". ".join(t.rstrip(".") for t in titulos[:cfg["quantas"]]) + ".",
                           assunto, titulos[:4], {"tipo": "manchetes", "tema": assunto, "manchetes": itens}))
    cotacoes = [c for c in (d.get("mercado") or "").split(" | ") if c]
    frases = []
    for nome in ("dólar", "bitcoin"):
        m = next((re.match(rf"{nome} (R\$ [\d.,]+) \(([+-])([\d,]+)%", c) for c in cotacoes if c.startswith(nome)), None)
        if m:
            frases.append(f"o {nome} está em {falado(m[1])}, {'alta' if m[2] == '+' else 'queda'} de {m[3]} por cento")
    if frases:
        partes.append(("No mercado, " + " e ".join(frases) + ".", "Mercado", cotacoes[:6], {"tipo": "lista", "tema": "mercado"}))
    # só os módulos ligados no painel; "Resumo" e a leitura final ficam sempre
    def modulo(parte):
        tipo = parte[3].get("tipo")
        return {"clima": "clima", "agenda": "agenda", "mensagens": "mensagens", "noticia": "noticias",
                "manchetes": "noticias", "lista": "mercado" if parte[3].get("tema") == "mercado" else "noticias"}.get(tipo)
    partes = [p for p in partes if modulo(p) is None or modulo(p) in cfg["modulos"]]
    if not cfg["fotos"]:
        for p in partes:
            p[3].pop("foto", None)
    leitura = (f"Há {len(agenda)} compromisso{'s' if len(agenda) != 1 else ''} para hoje e mensagens de {len(quem)} "
               f"pessoa{'s' if len(quem) != 1 else ''}.")
    partes.append(("É tudo por ora, Senhor. Hoje, mantenha o foco no essencial.", "Leitura Jarvis", [leitura],
                   {"tipo": "leitura", "texto": leitura}))
    # chama cada pessoa como ela escolheu
    quem = (cfg["trato"] + " " + cfg["nome"]).strip()
    return [(p[0].replace("Senhor", quem if i == 0 else cfg["trato"], 1), *p[1:]) for i, p in enumerate(partes)]


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    for frase, titulo, linhas, extra in montar():
        print(f"[{extra.get('tipo', '-')}: {titulo}] {frase}")
