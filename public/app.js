const root = document.querySelector("#app"),
  modal = document.querySelector("#modal"),
  mc = document.querySelector("#modal-content");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let data = [],
  session = null,
  search = "",
  filter = "",
  busy = false,
  loadError = "",
  timer;
const pages = {
  dashboard: ["DASHBOARD", "Ringkasan persediaan dan kondisi stok"],
  inventaris: [
    "Inventaris barang",
    "Kelola barang, kode, lokasi, dan jumlah stok",
  ],
  laporan: ["Laporan inventaris", "Lihat dan cetak data persediaan ke PDF"],
  arsip: ["Arsip barang", "Pulihkan data yang dihapus secara logis"],
};
const page = () => location.pathname.slice(1) || "dashboard";
function endpoint(path) {
  if (location.pathname.endsWith(".php")) {
    let p = path.split("/");
    return p[0] === "barang"
      ? "/api/barang.php" +
          (p[1]
            ? "?id=" +
              encodeURIComponent(p[1]) +
              (p[2] ? "&action=" + p[2] : "")
            : "")
      : "/api/" + p[0] + ".php";
  }
  return "/api/" + path;
}
async function req(path, method = "GET", body) {
  try {
    const r = await fetch(endpoint(path), {
        method,
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
      d = await r.json();
    if (!r.ok)
      throw Object.assign(new Error(d.error || "Permintaan gagal."), {
        status: r.status,
        fields: d.fields || {},
      });
    return d;
  } catch (e) {
    if (e.status) throw e;
    throw new Error(
      "Tidak dapat terhubung ke server. Periksa koneksi dan coba lagi.",
    );
  }
}
function toast(s, error = false) {
  const t = document.querySelector("#toast");
  t.textContent = s;
  t.className = "toast" + (error ? " err" : "");
  clearTimeout(timer);
  timer = setTimeout(() => {
    t.className = "";
    t.textContent = "";
  }, 6500);
}
function route(p) {
  return location.pathname.endsWith(".php") ? "/" + p + ".php" : "/" + p;
}
function nav(p) {
  history.pushState({}, "", route(p));
  search = "";
  filter = "";
  load();
}
window.onpopstate = () => {
  search = "";
  filter = "";
  load();
};
const current = () => page().replace(/\.php$/, "");
function field(name, label, type = "text", value = "", extra = "") {
  return (
    "<label>" +
    label +
    '<input name="' +
    name +
    '" type="' +
    type +
    '" value="' +
    esc(value) +
    '" ' +
    extra +
    ' required><span class="field-error" data-error="' +
    name +
    '"></span></label>'
  );
}
function clearErrors(form) {
  form.querySelectorAll("[data-error]").forEach((x) => (x.textContent = ""));
  form.querySelector(".error").textContent = "";
}
function showError(form, e) {
  form.querySelector(".error").textContent = e.message;
  for (const [k, v] of Object.entries(e.fields || {})) {
    const n = form.querySelector('[data-error="' + k + '"]');
    if (n) n.textContent = v;
  }
}
function login() {
  root.innerHTML =
    '<div class="login"><section class="login-hero"><div class="brand"><span class="mark">S</span><span>StockFlow<small>Inventory management</small></span></div><div><h1>Persediaan teratur.<br>Operasional lancar.</h1><p>Kelola aset, pantau jumlah stok, dan cetak laporan inventaris dari satu dashboard.</p></div><footer>Sistem Inventaris Barang • Proyek akademik</footer></section><section class="login-form"><form id="login" novalidate><h1>Masuk ke StockFlow</h1><p class="sub">Masukkan akun untuk melanjutkan.</p>' +
    field(
      "username",
      "Username",
      "text",
      "",
      'autocomplete="username" maxlength="80"',
    ) +
    field(
      "password",
      "Password",
      "password",
      "",
      'autocomplete="current-password" maxlength="128"',
    ) +
    '<button class="primary">Masuk</button><p class="error" role="alert"></p><div class="hint">Untuk demo online, gunakan kredensial yang dibagikan bersama link. Data demo terpisah per sesi.</div></form></section></div>';
  document.querySelector("#login").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.currentTarget,
      b = f.querySelector("button");
    if (b.disabled) return;
    clearErrors(f);
    const d = Object.fromEntries(new FormData(f)),
      fields = {};
    if (!d.username.trim()) fields.username = "Username wajib diisi.";
    if (!d.password.trim()) fields.password = "Password wajib diisi.";
    if (Object.keys(fields).length)
      return showError(f, { message: "Periksa formulir.", fields });
    b.disabled = true;
    b.textContent = "Memeriksa…";
    try {
      await req("login", "POST", d);
      session = await req("session");
      history.replaceState({}, "", route("dashboard"));
      await load();
    } catch (e) {
      showError(f, e);
    } finally {
      b.disabled = false;
      b.textContent = "Masuk";
    }
  };
}
async function start() {
  try {
    session = await req("session");
    if (!pages[current()]) history.replaceState({}, "", route("dashboard"));
    await load();
  } catch (e) {
    if (e.status === 401) {
      history.replaceState({}, "", route("login"));
      login();
    } else
      root.innerHTML =
        '<div class="loading">' +
        esc(e.message) +
        ' <button class="secondary" data-act="retry-start">Coba lagi</button></div>';
  }
}
async function logout() {
  if (busy) return;
  busy = true;
  try {
    await req("logout", "POST");
    session = null;
    history.replaceState({}, "", route("login"));
    login();
  } catch (e) {
    toast(e.message, true);
  } finally {
    busy = false;
  }
}
function button(label, act, id = "", cls = "secondary") {
  return (
    '<button class="' +
    cls +
    '" data-act="' +
    act +
    '" data-id="' +
    esc(id) +
    '">' +
    label +
    "</button>"
  );
}
function layout(p, c) {
  return (
    '<aside><div class="brand"><span class="mark">S</span><span>StockFlow<small>Inventory management</small></span></div><div class="navlabel">Workspace</div><nav class="nav">' +
    Object.entries(pages)
      .map(
        ([k, v]) =>
          '<a href="' +
          route(k) +
          '" data-nav="' +
          k +
          '" class="' +
          (k === p ? "active" : "") +
          '"><span>' +
          { dashboard: "▦", inventaris: "▣", laporan: "▤", arsip: "◫" }[k] +
          "</span>" +
          v[0] +
          "</a>",
      )
      .join("") +
    '</nav><div class="sidebottom"><p style="margin-bottom:12px;font-size:14px">' +
    (session?.demo ? "Ruang demo" : "Ruang inventaris") +
    "</p>" +
    button("Keluar", "logout") +
    '</div></aside><div class="main"><header class="topbar"><span class="date">' +
    new Date().toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }) +
    '</span><div class="avatar"><span class="initial">A</span>' +
    esc(session?.username || "Admin") +
    '</div><span class="mobile">' +
    button("Keluar", "logout") +
    '</span></header><main class="content">' +
    c +
    "</main></div>"
  );
}
function header(p, b = "") {
  return (
    '<div class="headline"><div><h1>' +
    pages[p][0] +
    '</h1><p class="sub">' +
    pages[p][1] +
    "</p></div>" +
    b +
    "</div>"
  );
}
function table(head, rows) {
  return (
    '<div class="tablewrap"><table><thead><tr>' +
    head.map((v) => "<th>" + v + "</th>").join("") +
    "</tr></thead><tbody>" +
    (rows.join("") ||
      '<tr><td colspan="' +
        head.length +
        '" class="empty">Belum ada barang pada tampilan ini.</td></tr>') +
    "</tbody></table></div>"
  );
}
const status = (x) =>
  x.stok === 0 ? "Habis" : x.stok <= 5 ? "Menipis" : "Aman";
const pill = (x) =>
  '<span class="pill ' +
  (x.stok === 0 ? "zero" : x.stok <= 5 ? "low" : "") +
  '">' +
  status(x) +
  "</span>";
const baseHeads = [
  "Kode / Nama barang",
  "Kategori",
  "Stok",
  "Lokasi",
  "Status",
];
const rows = (rs, mode) =>
  rs.map(
    (x) =>
      "<tr><td><strong>" +
      esc(x.nama) +
      "</strong><small>" +
      esc(x.kode) +
      "</small></td><td>" +
      esc(x.kategori) +
      '</td><td><span class="stockqty">' +
      x.stok +
      "</span> " +
      esc(x.satuan) +
      "</td><td>" +
      esc(x.lokasi) +
      "</td><td>" +
      (mode === "arsip"
        ? '<span class="pill low">Diarsipkan</span>'
        : pill(x)) +
      "</td>" +
      (mode === "inventaris"
        ? '<td><div class="actions">' +
          button("−", "delta-minus", x.id) +
          button("+", "delta-plus", x.id) +
          button("Edit", "edit", x.id) +
          button("Arsipkan", "delete", x.id, "danger") +
          button("Hapus", "hard-delete", x.id, "danger-solid") +
          "</div></td>"
        : mode === "arsip"
          ? '<td><div class="actions">' +
            button("Pulihkan", "restore", x.id) +
            button("Hapus", "hard-delete", x.id, "danger-solid") +
            "</div></td>"
          : "") +
      "</tr>",
  );
function active() {
  return data.filter((x) => !x.deletedAt);
}
function filtered() {
  return active().filter(
    (x) =>
      (!filter || status(x) === filter) &&
      [x.kode, x.nama, x.kategori, x.lokasi]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
}
function toolbar() {
  return (
    '<div class="toolbar no-print"><input id="search" type="search" value="' +
    esc(search) +
    '" placeholder="Cari kode, nama, kategori, lokasi…" aria-label="Cari"><select id="filter" aria-label="Filter stok"><option value="">Semua status</option>' +
    ["Aman", "Menipis", "Habis"]
      .map(
        (x) =>
          "<option " + (x === filter ? "selected" : "") + ">" + x + "</option>",
      )
      .join("") +
    "</select></div>"
  );
}
function dashboard() {
  const rs = active(),
    low = rs.filter((x) => x.stok <= 5),
    sum = rs.reduce((n, x) => n + x.stok, 0),
    cats = new Set(rs.map((x) => x.kategori));
  return (
    header("dashboard", button("+ Tambah barang", "add", "", "primary")) +
    '<div class="hero"><div><h2>Kontrol inventaris tanpa repot.</h2><p>Pantau persediaan, perbarui stok, dan kelola laporan barang.</p></div>' +
    button("Lihat inventaris", "go-inventaris", "", "primary") +
    '</div><div class="stats">' +
    [
      ["Jenis barang aktif", rs.length, "▣"],
      ["Total jumlah stok", sum, "Σ"],
      ["Stok menipis / habis", low.length, "!"],
      ["Kategori", cats.size, "▦"],
    ]
      .map(
        ([l, v, i]) =>
          '<div class="card"><div class="stat-label">' +
          l +
          '<span class="stat-icon">' +
          i +
          '</span></div><div class="stat-value">' +
          v +
          "</div></div>",
      )
      .join("") +
    '</div><div class="split"><section class="card"><h2>Kondisi stok</h2><p class="sub">Perbandingan jenis barang aman dan menipis</p><div class="bar"><span style="width:' +
    (rs.length ? ((rs.length - low.length) / rs.length) * 100 : 0) +
    '%"></span></div><div class="legend"><span>Aman ' +
    (rs.length - low.length) +
    "</span><span>Perlu perhatian " +
    low.length +
    '</span></div></section><section class="card weather"><h2>Cuaca lokasi gudang (Ponorogo)</h2><strong id="temperature">…</strong><p class="sub" id="weather-info">Memuat REST API Open-Meteo…</p>' +
    button("Perbarui", "weather") +
    '</section></div><section class="card"><div class="sectionhead"><h2>Stok perlu perhatian</h2><a href="' +
    route("inventaris") +
    '" data-nav="inventaris">Lihat semua</a></div>' +
    table(baseHeads, rows(low, "report")) +
    "</section>"
  );
}
function drawRows() {
  const t = document.querySelector("#rows");
  if (!t) return;
  const p = current();
  t.innerHTML = table(
    p === "inventaris" ? [...baseHeads, "Aksi"] : baseHeads,
    rows(filtered(), p),
  );
  const total = document.querySelector("#total-report");
  if (total)
    total.textContent =
      filtered().length +
      " jenis barang • " +
      filtered().reduce((n, x) => n + x.stok, 0) +
      " jumlah stok";
}
function render() {
  if (!session) return login();
  const p = pages[current()] ? current() : "dashboard";
  if (loadError) {
    root.innerHTML = layout(
      p,
      header(p) +
        '<section class="card"><div class="inline-error" role="alert">' +
        esc(loadError) +
        "</div>" +
        button("Coba lagi", "retry", "", "primary") +
        "</section>",
    );
    return;
  }
  let c =
    p === "dashboard"
      ? dashboard()
      : p === "inventaris"
        ? header(p, button("+ Tambah barang", "add", "", "primary")) +
          '<section class="card">' +
          toolbar() +
          '<div id="rows"></div></section>'
        : p === "laporan"
          ? header(p, button("Cetak / Simpan PDF", "print", "", "primary")) +
            '<section class="card"><h2>Laporan persediaan aktif</h2><p class="report-date">Tanggal: ' +
            new Date().toLocaleDateString("id-ID") +
            ' • <span id="total-report"></span></p>' +
            toolbar() +
            '<div id="rows"></div></section>'
          : header(p) +
            '<section class="card">' +
            table(
              [...baseHeads, "Aksi"],
              rows(
                data.filter((x) => x.deletedAt),
                "arsip",
              ),
            ) +
            "</section>";
  root.innerHTML = layout(p, c);
  drawRows();
  if (p === "dashboard") weather();
  const s = document.querySelector("#search"),
    f = document.querySelector("#filter");
  if (s)
    s.oninput = () => {
      search = s.value;
      drawRows();
    };
  if (f)
    f.onchange = () => {
      filter = f.value;
      drawRows();
    };
}
async function load() {
  const p = pages[current()] ? current() : "dashboard";
  root.innerHTML = layout(
    p,
    header(p) +
      '<div class="card loading" role="status">Memuat data inventaris…</div>',
  );
  try {
    data = await req("barang");
    loadError = "";
  } catch (e) {
    if (e.status === 401) {
      session = null;
      history.replaceState({}, "", route("login"));
      login();
      return;
    }
    loadError = e.message;
  }
  render();
}
async function weather() {
  const t = document.querySelector("#temperature"),
    i = document.querySelector("#weather-info");
  if (!t) return;
  t.textContent = "…";
  i.textContent = "Memuat REST API Open-Meteo…";
  try {
    const r = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=-7.87&longitude=111.46&current=temperature_2m,relative_humidity_2m&timezone=Asia%2FJakarta",
      { signal: AbortSignal.timeout(8000) },
    );
    if (!r.ok) throw Error();
    const x = await r.json();
    t.textContent = x.current.temperature_2m + " °C";
    i.textContent =
      "Kelembapan " + x.current.relative_humidity_2m + "% • Open-Meteo";
  } catch {
    t.textContent = "—";
    i.textContent = "Data cuaca gagal dimuat. Klik Perbarui.";
  }
}
function formModal(id) {
  const d = data.find((x) => x.id === id) || {};
  mc.innerHTML =
    '<div class="modalhead"><h2>' +
    (id ? "Edit barang" : "Tambah barang") +
    '</h2><button class="x" data-act="close" aria-label="Tutup">×</button></div><form id="record" novalidate><div class="form-row">' +
    field("kode", "Kode barang", "text", d.kode, 'maxlength="30"') +
    field("nama", "Nama barang", "text", d.nama, 'maxlength="100"') +
    '</div><div class="form-row">' +
    field("kategori", "Kategori", "text", d.kategori, 'maxlength="50"') +
    field("satuan", "Satuan", "text", d.satuan || "unit", 'maxlength="30"') +
    '</div><div class="form-row">' +
    field(
      "stok",
      "Stok",
      "number",
      d.stok ?? 0,
      'min="0" max="1000000" step="1"',
    ) +
    field("lokasi", "Lokasi", "text", d.lokasi, 'maxlength="80"') +
    '</div><p class="error" role="alert"></p><div class="modal-actions"><button type="button" class="secondary" data-act="close">Batal</button><button class="primary">Simpan</button></div></form>';
  const f = mc.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = f.querySelector(".primary");
    if (b.disabled) return;
    clearErrors(f);
    const v = Object.fromEntries(new FormData(f)),
      errors = {};
    for (const [k, max] of Object.entries({
      kode: 30,
      nama: 100,
      kategori: 50,
      satuan: 30,
      lokasi: 80,
    })) {
      v[k] = v[k].trim();
      if (!v[k] || v[k].length > max)
        errors[k] = "Wajib diisi, maksimal " + max + " karakter.";
    }
    if (
      !/^\d+$/.test(v.stok) ||
      !Number.isSafeInteger(Number(v.stok)) ||
      Number(v.stok) > 1000000
    )
      errors.stok = "Isi bilangan bulat antara 0 dan 1.000.000.";
    if (Object.keys(errors).length)
      return showError(f, {
        message: "Periksa input yang ditandai.",
        fields: errors,
      });
    v.stok = Number(v.stok);
    b.disabled = true;
    b.textContent = "Menyimpan…";
    try {
      await req("barang" + (id ? "/" + id : ""), id ? "PUT" : "POST", v);
      modal.close();
      await load();
      toast("Data berhasil disimpan.");
    } catch (e) {
      showError(f, e);
    } finally {
      b.disabled = false;
      b.textContent = "Simpan";
    }
  };
  modal.showModal();
}
function confirmAction(act, id) {
  const x = data.find((v) => v.id === id);
  if (!x) return;
  const hard = act === "hard-delete";
  mc.innerHTML =
    '<div class="modalhead"><h2>' +
    (hard
      ? "Hapus permanen barang"
      : act === "delete"
        ? "Arsipkan barang"
        : "Pulihkan barang") +
    '</h2><button class="x" data-act="close">×</button></div><p class="sub">' +
    esc(x.nama) +
    " • " +
    esc(x.kode) +
    '</p><p class="sub">' +
    (hard
      ? (x.stok > 0
          ? "Stok saat ini masih " +
            x.stok +
            " " +
            esc(x.satuan) +
            ". Data akan dihapus permanen dan tidak dapat dipulihkan."
          : "Data akan dihapus permanen dan tidak dapat dipulihkan.")
      : act === "delete"
        ? "Data akan disembunyikan, bukan dihapus permanen."
        : "Data kembali ke inventaris aktif.") +
    '</p><p class="error" role="alert"></p><div class="modal-actions"><button class="secondary" data-act="close">Batal</button><button id="confirm" class="' +
    (hard ? "danger-solid" : "primary") +
    '">' +
    (hard ? "Hapus permanen" : "Konfirmasi") +
    "</button></div>";
  modal.showModal();
  mc.querySelector("#confirm").onclick = async (e) => {
    const b = e.currentTarget;
    if (b.disabled) return;
    b.disabled = true;
    b.textContent = "Memproses…";
    try {
      await req(
        "barang/" +
          id +
          (hard ? "/permanen" : act === "restore" ? "/restore" : ""),
        act === "restore" ? "PATCH" : "DELETE",
      );
      modal.close();
      await load();
      toast(
        hard
          ? "Barang berhasil dihapus permanen."
          : "Perubahan berhasil disimpan.",
      );
    } catch (e) {
      mc.querySelector(".error").textContent = e.message;
    } finally {
      b.disabled = false;
      b.textContent = hard ? "Hapus permanen" : "Konfirmasi";
    }
  };
}
async function delta(id, val, b) {
  if (busy) return;
  busy = true;
  const original = b.textContent;
  b.disabled = true;
  b.textContent = "…";
  try {
    await req("barang/" + id + "/stok", "PATCH", { delta: val });
    await load();
    toast("Stok diperbarui.");
  } catch (e) {
    toast(e.message, true);
  } finally {
    busy = false;
    b.disabled = false;
    b.textContent = original;
  }
}
document.addEventListener("click", async (e) => {
  const n = e.target.closest("[data-nav]");
  if (n) {
    e.preventDefault();
    nav(n.dataset.nav);
    return;
  }
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const { act, id } = b.dataset;
  if (act === "retry") load();
  else if (act === "retry-start") start();
  else if (act === "logout") logout();
  else if (act === "go-inventaris") nav("inventaris");
  else if (act === "add" || act === "edit") formModal(id);
  else if (act === "delete" || act === "restore" || act === "hard-delete")
    confirmAction(act, id);
  else if (act === "close") {
    if (!mc.querySelector("button:disabled")) modal.close();
  } else if (act.startsWith("delta-"))
    delta(id, act === "delta-plus" ? 1 : -1, b);
  else if (act === "weather") {
    b.disabled = true;
    await weather();
    b.disabled = false;
  } else if (act === "print") {
    b.disabled = true;
    b.textContent = "Menyiapkan…";
    try {
      data = await req("barang");
      drawRows();
      window.print();
    } catch (e) {
      toast(e.message, true);
    } finally {
      b.disabled = false;
      b.textContent = "Cetak / Simpan PDF";
    }
  }
});
modal.addEventListener("cancel", (e) => {
  if (mc.querySelector("button:disabled")) e.preventDefault();
});
start();
