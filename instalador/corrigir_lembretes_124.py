"""Corrige importações dos lembretes no palco protegido."""
import hmac,marshal,os,re,runpy,sys,zipfile
from pathlib import Path
raiz=Path(__file__).resolve().parent.parent
base=Path(os.environ['LOCALAPPDATA'])/'jarvis-build'
p=base/'protegido-1.2.3'
novo=base/'protegido-1.2.4'
if p.exists() and not novo.exists():
    p.rename(novo)
assert novo.is_dir()
sys.path.insert(0,str(novo))
import protecao
selar=runpy.run_path(str(raiz/'instalador/proteger_120.py'))['selar']
mapa=protecao._MAPA
template=(raiz/'instalador/carregador_120.txt').read_text(encoding='utf-8')
template=template.replace('__CHAVE__',repr(protecao._CHAVE.hex())).replace('__MAPA__',repr(mapa))
runpy.run_path(str(raiz/'instalador/proteger_120.py'))['gravar_pyc'](novo/'protecao.pyc',template,'protecao.py')
s=(raiz/'instantaneo.py').read_text(encoding='utf-8-sig')
nomes={Path(n).stem for n in mapa.values()}
s=re.sub(r'(?<![\w.-])([A-Za-z_][\w-]*)\.py\b',lambda m:m[1]+'.pyc' if m[1] in nomes else m[0],s)
key=hmac.new(protecao._CHAVE,b'instantaneo.py','sha256').hexdigest()
valor=selar(protecao._CHAVE,marshal.dumps(compile(s,'instantaneo.py','exec',optimize=1)))
arq=novo/'.dados/modulos.bin';tmp=arq.with_suffix('.novo')
with zipfile.ZipFile(arq) as a,zipfile.ZipFile(tmp,'w',zipfile.ZIP_STORED) as b:
 assert key in a.namelist()
 for n in a.namelist():b.writestr(n,valor if n==key else a.read(n))
tmp.replace(arq)
(novo/'VERSAO.txt').write_text('1.2.4',encoding='utf-8')
print('Palco corrigido:',novo)
