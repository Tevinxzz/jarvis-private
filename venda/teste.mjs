// node teste.mjs — simula o Mercado Pago, sem rede.
import assert from "node:assert";
import loja from "./worker.mjs";

const kv = new Map();
const env = { PRECO: "10", MP_TOKEN: "x", SEGREDO: "s",
  PEDIDOS: { get: async (k, t) => kv.has(k) ? (t === "json" ? JSON.parse(kv.get(k)) : kv.get(k)) : null,
             put: async (k, v) => void kv.set(k, v) },
  ARQUIVOS: { get: async () => ({ body: "msi" }) } };

let pagamento;
globalThis.fetch = async (url, o) => {
  if (o.method === "POST") {
    const b = JSON.parse(o.body);
    pagamento = { id: 1, status: "pending", external_reference: b.external_reference, transaction_amount: b.transaction_amount };
    return Response.json({ ...pagamento, point_of_interaction: { transaction_data: { qr_code: "pix", qr_code_base64: "aaa" } } });
  }
  return Response.json(pagamento);
};
const chamar = (rota, corpo) => loja.fetch(new Request("http://l" + rota,
  corpo ? { method: "POST", body: JSON.stringify(corpo) } : {}), env);

assert.equal((await chamar("/comprar", { email: "ruim" })).status, 400);
const { pedido } = await (await chamar("/comprar", { email: "a@b.co" })).json();
assert.equal((await chamar("/baixar?p=" + pedido)).status, 403);
pagamento.status = "approved";
const { chave } = await (await chamar("/status?p=" + pedido)).json();
assert.match(chave, /^JRV-/);
assert.equal((await chamar("/baixar?p=" + pedido)).status, 200);
assert.equal((await chamar("/ativar", { chave, maquina: "pc1" })).status, 200);
assert.equal((await chamar("/ativar", { chave, maquina: "pc2" })).status, 409);
pagamento.status = "refunded";
assert.equal((await chamar("/ativar", { chave, maquina: "pc1" })).status, 403);
assert.equal((await chamar("/")).status, 200);
console.log("tudo certo");
