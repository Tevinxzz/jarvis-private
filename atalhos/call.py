#!/usr/bin/env python3
"""Modo call: o JARVIS para de avisar e a tela deixa de tratar tudo como pedido.

Uso:  python atalhos/call.py entrar
      python atalhos/call.py sair     volta ao normal e conta o que chegou
"""
import json
import os
import sys
from collections import Counter
from pathlib import Path

ESTADO = Path(os.environ.get("JARVIS_ESTADO") or Path(__file__).resolve().parent.parent / ".estado")
MARCA, MUDO, MSGS = ESTADO / "call.json", ESTADO / "avisos-mudos", ESTADO / "ultimas-msgs.txt"


def linhas():
    try:
        return MSGS.read_text(encoding="utf-8", errors="replace").splitlines()
    except FileNotFoundError:
        return []


def entrar():
    ESTADO.mkdir(exist_ok=True)
    if not MARCA.exists():  # entrar duas vezes não perde o ponto de partida
        MARCA.write_text(json.dumps({"linhas": len(linhas()), "mudo_antes": MUDO.exists()}))
    MUDO.write_text("1")
    return "Modo call ligado. Pra voltar, diga: Jarvis, saí da call."


def resumo(novas):
    """Só conta por pessoa: o texto das mensagens não é falado."""
    pessoas = Counter(p[2].strip() for p in (n.split("|", 3) for n in novas) if len(p) == 4)
    if not pessoas:
        return "Nenhuma mensagem nova."
    total = sum(pessoas.values())
    quem = ", ".join(f"{n} de {p}" for p, n in pessoas.most_common(4))
    if len(pessoas) > 4:
        quem += " e outros"
    return f"Chegou uma mensagem, de {next(iter(pessoas))}." if total == 1 else f"Chegaram {total} mensagens: {quem}."


def sair():
    try:
        marca = json.loads(MARCA.read_text())
    except (FileNotFoundError, ValueError):
        return "O modo call não estava ligado."
    MARCA.unlink()
    if not marca.get("mudo_antes"):
        MUDO.unlink(missing_ok=True)
    return "Modo call desligado. " + resumo(linhas()[marca.get("linhas", 0):])


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    acao = {"entrar": entrar, "sair": sair}.get(sys.argv[1] if len(sys.argv) == 2 else "")
    if not acao:
        sys.exit(__doc__)
    print(acao())
