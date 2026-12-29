#!/usr/bin/env python3
"""Modo jogo: silencia os avisos, fecha o Firefox, põe o PC em alto desempenho.
Roda sem "confirma" (pedido do dono). Os de FECHAR são fechados do jeito normal (pra perguntarem
sobre o que não foi salvo); os de bandeja (FORCAR) são encerrados à força.

Uso:  python atalhos/modo_jogo.py          liga
      python atalhos/modo_jogo.py sair     volta a avisar e devolve o plano de energia
      --simular mostra o que faria, sem fazer
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import winreg
from pathlib import Path

# ---------- mude aqui ----------
FECHAR = ["firefox.exe"]   # nome do processo. Não coloque chrome.exe: a janela do JARVIS é o Chrome
ABRIR = []  # programas pra abrir junto (vazio a pedido do dono)
ALTO_DESEMPENHO = "8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c"  # plano de energia "Alto desempenho" do Windows
# apps de bandeja que ignoram o fechamento normal. Lista segura: nada de antivírus, drivers, Acer ou JARVIS
FORCAR = ["Spotify.exe", "WhatsApp.Root.exe", "ollama app.exe", "ollama.exe", "llama-server.exe",
          "WiseMemoryOptimzer.exe"]
STEAM = r"C:\Program Files (x86)\Steam\Steam.exe"
NITRO = r"shell:AppsFolder\ULICTekInc.NitroSenseforNotebook_nt9dgb7efx6bt!NitroSense"
# ajustes reversíveis do usuário atual: Modo de Jogo ligado, gravação em segundo plano desligada
REGISTRO = [
    (r"Software\Microsoft\GameBar", "AutoGameModeEnabled", 1),
    (r"System\GameConfigStore", "GameDVR_Enabled", 0),
    (r"Software\Microsoft\Windows\CurrentVersion\GameDVR", "AppCaptureEnabled", 0),
]
# -------------------------------

MUDO = Path(__file__).resolve().parent.parent / ".estado" / "avisos-mudos"
simular = "--simular" in sys.argv
ENERGIA = MUDO.with_name("energia-antes.txt")
REG_ANTES = MUDO.with_name("registro-antes.json")


def ler_reg(chave, nome):
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, chave) as k:
            return winreg.QueryValueEx(k, nome)[0]
    except FileNotFoundError:
        return None


def gravar_reg(chave, nome, valor):
    with winreg.CreateKey(winreg.HKEY_CURRENT_USER, chave) as k:
        if valor is None:
            try:
                winreg.DeleteValue(k, nome)
            except FileNotFoundError:
                pass
        else:
            winreg.SetValueEx(k, nome, 0, winreg.REG_DWORD, valor)


def limpar_temporarios():
    limite = time.time() - 86400  # só o que tem mais de um dia
    for item in Path(tempfile.gettempdir()).iterdir():
        try:
            if item.stat().st_mtime > limite or item.is_symlink() or item.is_junction():
                continue
            if item.is_dir():
                shutil.rmtree(item, ignore_errors=True)
            else:
                item.unlink()
        except OSError:
            pass  # em uso


def powercfg(*args):
    return subprocess.run(["powercfg", *args], capture_output=True, text=True, errors="replace")

if "sair" in sys.argv[1:]:
    if not simular:
        MUDO.unlink(missing_ok=True)
        MUDO.with_name("modo-jogo").unlink(missing_ok=True)
        if ENERGIA.exists():
            powercfg("/setactive", ENERGIA.read_text().strip())
            ENERGIA.unlink()
        if REG_ANTES.exists():
            for chave, nome, valor in json.loads(REG_ANTES.read_text()):
                gravar_reg(chave, nome, valor)
            REG_ANTES.unlink()
    print("Modo jogo desligado. Volto a avisar as mensagens.")
    sys.exit()

if not simular:
    MUDO.parent.mkdir(exist_ok=True)
    MUDO.write_text("1")
    MUDO.with_name("modo-jogo").write_text("1")  # o vigia para de olhar as mensagens
if not simular:
    atual = re.search(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}", powercfg("/getactivescheme").stdout)
    if atual and atual.group(0) != ALTO_DESEMPENHO:
        if powercfg("/setactive", ALTO_DESEMPENHO).returncode == 0:
            ENERGIA.write_text(atual.group(0))
        else:
            print("Este PC não tem o plano Alto desempenho; deixei a energia como estava.")
for processo in FECHAR:
    if not simular:
        subprocess.run(["taskkill", "/IM", processo], capture_output=True)  # sem /F
    print("Pedi pra fechar", processo)
if Path(STEAM).exists() and "--manter-steam" not in sys.argv:  # jogo da Steam precisa dela aberta
    rodando = subprocess.run(["tasklist", "/FI", "IMAGENAME eq steam.exe"], capture_output=True, text=True, errors="replace").stdout
    if "steam.exe" in rodando.lower():
        if not simular:
            subprocess.Popen([STEAM, "-shutdown"])
        print("Pedi pra fechar a Steam")
for processo in FORCAR:
    if simular or subprocess.run(["taskkill", "/F", "/IM", processo], capture_output=True).returncode == 0:
        print("Encerrei", processo)
if not simular:
    if not REG_ANTES.exists():  # não sobrescreve o original se ligar duas vezes
        REG_ANTES.write_text(json.dumps([(c, n, ler_reg(c, n)) for c, n, _ in REGISTRO]))
    for chave, nome, valor in REGISTRO:
        gravar_reg(chave, nome, valor)
    subprocess.run(["ipconfig", "/flushdns"], capture_output=True)
    limpar_temporarios()
    os.startfile(NITRO)
print("Modo de Jogo do Windows, DNS, temporários e NitroSense: feitos.")
for programa in ABRIR:
    if not Path(programa).exists():
        print("Não achei", programa)
        continue
    if not simular:
        os.startfile(programa)
    print("Abri", Path(programa).stem)
print("Modo jogo ligado: avisos de mensagem silenciados." + (" (simulação)" if simular else ""))
