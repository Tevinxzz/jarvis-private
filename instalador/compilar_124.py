"""Compila o MSI 1.2.4 com requisitos incluídos."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from instalador import construir as c

def gerar(versao):
    xml=c.gerar_wxs(versao,protegido=True)
    ident="f"+hashlib.sha1(b"runtime/python.exe").hexdigest()[:30]
    acao=('<CustomAction Id="PrepararRequisitos" FileKey="'+ident+'" '
          'ExeCommand="&quot;[INSTALLDIR]preparar_runtime.pyc&quot;" '
          'Execute="deferred" Impersonate="yes" Return="check"/>')
    xml=xml.replace("<InstallExecuteSequence>",acao+'<InstallExecuteSequence><Custom Action="PrepararRequisitos" After="InstallFiles">NOT REMOVE="ALL"</Custom>',1)
    return xml.replace('CompressionLevel="high"','CompressionLevel="low"')

if __name__=="__main__":
    c.PALCO=c.OBRA/"protegido-1.2.4"
    obra=c.OBRA/"msi-1.2.4-rebuild";obra.mkdir(exist_ok=False)
    temp=obra/"temporarios";temp.mkdir()
    os.environ["WIX_TEMP"]=str(temp)
    fonte=obra/"jarvis.wxs";obj=obra/"jarvis.wixobj"
    fonte.write_text(gerar("1.2.4"),encoding="utf-8")
    subprocess.run([str(c.OBRA/"wix/candle.exe"),"-nologo","-arch","x64","-o",str(obj),str(fonte)],check=True)
    destino=c.RAIZ/"instalador/JARVIS-1.2.4.msi"
    if destino.exists():raise SystemExit("Destino já existe")
    subprocess.run([str(c.OBRA/"wix/light.exe"),"-nologo","-sval","-spdb","-ct","2","-o",str(destino),str(obj)],check=True)
    print("MSI:",destino)


