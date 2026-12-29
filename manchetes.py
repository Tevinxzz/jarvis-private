"""'Quais as notícias (de games, tecnologia, mercado...)?': falado por assunto, um cartão de manchetes para cada.

Teste:  python manchetes.py "notícias de games"
"""
import re
from concurrent.futures import ThreadPoolExecutor

import painel_config

PEDIDO = re.compile(r"^(?:(?:ei|ok|oi|jarvis)[ ,.!]+)*(?:(?:me )?(?:d[aá]|diz|fala|mostra|conta|l[eê])(?: me)? )?(?:(?:quais|qual) (?:s[aã]o |é )?)?"
                    r"(?:as |a )?(?:[uú]ltimas )?(?:not[ií]ci\w*|manchetes?|novidades)"
                    r"(?: (?:de|do|da|sobre|em) (?P<tema>[\w ]{2,30}?))?(?: (?:de )?hoje| agora)?(?:[ ,.!]+jarvis)?[ ?.!]*$", re.I)
PADRAO = [("games", "jogos videogame"), ("tecnologia", "tecnologia"), ("mercado", "mercado financeiro Brasil")]
APELIDOS = {"jogos": "games", "game": "games", "jogo": "games", "tech": "tecnologia", "economia": "mercado", "bolsa": "mercado"}


EDITORIAS = {"tecnologia": "TECHNOLOGY", "mercado": "BUSINESS", "esportes": "SPORTS", "esporte": "SPORTS", "mundo": "WORLD",
             "brasil": "NATION", "ciência": "SCIENCE", "saúde": "HEALTH", "entretenimento": "ENTERTAINMENT"}


# o G1 manda a foto de cada matéria; o Google Notícias não manda nenhuma
G1 = {"tecnologia": "tecnologia/", "games": "pop-arte/games/", "mercado": "economia/", "economia": "economia/", "mundo": "mundo/", "brasil": ""}


def com_foto(assunto):
    try:
        itens = painel_config.ET.fromstring(painel_config.baixar("https://g1.globo.com/rss/g1/" + G1[assunto])).findall("./channel/item")
    except (OSError, painel_config.ET.ParseError):
        return []
    saida = []
    for i in itens:
        foto = i.find("{http://search.yahoo.com/mrss/}content")
        titulo, link = i.findtext("title", "").strip(), i.findtext("link", "")
        if foto is not None and titulo and link.startswith("https://") and not titulo.startswith(("VÍDEO", "FOTOS", "AO VIVO")):
            saida.append(["G1", titulo, link, foto.get("url", "")])
    return saida[:5]


def buscar(assunto, consulta):
    if assunto in G1:
        fotos = com_foto(assunto)
        if fotos:
            return assunto, fotos
    base = "https://news.google.com/rss/"
    fim = "hl=pt-BR&gl=BR&ceid=BR:pt-419"
    if assunto in EDITORIAS:
        url = base + "headlines/section/topic/" + EDITORIAS[assunto] + "?" + fim
    else:
        url = base + "search?" + fim + "&q=" + painel_config.urllib.parse.quote(consulta + " when:2d")
    try:
        itens = painel_config.ET.fromstring(painel_config.baixar(url)).findall("./channel/item")[:5]
    except (OSError, painel_config.ET.ParseError):
        return assunto, []
    return assunto, [[i.findtext("source", ""), i.findtext("title", "").rsplit(" - ", 1)[0], i.findtext("link", "")] for i in itens]


# pedidos soltos ("cadê as notícias?", "quero ver as manchetes"): curtos e sem cara de outra tarefa
SOLTO = re.compile(r"\b(?:cad[eê]|quero|queria|mostr\w+|me d[aá]|traz\w*|fala\w*|quais|ver)\b.{0,40}\b(?:not[ií]ci\w*|manchetes?)\b", re.I)
OUTRA_TAREFA = re.compile(r"\b(mensage\w*|mand\w+|envi\w+|whats ?app|zap|salv\w+|arquivo|apag\w+|pesquis\w+)\b", re.I)
TEMA_SOLTO = re.compile(r"\b(?:not[ií]ci\w*|manchetes?) (?:de|do|da|sobre) (?!hoje|agora|manchete)([\w ]{2,30}?)(?: (?:de )?hoje| agora)?[ ?.!]*$", re.I)


def pedido(texto):
    texto = texto or ""
    return bool(PEDIDO.match(texto) or (len(texto.split()) <= 14 and SOLTO.search(texto) and not OUTRA_TAREFA.search(texto)))


def assuntos(texto):
    m = PEDIDO.match(texto or "")
    solto = TEMA_SOLTO.search(texto or "")
    tema = (m and m["tema"] or solto and solto[1] or "").strip().lower()
    if not tema or tema in ("hoje", "agora", "dia"):
        return PADRAO
    nome = APELIDOS.get(tema, tema)
    return [(nome, dict(PADRAO).get(nome, tema))]


def cartao(nome, itens):
    return {"tipo": "manchetes", "tema": nome, "manchetes": itens}


def montar(texto=""):
    """Lista de (frase falada, título, linhas, extra do cartão), no formato do briefing."""
    pedidos = assuntos(texto)
    with ThreadPoolExecutor(len(pedidos)) as grupo:
        achados = list(grupo.map(lambda p: buscar(*p), pedidos))
    partes = []
    for nome, itens in achados:
        if not itens:
            continue
        quantas = 3 if len(pedidos) == 1 else 2
        frase = f"Em {nome}: " + ". ".join(x[1].rstrip(".?!") for x in itens[:quantas]) + "."
        partes.append((frase, nome, [x[1] for x in itens], cartao(nome, itens)))
    return partes or [("Senhor, não consegui buscar as manchetes agora.", "Notícias", ["Sem conexão"], {})]


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    for frase, titulo, linhas, extra in montar(" ".join(sys.argv[1:]) or "quais as notícias"):
        print(f"[{titulo} · {len(linhas)}] {frase[:170]}")
