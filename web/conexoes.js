// Cartões de conexões, usados no Painel e nas boas-vindas. Só mostra se está ligado; nunca mostra chave nem senha.
window.desenharConexoes = async (caixa, aoAbrir) => {
  const cria = (tag, cls, pai, texto) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto !== undefined) e.textContent = texto;
    pai?.appendChild(e);
    return e;
  };
  caixa.textContent = "Verificando…";
  let c = {};
  try {
    const r = await fetch("/api/conexoes", { cache: "no-store" });
    if (!r.ok) throw Error();
    c = await r.json();
  } catch { caixa.textContent = "Não consegui verificar. O servidor está ligado?"; return; }
  const LISTA = [
    ["🧠", "Claude", c.claude, "O cérebro do JARVIS.", "Instale o Claude Code e entre na sua conta."],
    ["💬", "WhatsApp (Baileys)", c.baileys, "Envia mensagens para os contatos salvos.", "Peça ao Claude Code: “parear o WhatsApp pelo QR code”."],
    ["🔔", "Avisos do WhatsApp Web", c.whatsapp, "Lê em voz alta o que chega.", "Abra o WhatsApp Web pelo JARVIS e escaneie o QR code."],
    ["🎮", "Discord", c.discord, "Avisos e mensagens pelo seu bot.", "Precisa do arquivo jarvis_dm.py com o token do seu bot."],
    ["📱", "iPhone", c.celular, "Usar o JARVIS pelo celular.", "Defina JARVIS_CELULAR_SENHA no .env e publique com “tailscale serve”."],
    ["🗣️", "ElevenLabs", c.eleven, "Vozes mais naturais.", "Coloque ELEVENLABS_API_KEY no arquivo .env e reinicie."],
    ["🐟", "Fish Audio", c.fish, "Voz Jarvis UCM e outras.", "Coloque FISH_API_KEY no arquivo .env e reinicie."],
    ["🖥️", "Voz local (Faber)", c.piper, "Fala sem internet.", "Precisa da pasta .piper com o modelo."],
    ["🎙️", "Escuta local (Whisper)", c.whisper, "Entende você sem sair do PC.", "Instale o faster-whisper."],
    ["📅", "Sua agenda", c.ical, "Compromissos no bom dia.", "Cole o endereço iCal secreto da agenda.", "Briefing"],
    ["🌤️", "Clima", c.cidade, "Previsão da sua cidade.", "Informe a cidade.", "Briefing"],
    ["📰", "Notícias", true, "Manchetes dos seus assuntos, sem chave.", "", "Briefing"],
    ["📈", "Mercado", true, "Cotações e bolsa, sem chave.", ""],
    ["🖼️", "Fotos nas respostas", true, "Imagens da Wikipédia, sem chave.", ""],
  ];
  caixa.textContent = "";
  const catalogo = [
    ["Jus IA (Jusbrasil)","Jurídico","https://ia.jusbrasil.com.br/"],["Google Calendar","Agenda","https://calendar.google.com/"],["Outlook","Comunicação","https://outlook.live.com/"],
    ["Gmail","Comunicação","https://mail.google.com/"],["Notion","Produtividade","https://www.notion.so/"],
    ["Trello","Produtividade","https://trello.com/"],["Todoist","Produtividade","https://todoist.com/"],
    ["Google Drive","Arquivos","https://drive.google.com/"],["OneDrive","Arquivos","https://onedrive.live.com/"],
    ["Dropbox","Arquivos","https://www.dropbox.com/"],["GitHub","Desenvolvimento","https://github.com/"],
    ["GitLab","Desenvolvimento","https://gitlab.com/"],["Figma","Criação","https://www.figma.com/"],
    ["Canva","Criação","https://www.canva.com/"],["Spotify","Mídia","https://open.spotify.com/"],
    ["YouTube","Mídia","https://www.youtube.com/"],["Home Assistant","Casa","https://www.home-assistant.io/"],
    ["Google Maps","Mapas","https://maps.google.com/"],["OpenStreetMap","Mapas","https://www.openstreetmap.org/"],
    ["Slack","Comunicação","https://slack.com/"],["Zoom","Comunicação","https://zoom.us/"]
  ];
  const grade = cria("div", "conexoes", caixa);
  for (const [icone, nome, ligado, paraQue, comoLigar, aba] of LISTA) {
    const k = cria("div", "conexao" + (ligado ? " ligada" : ""), grade);
    cria("span", "ci", k, icone);
    const t = cria("div", "", k);
    cria("b", "", t, nome);
    cria("small", "", t, paraQue);
    cria("em", "", t, ligado ? "● LIGADO" : "○ NÃO LIGADO");
    if (!ligado && comoLigar) cria("p", "", t, comoLigar);
    if (aba && aoAbrir) { const b = cria("button", "botao", t, "Configurar"); b.type = "button"; b.onclick = () => aoAbrir(aba); }
  }
  // chaves dos conectores: coladas aqui, ficam só no arquivo de configuração deste computador
  cria("h3", "", caixa, "Conectar contas (só leitura)");
  const form = cria("div", "conexao", caixa);
  const escolha = cria("select", "", form);
  for (const [rotulo, nome] of [["Gmail: seu e-mail", "GMAIL_USUARIO"], ["Gmail: senha de app", "GMAIL_SENHA_APP"], ["Notion: token da integração", "NOTION_TOKEN"],
      ["Strava: Client ID", "STRAVA_CLIENT_ID"], ["Strava: Client Secret", "STRAVA_CLIENT_SECRET"], ["Strava: Refresh Token", "STRAVA_REFRESH_TOKEN"],
      ["Home Assistant: endereço (luzes, Tuya, Sonoff)", "HA_URL"], ["Home Assistant: token", "HA_TOKEN"], ["Bolsa do Brasil: token brapi", "BRAPI_TOKEN"],
      ["Bolsa de fora: chave Alpha Vantage", "ALPHAVANTAGE_KEY"], ["Marés: chave WorldTides", "WORLDTIDES_KEY"], ["Obsidian: pasta do cofre", "OBSIDIAN_PASTA"]])
    escolha.add(new Option(rotulo, nome));
  const valor = cria("input", "", form);
  valor.type = "password";
  valor.autocomplete = "off";
  valor.placeholder = "cole o valor (vazio apaga)";
  const salvar = cria("button", "botao", form, "Salvar");
  salvar.type = "button";
  const recado = cria("p", "", form, "Depois de salvar, é só perguntar: “tenho e-mail novo?”, “meus treinos”, “procura no Notion”.");
  salvar.onclick = async () => {
    try {
      const r = await fetch("/api/chave-conector", { method: "POST", headers: { "Content-Type": "application/json", "X-Jarvis-Visual": "1" }, body: JSON.stringify({ nome: escolha.value, valor: valor.value }) });
      const d = await r.json();
      recado.textContent = r.ok && d.ok ? "Salvo ✓" : d.erro || "Não consegui salvar.";
      valor.value = "";
    } catch { recado.textContent = "Não consegui salvar."; }
  };
  cria("h3", "", caixa, "Serviços adicionais");
  cria("p", "", caixa, "Atalhos para abrir serviços no navegador. Acesso à conta é feito em cada serviço.");
  const busca=cria("input","",caixa); busca.placeholder="Buscar serviço ou categoria";
  const extras=cria("div","conexoes",caixa);
  const render=()=>{
    extras.textContent="";
    for(const [nome,categoria,url] of catalogo){
      if(!(nome+" "+categoria).toLowerCase().includes(busca.value.toLowerCase())) continue;
      const card=cria("div","conexao",extras);
      cria("b","",card,nome);cria("small","",card,categoria);
      const link=cria("a","botao",card,"Abrir serviço");link.href=url;link.target="_blank";link.rel="noopener noreferrer";
    }
  };
  busca.oninput=render;render();
};
