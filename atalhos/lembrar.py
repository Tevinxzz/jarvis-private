#!/usr/bin/env python3
"""Lembretes e rotinas que o JARVIS faz sozinho.

Uso:
  python atalhos/lembrar.py em 20 "tirar a pizza do forno"      daqui a 20 minutos
  python atalhos/lembrar.py as 18:30 "ligar pro Davi"           hoje (ou amanhã, se já passou)
  python atalhos/lembrar.py todo-dia 08:00 "beber água"         lembrete diário
  python atalhos/lembrar.py rotina 08:00 "me atualiza"          todo dia ele executa o pedido sozinho
  python atalhos/lembrar.py listar
  python atalhos/lembrar.py apagar 2
"""
import json
import sys
from datetime import datetime, timedelta
from pathlib import Path

ARQUIVO = Path(__file__).resolve().parent.parent / ".estado" / "lembretes.json"


def ler():
    try:
        return json.loads(ARQUIVO.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        return []


def salvar(itens):
    ARQUIVO.parent.mkdir(exist_ok=True)
    temp = ARQUIVO.with_suffix(".tmp")
    temp.write_text(json.dumps(itens, ensure_ascii=False, indent=1), encoding="utf-8")
    temp.replace(ARQUIVO)


def proximo(hora):
    h, m = map(int, hora.split(":"))
    agora = datetime.now()
    quando = agora.replace(hour=h, minute=m, second=0, microsecond=0)
    return quando if quando > agora else quando + timedelta(days=1)


def vencidos():
    """Usado pelo servidor: devolve o que chegou na hora e reagenda o que é diário."""
    agora, fica, saem = datetime.now(), [], []
    for item in ler():
        quando = datetime.fromisoformat(item["quando"])
        if quando > agora:
            fica.append(item)
            continue
        if agora - quando < timedelta(hours=2):  # PC desligado por muito tempo: não dispara atrasado
            saem.append(item)
        if item.get("cada"):  # repete a cada tantos minutos
            fica.append({**item, "quando": (agora + timedelta(minutes=item["cada"])).isoformat(timespec="seconds")})
        elif item.get("diario"):
            fica.append({**item, "quando": proximo(f"{quando:%H:%M}").isoformat(timespec="seconds")})
    if fica != ler():
        salvar(fica)
    return saem


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    a = sys.argv[1:]
    itens = ler()
    if a[:1] == ["listar"]:
        for i, x in enumerate(itens, 1):
            tipo = "rotina" if x.get("rotina") else ("todo dia" if x.get("diario") else "lembrete")
            print(f"{i}. {datetime.fromisoformat(x['quando']):%d/%m %H:%M} ({tipo}) {x['texto']}")
        print("" if itens else "Nenhum lembrete.")
    elif a[:1] == ["apagar"] and len(a) > 1 and a[1].isdigit() and 0 < int(a[1]) <= len(itens):
        x = itens.pop(int(a[1]) - 1)
        salvar(itens)
        print(f"Apagado: {x['texto']}")
    elif len(a) >= 3 and a[0] in ("em", "as", "todo-dia", "rotina"):
        quando = datetime.now() + timedelta(minutes=float(a[1])) if a[0] == "em" else proximo(a[1])
        itens.append({"quando": quando.isoformat(timespec="seconds"), "texto": " ".join(a[2:]),
                      "diario": a[0] in ("todo-dia", "rotina"), "rotina": a[0] == "rotina"})
        salvar(itens)
        print(f"Agendado para {quando:%d/%m às %H:%M}.")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
