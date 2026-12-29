"""Ferramentas MCP HTTP configuradas pelo cliente para o modo Gemini."""
import json
from pathlib import Path
import urllib.request
import urllib.parse

RAIZ = Path(__file__).resolve().parent

class Cliente:
    def __init__(self, config):
        self.url = config["url"]
        partes = urllib.parse.urlsplit(self.url)
        if partes.scheme != "https" and not (partes.scheme == "http" and partes.hostname in ("localhost", "127.0.0.1")):
            raise ValueError("Use HTTPS ou localhost.")
        self.headers = dict(config.get("headers", {}))
        self.sessao = None

    def enviar(self, metodo, params=None, notificacao=False):
        corpo = {"jsonrpc": "2.0", "method": metodo, "params": params or {}}
        if not notificacao:
            corpo["id"] = 1
        headers = {**self.headers, "Content-Type": "application/json",
                   "Accept": "application/json, text/event-stream", "MCP-Protocol-Version": "2025-03-26"}
        if self.sessao:
            headers["Mcp-Session-Id"] = self.sessao
        req = urllib.request.Request(self.url, json.dumps(corpo).encode(), headers)
        with urllib.request.urlopen(req, timeout=30) as r:
            self.sessao = r.headers.get("Mcp-Session-Id", self.sessao)
            if notificacao:
                return {}
            if "text/event-stream" in r.headers.get("Content-Type", ""):
                for linha in r:
                    if linha.startswith(b"data:"):
                        dados = json.loads(linha[5:])
                        if dados.get("id") == 1:
                            break
                else:
                    raise ValueError("Resposta MCP incompleta.")
            else:
                dados = json.load(r)
        if "error" in dados:
            raise ValueError("O servidor MCP recusou a operação.")
        return dados["result"]

    def iniciar(self):
        self.enviar("initialize", {"protocolVersion": "2025-03-26", "capabilities": {},
                                    "clientInfo": {"name": "jarvis", "version": "1.0"}})
        self.enviar("notifications/initialized", notificacao=True)

def descobrir():
    try:
        config = json.loads((RAIZ / ".estado/mcp-http.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return [], {}
    declaracoes, rotas = [], {}
    for i, servidor in enumerate(config.get("servidores", [])[:20]):
        try:
            c = Cliente(servidor)
            c.iniciar()
            for ferramenta in c.enviar("tools/list").get("tools", [])[:100]:
                nome = "mcp_" + str(i) + "_" + str(len(rotas))
                esquema = ferramenta.get("inputSchema", {})
                if esquema.get("type") != "object":
                    continue
                declaracoes.append({"name": nome, "description": str(ferramenta.get("description") or ferramenta["name"])[:1000],
                                    "parametersJsonSchema": esquema})
                rotas[nome] = (c, ferramenta["name"])
        except (OSError, ValueError, KeyError, TypeError):
            continue
    return declaracoes, rotas

def chamar(rotas, nome, argumentos):
    c, ferramenta = rotas[nome]
    return json.dumps(c.enviar("tools/call", {"name": ferramenta, "arguments": argumentos}), ensure_ascii=False)[:12000]
