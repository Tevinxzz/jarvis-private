import { pedido } from "../nucleo.mjs";
import { loja } from "../loja.mjs";

export default (req) => pedido(req, loja(), process.env);
export const config = { path: "/api/pedido" };
