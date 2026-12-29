"""Gera o JARVIS-<versão>.msi (WiX 3.14, instala só para o usuário atual).

Uso:  python instalador\\construir.py 1.0.0
Espera em %LOCALAPPDATA%\\jarvis-build: wix\\ (binários do WiX 3.14) e py\\tools\\ (pacote NuGet "python" 3.12).
O que entra é a lista do empacotar.py, mais o Python, as bibliotecas e o Node.
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path
from xml.sax.saxutils import quoteattr

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))
import empacotar  # noqa: E402

OBRA = Path(os.environ["LOCALAPPDATA"]) / "jarvis-build"
PALCO = OBRA / "palco"
VOZ_LOCAL = "pt_BR-faber-medium"
CODIGO_DO_PRODUTO = "{7B1E3C52-9A0D-4E6B-9C3F-5D2A8E41B7C6}"  # UpgradeCode: nunca mudar
PROIBIDOS = {".env", ".estado", "jarvis_dm.py", "historico_dm.json", "persona.md", "sons", "sessao"}
AVISO = ("Seus dados (.env, .estado, persona e sessões) NÃO serão apagados. "
         "Para apagar, remova depois a pasta %LOCALAPPDATA%\\Programs\\JARVIS.")


def pip(destino, *pacotes):
    subprocess.run([str(OBRA / "py/tools/python.exe"), "-m", "pip", "install", "--quiet", "--only-binary=:all:", "--no-binary=proxy_tools",
                    "--no-warn-script-location", *(["--target", str(destino)] if destino else []), *pacotes], check=True)


def levar_voz_local():
    """Leva só a voz Faber do Piper e tira do vozes.json as que ficaram sem arquivo."""
    destino = PALCO / ".piper/vozes"
    destino.mkdir(parents=True)
    for nome in (f"{VOZ_LOCAL}.onnx", f"{VOZ_LOCAL}.onnx.json"):
        shutil.copy2(RAIZ / ".piper/vozes" / nome, destino / nome)
    filtrar_vozes()


def filtrar_vozes():
    arquivo = PALCO / "vozes.json"
    vozes = [v for v in json.loads(arquivo.read_text(encoding="utf-8"))
             if not v["id"].startswith("piper:") or v["id"].split(":", 1)[1].split("|")[0] == VOZ_LOCAL]
    arquivo.write_text(json.dumps(vozes, ensure_ascii=False, indent=2), encoding="utf-8")


def montar_palco(versao, dependencias=None):
    if dependencias:
        dependencias = Path(dependencias).resolve()
        if dependencias == PALCO.resolve() or PALCO.resolve() in dependencias.parents:
            raise ValueError("A pasta de dependências não pode ficar dentro do palco de saída.")
        for nome in ("runtime", ".piper", ".vozes", ".controle", ".whats", ".modelos-voz"):
            if not (dependencias / nome).is_dir():
                raise ValueError(f"Dependência ausente: {nome}")
    shutil.rmtree(PALCO, ignore_errors=True)
    PALCO.mkdir(parents=True)
    pacote = PALCO.parent / "jarvis-entrega.zip"
    empacotar.main(pacote)
    with zipfile.ZipFile(pacote) as z:
        for nome in z.namelist():
            rel = nome.removeprefix("jarvis/")
            if rel == "persona.md":  # vai como exemplo: a persona do cliente nunca é sobrescrita
                rel = "persona.example.md"
            destino = PALCO / rel
            destino.parent.mkdir(parents=True, exist_ok=True)
            destino.write_bytes(z.read(nome))
    if dependencias:
        for nome in ("runtime", ".piper", ".vozes", ".controle", ".whats"):
            shutil.copytree(dependencias / nome, PALCO / nome, ignore=shutil.ignore_patterns("__pycache__"))
        (PALCO / ".modelos-voz").mkdir(exist_ok=True)
        shutil.copy2(dependencias / ".modelos-voz/speaker.onnx", PALCO / ".modelos-voz/speaker.onnx")
        pip(PALCO / "runtime/Lib/site-packages", "sherpa-onnx", "sounddevice")  # reconhecimento da voz do cliente (1.0.15)
        filtrar_vozes()
        modulos = dependencias / ".baileys/node_modules"
        if modulos.is_dir():
            shutil.copytree(modulos, PALCO / ".baileys/node_modules")
        (PALCO / "VERSAO.txt").write_text(versao, encoding="utf-8")
        return
    shutil.copytree(OBRA / "py/tools", PALCO / "runtime", ignore=shutil.ignore_patterns("__pycache__"))
    pip(PALCO / "runtime/Lib/site-packages", "pywebview==6.2.1", "faster-whisper", "piper-tts", "sherpa-onnx", "sounddevice")
    (PALCO / ".modelos-voz").mkdir(parents=True, exist_ok=True)
    shutil.copy2(RAIZ / ".modelos-voz/speaker.onnx", PALCO / ".modelos-voz/speaker.onnx")  # reconhecimento da voz do cliente
    levar_voz_local()
    pip(PALCO / ".vozes/lib", "edge-tts")
    pip(PALCO / ".controle/lib", "uiautomation", "pycaw", "pillow")
    pip(PALCO / ".whats/lib", "playwright")
    node = shutil.which("node")
    if node:
        shutil.copy2(node, PALCO / "runtime/node.exe")
    modulos = RAIZ / ".baileys/node_modules"
    if modulos.is_dir():
        shutil.copytree(modulos, PALCO / ".baileys/node_modules")
    for lixo in list(PALCO.rglob("__pycache__")):
        shutil.rmtree(lixo, ignore_errors=True)
    (PALCO / "VERSAO.txt").write_text(versao, encoding="utf-8")  # o app_janela.py confere isso contra o site


def conferir():
    ruins = [p for p in PALCO.rglob("*") if p.relative_to(PALCO).parts[0] != "runtime"
             and "node_modules" not in p.parts and "lib" not in p.parts and p.name in PROIBIDOS]
    if ruins:
        sys.exit("Arquivo proibido no pacote: " + ", ".join(map(str, ruins)))


def gerar_wxs(versao, protegido=False):
    componentes = []

    def ident(prefixo, rel):
        return prefixo + hashlib.sha1(rel.encode()).hexdigest()[:30]

    def pasta(dir_):
        saida = []
        for item in sorted(dir_.iterdir()):
            rel = item.relative_to(PALCO).as_posix()
            if item.is_dir():
                saida.append(f'<Directory Id="{ident("d", rel)}" Name={quoteattr(item.name)}>{pasta(item)}</Directory>')
            else:
                componentes.append(ident("c", rel))
                saida.append(f'<Component Id="{ident("c", rel)}" Guid="*"><File Id="{ident("f", rel)}" '
                             f'Name={quoteattr(item.name)} Source={quoteattr(str(item))} KeyPath="yes"/></Component>')
        return "".join(saida)

    arvore = pasta(PALCO)
    entrada = "app_janela.pyc" if protegido else "app_janela.py"
    condicao_abrir = ("NOT REMOVE AND (UILevel &gt;= 3 OR WIX_UPGRADE_DETECTED)"
                      if protegido else "NOT REMOVE AND UILevel &gt;= 3")
    atalho = ('<Shortcut Id="{0}" Directory="{1}" Name="JARVIS" Target="[INSTALLDIR]runtime\\pythonw.exe" '
              'Arguments="&quot;[INSTALLDIR]' + entrada + '&quot;" WorkingDirectory="INSTALLDIR" Icon="jarvis.ico"/>')
    refs = "".join(f'<ComponentRef Id="{c}"/>' for c in componentes + ["atalhos"])
    script = f'MsgBox "{AVISO}", 64, "JARVIS"'
    return f"""<?xml version="1.0" encoding="utf-8"?>
<Wix xmlns="http://schemas.microsoft.com/wix/2006/wi">
<Product Id="*" Name="JARVIS" Language="1046" Codepage="1252" Version="{versao}" Manufacturer="JARVIS" UpgradeCode="{CODIGO_DO_PRODUTO}">
<Package InstallerVersion="500" Compressed="yes" InstallScope="perUser" InstallPrivileges="limited" Platform="x64"/>
<MajorUpgrade DowngradeErrorMessage="Já existe uma versão mais nova do JARVIS instalada."/>
<MediaTemplate EmbedCab="yes" CompressionLevel="high"/>
<Icon Id="jarvis.ico" SourceFile={quoteattr(str(RAIZ / "app/jarvis.ico"))}/>
<Property Id="ARPPRODUCTICON" Value="jarvis.ico"/>
<Directory Id="TARGETDIR" Name="SourceDir">
 <Directory Id="LocalAppDataFolder"><Directory Id="Programas" Name="Programs">
  <Directory Id="INSTALLDIR" Name="JARVIS">{arvore}</Directory></Directory></Directory>
 <Directory Id="ProgramMenuFolder"/><Directory Id="DesktopFolder"/>
</Directory>
<DirectoryRef Id="INSTALLDIR"><Component Id="atalhos" Guid="*">
 <RegistryValue Root="HKCU" Key="Software\\JARVIS" Name="instalado" Type="integer" Value="1" KeyPath="yes"/>
 {atalho.format("menu", "ProgramMenuFolder")}{atalho.format("mesa", "DesktopFolder")}
</Component></DirectoryRef>
<Feature Id="Tudo" Level="1">{refs}</Feature>
<CustomAction Id="AvisoDados" Script="vbscript" Return="ignore"><![CDATA[{script}]]></CustomAction>
<CustomAction Id="AbrirJarvis" Directory="INSTALLDIR" ExeCommand="&quot;[INSTALLDIR]runtime\\pythonw.exe&quot; &quot;[INSTALLDIR]{entrada}&quot;" Return="asyncNoWait"/>
<InstallExecuteSequence><Custom Action="AvisoDados" Before="InstallInitialize">REMOVE="ALL" AND NOT UPGRADINGPRODUCTCODE AND UILevel &gt;= 3</Custom>
<Custom Action="AbrirJarvis" After="InstallFinalize">{condicao_abrir}</Custom></InstallExecuteSequence>
</Product></Wix>"""


def main():
    versao = sys.argv[1] if len(sys.argv) > 1 else "1.0.0"
    dependencias = None
    if "--dependencias-de" in sys.argv:
        posicao = sys.argv.index("--dependencias-de")
        if posicao + 1 >= len(sys.argv):
            raise SystemExit("Informe a pasta de dependências após --dependencias-de.")
        dependencias = Path(sys.argv[posicao + 1])
    if "--reusar" not in sys.argv:
        montar_palco(versao, dependencias)
    else:
        (PALCO / "VERSAO.txt").write_text(versao, encoding="utf-8")
    conferir()
    fonte, obj = OBRA / "jarvis.wxs", OBRA / "jarvis.wixobj"
    msi = RAIZ / "instalador" / f"JARVIS-{versao}.msi"
    fonte.write_text(gerar_wxs(versao), encoding="utf-8")
    subprocess.run([str(OBRA / "wix/candle.exe"), "-nologo", "-arch", "x64", "-o", str(obj), str(fonte)], check=True)
    subprocess.run([str(OBRA / "wix/light.exe"), "-nologo", "-sval", "-spdb", "-o", str(msi), str(obj)], check=True)
    print(f"MSI: {msi} ({msi.stat().st_size // 1048576} MB)")


if __name__ == "__main__":
    main()
