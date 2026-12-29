"""Personalidade, empresa e desempenho escolhidos no Painel. Vira um trecho de instrução do assistente.

Só muda o jeito de responder: a trava e as confirmações são do hook e não dependem deste arquivo.
"""
import json
import re
import unicodedata
from pathlib import Path

ARQUIVO = Path(__file__).resolve().parent / ".estado" / "perfil.json"
# campo: (tamanho máximo do texto) ou lista de opções aceitas; a primeira é o padrão
TEXTOS = {"assistente": 24, "empresa": 60, "ramo": 80, "site": 120, "horario": 120, "contato": 120,
          "produtos": 1500, "perguntas": 2500, "regras": 1200, "proibido": 600, "sobre_voce": 800}
ESCOLHAS = {"uso": ["pessoal", "empresa"], "tom": ["mordomo", "profissional", "amigável", "direto", "técnico"],
            "tamanho": ["curto", "médio", "detalhado"], "humor": ["leve", "nenhum", "muito"],
            "esforco": ["padrão", "low", "medium", "high"]}


def ler():
    try:
        salvo = json.loads(ARQUIVO.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        salvo = {}
    if not isinstance(salvo, dict):
        salvo = {}
    saida = {k: str(salvo.get(k, ""))[:n] for k, n in TEXTOS.items()}
    saida.update({k: salvo[k] if salvo.get(k) in v else v[0] for k, v in ESCOLHAS.items()})
    return saida


def salvar(novo):
    atual = ler()
    for chave, n in TEXTOS.items():
        if isinstance(novo.get(chave), str):
            atual[chave] = novo[chave].strip()[:n]
    for chave, opcoes in ESCOLHAS.items():
        if novo.get(chave) in opcoes:
            atual[chave] = novo[chave]
    ARQUIVO.parent.mkdir(exist_ok=True)
    ARQUIVO.write_text(json.dumps(atual, ensure_ascii=False, indent=1), encoding="utf-8")
    return atual


def texto():
    """Vazio enquanto nada foi mudado, para não mexer na personalidade original."""
    p, linhas = ler(), []
    if p["assistente"]:
        linhas.append(f"Seu nome é {p['assistente']}. Atenda por esse nome (e também por Jarvis).")
    tons = {"profissional": "Tom profissional e cordial, sem ironia.", "amigável": "Tom amigável e próximo, trate por você.",
            "direto": "Seja direto: a informação primeiro, sem floreios.", "técnico": "Tom técnico e preciso."}
    if p["tom"] in tons:
        linhas.append(tons[p["tom"]])
    if p["tamanho"] != "curto":
        linhas.append("Pode falar em até " + ("quatro" if p["tamanho"] == "médio" else "oito") + " frases quando o assunto pedir.")
    if p["humor"] != "leve":
        linhas.append("Não faça piadas." if p["humor"] == "nenhum" else "Pode usar bastante bom humor, sem atrapalhar a resposta.")
    if p["sobre_voce"]:
        linhas.append("Sobre quem usa: " + p["sobre_voce"])
    if p["regras"]:
        linhas.append("Regras pedidas pelo dono: " + p["regras"])
    if p["proibido"]:
        linhas.append("Não fale sobre: " + p["proibido"])
    if p["uso"] == "empresa" and p["empresa"]:
        linhas.append(f"Você é o assistente da empresa {p['empresa']}.")
        for rotulo, chave in (("Ramo", "ramo"), ("Site", "site"), ("Horário", "horario"), ("Contato", "contato"),
                              ("Produtos e serviços", "produtos"), ("Perguntas frequentes", "perguntas")):
            if p[chave]:
                linhas.append(f"{rotulo}: {p[chave]}")
        linhas.append("Sobre a empresa, use só o que está aqui; se não souber, diga que vai confirmar. Nunca invente preço nem prazo.")
    return "\n\n## Perfil escolhido no Painel\n" + "\n".join(linhas) if linhas else ""


# ---------------- modos criados pela pessoa: um nome que muda a tela e, se quiser, faz um pedido
MODOS = ARQUIVO.with_name("modos.json")
RESERVADOS = {"combate", "jogo", "call", "voz", "escuro"}  # já têm comportamento próprio
VISUAL = {"matiz": (-180, 180), "saturacao": (0, 180), "fechar": (0, 60)}


def _simples(t):
    return "".join(c for c in unicodedata.normalize("NFD", str(t).lower()) if not unicodedata.combining(c)).strip()


def ler_modos():
    try:
        lista = json.loads(MODOS.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        return []
    return lista if isinstance(lista, list) else []


def salvar_modos(lista):
    saida = []
    for m in (lista if isinstance(lista, list) else [])[:20]:
        nome = re.sub(r"[^\w ]", "", str(m.get("nome", ""))).strip()[:30]
        pedido = " ".join(str(m.get("pedido", "")).split())[:300]
        # um pedido salvo nunca pode valer como confirmação de nada
        if not nome or _simples(nome) in RESERVADOS or "confirm" in _simples(pedido):
            continue
        visual = {}
        for k, (lo, hi) in VISUAL.items():
            v = (m.get("visual") or {}).get(k)
            if isinstance(v, (int, float)):
                visual[k] = max(lo, min(hi, v))
        paineis = (m.get("visual") or {}).get("paineis")
        if isinstance(paineis, dict):
            visual["paineis"] = {str(k)[:20]: bool(v) for k, v in list(paineis.items())[:12]}
        saida.append({"nome": nome, "pedido": pedido, "visual": visual})
    MODOS.parent.mkdir(exist_ok=True)
    MODOS.write_text(json.dumps(saida, ensure_ascii=False, indent=1), encoding="utf-8")
    return saida


def modo_de(texto):
    """"jarvis, ativar modo trabalho" -> o modo salvo com esse nome, ou None."""
    m = re.fullmatch(r"(?:(?:ei|ok|oi|jarvis)[ ,.!]+)*(?:(?:ativ\w+|lig\w+|entr\w+ no|coloc\w+ no|abr\w+)\s+(?:o\s+)?)?modo ([a-z0-9 ]+?)(?:[ ,.!]+jarvis)?[ .!?]*", _simples(texto))
    return next((x for x in ler_modos() if _simples(x["nome"]) == m[1]), None) if m else None
