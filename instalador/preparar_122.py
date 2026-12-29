"""Prepara a correção do centro animado a partir da edição protegida 1.2.1."""
import os
from pathlib import Path
import shutil

BASE = Path(os.environ["LOCALAPPDATA"]) / "jarvis-build"
ORIGEM = BASE / "protegido-1.2.1"
DESTINO = BASE / "protegido-1.2.2"
PONTE = """<script>/* Preferencias compartilhadas com o HUD */
(function(){
 const prefs={economia:false,leve:false};
 function atualizar(){try{const v=JSON.parse(localStorage.getItem('jarvis.solar')||'{}');prefs.economia=!!v.economia;prefs.leve=!!v.leve;}catch(e){}}
 atualizar();window.solarPrefs=prefs;window.addEventListener('storage',atualizar);window.setInterval(atualizar,2000);
})();
</script>
"""

def main():
    if DESTINO.exists():
        raise SystemExit("O palco 1.2.2 já existe.")
    shutil.copytree(ORIGEM, DESTINO)
    pagina = DESTINO / "web/index.html"
    html = pagina.read_text(encoding="utf-8")
    assert html.count("</head>") == 1 and "window.solarPrefs=" not in html
    pagina.write_text(html.replace("</head>", PONTE + "</head>", 1), encoding="utf-8")
    (DESTINO / "VERSAO.txt").write_text("1.2.2", encoding="utf-8")
    print(DESTINO)

if __name__ == "__main__":
    main()
