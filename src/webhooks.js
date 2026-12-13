const crypto = require('crypto');
const fs = require('fs');
const { pool } = require('./db');

const sign = (secret, data) => 'sha256=' + crypto.createHmac('sha256', secret).update(data).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const newKey = () => 'pk_' + crypto.randomBytes(24).toString('base64url');
const newSecret = () => 'whsec_' + crypto.randomBytes(24).toString('base64url');

function posterUrls(base, slug) {
  const f = (fmt, exts) => Object.fromEntries(exts.map(e => [e, `${base}/img/${slug}/${fmt}.${e}`]));
  return {
    a2: f('a2', ['png', 'jpg', 'pdf']),
    xbanner: f('xbanner', ['png', 'jpg', 'pdf']),
    share: f('share', ['png', 'jpg']),
    semua_zip: `${base}/img/${slug}/semua.zip`,
  };
}

const { bersihkanNama, anggotaPeneliti } = require('./nama');

// Bentuk data penelitian yang dikirim ke aplikasi lain (tanpa data internal seperti id pengguna).
function ringkasData(r, base) {
  return {
    slug: r.slug,
    judul: r.judul,
    tahun: r.tahun,
    prodi: r.prodi_id ? { kode: r.prodi_kode, nama: r.prodi_nama } : null,
    peneliti_utama: { nama: bersihkanNama(r.peneliti_nama), journey_slug: r.peneliti_ref || null, instansi: r.peneliti_ref ? null : (r.peneliti_instansi || null) },
    anggota_peneliti: anggotaPeneliti(r).map(a => ({ nama: bersihkanNama(a.nama), journey_slug: a.ref || null, instansi: a.ref ? null : (a.instansi || null) })),
    abstrak: r.abstrak,
    skema: r.skema || '', tkt_akhir: r.tkt_akhir || '', kata_kunci: r.kata_kunci || '',
    jenis_penelitian: r.jenis_penelitian || null,
    total_biaya: Number(r.total_biaya) || 0,
    anggaran: r.anggaran,
    sumber_anggaran: r.sumber_anggaran,
    output_penelitian: r.output_penelitian || [],
    tampil: require('./tampil').petaTampil(r.tampil),
    foto_peneliti: r.foto_peneliti ? `${base}/uploads/${r.foto_peneliti}` : null,
    foto: (r.foto || []).map(f => ({ url: `${base}/uploads/${f.file}`, keterangan: f.keterangan })),
    sponsor: (r.sponsor || []).map(x => ({ nama: x.nama, logo: `${base}/uploads/${x.file}`, posisi: x.posisi })),
    dibuat: r.created_at,
    diperbarui: r.updated_at,
    halaman: `${base}/p/${r.slug}`,
    poster: posterUrls(base, r.slug),
  };
}

async function catat(whId, event, slug, status, ok, detail) {
  await pool.query('INSERT INTO webhook_log (webhook_id,event,slug,status,ok,detail) VALUES ($1,$2,$3,$4,$5,$6)',
    [whId, event, slug || null, status || null, ok, String(detail || '').slice(0, 300)]).catch(() => {});
}

// Jalankan permintaan dengan percobaan ulang untuk galat sementara (5xx/429/jaringan).
async function denganCobaUlang(wh, event, slug, buatRequest, maksimal = 3) {
  let status = null, detail = '';
  for (let i = 0; i < maksimal; i++) {
    try {
      const res = await buatRequest();
      status = res.status;
      if (res.ok) { await catat(wh.id, event, slug, status, true, 'OK'); return { ok: true, status }; }
      detail = `HTTP ${res.status}`;
      if (status < 500 && status !== 429) break;
    } catch (e) { detail = e.cause?.code || e.message; status = null; }
    if (i < maksimal - 1) await sleep(1000 * 2 ** i);
  }
  await catat(wh.id, event, slug, status, false, detail);
  return { ok: false, status, detail };
}

function kirimJson(wh, event, payload) {
  const body = JSON.stringify({ event, waktu: new Date().toISOString(), ...payload });
  return denganCobaUlang(wh, event, payload.penelitian?.slug, () => fetch(wh.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'PosterPenelitian/1.0',
      'X-Poster-Event': event,
      'X-Poster-Signature': sign(wh.rahasia, body),
    },
    body,
    signal: AbortSignal.timeout(10000),
  }));
}

// Kirim berkas poster (multipart/form-data, bidang "berkas") ke aplikasi tujuan.
function kirimBerkas(wh, row, fmt, ext, file, mime, base) {
  const buf = fs.readFileSync(file);
  const ts = String(Date.now());
  return denganCobaUlang(wh, 'poster.berkas', row.slug, () => {
    const fd = new FormData();
    fd.append('event', 'poster.berkas');
    fd.append('slug', row.slug);
    fd.append('judul', row.judul);
    fd.append('format', fmt);
    fd.append('tipe', ext);
    fd.append('metadata', JSON.stringify(ringkasData(row, base)));
    fd.append('berkas', new Blob([buf], { type: mime }), `poster-${fmt}-${row.slug}.${ext}`);
    return fetch(wh.url, {
      method: 'POST',
      headers: {
        'User-Agent': 'PosterPenelitian/1.0',
        'X-Poster-Event': 'poster.berkas',
        'X-Poster-Timestamp': ts,
        'X-Poster-Signature': sign(wh.rahasia, `${ts}.${row.slug}.${fmt}.${ext}`),
      },
      body: fd,
      signal: AbortSignal.timeout(60000),
    });
  }, 2);
}

// Beri tahu semua webhook aktif (milik prodi itu atau umum). Tidak menunggu hasil.
async function dispatch(event, row, base) {
  try {
    const { rows } = await pool.query('SELECT * FROM webhook WHERE aktif AND (prodi_id IS NULL OR prodi_id=$1)', [row.prodi_id]);
    for (const wh of rows) kirimJson(wh, event, { penelitian: ringkasData(row, base) }).catch(() => {});
  } catch (e) { console.error('Webhook dispatch gagal:', e.message); }
}

module.exports = { sign, newKey, newSecret, posterUrls, ringkasData, kirimJson, kirimBerkas, dispatch };
