import crypto from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";

const COOKIE_NAME = "sf_session";
const SESSION_TTL_SEC = 60 * 60 * 24;

export function httpError(message, status = 400, fields = {}) {
  return Object.assign(new Error(message), { status, fields });
}

export function sendJson(res, status, data, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(data));
}

export function isHttps(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (proto === "https") return true;
  if (String(req.headers["cf-visitor"] || "").includes('"https"')) return true;
  if (process.env.VERCEL === "1" || process.env.VERCEL === "true") return true;
  return false;
}

export function originCheck(req) {
  if (["GET", "HEAD"].includes(req.method)) return;
  const origin = req.headers.origin;
  if (!origin) return;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "")
    .split(",")[0]
    .trim();
  const expected = `${isHttps(req) ? "https" : "http"}://${host}`;
  if (origin !== expected) {
    throw httpError("Origin tidak diizinkan.", 403);
  }
}

export async function readJson(req) {
  const ct = String(req.headers["content-type"] || "");
  if (!ct.includes("application/json")) {
    throw httpError("Gunakan JSON.", 415);
  }
  let data = req.body;
  if (data === undefined) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString("utf8");
    try {
      data = JSON.parse(raw);
    } catch {
      throw httpError("JSON tidak valid.", 400);
    }
  } else if (typeof data === "string") {
    try {
      data = JSON.parse(data);
    } catch {
      throw httpError("JSON tidak valid.", 400);
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw httpError("Data tidak valid.", 400);
  }
  return data;
}

function sha256(s) {
  return crypto.createHash("sha256").update(String(s)).digest();
}

export function safeEqual(a, b) {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

function sessionSecret() {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!secret) {
    throw httpError(
      "SESSION_SECRET atau ADMIN_PASSWORD belum dikonfigurasi di server.",
      500,
    );
  }
  return secret;
}

function sign(payloadB64) {
  return crypto
    .createHmac("sha256", sessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionCookie(req, username) {
  const payload = {
    username,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const token = `${payloadB64}.${sign(payloadB64)}`;
  const secure = isHttps(req) ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SEC}${secure}`;
}

export function clearSessionCookie(req) {
  const secure = isHttps(req) ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

export function getSession(req) {
  const raw = String(req.headers.cookie || "");
  const match = raw.match(/(?:^|;\s*)sf_session=([^;]+)/);
  if (!match) return null;
  const parts = match[1].split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  let expected;
  try {
    expected = sign(payloadB64);
  } catch {
    return null;
  }
  if (!safeEqual(sig, expected)) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    );
    if (
      !payload?.username ||
      typeof payload.exp !== "number" ||
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return { username: String(payload.username) };
  } catch {
    return null;
  }
}

export function requireSession(req) {
  const session = getSession(req);
  if (!session) {
    throw httpError("Sesi berakhir. Silakan login.", 401);
  }
  return session;
}

export function textValid(v, max) {
  return typeof v === "string" && v.trim() !== "" && v.trim().length <= max;
}

export function intValid(v, min, max) {
  return Number.isSafeInteger(v) && v >= min && v <= max;
}

export function validateItem(d) {
  const errors = {};
  const limits = {
    kode: 30,
    nama: 100,
    kategori: 50,
    satuan: 30,
    lokasi: 80,
  };
  for (const [k, max] of Object.entries(limits)) {
    if (!textValid(d[k], max)) {
      errors[k] = `Wajib diisi, maksimal ${max} karakter.`;
    }
  }
  if (!intValid(d.stok, 0, 1000000)) {
    errors.stok = "Stok harus bilangan bulat 0–1.000.000.";
  }
  if (Object.keys(errors).length) {
    throw httpError("Periksa input yang ditandai.", 400, errors);
  }
  return {
    kode: d.kode.trim().toUpperCase(),
    nama: d.nama.trim(),
    kategori: d.kategori.trim(),
    satuan: d.satuan.trim(),
    lokasi: d.lokasi.trim(),
    stok: d.stok,
  };
}

export function parseObjectId(id) {
  if (typeof id !== "string" || !/^[a-f0-9]{24}$/i.test(id)) {
    throw httpError("ID tidak valid.", 400);
  }
  return new ObjectId(id);
}

export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw httpError("MONGODB_URI belum dikonfigurasi di server.", 500);
  }
  const dbName = process.env.MONGODB_DATABASE || "stockflow";
  if (!globalThis.__sfMongoClientPromise) {
    const client = new MongoClient(uri);
    globalThis.__sfMongoClientPromise = client.connect().catch((err) => {
      globalThis.__sfMongoClientPromise = null;
      throw err;
    });
  }
  const client = await globalThis.__sfMongoClientPromise;
  const db = client.db(dbName);
  if (!globalThis.__sfIndexesReady) {
    await db.collection("barang").createIndex(
      { kode: 1 },
      {
        name: "uq_barang_kode_ci_active",
        unique: true,
        collation: { locale: "en", strength: 2 },
        partialFilterExpression: { deletedAt: { $eq: null } },
      },
    );
    globalThis.__sfIndexesReady = true;
  }
  return db;
}

export function handleError(res, err) {
  if (err?.status) {
    return sendJson(res, err.status, {
      error: err.message,
      fields: err.fields || {},
    });
  }
  if (err?.code === 11000) {
    return sendJson(res, 409, {
      error: "Kode barang aktif sudah digunakan.",
      fields: { kode: "Kode sudah digunakan." },
    });
  }
  console.error(err);
  return sendJson(res, 500, {
    error: "Terjadi kesalahan server. Coba lagi.",
    fields: {},
  });
}
