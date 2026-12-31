import {
  clearSessionCookie,
  handleError,
  httpError,
  originCheck,
  sendJson,
} from "../lib/app.js";

export default async function handler(req, res) {
  try {
    originCheck(req);
    if (req.method !== "POST") {
      throw httpError("Metode tidak tersedia.", 405);
    }
    return sendJson(
      res,
      200,
      { ok: true },
      { "Set-Cookie": clearSessionCookie(req) },
    );
  } catch (err) {
    return handleError(res, err);
  }
}
