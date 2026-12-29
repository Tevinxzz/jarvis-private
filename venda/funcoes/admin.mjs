import { admin } from "../nucleo.mjs";
import { loja } from "../loja.mjs";

export default (req) => admin(req, loja(), process.env);
export const config = { path: "/api/admin" };
