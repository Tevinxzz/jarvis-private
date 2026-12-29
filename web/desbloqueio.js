// Desbloqueio por rosto, como nos vídeos. Tudo roda no navegador (face-api, em /rosto); nada do rosto sai do PC.
// É a tela de entrada do JARVIS: não protege o Windows e uma foto pode enganar.
(() => {
  if (window.CELULAR || !["127.0.0.1", "localhost"].includes(location.hostname)) return;
  const LIMITE = 0.5;  // distância máxima pra ser a mesma pessoa
  const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };
  const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const cfg = () => ({ animacao: "corredor", falar: true, ...ler("jarvis.rosto.cfg", {}) });
  // várias pessoas: [{id, nome, trato, cidade, amostras, foto, data}]. A primeira é o dono.
  function pessoas() {
    let lista = ler("jarvis.pessoas", null);
    if (!lista) {  // cadastro antigo, de uma pessoa só
      const p = ler("jarvis.perfil", {});
      lista = [{ id: 1, nome: p.nome || "", trato: p.trato || "Senhor", cidade: p.cidade || "", amostras: ler("jarvis.rosto", null),
        foto: ler("jarvis.rosto.foto", null), data: ler("jarvis.rosto.data", "") }];
    }
    return lista;
  }
  const guardar = (lista) => gravar("jarvis.pessoas", lista);
  function salvarPessoa(dados) {
    const lista = pessoas(), atual = lista.find((x) => x.id === dados.id);
    if (atual) Object.assign(atual, dados);
    else { dados.id = Math.max(0, ...lista.map((x) => x.id)) + 1; lista.push({ trato: "Senhor", nome: "", cidade: "", ...dados }); }
    guardar(lista);
    return dados.id;
  }
  const comRosto = () => pessoas().filter((x) => x.amostras?.length);
  const amostras = () => comRosto().length || null;
  // quem acabou de ser reconhecido passa a ser o perfil ativo (tela, "bom dia" e Claude)
  function ativar(pessoa) {
    const perfil = { nome: pessoa.nome, trato: pessoa.trato, cidade: pessoa.cidade };
    gravar("jarvis.perfil", perfil);
    gravar("jarvis.ativa", pessoa.id);  // ajustes e dados passam a ser os dessa pessoa
    window.jarvisAjustesVisuais?.aplicar();
    fetch("/api/pessoa", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify(perfil) }).catch(() => {});
  }
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const hash = async (texto) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("jarvis:" + texto)))]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
  const ANIMACOES = [["corredor", "Corredor", "A câmera ocupa a tela, com ficha e terminal."],
    ["iris", "Íris", "A câmera aparece só dentro do anel, que vira uma lente."],
    ["dossie", "Dossiê", "Sem câmera na tela: o rosto vira uma nuvem de pontos no anel."],
    ["classico", "Clássico", "A íris ciano com a malha do rosto. Simples e direto."]];

  let biblioteca = null;
  const carregar = () => biblioteca ||= new Promise((ok, erro) => {
    if (window.faceapi) return ok();
    const s = document.createElement("script");
    s.src = "/rosto/face-api.js"; s.onload = ok; s.onerror = erro;
    document.head.append(s);
  }).then(() => Promise.all(["tinyFaceDetector", "faceLandmark68Net", "faceRecognitionNet"].map((n) => faceapi.nets[n].loadFromUri("/rosto"))));
  const ver = (video) => faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions()).withFaceLandmarks().withFaceDescriptor();
  const falar = (frase, quem) => {
    if (cfg().falar) fetch("/api/frase", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" },
      body: JSON.stringify({ frase, nome: quem?.nome || "", trato: quem?.trato || "Senhor" }) }).catch(() => {});
  };

  let tela = null;
  addEventListener("keydown", (e) => { if (tela) { e.stopImmediatePropagation(); tela.tecla?.(e); } }, true);
  for (const t of ["keyup", "keypress"]) addEventListener(t, (e) => { if (tela) e.stopImmediatePropagation(); }, true);

  // modo: "entrar" confere o rosto, "cadastrar" grava, "ver" é só a prévia (resultado simulado)
  async function abrir(modo = "entrar", animacao = cfg().animacao, alvo = 1) {
    if (tela) return;
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;z-index:2147483646";
    const raiz = host.attachShadow({ mode: "open" });
    raiz.innerHTML = `<style>
      canvas{position:absolute;inset:0;width:100%;height:100%;background:radial-gradient(ellipse at 50% 46%,#0a4cbb,#032e84 38%,#01051a 80%)}
      .st{position:absolute;left:0;right:0;bottom:9%;text-align:center;font:700 14px Consolas,monospace;letter-spacing:.42em;color:#dff6ff;text-shadow:0 0 12px #27d3fc}
      .botoes{position:absolute;left:0;right:0;bottom:3%;display:flex;gap:10px;justify-content:center}
      button{font:600 12px Consolas,monospace;letter-spacing:.12em;color:#cdf3ff;background:#06225599;border:1px solid #27d3fc77;border-radius:18px;padding:8px 18px;cursor:pointer}
      .codigo{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:250px;padding:18px;border:1px solid #27d3fc77;border-radius:14px;background:#04163cf5;color:#dff6ff;text-align:center;font:14px Consolas}
      .codigo .pontos{font-size:28px;letter-spacing:.3em;height:40px}.teclas{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
      video{display:none}</style><canvas></canvas><video muted playsinline></video><div class="st" role="status"></div><div class="botoes"></div>`;
    document.body.append(host);
    const tl = raiz.querySelector("canvas"), g = tl.getContext("2d"), video = raiz.querySelector("video");
    const st = raiz.querySelector(".st"), botoes = raiz.querySelector(".botoes");
    const estado = { fase: "procurando", rosto: null, pontos: [], t0: performance.now(), fim: 0, distancia: null, foto: null, vivo: true, stream: null };
    tela = { tecla: null };
    const fechar = () => {
      estado.vivo = false;
      estado.stream?.getTracks().forEach((t) => t.stop());
      host.remove(); tela = null;
    };
    const botao = (texto, fn) => { const b = document.createElement("button"); b.textContent = texto; b.onclick = fn; botoes.append(b); return b; };
    let quem = pessoas().find((x) => x.id === alvo) || pessoas()[0];
    const retrato = (p) => { estado.foto = null; if (p?.foto) { estado.foto = new Image(); estado.foto.src = p.foto; } };
    retrato(quem);

    function pedirCodigo() {
      if (raiz.querySelector(".codigo") || !ler("jarvis.codigo", null)) return;
      const c = document.createElement("div");
      c.className = "codigo";
      c.innerHTML = '<div>DIGITE O CÓDIGO</div><div class="pontos"></div><div class="teclas"></div>';
      raiz.append(c);
      let digitado = "", erros = 0, travado = 0;
      const pontos = c.querySelector(".pontos"), grade = c.querySelector(".teclas");
      const apertar = async (k) => {
        if (Date.now() < travado) return;
        if (k === "⌫") digitado = digitado.slice(0, -1);
        else if (k === "OK") {
          if (await hash(digitado) === ler("jarvis.codigo", null)) { estado.rosto = null; suave = null; estado.fase = "ok"; estado.fim = performance.now(); c.remove(); tela.tecla = null; setTimeout(fechar, 900); return; }
          digitado = ""; st.textContent = "CÓDIGO INCORRETO";
          if (++erros >= 5) { travado = Date.now() + 60000; st.textContent = "MUITAS TENTATIVAS · ESPERE 1 MINUTO"; }
        } else if (digitado.length < 8) digitado += k;
        pontos.textContent = "•".repeat(digitado.length);
      };
      for (const k of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "OK"]) {
        const b = document.createElement("button"); b.textContent = k; b.onclick = () => apertar(k); grade.append(b);
      }
      tela.tecla = (e) => { e.preventDefault(); if (/^\d$/.test(e.key)) apertar(e.key); else if (e.key === "Backspace") apertar("⌫"); else if (e.key === "Enter") apertar("OK"); };
    }

    // ------------------------------------------ "Corredor": como no vídeo dele
    // câmera em azul na tela toda, nuvem de pontos no rosto e nos ombros, ficha, e no fim a pessoa vira o anel
    const N = 4200, sorte = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    const sementes = Array.from({ length: N }, (_, i) => {
      const a = sorte(i, 1) * 7, d = Math.sqrt(sorte(i, 2)), corpo = i > N * .45;
      // coordenadas em "larguras de rosto": cabeça é uma elipse; tronco abre dos ombros pra baixo
      const v = sorte(i, 3), meia = .55 + Math.min(1, v * 2.2) * 1.15;
      return { corpo, x: corpo ? .5 + (sorte(i, 4) * 2 - 1) * meia : .5 + Math.cos(a) * d * .66, y: corpo ? 1.05 + v * 1.5 : .42 + Math.sin(a) * d * .78, f: sorte(i, 5) };
    });
    const amostra = document.createElement("canvas"); amostra.width = 240; amostra.height = 135;
    const ga = amostra.getContext("2d", { willReadFrequently: true });
    let pixels = null, lidoEm = 0, suave = null, sumiuEm = 0, finais = null, textoEm = 0;
    const brilho = (x, y) => { const i = (Math.max(0, Math.min(134, y | 0)) * 240 + Math.max(0, Math.min(239, x | 0))) * 4; return pixels[i] * .3 + pixels[i + 1] * .59 + pixels[i + 2] * .11; };

    function corredor(agora, W, H) {
      const t = agora / 1000, cx = W / 2, cy = H * .47, R = Math.min(W, H) * .24, ok = estado.fase === "ok";
      const desde = ok ? (agora - estado.fim) / 1000 : 0;
      const apaga = Math.max(0, Math.min(1, (desde - 1.1) / .6)), voo = Math.max(0, Math.min(1, (desde - 1.6) / 1.3));
      const vw = video.videoWidth, vh = video.videoHeight;
      // o quadro do rosto desliza até a posição nova em vez de pular
      if (estado.rosto) {
        const b = estado.rosto; sumiuEm = 0;
        suave = suave || { x: b.x, y: b.y, width: b.width, height: b.height };
        for (const k of ["x", "y", "width", "height"]) suave[k] += (b[k] - suave[k]) * .18;
        if (!textoEm) textoEm = agora;
      } else if (!ok && suave) {
        sumiuEm = sumiuEm || agora;
        if (agora - sumiuEm > 700) { suave = null; textoEm = 0; }
      }
      if (!vw || !suave) {  // antes de achar o rosto: só o anel
        window.desenharAnel?.(g, cx, cy, R, t * .9, .06, "parado", false);
        return;
      }
      const esc = Math.max(W / vw, H / vh), ox = (W - vw * esc) / 2, oy = (H - vh * esc) / 2;
      const P = (x, y) => [W - (ox + x * esc), oy + y * esc];
      if (apaga < 1) {
        g.save(); g.globalAlpha = 1 - apaga;
        g.translate(W, 0); g.scale(-1, 1); g.filter = "grayscale(1) brightness(1.3) contrast(1.08)";
        g.drawImage(video, ox, oy, vw * esc, vh * esc); g.filter = "none"; g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = "multiply"; g.fillStyle = "#3150ff"; g.fillRect(0, 0, W, H);
        g.restore();
      }
      if (agora - lidoEm > 90 && apaga < 1) {
        lidoEm = agora; ga.drawImage(video, 0, 0, 240, 135); pixels = ga.getImageData(0, 0, 240, 135).data;
      }
      const b = suave, chega = Math.min(1, (agora - textoEm) / 1200);
      // nuvem de pontos: mais forte onde há contorno na imagem
      if (pixels) {
        if (voo && !finais) finais = sementes.map((s) => [s.x, s.y]);
        g.save(); g.globalCompositeOperation = "lighter";
        const k = voo * voo * (3 - 2 * voo), kx = 240 / vw, ky = 135 / vh;
        for (let i = 0; i < N * chega; i++) {
          const s = sementes[i], px = b.x + s.x * b.width, py = b.y + s.y * b.height;
          if (px < 0 || px >= vw || py < 0 || py >= vh) continue;
          const l = brilho(px * kx, py * ky), borda = Math.abs(l - brilho(px * kx + 2, py * ky)) + Math.abs(l - brilho(px * kx, py * ky + 2));
          let [x, y] = P(px, py);
          x += Math.sin(t * 2 + i) * 1.4; y += Math.cos(t * 1.7 + i * 1.3) * 1.4;
          let forca = Math.min(1, .34 + borda / 34) * (s.corpo ? Math.max(.25, 1.3 - (s.y - 1) * .7) : 1);
          if (k) {  // cada ponto faz uma curva até o seu lugar no anel
            const ang = s.f * 6.283 + t * .7 + (1 - k) * 2.4, raio = R * (.9 + sorte(i, 6) * .2 + (1 - k) * .35 * sorte(i, 7));
            x += (cx + Math.cos(ang) * raio - x) * k; y += (cy + Math.sin(ang) * raio - y) * k;
            forca = forca + (.85 - forca) * k;
          }
          g.globalAlpha = forca * (.75 + .25 * Math.sin(t * 5 + i));
          g.fillStyle = ok && desde < 1.4 && i % 3 === 0 ? "#7dffc0" : i % 7 === 0 ? "#63d6ff" : "#eaf6ff";
          const tam = s.f > .9 ? 3 : 1.8;
          g.fillRect(x, y, tam, tam);
        }
        g.restore();
      }
      if (voo > .55) { g.save(); g.globalAlpha = (voo - .55) / .45; window.desenharAnel?.(g, cx, cy, R, t * .9, .12, "parado", false); g.restore(); }
      const some = 1 - apaga;
      if (some <= 0) return;
      g.save(); g.globalAlpha = some;
      // malha do rosto
      const marcos = estado.marcos || [];
      if (marcos.length) {
        g.strokeStyle = ok ? "#7dffc0aa" : "#bfe6ff77"; g.lineWidth = .7; g.beginPath();
        marcos.forEach((m, i) => {
          const perto = marcos.map((n, j) => [Math.hypot(n.x - m.x, n.y - m.y), j]).sort((a, c) => a[0] - c[0]).slice(1, 4);
          for (const [, j] of perto) if (j > i) { g.moveTo(...P(m.x, m.y)); g.lineTo(...P(marcos[j].x, marcos[j].y)); }
        });
        g.stroke();
        g.fillStyle = "#fff";
        for (const m of marcos) { const [x, y] = P(m.x, m.y); g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
      }
      // moldura com cantoneiras e linha de varredura
      const cor = ok ? "#3dff8a" : "#ff2f8b";
      const [x1, y1] = P(b.x + b.width * 1.08, b.y - b.height * .12), [x2, y2] = P(b.x - b.width * .08, b.y + b.height * 1.06), l = (x2 - x1) * .17;
      g.strokeStyle = cor; g.shadowColor = cor; g.shadowBlur = 12;
      g.lineWidth = 1; g.strokeRect(x1, y1, x2 - x1, y2 - y1);
      g.lineWidth = 3.5; g.beginPath();
      for (const [x, y, dx, dy] of [[x1, y1, 1, 1], [x2, y1, -1, 1], [x1, y2, 1, -1], [x2, y2, -1, -1]]) { g.moveTo(x + dx * l, y); g.lineTo(x, y); g.lineTo(x, y + dy * l); }
      g.stroke();
      const varre = y1 + (y2 - y1) * (.5 - .5 * Math.cos(t * 2.6));
      const faixa = g.createLinearGradient(0, varre - 26, 0, varre);
      faixa.addColorStop(0, "transparent"); faixa.addColorStop(1, ok ? "#3dff8a55" : "#ff2f8b55");
      g.fillStyle = faixa; g.fillRect(x1, varre - 26, x2 - x1, 26);
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x1, varre); g.lineTo(x2, varre); g.stroke();
      g.shadowBlur = 0;
      // texto que se digita
      const letras = Math.floor((agora - textoEm) / 16);
      let gasto = 0;
      const digita = (texto, x, y) => { const n = Math.max(0, letras - gasto); gasto += texto.length; if (n) g.fillText(texto.slice(0, n), x, y); };
      // ficha ao lado do rosto, ligada por uma linha
      const fw = Math.max(330, Math.min(440, W * .28)), fh = 184;
      const fx = x2 + 40 + fw < W ? x2 + 40 : Math.max(20, x1 - 40 - fw), fy = Math.max(80, Math.min(H - fh - 90, y1));
      g.strokeStyle = cor; g.lineWidth = 1; g.beginPath(); g.moveTo(fx > x2 ? x2 : x1, y1 + 30); g.lineTo(fx > x2 ? fx : fx + fw, fy + 30); g.stroke();
      g.fillStyle = "rgba(4,10,48,.78)"; g.fillRect(fx, fy, fw, fh);
      g.strokeRect(fx, fy, fw, fh);
      g.fillStyle = cor; g.fillRect(fx, fy, fw, 4);
      if (estado.foto?.complete && estado.foto.naturalWidth) g.drawImage(estado.foto, fx + 12, fy + 16, 96, 120);
      else {  // ainda sem foto guardada: recorte ao vivo
        g.save(); g.translate(fx + 108, fy + 16); g.scale(-1, 1);
        g.filter = "grayscale(1) brightness(1.2)";
        g.drawImage(video, b.x - b.width * .1, b.y - b.height * .2, b.width * 1.2, b.height * 1.5, 0, 0, 96, 120); g.restore();
      }
      g.strokeStyle = cor; g.strokeRect(fx + 12, fy + 16, 96, 120);
      const col = fx + 120, cabe = Math.floor((fw - 130) / 6.1);
      g.font = "700 11px Consolas";
      [["ID", ok ? (quem.nome || "Operador principal").toUpperCase() : "VERIFICANDO…"], ["FUNÇÃO", ok ? "OPERADOR · J.A.R.V.I.S." : "--"],
        ["ACESSO", ok ? "IRRESTRITO" : "AGUARDANDO"], ["CÂMERA", vw + " × " + vh], ["MAPA", marcos.length + " PONTOS DO ROSTO"], ["ANÁLISE", "100% NESTE PC"]]
        .forEach(([r, v], i) => { g.fillStyle = "#8fb4ff"; digita(r, col, fy + 27 + i * 19); g.fillStyle = "#fff"; digita(v.slice(0, cabe - 9), col + 58, fy + 27 + i * 19); });
      // barra de correspondência
      const igual = ok ? 1 : estado.distancia == null ? 0 : Math.max(0, Math.min(1, (1 - estado.distancia) / (1 - LIMITE)));
      estado.barra = (estado.barra || 0) + (igual - (estado.barra || 0)) * .08;
      g.fillStyle = "#ffffff22"; g.fillRect(fx + 12, fy + 146, fw - 24, 4);
      g.fillStyle = cor; g.fillRect(fx + 12, fy + 146, (fw - 24) * estado.barra, 4);
      g.font = ok ? "800 19px Consolas" : "700 11px Consolas"; g.fillStyle = ok ? "#3dff8a" : "#dff6ff";
      g.fillText(ok ? "ACESSO CONCEDIDO" : "CORRESPONDÊNCIA " + (estado.distancia == null ? "--" : estado.distancia.toFixed(2) + " · precisa ser menor que " + LIMITE), fx + 12, fy + 172);
      // registro do que está acontecendo, embaixo do rosto
      g.font = "11px Consolas"; g.fillStyle = "#dff6ff"; g.shadowColor = "#000"; g.shadowBlur = 6;
      ["> ROSTO LOCALIZADO", "> MAPEANDO CONTORNOS", "> COMPARANDO COM O CADASTRO", ok ? "> IDENTIDADE CONFIRMADA" : "> AGUARDANDO…"]
        .forEach((linha, i) => digita(linha, x1, Math.min(H - 100, y2 + 22 + i * 16)));
      g.restore();
    }

    // ---------------------------------------------------------- desenho
    function desenhar(agora) {
      if (!estado.vivo) return;
      requestAnimationFrame(desenhar);
      const W = innerWidth, H = innerHeight;
      if (tl.width !== W || tl.height !== H) { tl.width = W; tl.height = H; }
      g.clearRect(0, 0, W, H);
      if (animacao === "corredor") {
        corredor(agora, W, H);
        return legenda(agora);
      }
      const t = agora / 1000, cx = W / 2, cy = H * .47, R = Math.min(W, H) * .24;
      const temRosto = !!estado.rosto, ok = estado.fase === "ok", passado = (agora - estado.t0) / 1000;
      const comCamera = temRosto && (animacao === "corredor") && video.videoWidth;
      // posição do vídeo na tela (preenche tudo, espelhado)
      const esc = video.videoWidth ? Math.max(W / video.videoWidth, H / video.videoHeight) : 1;
      const ox = (W - video.videoWidth * esc) / 2, oy = (H - video.videoHeight * esc) / 2;
      const P = (p) => [W - (ox + p.x * esc), oy + p.y * esc];
      if (comCamera) {
        g.save(); g.translate(W, 0); g.scale(-1, 1);
        g.filter = "grayscale(1) brightness(1.15)"; g.drawImage(video, ox, oy, video.videoWidth * esc, video.videoHeight * esc); g.restore();
        g.globalCompositeOperation = "multiply"; g.fillStyle = "#2b52ff"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over";
      }
      const cor = ok ? "#3dff8a" : animacao === "iris" || animacao === "dossie" ? (temRosto ? "#ff2f6d" : "#27d3fc") : temRosto ? "#ff3b5c" : "#27d3fc";
      if (animacao === "iris" && video.videoWidth && temRosto) {
        g.save(); g.beginPath(); g.arc(cx, cy, R * .62, 0, 7); g.clip();
        const b = estado.rosto, lado = Math.max(b.width, b.height) * 1.5;
        g.translate(cx, cy); g.scale(-1, 1);
        g.drawImage(video, b.x + b.width / 2 - lado / 2, b.y + b.height / 2 - lado / 2, lado, lado, -R * .62, -R * .62, R * 1.24, R * 1.24);
        g.restore();
      }
      // o anel: aparece antes da câmera e volta quando libera
      const volta = ok ? Math.min(1, (agora - estado.fim) / 700) : 0;
      if (!comCamera || volta > .2) window.desenharAnel?.(g, cx, cy, R * (ok ? 1 + volta * .1 : 1), t * .9, temRosto && !ok ? .25 : .06, "parado", false);
      // pontos do rosto
      if (temRosto && estado.pontos.length) {
        g.fillStyle = ok ? "#bfffe0" : "#eaf8ff";
        for (const [i, p] of estado.pontos.entries()) {
          let [x, y] = P(p);
          if (animacao !== "corredor") {  // dentro do anel
            const b = estado.rosto, k = (R * 1.05) / Math.max(b.width, b.height);
            x = cx - (p.x - b.x - b.width / 2) * k; y = cy + (p.y - b.y - b.height / 2) * k;
          }
          if (volta) {  // os pontos voam pro anel
            const a = i * 2.39996, ax = cx + Math.cos(a + t) * R, ay = cy + Math.sin(a + t) * R;
            x += (ax - x) * volta; y += (ay - y) * volta;
          }
          if (animacao === "dossie" || animacao === "classico" || animacao === "corredor" || volta) g.fillRect(x - 1, y - 1, 2.2, 2.2);
        }
      }
      // quadro em volta do rosto e ficha
      if (temRosto && !volta && animacao === "corredor") {
        const b = estado.rosto, [x1, y1] = P({ x: b.x + b.width, y: b.y }), [x2, y2] = P({ x: b.x, y: b.y + b.height });
        g.strokeStyle = cor; g.lineWidth = 1.5; g.strokeRect(x1, y1, x2 - x1, y2 - y1);
        const varre = y1 + (y2 - y1) * ((t * .8) % 1); g.beginPath(); g.moveTo(x1, varre); g.lineTo(x2, varre); g.stroke();
      }
      if (temRosto) {
        const fw = Math.min(360, W * .3), fx = animacao === "dossie" ? W * .08 : Math.min(W - fw - 30, cx + R * 1.15), fy = H * .3;
        g.fillStyle = "rgba(3,14,44,.82)"; g.fillRect(fx, fy, fw, 170);
        g.strokeStyle = cor; g.lineWidth = 1.5; g.strokeRect(fx, fy, fw, 170);
        if (estado.foto?.complete) g.drawImage(estado.foto, fx + 12, fy + 14, 84, 104);
        g.fillStyle = "#dff6ff"; g.font = "700 11px Consolas";
        const linhas = ["ID: " + (ok ? (quem.nome || "Operador principal").toUpperCase() : "VERIFICANDO…"), "FUNÇÃO: " + (ok ? "OPERADOR — J.A.R.V.I.S." : "--"),
          "NÍVEL DE ACESSO: " + (ok ? "IRRESTRITO" : "AGUARDANDO"), "CÂMERA: " + video.videoWidth + "×" + video.videoHeight,
          "PONTOS DO ROSTO: 68", "RECONHECIMENTO: 100% LOCAL",
          "CORRESPONDÊNCIA: " + (estado.distancia == null ? "--" : estado.distancia.toFixed(2) + " (mín. " + LIMITE + ")")];
        linhas.forEach((l, i) => g.fillText(l.slice(0, Math.floor((fw - 116) / 6.2)), fx + 108, fy + 26 + i * 17));
        if (ok) { g.fillStyle = "#3dff8a"; g.font = "800 22px Consolas"; g.fillText("ACESSO CONCEDIDO", fx + 14, fy + 152); }
      }
      legenda(agora);
    }
    function legenda(agora) {
      const ok = estado.fase === "ok";
      st.textContent = st.dataset.fixo || (ok ? "IDENTIDADE CONFIRMADA" : estado.rosto ? "VARREDURA FACIAL · BUSCANDO CORRESPONDÊNCIA" : (agora - estado.t0) < 1000 ? "" : "PROCURANDO SEU ROSTO");
    }
    requestAnimationFrame(desenhar);

    if (modo === "entrar") {
      botao("Usar código", pedirCodigo);
      if (!ler("jarvis.codigo", null)) botoes.firstChild.remove();
    } else botao(modo === "ver" ? "Fechar prévia" : "Agora não", () => { sessionStorage.setItem("jarvis.rosto.pulou", "1"); fechar(); });

    try {
      await carregar();
      estado.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
      video.srcObject = estado.stream; await video.play();
    } catch {
      st.dataset.fixo = "CÂMERA OU RECONHECIMENTO INDISPONÍVEL";
      if (modo === "entrar") { pedirCodigo(); if (!ler("jarvis.codigo", null)) botao("Entrar sem rosto", fechar); }
      return;
    }
    if (!estado.vivo) { estado.stream.getTracks().forEach((t) => t.stop()); return; }

    async function olhar() {  // uma leitura: atualiza quadro, pontos e devolve o descritor
      const r = await ver(video);
      estado.rosto = r ? r.detection.box : null;
      estado.pontos = [];
      estado.marcos = r ? r.landmarks.positions : estado.fase === "ok" ? estado.marcos : [];
      if (r) {
        const p = r.landmarks.positions;
        p.forEach((a, i) => { estado.pontos.push(a); const b = p[(i + 1) % p.length];
          if (Math.hypot(a.x - b.x, a.y - b.y) < r.detection.box.width * .2) for (let k = 1; k < 4; k++) estado.pontos.push({ x: a.x + (b.x - a.x) * k / 4, y: a.y + (b.y - a.y) * k / 4 }); });
      }
      return r;
    }

    if (modo === "cadastrar") {
      st.dataset.fixo = "OLHE PARA A CÂMERA";
      const pronto = botao("Cadastrar meu rosto", async () => {
        pronto.disabled = true;
        const novas = [];
        while (estado.vivo && novas.length < 6) {
          const r = await olhar();
          if (r) {
            novas.push(Array.from(r.descriptor));
            if (novas.length === 3) {  // foto pequena pra ficha, guardada só neste navegador
              const c = document.createElement("canvas"), b = r.detection.box; c.width = 168; c.height = 208;
              c.getContext("2d").drawImage(video, b.x - b.width * .15, b.y - b.height * .3, b.width * 1.3, b.height * 1.6, 0, 0, 168, 208);
              quem.foto = c.toDataURL("image/jpeg", .8);
            }
          }
          st.dataset.fixo = r ? "CAPTURANDO " + novas.length + " DE 6" : "NÃO VEJO UM ROSTO";
          await espera(450);
        }
        if (novas.length < 6) return;
        salvarPessoa({ ...quem, amostras: novas, data: new Date().toLocaleDateString("pt-BR") });
        st.dataset.fixo = "ROSTO CADASTRADO";
        await espera(1100); fechar(); window.atualizarRosto?.();
      });
      while (estado.vivo && !pronto.disabled) { await olhar(); await espera(150); }
      return;
    }

    if (modo === "entrar") falar("inicio");
    const salvas = comRosto().flatMap((p) => p.amostras.map((a) => [p, new Float32Array(a)]));
    let acertos = 0, vistoEm = 0;
    while (estado.vivo && estado.fase !== "ok") {
      const r = await olhar();
      if (r && !vistoEm) vistoEm = performance.now();
      let melhor = null;
      estado.distancia = null;
      if (r) for (const [p, s] of salvas) {
        const d = faceapi.euclideanDistance(s, r.descriptor);
        if (estado.distancia == null || d < estado.distancia) { estado.distancia = d; melhor = p; }
      }
      if (melhor && estado.distancia < LIMITE && melhor.id !== quem.id) { quem = melhor; retrato(quem); acertos = 0; }
      const bate = modo === "ver" ? !!r : estado.distancia != null && estado.distancia < LIMITE;
      acertos = bate ? acertos + 1 : 0;
      if (acertos >= 3 && performance.now() - vistoEm > 2200) {
        estado.fase = "ok"; estado.fim = performance.now();
        if (modo === "ver") st.dataset.fixo = "PRÉVIA · RESULTADO SIMULADO"; else { ativar(quem); falar("ok", quem); }
        await espera(animacao === "corredor" ? 3300 : 2300); host.style.transition = "opacity .5s"; host.style.opacity = "0"; await espera(500); fechar(); return;
      }
      if (r && modo === "entrar" && !bate && performance.now() - vistoEm > 9000) { st.dataset.fixo = "ROSTO NÃO RECONHECIDO"; pedirCodigo(); }
      else delete st.dataset.fixo;
      await espera(120);
    }
  }

  window.jarvisRosto = {
    pessoas, salvarPessoa, ativar,
    removerPessoa: (id) => guardar(pessoas().filter((x) => x.id !== id || x.id === 1)),
    apagarRosto: (id) => salvarPessoa({ id, amostras: null, foto: null, data: "" }),
    cadastrado: (id) => id ? !!pessoas().find((x) => x.id === id)?.amostras : !!amostras(),
    cadastrar: (id = 1) => abrir("cadastrar", "corredor", id),
    bloquear: () => abrir(amostras() ? "entrar" : "cadastrar", amostras() ? cfg().animacao : "corredor"),
    previa: (animacao) => abrir("ver", animacao),
    temCodigo: () => !!ler("jarvis.codigo", null),
    conferirCodigo: async (codigo) => !ler("jarvis.codigo", null) || await hash(codigo) === ler("jarvis.codigo", null),
    definirCodigo: async (codigo) => { if (!/^\d{4,8}$/.test(codigo)) return false; gravar("jarvis.codigo", await hash(codigo)); return true; },
    config: cfg, salvarConfig: (novo) => gravar("jarvis.rosto.cfg", { ...cfg(), ...novo }), animacoes: ANIMACOES,
  };
  // na abertura do JARVIS (uma vez por janela), se o rosto já foi cadastrado
  const naTelaPrincipal = location.pathname === "/";
  if (naTelaPrincipal && !sessionStorage.getItem("jarvis.rosto.entrou")) {
    sessionStorage.setItem("jarvis.rosto.entrou", "1");
    // sem rosto cadastrado não abre nada sozinho: o cadastro fica em Primeiros passos
    if (amostras()) abrir("entrar");
  }
})();
