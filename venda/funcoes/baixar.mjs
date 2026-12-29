import { baixar } from "../nucleo.mjs";
import { loja } from "../loja.mjs";

export default (req) => baixar(req, loja(), process.env);
export const config = { path: "/api/baixar" };
