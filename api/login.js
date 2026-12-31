import {
  createSessionCookie,
  handleError,
  httpError,
  originCheck,
  readJson,
  safeEqual,
  sendJson,
  textValid,
} from "../lib/app.js";

export default async function handler(req, res) {
  try {
    originCheck(req);
    if (req.method !== "POST") {
      throw httpError("Metode tidak tersedia.", 405);
    }
    const d = await readJson(req);
    const errors = {};
    if (!textValid(d.username, 80)) errors.username = "Username wajib diisi.";
    if (!textValid(d.password, 128)) errors.password = "Password wajib diisi.";
    if (Object.keys(errors).length) {
      throw httpError("Lengkapi formulir login.", 400, errors);
    }
    const adminUser = process.env.ADMIN_USERNAME || "admin";
    const adminPass = process.env.ADMIN_PASSWORD;
    if (!adminPass) {
      throw httpError("ADMIN_PASSWORD belum dikonfigurasi di server.", 500);
    }
    const username = d.username.trim();
    if (!safeEqual(username, adminUser) || !safeEqual(d.password, adminPass)) {
      throw httpError("Username atau password salah.", 401);
    }
    return sendJson(
      res,
      200,
      { ok: true },
      { "Set-Cookie": createSessionCookie(req, adminUser) },
    );
  } catch (err) {
    return handleError(res, err);
  }
}
