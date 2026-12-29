// O anel dos vídeos: fios finos trançados, trechos acesos que afinam nas pontas e poucos brilhos presos aos fios.
// desenharAnel(g, cx, cy, R, fase, nivel, estado, leve): g é um contexto 2D já limpo.
(() => {
  const TAU = Math.PI * 2;
  // cada fio tem a sua própria forma; os números fixos vêm de uma sequência que não se repete
  const acaso = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const FIOS = Array.from({ length: 17 }, (_, j) => ({
    base: (acaso(j, 1) - .5) * .32,
    f2: acaso(j, 2) * TAU, f3: acaso(j, 3) * TAU, f5: acaso(j, 4) * TAU,
    a2: .034 + acaso(j, 5) * .048, a3: .028 + acaso(j, 6) * .042, a5: .008 + acaso(j, 7) * .020,
    v: (acaso(j, 8) - .5) * 1.1 + (j % 2 ? .35 : -.35),
  }));

  window.desenharAnel = (g, cx, cy, R, fase, nivel, estado, leve) => {
    const pensa = estado === "pensando" || estado === "transcrevendo", ouve = estado === "ouvindo";
    const amp = 1 + nivel * 1.5, total = leve ? 10 : FIOS.length;
    const raio = (s, u) => R * (1 + s.base + amp * (s.a2 * Math.sin(3 * u + s.f2 + fase * s.v)
      + s.a3 * Math.sin(5 * u + s.f3 - fase * s.v * 1.3) + s.a5 * Math.sin(8 * u + s.f5 + fase * s.v * 1.9)));
    const ponto = (s, u) => { const r = raio(s, u); return [cx + r * Math.cos(u), cy + r * Math.sin(u)]; };
    // volta inteira: vértices sempre nos mesmos ângulos, pra forma ondular sem tremer
    const traco = (s, de, arco) => {
      const n = Math.max(2, Math.round(44 * arco / TAU));
      g.beginPath();
      for (let i = 0; i <= n; i++) g.lineTo(...ponto(s, de + arco * i / n));
      if (arco >= TAU) g.closePath();
      g.stroke();
    };
    g.save();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round"; g.lineJoin = "round";

    // rastro largo e fraco, o "borrado" do movimento
    g.strokeStyle = ouve ? "rgba(20,230,200,.07)" : "rgba(0,150,255,.085)";
    g.lineWidth = R * .075;
    for (let j = 0; j < 3; j++) traco(FIOS[j * 5], 0, TAU);

    // fios finos: nos vídeos eles não fecham a volta, as pontas soltas aparecem e giram
    for (let j = 0; j < total; j++) {
      const s = FIOS[j];
      g.strokeStyle = ouve ? "rgba(70,245,220," + (.22 + (j % 4) * .09) + ")" : "rgba(20,195,245," + (.34 + (j % 4) * .10) + ")";
      g.lineWidth = j % 3 ? 1.1 : 1.8;
      traco(s, acaso(j, 10) * TAU + fase * s.v * .6, TAU * (.68 + acaso(j, 11) * .27));
    }

    // trechos acesos: grossos no meio, somem nas pontas
    for (let k = 0; k < 14; k++) {  // espalhados pela volta toda, cada um no seu fio
      const s = FIOS[(k * 7 + 2) % total], de = k * TAU / 14 * 3 + fase * s.v * .55, arco = .75 + acaso(k, 9) * .95, passos = 18;
      for (let i = 0; i < passos; i++) {
        const forca = Math.sin(Math.PI * (i + .5) / passos), ini = de + arco * i / passos;
        g.beginPath();
        g.moveTo(...ponto(s, ini));
        g.lineTo(...ponto(s, ini + arco / passos / 2));
        g.lineTo(...ponto(s, ini + arco / passos));
        g.strokeStyle = "rgba(0,190,255," + .20 * forca + ")"; g.lineWidth = 3 + 7 * forca; g.stroke();
        g.strokeStyle = (ouve ? "rgba(150,255,235," : "rgba(60,240,240,") + (.18 + .72 * forca) + ")";
        g.lineWidth = .7 + 1.6 * forca; g.stroke();
      }
    }

    // brilhos presos aos fios
    for (let i = 0; i < 5; i++) {
      const s = FIOS[(i * 4 + 1) % total], u = i * 1.29 + fase * (.55 + i * .08) * (i % 2 ? 1 : -1);
      const [x, y] = ponto(s, u), d = R * (.085 + .025 * Math.sin(fase * 2.3 + i * 2) + nivel * .04);
      const l = g.createRadialGradient(x, y, 0, x, y, d);
      l.addColorStop(0, pensa ? "rgba(255,246,214,1)" : "rgba(210,255,255,1)");
      l.addColorStop(.3, pensa ? "rgba(255,205,110,.9)" : "rgba(30,220,255,.85)");
      l.addColorStop(1, "rgba(0,150,255,0)");
      g.fillStyle = l;
      g.fillRect(x - d, y - d, 2 * d, 2 * d);
    }
    g.restore();
  };
})();
