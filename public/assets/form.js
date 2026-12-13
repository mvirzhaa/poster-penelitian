const slug = new URLSearchParams(location.search).get('slug');
const form = $('#f'), msg = $('#msg'), fotos = $('#fotos');
const MAX = 8;
let existing = [];

const SYARAT = { peneliti: { p: 800, s: 800, ideal: 1200 }, kegiatan: { p: 1600, s: 800, ideal: 1600, ideal1: 2400 }, logo: { p: 600, s: 100, ideal: 1000 } };

function setMsg(t, cls = '') { msg.textContent = t; msg.className = 'msg ' + cls; }

function ukuran(file) {
  return new Promise(res => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { res({ w: im.naturalWidth, h: im.naturalHeight }); URL.revokeObjectURL(u); };
    im.onerror = () => { res(null); URL.revokeObjectURL(u); };
    im.src = u;
  });
}

// Periksa resolusi di sisi peramban agar staf langsung tahu sebelum mengunggah.
async function cekFile(file, jenis, hintEl, pertama = false) {
  hintEl.className = 'hint';
  if (!file) { hintEl.textContent = ''; hintEl.dataset.ok = '1'; return true; }
  const d = await ukuran(file), s = SYARAT[jenis];
  if (!d) { hintEl.textContent = '✗ Berkas bukan gambar yang dapat dibaca (gunakan JPG/PNG/WebP).'; hintEl.classList.add('bad'); hintEl.dataset.ok = '0'; return false; }
  const panjang = Math.max(d.w, d.h), pendek = Math.min(d.w, d.h), info = `${d.w} × ${d.h} px`;
  if (panjang < s.p || pendek < s.s) {
    hintEl.textContent = `✗ ${info}: terlalu kecil dan akan tampak pecah saat dicetak. Minimal sisi panjang ${s.p} px dan sisi pendek ${s.s} px. Gunakan foto ukuran asli.`;
    hintEl.classList.add('bad'); hintEl.dataset.ok = '0'; return false;
  }
  const target = pertama && s.ideal1 ? s.ideal1 : s.ideal;
  if (jenis === 'peneliti' ? pendek < target : panjang < target) {
    hintEl.textContent = `⚠ ${info}: memenuhi syarat minimal, tetapi ${pertama && s.ideal1 ? 'foto utama sebaiknya ≥ ' + target + ' px' : 'lebih baik ≥ ' + target + ' px'} agar tajam.`;
    hintEl.classList.add('warn');
  } else { hintEl.textContent = `✓ ${info}: resolusi baik untuk cetak.`; hintEl.classList.add('ok'); }
  hintEl.dataset.ok = '1'; return true;
}

// Pratinjau + cek foto tunggal (peneliti, logo)
document.querySelectorAll('input[type=file][data-pv]').forEach(input => {
  input.addEventListener('change', () => {
    const box = document.getElementById(input.dataset.pv);
    const old = box.dataset.old || '';
    box.innerHTML = input.files[0] ? `<img class="${input.name === 'foto_peneliti' ? 'round' : ''}" src="${URL.createObjectURL(input.files[0])}">` : old;
    cekFile(input.files[0], input.dataset.jenis, document.querySelector(`[data-hint="${input.dataset.jenis}"]`));
  });
});

// Penghitung karakter (saran, bukan batas keras)
document.querySelectorAll('textarea[data-rec]').forEach(t => {
  const c = document.createElement('div'); c.className = 'cnt'; t.after(c);
  const upd = () => { const n = t.value.length, r = +t.dataset.rec; c.textContent = `${n} karakter · disarankan ≤ ${r}`; c.classList.toggle('over', n > r); };
  t.addEventListener('input', upd); upd(); t._upd = upd;
});

// Warna
api('/api/tema').then(list => {
  $('#themes').innerHTML = list.map((t, i) => `<label><input type="radio" name="tema" value="${t.id}" ${i === 0 ? 'checked' : ''}><span><i style="background:linear-gradient(135deg,${t.pd},${t.p})"></i>${t.nama}</span></label>`).join('');
  if (window.__tema) form.elements.tema.value = window.__tema;
});

// Logo sponsor: pilih logo + posisi (dapat diedit kapan saja)
let sponsorTerpilih = {};
async function muatSponsor() {
  const list = await api('/api/sponsor');
  const box = $('#sponsorList');
  if (!list.length) { box.innerHTML = `<p class="hint">Belum ada logo sponsor. <a href="${u('/sponsor.html')}" target="_blank">Tambahkan di sini</a>, lalu muat ulang halaman ini.</p>`; return; }
  box.innerHTML = list.map(x => {
    const pilih = sponsorTerpilih[x.id];
    return `<label class="spon ${pilih ? 'on' : ''}" data-id="${x.id}">
      <input type="checkbox" name="sponsor_id" value="${x.id}" ${pilih ? 'checked' : ''}>
      <span class="lg"><img src="${u('/uploads/' + esc(x.file))}" alt=""></span>
      <span class="nm">${esc(x.nama)}<small>${esc(x.prodi_nama || 'Umum')}</small></span>
      <select name="sponsor_pos_${x.id}" ${pilih ? '' : 'disabled'}>
        <option value="kiri_atas" ${pilih === 'kiri_atas' ? 'selected' : ''}>Kiri atas</option>
        <option value="kanan_bawah" ${pilih !== 'kiri_atas' ? 'selected' : ''}>Kanan bawah</option>
      </select></label>`;
  }).join('');
  $$('.spon', box).forEach(l => {
    const cb = $('input[type=checkbox]', l), sel = $('select', l);
    cb.onchange = () => { sel.disabled = !cb.checked; l.classList.toggle('on', cb.checked); };
  });
}

// Baris foto kegiatan
const totalFotos = () => existing.filter(e => !e.hapus).length + fotos.querySelectorAll('.foto.baru').length;
function refreshAdd() { $('#addFoto').disabled = totalFotos() >= MAX; }
const adaFotoSebelum = row => existing.filter(e => !e.hapus).length + [...fotos.querySelectorAll('.foto.baru')].indexOf(row);
function addRow() {
  if (totalFotos() >= MAX) return;
  const d = document.createElement('div'); d.className = 'foto baru';
  d.innerHTML = `<img alt=""><div><input type="file" accept="image/*"><div class="hint"></div><input type="text" placeholder="Keterangan foto (opsional)" maxlength="200" style="margin-top:6px"></div><button type="button" class="btn danger sm">Hapus</button>`;
  const file = d.querySelector('input[type=file]'), img = d.querySelector('img'), hint = d.querySelector('.hint');
  file.onchange = () => { if (file.files[0]) img.src = URL.createObjectURL(file.files[0]); cekFile(file.files[0], 'kegiatan', hint, adaFotoSebelum(d) === 0); };
  d.querySelector('button').onclick = () => { d.remove(); refreshAdd(); };
  fotos.appendChild(d); refreshAdd();
}
$('#addFoto').onclick = addRow;

function addExisting(f) {
  const d = document.createElement('div'); d.className = 'foto';
  d.innerHTML = `<img src="${u('/uploads/' + esc(f.file))}" alt=""><div><input type="text" name="ket_${f.id}" value="${esc(f.keterangan)}" placeholder="Keterangan foto" maxlength="200"></div>
    <label style="margin:0;font-weight:400;font-size:13px"><input type="checkbox" name="hapus_foto" value="${f.id}"> hapus</label>`;
  const cb = d.querySelector('input[type=checkbox]');
  cb.onchange = () => { f.hapus = cb.checked; d.style.opacity = cb.checked ? .4 : 1; refreshAdd(); };
  fotos.appendChild(d);
}

async function init() {
  initUtama();
  await initHeader('data', 'Poster Penelitian');
  if (ME.peran === 'admin') {
    $('#fsProdi').hidden = false;
    const pr = await api('/api/prodi');
    const fak = [...new Set(pr.map(x => x.fakultas || 'Lainnya'))];
    fak.forEach(f => $('#selProdi').insertAdjacentHTML('beforeend', `<optgroup label="${esc(f)}">${pr.filter(x => (x.fakultas || 'Lainnya') === f).map(x => `<option value="${x.id}">${esc(x.nama)}</option>`).join('')}</optgroup>`));
    $('#selProdi').required = true;
  }
  if (!slug) { addRow(); await muatOpsi(); await muatSponsor(); return; }
  $('#isiForm').hidden = false;
  $('#ttl').textContent = 'Edit data penelitian';
  const r = await api('/api/penelitian/' + slug).catch(e => { setMsg(e.message, 'err'); return null; });
  if (!r) return;
  for (const el of form.elements) {
    if (el.name && el.type !== 'file' && el.type !== 'radio' && el.type !== 'checkbox' && r[el.name] !== undefined) el.value = r[el.name] ?? '';
  }
  window.__tema = r.tema; if (form.elements.tema?.length) form.elements.tema.value = r.tema;
  document.querySelectorAll('textarea[data-rec]').forEach(t => t._upd());
  const withDel = (id, file, round) => {
    const box = $('#' + id); if (!file) return;
    box.innerHTML = `<img class="${round ? 'round' : ''}" src="${u('/uploads/' + esc(file))}"><label><input type="checkbox" name="${round ? 'hapus_foto_peneliti' : 'hapus_logo'}" value="1"> hapus</label>`;
    box.dataset.old = box.innerHTML;
  };
  withDel('pvFoto', r.foto_peneliti, true);
  sponsorTerpilih = Object.fromEntries((r.sponsor || []).map(x => [x.id, x.posisi]));
  pilihUtama = r.peneliti_ref ? r.peneliti_nama : ''; hintUtama();
  await muatOpsi(r.output_penelitian || [], r.tampil);
  if (r.jenis_penelitian) {
    const rd = form.querySelector(`input[name=jenis_penelitian][value="${r.jenis_penelitian}"]`);
    if (rd) { rd.checked = true; await muatBiaya(r.jenis_penelitian, r.biaya || []); }
  } else if (r.anggaran) { $('#biayaBody').innerHTML = `<tr><td colspan="3" class="h">Data lama memakai anggaran teks (${esc(r.anggaran)}). Pilih jenis penelitian di atas untuk mengganti dengan komponen biaya.</td></tr>`; }
  (r.anggota_peneliti || []).forEach(a => tambahAnggota(a.nama, a.ref, a.instansi));
  await muatSponsor();
  existing = r.foto; r.foto.forEach(addExisting);
  if (!r.foto.length) addRow(); else refreshAdd();
}
init();

form.addEventListener('submit', async e => {
  e.preventDefault();
  if ($$('.hint[data-ok="0"]').length) { setMsg('Ada foto yang resolusinya terlalu kecil. Ganti dengan foto ukuran asli (lihat pesan merah).', 'err'); return; }
  const fd = new FormData(form);
  fd.append('anggota_peneliti', JSON.stringify(dataAnggota()));
  fd.append('biaya', JSON.stringify(dataBiaya()));
  fotos.querySelectorAll('.foto.baru').forEach(row => {
    const f = row.querySelector('input[type=file]').files[0];
    if (f) { fd.append('foto_kegiatan', f); fd.append('ket_baru', row.querySelector('input[type=text]').value); }
  });
  const btn = $('#save'); btn.disabled = true; setMsg('Menyimpan… (mengunggah foto bisa beberapa detik)');
  try {
    const j = await api(slug ? '/api/penelitian/' + slug : '/api/penelitian', { method: slug ? 'PUT' : 'POST', body: fd });
    location.href = u('/p/' + j.slug);
  } catch (err) { setMsg(err.message, 'err'); btn.disabled = false; }
});


// ---------- Anggota peneliti (maks 5): dosen Journey atau diketik manual ----------
const dlDosen = $('#dlDosen');
const dosenByNama = new Map();      // nama (persis seperti di daftar) -> slug Journey
let journeyAktif = true, MAKS_ANGGOTA = 5;

function hintAnggota(row) {
  const inp = row.querySelector('input[type=text]'), ref = row.querySelector('input.ref'), h = row.querySelector('.hint');
  const v = inp.value.trim(), ins = row.querySelector('input.inst');
  if (!v) { ref.value = ''; h.textContent = ''; ins.hidden = true; return; }
  if (dosenByNama.has(v)) ref.value = dosenByNama.get(v);
  else if (ref.value && row.dataset.pilih !== v) ref.value = '';   // teks diubah manual -> lepas dari Journey
  if (ref.value) row.dataset.pilih = v;
  h.textContent = ref.value ? '✓ Dosen UIKA (Journey) — produk ini tampil di profil dosen tersebut.' : 'Bukan dosen UIKA (diketik manual). Asal instansi boleh diisi di bawah, boleh dikosongkan.';
  h.style.color = ref.value ? '#15803d' : '';
  ins.hidden = !!ref.value;   // instansi hanya untuk peneliti luar UIKA
}

// Peneliti utama: sama seperti anggota, dapat ditarik dari dosen Journey
let pilihUtama = '';
function hintUtama() {
  const inp = $('#penelitiNama'), ref = $('#penelitiRef'), h = $('#penelitiHint'), v = inp.value.trim(), wrap = $('#instUtamaWrap');
  if (!v) { ref.value = ''; h.textContent = ''; wrap.hidden = true; return; }
  if (dosenByNama.has(v)) ref.value = dosenByNama.get(v);
  else if (ref.value && pilihUtama !== v) ref.value = '';
  if (ref.value) pilihUtama = v;
  h.textContent = ref.value ? '✓ Dosen UIKA (Journey) — produk ini tampil di profil dosen tersebut.' : 'Bukan dosen UIKA (diketik manual). Asal instansi boleh diisi di bawah, boleh dikosongkan.';
  h.style.color = ref.value ? '#15803d' : '';
  wrap.hidden = !!ref.value;   // instansi hanya untuk peneliti luar UIKA
}
let tmrUtama;
function initUtama() {
  const inp = $('#penelitiNama');
  inp.addEventListener('input', () => {
    hintUtama();
    const q = inp.value.trim();
    clearTimeout(tmrUtama);
    if (q.length < 2 || !journeyAktif) return;
    tmrUtama = setTimeout(async () => {
      try {
        const r = await api('/api/dosen?q=' + encodeURIComponent(q));
        if (r.aktif === false) { journeyAktif = false; return; }
        for (const d of r.data || []) dosenByNama.set(d.nama, d.slug);
        dlDosen.innerHTML = (r.data || []).map(d => `<option value="${esc(d.nama)}">${esc([d.jabatan, d.prodi].filter(Boolean).join(' · '))}</option>`).join('');
        hintUtama();
      } catch { /* tetap bisa diketik manual */ }
    }, 250);
  });
  inp.addEventListener('change', hintUtama);
}

let tmrDosen;
function tambahAnggota(nama = '', ref = '', instansi = '') {
  const list = $('#anggotaList');
  if (list.children.length >= MAKS_ANGGOTA) return;
  const row = document.createElement('div');
  row.className = 'agg';
  row.innerHTML = `<div class="agg-in"><input type="text" maxlength="150" list="dlDosen" autocomplete="off" placeholder="ketik nama anggota peneliti…"><input type="hidden" class="ref"><button type="button" class="btn sm" title="Hapus">✕</button></div><div class="hint"></div><input type="text" class="inst" maxlength="150" placeholder="Asal instansi (opsional), mis. Universitas Indonesia" hidden>`;
  const inp = row.querySelector('input[type=text]');
  inp.value = nama; row.querySelector('.ref').value = ref; row.querySelector('input.inst').value = instansi || ''; if (ref) row.dataset.pilih = nama;
  inp.addEventListener('input', () => {
    hintAnggota(row);
    const q = inp.value.trim();
    clearTimeout(tmrDosen);
    if (q.length < 2 || !journeyAktif) return;
    tmrDosen = setTimeout(async () => {
      try {
        const r = await api('/api/dosen?q=' + encodeURIComponent(q));
        if (r.aktif === false) { journeyAktif = false; return; }
        for (const d of r.data || []) dosenByNama.set(d.nama, d.slug);
        dlDosen.innerHTML = (r.data || []).map(d => `<option value="${esc(d.nama)}">${esc([d.jabatan, d.prodi].filter(Boolean).join(' · '))}</option>`).join('');
        hintAnggota(row);
      } catch { /* tetap bisa diketik manual */ }
    }, 250);
  });
  inp.addEventListener('change', () => hintAnggota(row));
  row.querySelector('button').onclick = () => { row.remove(); sinkronCnt(); };
  list.appendChild(row);
  hintAnggota(row); sinkronCnt();
}
function sinkronCnt() {
  const n = $('#anggotaList').children.length;
  $('#anggotaCnt').textContent = `${n}/${MAKS_ANGGOTA}`;
  $('#addAnggota').disabled = n >= MAKS_ANGGOTA;
}
$('#addAnggota').onclick = () => tambahAnggota();

// dikumpulkan saat submit (dipanggil dari form.js bagian simpan)
function dataAnggota() {
  return [...document.querySelectorAll('#anggotaList .agg')].map(row => ({
    nama: row.querySelector('input[type=text]').value.trim(), ref: row.querySelector('input.ref').value, instansi: row.querySelector('input.inst').value.trim(),
  })).filter(a => a.nama);
}

// ---------- Output penelitian (centang) ----------
async function muatOpsi(terpilih = [], tampil = null) {
  try {
    const o = await api('/api/opsi');
    MAKS_ANGGOTA = o.maks_anggota || 5;
    if (o.sumber_dana?.length) SUMBER_DANA = o.sumber_dana;
    if (!$('#jenisList').children.length) {
      $('#jenisList').innerHTML = (o.jenis_penelitian || []).map((j, i) => `<label><input type="radio" name="jenis_penelitian" value="${esc(j.k)}" required> ${i + 1}. ${esc(j.label)}${j.keterangan ? ` <span class="sub" style="font-weight:400">— ${esc(j.keterangan)}</span>` : ''}</label>`).join('');
      $$('#jenisList input').forEach(rd => rd.onchange = async () => { $('#isiForm').hidden = false; await muatBiaya(rd.value, dataBiaya(true)); });
    }
    // pilihan yang sudah tersimpan di poster ini tetapi telah dihapus admin tetap ditampilkan agar tidak hilang diam-diam
    const daftarOut = [...o.output_penelitian, ...terpilih.filter(x => !o.output_penelitian.includes(x))];
    $('#outList').innerHTML = daftarOut.map(x =>
      `<label class="chk"><input type="checkbox" name="output_penelitian" value="${esc(x)}"${terpilih.includes(x) ? ' checked' : ''}> ${esc(x)}</label>`).join('');
    // penanda dikirim hanya bila daftar centang benar-benar tampil (mencegah semua elemen tersimpan 'tidak tampil')
    $('#tampilAda').innerHTML = (o.elemen || []).length ? '<input type="hidden" name="tampil_ada" value="1">' : '';
    $('#tampilList').innerHTML = (o.elemen || []).map(e => {
      const on = tampil && typeof tampil[e.k] === 'boolean' ? tampil[e.k] : e.def;
      return `<label class="chk"><input type="checkbox" name="tampil" value="${esc(e.k)}"${on ? ' checked' : ''}> ${esc(e.label)}</label>`;
    }).join('');
    sinkronCnt();
  } catch { /* diabaikan */ }
}

// ---------- Anggaran: komponen per jenis penelitian, total otomatis ----------
const rp = n => 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID');
let komponenAktif = [], SUMBER_DANA = ['Mandiri', 'Hibah Internal', 'Hibah External'];
async function muatBiaya(jenis, carry = []) {
  const kunci = x => String(x.nama || '').toLowerCase();
  const peta = new Map(carry.map(c => [kunci(c), c]));
  komponenAktif = await api('/api/komponen-biaya/' + encodeURIComponent(jenis));
  const body = $('#biayaBody');
  if (!komponenAktif.length) { body.innerHTML = '<tr><td colspan="3" class="h">Belum ada komponen biaya untuk jenis ini (diatur admin).</td></tr>'; hitungTotal(); return; }
  body.innerHTML = komponenAktif.map(k => {
    const c = peta.get(kunci(k));
    let dipilih = c && Array.isArray(c.sumber) ? c.sumber : [];
    if (!dipilih.length) dipilih = k.sumber;
    const src = SUMBER_DANA.map(s => `<label><input type="checkbox" value="${esc(s)}"${dipilih.includes(s) ? ' checked' : ''}> ${esc(s)}</label>`).join('');
    const nom = k.mode === 'bebas'
      ? `<input type="text" inputmode="numeric" class="nom" placeholder="${esc(Math.round(k.nominal).toLocaleString('id-ID'))}" value="${c && c.nominal ? Math.round(c.nominal).toLocaleString('id-ID') : ''}">`
      : `<span class="tetap">${rp(k.nominal)}</span>`;
    return `<tr data-id="${k.id}" data-mode="${k.mode}" data-nom="${k.nominal}"><td>${esc(k.nama)}${k.mode === 'bebas' ? ' <span class="h">(isi sendiri)</span>' : ''}</td><td class="src">${src}</td><td class="r">${nom}</td></tr>`;
  }).join('');
  body.querySelectorAll('input.nom').forEach(i => i.addEventListener('input', () => { const n = bacaNominal(i.value); i.value = n ? n.toLocaleString('id-ID') : ''; hitungTotal(); }));
  hitungTotal();
}
function bacaNominal(v) { return Math.max(0, parseInt(String(v || '').replace(/\D/g, ''), 10) || 0); }
function hitungTotal() {
  let t = 0;
  $$('#biayaBody tr[data-id]').forEach(tr => { t += tr.dataset.mode === 'bebas' ? bacaNominal(tr.querySelector('input.nom').value) : Number(tr.dataset.nom); });
  $('#biayaTotal').textContent = rp(t);
}
function dataBiaya(untukBawa = false) {
  return $$('#biayaBody tr[data-id]').map(tr => {
    const k = komponenAktif.find(x => x.id === Number(tr.dataset.id));
    return { id: Number(tr.dataset.id), nama: k ? k.nama : '', sumber: [...tr.querySelectorAll('.src input:checked')].map(i => i.value),
      nominal: tr.dataset.mode === 'bebas' ? bacaNominal(tr.querySelector('input.nom').value) : (untukBawa ? 0 : Number(tr.dataset.nom)) };
  });
}
