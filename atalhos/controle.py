#!/usr/bin/env python3
"""Controle do PC pelo JARVIS (Windows): ver a tela, mouse, teclado e janelas.

Uso (as coordenadas são as da última foto da tela):
  python atalhos/controle.py tela                 tira foto da tela -> .estado/tela.png (leia com Read)
  python atalhos/controle.py janelas              lista as janelas abertas
  python atalhos/controle.py focar "Spotify"      traz pra frente a janela com esse nome no título
  python atalhos/controle.py clicar 640 360       clique esquerdo
  python atalhos/controle.py clicar 640 360 direito | duplo
  python atalhos/controle.py mover 640 360
  python atalhos/controle.py arrastar 100 200 400 200
  python atalhos/controle.py rolar -5             negativo desce, positivo sobe
  python atalhos/controle.py digitar "texto aqui"
  python atalhos/controle.py tecla enter | ctrl+c | alt+tab | win+d | ctrl+shift+esc
  python atalhos/controle.py elementos ["janela"]     lista botões, campos e links da janela (da frente, se omitir)
  python atalhos/controle.py apertar "Jogar" ["janela"]   clica no item com esse nome (ou no número: apertar 12)
  python atalhos/controle.py escrever "Pesquisar" "texto" ["janela"]   clica no campo e digita
  python atalhos/controle.py textos ["janela"]        lê os textos que a janela mostra
Só usa bibliotecas que já vêm com o Python.
"""
import ctypes
import ctypes.wintypes as wt
import json
import struct
import sys
import time
import zlib
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ESTADO = RAIZ / ".estado"
FOTO = ESTADO / "tela.png"
ESCALA = ESTADO / "tela.json"   # guarda a escala da última foto pra converter as coordenadas
LARGURA_FOTO = 1366              # foto reduzida: o modelo lê mais rápido

user32 = ctypes.windll.user32
gdi32 = ctypes.windll.gdi32
try:
    ctypes.windll.shcore.SetProcessDpiAwareness(2)  # coordenadas em pixels reais
except Exception:
    user32.SetProcessDPIAware()


# ------------------------------------------------------------------ tela
def foto():
    x0, y0 = user32.GetSystemMetrics(76), user32.GetSystemMetrics(77)   # tela virtual (todos os monitores)
    w, h = user32.GetSystemMetrics(78), user32.GetSystemMetrics(79)
    tela = user32.GetDC(0)
    mem = gdi32.CreateCompatibleDC(tela)
    bmp = gdi32.CreateCompatibleBitmap(tela, w, h)
    gdi32.SelectObject(mem, bmp)
    gdi32.BitBlt(mem, 0, 0, w, h, tela, x0, y0, 0x00CC0020 | 0x40000000)  # SRCCOPY | CAPTUREBLT

    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [("biSize", wt.DWORD), ("biWidth", wt.LONG), ("biHeight", wt.LONG), ("biPlanes", wt.WORD),
                    ("biBitCount", wt.WORD), ("biCompression", wt.DWORD), ("biSizeImage", wt.DWORD),
                    ("biXPelsPerMeter", wt.LONG), ("biYPelsPerMeter", wt.LONG), ("biClrUsed", wt.DWORD),
                    ("biClrImportant", wt.DWORD)]
    info = BITMAPINFOHEADER(ctypes.sizeof(BITMAPINFOHEADER), w, -h, 1, 32, 0, 0, 0, 0, 0, 0)
    dados = ctypes.create_string_buffer(w * h * 4)
    gdi32.GetDIBits(mem, bmp, 0, h, dados, ctypes.byref(info), 0)
    gdi32.DeleteObject(bmp)
    gdi32.DeleteDC(mem)
    user32.ReleaseDC(0, tela)

    escala = min(1.0, LARGURA_FOTO / w)
    nw, nh = int(w * escala), int(h * escala)
    bruto = dados.raw
    linhas = None
    try:  # caminho rápido com numpy (vem junto com o Piper do JARVIS)
        sys.path.insert(0, str(RAIZ / ".piper" / "lib"))
        import numpy as np
        img = np.frombuffer(bruto, dtype=np.uint8).reshape(h, w, 4)
        rows = (np.arange(nh) / escala).astype(int)
        cols = (np.arange(nw) * (w / nw)).astype(int)
        rgb = img[rows][:, cols, 2::-1]
        cru = np.concatenate([np.zeros((nh, 1), np.uint8), rgb.reshape(nh, nw * 3)], axis=1)
        linhas = [cru.tobytes()]
    except Exception:
        pass
    if linhas is None:
        linhas = []
        passo_x = w / nw
        cols = [int(i * passo_x) * 4 for i in range(nw)]
        for j in range(nh):
            base = int(j / escala) * w * 4
            linha = bytearray(b"\x00")
            for c in cols:
                b, g, r = bruto[base + c], bruto[base + c + 1], bruto[base + c + 2]
                linha += bytes((r, g, b))
            linhas.append(bytes(linha))

    def bloco(tipo, conteudo):
        return struct.pack(">I", len(conteudo)) + tipo + conteudo + struct.pack(">I", zlib.crc32(tipo + conteudo) & 0xFFFFFFFF)
    png = (b"\x89PNG\r\n\x1a\n" + bloco(b"IHDR", struct.pack(">IIBBBBB", nw, nh, 8, 2, 0, 0, 0))
           + bloco(b"IDAT", zlib.compress(b"".join(linhas), 3)) + bloco(b"IEND", b""))
    ESTADO.mkdir(exist_ok=True)
    FOTO.write_bytes(png)
    ESCALA.write_text(json.dumps({"escala": escala, "x0": x0, "y0": y0}), encoding="utf-8")
    x, y = cursor()
    print(f"Foto da tela em {FOTO} ({nw}x{nh}). Leia esse arquivo com a ferramenta Read para ver a tela. "
          f"Use as coordenadas da foto nos comandos. Mouse agora em ({x}, {y}).")


def para_tela(x, y):
    try:
        e = json.loads(ESCALA.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        e = {"escala": 1.0, "x0": 0, "y0": 0}
    return int(round(float(x) / e["escala"])) + e["x0"], int(round(float(y) / e["escala"])) + e["y0"]


def cursor():
    p = wt.POINT()
    user32.GetCursorPos(ctypes.byref(p))
    try:
        e = json.loads(ESCALA.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        e = {"escala": 1.0, "x0": 0, "y0": 0}
    return int((p.x - e["x0"]) * e["escala"]), int((p.y - e["y0"]) * e["escala"])


# ------------------------------------------------------------------ mouse
def mover(x, y):
    user32.SetCursorPos(*para_tela(x, y))
    time.sleep(0.05)


def clicar(x, y, tipo="esquerdo"):
    mover(x, y)
    desce, sobe = (0x0008, 0x0010) if tipo == "direito" else (0x0002, 0x0004)
    for _ in range(2 if tipo == "duplo" else 1):
        user32.mouse_event(desce, 0, 0, 0, 0)
        time.sleep(0.03)
        user32.mouse_event(sobe, 0, 0, 0, 0)
        time.sleep(0.08)
    print(f"Clique {tipo} em ({x}, {y}).")


def arrastar(x1, y1, x2, y2):
    mover(x1, y1)
    user32.mouse_event(0x0002, 0, 0, 0, 0)
    for i in range(1, 11):
        user32.SetCursorPos(*para_tela(float(x1) + (float(x2) - float(x1)) * i / 10,
                                       float(y1) + (float(y2) - float(y1)) * i / 10))
        time.sleep(0.02)
    user32.mouse_event(0x0004, 0, 0, 0, 0)
    print(f"Arrastou de ({x1}, {y1}) até ({x2}, {y2}).")


def rolar(n):
    user32.mouse_event(0x0800, 0, 0, int(float(n) * 120), 0)
    print(f"Rolou {n}.")


# ------------------------------------------------------------------ teclado
class KEYBDINPUT(ctypes.Structure):
    _fields_ = [("wVk", wt.WORD), ("wScan", wt.WORD), ("dwFlags", wt.DWORD), ("time", wt.DWORD),
                ("dwExtraInfo", ctypes.c_size_t)]


class INPUT(ctypes.Structure):
    class _U(ctypes.Union):
        _fields_ = [("ki", KEYBDINPUT), ("pad", ctypes.c_byte * 32)]
    _anonymous_ = ("u",)
    _fields_ = [("type", wt.DWORD), ("u", _U)]


def _enviar(vk=0, scan=0, flags=0):
    i = INPUT(type=1)
    i.ki = KEYBDINPUT(vk, scan, flags, 0, 0)
    user32.SendInput(1, ctypes.byref(i), ctypes.sizeof(INPUT))


def digitar(texto):
    for ch in texto:
        if ch == "\n":
            tecla("enter")
            continue
        for unidade in struct.unpack(f"<{len(ch.encode('utf-16-le')) // 2}H", ch.encode("utf-16-le")):
            _enviar(scan=unidade, flags=0x0004)            # KEYEVENTF_UNICODE
            _enviar(scan=unidade, flags=0x0004 | 0x0002)   # + KEYUP
        time.sleep(0.005)
    print(f"Digitou {len(texto)} caracteres.")


TECLAS = {"enter": 0x0D, "esc": 0x1B, "escape": 0x1B, "tab": 0x09, "espaco": 0x20, "space": 0x20,
          "backspace": 0x08, "apagar": 0x08, "delete": 0x2E, "del": 0x2E, "home": 0x24, "end": 0x23,
          "pageup": 0x21, "pagedown": 0x22, "cima": 0x26, "up": 0x26, "baixo": 0x28, "down": 0x28,
          "esquerda": 0x25, "left": 0x25, "direita": 0x27, "right": 0x27, "ctrl": 0x11, "control": 0x11,
          "shift": 0x10, "alt": 0x12, "win": 0x5B, "windows": 0x5B, "printscreen": 0x2C, "insert": 0x2D,
          "volumeup": 0xAF, "volumedown": 0xAE, "mute": 0xAD, "playpause": 0xB3, "proxima": 0xB0, "anterior": 0xB1}
TECLAS.update({f"f{i}": 0x6F + i for i in range(1, 13)})
ESTENDIDAS = {0x2E, 0x24, 0x23, 0x21, 0x22, 0x26, 0x28, 0x25, 0x27, 0x2D, 0x5B}


def tecla(combo):
    vks = []
    for parte in combo.lower().replace(" ", "").split("+"):
        if parte in TECLAS:
            vks.append(TECLAS[parte])
        elif len(parte) == 1:
            vks.append(user32.VkKeyScanW(ord(parte)) & 0xFF)
        else:
            sys.exit(f"Tecla desconhecida: {parte}")
    for vk in vks:
        _enviar(vk=vk, flags=0x0001 if vk in ESTENDIDAS else 0)
        time.sleep(0.02)
    for vk in reversed(vks):
        _enviar(vk=vk, flags=(0x0001 if vk in ESTENDIDAS else 0) | 0x0002)
        time.sleep(0.02)
    print(f"Apertou {combo}.")


# ------------------------------------------------------------------ janelas
def _janelas():
    achadas = []
    PROC = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)

    def cada(hwnd, _):
        if user32.IsWindowVisible(hwnd) and user32.GetWindowTextLengthW(hwnd):
            buf = ctypes.create_unicode_buffer(512)
            user32.GetWindowTextW(hwnd, buf, 512)
            r = wt.RECT()
            user32.GetWindowRect(hwnd, ctypes.byref(r))
            if r.right - r.left > 50 and buf.value not in ("Program Manager",):
                achadas.append((hwnd, buf.value, bool(user32.IsIconic(hwnd))))
        return True
    user32.EnumWindows(PROC(cada), 0)
    return achadas


def janelas():
    for _, titulo, minimizada in _janelas():
        print(("[minimizada] " if minimizada else "") + titulo)


def focar(nome):
    for hwnd, titulo, minimizada in _janelas():
        if nome.lower() in titulo.lower():
            if minimizada:
                user32.ShowWindow(hwnd, 9)  # SW_RESTORE
            user32.keybd_event(0x12, 0, 0, 0)  # Alt: o Windows só deixa trazer pra frente após uma tecla
            user32.SetForegroundWindow(hwnd)
            user32.keybd_event(0x12, 0, 2, 0)
            print(f"Janela em primeiro plano: {titulo}")
            return
    sys.exit(f"Nenhuma janela com '{nome}' no título.")


# ------------------------------------------------------------------ itens da janela (Automação de Interface)
ELEMENTOS = ESTADO / "elementos.json"
CLICAVEIS = {"Button", "MenuItem", "Hyperlink", "ListItem", "TabItem", "CheckBox", "RadioButton", "ComboBox",
             "Edit", "TreeItem", "SplitButton", "DataItem", "MenuBar", "Slider", "Document"}


def _ua():
    lib = str(RAIZ / ".controle" / "lib")
    if lib not in sys.path:
        sys.path.insert(0, lib)
    from uiautomation import uiautomation as auto
    return auto


def _janela_alvo(nome=None):
    auto = _ua()
    if nome:
        focar(nome)
        time.sleep(0.3)
    hwnd = user32.GetForegroundWindow()
    return auto.ControlFromHandle(hwnd)


def _ler_itens(janela, limite=150):
    auto = _ua()
    iu = auto._AutomationClient.instance().IUIAutomation
    pedido = iu.CreateCacheRequest()
    for prop in (30003, 30005, 30001, 30013, 30019, 30022):  # tipo, nome, retângulo, ligado, senha, fora da tela
        pedido.AddProperty(prop)
    pedido.TreeScope = 7
    pedido.TreeFilter = iu.ControlViewCondition
    caixa = janela.BoundingRectangle
    itens, textos = [], []
    try:
        pilha = [janela.Element.BuildUpdatedCache(pedido)]
        vistos = 0
        while pilha and vistos < 2500 and len(itens) < limite:
            e = pilha.pop()
            vistos += 1
            tipo = auto.ControlTypeNames.get(e.CachedControlType, "").replace("Control", "")
            r = e.CachedBoundingRectangle
            cx, cy = (r.left + r.right) // 2, (r.top + r.bottom) // 2
            visivel = (r.right > r.left and r.bottom > r.top and not e.CachedIsOffscreen
                       and caixa.left <= cx <= caixa.right and caixa.top <= cy <= caixa.bottom)
            nome = (e.CachedName or "").strip().replace("\n", " ")[:80]
            if visivel and tipo in CLICAVEIS and (nome or tipo == "Edit") and tipo != "Document":
                itens.append({"nome": nome, "tipo": tipo, "x": cx, "y": cy, "senha": bool(e.CachedIsPassword)})
            elif visivel and tipo == "Text" and nome and len(textos) < 40:
                textos.append(nome)
            filhos = e.GetCachedChildren()
            if filhos:
                pilha += [filhos.GetElement(i) for i in range(filhos.Length - 1, -1, -1)]
    except Exception:
        pass
    return itens, textos


def _na_foto(x, y):
    try:
        e = json.loads(ESCALA.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        e = {"escala": 1.0, "x0": 0, "y0": 0}
    return int((x - e["x0"]) * e["escala"]), int((y - e["y0"]) * e["escala"])


def elementos(nome=None):
    janela = _janela_alvo(nome)
    itens, _ = _ler_itens(janela)
    ESTADO.mkdir(exist_ok=True)
    ELEMENTOS.write_text(json.dumps(itens, ensure_ascii=False), encoding="utf-8")
    print(f"Janela: {janela.Name}")
    for i, it in enumerate(itens, 1):
        extra = " [senha: não digite]" if it["senha"] else ""
        print(f"#{i} {it['tipo']} \"{it['nome']}\"{extra}")
    if not itens:
        print("Nenhum item com nome. Use 'tela' e clique pelas coordenadas da foto.")


def textos(nome=None):
    janela = _janela_alvo(nome)
    _, t = _ler_itens(janela)
    print(f"Janela: {janela.Name}")
    print(" | ".join(t) if t else "(sem textos legíveis)")


def _achar(alvo, nome_janela=None):
    if str(alvo).lstrip("#").isdigit():
        try:
            itens = json.loads(ELEMENTOS.read_text(encoding="utf-8"))
            return itens[int(str(alvo).lstrip("#")) - 1]
        except (FileNotFoundError, ValueError, IndexError):
            pass
    janela = _janela_alvo(nome_janela)
    itens, _ = _ler_itens(janela, limite=400)
    a = alvo.lower().strip()
    exatos = [i for i in itens if i["nome"].lower() == a]
    comeca = [i for i in itens if i["nome"].lower().startswith(a)]
    contem = [i for i in itens if a in i["nome"].lower()]
    achados = exatos or comeca or contem
    return achados[0] if achados else None


def apertar(alvo, nome_janela=None):
    it = _achar(alvo, nome_janela)
    if not it:
        sys.exit(f"Não achei '{alvo}' na janela. Rode 'elementos' pra ver os nomes, ou 'tela' e clique pela foto.")
    user32.SetCursorPos(it["x"], it["y"])
    time.sleep(0.05)
    user32.mouse_event(0x0002, 0, 0, 0, 0)
    time.sleep(0.03)
    user32.mouse_event(0x0004, 0, 0, 0, 0)
    print(f"Clicou em {it['tipo']} \"{it['nome']}\".")


def escrever(alvo, texto, nome_janela=None):
    it = _achar(alvo, nome_janela)
    if not it:
        sys.exit(f"Não achei o campo '{alvo}'.")
    if it.get("senha"):
        sys.exit("Esse campo é de senha: não digito senha.")
    user32.SetCursorPos(it["x"], it["y"])
    user32.mouse_event(0x0002, 0, 0, 0, 0)
    user32.mouse_event(0x0004, 0, 0, 0, 0)
    time.sleep(0.15)
    tecla("ctrl+a")
    digitar(texto)
    print(f"Escreveu no campo \"{it['nome'] or it['tipo']}\".")


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    cmd, args = sys.argv[1].lower(), sys.argv[2:]
    acoes = {
        "tela": lambda: foto(),
        "janelas": lambda: janelas(),
        "focar": lambda: focar(" ".join(args)),
        "clicar": lambda: clicar(args[0], args[1], args[2] if len(args) > 2 else "esquerdo"),
        "mover": lambda: (mover(args[0], args[1]), print(f"Mouse em ({args[0]}, {args[1]}).")),
        "arrastar": lambda: arrastar(*args[:4]),
        "rolar": lambda: rolar(args[0] if args else -3),
        "digitar": lambda: digitar(" ".join(args)),
        "tecla": lambda: tecla(args[0]),
        "elementos": lambda: elementos(args[0] if args else None),
        "textos": lambda: textos(args[0] if args else None),
        "apertar": lambda: apertar(args[0], args[1] if len(args) > 1 else None),
        "escrever": lambda: escrever(args[0], args[1], args[2] if len(args) > 2 else None),
    }
    if cmd not in acoes:
        sys.exit(__doc__)
    acoes[cmd]()


if __name__ == "__main__":
    main()
