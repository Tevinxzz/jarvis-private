"""Comandos que o servidor resolve sozinho, sem passar pelo Claude (resposta em menos de 1 s).

Só entra aqui frase inteira e sem risco. Na dúvida, devolve None e o pedido segue pro Claude.
Teste:  python rapidos.py "volume em trinta"   (mostra o comando, sem rodar)
"""
import re
import subprocess
import sys
import time
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent

UNIDADES = ["zero", "um", "dois", "tres", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze",
            "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"]
DEZENAS = {"vinte": 20, "trinta": 30, "quarenta": 40, "cinquenta": 50, "sessenta": 60, "setenta": 70,
           "oitenta": 80, "noventa": 90, "cem": 100}
PASSO = 15  # quanto "abaixa" e "aumenta" mudam
N = r"(?P<n>\d{1,3}|(?:%s)(?: e (?:%s))?|%s|metade|maximo)" % (
    "|".join(DEZENAS), "|".join(UNIDADES[1:10]), "|".join(UNIDADES))
ALVO = r"(?:(?:o |a )?(?:(?:do|da|no|na) )?(?!(?:em|para|pra|mais|um|pouco) )(?P<alvo>[a-z0-9]+))"
CALL = r"(?:call|cal|col|chamada|ligacao)"
GERAL = {None, "som", "volume", "pc", "computador", "tudo", "geral"}


def limpar(texto):
    t = unicodedata.normalize("NFD", texto.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = " ".join(re.findall(r"[a-z0-9]+", t))
    t = re.sub(r"^(?:(?:ei|oi|ok|jarvis) )+", "", t)
    return re.sub(r"(?: (?:por favor|jarvis|ai|pra mim))+$", "", t)


def numero(n):
    if n.isdigit():
        return int(n)
    if n == "metade":
        return 50
    if n == "maximo":
        return 100
    partes = n.split(" e ")
    return sum(DEZENAS[p] if p in DEZENAS else UNIDADES.index(p) for p in partes)


def alvo_de(m):
    alvo = m.groupdict().get("alvo")
    return "geral" if alvo in GERAL else alvo


def volume(t):
    fim = r"(?: (?:em|para|pra|no) %s(?: por ?cento)?)?" % N
    # "volume em 30", "volume do discord em 50", "coloca o volume no máximo"
    m = re.fullmatch(r"(?:(?:coloca|bota|poe|deixa|muda) )?(?:o )?(?:volume|som)(?: %s)??(?: (?:em|para|pra|no))? %s"
                     r"(?: por ?cento)?" % (ALVO, N), t)
    if m:
        return ["volume.py", alvo_de(m), str(numero(m["n"]))]
    m = re.fullmatch(r"(?P<verbo>abaixa|diminui|aumenta|sobe|baixa(?= (?:o )?(?:volume|som)))(?: (?:o )?(?:volume|som))?"
                     r"(?: %s)??(?: (?:um pouco|mais))?%s" % (ALVO, fim), t)
    if m:
        if m["n"]:
            return ["volume.py", alvo_de(m), str(numero(m["n"]))]
        sinal = "-" if m["verbo"] in ("abaixa", "diminui", "baixa") else "+"
        return ["volume.py", alvo_de(m), f"{sinal}{PASSO}"]
    m = re.fullmatch(r"(?P<verbo>muta|mutar|silencia|tira o som|desmuta|volta o som|devolve o som)(?: %s)?" % ALVO, t)
    if m:
        ligar = m["verbo"] in ("desmuta", "volta o som", "devolve o som")
        return ["volume.py", alvo_de(m), "som" if ligar else "mudo"]
    return None


def interpretar(texto):
    """Devolve [script, argumentos...] ou None."""
    t = limpar(texto)
    if not t or len(t) > 60:
        return None
    if re.fullmatch(r"(?:modo call|(?:eu )?(?:entrei|to|estou|vou entrar) (?:na|numa|em) (?:uma )?%s)" % CALL, t):
        return ["call.py", "entrar"]
    if re.fullmatch(r"(?:(?:eu )?(?:sai|terminei|acabei)|acabou|desliga|sair)(?: d?[ao])? (?:modo )?%s|sai do modo %s" % (CALL, CALL), t):
        return ["call.py", "sair"]
    if re.fullmatch(r"(?:(?:eu )?(?:vou|bora|vamos) )?jogar (?:o )?gta ?(?:6|vi|seis)", t):
        return ["gta6.py"]
    m = re.fullmatch(r"(?:eu )?(?:vou|bora|vamos) jogar (?:(?:o|um|uma) )?(?P<jogo>[a-z0-9 ]{3,30})", t)
    if m:
        return ["jogo.py", m["jogo"], "--modo"]
    midia = {r"(?:pausa|pausar|continua|despausa)(?: (?:a|o))?(?: (?:musica|video))?": "playpause",
             r"(?:proxima|pula(?: essa)?)(?: musica)?": "proxima",
             r"(?:musica anterior|volta a musica)": "anterior"}
    for padrao, tecla in midia.items():
        if re.fullmatch(padrao, t):
            return ["controle.py", "tecla", tecla]
    comando = volume(t)
    if comando:
        return comando
    m = re.fullmatch(r"(?:abre|abrir|abra) (?:ele|ela|isso|essa imagem|a imagem criada)(?: (?:para|pra) mim)?(?: no (?P<onde>firefox|chrome|edge))?", t)
    if m:
        return ["arquivo.py", "--ultimo"] + (["--em", m["onde"]] if m["onde"] else [])
    m = re.fullmatch(r"(?:abre|abrir|abra) (?:o |a )?(?:arquivo|imagem|foto|documento|video|pdf|png) (?:de |do |da )?(?P<nome>[a-z0-9 ]+?)(?: no (?P<onde>firefox|chrome|edge))?", t)
    if m:
        return ["arquivo.py", m["nome"]] + (["--em", m["onde"]] if m["onde"] else [])
    m = re.fullmatch(r"(?:abre|abrir|abra) (?:(?:o|a) )?(?P<nome>[a-z0-9]+(?: [a-z0-9]+){0,2})", t)
    if m and " e " not in f" {m['nome']} ":
        return ["abrir.py", m["nome"], "--exato"]
    return None


def rodar(comando):
    try:
        r = subprocess.run([sys.executable, str(RAIZ / "atalhos" / comando[0]), *comando[1:]], cwd=str(RAIZ),
                           capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=45,
                           env={**__import__("os").environ, "PYTHONIOENCODING": "utf-8"},
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except (OSError, subprocess.TimeoutExpired):
        return None
    saida = r.stdout.strip()
    if r.returncode == 3 and comando[0] == "volume.py" and saida:
        return saida  # "não achei som do jogo": responde na hora
    if r.returncode != 0:
        return None
    if comando[0] == "controle.py":
        return "Feito."
    return saida.splitlines()[-1] if saida else "Feito."


def tentar(texto):
    """Resposta falada se deu pra resolver aqui; None pra seguir pro Claude."""
    comando = interpretar(texto)
    if not comando:
        return None
    if comando[0] == "abrir.py":  # "abre o gta" é o jogo, não um atalho com "gta" no nome
        jogo = rodar(["jogo.py", comando[1]])
        if jogo:
            return jogo
    if comando == ["controle.py", "tecla", "anterior"]:  # o dono quer voltar duas vezes (um toque só reinicia)
        rodar(comando)
        time.sleep(0.6)
    return rodar(comando)


if __name__ == "__main__":
    print(interpretar(" ".join(sys.argv[1:])))
