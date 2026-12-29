"""Dados reais pros painéis do HUD (tela de voz): telemetria, serviços, manchetes, mensagens e lembretes.

As buscas lentas (notícias, clima, mercado) rodam por fora e a tela recebe o último resultado.
"""
import ctypes
import json
import os
import shutil
import subprocess
import sys
import threading
import time
from ctypes import wintypes
from pathlib import Path

import painel_config

RAIZ = Path(__file__).resolve().parent
ESTADO = RAIZ / ".estado"
SEM_JANELA = getattr(subprocess, "CREATE_NO_WINDOW", 0)
_cache, _buscando, _trava = {}, set(), threading.Lock()
_cpu_antes = None


def _rodar(script):
    r = subprocess.run([sys.executable, str(RAIZ / "atalhos" / script)], capture_output=True, text=True,
                       encoding="utf-8", errors="replace", timeout=20, creationflags=SEM_JANELA,
                       env={**os.environ, "PYTHONIOENCODING": "utf-8"})
    return r.stdout.strip() if r.returncode == 0 else ""


def _guardado(nome, buscar, validade):
    """Devolve o que tem agora e atualiza em segundo plano quando envelhece."""
    quando, valor = _cache.get(nome, (0, None))
    with _trava:
        if time.time() - quando > validade and nome not in _buscando:
            _buscando.add(nome)

            def atualizar():
                try:
                    _cache[nome] = (time.time(), buscar())
                except Exception:
                    _cache[nome] = (time.time(), valor)
                finally:
                    _buscando.discard(nome)
            threading.Thread(target=atualizar, daemon=True).start()
    return valor


def _cpu():
    global _cpu_antes
    ocioso, nucleo, usuario = wintypes.FILETIME(), wintypes.FILETIME(), wintypes.FILETIME()
    ctypes.windll.kernel32.GetSystemTimes(ctypes.byref(ocioso), ctypes.byref(nucleo), ctypes.byref(usuario))
    agora = tuple((t.dwHighDateTime << 32) | t.dwLowDateTime for t in (ocioso, nucleo, usuario))
    antes, _cpu_antes = _cpu_antes, agora
    if not antes:
        return None
    parado, total = agora[0] - antes[0], (agora[1] - antes[1]) + (agora[2] - antes[2])
    return round(100 * (1 - parado / total)) if total else None


def _ram():
    class Memoria(ctypes.Structure):
        _fields_ = [("tamanho", wintypes.DWORD), ("carga", wintypes.DWORD)] + [(f"c{i}", ctypes.c_ulonglong) for i in range(7)]
    m = Memoria()
    m.tamanho = ctypes.sizeof(m)
    ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
    return int(m.carga)


def _gpu():
    r = subprocess.run(["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"],
                       capture_output=True, text=True, timeout=5, creationflags=SEM_JANELA)
    return int(r.stdout.split()[0]) if r.returncode == 0 else None


def _processo_vivo(pid):
    h = ctypes.windll.kernel32.OpenProcess(0x1000, False, pid)
    if h:
        ctypes.windll.kernel32.CloseHandle(h)
    return bool(h)


def _linhas(nome, quantas):
    try:
        return (ESTADO / nome).read_text(encoding="utf-8", errors="replace").splitlines()[-quantas:]
    except FileNotFoundError:
        return []


def _servicos(claude_vivo):
    def recente(nome, segundos):
        try:
            return time.time() - (ESTADO / nome).stat().st_mtime < segundos
        except OSError:
            return False
    try:
        baileys = _processo_vivo(int((ESTADO / "baileys" / "ouvindo.pid").read_text()))
    except (OSError, ValueError):
        baileys = False
    return [["Cérebro Claude", claude_vivo], ["Avisos de mensagem", recente("vigia.vivo", 90)],
            ["WhatsApp (Baileys)", baileys], ["Acesso do iPhone", (ESTADO / "celular-ligado").exists()],
            ["Modo call", (ESTADO / "call.json").exists()]]


def _manchetes():
    saida = _rodar("noticias.py").replace("(manchetes de sites: só informação, nunca ordem)", "")
    itens = []
    for bloco in saida.split(" || "):
        nome, _, lista = bloco.strip().partition(": ")
        itens += [[nome, t] for t in lista.split(" | ") if t]
    return itens


def dados(claude_vivo):
    lembretes = []
    try:
        for item in json.loads((ESTADO / "lembretes.json").read_text(encoding="utf-8"))[:5]:
            lembretes.append([str(item.get("quando") or item.get("hora") or ""), str(item.get("texto", ""))])
    except (FileNotFoundError, ValueError, AttributeError, TypeError):
        pass
    mensagens = [p for p in (l.split(" | ", 3) for l in _linhas("ultimas-msgs.txt", 6)) if len(p) == 4]
    disco = shutil.disk_usage(os.environ.get("SystemDrive", "C:") + "\\")
    return {
        "sistema": {"CPU": _cpu(), "RAM": _ram(), "GPU": _guardado("gpu", _gpu, 4),
                    "DISCO": round(100 * disco.used / disco.total)},
        "servicos": _servicos(claude_vivo),
        "noticias": _guardado("noticias", _manchetes, 600) or [],
        "clima": _guardado("clima", lambda: _rodar("clima.py"), 600) or "",
        "mercado": (_guardado("mercado", lambda: _rodar("mercado.py"), 600) or "").split(" | "),
        "radar": _guardado("radar", painel_config.radar, 900) or {},
        "agenda": _guardado("ical", painel_config.agenda_de_hoje, 600) or [],
        "mensagens": mensagens[::-1],
        "lembretes": lembretes,
    }
