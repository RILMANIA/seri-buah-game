// Seri Buah — Game: server lokal
// Mesin dasarnya diambil dari Seri Buah: kosakata dibaca dari file Excel di
// folder kosakata/ + foto di kosakata/buah/*.jpg, dibaca ulang setiap kali
// permainan dimulai (simpan Excel, mulai lagi — tidak perlu restart).
//
// Yang disimpan ke folder data/ di laptop ini (tidak dikirim ke internet):
//   data/sessions.jsonl — satu baris = satu sesi permainan (Pilih Buah,
//   Keranjang, Kartu Pasangan, atau Sebut Nama), dengan catatan setiap respons:
//   stimulus, target, respons, jenis interaksi, jeda, bantuan, percobaan,
//   selesai/tidak, waktu.
// Rekaman suara TIDAK disimpan; yang tersimpan hanya teks yang dikenali Chrome.

const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = process.env.PORT || 3010;

const DATA_DIR = path.join(__dirname, "data");
const SESSIONS_FILE = path.join(DATA_DIR, "sessions.jsonl");
fs.mkdirSync(DATA_DIR, { recursive: true });

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ---------------------------------------------------------------------------
// Kosakata — sama persis dengan Seri Buah.
// ---------------------------------------------------------------------------
let XLSX;
try { XLSX = require("xlsx"); } catch (e) { XLSX = require("./vendor/xlsx.full.min.js"); }
const KOSAKATA_DIR = process.env.KOSAKATA_DIR || path.join(__dirname, "kosakata");
const CATEGORY = { sheet: "Buah", folder: "buah", attrs: ["warna", "rasa", "cara_makan"] };
app.use("/kosakata", express.static(KOSAKATA_DIR));

function slug(s) {
  return String(s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function cell(v) { return String(v === undefined || v === null ? "" : v).trim(); }

function loadVocab() {
  const problems = [];
  if (!fs.existsSync(KOSAKATA_DIR)) {
    return { error: `Folder kosakata tidak ditemukan. Letakkan folder "kosakata" di dalam folder aplikasi ini (${__dirname}).`, items: [], questions: [], problems };
  }
  const xlsxFiles = fs.readdirSync(KOSAKATA_DIR).filter((f) => /\.xlsx$/i.test(f) && !f.startsWith("~$"));
  if (!xlsxFiles.length) return { error: "File Excel database tidak ditemukan di dalam folder kosakata.", items: [], questions: [], problems };
  let wb;
  try { wb = XLSX.read(fs.readFileSync(path.join(KOSAKATA_DIR, xlsxFiles[0])), { type: "buffer" }); }
  catch (e) { return { error: "File Excel tidak bisa dibaca. Kalau sedang terbuka di Excel, simpan lalu tutup dulu.", items: [], questions: [], problems }; }

  const sheetName = wb.SheetNames.find((n) => n.toLowerCase() === CATEGORY.sheet.toLowerCase());
  if (!sheetName) return { error: `Lembar "${CATEGORY.sheet}" tidak ada di file Excel.`, items: [], questions: [], problems };
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: "" });

  const folder = path.join(KOSAKATA_DIR, CATEGORY.folder);
  const onDisk = fs.existsSync(folder) ? fs.readdirSync(folder) : [];
  const items = [];
  rows.forEach((r) => {
    const kata = cell(r.kata);
    if (!kata || cell(r.aktif).toLowerCase() === "tidak") return;
    const file = cell(r.file_foto);
    const actual = onDisk.find((f) => f === file) || onDisk.find((f) => f.toLowerCase() === file.toLowerCase());
    if (!file || !actual) {
      problems.push(`"${kata}" dilewati: foto ${file ? `"${file}" tidak ada di folder ${CATEGORY.folder}` : "belum diisi di Excel"}.`);
      return;
    }
    const attrs = {};
    CATEGORY.attrs.forEach((a) => { if (cell(r[a])) attrs[a] = cell(r[a]); });
    items.push({
      id: CATEGORY.folder + ":" + slug(kata),
      kata,
      aliases: cell(r.sebutan_lain).split(",").map((x) => x.trim()).filter(Boolean),
      tingkat: cell(r.tingkat).toLowerCase() || "sedang",
      attrs,
      photo: "/kosakata/" + CATEGORY.folder + "/" + encodeURIComponent(actual)
    });
  });

  const qSheet = wb.SheetNames.find((n) => n.toLowerCase() === "pertanyaan");
  const questions = qSheet ? XLSX.utils.sheet_to_json(wb.Sheets[qSheet], { defval: "" })
    .filter((q) => cell(q.aktif).toLowerCase() !== "tidak")
    .filter((q) => ["semua", CATEGORY.sheet.toLowerCase()].includes(cell(q.kategori).toLowerCase()))
    .map((q) => ({ kolom: cell(q.kolom), open: cell(q.pertanyaan_terbuka), choice: cell(q.pertanyaan_pilihan) }))
    .filter((q) => q.open) : [];

  return { category: CATEGORY.sheet, items, questions, problems };
}

app.get("/api/vocab", (req, res) => res.json(loadVocab()));

// ---------------------------------------------------------------------------
// Sesi permainan
// ---------------------------------------------------------------------------
const GAMES = {
  pilih: "Pilih Buah",
  keranjang: "Keranjang",
  kartu: "Kartu Pasangan",
  sebut: "Sebut Nama"
};

function readSessions() {
  if (!fs.existsSync(SESSIONS_FILE)) return [];
  return fs.readFileSync(SESSIONS_FILE, "utf8").split("\n").filter((l) => l.trim())
    .map((l) => { try { return JSON.parse(l); } catch (e) { return null; } })
    .filter(Boolean);
}

// Simpan satu sesi permainan. Sesi yang sama tidak disimpan dua kali.
app.post("/api/sessions", (req, res) => {
  const s = req.body || {};
  if (!s.sessionId || !GAMES[s.game] || !Array.isArray(s.events)) {
    return res.status(400).json({ error: "sessionId, game, dan events wajib ada" });
  }
  const existing = readSessions();
  if (existing.some((x) => x.sessionId === s.sessionId)) return res.json({ ok: true, duplicate: true });
  const mine = existing.filter((x) => x.childId === s.childId);
  const record = {
    sessionId: s.sessionId,
    visitId: s.visitId || null, // satu kali duduk bermain (beberapa permainan berurutan)
    childId: s.childId || null,
    childName: s.childName || "",
    game: s.game,
    sessionNumber: mine.length + 1,
    gameNumber: mine.filter((x) => x.game === s.game).length + 1,
    startedAt: s.startedAt || null,
    finishedAt: s.finishedAt || null,
    savedAt: new Date().toISOString(),
    completed: !!s.completed,
    settings: s.settings || {},
    events: s.events
  };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.appendFileSync(SESSIONS_FILE, JSON.stringify(record) + "\n", "utf8");
  res.json({ ok: true, sessionNumber: record.sessionNumber });
});

// ---------------------------------------------------------------------------
// Catatan untuk pendamping — pengamatan saja, bukan penilaian kemampuan.
// ---------------------------------------------------------------------------
function avg(list) { return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null; }
function round1(n) { return n === null ? null : +n.toFixed(1); }

function summarize(events) {
  const lat = events.filter((e) => typeof e.latencyMs === "number").map((e) => e.latencyMs / 1000);
  return {
    targets: events.length,
    completed: events.filter((e) => e.completion).length,
    firstTry: events.filter((e) => e.completion && e.attempt === 1 && !e.prompt).length,
    withHelp: events.filter((e) => e.prompt > 0).length,
    avgLatencySec: round1(avg(lat))
  };
}

app.get("/api/catatan", (req, res) => {
  const out = {};
  readSessions().forEach((s) => {
    const k = s.childId || "tanpa-id";
    const c = (out[k] = out[k] || { childName: s.childName, sessions: [], games: {}, items: {} });
    c.childName = s.childName || c.childName;
    const sum = summarize(s.events || []);
    c.sessions.push({ sessionNumber: s.sessionNumber, game: s.game, gameName: GAMES[s.game], date: s.finishedAt || s.savedAt, finished: s.completed, ...sum });
    const g = (c.games[s.game] = c.games[s.game] || { name: GAMES[s.game], sessions: [] });
    g.sessions.push({ gameNumber: s.gameNumber, date: s.finishedAt || s.savedAt, ...sum });
    (s.events || []).forEach((e) => {
      if (!e.targetId) return;
      const it = (c.items[e.targetId] = c.items[e.targetId] || { kata: e.target, byGame: {}, heard: {} });
      const ig = (it.byGame[s.game] = it.byGame[s.game] || []);
      ig.push(e);
      if (s.game === "sebut") (e.heard || []).forEach((w) => { it.heard[w] = (it.heard[w] || 0) + 1; });
    });
  });
  Object.values(out).forEach((c) => {
    c.sessions.sort((a, b) => b.sessionNumber - a.sessionNumber);
    Object.values(c.games).forEach((g) => {
      g.sessions.sort((a, b) => a.gameNumber - b.gameNumber);
      g.notes = gameNotes(g.sessions);
    });
    Object.keys(c.items).forEach((id) => {
      const it = c.items[id];
      const games = {};
      Object.keys(it.byGame).forEach((gk) => { games[gk] = summarize(it.byGame[gk]); });
      c.items[id] = { kata: it.kata, games, heard: Object.keys(it.heard).map((w) => ({ word: w, count: it.heard[w] })).sort((a, b) => b.count - a.count).slice(0, 6) };
    });
  });
  res.json({ games: GAMES, children: out });
});

// Bandingkan separuh awal dan separuh akhir sesi suatu permainan. Kalimatnya
// menggambarkan yang terlihat ("jeda makin pendek"), bukan nilai kemampuan.
const MIN_SESSIONS = 3;
function gameNotes(rows) {
  if (rows.length < MIN_SESSIONS) return [`Pola baru dibaca setelah minimal ${MIN_SESSIONS} sesi (sekarang ${rows.length}).`];
  const half = Math.floor(rows.length / 2);
  const early = rows.slice(0, half), late = rows.slice(rows.length - half);
  const notes = [];
  const share = (rs, key) => { const t = rs.reduce((a, r) => a + r.targets, 0); return t ? rs.reduce((a, r) => a + r[key], 0) / t : null; };
  const f1 = share(early, "firstTry"), f2 = share(late, "firstTry");
  if (f1 !== null && f2 !== null) {
    if (f2 - f1 >= 0.25) notes.push("Lebih sering langsung tepat pada percobaan pertama dibanding sesi-sesi awal.");
    else if (f1 - f2 >= 0.25) notes.push("Lebih jarang langsung tepat pada percobaan pertama dibanding sesi-sesi awal.");
    else notes.push("Seberapa sering langsung tepat pada percobaan pertama relatif sama.");
  }
  const h1 = share(early, "withHelp"), h2 = share(late, "withHelp");
  if (h1 !== null && h2 !== null) {
    if (h1 - h2 >= 0.25) notes.push("Bantuan (sorotan, petunjuk, atau contoh) makin jarang dibutuhkan.");
    else if (h2 - h1 >= 0.25) notes.push("Bantuan lebih sering dibutuhkan dibanding sesi-sesi awal.");
  }
  const l1 = avg(early.map((r) => r.avgLatencySec).filter((x) => x !== null));
  const l2 = avg(late.map((r) => r.avgLatencySec).filter((x) => x !== null));
  const f = (n) => n.toFixed(1).replace(".", ",");
  if (l1 && l2) {
    if (l2 / l1 <= 0.85) notes.push(`Jeda sebelum merespons makin pendek (${f(l1)} → ${f(l2)} detik).`);
    else if (l2 / l1 >= 1.15) notes.push(`Jeda sebelum merespons lebih panjang dibanding sesi awal (${f(l1)} → ${f(l2)} detik).`);
    else notes.push(`Jeda sebelum merespons relatif stabil (sekitar ${f(l2)} detik).`);
  }
  return notes;
}

app.get("/health", (req, res) => res.json({ status: "ok" }));

app.listen(PORT, () => {
  console.log(`Seri Buah - Game berjalan di http://localhost:${PORT}`);
  console.log(`Catatan sesi disimpan di: ${SESSIONS_FILE}`);
  const v = loadVocab();
  if (v.error) console.log("PERHATIAN: " + v.error);
  else console.log(`Kosakata ${v.category}: ${v.items.length} kata aktif siap dipakai.` + (v.problems.length ? ` ${v.problems.length} dilewati (lihat halaman awal).` : ""));
});
