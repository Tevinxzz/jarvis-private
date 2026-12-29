// Olho de Deus: globo holográfico com camadas ao vivo e busca de lugares. Tudo de fontes públicas, sem chave.
// Abre por window.abrirOlho("lugar opcional"). Texto que vem de fora entra só por textContent.
(() => {
  if (window.CELULAR) return;
  const rad = Math.PI / 180, grau = 180 / Math.PI;
  const cria = (tag, cls, pai, texto) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined) e.textContent = texto;
    pai?.appendChild(e);
    return e;
  };
  const pegar = async (url) => {
    const r = await fetch(url, { referrerPolicy: "no-referrer", signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw Error(r.status);
    return r;
  };
  const json = async (url) => (await pegar(url)).json();
  const quando = (ms) => new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const TEMPO = { 0: "céu limpo", 1: "quase limpo", 2: "parcialmente nublado", 3: "nublado", 45: "neblina", 48: "neblina", 51: "garoa", 53: "garoa", 55: "garoa forte",
    61: "chuva fraca", 63: "chuva", 65: "chuva forte", 71: "neve", 73: "neve", 75: "neve forte", 80: "pancadas de chuva", 81: "pancadas de chuva", 82: "temporal", 95: "trovoadas", 96: "trovoadas com granizo", 99: "trovoadas com granizo" };

  // regiões com guerra ou forte tensão: só o lugar é fixo; a situação vem das notícias na hora do clique
  const CONFLITOS = [["Ucrânia", 49.0, 32.0, "guerra Ucrânia Rússia"], ["Faixa de Gaza", 31.4, 34.4, "Gaza guerra"], ["Líbano e Israel", 33.5, 35.6, "Líbano Israel conflito"], ["Sudão", 15.5, 31.0, "guerra no Sudão"],
    ["Mianmar", 21.0, 96.0, "Mianmar conflito"], ["Iêmen", 15.4, 45.0, "Iêmen conflito houthis"], ["Leste do Congo", -1.6, 29.2, "Congo M23 conflito"], ["Síria", 35.0, 38.5, "Síria conflito"],
    ["Sahel", 14.5, -1.0, "Sahel Mali Burkina ataque"], ["Somália", 3.0, 45.0, "Somália Al Shabaab"], ["Haiti", 18.6, -72.3, "Haiti gangues violência"], ["Irã", 32.4, 53.7, "Irã tensão militar"],
    ["Estreito de Taiwan", 24.0, 120.0, "Taiwan China tensão militar"], ["Coreias", 38.0, 127.0, "Coreia do Norte tensão"], ["Cuba", 22.0, -79.5, "Cuba ataque EUA"]];
  // câmeras públicas turísticas: abrem no navegador (busca de transmissões ao vivo)
  const CAMERAS = [["Nova York · Times Square", 40.758, -73.985], ["Rio de Janeiro · Copacabana", -22.971, -43.182], ["São Paulo · Avenida Paulista", -23.561, -46.656], ["Tóquio · Shibuya", 35.659, 139.700],
    ["Londres · Abbey Road", 51.532, -0.178], ["Paris · Torre Eiffel", 48.858, 2.294], ["Roma · Fontana di Trevi", 41.901, 12.483], ["Veneza · Grande Canal", 45.440, 12.335], ["Dubai · Marina", 25.080, 55.140],
    ["Sydney · Harbour Bridge", -33.852, 151.211], ["Lisboa · Praça do Comércio", 38.708, -9.137], ["Cancún · praia", 21.161, -86.851], ["Jerusalém", 31.778, 35.235], ["Kyiv · Maidan", 50.450, 30.524], ["Cidade do Cabo", -33.906, 18.420],
    ["Madri · Puerta del Sol", 40.417, -3.704], ["Berlim · Portão de Brandemburgo", 52.516, 13.378], ["Amsterdã · Praça Dam", 52.373, 4.893], ["Brasília · Esplanada", -15.794, -47.882], ["Belo Horizonte · Praça da Liberdade", -19.932, -43.938], ["Buenos Aires · Obelisco", -34.604, -58.382], ["Cidade do México · Zócalo", 19.433, -99.133]];

  const CAMADAS = {
    guerras: { nome: "Guerras e tensões", cor: "#ff5468", icone: "⚔", cada: 3600000, async buscar() {
      return CONFLITOS.map(([titulo, la, lo, consulta]) => ({ lon: lo, lat: la, titulo, resumo: "toque para ver as notícias de agora", consulta, linhas: [["Situação", "veja as últimas manchetes abaixo"]] }));
    } },
    cameras: { nome: "Câmeras ao vivo", cor: "#4dffa6", icone: "◉", cada: 3600000, async buscar() {
      const pontos = [...CAMERAS, ...CAMERAS_EXEMPLOS.map(([titulo, la, lo]) => [titulo, la, lo])].map(([titulo, la, lo]) => ({ lon: lo, lat: la, titulo, resumo: "câmera pública", camera: titulo, linhas: [["Tipo", "catálogo público"]] }));
      try {
        catalogoCameras ||= await json("/olho-catalogo.json");
        pontos.push(...catalogoCameras.map(c => ({lon:c.lon, lat:c.lat, titulo:c.local + " · " + c.titulo,
          resumo:c.operador, video:c.video, linhas:[["Operador",c.operador],["Local",c.local]]})));
      } catch {}
      try {
        transito ||= (await json("/olho-cameras.json")).map(([titulo, regiao, la, lo, foto]) => ({ lat: la, lon: lo, titulo, resumo: regiao, foto, miudo: true, linhas: [["Fonte", regiao], ["Tipo", "câmera de trânsito oficial"]] }));
        pontos.push(...transito);
      } catch {}
      return pontos;
    } },
    iss: { nome: "Estação espacial", cor: "#7dffea", icone: "🛰", cada: 5000, async buscar() {
      const d = await json("https://api.wheretheiss.at/v1/satellites/25544");
      return [{ lon: d.longitude, lat: d.latitude, titulo: "Estação Espacial Internacional", resumo: Math.round(d.altitude) + " km de altitude",
        linhas: [["Velocidade", Math.round(d.velocity).toLocaleString("pt-BR") + " km/h"], ["Altitude", Math.round(d.altitude) + " km"], ["Situação", d.visibility === "daylight" ? "iluminada pelo Sol" : "na sombra da Terra"]] }];
    } },
    sismos: { nome: "Terremotos 24 h", cor: "#ff9b5c", icone: "◎", cada: 180000, async buscar() {
      const d = await json("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson");
      return d.features.sort((a, b) => b.properties.mag - a.properties.mag).slice(0, 120).map((f) => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], forca: f.properties.mag,
        titulo: "Magnitude " + f.properties.mag.toFixed(1), resumo: f.properties.place || "", linhas: [["Local", f.properties.place || "—"], ["Quando", quando(f.properties.time)], ["Profundidade", Math.round(f.geometry.coordinates[2]) + " km"]] }));
    } },
    eventos: { nome: "Eventos da natureza", cor: "#ffdf75", icone: "▲", cada: 600000, async buscar() {
      const d = await json("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=120&days=30");
      const tipos = { Wildfires: "Incêndio", "Severe Storms": "Tempestade", Volcanoes: "Vulcão", "Sea and Lake Ice": "Gelo no mar", Floods: "Enchente", Earthquakes: "Terremoto" };
      return d.events.flatMap((e) => {
        const g = e.geometry.at(-1);
        if (g?.type !== "Point") return [];
        const tipo = tipos[e.categories?.[0]?.title] || e.categories?.[0]?.title || "Evento";
        return [{ lon: g.coordinates[0], lat: g.coordinates[1], titulo: tipo, resumo: e.title, linhas: [["Nome", e.title], ["Último registro", quando(g.date)], ["Fonte", "NASA EONET"]] }];
      });
    } },
    voos: { nome: "Voos ao vivo (no centro)", cor: "#ffe08a", icone: "✈", cada: 15000, async buscar() {
      // os aviões do pedaço do mundo que está no meio da tela (raio de uns 460 km)
      const d = await json("/api/avioes?lat=" + lat.toFixed(2) + "&lon=" + lon.toFixed(2));
      return d.map((a) => ({ lon: a.lon, lat: a.lat, rumo: a.rumo, aviao: true, titulo: "Voo " + a.voo, resumo: [a.tipo, a.alt === "ground" ? "no chão" : a.alt ? Math.round(a.alt * .3048).toLocaleString("pt-BR") + " m" : ""].filter(Boolean).join(" · "),
        linhas: [["Aeronave", a.tipo || "—"], ["Altitude", a.alt === "ground" ? "no chão" : a.alt ? Math.round(a.alt * .3048).toLocaleString("pt-BR") + " m" : "—"], ["Velocidade", a.vel ? Math.round(a.vel * 1.852) + " km/h" : "—"], ["Rumo", Math.round(a.rumo) + "°"]] }));
    } },
    lancamentos: { nome: "Próximos lançamentos", cor: "#c79bff", icone: "🚀", cada: 900000, async buscar() {
      const d = await json("https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=8&mode=list");
      const lista = d.results?.[0]?.pad?.latitude != null ? d : await json("https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=8");
      return lista.results.flatMap((l) => (l.pad?.latitude == null ? [] : [{ lon: Number(l.pad.longitude), lat: Number(l.pad.latitude), titulo: l.name, resumo: quando(l.net),
        linhas: [["Quando", quando(l.net)], ["Base", l.pad.location?.name || l.pad.name || "—"], ["Situação", l.status?.name || "—"]] }]));
    } },
    starlink: { nome: "Satélites Starlink", cor: "#59cbff", icone: "✦", cada: 20000, async buscar() {
      if (!window.satellite) await new Promise((ok, erro) => { const s = document.createElement("script"); s.src = "/atlasJ/satellite.min.js"; s.onload = ok; s.onerror = erro; document.head.append(s); });
      if (!this.tle) {
        // a fonte só libera o arquivo de vez em quando: guarda uma amostra da última lista boa
        let guardado = null;
        try { guardado = JSON.parse(localStorage.getItem("jarvis.starlink")); } catch {}
        if (!guardado || Date.now() - guardado.quando > 6 * 3600e3) {
          try {
            const t = (await (await pegar("https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle")).text()).trim().split(/\r?\n/);
            const todos = [];
            for (let i = 0; i + 2 < t.length; i += 3) todos.push([t[i].trim(), t[i + 1], t[i + 2]]);
            const passo = Math.max(1, Math.floor(todos.length / 700));
            guardado = { quando: Date.now(), total: todos.length, lista: todos.filter((_, i) => i % passo === 0) };
            localStorage.setItem("jarvis.starlink", JSON.stringify(guardado));
          } catch (e) { if (!guardado) throw e; }
        }
        this.total = guardado.total;
        this.tle = guardado.lista.map(([nome, a, b]) => [nome, window.satellite.twoline2satrec(a, b)]);
      }
      const agora = new Date(), gmst = window.satellite.gstime(agora);
      return this.tle.flatMap(([nome, rec]) => {
        const p = window.satellite.propagate(rec, agora).position;
        if (!p) return [];
        const g = window.satellite.eciToGeodetic(p, gmst);
        return [{ lon: window.satellite.degreesLong(g.longitude), lat: window.satellite.degreesLat(g.latitude), titulo: nome, resumo: Math.round(g.height) + " km", miudo: true,
          linhas: [["Altitude", Math.round(g.height) + " km"], ["Em órbita", this.total.toLocaleString("pt-BR") + " satélites no total"]] }];
      });
    } },
  };

  let host = null, raiz = null, canvas, g, lateral, ficha, listaEl, aviso, campo;
  let lon = -46, lat = -14, zoom = 1, alvo = null, gira = true, arrasto = null, inercia = [0, 0];
  const falhas = {};
  let terra = null, costas = [], pontos = [], ligadas = new Set(["iss", "sismos", "guerras"]), dados = {}, timers = {}, marcado = null, casa = null, rastro = [], vivo = false, foco = "sismos";

  // --------------------------------------------------------- mapa
  async function carregarMapa() {
    if (terra) return;
    const m = await json("/atlasJ/land-110m.json");
    const { scale: s, translate: t } = m.transform;
    const arcos = m.arcs.map((a) => { let x = 0, y = 0; return a.map(([u, v]) => [(x += u) * s[0] + t[0], (y += v) * s[1] + t[1]]); });
    costas = arcos;
    const anel = (ids) => ids.flatMap((i) => (i < 0 ? [...arcos[~i]].reverse() : arcos[i]));
    const geos = m.objects.land.geometries || [m.objects.land];
    // máscara plana: pinta os continentes e depois sorteia os pontos que caem em terra
    const c = document.createElement("canvas"); c.width = 720; c.height = 360;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#fff";
    for (const geo of geos) for (const poligono of geo.type === "Polygon" ? [geo.arcs] : geo.arcs) {
      x.beginPath();
      for (const ids of poligono) anel(ids).forEach(([px, py], i) => x[i ? "lineTo" : "moveTo"]((px + 180) * 2, (90 - py) * 2));
      x.fill("evenodd");
    }
    const mascara = x.getImageData(0, 0, 720, 360).data;
    for (let la = -84; la <= 84; la += 1.25) {
      const passo = 1.25 / Math.max(.12, Math.cos(la * rad));
      for (let lo = -180; lo < 180; lo += passo) if (mascara[(Math.round((90 - la) * 2) * 720 + Math.round((lo + 180) * 2) % 720) * 4 + 3] > 100) pontos.push([lo, la]);
    }
    terra = true;
  }

  // --------------------------------------------------------- projeção
  const medidas = () => ({ W: canvas.clientWidth, H: canvas.clientHeight });
  const raio = () => { const { W, H } = medidas(); return Math.min(W, H) * .42 * zoom; };
  function projeta(lo, la, alto = 1) {
    const { W, H } = medidas(), R = raio() * alto, a = (lo - lon) * rad, b = la * rad, c = lat * rad;
    const z = Math.sin(c) * Math.sin(b) + Math.cos(c) * Math.cos(b) * Math.cos(a);
    return [W / 2 + R * Math.cos(b) * Math.sin(a), H / 2 - R * (Math.cos(c) * Math.sin(b) - Math.sin(c) * Math.cos(b) * Math.cos(a)), z];
  }
  function inverte(x, y) {
    const { W, H } = medidas(), R = raio(), px = (x - W / 2) / R, py = (H / 2 - y) / R, ro = Math.hypot(px, py);
    if (ro > 1) return null;
    const c = Math.asin(ro), la0 = lat * rad;
    const la = Math.asin(Math.cos(c) * Math.sin(la0) + (ro ? (py * Math.sin(c) * Math.cos(la0)) / ro : 0));
    const lo = lon * rad + Math.atan2(px * Math.sin(c), ro * Math.cos(la0) * Math.cos(c) - py * Math.sin(la0) * Math.sin(c));
    return [((((lo * grau + 180) % 360) + 360) % 360) - 180, la * grau];
  }
  function sol() {  // ponto onde o Sol está a pino agora
    const d = new Date(), dia = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
    return [(12 - (d.getUTCHours() + d.getUTCMinutes() / 60)) * 15, -23.44 * Math.cos((2 * Math.PI * (dia + 10)) / 365)];
  }

  // --------------------------------------------------------- desenho
  function desenhar(t) {
    if (!vivo) return;
    requestAnimationFrame(desenhar);
    const { W, H } = medidas(), k = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(W * k)) { canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    if (alvo) {  // voo suave até o lugar
      let dl = ((alvo[0] - lon + 540) % 360) - 180;
      lon += dl * .07; lat += (alvo[1] - lat) * .07; zoom += (alvo[2] - zoom) * .06;
      if (Math.abs(dl) < .2 && Math.abs(alvo[1] - lat) < .2) alvo = null;
    } else if (!arrasto) {
      lon -= inercia[0]; lat = Math.max(-85, Math.min(85, lat + inercia[1]));
      inercia = inercia.map((v) => v * .93);
      if (gira && Math.abs(inercia[0]) < .05) lon += .05 / zoom;
    }
    lon = ((((lon + 180) % 360) + 360) % 360) - 180;
    const R = raio(), cx = W / 2, cy = H / 2;
    const brilho = g.createRadialGradient(cx, cy, R * .9, cx, cy, R * 1.28);
    brilho.addColorStop(0, "#1f9dff55"); brilho.addColorStop(1, "#1f9dff00");
    g.fillStyle = brilho; g.beginPath(); g.arc(cx, cy, R * 1.28, 0, 7); g.fill();
    const mar = g.createRadialGradient(cx - R * .35, cy - R * .35, R * .1, cx, cy, R);
    mar.addColorStop(0, "#0e4a9c"); mar.addColorStop(.75, "#06214f"); mar.addColorStop(1, "#0a3f7d");
    g.fillStyle = mar; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    // grade
    g.strokeStyle = "#4fb8ff22"; g.lineWidth = 1; g.beginPath();
    const linha = (lista) => { let antes = false; for (const [lo, la] of lista) { const [x, y, z] = projeta(lo, la); if (z > 0) antes ? g.lineTo(x, y) : g.moveTo(x, y); antes = z > 0; } };
    for (let lo = -180; lo < 180; lo += 20) linha(Array.from({ length: 61 }, (_, i) => [lo, i * 3 - 90]));
    for (let la = -60; la <= 60; la += 20) linha(Array.from({ length: 121 }, (_, i) => [i * 3 - 180, la]));
    g.stroke();
    // continentes em pontos, mais fracos onde é noite
    const [sl, sb] = sol(), sb_ = sb * rad, tam = Math.max(1.1, R / 190);
    for (const [lo, la] of pontos) {
      const [x, y, z] = projeta(lo, la);
      if (z <= 0 || x < -5 || x > W + 5 || y < -5 || y > H + 5) continue;
      const dia = Math.sin(la * rad) * Math.sin(sb_) + Math.cos(la * rad) * Math.cos(sb_) * Math.cos((lo - sl) * rad);
      g.globalAlpha = (.3 + .7 * z) * (dia > 0 ? 1 : .42);
      g.fillStyle = dia > 0 ? "#8fe3ff" : "#3a78c8";
      g.fillRect(x - tam / 2, y - tam / 2, tam, tam);
    }
    g.globalAlpha = 1;
    g.strokeStyle = "#7fdcff66"; g.lineWidth = .8; g.beginPath(); costas.forEach(linha); g.stroke();
    g.strokeStyle = "#8ff0ff"; g.lineWidth = 1.6; g.shadowColor = "#35d8ff"; g.shadowBlur = 18; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.shadowBlur = 0;
    // anéis girando em volta, como no anel do JARVIS
    for (const [fator, vel, arco] of [[1.09, .00018, 1.4], [1.15, -.00012, .8]]) {
      g.strokeStyle = "#35d8ff55"; g.lineWidth = 1.4; g.beginPath(); g.arc(cx, cy, R * fator, t * vel, t * vel + arco); g.stroke();
      g.beginPath(); g.arc(cx, cy, R * fator, t * vel + 3.14, t * vel + 3.14 + arco); g.stroke();
    }
    // camadas
    for (const id of ligadas) {
      const camada = CAMADAS[id], alto = id === "iss" || id === "starlink" ? 1.06 : 1;
      if (id === "iss" && rastro.length > 1) {
        g.strokeStyle = camada.cor + "99"; g.setLineDash([4, 5]); g.beginPath();
        let antes = false; for (const [lo, la] of rastro) { const [x, y, z] = projeta(lo, la, alto); if (z > 0) antes ? g.lineTo(x, y) : g.moveTo(x, y); antes = z > 0; }
        g.stroke(); g.setLineDash([]);
      }
      for (const [i, p] of (dados[id] || []).entries()) {
        const [x, y, z] = projeta(p.lon, p.lat, alto);
        p.tela = z > 0 ? [x, y] : null;
        if (z <= 0) continue;
        g.fillStyle = camada.cor;
        if (p.miudo) { g.fillRect(x - 1.2, y - 1.2, 2.4, 2.4); continue; }
        if (p.aviao) {  // setinha apontando pro rumo
          g.save(); g.translate(x, y); g.rotate((p.rumo || 0) * rad);
          g.beginPath(); g.moveTo(0, -6); g.lineTo(4, 5); g.lineTo(0, 2.5); g.lineTo(-4, 5); g.closePath(); g.fill(); g.restore();
          if (zoom > 2.8) { g.font = "9px Consolas"; g.fillText(p.titulo.slice(4), x + 7, y + 3); }
          continue;
        }
        const r = p.forca ? 2 + Math.max(0, p.forca - 2) * 1.5 : 4.5, pulso = (t / 1400 + i * .17) % 1;
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.strokeStyle = camada.cor; g.globalAlpha = 1 - pulso; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r + pulso * 15, 0, 7); g.stroke(); g.globalAlpha = 1;
        if (id === "iss") { g.font = "700 11px Consolas"; g.fillStyle = "#eaffff"; g.fillText("ISS", x + 11, y - 8); }
      }
    }
    for (const [ponto, nome, cor] of [[casa, "VOCÊ", "#4dffa6"], [marcado, marcado?.nome, "#ffffff"]]) {
      if (!ponto) continue;
      const [x, y, z] = projeta(ponto.lon, ponto.lat);
      if (z <= 0) continue;
      g.strokeStyle = cor; g.lineWidth = 1.6; g.beginPath(); g.arc(x, y, 9 + Math.sin(t / 260) * 2, 0, 7); g.moveTo(x, y - 15); g.lineTo(x, y - 6); g.moveTo(x, y + 6); g.lineTo(x, y + 15);
      g.moveTo(x - 15, y); g.lineTo(x - 6, y); g.moveTo(x + 6, y); g.lineTo(x + 15, y); g.stroke();
      g.font = "700 11px Consolas"; g.fillStyle = cor; g.fillText(String(nome || "").toUpperCase().slice(0, 26), x + 17, y - 9);
    }
  }

  // --------------------------------------------------------- painéis
  function mostrarFicha(titulo, subtitulo, linhas) {
    ficha.textContent = "";
    ficha.hidden = false;
    const x = cria("button", "x", ficha, "✕"); x.type = "button"; x.onclick = () => { ficha.hidden = true; marcado = null; };
    cria("small", "", ficha, subtitulo);
    cria("h3", "", ficha, titulo);
    for (const [r, v] of linhas) { const l = cria("div", "par", ficha); cria("span", "", l, r); cria("b", "", l, v); }
  }
  const link = (pai, texto, url) => { const a = cria("a", "ligar", pai, texto); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; return a; };
  const FONTES_CAMERAS = [
    ["CameraFTP", "https://www.cameraftp.com/cameraftp/publish/publishedcameras.aspx"],
    ["SkylineWebcams", "https://www.skylinewebcams.com/en.html"],
    ["Webcamera24", "https://webcamera24.com/pt/"],
  ];
  const CAMERAS_EXEMPLOS = [
    ["Roma · Piazza di Spagna", 41.906, 12.482, "SkylineWebcams", "https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/piazza-di-spagna.html"],
    ["Tóquio · Rainbow Bridge", 35.639, 139.763, "Webcamera24", "https://webcamera24.com/pt/camera/japan/rainbow-bridge-tokyo-skyline-odaiba/"],
  ];
  function fontesCameras(pai) {
    for (const [nome, url] of FONTES_CAMERAS) link(pai, "◉ " + nome + " · catálogo público", url);
  }
  let catalogoCameras = null, painelCameras = null;
  async function mostrarCatalogoCameras() {
    if (painelCameras) { painelCameras.remove(); painelCameras = null; return; }
    const painel = painelCameras = cria("section", "catalogo-cameras", raiz.querySelector(".base"));
    const cab = cria("header", "", painel);
    cria("strong", "", cab, "CÂMERAS");
    const fechar = cria("button", "", cab, "✕ Fechar");
    fechar.onclick = () => { painel.remove(); painelCameras = null; };
    const busca = cria("input", "", painel); busca.placeholder = "Filtrar por local ou operador";
    const corpo = cria("div", "catalogo-corpo", painel);
    corpo.textContent = "Carregando câmeras…";
    try {
      catalogoCameras ||= await json("/olho-catalogo.json");
      function render() {
        corpo.textContent = "";
        const grupos = new Map();
        for (const c of catalogoCameras) {
          const local = c.local || c.titulo;
          if (!(local + " " + c.titulo + " " + c.operador).toLowerCase().includes(busca.value.toLowerCase())) continue;
          if (!grupos.has(local)) grupos.set(local, []);
          grupos.get(local).push(c);
        }
        for (const [local, cameras] of [...grupos].sort((a,b) => a[0].localeCompare(b[0]))) {
          cria("h4", "", corpo, local);
          const grade = cria("div", "grade-cameras", corpo);
          for (const c of cameras) {
            const card = cria("div", "card-camera", grade);
            cria("b", "", card, c.titulo);
            cria("p", "", card, c.operador);
            const play = cria("button", "", card, "▶ Reproduzir");
            play.onclick = () => {
              if (card.querySelector("iframe")) { card.querySelector("iframe").remove(); return; }
              const player = cria("iframe", "", card);
              player.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(c.video) + "?autoplay=1";
              player.title = c.titulo; player.allow = "autoplay; encrypted-media; picture-in-picture";
              player.allowFullscreen = true;
            };
          }
        }
        if (!grupos.size) corpo.textContent = "Nenhuma câmera encontrada.";
      }
      busca.oninput = render; render();
    } catch { corpo.textContent = "Não foi possível carregar o catálogo."; }
  }
  // ---------------- câmeras de trânsito: foto que se renova, favoritas, vizinhas e mural
  let transito = null, mural = null;
  const favoritas = () => { try { return JSON.parse(localStorage.getItem("olho.favoritas")) || []; } catch { return []; } };
  function fotoViva(pai, c, cls) {
    const img = cria("img", cls, pai);
    img.referrerPolicy = "no-referrer"; img.alt = c.titulo; img.loading = "lazy";
    const renovar = () => (img.src = c.foto + (c.foto.includes("?") ? "&" : "?") + "t=" + Date.now());
    img.onerror = () => { img.alt = "câmera sem imagem agora"; };
    renovar();
    const relogio = setInterval(() => (img.isConnected && vivo ? renovar() : clearInterval(relogio)), 15000);
    return img;
  }
  const proximas = (lugar, n = 9) => (transito || []).map((c) => [distancia(lugar, c), c]).sort((a, b) => a[0] - b[0]).slice(0, n);
  function abrirMural(titulo, lista) {  // lista: [distância em km ou null, câmera]
    mural?.remove();
    const painel = mural = cria("section", "catalogo-cameras", raiz.querySelector(".base"));
    const cab = cria("header", "", painel);
    cria("strong", "", cab, titulo);
    cria("button", "", cab, "✕ Fechar").onclick = () => painel.remove();
    const corpo = cria("div", "catalogo-corpo", painel);
    if (!lista.length) return void (corpo.textContent = "Nenhuma câmera aqui. Ligue a camada de câmeras ou marque favoritas com ★.");
    const grade = cria("div", "grade-cameras", corpo);
    for (const [km, c] of lista) {
      const card = cria("div", "card-camera", grade);
      fotoViva(card, c, "foto-camera");
      cria("b", "", card, c.titulo);
      cria("p", "", card, c.resumo + (km == null ? "" : " · " + (km < 10 ? km.toFixed(1) : Math.round(km)) + " km"));
      cria("button", "", card, "Ver no globo").onclick = () => { painel.remove(); escolher(c, CAMADAS.cameras); voar(c.lon, c.lat, 6); };
    }
  }
  async function comCameras(fazer) {
    if (!ligadas.has("cameras")) ligar("cameras", true);
    if (!transito) await CAMADAS.cameras.buscar();
    fazer();
  }
  function fichaTransito(c) {
    fotoViva(ficha, c, "foto-camera");
    const marcada = () => favoritas().some((f) => f.foto === c.foto);
    const estrela = cria("button", "ligar", ficha, marcada() ? "★ Favorita" : "☆ Favoritar");
    estrela.onclick = () => {
      const resto = favoritas().filter((f) => f.foto !== c.foto);
      localStorage.setItem("olho.favoritas", JSON.stringify(marcada() ? resto : [...resto, { titulo: c.titulo, resumo: c.resumo, lat: c.lat, lon: c.lon, foto: c.foto, linhas: c.linhas }].slice(-60)));
      estrela.textContent = marcada() ? "★ Favorita" : "☆ Favoritar";
    };
    cria("button", "ligar", ficha, "▦ Câmeras vizinhas").onclick = () => abrirMural("VIZINHAS DE " + c.titulo.toUpperCase(), proximas(c));
  }
  function abrirCameras(lugar) {
    const t = encodeURIComponent(lugar.replace(" · ", " ") + " webcam ao vivo");
    link(ficha, "▶ Ver câmeras ao vivo (YouTube)", "https://www.youtube.com/results?search_query=" + t + "&sp=EgJAAQ%253D%253D");
    link(ficha, "▶ Outras câmeras públicas", "https://www.google.com/search?q=" + t);
    fontesCameras(ficha);
    for (const [titulo, , , fonte, url] of CAMERAS_EXEMPLOS) {
      if (titulo.toLowerCase().split(" · ")[0] === lugar.toLowerCase().split(" · ")[0])
        link(ficha, "▶ " + titulo + " · " + fonte, url);
    }
  }
  async function noticiasDe(consulta) {
    const caixa = cria("div", "news", ficha, "Buscando as notícias de agora…");
    try {
      const itens = await json("/api/manchetes?q=" + encodeURIComponent(consulta));
      caixa.textContent = "";
      if (!itens.length) return void (caixa.textContent = "Sem manchetes nos últimos dias.");
      for (const [fonte, titulo, url] of itens.slice(0, 4)) {
        const d = cria("div", "noticia", caixa);
        cria("small", "", d, fonte);
        if (/^https:\/\//.test(url || "")) link(d, titulo, url); else cria("span", "", d, titulo);
      }
    } catch { caixa.textContent = "Não consegui buscar as manchetes."; }
  }
  const voar = (lo, la, z = Math.max(zoom, 1.45)) => { alvo = [lo, la, z]; inercia = [0, 0]; gira = false; raiz.querySelector(".girar")?.classList.remove("on"); };
  function escolher(p, camada) {
    marcado = null;
    mostrarFicha(p.titulo, camada.nome, p.linhas);
    if (p.camera) abrirCameras(p.camera);
    if (p.foto) fichaTransito(p);
    if (p.video && /^[\w-]{11}$/.test(p.video)) {
      const player = cria("iframe", "video-camera", ficha);
      player.src = "https://www.youtube-nocookie.com/embed/" + p.video;
      player.title = p.titulo; player.allow = "autoplay; encrypted-media; picture-in-picture";
      player.allowFullscreen = true;
    }
    if (p.consulta) noticiasDe(p.consulta);
    voar(p.lon, p.lat);
  }
  function listar() {
    listaEl.textContent = "";
    const id = ligadas.has(foco) ? foco : [...ligadas][0];
    if (!id) return void cria("p", "vazio", listaEl, "Ligue uma camada para ver os dados.");
    cria("h4", "", listaEl, CAMADAS[id].nome + " · " + (dados[id]?.length ?? "…"));
    if (falhas[id] && !dados[id]?.length) cria("p", "vazio", listaEl, falhas[id]);
    for (const p of (dados[id] || []).slice(0, id === "starlink" ? 20 : 40)) {
      const b = cria("button", "item", listaEl); b.type = "button";
      cria("b", "", b, p.titulo); cria("span", "", b, p.resumo);
      b.onclick = () => escolher(p, CAMADAS[id]);
    }
  }
  async function atualizar(id) {
    const camada = CAMADAS[id];
    try {
      const novo = await camada.buscar();
      if (!ligadas.has(id) || !vivo) return;
      dados[id] = novo;
      delete falhas[id];
      if (id === "iss" && novo[0]) { rastro.push([novo[0].lon, novo[0].lat]); if (rastro.length > 200) rastro.shift(); }
      aviso.textContent = "Atualizado " + new Date().toLocaleTimeString("pt-BR");
    } catch (e) {
      if (!vivo) return;
      dados[id] = dados[id] || [];
      falhas[id] = "A fonte não respondeu agora. Tento de novo sozinho.";
      aviso.textContent = camada.nome + ": a fonte não respondeu" + (String(e.message).includes("429") ? " (limite de consultas, tente daqui a pouco)" : "") + ".";
    }
    listar();
  }
  function ligar(id, sim) {
    clearInterval(timers[id]);
    ligadas[sim ? "add" : "delete"](id);
    raiz.querySelector('[data-c="' + id + '"]')?.classList.toggle("on", sim);
    if (sim && id === "voos") { gira = false; raiz.querySelector(".girar")?.classList.remove("on"); if (zoom < 2.6) alvo = [lon, lat, 2.8]; }
    if (sim) { foco = id; atualizar(id); timers[id] = setInterval(() => atualizar(id), CAMADAS[id].cada); }
    listar();
  }

  // --------------------------------------------------------- lugares
  const distancia = (a, b) => 6371 * Math.acos(Math.min(1, Math.sin(a.lat * rad) * Math.sin(b.lat * rad) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((a.lon - b.lon) * rad)));
  async function geocodificar(nome) {
    const d = await json("https://geocoding-api.open-meteo.com/v1/search?count=1&language=pt&name=" + encodeURIComponent(nome));
    const r = d.results?.[0];
    return r ? { lon: r.longitude, lat: r.latitude, nome: r.name, regiao: [r.admin1, r.country].filter(Boolean).join(", "), gente: r.population } : null;
  }
  async function verLugar(lugar) {
    marcado = lugar;
    const base = [["Coordenadas", lugar.lat.toFixed(2) + "°, " + lugar.lon.toFixed(2) + "°"]];
    mostrarFicha(lugar.nome, lugar.regiao || "Ponto do globo", [...base, ["Clima", "consultando…"]]);
    try {
      const d = await json("https://api.open-meteo.com/v1/forecast?timezone=auto&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&latitude=" + lugar.lat.toFixed(3) + "&longitude=" + lugar.lon.toFixed(3));
      if (marcado !== lugar) return;
      const c = d.current, dia = d.daily;
      const linhas = [["Agora", Math.round(c.temperature_2m) + "° · " + (TEMPO[c.weather_code] || "—")], ["Mín / máx", Math.round(dia.temperature_2m_min[0]) + "° / " + Math.round(dia.temperature_2m_max[0]) + "°"],
        ["Chance de chuva", (dia.precipitation_probability_max[0] ?? "—") + "%"], ["Vento", Math.round(c.wind_speed_10m) + " km/h"], ["Umidade", c.relative_humidity_2m + "%"],
        ["Hora local", new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: d.timezone })]];
      if (lugar.gente) linhas.push(["População", lugar.gente.toLocaleString("pt-BR")]);
      if (casa) linhas.push(["Distância de você", Math.round(distancia(casa, lugar)).toLocaleString("pt-BR") + " km"]);
      mostrarFicha(lugar.nome, lugar.regiao || "Ponto do globo", [...linhas, ...base]);
      if (lugar.nome !== "Ponto selecionado") { abrirCameras(lugar.nome); noticiasDe(lugar.nome); }
    } catch {
      if (marcado === lugar) mostrarFicha(lugar.nome, lugar.regiao || "Ponto do globo", [...base, ["Clima", "a fonte não respondeu"]]);
    }
  }
  async function procurar(nome) {
    nome = String(nome || "").trim();
    if (!nome) return;
    aviso.textContent = "Procurando " + nome + "…";
    try {
      const lugar = await geocodificar(nome);
      if (!lugar) return void (aviso.textContent = "Não achei “" + nome + "”.");
      aviso.textContent = "";
      voar(lugar.lon, lugar.lat, 2.1);
      verLugar(lugar);
    } catch { aviso.textContent = "A busca de lugares não respondeu."; }
  }

  // --------------------------------------------------------- tela
  function montar() {
    host = document.createElement("div");
    host.id = "olho";
    host.style.cssText = "position:fixed;inset:0;z-index:97";
    raiz = host.attachShadow({ mode: "open" });
    cria("style", "", raiz).textContent = `
    *{box-sizing:border-box}.base{position:absolute;inset:0;display:grid;grid-template:64px 1fr / 250px 1fr 300px;color:#e4f6ff;font:13px/1.45 'Segoe UI',system-ui,sans-serif;animation:entra .5s;
      background:linear-gradient(#4daaff0f 1px,transparent 1px),linear-gradient(90deg,#4daaff0f 1px,transparent 1px),radial-gradient(ellipse at 50% 50%,#08306e,#021132 55%,#01040f);background-size:46px 46px,46px 46px,100% 100%}
    header{grid-column:1/4;display:flex;align-items:center;gap:14px;padding:0 20px;border-bottom:1px solid #27d3fc55;background:#020d2ecc}
    header strong{font:700 17px Consolas;letter-spacing:.34em;text-shadow:0 0 14px #35d8ff}header em{font:600 10px Consolas;font-style:normal;letter-spacing:.2em;color:#35d8ff}
    form{margin-left:auto;display:flex;gap:8px}input{width:300px;padding:9px 14px;border-radius:20px;border:1px solid #27d3fc66;background:#031438;color:#fff;font:inherit;outline:none}input:focus{box-shadow:0 0 12px #27d3fc88}
    button{font:inherit;color:inherit;cursor:pointer;background:#06225599;border:1px solid #27d3fc55;border-radius:18px;padding:7px 14px}button:hover{border-color:#63e6ff;box-shadow:0 0 10px #27d3fc66}
    aside{overflow:auto;scrollbar-width:thin;padding:14px;background:#03123aaa;border-right:1px solid #27d3fc33}aside.dir{border-right:0;border-left:1px solid #27d3fc33}
    h4{margin:4px 0 10px;font:700 10px Consolas;letter-spacing:.24em;text-transform:uppercase;color:#5ee4ff}
    .camada{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border-radius:10px;margin-bottom:7px;opacity:.6}.camada i{font-style:normal;width:20px;text-align:center}
    .camada.on{opacity:1;border-color:var(--cor);box-shadow:0 0 14px color-mix(in srgb,var(--cor) 45%,transparent);background:linear-gradient(90deg,color-mix(in srgb,var(--cor) 22%,transparent),#06225599)}
    .ctrl{display:flex;flex-wrap:wrap;gap:7px;margin-bottom:14px}.ctrl .on{background:#0d5fae}
    .item{display:block;width:100%;text-align:left;border-radius:10px;margin-bottom:6px;animation:surge .35s both}.item b{display:block}.item span{display:block;font-size:11.5px;color:#a7cbe8}
    main{position:relative;min-width:0;min-height:0}canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab;touch-action:none}canvas:active{cursor:grabbing}
    .ficha{position:absolute;left:16px;bottom:16px;width:290px;padding:16px;border:1px solid #27d3fc88;border-radius:14px;background:linear-gradient(155deg,#0a2f78f2,#04153ff2);box-shadow:0 0 30px #1d9bff44;animation:surge .35s both}
    .ficha small{font:700 10px Consolas;letter-spacing:.2em;text-transform:uppercase;color:#5ee4ff}.ficha h3{margin:4px 30px 10px 0;font-size:18px;line-height:1.2}
    .ficha .x{position:absolute;right:10px;top:10px;padding:3px 9px}.par{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #27d3fc26;padding:6px 0}.par span{color:#9fd8ff}.par b{text-align:right}
    .ficha{max-height:calc(100% - 40px);overflow:auto;scrollbar-width:thin;width:320px}
    a{color:#8ff0ff}.ligar{display:block;margin-top:8px;padding:7px 12px;border:1px solid #27d3fc77;border-radius:18px;text-decoration:none;text-align:center}
    .news{margin-top:10px;color:#a7cbe8}.noticia{border-top:1px solid #27d3fc26;padding:7px 0}.noticia a{display:block;margin:0;padding:0;border:0;text-align:left;text-decoration:none;color:#e4f6ff}.noticia small{letter-spacing:.14em}
    .aviso{position:absolute;right:16px;bottom:14px;font:600 11px Consolas;color:#9fdcff;text-align:right;max-width:50%}
    .dica{position:absolute;left:0;right:0;top:10px;text-align:center;font:600 10px Consolas;letter-spacing:.2em;color:#7fc4ee;pointer-events:none}.vazio{color:#a7cbe8}
    .catalogo-cameras{position:absolute;inset:5%;z-index:5;background:#03132d;border:1px solid #27d3fc88;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:10px}
    .catalogo-cameras header{min-height:45px;justify-content:space-between}
    .catalogo-corpo{overflow:auto;flex:1;padding:10px}
    .grade-cameras{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-bottom:20px}
    .card-camera{border:1px solid #27d3fc55;border-radius:12px;padding:12px;background:#08204a}
    .card-camera p{color:#a7cbe8}.card-camera iframe{display:block;width:100%;aspect-ratio:16/9;border:0;margin-top:8px}
    .foto-camera{display:block;width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;margin:8px 0;background:#010a1c;color:#a7cbe8}
    header button,header strong,header em{white-space:nowrap}header button{padding:7px 10px}header input{width:190px;min-width:0}form{min-width:0}@media(max-width:1200px){header em{display:none}header{gap:8px}}
    .video-camera{width:100%;aspect-ratio:16/9;border:0;margin-top:10px}
    @keyframes entra{from{opacity:0}}@keyframes surge{from{opacity:0;transform:translateY(12px)}}
    @media(max-width:1100px){.base{grid-template:64px 1fr / 190px 1fr 230px}input{width:190px}}`;
    const base = cria("div", "base", raiz), topo = cria("header", "", base);
    cria("strong", "", topo, "OLHO DE DEUS"); cria("em", "", topo, "· VISÃO GLOBAL AO VIVO");
    cria("button", "", topo, "Câmeras por local").onclick = mostrarCatalogoCameras;
    cria("button", "", topo, "▦ Perto daqui").onclick = () => comCameras(() => { const meio = { lat, lon }; abrirMural("CÂMERAS PERTO DO CENTRO DO GLOBO", proximas(meio, 12)); });
    cria("button", "", topo, "★ Favoritas").onclick = () => abrirMural("FAVORITAS", favoritas().map((c) => [null, c]));
    cria("button", "", topo, "🎲 Surpresa").onclick = () => comCameras(() => { const c = transito?.[Math.floor(Math.random() * transito.length)]; if (c) { escolher(c, CAMADAS.cameras); voar(c.lon, c.lat, 6); } });
    const form = cria("form", "", topo);
    campo = cria("input", "", form); campo.placeholder = "Buscar cidade ou país"; campo.maxLength = 60;
    cria("button", "", form, "Ir").type = "submit";
    form.onsubmit = (e) => { e.preventDefault(); procurar(campo.value); campo.blur(); };
    const sair = cria("button", "", topo, "✕ Voltar ao JARVIS"); sair.type = "button"; sair.onclick = fechar;

    lateral = cria("aside", "", base);
    cria("h4", "", lateral, "Controles");
    const ctrl = cria("div", "ctrl", lateral);
    const botao = (texto, fn, cls = "") => { const b = cria("button", cls, ctrl, texto); b.type = "button"; b.onclick = () => fn(b); return b; };
    botao("＋", () => (zoom = Math.min(9, zoom * 1.3)));
    botao("－", () => (zoom = Math.max(.7, zoom / 1.3)));
    botao("⟳ Girar", (b) => { gira = !gira; b.classList.toggle("on", gira); }, "girar on");
    botao("⌂ Minha cidade", () => { if (casa) { voar(casa.lon, casa.lat, 2.1); verLugar(casa); } });
    botao("Mundo", () => { alvo = [lon, 0, 1]; marcado = null; ficha.hidden = true; });
    cria("h4", "", lateral, "Camadas ao vivo");
    for (const [id, c] of Object.entries(CAMADAS)) {
      const b = cria("button", "camada", lateral); b.type = "button"; b.dataset.c = id; b.style.setProperty("--cor", c.cor);
      cria("i", "", b, c.icone); cria("span", "", b, c.nome);
      b.onclick = () => ligar(id, !ligadas.has(id));
    }

    const meio = cria("main", "", base);
    canvas = cria("canvas", "", meio); g = canvas.getContext("2d");
    cria("div", "dica", meio, "ARRASTE PARA GIRAR · RODA DO MOUSE PARA ZOOM · CLIQUE EM QUALQUER PONTO");
    ficha = cria("div", "ficha", meio); ficha.hidden = true;
    const estiloOculto = cria("style", "", raiz); estiloOculto.textContent = ".ficha[hidden]{display:none}";
    aviso = cria("div", "aviso", meio);
    listaEl = cria("aside", "dir", base);

    canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); arrasto = { x: e.clientX, y: e.clientY, ux: e.clientX, uy: e.clientY }; alvo = null; inercia = [0, 0]; };
    canvas.onpointermove = (e) => {
      if (!arrasto) return;
      const k = 57 / raio(), dx = e.clientX - arrasto.ux, dy = e.clientY - arrasto.uy;
      lon -= dx * k; lat = Math.max(-85, Math.min(85, lat + dy * k)); inercia = [dx * k, dy * k];
      arrasto.ux = e.clientX; arrasto.uy = e.clientY;
    };
    canvas.onpointerup = (e) => {
      const clique = arrasto && Math.hypot(e.clientX - arrasto.x, e.clientY - arrasto.y) < 5;
      arrasto = null;
      if (!clique) return;
      inercia = [0, 0];
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let melhor = null, perto = 14;
      for (const id of ligadas) for (const p of dados[id] || []) if (p.tela) { const d = Math.hypot(p.tela[0] - x, p.tela[1] - y); if (d < perto) { perto = d; melhor = [p, CAMADAS[id]]; } }
      if (melhor) return escolher(...melhor);
      const ponto = inverte(x, y);
      if (ponto) { gira = false; raiz.querySelector(".girar")?.classList.remove("on"); verLugar({ lon: ponto[0], lat: ponto[1], nome: "Ponto selecionado" }); }
    };
    canvas.onpointercancel = () => (arrasto = null);
    canvas.onwheel = (e) => { e.preventDefault(); zoom = Math.max(.7, Math.min(9, zoom * (e.deltaY < 0 ? 1.12 : .89))); alvo = null; };
    // o que se digita aqui não pode virar atalho do JARVIS
    for (const t of ["keydown", "keyup", "keypress"]) host.addEventListener(t, (e) => { if (e.key !== "Escape") e.stopPropagation(); });
  }

  function fechar() {
    vivo = false;
    Object.values(timers).forEach(clearInterval);
    host?.remove();
  }

  window.abrirOlho = async (busca) => {
    if (vivo) return busca ? procurar(busca) : undefined;
    if (!host) montar();
    document.body.appendChild(host);
    vivo = true;
    try { await carregarMapa(); } catch { aviso.textContent = "Não consegui carregar o mapa."; }
    requestAnimationFrame(desenhar);
    for (const id of [...ligadas]) ligar(id, true);
    if (!casa) {
      try {
        const cfg = await json("/api/briefing-config");
        const achado = await geocodificar(cfg.cidade);
        if (achado) casa = { ...achado, nome: achado.nome };
      } catch {}
      if (casa && !busca) voar(casa.lon, casa.lat, 1);
    }
    if (busca) procurar(busca);
  };
  window.fecharOlho = fechar;
  addEventListener("keydown", (e) => { if (vivo && e.key === "Escape") fechar(); });
})();
