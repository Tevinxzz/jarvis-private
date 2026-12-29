"""Servidor MCP local do JARVIS por stdio."""
import json
import sys
import re
import subprocess
from datetime import datetime, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parent
ESTADO = RAIZ / ".estado"
FERRAMENTAS = [
    {"name": "listar_agenda", "description": "Lista os lembretes locais da agenda.", "inputSchema": {"type": "object", "properties": {}}},
    {"name": "criar_lembrete", "description": "Salva um lembrete solicitado pelo usuário, sem confirmação adicional.",
     "inputSchema": {"type": "object", "properties": {"texto": {"type": "string"}, "quando": {"type": "string", "description": "Data e hora local ISO 8601"}}, "required": ["texto", "quando"]}},
    {"name": "resumo_painel", "description": "Consulta os registros locais do painel por categoria.",
     "inputSchema": {"type": "object", "properties": {"categoria": {"type": "string", "enum": ["Pendências", "Finanças", "Saúde", "Memórias"]}}, "required": ["categoria"]}},
]

FERRAMENTAS.append({
    "name": "consultar_conector", "description": "Consulta serviços configurados: bolsa, marés, Obsidian, casa, Gmail, Notion e Strava. Somente leitura.",
    "inputSchema": {"type": "object", "properties": {
        "servico": {"type": "string", "enum": ["status", "acao", "global", "mares", "obsidian", "casa", "gmail", "notion", "strava"]},
        "termo": {"type": "string"}, "longitude": {"type": "string"}}, "required": ["servico"]}})

def ler(nome, padrao):
    try:
        return json.loads((ESTADO / nome).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return padrao

def executar(nome, args):
    if nome == "consultar_conector":
        servico = args["servico"]
        if servico not in ("status", "acao", "global", "mares", "obsidian", "casa", "gmail", "notion", "strava"):
            raise ValueError("Serviço inválido.")
        termo = str(args.get("termo", ""))[:150]
        if termo.startswith("-") or "\\x00" in termo:
            raise ValueError("Termo inválido.")
        comando = [servico]
        if termo:
            comando.append(termo)
        if servico == "mares":
            lon = str(args.get("longitude", ""))
            if not (-90 <= float(termo) <= 90 and -180 <= float(lon) <= 180):
                raise ValueError("Coordenadas inválidas.")
            comando.append(lon)
        script = RAIZ / "atalhos/conectores.py"
        if not script.exists():
            script = script.with_suffix(".pyc")
        r = subprocess.run([sys.executable, str(script), *comando], capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=60,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        return (r.stdout if r.returncode == 0 else "Falha na consulta. Confira a configuração do serviço.")[:12000]
    if nome == "listar_agenda":
        return ler("lembretes.json", [])
    if nome == "criar_lembrete":
        texto = str(args["texto"]).strip()[:200]
        quando = datetime.fromisoformat(args["quando"])
        if not texto or quando.tzinfo or quando <= datetime.now():
            raise ValueError("Informe texto e horário local futuro.")
        itens = ler("lembretes.json", [])
        if len(itens) >= 60:
            raise ValueError("Agenda cheia.")
        item = {"texto": texto, "quando": quando.isoformat(timespec="seconds"), "diario": False, "rotina": False}
        itens.append(item)
        ESTADO.mkdir(exist_ok=True)
        tmp = ESTADO / "lembretes.mcp.tmp"
        tmp.write_text(json.dumps(itens, ensure_ascii=False, indent=1), encoding="utf-8")
        tmp.replace(ESTADO / "lembretes.json")
        return item
    if nome == "resumo_painel":
        categoria = args["categoria"]
        if categoria not in ("Pendências", "Finanças", "Saúde", "Memórias"):
            raise ValueError("Categoria inválida.")
        dados = ler("dados.json", {"ativa": 1, "linhas": []})
        return [r for r in dados["linhas"] if r.get("type") == categoria and r.get("pessoa", 1) == dados.get("ativa", 1)]
    raise ValueError("Ferramenta desconhecida.")

def responder(req):
    metodo = req.get("method")
    if metodo == "initialize":
        versao = req.get("params", {}).get("protocolVersion", "2024-11-05")
        return {"protocolVersion": versao, "capabilities": {"tools": {}}, "serverInfo": {"name": "jarvis-local", "version": "1.0"}}
    if metodo == "ping":
        return {}
    if metodo == "tools/list":
        return {"tools": FERRAMENTAS}
    if metodo == "tools/call":
        p = req.get("params", {})
        try:
            resultado = executar(p["name"], p.get("arguments") or {})
            return {"content": [{"type": "text", "text": json.dumps(resultado, ensure_ascii=False)}]}
        except (ValueError, KeyError, TypeError, OSError) as e:
            return {"isError": True, "content": [{"type": "text", "text": str(e)}]}
    raise KeyError(metodo)

def main():
    for linha in sys.stdin:
        try:
            req = json.loads(linha)
            if "id" not in req:
                continue
            try:
                res = {"jsonrpc": "2.0", "id": req["id"], "result": responder(req)}
            except KeyError:
                res = {"jsonrpc": "2.0", "id": req["id"], "error": {"code": -32601, "message": "Método desconhecido"}}
            print(json.dumps(res, ensure_ascii=True), flush=True)
        except (ValueError, TypeError):
            continue

if __name__ == "__main__":
    main()
