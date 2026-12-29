"""Toda resposta ganha um cartão na tela, junto com a fala. Só com dado de verdade: o do assunto, buscado agora,
ou a própria resposta.
"""
import re

import briefing
import hud
import manchetes
import painel_config

ASSUNTOS = (("clima", r"\b(clima|temperatura|previs[aã]o|chover|chuva|calor|frio)\b"),
            ("noticias", r"\b(not[ií]cias?|manchetes?|novidades)\b"),
            ("mensagens", r"\b(mensage[nm]s?|whats ?app|zap|discord|e-?mails?)\b"),
            ("agenda", r"\b(agenda|lembretes?|compromissos?)\b"),
            ("mercado", r"\b(d[oó]lar|euro|bitcoin|bolsa|mercado(?! d[eoa]s?\b)|a[cç][oõ]es|cota[cç][aã]o)\b"),
            ("sistema", r"\b(como (est[aá]|t[aá]) o pc|mem[oó]ria|processador|placa de v[ií]deo|desempenho)\b"))


def clima(texto=None):
    texto = texto or briefing.clima_da_cidade()
    m = re.search(r"^(.+?) agora: (.*?), (-?\d+) graus.*?sensação de (-?\d+), umidade (\d+)%.*?"
                  r"Hoje: mínima (-?\d+), máxima (-?\d+), chance de chuva até (\d+)", texto or "")
    if not m:
        return None
    cidade, ceu, temp, sens, umid, minima, maxima, chuva = m.groups()
    return {"tipo": "clima", "titulo": "Clima", "itens": [texto], "cidade": cidade, "ceu": ceu, "temp": temp,
            "minima": minima, "maxima": maxima, "sensacao": sens, "umidade": umid, "chuva": chuva}


def mensagens(titulo="Pedem sua atenção"):
    todas = [p for p in (l.split(" | ", 3) for l in hud._linhas("ultimas-msgs.txt", 12)) if len(p) == 4]
    if not todas:
        return None
    ultimas = {p[2]: p[3] for p in todas}
    nomes = list(dict.fromkeys(p[2] for p in reversed(todas)))
    return {"tipo": "mensagens", "titulo": titulo, "itens": nomes, "total": len(todas), "pessoas": len(nomes),
            "lista": [[n, ultimas[n]] for n in nomes[:3]]}


def agenda(compromissos=None):
    itens = compromissos if compromissos is not None else painel_config.agenda_de_hoje() + briefing.lembretes()
    return {"tipo": "agenda", "titulo": "Agenda", "itens": itens, "compromissos": itens}


def manchetes_de(pergunta):
    """Várias manchetes do assunto pedido, e não uma matéria só."""
    nome, consulta = manchetes.assuntos(pergunta)[0]
    itens = manchetes.buscar(nome, consulta)[1]
    return manchetes.cartao(nome, itens) if itens else None


def noticias():
    materias = briefing.materias()
    if not materias:
        return None
    m = materias[0]
    return {"tipo": "noticia", "titulo": m["tema"], "itens": [m["titulo"]], "tema": m["tema"], "manchete": m["titulo"],
            "foto": m["foto"] if painel_config.ler()["fotos"] else "", "link": m["link"], "fonte": "G1"}


def lista(tema, titulo, linhas):
    return {"tipo": "lista", "tema": tema, "titulo": titulo, "itens": linhas}


def acao(pergunta, resposta):
    """Comando rápido: o que foi pedido e o que foi feito."""
    return {"tipo": "acao", "titulo": "Comando", "itens": [resposta], "pedido": pergunta[:80], "texto": resposta[:200]}


def para_resposta(pergunta, resposta):
    """Escolhe o cartão pelo assunto da pergunta; sem assunto conhecido, mostra a própria resposta."""
    baixo = (pergunta or "").lower()
    assunto = next((nome for nome, padrao in ASSUNTOS if re.search(padrao, baixo)), None)
    try:
        if assunto == "clima":
            c = clima()
        elif assunto == "noticias":
            c = manchetes_de(pergunta) or noticias()
        elif assunto == "mensagens":
            c = mensagens()
        elif assunto == "agenda":
            c = agenda()
        elif assunto == "mercado":
            linhas = [x for x in hud._rodar("mercado.py").split(" | ") if x]
            c = lista("mercado", "Cotações", linhas) if linhas else None
        elif assunto == "sistema":
            uso = {"CPU": hud._cpu(), "RAM": hud._ram(), "GPU": hud._gpu()}
            c = lista("sistema", "Como está o PC", [f"{n}: {v}%" for n, v in uso.items() if v is not None])
        else:
            c = None
    except Exception:
        c = None
    if c:  # clima, cotações, sistema e agenda usam o mesmo visual das outras perguntas
        return {**c, "apresentar": c["tipo"] in ("clima", "lista", "agenda")}
    frases = [f for f in re.split(r"(?<=[.!?])\s+", resposta or "") if f]
    return {"tipo": "resposta", "titulo": "Leitura Jarvis", "itens": frases, "pedido": (pergunta or "")[:90], "texto": (resposta or "")[:420]}
