import { voz } from './voz.mjs';
// Loja do JARVIS: Pix pelo Mercado Pago, chave de licença e download do instalador.
// Sem webhook: o status é sempre conferido direto na API do Mercado Pago.
const MP = "https://api.mercadopago.com/v1/payments";
const ARQUIVO = "JARVIS-1.0.0.msi";

const json = (dados, status = 200) =>
  Response.json(dados, { status, headers: { "cache-control": "no-store" } });

export async function chaveDe(segredo, pagamento) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(String(pagamento))));
  const hex = [...h.slice(0, 10)].map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "JRV-" + hex.match(/.{5}/g).join("-");
}

const preco = env => Number(env.PRECO) > 0 ? Number(env.PRECO) : 0;

async function comprar(req, env) {
  const { email } = await req.json().catch(() => ({}));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || "")) return json({ erro: "E-mail inválido." }, 400);
  if (!preco(env) || !env.MP_TOKEN || !env.SEGREDO) return json({ erro: "Loja ainda não configurada." }, 503);
  const pedido = crypto.randomUUID();
  const r = await fetch(MP, {
    method: "POST",
    headers: { authorization: "Bearer " + env.MP_TOKEN, "content-type": "application/json", "x-idempotency-key": pedido },
    body: JSON.stringify({ transaction_amount: preco(env), description: "JARVIS - licença", payment_method_id: "pix",
      external_reference: pedido, payer: { email } }),
  });
  const p = await r.json();
  const pix = p.point_of_interaction?.transaction_data;
  if (!r.ok || !pix) return json({ erro: "Não foi possível gerar o Pix." }, 502);
  await env.PEDIDOS.put("pedido:" + pedido, JSON.stringify({ pagamento: p.id, valor: preco(env), email }));
  return json({ pedido, copiaECola: pix.qr_code, qr: pix.qr_code_base64 });
}

// Devolve o pedido pago (com a chave) ou null. Estorno ou cancelamento tiram o acesso.
async function pago(env, pedido) {
  const salvo = await env.PEDIDOS.get("pedido:" + pedido, "json");
  if (!salvo) return null;
  const r = await fetch(`${MP}/${salvo.pagamento}`, { headers: { authorization: "Bearer " + env.MP_TOKEN } });
  if (!r.ok) return null;
  const p = await r.json();
  if (p.status !== "approved" || p.external_reference !== pedido || p.transaction_amount < salvo.valor) return null;
  const chave = await chaveDe(env.SEGREDO, salvo.pagamento);
  if (!(await env.PEDIDOS.get("chave:" + chave))) await env.PEDIDOS.put("chave:" + chave, JSON.stringify({ pedido }));
  return { chave };
}

// Uma chave vale para um computador.
async function ativar(req, env) {
  const { chave, maquina } = await req.json().catch(() => ({}));
  if (typeof chave !== "string" || typeof maquina !== "string" || !maquina || maquina.length > 100)
    return json({ erro: "Dados incompletos." }, 400);
  const id = "chave:" + chave.trim().toUpperCase();
  const c = await env.PEDIDOS.get(id, "json");
  if (!c || !(await pago(env, c.pedido))) return json({ erro: "Chave inválida." }, 403);
  if (c.maquina && c.maquina !== maquina) return json({ erro: "Chave já usada em outro computador." }, 409);
  await env.PEDIDOS.put(id, JSON.stringify({ ...c, maquina }));
  return json({ ok: true });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/voz") return voz(req, env);
    if (req.method === "GET" && url.pathname === "/")
      return new Response(pagina(preco(env), env.CONTATO), { headers: { "content-type": "text/html; charset=utf-8" } });
    if (req.method === "POST" && url.pathname === "/comprar") return comprar(req, env);
    if (req.method === "POST" && url.pathname === "/ativar") return ativar(req, env);
    if (req.method === "GET" && url.pathname === "/status") {
      const ok = await pago(env, url.searchParams.get("p"));
      return json(ok ? { pago: true, chave: ok.chave } : { pago: false });
    }
    if (req.method === "GET" && url.pathname === "/baixar") {
      if (!(await pago(env, url.searchParams.get("p")))) return json({ erro: "Pagamento não confirmado." }, 403);
      const obj = await env.ARQUIVOS.get(ARQUIVO);
      if (!obj) return json({ erro: "Instalador indisponível." }, 404);
      return new Response(obj.body, { headers: { "content-type": "application/x-msi",
        "content-disposition": `attachment; filename="${ARQUIVO}"` } });
    }
    return json({ erro: "Não encontrado." }, 404);
  },
};

const pagina = (valor, contato) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>JARVIS — assistente de voz para Windows</title>
<style>
body{margin:0;background:#05080d;color:#dbeafe;font:17px/1.6 system-ui,sans-serif}
main{max-width:560px;margin:auto;padding:48px 20px}h1{font-size:44px;letter-spacing:.2em;color:#5ee7ff;margin:0}
.c{background:#0c131d;border:1px solid #1d3346;border-radius:14px;padding:22px;margin:22px 0}
input,button,textarea{width:100%;box-sizing:border-box;font:inherit;border-radius:9px;padding:12px;border:1px solid #29465e;background:#08101a;color:inherit;margin-top:10px}
button{background:#5ee7ff;color:#04121a;font-weight:700;cursor:pointer;border:0}img{display:block;width:240px;margin:12px auto;background:#fff;padding:8px}
small{color:#8aa4bd}a{color:#5ee7ff}[hidden]{display:none}
</style><main>
<h1>JARVIS</h1><p>Seu assistente de voz no Windows: fale e ele abre programas, lê mensagens, cuida de lembretes e resume o seu dia.</p>
<div class="c"><b>Antes de comprar:</b> precisa de Windows 10 ou 11, microfone, internet e uma conta própria do Claude (Claude Code), com assinatura paga à parte.</div>
<div class="c" id="compra"><b>${valor ? "R$ " + valor.toFixed(2).replace(".", ",") + " no Pix · 1 computador" : "Em breve"}</b>
<form id="f"><input type="email" id="email" placeholder="seu e-mail" required><button>Gerar Pix</button></form><p id="erro"></p></div>
<div class="c" id="pix" hidden><img id="qr" alt="QR code do Pix"><textarea id="copia" rows="4" readonly></textarea>
<button id="copiar">Copiar código Pix</button><p>Aguardando o pagamento…</p><small>Guarde o endereço desta página: é por ele que você volta à sua chave e ao download.</small></div>
<div class="c" id="pronto" hidden><b>Pagamento confirmado.</b><p>Sua chave: <b id="chave"></b></p><p><a id="baixar">Baixar o instalador</a></p><small>Guarde a chave e o endereço desta página.</small></div>
<div class="c"><details><summary>Termos de uso</summary><p>A licença vale para um computador e é pessoal. O JARVIS depende do Windows, da internet e do Claude Code, contratado à parte, e pode errar: confira o que for importante. Não revenda nem redistribua o instalador ou a chave.</p></details>
<details><summary>Privacidade</summary><p>Guardamos seu e-mail, o número e o valor do pagamento, a chave e o identificador do computador ativado, só para entregar e validar a licença. O pagamento é processado pelo Mercado Pago. Você pode pedir a exclusão dos dados, o que encerra a licença.</p></details>
<details><summary>Reembolso</summary><p>Você pode desistir em até 7 dias da compra e receber o valor integral. A chave é cancelada com o estorno.</p></details>
${contato ? `<small>Contato: ${contato}</small>` : ""}</div>
</main><script>
const $=i=>document.getElementById(i);
async function acompanhar(p){
  const r=await fetch("/status?p="+p).then(r=>r.json()).catch(()=>({}));
  if(r.pago){$("compra").hidden=$("pix").hidden=true;$("pronto").hidden=false;$("chave").textContent=r.chave;$("baixar").href="/baixar?p="+p;return}
  setTimeout(()=>acompanhar(p),5000);
}
$("f").onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector("button");b.disabled=true;
  const r=await fetch("/comprar",{method:"POST",body:JSON.stringify({email:$("email").value})}).then(r=>r.json()).catch(()=>({erro:"Sem conexão."}));
  if(r.erro){$("erro").textContent=r.erro;b.disabled=false;return}
  location.hash=r.pedido;$("qr").src="data:image/png;base64,"+r.qr;$("copia").value=r.copiaECola;$("pix").hidden=false;acompanhar(r.pedido)};
$("copiar").onclick=()=>navigator.clipboard.writeText($("copia").value);
if(location.hash)acompanhar(location.hash.slice(1));
</script></html>`;
