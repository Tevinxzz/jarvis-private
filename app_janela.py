"""JARVIS como aplicativo do Windows: liga o servidor escondido e abre uma janela própria."""
import json, os, re, shutil, socket, subprocess, sys, time, webbrowser
import threading
import urllib.error
import urllib.request
from pathlib import Path

import webview
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gratis
import licenca
import atualizacoes

RAIZ = Path(sys.executable if getattr(sys, "frozen", False) else __file__).resolve().parent
ESTADO = RAIZ / ".estado"
PORTA = 8790


def no_ar():
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", PORTA)) == 0


RUNTIME = RAIZ / "runtime"  # só existe na versão instalada pelo .msi (Python e Node embutidos)


def avisar(texto):
    import ctypes
    ctypes.windll.user32.MessageBoxW(0, texto, "JARVIS", 0x30)


VERSAO = RAIZ / "VERSAO.txt"
def preparar_instalado():
    """Põe o Python e o Node embutidos no PATH."""
    local = Path.home() / ".local" / "bin"
    os.environ["PATH"] = os.pathsep.join([str(RUNTIME), str(local), os.environ.get("PATH", "")])
    os.environ["PYTHONDONTWRITEBYTECODE"] = "1"
    if not (RAIZ / ".env").exists():  # primeira abertura: padrões que não pedem chave; nunca sobrescreve
        (RAIZ / ".env").write_text("JARVIS_VOZ=edge:en-US-BrianMultilingualNeural\nJARVIS_TRANSCRICAO=local\n", encoding="utf-8")


def tem_cerebro():
    """Modo grátis já configurado, ou Claude Code instalado e com login."""
    try:
        linhas = (RAIZ / ".env").read_text(encoding="utf-8").splitlines()
    except OSError:
        linhas = []
    if "JARVIS_CEREBRO=gratis" in linhas and any(l.startswith("GEMINI_API_KEY=") for l in linhas):
        return True
    claude = shutil.which("claude.exe")
    return bool(claude) and subprocess.run([claude, "auth", "status"], capture_output=True,
                                           creationflags=subprocess.CREATE_NO_WINDOW).returncode == 0


LICENCA = ESTADO / "licenca.json"

TELA_CHAVE = """<!doctype html><meta charset="utf-8"><style>
body{background:#100b09;color:#f4e9df;font:17px system-ui;display:grid;place-content:center;height:90vh;text-align:center}
input,button{font:inherit;padding:12px;border-radius:9px;border:1px solid #5a4634;background:#1b1411;color:inherit;width:340px;margin:6px}
button{background:#ffb347;color:#1b1411;font-weight:700}</style>
<h1>JARVIS</h1><p>Cole (Ctrl+V) a chave que chegou no seu e-mail. O JARVIS abre sozinho.</p>
<form id="f"><input id="c" placeholder="cole a chave aqui" required><br><button>Ativar</button></form><p id="e"></p>
<script>f.onsubmit=async ev=>{ev.preventDefault();e.textContent="Conferindo...";e.textContent=await pywebview.api.ativar(c.value)};c.onpaste=()=>setTimeout(()=>f.requestSubmit(),50)</script>"""


def ativado():
    try:
        d = json.loads(LICENCA.read_text(encoding="utf-8"))
        return licenca.ativada(d["chave"], d["ativacao"], licenca.id_do_pc())
    except (OSError, ValueError, KeyError, TypeError):
        return False


TELA_GRATIS = """<!doctype html><meta charset="utf-8"><style>
body{background:#100b09;color:#f4e9df;font:16px/1.5 system-ui;max-width:560px;margin:auto;padding:30px 20px;text-align:center}
input,button{font:inherit;padding:12px;border-radius:9px;border:1px solid #5a4634;background:#1b1411;color:inherit;width:340px;margin:6px}
button{background:#ffb347;color:#1b1411;font-weight:700}small{color:#b9a898;display:block;margin-top:14px}</style>
<h1>JARVIS</h1><p>Não achei o Claude Code com login neste computador. Você pode usar o <b>modo grátis</b>, com uma chave do Google Gemini.</p>
<ol style="text-align:left;max-width:380px;margin:10px auto"><li>Clique no botão abaixo e entre com a sua conta Google.</li>
<li>Clique em <b>Criar chave de API</b> e depois em <b>Copiar</b>.</li><li>Volte aqui e cole (Ctrl+V). O JARVIS abre sozinho.</li></ol>
<button onclick="pywebview.api.pegar_chave()">Criar minha chave grátis</button>
<form id="f"><input id="c" type="password" placeholder="cole a chave aqui" required><br><button>Usar o modo grátis</button></form><p id="e"></p>
<small>No modo grátis ele conversa, abre programas e sites, muda o volume, cria lembretes e diz o clima. Não lê mensagens, e-mail nem arquivos.
O Google limita o uso e, no plano grátis, pode usar as conversas para melhorar os produtos dele.</small>
<small>Tem Claude Pro? Instale o Claude Code, faça o /login e abra o JARVIS de novo para ter todas as funções.</small>
<script>f.onsubmit=async ev=>{ev.preventDefault();e.textContent="Conferindo...";e.textContent=await pywebview.api.salvar_chave(c.value)};c.onpaste=()=>setTimeout(()=>f.requestSubmit(),50)</script>"""


class Tela:
    """A janela única: pede a chave da compra, depois o cérebro (se faltar) e então liga o JARVIS."""

    def __init__(self, destino):
        self._destino, self._janela, self._servidor = destino, None, None

    def _pergunta(self):
        """HTML do que falta responder, ou None quando já dá para abrir o JARVIS."""
        if RUNTIME.is_dir() and not ativado():  # só a versão instalada pede chave
            return TELA_CHAVE
        if RUNTIME.is_dir() and not tem_cerebro():
            return TELA_GRATIS
        return None

    def _seguir(self):
        tela = self._pergunta()
        if tela:
            self._janela.load_html(tela)
            return
        self._ligar()
        self._janela.load_url(self._destino)

    def _ligar(self):
        if no_ar():
            return
        env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUNBUFFERED="1")
        python = str(RUNTIME / "python.exe") if RUNTIME.is_dir() else shutil.which("python") or "py"
        self._servidor = subprocess.Popen(
            [python, str(RAIZ / "server.py"), "--sem-abrir"], cwd=RAIZ, env=env,
            creationflags=subprocess.CREATE_NO_WINDOW, stdin=subprocess.DEVNULL,
            stdout=open(ESTADO / "app.log", "w"), stderr=open(ESTADO / "app-erros.log", "w"))
        limite = time.time() + 40
        while not no_ar() and self._servidor.poll() is None and time.time() < limite:
            time.sleep(0.3)

    def ativar(self, chave):
        if not licenca.conferir(chave):
            return "Chave inválida. Copie a chave inteira do e-mail."
        chave = "".join(chave.split())
        pedido = urllib.request.Request("https://prontosenhor.vercel.app/api/ativar", headers={"Content-Type": "application/json"},
                                        data=json.dumps({"chave": chave, "pc": licenca.id_do_pc()}).encode())
        try:
            with urllib.request.urlopen(pedido, timeout=20) as r:
                ativacao = json.load(r)["ativacao"]
        except urllib.error.HTTPError as erro:
            try:
                return json.load(erro)["erro"]
            except (ValueError, KeyError):
                return "Não consegui ativar agora. Tente de novo em alguns minutos."
        except (OSError, ValueError, KeyError):
            return "Sem conexão. A primeira ativação precisa de internet."
        LICENCA.write_text(json.dumps({"chave": chave, "ativacao": ativacao}), encoding="utf-8")
        threading.Timer(0.6, self._seguir).start()  # responde antes de trocar de página
        return "Ativado."

    def pegar_chave(self):
        webbrowser.open("https://aistudio.google.com/apikey")

    def salvar_chave(self, chave):
        chave = chave.strip()
        if not re.fullmatch(r"[A-Za-z0-9_.-]{20,200}", chave):
            return "Essa chave parece incompleta."
        try:
            if not gratis.chave_valida(chave):
                return "O Google não aceitou essa chave."
        except OSError:
            return "Sem conexão. Confira a internet e tente de novo."
        arquivo = RAIZ / ".env"
        linhas = [l for l in arquivo.read_text(encoding="utf-8").splitlines()
                  if not l.startswith(("JARVIS_CEREBRO=", "GEMINI_API_KEY="))]
        arquivo.write_text("\n".join(linhas + ["JARVIS_CEREBRO=gratis", "GEMINI_API_KEY=" + chave]) + "\n", encoding="utf-8")
        threading.Timer(0.6, self._seguir).start()  # responde antes de trocar de página
        return "Pronto."


def main():
    try:  # na barra de tarefas, aparece como JARVIS (com o ícone dele) e não como Python
        import ctypes
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("JARVIS.Assistente")
    except (AttributeError, OSError):
        pass
    ESTADO.mkdir(exist_ok=True)
    if RUNTIME.is_dir():
        preparar_instalado()
    os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = (
        "--use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required "
        "--disable-background-timer-throttling --disable-renderer-backgrounding")
    api = Tela(f"http://localhost:{PORTA}/?app=1")
    janela = dict(width=1100, height=800, background_color="#100b09", js_api=api)
    tela = api._pergunta()
    if tela:
        api._janela = webview.create_window("JARVIS", html=tela, **janela)
    else:
        api._ligar()
        api._janela = webview.create_window("JARVIS", api._destino, **janela)
    parar_atualizacoes = threading.Event()

    def iniciar_atualizacoes():
        if RUNTIME.is_dir():
            threading.Thread(target=atualizacoes.vigiar, args=(RAIZ, api._janela.destroy, parar_atualizacoes),
                             daemon=True).start()

    webview.start(func=iniciar_atualizacoes, private_mode=False, storage_path=str(ESTADO / "webview"),
                  icon=str(RAIZ / "app" / "jarvis.ico"))
    parar_atualizacoes.set()
    servidor = api._servidor
    if servidor and servidor.poll() is None:
        subprocess.run(["taskkill", "/PID", str(servidor.pid), "/T", "/F"], creationflags=subprocess.CREATE_NO_WINDOW)


if __name__ == "__main__":
    main()
