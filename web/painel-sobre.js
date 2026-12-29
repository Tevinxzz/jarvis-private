// O Painel abre por cima, sem trocar de página: assim a escuta do "Jarvis" continua ligada.
// Fica na frente mesmo enquanto ele pensa ou fala: as telas de resposta passam por baixo.
(() => {
  let quadro = null;
  window.abrirPainel = (aba) => {
    if (!quadro) {
      quadro = document.createElement("iframe");
      quadro.allow = "camera; microphone; autoplay";
      quadro.title = "Painel do JARVIS";
      quadro.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:200;background:#020b1f";
      document.body.appendChild(quadro);
    }
    quadro.src = "/painel.html" + (aba ? "#" + encodeURIComponent(aba) : "");
  };
  window.fecharPainel = () => { quadro?.remove(); quadro = null; window.focus(); };
  addEventListener("keydown", (ev) => { if (ev.key === "Escape") window.fecharPainel(); });
})();
