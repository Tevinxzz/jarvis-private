#!/usr/bin/env python3
"""Vigia de mensagens: o servidor do JARVIS liga este script, que fica com o WhatsApp Web
aberto escondido e olha as DMs do bot do Discord. Cada novidade sai numa linha JSON
{"aviso": "..."} que o servidor fala em voz alta. Ele só lê a lista de conversas
(não marca nada como lido). Também executa os pedidos do atalhos/whatsapp.py.
"""
import contextlib
import io
import json
import os
import re
import subprocess
import sys
import threading
import time
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "atalhos"))
sys.path.insert(0, str(RAIZ))
import whatsapp as w  # noqa: E402

ESTADO = RAIZ / ".estado"
saida = sys.__stdout__
INTERVALO = 300  # segundos entre cada olhada nas mensagens (cinco minutos)

LINHAS = """() => [...document.querySelectorAll('#pane-side [role="row"]')].map(l => ({
  nome: (l.querySelector('span[title]') || {}).title || '',
  texto: l.innerText.split('\\n').map(s => s.trim()).filter(Boolean),
  // o WhatsApp desenha os tiques como <svg><title>wds-ic-read</title> (lido, entregue, enviado, pendente)
  minha: [...l.querySelectorAll('svg > title')].some(t => /ic-(read|delivered|sent|check|done|pending|clock|schedule|msg-|phone-call-made|video-call-made)/i.test(t.textContent)),
  muda: [...l.querySelectorAll('[aria-label]')].some(e => /silenciad|muted/i.test(e.getAttribute('aria-label')))
}))"""


def limpar(texto):
    """Nada de link, código ou telefone em voz alta, nem a palavra que acorda o JARVIS."""
    texto = re.sub(r"https?://\S+|www\.\S+", "um link", texto)
    texto = re.sub(r"\d[\d .\-]{3,}\d", "um número", texto)
    texto = re.sub(r"(?i)\b(jarvis|jarbas|jervis)\b", "você", texto)
    return texto[:160]


def avisar(novas):
    if not novas:
        return
    with (ESTADO / "ultimas-msgs.txt").open("a", encoding="utf-8") as f:
        for onde, quem, texto in novas:
            f.write(f"{time.strftime('%H:%M')} | {onde} | {quem} | {texto}\n")
    if len(novas) > 3:
        quem = ", ".join(dict.fromkeys(q for _, q, _ in novas))
        frase = f"Senhor, chegaram {len(novas)} mensagens, de {quem}."
    else:
        frase = "Senhor, " + " ".join(f"{q} mandou no {o}: {limpar(t)}." for o, q, t in novas)
    print(json.dumps({"aviso": frase}), file=saida, flush=True)


class Fica:
    def close(self):
        pass


class WhatsApp:
    def __init__(self, p):
        self.p, self.ctx, self.pagina, self.vistas = p, None, None, None

    def pronto(self):
        if self.pagina is None or self.pagina.is_closed():
            self.ctx, self.pagina = w_carregar(self.p)
        return self.pagina

    def fechar_conversa(self):
        pg = self.pronto()
        for _ in range(2):
            pg.keyboard.press("Escape")
        pg.locator(w.BUSCA).first.fill("")
        pg.keyboard.press("Escape")

    def olhar(self):
        linhas = self.pronto().evaluate(LINHAS)
        primeira = self.vistas is None
        self.vistas = self.vistas or {}
        novas = []
        for l in linhas:
            t = l["texto"]
            hora = next((i for i, s in enumerate(t) if re.fullmatch(r"\d{1,2}:\d{2}", s)), None)
            if not l["nome"] or hora is None:
                continue
            resto = [s for s in t[hora + 1:] if not s.isdigit()]
            previa = " ".join(resto).replace(" : ", ": ")
            if not previa or re.search(r"(?i)digitando|gravando|typing", previa):
                continue
            chave = (t[hora], previa)
            if self.vistas.get(l["nome"]) != chave:
                self.vistas[l["nome"]] = chave
                if not primeira and not l["minha"] and not l["muda"]:
                    novas.append(("WhatsApp", l["nome"], previa))
        return novas


class Discord:
    def __init__(self):
        self.canais, self.ultimo = {}, {}
        try:
            import jarvis_dm
            self.dm = jarvis_dm
        except Exception:
            self.dm = None

    def olhar(self):
        novas = []
        if not self.dm:
            return novas
        req, base = self.dm.requests, "https://discord.com/api/v10"
        for nome, uid in self.dm.CONTATOS.items():
            try:
                if nome not in self.canais:
                    r = req.post(f"{base}/users/@me/channels", headers=self.dm.HEADERS, json={"recipient_id": uid}, timeout=10)
                    self.canais[nome] = r.json()["id"]
                params = {"limit": 5}
                if self.ultimo.get(nome):
                    params["after"] = self.ultimo[nome]
                r = req.get(f"{base}/channels/{self.canais[nome]}/messages", headers=self.dm.HEADERS, params=params, timeout=10)
                if r.status_code != 200:
                    continue
                msgs = sorted(r.json(), key=lambda m: int(m["id"]))
                primeira = nome not in self.ultimo
                self.ultimo[nome] = msgs[-1]["id"] if msgs else self.ultimo.get(nome)
                if not primeira:
                    novas += [("Discord", nome.title(), m.get("content") or "um anexo")
                              for m in msgs if not m["author"].get("bot")]
            except Exception:
                continue
        return novas


batida = {"quando": 0.0}


def pulsar():
    batida["quando"] = time.time()
    (ESTADO / "vigia.vivo").write_text(str(os.getpid()))


def atender(p, wa, fila):
    for pedido in sorted(fila.glob("*.req")):
        pulsar()
        if time.time() - pedido.stat().st_mtime > 60:  # pedido velho nunca é enviado atrasado
            pedido.unlink()
            continue
        argv = json.loads(pedido.read_text(encoding="utf-8"))
        pedido.unlink()
        texto, codigo, morreu = io.StringIO(), 0, False
        with contextlib.redirect_stdout(texto):
            try:
                wa.fechar_conversa()
                w.ESTADO_ENVIO["apertou_enter"] = False
                w.executar(p, argv)
            except SystemExit as fim:
                codigo = 1 if fim.code else 0
                if fim.code:
                    print(fim.code)
            except Exception as erro:
                codigo = 1
                print(f"Falhou: {str(erro).splitlines()[0]}")
                morreu = "has been closed" in str(erro)
        temp = pedido.with_suffix(".tmp")
        temp.write_text(json.dumps([codigo, texto.getvalue()]), encoding="utf-8")
        temp.replace(pedido.with_suffix(".res"))
        if morreu:  # já respondeu o pedido; agora reinicia com um navegador novo
            os._exit(1)
        with contextlib.suppress(Exception):
            wa.fechar_conversa()


def main():
    from playwright.sync_api import sync_playwright
    global w_carregar
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    fila = ESTADO / "fila-whats"
    fila.mkdir(parents=True, exist_ok=True)
    for velho in fila.iterdir():
        velho.unlink()

    def pai_morreu():  # o servidor fechou: sai junto
        sys.stdin.read()
        os._exit(0)
    threading.Thread(target=pai_morreu, daemon=True).start()

    def cao_de_guarda():  # o navegador às vezes congela: sai e o servidor liga o vigia de novo
        while True:
            time.sleep(5)
            if time.time() - batida["quando"] > 75:
                print("vigia travado: reiniciando", file=sys.stderr, flush=True)
                subprocess.run(["taskkill", "/PID", str(os.getpid()), "/T", "/F"], capture_output=True)
                os._exit(1)

    discord = Discord()
    with sync_playwright() as p:
        w_carregar = w.carregar
        wa, tem_whats = WhatsApp(p), w.PERFIL.is_dir()
        if tem_whats:
            try:
                wa.pronto()
                w.carregar = lambda _p: (Fica(), wa.pronto())  # pedidos usam a janela que já está aberta
                pulsar()
            except BaseException as erro:
                print(f"WhatsApp fora do vigia: {erro}", file=sys.stderr, flush=True)
                tem_whats = False
                marca = ESTADO / "whats-caiu"
                if not marca.exists() or time.time() - marca.stat().st_mtime > 1800:  # um aviso a cada 30 min
                    marca.write_text("1")
                    print(json.dumps({"aviso": "Senhor, o WhatsApp não abriu. Não estou vendo as mensagens."}),
                          file=saida, flush=True)
        t_whats = t_discord = 0.0
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        from baileys_fonte import Baileys
        zap = Baileys()
        batida["quando"] = time.time()
        threading.Thread(target=cao_de_guarda, daemon=True).start()
        while True:
            if tem_whats:
                pulsar()  # o pulso vem do próprio laço: se ele congelar, o whatsapp.py percebe
            batida["quando"] = time.time()
            try:
                zap.cuidar()
                novas = zap.novas()
                jogando = (ESTADO / "modo-jogo").exists()  # no modo jogo não olha mensagens
                if tem_whats:
                    atender(p, wa, fila)  # pedidos diretos (ler, mandar) continuam valendo
                    if not jogando and time.time() - t_whats > INTERVALO:
                        t_whats = time.time()
                        da_web = wa.olhar()  # lê sempre, pra não repetir tudo quando o Baileys cair
                        if not zap.conectado:
                            novas += da_web
                if not jogando and time.time() - t_discord > INTERVALO:
                    t_discord = time.time()
                    novas += discord.olhar()
                avisar(novas)
            except Exception as erro:
                print(f"vigia: {str(erro).splitlines()[0]}", file=sys.stderr, flush=True)
                if "has been closed" in str(erro):  # o navegador morreu: sai e o servidor liga o vigia de novo
                    os._exit(1)
                time.sleep(10)
            time.sleep(0.5)


if __name__ == "__main__":
    main()
