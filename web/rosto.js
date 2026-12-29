/* Desbloqueio facial: trava de tela local (não é segurança forte, uma foto pode enganar). */
(() => {
  if (!["127.0.0.1", "localhost"].includes(location.hostname)) return;
  const CHAVE = "jarvis.rosto", LIMITE = 0.5;
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };
  let tela, video, stream, rodando = false, libPronta;

  const bloquearTeclas = e => { if (tela) e.stopImmediatePropagation(); };
  for (const t of ["keydown", "keyup", "keypress"]) window.addEventListener(t, bloquearTeclas, true);

  function carregar() {
    return libPronta ||= new Promise((ok, erro) => {
      const s = document.createElement("script");
      s.src = "/rosto/face-api.js";
      s.onload = ok; s.onerror = erro;
      document.head.append(s);
    }).then(() => Promise.all(["tinyFaceDetector", "faceLandmark68Net", "faceRecognitionNet"]
      .map(n => faceapi.nets[n].loadFromUri("/rosto"))));
  }

  const ver = () => faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
    .withFaceLandmarks().withFaceDescriptor();
  const espera = ms => new Promise(r => setTimeout(r, ms));

  function fechar() {
    rodando = false;
    stream?.getTracks().forEach(t => t.stop());
    tela?.remove(); tela = stream = null;
  }

  async function abrir(cadastrar) {
    if (tela) return;
    tela = document.createElement("div");
    tela.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#020812;color:#9fe8ff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;font:16px system-ui";
    tela.innerHTML = '<style>@keyframes varre{0%,100%{top:4%}50%{top:94%}}</style>' +
      '<b style="letter-spacing:.4em">JARVIS</b>' +
      '<div style="position:relative;width:280px;height:280px;border-radius:50%;overflow:hidden;border:2px solid #29baff;box-shadow:0 0 40px #037aff88">' +
      '<video muted playsinline style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1)"></video>' +
      '<i style="position:absolute;left:0;right:0;height:2px;background:#32ffde;box-shadow:0 0 14px #32ffde;animation:varre 2.4s infinite"></i></div>' +
      '<p role="status">Carregando reconhecimento…</p><div></div>';
    document.body.append(tela);
    video = tela.querySelector("video");
    const status = tela.querySelector("p"), botoes = tela.lastElementChild;
    const botao = (texto, acao) => {
      const b = document.createElement("button");
      b.textContent = texto;
      b.style.cssText = "margin:4px;padding:9px 18px;border-radius:20px;border:1px solid #29baff;background:transparent;color:inherit;cursor:pointer";
      b.onclick = acao; botoes.append(b);
    };
    if (cadastrar) botao("Agora não", () => { sessionStorage.setItem("jarvis.rosto.pulou", "1"); fechar(); });

    try {
      await carregar();
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      video.srcObject = stream; await video.play();
    } catch {
      status.textContent = "Câmera ou reconhecimento indisponível.";
      if (!cadastrar) botao("Entrar sem rosto", fechar);
      return;
    }
    rodando = true;

    if (cadastrar) {
      status.textContent = "Senhor, olhe para a câmera e cadastre o seu rosto.";
      botao("Cadastrar meu rosto", async e => {
        e.target.disabled = true;
        const amostras = [];
        while (rodando && amostras.length < 5) {
          const r = await ver();
          if (r) amostras.push(Array.from(r.descriptor));
          status.textContent = r ? "Capturando " + amostras.length + " de 5…" : "Não vejo um rosto.";
          await espera(400);
        }
        if (amostras.length < 5) return;
        localStorage.setItem(CHAVE, JSON.stringify(amostras));
        status.textContent = "Rosto cadastrado.";
        await espera(900); fechar();
      });
      return;
    }

    status.textContent = "Identificando…";
    setTimeout(() => { if (rodando) botao("Entrar sem rosto", fechar); }, 30000);
    const salvas = ler().map(a => new Float32Array(a));
    let acertos = 0;
    while (rodando) {
      const r = await ver();
      const d = r ? Math.min(...salvas.map(s => faceapi.euclideanDistance(s, r.descriptor))) : 1;
      acertos = d < LIMITE ? acertos + 1 : 0;
      status.textContent = !r ? "Procurando rosto…" : d < LIMITE ? "Reconhecendo…" : "Rosto não reconhecido.";
      if (acertos >= 2) { status.textContent = "Bem-vindo, Senhor."; rodando = false; await espera(700); fechar(); }
      else await espera(300);
    }
  }

  window.jarvisRosto = {
    cadastrado: () => !!ler(),
    cadastrar: () => abrir(true),
    bloquear: () => abrir(!ler()),
    apagar: () => localStorage.removeItem(CHAVE)
  };
  const iniciar = () => { if (ler()) abrir(false); else if (!sessionStorage.getItem("jarvis.rosto.pulou")) abrir(true); };
  if (document.body) iniciar(); else addEventListener("DOMContentLoaded", iniciar);
})();
