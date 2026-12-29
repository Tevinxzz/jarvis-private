"""Acrescenta o Git privado ao palco 1.2.3."""
import hashlib,hmac,marshal,os,py_compile,re,runpy,sys,zipfile
from pathlib import Path
RAIZ=Path(__file__).resolve().parent.parent
P=Path(os.environ["LOCALAPPDATA"])/"jarvis-build/protegido-1.2.3"
sys.path.insert(0,str(P))
import protecao
selar=runpy.run_path(str(RAIZ/"instalador/proteger_120.py"))["selar"]
s=(RAIZ/"app_janela.py").read_text(encoding="utf-8-sig")
needle='    os.environ["PYTHONDONTWRITEBYTECODE"] = "1"'
assert s.count(needle)==1
bridge='''
    candidatos = [RAIZ / ".git-runtime", Path(os.environ.get("ProgramFiles", r"C:\\Program Files")) / "Git",
                  Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/Git"]
    git = shutil.which("git")
    if git:
        candidatos.append(Path(git).resolve().parent.parent)
    for pasta in candidatos:
        bash = pasta / "bin/bash.exe"
        if bash.is_file():
            os.environ["PATH"] = str(pasta / "cmd") + os.pathsep + os.environ["PATH"]
            os.environ["CLAUDE_CODE_GIT_BASH_PATH"] = str(bash)
            break
'''
s=s.replace(needle,needle+bridge,1)
nomes={Path(n).stem for n in protecao._MAPA.values()}
s=re.sub(r'(?<![\w.-])([A-Za-z_][\w-]*)\.py\b',lambda m:m[1]+".pyc" if m[1] in nomes else m[0],s)
key=hmac.new(protecao._CHAVE,b"app_janela.py","sha256").hexdigest()
valor=selar(protecao._CHAVE,marshal.dumps(compile(s,"app_janela.py","exec",optimize=1)))
arq=P/".dados/modulos.bin"
tmp=arq.with_suffix(".novo")
with zipfile.ZipFile(arq) as a,zipfile.ZipFile(tmp,"w",zipfile.ZIP_STORED) as b:
    assert key in a.namelist()
    for n in a.namelist(): b.writestr(n,valor if n==key else a.read(n))
tmp.replace(arq)
py_compile.compile(str(RAIZ/"instalador/preparar_runtime.py"),cfile=str(P/"preparar_runtime.pyc"),dfile="preparar_runtime.py",doraise=True)
print("Git privado configurado.")
