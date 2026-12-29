// Testa a cobrança automática com um Mercado Pago de mentira (sem rede, sem dinheiro).
import assert from "node:assert";
import { generateKeyPairSync } from "node:crypto";
import { pedido, webhook, admin } from "./site-completo/nucleo.mjs";

const jwk = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ format: "jwk" });
const num = (v) => BigInt("0x" + Buffer.from(v, "base64url").toString("hex")).toString();
const env = { CHAVE_PRIVADA: `{"n": ${num(jwk.n)}, "d": ${num(jwk.d)}}`, MP_TOKEN: "falso", PRECO_REAIS: "100", SENHA_ADMIN: "senha-de-teste-123" };
const m = new Map();
const loja = { get: async (i) => m.get(i) ?? null, set: async (i, v) => m.set(i, v), del: async (i) => m.delete(i), keys: async () => [...m.keys()] };
let pagamento;
globalThis.fetch = async (url, o = {}) => {
  if (o.method === "POST") { const b = JSON.parse(o.body); pagamento = { id: 123, status: "pending", currency_id: "BRL", ...b,
    point_of_interaction: { transaction_data: { qr_code: "000201", qr_code_base64: "iVBOR" } } }; }
  return new Response(JSON.stringify(pagamento), { status: 200 });
};
const req = (url, corpo) => new Request("http://x" + url, corpo ? { method: "POST", body: JSON.stringify(corpo) } : {});
const ver = async (id) => (await pedido(req("/api/pedido?id=" + id), loja, env)).json();

const novo = await (await pedido(req("/api/pedido", { nome: "Teste", email: "t@e.com" }), loja, env)).json();
assert.equal(novo.pix.codigo, "000201");
assert.equal((await ver(novo.id)).liberado, false);
await webhook(req("/api/webhook", { data: { id: 123 } }), loja, env);
assert.equal((await ver(novo.id)).liberado, false, "aviso falso não libera");
pagamento.status = "approved"; pagamento.transaction_amount = 1;
assert.equal((await ver(novo.id)).liberado, false, "valor menor não libera");
pagamento.transaction_amount = 100;
await webhook(req("/api/webhook", { data: { id: 123 } }), loja, env);
assert.ok((await ver(novo.id)).chave.startsWith("JRV."));
const lista = await (await admin(req("/api/admin", { senha: env.SENHA_ADMIN }), loja, env)).json();
assert.equal(lista.pedidos.length, 1);
assert.equal(lista.pedidos[0].forma, "pix automático");
console.log("cobrança automática: tudo certo");
