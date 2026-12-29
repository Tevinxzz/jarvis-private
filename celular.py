"""Acesso do iPhone: uma porta separada (só 127.0.0.1), com senha, pra publicar com `tailscale serve`.
Só liga se JARVIS_CELULAR_SENHA estiver no .env, e expõe apenas as rotas listadas aqui.
"""
import hashlib
import hmac
import json
import subprocess
import sys
import threading
import time
from http.server import ThreadingHTTPServer
from pathlib import Path

falhas = {"n": 0, "ate": 0.0}

# Botões do painel "PC" do iPhone: só estes comandos, prontos, sem passar pelo Claude.
ACOES = {"volume_mais": ("controle.py", "tecla", "volumeup"), "volume_menos": ("controle.py", "tecla", "volumedown"),
         "mudo": ("controle.py", "tecla", "mute"), "tocar": ("controle.py", "tecla", "playpause"),
         "proxima": ("controle.py", "tecla", "proxima"), "anterior": ("controle.py", "tecla", "anterior"),
         "desligar": ("desligar.py",), "cancelar_desligar": ("desligar.py", "cancelar")}


def rodar(raiz, script, *args):
    return subprocess.run([sys.executable, str(raiz / "atalhos" / script), *args], capture_output=True, timeout=20,
                          creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).returncode == 0

ENTRAR = """<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>JARVIS</title>
<body style="background:#000;color:#eee;font:18px -apple-system,sans-serif;display:grid;place-items:center;height:90vh">
<form id="f" style="display:grid;gap:14px;width:80%;max-width:320px"><b>JARVIS</b>
<input id="s" type="password" autocomplete="current-password" placeholder="Senha" style="font-size:18px;padding:12px">
<button style="font-size:18px;padding:12px">Entrar</button><span id="m"></span></form>
<script>f.onsubmit=async e=>{e.preventDefault();const r=await fetch("/login",{method:"POST",body:s.value});
if(r.ok)location.reload();else m.textContent=r.status==429?"Muitas tentativas. Espere um pouco.":"Senha errada."}</script>"""

MANIFESTO = {"name": "JARVIS", "short_name": "JARVIS", "start_url": "/", "display": "standalone",
             "background_color": "#000000", "theme_color": "#000000", "icons": [{"src": "/icone.png", "sizes": "1024x1024"}]}


def iniciar(senha, porta, base, raiz, turno):
    """base é a classe Servidor do server.py: as rotas liberadas são as mesmas dela."""
    token = hmac.new(senha.encode(), b"jarvis-celular", hashlib.sha256).hexdigest()

    class Celular(base):
        celular = True

        def logado(self):
            for parte in self.headers.get("Cookie", "").split(";"):
                nome, _, valor = parte.strip().partition("=")
                if nome == "jarvis" and hmac.compare_digest(valor, token):
                    return True
            return False

        def eventos(self):
            turno.telas_celular += 1
            try:
                super().eventos()
            finally:
                turno.telas_celular -= 1

        def do_GET(self):
            caminho = self.path.split("?")[0]
            if caminho == "/icone.png":
                icone = raiz / ".estado" / "icone.png"
                return self.responder(200, icone.read_bytes(), "image/png") if icone.is_file() else self.responder(404)
            if caminho == "/manifest.json":
                return self.responder(200, json.dumps(MANIFESTO).encode(), "application/manifest+json")
            if not self.logado():
                if caminho in ("/", "/passini"):
                    return self.responder(200, ENTRAR.encode(), "text/html; charset=utf-8")
                return self.responder(401, b"{}")
            if caminho == "/":
                # a mesma tela do PC, com o botão de falar e os ajustes do iPhone por cima
                tela = (raiz / "web" / "index.html").read_text(encoding="utf-8")
                extra = (raiz / "web" / "celular-extra.html").read_text(encoding="utf-8")
                tela = tela.replace('<script src="/escuta-app.js"></script>', '')
                tela = tela.replace("<head>", "<head>\n" + extra, 1)
                return self.responder(200, tela.encode(), "text/html; charset=utf-8")
            if caminho == "/passini":  # landing page, só este arquivo e só com senha
                pagina = Path.home() / "Documents" / "segundo-cerebro" / "sites" / "passini" / "index.html"
                if not pagina.is_file():
                    return self.responder(404, b"{}")
                return self.responder(200, pagina.read_bytes(), "text/html; charset=utf-8")
            if caminho == "/anel.js":
                return self.responder(200, (raiz / "web" / "anel.js").read_bytes(), "text/javascript; charset=utf-8")
            if caminho == "/api/tela":
                foto = raiz / ".estado" / "tela.png"
                if not rodar(raiz, "controle.py", "tela") or not foto.is_file():
                    return self.responder(500, b"{}")
                return self.responder(200, foto.read_bytes(), "image/png")
            if caminho == "/api/mensagens":
                try:
                    linhas = (raiz / ".estado" / "ultimas-msgs.txt").read_text(encoding="utf-8", errors="replace").splitlines()[-30:]
                except FileNotFoundError:
                    linhas = []
                msgs = [dict(zip(("hora", "onde", "quem", "texto"), l.split(" | ", 3))) for l in linhas if l.count(" | ") >= 3]
                return self.responder(200, json.dumps(msgs[::-1], ensure_ascii=False).encode())
            if caminho in ("/api/eventos", "/api/config", "/api/visual") or caminho.startswith(("/api/voz/", "/api/amostra/")):
                return super().do_GET()
            self.responder(404, b"{}")

        def do_POST(self):
            try:
                tamanho = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                tamanho = -1
            if not 0 <= tamanho <= 8_000_000:
                return self.responder(413, b"{}")
            if self.path in ("/api/config", "/api/visual"):
                if not self.logado() or self.headers.get("X-Jarvis-Visual") != "1":
                    return self.responder(403, b"{}")
                if not 0 < tamanho <= 1024:
                    return self.responder(413, b"{}")
                return super().do_POST()
            if self.path == "/login":
                if time.time() < falhas["ate"]:
                    return self.responder(429, b"{}")
                if not hmac.compare_digest(self.rfile.read(min(tamanho, 200)), senha.encode()):
                    falhas["n"] += 1
                    if falhas["n"] >= 5:  # trava por 1 min, 2 min, 3 min...
                        falhas["ate"] = time.time() + 60 * (falhas["n"] - 4)
                    return self.responder(403, b"{}")
                falhas["n"] = 0
                self.send_response(200)
                self.send_header("Set-Cookie", f"jarvis={token}; Max-Age=7776000; Path=/; HttpOnly; Secure; SameSite=Strict")
                self.send_header("Content-Length", "0")
                return self.end_headers()
            if self.path == "/api/pc" and self.logado():
                acao = ACOES.get(self.rfile.read(min(tamanho, 40)).decode("ascii", "ignore"))
                if not acao:
                    return self.responder(404, b"{}")
                return self.responder(200 if rodar(raiz, *acao) else 500, b"{}")
            if not self.logado() or self.path not in ("/api/audio", "/api/texto", "/api/interromper", "/api/reiniciar", "/api/diag"):
                return self.responder(401, b"{}")
            super().do_POST()

    servidor = ThreadingHTTPServer(("127.0.0.1", porta), Celular)
    servidor.daemon_threads = True
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
