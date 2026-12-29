"""Prepara JARVIS 1.3.0 a partir do último pacote protegido."""
import hashlib,hmac,marshal,os,re,runpy,shutil,subprocess,sys,zipfile,py_compile
from pathlib import Path
R=Path(__file__).resolve().parent.parent
B=Path(os.environ["LOCALAPPDATA"])/"jarvis-build"
P=B/"protegido-1.3.0"

def main():
    if "--copiar" in sys.argv:
        shutil.copytree(B/"protegido-1.2.4",P)
        return
    sys.path.insert(0,str(P))
    import protecao
    from instalador import preparar_121
    preparar_121.ORIGEM=R
    funcs=runpy.run_path(str(R/"instalador/proteger_120.py"))
    chave=protecao._CHAVE
    mapa=dict(protecao._MAPA)
    novos={"mcp_jarvis":"mcp_jarvis.py","mcp_http":"mcp_http.py","atalhos.conectores":"atalhos/conectores.py"}
    mapa.update(novos)
    nomes={Path(n).stem for n in mapa.values()}
    def transformar(s):
        return re.sub(r'(?<![\w.-])([A-Za-z_][\w-]*)\.py\b',lambda m:m[1]+".pyc" if m[1] in nomes else m[0],s)
    entradas={}
    fontes={"server.py":preparar_121.servidor()}
    for nome in ("instantaneo.py","gratis.py","atualizacoes.py","mcp_jarvis.py","mcp_http.py","atalhos/conectores.py","hooks/trava.py"):
        s=(R/nome).read_text(encoding="utf-8-sig")
        if nome=="gratis.py":
            s=s.split("\nOLLAMA = ",1)[0]+"\n"
        if nome=="atualizacoes.py":
            s=s.replace('shutil.copy2(raiz / "atualizar.ps1", helper)',
                        'from protecao import abrir_recurso\n                helper.write_bytes(abrir_recurso("atualizar.ps1"))')
        fontes[nome]=s
    for nome,s in fontes.items():
        ident=hmac.new(chave,nome.encode(),"sha256").hexdigest()
        entradas[ident]=funcs["selar"](chave,marshal.dumps(compile(transformar(s),nome,"exec",optimize=1)))
    ps=(R/"atualizar.ps1").read_text(encoding="utf-8-sig")
    ps=ps[:ps.index("function Abrir-Jarvis")]+(R/"instalador/atualizador_123_trecho.ps1").read_text(encoding="utf-8-sig")
    entradas["recurso"]=funcs["selar"](chave,ps.encode("utf-8-sig"))
    arq=P/".dados/modulos.bin";tmp=arq.with_suffix(".novo")
    with zipfile.ZipFile(arq) as a,zipfile.ZipFile(tmp,"w",zipfile.ZIP_STORED) as b:
        for n in a.namelist():b.writestr(n,entradas.pop(n,None) or a.read(n))
        for n,d in entradas.items():b.writestr(n,d)
    tmp.replace(arq)
    template=(R/"instalador/carregador_120.txt").read_text(encoding="utf-8")
    template=template.replace("__CHAVE__",repr(chave.hex())).replace("__MAPA__",repr(mapa))
    funcs["gravar_pyc"](P/"protecao.pyc",template,"protecao.py")
    for mod,rel in novos.items():
        nivel=len(Path(rel).parts)-1
        base=f"Path(__file__).resolve().parents[{nivel}]" if nivel else "Path(__file__).resolve().parent"
        stub="from pathlib import Path\nimport sys\nraiz = "+base+"\nsys.path.insert(0,str(raiz))\nfrom protecao import iniciar\niniciar("+repr(mod)+")\n"
        funcs["gravar_pyc"]((P/rel).with_suffix(".pyc"),stub,rel)
    py_compile.compile(str(R/"instalador/aplicar_incremental.py"),cfile=str(P/"aplicar_incremental.pyc"),dfile="aplicar_incremental.py",doraise=True)
    py_compile.compile(str(R/"instalador/baixar_atualizacao.py"),cfile=str(P/"baixar_atualizacao.pyc"),dfile="baixar_atualizacao.py",doraise=True)
    ferramenta=B/"protecao-ferramentas/node_modules/javascript-obfuscator"
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp)
        (tmp/"conexoes.js").write_bytes((R/"web/conexoes.js").read_bytes())
        for nome in ("inicio.js", "central-cliente.js"):
            shutil.copyfile(P/"web"/nome, tmp/nome)
        subprocess.run([str(P/"runtime/node.exe"),str(R/"instalador/ofuscar_selecionados_121.cjs"),str(tmp),str(ferramenta)],check=True)
        shutil.copyfile(tmp/"conexoes.js",P/"web/conexoes.js")
    (P/"VERSAO.txt").write_text("1.3.0",encoding="utf-8")
    print("Pronto",P)

if __name__=="__main__":main()
