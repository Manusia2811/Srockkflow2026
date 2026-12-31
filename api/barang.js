import {
  getDb,
  handleError,
  httpError,
  intValid,
  originCheck,
  parseObjectId,
  readJson,
  requireSession,
  sendJson,
  validateItem,
} from "../lib/app.js";

function parseRoute(req) {
  const q = req.query || {};
  let id = Array.isArray(q.id) ? q.id[0] : q.id;
  let action = Array.isArray(q.action) ? q.action[0] : q.action;
  if (!id && req.url) {
    const pathname = new URL(req.url, "http://localhost").pathname;
    const match = pathname.match(/^\/api\/barang\/([^/]+)(?:\/([^/]+))?$/);
    if (match) {
      id = decodeURIComponent(match[1]);
      action = match[2] ? decodeURIComponent(match[2]) : undefined;
    }
  }
  return { id: id || null, action: action || null };
}

export default async function handler(req, res) {
  try {
    originCheck(req);
    requireSession(req);
    const { id, action } = parseRoute(req);
    const oid = id !== null ? parseObjectId(id) : null;
    const col = (await getDb()).collection("barang");
    const m = req.method;

    if (m === "GET" && id === null) {
      const docs = await col.find({}).sort({ kode: 1 }).toArray();
      const rows = docs.map((x) => ({
        id: String(x._id),
        kode: x.kode,
        nama: x.nama,
        kategori: x.kategori,
        stok: x.stok,
        satuan: x.satuan,
        lokasi: x.lokasi,
        deletedAt: x.deletedAt
          ? x.deletedAt instanceof Date
            ? x.deletedAt.toISOString()
            : String(x.deletedAt)
          : null,
      }));
      return sendJson(res, 200, rows);
    }

    if (m === "POST" && id === null) {
      const d = validateItem(await readJson(req));
      const r = await col.insertOne({ ...d, deletedAt: null });
      return sendJson(res, 201, { id: String(r.insertedId) });
    }

    if (m === "PUT" && id !== null && action === null) {
      const d = validateItem(await readJson(req));
      const r = await col.updateOne(
        { _id: oid, deletedAt: null },
        { $set: d },
      );
      if (!r.matchedCount) throw httpError("Barang tidak ditemukan.", 404);
      return sendJson(res, 200, { ok: true });
    }

    if (m === "PATCH" && id !== null && action === "stok") {
      const d = await readJson(req);
      const delta = d.delta;
      if (!intValid(delta, -1000000, 1000000) || delta === 0) {
        throw httpError("Delta harus bilangan bulat bukan nol.", 400, {
          delta: "Masukkan bilangan bulat bukan nol.",
        });
      }
      const r = await col.updateOne(
        {
          _id: oid,
          deletedAt: null,
          stok: {
            $gte: Math.max(0, -delta),
            $lte: Math.min(1000000, 1000000 - delta),
          },
        },
        { $inc: { stok: delta } },
      );
      if (!r.matchedCount) {
        throw httpError(
          "Stok tidak cukup, terlalu besar, atau barang tidak ditemukan.",
          409,
        );
      }
      return sendJson(res, 200, { ok: true });
    }

    if (m === "DELETE" && id !== null && action === null) {
      const r = await col.updateOne(
        { _id: oid, deletedAt: null },
        { $set: { deletedAt: new Date() } },
      );
      if (!r.matchedCount) throw httpError("Barang tidak ditemukan.", 404);
      return sendJson(res, 200, { ok: true });
    }

    if (m === "DELETE" && id !== null && action === "permanen") {
      const r = await col.deleteOne({ _id: oid });
      if (!r.deletedCount) throw httpError("Barang tidak ditemukan.", 404);
      return sendJson(res, 200, { ok: true });
    }

    if (m === "PATCH" && id !== null && action === "restore") {
      const r = await col.updateOne(
        { _id: oid, deletedAt: { $ne: null } },
        { $set: { deletedAt: null } },
      );
      if (!r.matchedCount) throw httpError("Arsip tidak ditemukan.", 404);
      return sendJson(res, 200, { ok: true });
    }

    throw httpError("Metode tidak tersedia.", 405);
  } catch (err) {
    return handleError(res, err);
  }
}
