"""Perfil de recursos da edição Windows entregue aos clientes."""
import ctypes
import json
import os
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
PREF = RAIZ / ".estado" / "cliente-desempenho.json"
MODOS = ("automatico", "economia", "equilibrado")


def ativo():
    return (RAIZ / "edicao-cliente.json").is_file()


def memoria_gb():
    if os.name != "nt":
        return None
    class Memoria(ctypes.Structure):
        _fields_ = [("comprimento", ctypes.c_ulong), ("carga", ctypes.c_ulong)] + [
            (nome, ctypes.c_ulonglong) for nome in
            ("fisica", "fisica_livre", "pagina", "pagina_livre", "virtual", "virtual_livre", "estendida")]
    estado = Memoria()
    estado.comprimento = ctypes.sizeof(estado)
    if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(estado)):
        return round(estado.fisica / 1024**3, 1)
    return None


def modo():
    try:
        valor = json.loads(PREF.read_text(encoding="utf-8")).get("modo")
        return valor if valor in MODOS else "automatico"
    except (OSError, ValueError, AttributeError):
        return "automatico"


def salvar(valor):
    if valor not in MODOS:
        raise ValueError("Modo inválido")
    PREF.parent.mkdir(parents=True, exist_ok=True)
    temporario = PREF.with_suffix(".tmp")
    temporario.write_text(json.dumps({"modo": valor}), encoding="utf-8")
    temporario.replace(PREF)
    return diagnostico()


def diagnostico():
    ram, cpu, escolhido = memoria_gb(), os.cpu_count() or 2, modo()
    economico = escolhido == "economia" or (escolhido == "automatico" and (ram is None or ram < 8 or cpu <= 4))
    return {"modo": escolhido, "perfil_efetivo": "economia" if economico else "equilibrado",
            "memoria_gb": ram, "processadores": cpu, "modelo_voz": "tiny" if economico else "base",
            "threads_voz": min(2 if economico else 4, max(1, cpu // 2)),
            "video_3d": not economico}
