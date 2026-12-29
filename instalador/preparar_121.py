"""Atualiza um palco protegido 1.2 para a edição 1.2.1 com Qwen optativo."""
import ast
import hashlib
import hmac
import marshal
import os
from pathlib import Path
import re
import runpy
import subprocess
import tempfile
import zipfile

BASE = Path(os.environ["LOCALAPPDATA"]) / "jarvis-build"
PALCO = BASE / "protegido-1.2.1"
ORIGEM = BASE / "central-1.1-20261229-015742/palco"
FERRAMENTA = BASE / "protecao-ferramentas/node_modules/javascript-obfuscator"
RAIZ = Path(__file__).resolve().parent.parent


def trocar_funcoes(texto, trocas):
    linhas = texto.splitlines(keepends=True)
    for no in reversed(ast.parse(texto).body):
        if isinstance(no, ast.FunctionDef) and no.name in trocas:
            linhas[no.lineno-1:no.end_lineno] = [trocas[no.name] + "\n"]
    return "".join(linhas)


def servidor():
    texto = (ORIGEM / "server.py").read_text(encoding="utf-8-sig")
    # Mantém o cache breve de autenticação introduzido na 1.2.0.
    protegido = runpy.run_path(str(RAIZ / "instalador/proteger_120.py"))["somente_nuvem"](texto)
    arvore = ast.parse(protegido)
    cache = []
    for no in arvore.body:
        if isinstance(no, ast.FunctionDef) and no.name in ("_claude_logado_uma_vez", "claude_logado"):
            cache.append(ast.get_source_segment(protegido, no))
        elif isinstance(no, ast.Assign) and any(isinstance(t, ast.Name) and t.id in
                ("_estado_claude", "_trava_estado_claude") for t in no.targets):
            cache.append(ast.get_source_segment(protegido, no))
    # A ordem das atribuições e funções é preservada.
    cache = "\n\n".join(cache)
    texto = trocar_funcoes(texto, {
        "claude_logado": cache,
        "modelo_local_ok": '''def modelo_local_ok():
    try:
        dados = json.loads((ESTADO / "qwen-instalado.json").read_text(encoding="utf-8"))
        return dados.get("modelo") == MODELO_GRATIS and ollama_instalado()
    except (OSError, ValueError, AttributeError):
        return False''',
        "escolher_ia": '''def escolher_ia():
    return MODELO_GRATIS if CFG.get("ia") == "local" and modelo_local_ok() else ""''',
        "ia_atual": '''def ia_atual():
    if CFG["cerebro"] == "gratis":
        return "gratis"
    return "local" if CFG.get("ia") == "local" and modelo_local_ok() else "claude"''',
        "instalar_modelo_local": '''def instalar_modelo_local():
    """Só chamado após confirmação explícita na interface."""
    def ajustar(**kw):
        INSTALACAO_LOCAL.update(kw)
    try:
        if not ollama_instalado():
            ajustar(estado="baixando", passo="Baixando o instalador oficial do Ollama", erro="")
            with tempfile.TemporaryDirectory(prefix="jarvis-ollama-") as pasta:
                caminho = Path(pasta) / "OllamaSetup.exe"
                urllib.request.urlretrieve(OLLAMA_SETUP_URL, caminho)
                comando = "$s=Get-AuthenticodeSignature -LiteralPath $env:JARVIS_OLLAMA_SETUP; if($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notlike '*Ollama*'){exit 1}"
                assinatura = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", comando],
                    env={**os.environ, "JARVIS_OLLAMA_SETUP": str(caminho)}, timeout=45,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                if assinatura.returncode:
                    raise OSError("Não foi possível verificar a assinatura do instalador Ollama.")
                ajustar(estado="instalando", passo="Instalando o Ollama")
                subprocess.run([str(caminho), "/VERYSILENT", "/NORESTART", "/SUPPRESSMSGBOXES"], timeout=900,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), check=True)
            if not ollama_instalado():
                raise OSError("Ollama não encontrado após a instalação.")
        ajustar(estado="instalando", passo="Baixando Qwen 3.5 2B")
        ligar_ollama()
        subprocess.run([ollama_exe(), "pull", MODELO_GRATIS], timeout=3600,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), check=True)
        ESTADO.mkdir(parents=True, exist_ok=True)
        (ESTADO / "qwen-instalado.json").write_text(json.dumps({"modelo": MODELO_GRATIS}), encoding="utf-8")
        ajustar(estado="pronto", passo="Qwen instalado. Escolha-o em Desempenho.")
    except (OSError, subprocess.SubprocessError, ValueError) as erro:
        ajustar(estado="falhou", passo="", erro="Não consegui instalar. Confira a conexão e a assinatura do Ollama.")
        log({"evento": "modelo_local_falhou", "detalhe": repr(erro)[:200]})''',
    })
    texto = texto.replace('CFG["modelo_local"] = CFG.get("ia_fixa", "")', 'CFG["modelo_local"] = MODELO_GRATIS')
    texto = texto.replace('"instalado": ollama_instalado(), "ativo": modelo_local_ok()',
                          '"instalado": modelo_local_ok(), "ativo": modelo_local_ok()')
    ast.parse(texto)
    return texto


def main():
    import sys
    from protecao import _CHAVE, _MAPA
    sys.path.insert(0, str(RAIZ / "instalador"))
    selar = runpy.run_path(str(RAIZ / "instalador/proteger_120.py"))["selar"]
    nomes = {Path(n).stem for n in _MAPA.values()}
    def compilar(texto, nome):
        padrao = r'(?<![\w.-])([A-Za-z_][\w-]*)\.py\b'
        texto = re.sub(padrao, lambda m: m[1] + ".pyc" if m[1] in nomes else m[0], texto)
        return selar(_CHAVE, marshal.dumps(compile(texto, nome, "exec", optimize=1)))
    entradas = {}
    for nome, texto in (("server.py", servidor()), ("gratis.py", (ORIGEM / "gratis.py").read_text(encoding="utf-8-sig"))):
        entradas[hmac.new(_CHAVE, nome.encode(), "sha256").hexdigest()] = compilar(texto, nome)
    ps = (RAIZ / "atualizar.ps1").read_text(encoding="utf-8-sig")
    abrir = r'''function Abrir-Jarvis {
    $python = Join-Path $RaizApp 'runtime\pythonw.exe'
    $app = Join-Path $RaizApp 'app_janela.pyc'
    if (-not (Test-Path -LiteralPath $app)) { $app = Join-Path $RaizApp 'app_janela.py' }
    if (-not (Test-Path -LiteralPath $python) -or -not (Test-Path -LiteralPath $app)) { return }
    $aberto = Get-CimInstance Win32_Process -Filter "Name = 'pythonw.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($app, [StringComparison]::OrdinalIgnoreCase) -ge 0 }
    if (-not $aberto) { Start-Process -FilePath $python -ArgumentList ('"' + $app + '"') -WorkingDirectory $RaizApp }
}'''
    ps, n = re.subn(r"(?s)function Abrir-Jarvis \{.*?\n\}(?=\nfunction Falhou)", lambda _: abrir, ps)
    if n != 1:
        raise ValueError("Não encontrei a função de abertura do atualizador.")
    entradas["recurso"] = selar(_CHAVE, ps.encode("utf-8-sig"))
    arquivo = PALCO / ".dados/modulos.bin"
    temp = arquivo.with_suffix(".novo")
    with zipfile.ZipFile(arquivo) as a, zipfile.ZipFile(temp, "w", zipfile.ZIP_STORED) as b:
        for n in a.namelist():
            b.writestr(n, entradas.get(n) or a.read(n))
    temp.replace(arquivo)
    with tempfile.TemporaryDirectory(prefix="jarvis-web-121-") as tmp:
        tmp = Path(tmp)
        inicio = (ORIGEM / "web/inicio.js").read_text(encoding="utf-8-sig")
        inicio = inicio.replace('local: ["Modelo local", "Conversar sem internet (opcional)"',
                                'local: ["Modelo local", "Qwen 3.5 opcional"')
        inicio = inicio.replace("window.abrirInicio = async () =>", "window.abrirInicio = async (destino) =>")
        inicio = inicio.replace("ETAPAS = montarEtapas(cliente);",
                                'ETAPAS = montarEtapas(cliente);\n    if (destino === "local") etapa = Math.max(0, ETAPAS.findIndex(e => e[0] === "Modelo local"));')
        central = (ORIGEM / "web/central-cliente.js").read_text(encoding="utf-8-sig")
        central = central.replace('["Configuração guiada","Cadastrar voz e configurar IA local","✦"]',
            '["Configuração guiada","Cadastrar voz e configurar Claude ou Gemini","✦"],\n      ["Qwen opcional","Baixar e configurar IA local","↓"]')
        central = central.replace('if(nome==="Configuração guiada")window.abrirInicio?.();',
            'if(nome==="Qwen opcional")window.abrirInicio?.("local");\n          else if(nome==="Configuração guiada")window.abrirInicio?.();')
        for nome, texto in (("inicio.js", inicio), ("central-cliente.js", central)):
            (tmp / nome).write_text(texto, encoding="utf-8")
        subprocess.run([str(PALCO / "runtime/node.exe"), str(RAIZ / "instalador/ofuscar_selecionados_121.cjs"),
                        str(tmp), str(FERRAMENTA)], check=True)
        for nome in ("inicio.js", "central-cliente.js"):
            (PALCO / "web" / nome).write_bytes((tmp / nome).read_bytes())
    (PALCO / "VERSAO.txt").write_text("1.2.1", encoding="utf-8")
    print("Edição 1.2.1 preparada.")


if __name__ == "__main__":
    main()
