"""Prepara uma cópia de distribuição protegida. Não altera o projeto pessoal.

Uso: python instalador/proteger_120.py --origem PALCO_110 --destino PALCO_NOVO
O destino deve ser uma pasta nova. Execute no Windows x64.
"""
import argparse
import ast
import hashlib
import hmac
import importlib.util
import json
import marshal
import os
from pathlib import Path
import py_compile
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import zipfile


def somente_nuvem(texto):
    """Retira da edição entregue o diálogo por Ollama e seus endpoints."""
    linhas = texto.splitlines(keepends=True)
    arvore = ast.parse(texto)
    rem = {"ollama_exe", "ollama_instalado", "modelo_local_ok", "instalar_modelo_local",
           "escolher_ia", "ligar_ollama", "ia_atual", "usar_ia", "falta_para", "estado_ia", "criar_sessao"}
    novos = {
        "ia_atual": 'return "gratis" if CFG["cerebro"] == "gratis" else "claude"',
        "usar_ia": 'CFG["cerebro"] = "gratis" if nome == "gratis" else "claude"\n'
                   'CFG["ia"] = "claude"\nCFG["ia_local"] = CFG["ia_fixa"] = ""',
        "falta_para": 'if nome == "claude" and not claude_logado():\n'
                      '    return "Instale o Claude Code e faça o login."\n'
                      'if nome == "gratis" and not CFG["gemini_key"]:\n'
                      '    return "Configure a chave da API Gemini."\nreturn ""',
        "estado_ia": 'return {"atual": ia_atual(), "cliente": True, "opcoes": '
                     '[{"id": i, "nome": n, "falta": falta_para(i)} for i, n in ROTULOS_IA.items()]}',
        "criar_sessao": 'if CFG["cerebro"] == "gratis":\n'
                        '    return gratis.SessaoGratis(CFG["gemini_key"], lambda: persona() + perfil.texto(), '
                        'TurnoClaude, LEMBRETE, lambda nome: EVENTOS.emitir({"tipo": "ferramenta", '
                        '"rotulo": nome.replace("_", " ").capitalize()}))\nreturn SessaoClaude()',
    }
    mudancas = []
    for no in arvore.body:
        if isinstance(no, ast.FunctionDef) and no.name == "claude_logado":
            original = "\n".join(linhas[no.lineno - 1:no.end_lineno]).replace(
                "def claude_logado():", "def _claude_logado_uma_vez():", 1)
            cache = """
_estado_claude = (False, 0.0)
_trava_estado_claude = threading.Lock()

def claude_logado():
    global _estado_claude
    with _trava_estado_claude:
        valor, quando = _estado_claude
        if time.monotonic() - quando < 10:
            return valor
        valor = _claude_logado_uma_vez()
        _estado_claude = (valor, time.monotonic())
        return valor
"""
            mudancas.append((no.lineno - 1, no.end_lineno, original + "\n" + cache))
        elif isinstance(no, (ast.FunctionDef, ast.AsyncFunctionDef)) and no.name in rem:
            corpo = novos.get(no.name)
            troca = ("def " + no.name + ("(nome)" if no.name in ("usar_ia", "falta_para") else "()")
                     + ":\n" + "\n".join("    " + l for l in corpo.splitlines()) + "\n") if corpo else ""
            mudancas.append((no.lineno - 1, no.end_lineno, troca))
        elif isinstance(no, ast.Assign):
            trecho = ast.get_source_segment(texto, no) or ""
            if re.match(r"(MODELO_GRATIS|OLLAMA_SETUP_URL|INSTALACAO_LOCAL|PERSONA_LOCAL)\s*=", trecho) or trecho.startswith('CFG["modelo_local"]'):
                mudancas.append((no.lineno - 1, no.end_lineno, ""))
    for no in ast.walk(arvore):
        if isinstance(no, ast.If) and "/api/modelo-local" in ast.unparse(no.test):
            mudancas.append((no.lineno - 1, no.end_lineno, ""))
    for a, b, troca in sorted(mudancas, reverse=True):
        linhas[a:b] = [troca] if troca else []
    texto = "".join(linhas)
    texto = texto.replace('"local": "Grátis neste PC (Ollama)"', '') .replace(', }', '}')
    texto = re.sub(r'        CFG\["ia_local"\] = escolher_ia\(\)\n', '        CFG["ia_local"] = ""\n', texto)
    texto = re.sub(r'        if CFG.get\("ia_local"\):  # JARVIS_IA_LOCAL=.*\n'
                   r'            ligar_ollama\(\)\n            env.update\(.*\n', '', texto)
    texto = texto.replace('PERSONA_LOCAL if CFG.get("ia_local") else persona()', 'persona()')
    texto = texto.replace('if CFG.get("ia_local") or CFG["modelo"]:', 'if CFG["modelo"]:')
    texto = texto.replace('CFG.get("ia_local") or CFG["modelo"]]', 'CFG["modelo"]]')
    texto = texto.replace('if self.path in ("/api/modelo-local/instalar", "/api/voz-cliente/amostra", "/api/voz-cliente/concluir"):',
                          'if self.path in ("/api/voz-cliente/amostra", "/api/voz-cliente/concluir"):')
    ast.parse(texto)
    return texto


def selar(chave, dados):
    nonce = os.urandom(16)
    fluxo = b"".join(hmac.digest(chave, b"stream" + nonce + n.to_bytes(8, "big"), "sha256")
                     for n in range((len(dados) + 31) // 32))
    cifra = bytes(a ^ b for a, b in zip(dados, fluxo))
    return nonce + hmac.digest(chave, b"tag" + nonce + cifra, "sha256") + cifra


def gravar_pyc(destino, codigo, nome):
    obj = compile(codigo, nome, "exec", optimize=1)
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(importlib.util.MAGIC_NUMBER + struct.pack("<III", 0, 0, 0) + marshal.dumps(obj))


def interno(raiz):
    chave = os.urandom(32)
    fontes = list(raiz.glob("*.py")) + list((raiz / "atalhos").glob("*.py")) + list((raiz / "hooks").glob("*.py"))
    nomes = {p.stem for p in fontes}
    mapa = {}
    for p in fontes:
        rel = p.relative_to(raiz)
        modulo = ".".join(rel.with_suffix("").parts)
        mapa[modulo] = rel.as_posix()
    dados = raiz / ".dados"
    dados.mkdir(exist_ok=True)
    with zipfile.ZipFile(dados / "modulos.bin", "w", zipfile.ZIP_STORED) as z:
        for p in fontes:
            rel = p.relative_to(raiz).as_posix()
            texto = p.read_text(encoding="utf-8-sig")
            if rel == "server.py":
                texto = somente_nuvem(texto)
            if rel == "gratis.py":
                texto = texto.split('\nOLLAMA = ', 1)[0] + "\n"
            if rel == "atualizacoes.py":
                anterior = 'shutil.copy2(raiz / "atualizar.ps1", helper)'
                if anterior not in texto:
                    raise ValueError("Atualizador mudou. Revise a proteção.")
                texto = texto.replace(anterior, 'from protecao import abrir_recurso\n                helper.write_bytes(abrir_recurso("atualizar.ps1"))')
            # Os processos filhos passam a abrir os pequenos lançadores .pyc.
            padrao = r'(?<![\w.-])([A-Za-z_][\w-]*)\.py\b'
            texto = re.sub(padrao, lambda m: m[1] + ".pyc" if m[1] in nomes else m[0], texto)
            codigo = marshal.dumps(compile(texto, rel, "exec", optimize=1))
            entrada = hmac.new(chave, rel.encode(), "sha256").hexdigest()
            z.writestr(entrada, selar(chave, codigo))
            p.unlink()
        z.writestr("recurso", selar(chave, (raiz / "atualizar.ps1").read_bytes()))
    modelo = (Path(__file__).with_name("carregador_120.txt")).read_text(encoding="utf-8")
    modelo = modelo.replace("__CHAVE__", repr(chave.hex())).replace("__MAPA__", repr(mapa))
    gravar_pyc(raiz / "protecao.pyc", modelo, "protecao.py")
    for modulo, rel in mapa.items():
        nivel = len(Path(rel).parts) - 1
        base = f"Path(__file__).resolve().parents[{nivel}]" if nivel else "Path(__file__).resolve().parent"
        stub = ("from pathlib import Path\nimport sys\nraiz = " + base +
                "\nsys.path.insert(0, str(raiz))\nfrom protecao import iniciar\niniciar(" + repr(modulo) + ")\n")
        gravar_pyc((raiz / rel).with_suffix(".pyc"), stub, rel)
    for nome in ("atualizar.ps1", "instalar.ps1", "abrir-jarvis.ps1"):
        (raiz / nome).unlink(missing_ok=True)
    (raiz / "VERSAO.txt").write_text("1.2.0", encoding="utf-8")
    (raiz / "edicao-cliente.json").write_text('{"linha":"1.2","perfil":"protegido"}', encoding="utf-8")
    inicio = raiz / "web/inicio.js"
    js = inicio.read_text(encoding="utf-8-sig")
    a = js.index('    local: ["Modelo local"')
    b = js.index('\n  };', a)
    js = js[:a] + js[b:]
    js = js.replace("DO_CLIENTE.voz, DO_CLIENTE.local,", "DO_CLIENTE.voz,")
    inicio.write_text(js, encoding="utf-8")
    central = raiz / "web/central-cliente.js"
    central.write_text(central.read_text(encoding="utf-8-sig").replace(
        "Cadastrar voz e configurar IA local", "Cadastrar voz e configurar Claude ou Gemini"), encoding="utf-8")
    # Bibliotecas Python também ficam apenas em bytecode.
    falhas = []
    for p in raiz.rglob("*.py"):
        try:
            py_compile.compile(str(p), cfile=str(p.with_suffix(".pyc")),
                               dfile=p.relative_to(raiz).as_posix(), doraise=True)
            p.unlink()
        except py_compile.PyCompileError as erro:
            falhas.append(str(p.relative_to(raiz)))
    if falhas:
        raise RuntimeError("Fontes de bibliotecas que não compilam: " + ", ".join(falhas[:30]))
    print("Módulos protegidos:", len(mapa), flush=True)


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--interno":
        return interno(Path(sys.argv[2]).resolve())
    p = argparse.ArgumentParser()
    p.add_argument("--origem", required=True, type=Path)
    p.add_argument("--destino", required=True, type=Path)
    args = p.parse_args()
    origem, destino = args.origem.resolve(), args.destino.resolve()
    if destino.exists() or origem == destino or origem in destino.parents:
        raise SystemExit("Escolha um destino novo fora da pasta de origem.")
    if not (origem / "runtime/python.exe").is_file():
        raise SystemExit("O palco de origem precisa conter o runtime Windows.")
    shutil.copytree(origem, destino, ignore=shutil.ignore_patterns("__pycache__", ".estado", ".env"))
    subprocess.run([str(destino / "runtime/python.exe"), str(Path(__file__).resolve()), "--interno", str(destino)], check=True)
    ferramenta = Path(os.environ["LOCALAPPDATA"]) / "jarvis-build/protecao-ferramentas/node_modules/javascript-obfuscator"
    if not ferramenta.is_dir():
        raise SystemExit("Instale javascript-obfuscator na pasta de ferramentas da compilação.")
    subprocess.run([str(destino / "runtime/node.exe"), str(Path(__file__).with_name("ofuscar_web_120.cjs")),
                    str(destino), str(ferramenta)], check=True)
    print("Palco protegido:", destino)


if __name__ == "__main__":
    main()
