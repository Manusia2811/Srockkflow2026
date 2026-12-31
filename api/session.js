import {
  handleError,
  httpError,
  originCheck,
  requireSession,
  sendJson,
} from "../lib/app.js";

export default async function handler(req, res) {
  try {
    originCheck(req);
    const session = requireSession(req);
    if (req.method !== "GET") {
      throw httpError("Metode tidak tersedia.", 405);
    }
    return sendJson(res, 200, { username: session.username, demo: false });
  } catch (err) {
    return handleError(res, err);
  }
}
