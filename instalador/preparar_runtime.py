"""Prepara o WebView2 e o Git privado do JARVIS quando necessários."""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import winreg

RAIZ = Path(__file__).resolve().parent

def webview_instalado():
    for hive in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
        for view in (winreg.KEY_WOW64_32KEY, winreg.KEY_WOW64_64KEY):
            try:
                with winreg.OpenKey(hive, r"SOFTWARE\Microsoft\EdgeUpdate\Clients", 0, winreg.KEY_READ | view) as k:
                    for i in range(winreg.QueryInfoKey(k)[0]):
                        try:
                            with winreg.OpenKey(k, winreg.EnumKey(k, i)) as app:
                                nome = str(winreg.QueryValueEx(app, "name")[0])
                                versao = str(winreg.QueryValueEx(app, "pv")[0])
                                if "webview2" in nome.lower() and versao not in ("", "0.0.0.0"):
                                    return True
                        except OSError:
                            pass
            except OSError:
                pass
    return False

def git_disponivel():
    candidatos = [RAIZ / ".git-runtime/bin/bash.exe",
                  Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Git/bin/bash.exe",
                  Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/Git/bin/bash.exe"]
    git = shutil.which("git")
    if git:
        candidatos.append(Path(git).resolve().parent.parent / "bin/bash.exe")
    return any(p.is_file() for p in candidatos)

def main():
    if not webview_instalado():
        r = subprocess.run([str(RAIZ / ".requisitos/WebView2-x64.exe"), "/silent", "/install"],
                           timeout=900, creationflags=subprocess.CREATE_NO_WINDOW)
        if not webview_instalado():
            return r.returncode or 1
    if not git_disponivel():
        r = subprocess.run([str(RAIZ / ".requisitos/Git-x64.exe"), "/VERYSILENT", "/SUPPRESSMSGBOXES",
                            "/NORESTART", "/SP-", "/CURRENTUSER", "/DIR=" + str(RAIZ / ".git-runtime"),
                            "/o:PathOption=BashOnly"], timeout=900, creationflags=subprocess.CREATE_NO_WINDOW)
        if not (RAIZ / ".git-runtime/bin/bash.exe").is_file():
            return r.returncode or 1
    return 0

if __name__ == "__main__":
    sys.exit(main())
