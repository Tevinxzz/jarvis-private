"""Verificação consentida de versões da edição Windows instalada."""
import datetime
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import threading
import urllib.parse
import urllib.request

URL_MANIFESTO = "https://prontosenhor.vercel.app/versao.json"


def numero_versao(valor):
    if not isinstance(valor, str) or not re.fullmatch(r"\d{1,3}\.\d{1,3}\.\d{1,3}", valor):
        raise ValueError("Versão inválida")
    return tuple(map(int, valor.split(".")))


def validar_manifesto(d):
    """Só aceita instaladores HTTPS do armazenamento oficial e hash declarado."""
    if not isinstance(d, dict):
        raise ValueError("Manifesto inválido")
    numero_versao(d.get("versao"))
    url = urllib.parse.urlsplit(str(d.get("msi", "")))
    if (url.scheme != "https" or url.username or url.password or url.port or
            not ((url.hostname or "").endswith(".public.blob.vercel-storage.com") or
                 url.hostname == "jarvis-download.solar-d00afbd9b.workers.dev") or
            not url.path.lower().endswith(".msi")):
        raise ValueError("Endereço do instalador inválido")
    sha = str(d.get("sha256", "")).lower()
    if not re.fullmatch(r"[a-f0-9]{64}", sha):
        raise ValueError("Hash SHA-256 ausente ou inválido")
    notas = d.get("notas", [])
    if not isinstance(notas, list) or not notas or len(notas) > 40 or not all(isinstance(n, str) for n in notas):
        raise ValueError("Notas da versão inválidas")
    notas = [n.strip()[:400] for n in notas if n.strip()]
    if not notas:
        raise ValueError("Notas da versão vazias")
    oferta = {"versao": d["versao"], "msi": d["msi"], "sha256": sha, "notas": notas}
    delta = d.get("delta")
    if isinstance(delta, dict):
        u = urllib.parse.urlsplit(str(delta.get("url", "")))
        if (u.scheme == "https" and not u.username and not u.password and not u.port
                and ((u.hostname or "").endswith(".public.blob.vercel-storage.com") or
                     u.hostname == "jarvis-download.solar-d00afbd9b.workers.dev")
                and u.path.lower().endswith(".zip") and re.fullmatch(r"[a-f0-9]{64}", str(delta.get("sha256", "")))):
            numero_versao(delta.get("base"))
            oferta["delta"] = {"base": delta["base"], "url": delta["url"], "sha256": delta["sha256"]}
    return oferta


def consultar(raiz):
    atual = numero_versao((raiz / "VERSAO.txt").read_text(encoding="utf-8").strip())
    with urllib.request.urlopen(URL_MANIFESTO, timeout=12) as resposta:
        conteudo = resposta.read(65537)
    if len(conteudo) > 65536:
        raise ValueError("Manifesto muito grande")
    dados = json.loads(conteudo)
    if not isinstance(dados, dict):
        raise ValueError("Manifesto inválido")
    # Manifestos antigos sem notas/hash não iniciam uma instalação.
    if numero_versao(dados.get("versao")) <= atual:
        return None
    return validar_manifesto(dados)


def vigiar(raiz, ao_fechar, parar):
    """Roda fora da interface. A falha de rede nunca impede a abertura do app."""
    raiz = Path(raiz)
    estado = raiz / ".estado"
    adiada = estado / "atualizacao-adiada.json"
    while not parar.is_set():
        try:
            oferta = consultar(raiz)
            try:
                anterior = json.loads(adiada.read_text(encoding="utf-8")) if adiada.exists() else {}
            except (OSError, ValueError):
                anterior = {}
            hoje = datetime.date.today().isoformat()
            if oferta and anterior != {"versao": oferta["versao"], "dia": hoje}:
                pasta = Path(tempfile.mkdtemp(prefix="jarvis-atualizacao-"))
                helper = pasta / "atualizar.ps1"
                shutil.copy2(raiz / "atualizar.ps1", helper)
                (pasta / "oferta.json").write_text(json.dumps(oferta, ensure_ascii=False), encoding="utf-8")
                processo = subprocess.Popen(
                    ["powershell.exe", "-NoProfile", "-STA", "-ExecutionPolicy", "Bypass",
                     "-WindowStyle", "Hidden", "-File", str(helper), "-Pasta", str(pasta),
                     "-RaizApp", str(raiz), "-PidApp", str(os.getpid())],
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                while processo.poll() is None and not parar.is_set():
                    if (pasta / "fechar.flag").exists():
                        ao_fechar()
                        return
                    parar.wait(0.5)
                if processo.poll() == 10:
                    estado.mkdir(exist_ok=True)
                    adiada.write_text(json.dumps({"versao": oferta["versao"], "dia": hoje}), encoding="utf-8")
                if processo.poll() is not None:
                    shutil.rmtree(pasta, ignore_errors=True)
        except (OSError, ValueError, TypeError, KeyError, subprocess.SubprocessError):
            pass
        parar.wait(15 * 60)
