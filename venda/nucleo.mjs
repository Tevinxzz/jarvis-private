// Pedidos pagos por Pix. Com MP_TOKEN (Mercado Pago) o pagamento é cobrado e liberado sozinho;
// sem ele, o vendedor confere o Pix no Nubank e libera à mão.
// A chave é assinada aqui no servidor, no mesmo formato que o licenca.py confere.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";

const json = (dados, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const b64 = (buf) => Buffer.from(buf).toString("base64url");

function potencia(base, expoente, modulo) {
  let r = 1n;
  for (base %= modulo; expoente > 0n; expoente >>= 1n, base = (base * base) % modulo)
    if (expoente & 1n) r = (r * base) % modulo;
  return r;
}

export function gerarChave(email, privada) {
  return `JRV.${b64(email)}.${b64(assinar("jarvis:" + email, privada))}`;
}

function assinar(texto, privada) {
  // n e d são inteiros enormes: lidos como texto para o JavaScript não arredondar
  const numero = (nome) => BigInt(privada.match(new RegExp(`"${nome}"\\s*:\\s*(\\d+)`))[1]);
  const resumo = createHash("sha256").update(texto).digest();
  const bloco = Buffer.concat([Buffer.from([0, 1]), Buffer.alloc(256 - resumo.length - 3, 0xff), Buffer.from([0]), resumo]);
  const s = potencia(BigInt("0x" + bloco.toString("hex")), numero("d"), numero("n"));
  return Buffer.from(s.toString(16).padStart(512, "0"), "hex");
}

const ficha = (chave) => "ativacao:" + createHash("sha256").update(chave).digest("hex");

// Cada chave vale em um computador só: a primeira ativação prende, as outras são recusadas.
export async function ativar(req, loja, env) {
  if (req.method !== "POST" || !env.CHAVE_PRIVADA) return json({ erro: "Ativação indisponível." }, 503);
  const ip = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "sem-ip";
  if (await muitosPedidos(loja, "ativar:" + ip)) return json({ erro: "Muitas tentativas. Espere alguns minutos." }, 429);
  const d = await corpo(req);
  const chave = String(d.chave || "").replace(/\s/g, ""), pc = String(d.pc || "");
  const email = Buffer.from(chave.split(".")[1] || "", "base64url").toString();
  if (!/^[a-f0-9]{64}$/.test(pc) || !email || !igual(gerarChave(email, env.CHAVE_PRIVADA), chave))
    return json({ erro: "Chave inválida." }, 400);
  const usada = await loja.get(ficha(chave));
  if (usada && usada.pc !== pc) return json({ erro: "Essa chave já foi usada em outro computador. Fale com quem vendeu." }, 409);
  if (!usada) await loja.set(ficha(chave), { pc, quando: new Date().toISOString() });
  return json({ ativacao: b64(assinar("jarvis-pc:" + pc + ":" + email, env.CHAVE_PRIVADA)) });
}

const corpo = async (req) => {
  try {
    const texto = await req.text();
    return texto.length < 2000 ? JSON.parse(texto) : {};
  } catch {
    return {};
  }
};


const semArquivo = () => new Response(
  "<!doctype html><meta charset=utf-8><body style=font:17px sans-serif;max-width:480px;margin:60px auto;text-align:center>" +
  "<h2>Link indisponível</h2><p>Fale com quem vendeu, informando o seu e-mail de compra.</p>",
  { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });

// Cliente: clica em "Baixar o instalador". Nunca mostra o link de verdade, só redireciona.
export async function baixar(req, loja, env) {
  const id = new URL(req.url).searchParams.get("id") || "";
  const p = /^[a-f0-9]{32}$/.test(id) ? await loja.get(id) : null;
  if (!p || !p.chave || !env.LINK_INSTALADOR) return semArquivo();
  return Response.redirect(env.LINK_INSTALADOR, 302);
}

const preco = (env) => Number(env.PRECO_REAIS) > 0 ? Math.round(Number(env.PRECO_REAIS) * 100) / 100 : 100;

async function mercadoPago(env, caminho, opcoes = {}) {
  const r = await fetch("https://api.mercadopago.com" + caminho, {
    ...opcoes, headers: { authorization: "Bearer " + env.MP_TOKEN, "content-type": "application/json", ...opcoes.headers } });
  if (!r.ok) throw new Error("Mercado Pago " + r.status + ": " + (await r.text()).slice(0, 200));
  return r.json();
}

async function cobrarPix(id, nome, email, valor, env) {
  const d = await mercadoPago(env, "/v1/payments", { method: "POST", headers: { "x-idempotency-key": id }, body: JSON.stringify({
    transaction_amount: valor, payment_method_id: "pix", description: "Licença JARVIS", external_reference: id,
    notification_url: (env.URL || "https://prontosenhor.netlify.app") + "/api/webhook", payer: { email, first_name: nome.split(" ")[0] } }) });
  const t = d.point_of_interaction.transaction_data;
  return { mp: String(d.id), pix: { codigo: t.qr_code, imagem: t.qr_code_base64 } };
}

// Pix "copia e cola" com a chave do vendedor e o valor (padrão BR Code do Banco Central). Não avisa quando cai.
export function brCode(chave, valor, nome, cidade) {
  const campo = (id, v) => id + String(v.length).padStart(2, "0") + v;
  const limpo = (t, n) => t.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, n).toUpperCase();
  const corpoPix = campo("00", "01") + campo("26", campo("00", "br.gov.bcb.pix") + campo("01", chave)) + campo("52", "0000") +
    campo("53", "986") + campo("54", valor.toFixed(2)) + campo("58", "BR") + campo("59", limpo(nome, 25) || "VENDEDOR") +
    campo("60", limpo(cidade, 15) || "SAO PAULO") + campo("62", campo("05", "***")) + "6304";
  let crc = 0xffff;
  for (const letra of corpoPix) {
    crc ^= letra.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return corpoPix + crc.toString(16).toUpperCase().padStart(4, "0");
}

async function pixDaChave(valor, env) {
  const codigo = brCode(env.CHAVE_PIX.trim(), valor, env.NOME_PIX || "", env.CIDADE_PIX || "");
  return { codigo, imagem: (await QRCode.toDataURL(codigo, { width: 440, margin: 1 })).split(",")[1] };
}

// Gera a chave, manda o e-mail e grava. Usado pela liberação automática e pela manual.
async function liberar(id, p, loja, env, forma) {
  const chave = gerarChave(p.email, env.CHAVE_PRIVADA);
  const feito = { ...p, chave, forma, liberadoEm: new Date().toISOString(), emailErro: await enviarEmail(p.email, p.nome, { id, texto: chave }, env) };
  await loja.set(id, feito);
  return feito;
}

// Pergunta ao Mercado Pago (nunca acredita no que veio de fora) e libera se o valor certo caiu.
async function conferir(id, p, loja, env) {
  if (p.chave || !p.mp || !env.MP_TOKEN || !env.CHAVE_PRIVADA) return p;
  const d = await mercadoPago(env, "/v1/payments/" + p.mp);
  const pago = d.status === "approved" && d.external_reference === id && d.currency_id === "BRL" && d.transaction_amount >= p.valor;
  return pago ? liberar(id, p, loja, env, "pix automático") : p;
}

// Mercado Pago avisa que um pagamento mudou: libera mesmo que o cliente tenha fechado a página.
export async function webhook(req, loja, env) {
  if (req.method !== "POST" || !env.MP_TOKEN) return json({ ok: false }, 404);
  const numero = new URL(req.url).searchParams.get("data.id") || String((await corpo(req)).data?.id || "");
  if (!/^\d{1,20}$/.test(numero)) return json({ ok: true });
  try {
    const id = String((await mercadoPago(env, "/v1/payments/" + numero)).external_reference || "");
    const p = /^[a-f0-9]{32}$/.test(id) ? await loja.get(id) : null;
    if (p && p.mp === numero) await conferir(id, p, loja, env);
  } catch (erro) {
    console.log(String(erro));
    return json({ ok: false }, 500);  // o Mercado Pago tenta de novo
  }
  return json({ ok: true });
}

// Cliente: cria o pedido (POST), vê o preço (GET) e pergunta se já foi liberado (GET ?id=).
export async function pedido(req, loja, env) {
  if (req.method === "GET") {
    const id = new URL(req.url).searchParams.get("id") || "";
    if (!id) return json({ preco: preco(env), automatico: Boolean(env.MP_TOKEN), cobranca: Boolean(env.MP_TOKEN || env.CHAVE_PIX) });
    let p = /^[a-f0-9]{32}$/.test(id) ? await loja.get(id) : null;
    if (!p) return json({ erro: "Pedido não encontrado." }, 404);
    try { p = await conferir(id, p, loja, env); } catch (erro) { console.log(String(erro)); }
    return json(p.chave ? { liberado: true, chave: p.chave } : { liberado: false, pix: p.pix, valor: p.valor, manual: !p.mp });  // o link do instalador nunca sai daqui: só /api/baixar?id= redireciona
  }
  if (req.method !== "POST") return json({ erro: "Método não aceito." }, 405);
  const ip = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "sem-ip";
  if (await muitosPedidos(loja, ip)) return json({ erro: "Muitos pedidos seguidos. Espere um pouco e tente de novo." }, 429);
  const d = await corpo(req);
  const nome = String(d.nome || "").trim().slice(0, 80);
  const email = String(d.email || "").trim().toLowerCase().slice(0, 120);
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ erro: "Confira o nome e o e-mail." }, 400);
  const id = randomBytes(16).toString("hex");
  const novo = { nome, email, quando: new Date().toISOString(), valor: preco(env) };
  if (env.MP_TOKEN) {
    try {
      Object.assign(novo, await cobrarPix(id, nome, email, novo.valor, env));
    } catch (erro) {  // cobrança fora do ar: o pedido fica para liberar à mão
      console.log(String(erro));
      novo.cobrancaErro = String(erro).slice(0, 200);
    }
  }
  if (!novo.pix && env.CHAVE_PIX) novo.pix = await pixDaChave(novo.valor, env);  // chave própria: libera à mão
  await loja.set(id, novo);
  return json({ id, valor: novo.valor, pix: novo.pix });
}

// No máximo 5 pedidos por IP a cada 10 minutos: trava spam e abuso do cadastro.
async function muitosPedidos(loja, ip) {
  const chave = "limite:" + createHash("sha256").update(ip).digest("hex").slice(0, 24);
  const agora = Date.now(), janela = 10 * 60 * 1000;
  const tentativas = ((await loja.get(chave)) || []).filter((t) => agora - t < janela);
  if (tentativas.length >= 5) return true;
  await loja.set(chave, [...tentativas, agora]);
  return false;
}

// Área do cliente: entra com o e-mail da compra e a chave; quem perdeu a chave recebe de novo por e-mail.
export async function portal(req, loja, env) {
  if (req.method !== "POST") return json({ erro: "Método não aceito." }, 405);
  const ip = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for") || "sem-ip";
  if (await muitosPedidos(loja, "portal:" + ip)) return json({ erro: "Muitas tentativas. Espere alguns minutos." }, 429);
  const d = await corpo(req);
  const email = String(d.email || "").trim().toLowerCase().slice(0, 120);
  const chave = String(d.chave || "").replace(/\s/g, "");
  const meus = [];
  for (const id of await loja.keys()) {
    if (!/^[a-f0-9]{32}$/.test(id)) continue;
    const p = await loja.get(id);
    if (p?.email === email && p.chave) meus.push({ id, ...p });
  }
  if (d.acao === "reenviar") {  // a resposta é a mesma com ou sem compra: não revela quem é cliente
    if (meus[0]) await enviarEmail(email, meus[0].nome, { id: meus[0].id, texto: meus[0].chave }, env, "reenvio-" + meus[0].id + "-" + Math.floor(Date.now() / 600000));
    return json({ ok: true });
  }
  const p = meus.find((x) => chave && igual(x.chave, chave));
  if (!p) return json({ erro: "E-mail ou chave não conferem." }, 403);
  return json({ id: p.id, nome: p.nome, chave: p.chave, comprado: p.quando });
}

const igual = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

async function enviarEmail(email, nome, chave, env, envio = "chave-" + chave.id) {
  if (!env.RESEND_API_KEY) return "sem RESEND_API_KEY configurada";
  const link = (env.URL || "https://prontosenhor.netlify.app") + "/obrigado.html#" + chave.id;
  const quem = nome.replace(/[<>&]/g, "").trim() || "tudo bem";
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:28px 14px;background:#f0f4f8;font-family:'Segoe UI',Arial,sans-serif">
<table role="presentation" width="100%" style="max-width:560px;margin:auto;border-collapse:collapse;background:#03060c;border-radius:16px;overflow:hidden">
<tr><td style="padding:34px 32px 10px;text-align:center;background:linear-gradient(135deg,#0b3a5c,#03060c)">
  <div style="font:700 12px/1 ui-monospace,Consolas,monospace;letter-spacing:.35em;color:#ffc46b">ASSISTENTE DE VOZ PARA WINDOWS</div>
  <div style="font:800 30px/1.2 'Segoe UI',Arial,sans-serif;color:#fff;margin-top:10px">JARVIS</div>
</td></tr>
<tr><td style="padding:28px 32px 6px;color:#d6e8fb;font-size:17px;line-height:1.6">
  <p style="margin:0 0 14px">Olá, ${quem}!</p>
  <p style="margin:0 0 22px">Seu pagamento foi conferido. Sua chave e o instalador já estão prontos — é só abrir a página abaixo.</p>
</td></tr>
<tr><td style="padding:0 32px 30px;text-align:center">
  <a href="${link}" style="display:inline-block;background:#5ee7ff;color:#03131b;font:700 17px 'Segoe UI',Arial,sans-serif;text-decoration:none;border-radius:10px;padding:16px 34px">Ver minha chave e baixar ⬇</a>
</td></tr>
<tr><td style="padding:0 32px 30px;color:#9fb6cf;font-size:14px;line-height:1.7;border-top:1px solid #18324a">
  <p style="margin:22px 0 10px;color:#fff;font-weight:700">O que vem na página:</p>
  <p style="margin:0 0 6px">1. Sua <b style="color:#5ee7ff">chave de ativação</b>, pronta pra copiar.</p>
  <p style="margin:0 0 6px">2. O <b style="color:#5ee7ff">botão de download</b> do instalador.</p>
  <p style="margin:0">3. O passo a passo completo de instalação.</p>
</td></tr>
<tr><td style="padding:22px 32px 30px;color:#5c7692;font-size:12px;line-height:1.6;border-top:1px solid #18324a">
  Guarde este e-mail: é por ele que você recupera o acesso se precisar reinstalar. Se o botão não funcionar, copie e cole no navegador:<br>
  <span style="word-break:break-all;color:#5ee7ff">${link}</span>
</td></tr>
</table></body></html>`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json", "idempotency-key": envio },
      body: JSON.stringify({ from: env.EMAIL_DE || "JARVIS <onboarding@resend.dev>", to: email, subject: "Sua chave do JARVIS chegou", html }),
    });
    return r.ok ? "" : "Resend recusou: " + (await r.text()).slice(0, 200);
  } catch (erro) {
    return "falha de rede: " + String(erro).slice(0, 200);
  }
}

// Vendedor: listar, liberar e apagar, sempre com a senha.
export async function admin(req, loja, env, pausa = 1500) {
  if (req.method !== "POST") return json({ erro: "Método não aceito." }, 405);
  if (!env.SENHA_ADMIN || env.SENHA_ADMIN.length < 12 || !env.CHAVE_PRIVADA)
    return json({ erro: "Falta configurar SENHA_ADMIN (12 caracteres ou mais) e CHAVE_PRIVADA na Netlify." }, 503);
  const d = await corpo(req);
  if (!igual(String(d.senha || ""), env.SENHA_ADMIN)) {
    await new Promise((r) => setTimeout(r, pausa)); // atrasa quem tenta adivinhar
    return json({ erro: "Senha errada." }, 403);
  }
  if (d.acao === "importar") {  // um registro do backup da loja antiga por vez; nunca sobrescreve o que já existe
    const k = String(d.registro || "");
    if (!/^([a-f0-9]{32}|ativacao:[a-f0-9]{64})$/.test(k) || typeof d.dados !== "object" || !d.dados) return json({ erro: "Registro inválido." }, 400);
    if (!(await loja.get(k))) await loja.set(k, d.dados);
  }
  if (d.acao === "liberar" || d.acao === "apagar") {
    const id = String(d.id || "");
    const p = await loja.get(id);
    if (!p) return json({ erro: "Pedido não encontrado." }, 404);
    if (d.acao === "apagar") await loja.del(id);
    else if (!p.chave) await liberar(id, p, loja, env, "manual");
  }
  const todos = await Promise.all((await loja.keys()).filter((k) => /^[a-f0-9]{32}$/.test(k)).map(async (id) => ({ id, ...(await loja.get(id)) })));
  // cadastro de clientes: cada um com a chave e se já ativou em algum computador
  const clientes = todos.sort((a, b) => String(b.quando).localeCompare(String(a.quando))).slice(0, 1000);
  await Promise.all(clientes.filter((p) => p.chave).map(async (p) => { p.ativadoEm = (await loja.get(ficha(p.chave)))?.quando || ""; }));
  return json({ pedidos: clientes });
}
