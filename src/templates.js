const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');

const THEMES = {
  biru:   { nama: 'Biru',    p: '#1d4ed8', pd: '#0b2a6b', a: '#fbbf24', l: '#eef3ff' },
  hijau:  { nama: 'Hijau',   p: '#0f7a52', pd: '#073d2a', a: '#facc15', l: '#ecf8f2' },
  marun:  { nama: 'Marun',   p: '#a3213f', pd: '#55101f', a: '#fbbf24', l: '#fcf0f3' },
  ungu:   { nama: 'Ungu',    p: '#6d34b0', pd: '#34175c', a: '#fcd34d', l: '#f5effc' },
  teal:   { nama: 'Teal',    p: '#0e7c86', pd: '#073f45', a: '#fb923c', l: '#e9f7f8' },
  oranye: { nama: 'Oranye',  p: '#c2480c', pd: '#6b2406', a: '#38bdf8', l: '#fff3ea' },
  hitam:  { nama: 'Hitam',   p: '#27303f', pd: '#0f141c', a: '#f59e0b', l: '#f1f3f6' },
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Teks isian -> paragraf & poin. Baris berawalan "-", "*", "•", atau "1." menjadi poin.
function rich(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  let out = '', inList = false, para = [];
  const flush = () => { if (para.length) { out += `<p>${para.join('<br>')}</p>`; para = []; } };
  const close = () => { if (inList) { out += '</ul>'; inList = false; } };
  for (const raw of lines) {
    const l = raw.trim();
    if (!l) { flush(); close(); continue; }
    const m = l.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
    if (m) { flush(); if (!inList) { out += '<ul>'; inList = true; } out += `<li>${esc(m[1])}</li>`; }
    else { close(); para.push(esc(l)); }
  }
  flush(); close();
  return out;
}

function ringkas(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max * 0.7)).replace(/[,;:.\-–\s]+$/, '') + '…';
}

const initials = n => String(n || '?').replace(/\b(dr|ir|prof|drs|hj|h)\.?\s/gi, '').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

function titleSize(len, sizes) {
  const [s1, s2, s3, s4] = sizes;
  return len <= 55 ? s1 : len <= 95 ? s2 : len <= 145 ? s3 : s4;
}

const FONT_CSS = [400, 500, 600, 700, 800].map(w =>
  `@font-face{font-family:'Inter';font-weight:${w};font-style:normal;src:url('/fonts/inter-latin-${w}-normal.woff2') format('woff2');}`
).join('');

const BASE_CSS = `
${FONT_CSS}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:var(--W);height:var(--H);overflow:hidden;background:#fff}
body{font-family:'Inter',system-ui,sans-serif;color:#1c2330;-webkit-font-smoothing:antialiased}
.poster{--ts:1;position:relative;width:var(--W);height:var(--H);overflow:hidden;display:flex;flex-direction:column;background:#fff}
.poster>*{flex-shrink:0}
header{background:linear-gradient(135deg,var(--pd) 0%,var(--p) 100%);color:#fff;position:relative;overflow:hidden}
header::after{content:"";position:absolute;right:-140px;top:-140px;width:420px;height:420px;border-radius:50%;background:var(--a);opacity:.16}
header>*{position:relative;z-index:1}
header img.brand{float:right;height:var(--brand);width:auto;margin:0 0 14px 28px;filter:drop-shadow(0 4px 14px rgba(0,0,0,.4))}
.top{display:flex;align-items:center;gap:22px}
.top img.logo{height:var(--logo);width:auto;max-width:var(--logomax);object-fit:contain;background:#fff;border-radius:14px;padding:8px}
.inst{font-weight:700;letter-spacing:.06em;text-transform:uppercase;line-height:1.3}
.inst small{display:block;font-weight:500;opacity:.85;letter-spacing:.04em;text-transform:none}
.tahun{margin-left:auto;background:var(--a);color:#1a1a1a;font-weight:800;border-radius:999px;padding:.35em 1.1em}
h1{font-weight:800;line-height:1.12;letter-spacing:-.01em}
h2{font-weight:500;line-height:1.3;opacity:.92}
.avatar{flex:none;border-radius:50%;border:var(--ring) solid var(--a);overflow:hidden;background:var(--pd);display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;box-shadow:0 8px 24px rgba(0,0,0,.28)}
.avatar img{width:100%;height:100%;object-fit:cover}
.who b{display:block;font-weight:800;line-height:1.2}
.who span{display:block;opacity:.88;line-height:1.35}
.lab{display:block;text-transform:uppercase;letter-spacing:.08em;font-weight:700;color:var(--a);margin-bottom:.25em}
.people{clear:both}
.ang b{display:block;font-weight:600;line-height:1.25}
.who b .ins,.ang b .ins{display:inline;font-size:.78em;font-weight:500;opacity:.92;margin:0;line-height:inherit}
.ang b.wrap{white-space:normal!important}
.qrtop{flex:none;text-align:center}
.qrtop .qr{background:#fff;border-radius:14px;padding:10px}
.qrtop .qr svg{display:block;width:100%;height:100%}
.qrtop span{display:block;font-weight:600;opacity:.92;margin-top:6px}
main{padding:0}
.sec{break-inside:avoid;margin-bottom:var(--secgap)}
.sec h3{font-weight:800;color:var(--p);border-left:.28em solid var(--a);padding-left:.5em;line-height:1.1;margin-bottom:.45em;font-size:calc(var(--h3)*var(--ts)*var(--afs,1))}
.sec p,.sec li{font-size:calc(var(--fs)*var(--ts)*var(--afs,1));line-height:1.5;color:#27303f}
.sec p+p{margin-top:.5em}
.sec ul{padding-left:1.25em}
.sec li{margin-bottom:.25em}
.sec li::marker{color:var(--p)}
.sec.hl{background:var(--l);border-radius:18px;padding:.9em 1.1em}
.gal{flex:1 1 0;position:relative;min-height:0}
/* Foto diletakkan mutlak di dalam area galeri: otomatis (dihitung skrip agar ruang terisi penuh) atau manual (persen dari area isi). */
.gal figure{position:absolute;overflow:hidden;border-radius:16px;background:var(--l)}
.gal img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.gal figcaption{position:absolute;left:0;right:0;bottom:0;padding:1.6em .8em .6em;font-size:var(--cap);font-weight:500;line-height:1.3;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.72))}
main.manual{position:relative}
main.manual>.gal{position:absolute;inset:0;flex:none;pointer-events:none}
main.manual>.gal figure{pointer-events:auto}
main.manual>.abs,main.manual>.ring{position:absolute;margin:0;overflow:hidden;flex:none}
footer{background:var(--pd);color:#e8edf7}
.spons{display:flex;align-items:center;gap:var(--spgap);flex-wrap:wrap}
.spons>span{font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:var(--spl);opacity:.85;margin-right:4px}
.spons img{height:var(--sp);width:auto;max-width:var(--spmax);object-fit:contain;background:#fff;border-radius:12px;padding:calc(var(--sp)*.14) calc(var(--sp)*.25);box-shadow:0 3px 12px rgba(0,0,0,.25)}
.spons-kiri_atas{margin-bottom:var(--spmb)}
footer h4{font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--a);margin-bottom:.35em}
footer p,footer li{line-height:1.45;opacity:.95}
footer ul{padding-left:1.1em}
.fgrid{display:flex;gap:var(--fgap)}
.fb{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:var(--fbgap)}
.fb-out{flex:1.5 1 0}
.fb-info{flex:1.2 1 0}.fb-info>div+div{margin-top:var(--fbgap)}
.fb-full{flex:1.2 1 0}
.big{font-weight:800;color:#fff;line-height:1.15;font-size:var(--big)}
.chips{display:flex;flex-wrap:wrap;gap:var(--chipgap)}
.chip{border:2px solid var(--a);background:rgba(255,255,255,.1);color:#fff;border-radius:999px;font-weight:700;padding:.28em .85em;line-height:1.2;font-size:var(--chip)}
.fbar{display:flex;align-items:center;gap:30px}
.fk{flex:1 1 0;min-width:0}
.flogos{margin-left:auto;display:flex;align-items:center;gap:var(--lg);flex:none}
.flogos .apt{height:var(--apt);width:auto;flex:none;filter:drop-shadow(0 3px 10px rgba(0,0,0,.35))}
.flogos .spons{margin:0}
`;

const FORMAT_CSS = {
  a2: `
:root{--W:1260px;--H:1782px;--fs:25px;--h3:31px;--cap:19px;--secgap:26px;--galgap:16px;--logo:78px;--logomax:240px;--ring:6px;--brand:150px;--sp:54px;--spmax:190px;--spgap:12px;--spl:14px;--spmb:20px;--apt:118px;--big:30px;--chip:17px;--chipgap:9px;--fgap:44px;--fbgap:16px;--lg:26px}
header{padding:44px 64px 34px}
.top{margin-bottom:22px}.inst{font-size:21px}.inst small{font-size:19px}.tahun{font-size:22px}
h2{font-size:27px;margin-top:14px}
.people{display:flex;align-items:center;gap:32px;margin-top:26px}
.avatar{width:140px;height:140px;font-size:50px}
.who{flex:1 1 auto;min-width:0}
.who b{font-size:34px}.who span{font-size:21px}
.lab{font-size:15px}
.ang{flex:0 1 40%;padding-left:32px;border-left:3px solid rgba(255,255,255,.3)}
.ang .lst{display:flex;flex-direction:column;gap:6px}.ang b{font-size:23px;white-space:nowrap}
.qrtop .qr{width:150px;height:150px}.qrtop span{font-size:14px}
main{flex:1 1 auto;display:flex;flex-direction:column;padding:28px 64px 26px;min-height:0;gap:20px}
.abs{flex-shrink:0;margin-bottom:0}.abs .txt{column-count:1}
.gal{min-height:260px}
footer{padding:28px 64px 30px;display:flex;flex-direction:column;gap:22px}
footer h4{font-size:15px}footer p,footer li{font-size:calc(17px*var(--ts))}
`,
  xbanner: `
:root{--W:1200px;--H:3200px;--fs:32px;--h3:40px;--cap:26px;--secgap:30px;--galgap:20px;--logo:96px;--logomax:340px;--ring:9px;--brand:230px;--sp:92px;--spmax:320px;--spgap:20px;--spl:22px;--spmb:30px;--apt:210px;--big:46px;--chip:25px;--chipgap:14px;--fgap:44px;--fbgap:24px;--lg:40px}
header{padding:70px 72px 48px}
.top{margin-bottom:34px}.inst{font-size:30px}.inst small{font-size:26px}.tahun{font-size:32px}
h2{font-size:40px;margin-top:22px}
.people{display:grid;grid-template-columns:auto 1fr auto;grid-template-rows:auto auto;align-items:center;column-gap:36px;row-gap:22px;margin-top:38px}
.people .avatar{grid-column:1;grid-row:1/3}.people .who{grid-column:2;grid-row:1;align-self:end}.people .qrtop{grid-column:3;grid-row:1/3}
.people.noav{grid-template-columns:1fr auto}.people.noav .who,.people.noav .ang{grid-column:1}.people.noav .qrtop{grid-column:2}
.people.noqr{grid-template-columns:auto 1fr}.people.noqr.noav{grid-template-columns:1fr}
.people.nowho .ang{grid-row:1;border-top:0;padding-top:0}.people.nowho .avatar,.people.nowho .qrtop{grid-row:1}
.avatar{width:310px;height:310px;font-size:100px}
.who b{font-size:48px}.who span{font-size:29px;margin-top:4px}
.lab{font-size:21px}
.ang{grid-column:2;grid-row:2;align-self:start;padding-top:20px;border-top:3px solid rgba(255,255,255,.3);border-left:0;padding-left:0}
.ang .lst{display:flex;flex-direction:column;gap:8px}.ang b{font-size:32px}
.qrtop .qr{width:300px;height:300px}.qrtop span{font-size:24px}
main{flex:1 1 auto;display:flex;flex-direction:column;padding:44px 72px 0;min-height:0;gap:36px}
.abs{flex-shrink:0}
.gal{min-height:500px}
footer{padding:40px 72px 215px;display:flex;flex-direction:column;gap:34px;margin-top:36px}
footer h4{font-size:22px}footer p,footer li{font-size:calc(26px*var(--ts))}
.fgrid{flex-wrap:wrap;row-gap:30px}.fb{flex:1 1 440px}.fb-info{flex:1 1 440px}.fb-ang{flex:0 0 430px}.fb-out{flex:1 1 480px}.fb-full{flex:1 1 100%}
`,
  share: `
:root{--W:1080px;--H:1350px;--fs:28px;--h3:30px;--cap:22px;--secgap:0px;--galgap:12px;--logo:64px;--logomax:200px;--ring:5px;--brand:128px;--sp:44px;--spmax:160px;--spgap:10px;--spl:12px;--spmb:14px;--apt:86px;--big:25px;--chip:15px;--chipgap:7px;--fgap:28px;--fbgap:8px;--lg:16px}
header{padding:40px 60px 30px}
.top{margin-bottom:20px}.inst{font-size:20px}.inst small{font-size:18px}.tahun{font-size:20px}
h2{font-size:24px;margin-top:10px}
.people{display:flex;align-items:center;gap:24px;margin-top:20px}
.avatar{width:116px;height:116px;font-size:40px;--ring:4px}
.who{flex:1 1 auto;min-width:0}.who b{font-size:30px}.who span{font-size:19px}
.lab{font-size:13px;margin-bottom:.1em}
.ang{flex:0 0 auto;padding-left:22px;border-left:3px solid rgba(255,255,255,.3)}.ang .lst{display:flex;flex-direction:column;gap:3px}.ang b{display:block;font-size:19px;font-weight:600;white-space:nowrap}
.qrtop .qr{width:112px;height:112px;padding:7px;border-radius:12px}.qrtop span{font-size:12px;margin-top:4px}
main{flex:1 1 auto;display:flex;flex-direction:column;padding:24px 60px 22px;min-height:0;gap:20px}
.gal{min-height:260px}
.ring{font-size:calc(25px*var(--ts)*var(--afs,1));line-height:1.45;color:#27303f;flex-shrink:0;border-left:8px solid var(--a);padding-left:22px}
.ring b{display:block;font-size:calc(14px*var(--ts)*var(--afs,1));letter-spacing:.08em;text-transform:uppercase;color:var(--p);margin-bottom:.2em}
footer{padding:20px 60px 22px;display:flex;flex-direction:column;gap:14px}
footer h4{font-size:12px;margin-bottom:.2em}footer p{font-size:17px}
.fb-ang{flex:0 1 auto}.fb-ang>div+div{margin-top:6px}.fb-info>div+div{margin-top:6px}
`,
};

const AUTOFIT = `
(async()=>{
  try{await document.fonts.ready}catch(e){}
  await Promise.all([...document.images].map(i=>i.complete?Promise.resolve():new Promise(r=>{i.onload=i.onerror=r})));
  const p=document.getElementById('poster');
  const over=()=>p.scrollHeight>p.clientHeight+1;
  let ts=1;
  while(over()&&ts>0.5){ts=Math.round((ts-0.03)*100)/100;p.style.setProperty('--ts',ts)}
  const mt=document.querySelector('main.manual');
  const fitAbs=()=>{const a=document.querySelector('main.manual [data-edit="abstrak"]');if(!a)return;
    let f=parseFloat(a.dataset.fs||'1')||1;a.style.setProperty('--afs',f);
    while(a.scrollHeight>a.clientHeight+1&&f>0.4){f=Math.round((f-0.03)*100)/100;a.style.setProperty('--afs',f)}
    window.__afs=f;return f};
  window.__fitAbs=fitAbs;
  const tataGaleri=()=>{
    const g=document.querySelector('.gal.auto');if(!g)return;
    const figs=[...g.children].filter(e=>e.tagName==='FIGURE'),n=figs.length;if(!n)return;
    const W=g.clientWidth,H=g.clientHeight,gap=+g.dataset.gap||12,per=+g.dataset.per||3,L=0.8;
    const ar=figs.map(f=>+f.dataset.ar||1.5);let best=null;
    for(let mask=0;mask<(1<<(n-1));mask++){
      const rows=[];let cur=[0];
      for(let i=1;i<n;i++){if(mask&(1<<(i-1))){rows.push(cur);cur=[]}cur.push(i)}
      rows.push(cur);if(rows.some(r=>r.length>per))continue;
      const hn=rows.map(r=>(W-(r.length-1)*gap)/r.reduce((a,i)=>a+ar[i],0));
      const avail=H-(rows.length-1)*gap;let s=avail/hn.reduce((a,b)=>a+b,0),t=1;
      if(s<L){t=s/L;s=L}else if(s>1/L)s=1/L;
      const v=Math.min(s,1/s),Hs=hn.map(h=>h*s*t),width=W*t,total=Hs.reduce((a,b)=>a+b,0)+(rows.length-1)*gap;
      const score=width*total*(0.4+0.6*v);
      if(!best||score>best.score*1.001)best={score,rows,Hs,width,total};
    }
    let y=(H-best.total)/2;
    best.rows.forEach((r,ri)=>{
      const sa=r.reduce((a,i)=>a+ar[i],0),cw=best.width-(r.length-1)*gap;let x=(W-best.width)/2;
      r.forEach(i=>{const w=cw*ar[i]/sa,f=figs[i];
        f.style.left=x.toFixed(1)+'px';f.style.top=y.toFixed(1)+'px';f.style.width=w.toFixed(1)+'px';f.style.height=best.Hs[ri].toFixed(1)+'px';x+=w+gap});
      y+=best.Hs[ri]+gap});
  };
  window.__tataGaleri=tataGaleri;
  if(mt)fitAbs();
  tataGaleri();
  const ipp=window.__INPX||0,kual=[];
  if(ipp)document.querySelectorAll('img[data-q]').forEach(el=>{
    const nw=el.naturalWidth,nh=el.naturalHeight;if(!nw||!nh)return;
    const b=el.getBoundingClientRect(),fit=getComputedStyle(el).objectFit;
    const s=fit==='contain'?Math.min(b.width/nw,b.height/nh):Math.max(b.width/nw,b.height/nh);
    kual.push({tipe:el.dataset.q,nama:el.dataset.n,dpi:Math.round(1/(s*ipp))});
  });
  window.__kualitas=kual;window.__skala=ts;window.__overflow=over();window.__ready=true;
})();`;

async function qrSvg(url) {
  if (!url) return '';
  return QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
}

// Rasio lebar/tinggi asli foto (dibatasi agar foto ekstrem tidak merusak tata letak). Tegak < 1, mendatar > 1.
async function aspek(file) {
  try {
    const m = await sharp(path.join(UPLOAD_DIR, path.basename(file))).metadata();
    const swap = (m.orientation || 1) >= 5;   // EXIF diputar 90 derajat
    const w = swap ? m.height : m.width, h = swap ? m.width : m.height;
    return Math.min(2.4, Math.max(0.42, w / h));
  } catch { return 1.5; }
}
// Jarak antarfoto dan maksimal foto per baris menurut format.
const GALERI = { a2: { gap: 16, per: 4 }, xbanner: { gap: 20, per: 3 }, share: { gap: 12, per: 3 } };

const fmtPct = v => (Math.round(Math.max(0, Math.min(100, Number(v) || 0)) * 100) / 100);
const boxStyle = b => `left:${fmtPct(b.x)}%;top:${fmtPct(b.y)}%;width:${fmtPct(b.w)}%;height:${fmtPct(b.h)}%`;

// Tata letak manual dipakai hanya bila foto yang tampil persis sama dengan saat tata letak disimpan.
function tataLetakManual(tl, fmt, ids) {
  const L = tl && typeof tl === 'object' ? tl[fmt] : null;
  if (!L || !Array.isArray(L.ids) || L.ids.join(',') !== ids.join(',')) return null;
  return L;
}

// Foto tampil dengan rasio aslinya (tegak/mendatar dikenali otomatis). Posisi otomatis dihitung skrip di halaman
// (mengisi seluruh area galeri, pemotongan tepi maks. 15%); posisi manual (jika ada) berupa persen dari area isi.
async function gallery(fotos, max, fmt, lay) {
  const list = fotos.slice(0, max);
  if (!list.length) return '';
  const G = GALERI[fmt] || GALERI.a2;
  const figs = await Promise.all(list.map(async (f, i) => {
    const src = `/uploads/${esc(f.file)}`;
    const ar = await aspek(f.file);
    const cap = f.keterangan ? `<figcaption>${esc(f.keterangan)}</figcaption>` : '';
    const q = `data-q="foto" data-n="${esc(f.keterangan ? `Foto ${i + 1}: ${f.keterangan}` : `Foto ${i + 1}`)}"`;
    const pos = lay && lay.foto && lay.foto[f.id] ? ` style="${boxStyle(lay.foto[f.id])}"` : '';
    return `<figure class="${ar < 0.95 ? 'por' : 'lan'}" data-ar="${ar.toFixed(3)}" data-id="${f.id}"${pos}><img src="${src}" alt="" ${q}>${cap}</figure>`;
  }));
  return `<div class="gal ${lay ? 'manual' : 'auto'} n${list.length}" data-gap="${G.gap}" data-per="${G.per}">${figs.join('')}</div>`;
}

function sponsorHtml(r, posisi) {
  const list = (r.sponsor || []).filter(x => x.posisi === posisi);
  if (!list.length) return '';
  const imgs = list.map(x => `<img src="/uploads/${esc(x.file)}" alt="${esc(x.nama)}" data-q="sponsor" data-n="${esc('Sponsor: ' + x.nama)}">`).join('');
  return `<div class="spons spons-${posisi}"><span>${posisi === 'kiri_atas' ? 'Didukung oleh' : 'Sponsor'}</span>${imgs}</div>`;
}

function avatar(r) {
  return `<div class="avatar">${r.foto_peneliti ? `<img src="/uploads/${esc(r.foto_peneliti)}" alt="" data-q="peneliti" data-n="Foto peneliti">` : esc(initials(r.peneliti_nama))}</div>`;
}

function topRow(r) {
  const tahun = r.tahun ? `<div class="tahun">${esc(r.tahun)}</div>` : '';
  return tahun ? `<div class="top">${tahun}</div>` : '';
}

const { bersihkanNama, anggotaPeneliti } = require('./nama');
const { petaTampil } = require('./tampil');

// Gelar selalu dibuang dari nama di semua ukuran poster.
// Peneliti luar UIKA: "Nama (Instansi)" bila instansi diisi (opsional).
const namaInstansi = (nama, instansi) => `${esc(nama)}${(instansi || '').trim() ? ` <span class="ins">(${esc(instansi.trim())})</span>` : ''}`;
const tanpaGelar = r => ({ ...r, peneliti_nama: bersihkanNama(r.peneliti_nama),
  anggota_peneliti: anggotaPeneliti(r).map(a => ({ ...a, nama: bersihkanNama(a.nama) })) });

// Identitas peneliti (di header): Peneliti Utama, Anggota Peneliti (maks 5), dan QR sejajar dengan peneliti.
function peopleHtml(r, qr, fmt, T) {
  const ang = anggotaPeneliti(r);
  const who = !T.peneliti_utama ? '' : `<div class="who"><small class="lab">Peneliti Utama</small><b>${namaInstansi(r.peneliti_nama, r.peneliti_ref ? '' : r.peneliti_instansi)}</b>` +
`</div>`;
  const angHtml = ang.length && T.anggota
    ? `<div class="ang${ang.length > 3 ? ' many' : ''}"><small class="lab">Anggota Peneliti</small><div class="lst">${ang.map(a => `<b${a.instansi ? ' class="wrap"' : ''}>${namaInstansi(a.nama, a.instansi)}</b>`).join('')}</div></div>` : '';
  const qrHtml = qr ? `<div class="qrtop"><div class="qr">${qr}</div><span>Pindai</span></div>` : '';
  // A2: avatar | peneliti | anggota | QR   X-banner: (avatar | peneliti | QR) lalu anggota di baris bawah
  const av = T.foto_peneliti ? avatar(r) : '';
  if (!av && !who && !angHtml && !qrHtml) return '';
  const cls = 'people' + (av ? '' : ' noav') + (qrHtml ? '' : ' noqr') + (who ? '' : ' nowho');
  return fmt === 'xbanner'
    ? `<div class="${cls}">${av}${who}${qrHtml}${angHtml}</div>`
    : `<div class="${cls}">${av}${who}${angHtml}${qrHtml}</div>`;
}

function abstrakHtml(r, fmt, lay) {
  if (!(r.abstrak || '').trim()) return '';
  const a = lay && lay.abstrak;
  const fs = a ? Math.min(2.5, Math.max(0.4, Number(a.fs) || 1)) : 1;
  const at = `data-edit="abstrak"${a ? ` data-fs="${fs}" style="${boxStyle(a)};--afs:${fs}"` : ''}`;
  if (fmt === 'share') return `<div class="ring" ${at}><b>Abstrak</b>${esc(ringkas(r.abstrak, 380))}</div>`;
  return `<section class="sec abs" ${at}><h3>Abstrak</h3><div class="txt">${rich(r.abstrak)}</div></section>`;
}

// Penutup: anggaran, sumber anggaran, output penelitian, ucapan, kontak, lalu logo APT Unggul sejajar dengan sponsor kanan bawah.
function penutupHtml(r, fmt) {
  const out = Array.isArray(r.output_penelitian) ? r.output_penelitian : [];
  const blocks = [];
  const ang = [];
  // Hanya total (jumlah semua komponen); rincian per komponen tidak ditampilkan di poster.
  const total = Number(r.total_biaya) > 0 ? 'Rp ' + Math.round(Number(r.total_biaya)).toLocaleString('id-ID') : (r.anggaran || '').trim();
  if (total) ang.push(`<div><h4>Total Anggaran Penelitian</h4><div class="big">${esc(total)}</div></div>`);
  if ((r.sumber_anggaran || '').trim()) ang.push(`<div><h4>Sumber Anggaran</h4><p>${esc(r.sumber_anggaran)}</p></div>`);
  const info = [['Skema', r.skema], ['TKT Akhir', r.tkt_akhir], ['Kata Kunci', r.kata_kunci]].filter(([, v]) => (v || '').trim());
  if (info.length) blocks.push(`<div class="fb fb-info">${info.map(([k, v]) => `<div><h4>${k}</h4><p>${esc(v.trim())}</p></div>`).join('')}</div>`);
  if (ang.length) blocks.push(`<div class="fb fb-ang">${ang.join('')}</div>`);
  if (out.length) blocks.push(`<div class="fb fb-out"><h4>Output Penelitian</h4><div class="chips">${out.map(o => `<span class="chip">${esc(o)}</span>`).join('')}</div></div>`);
  if (fmt !== 'share' && (r.ucapan || '').trim()) blocks.push(`<div class="fb fb-full"><h4>Ucapan Terima Kasih</h4>${rich(r.ucapan)}</div>`);
  const kontak = (r.kontak || '').trim() ? `<div class="fk"><h4>Kontak</h4>${rich(r.kontak)}</div>` : '<div class="fk"></div>';
  const logos = `<div class="flogos">${r._t.logo_apt ? '<img class="apt" src="/assets/logo-apt-unggul.png" alt="Peringkat Akreditasi APT Unggul BAN-PT">' : ''}${sponsorHtml(r, 'kanan_bawah')}</div>`;
  return `<footer>${blocks.length ? `<div class="fgrid">${blocks.join('')}</div>` : ''}<div class="fbar">${kontak}${logos}</div></footer>`;
}


// ---------- Editor tata letak (hanya bila ?edit=1): seret untuk memindah, tarik sudut untuk mengubah ukuran ----------
const EDITOR_CSS = `
[data-edit],.gal figure{cursor:move;user-select:none;-webkit-user-select:none;touch-action:none}
[data-edit]:hover,.gal figure:hover{outline:3px dashed #f59e0b;outline-offset:-3px}
.edsel{outline:5px solid #f59e0b!important;outline-offset:-5px;z-index:50}
.edsel>.hd{display:block}
.gal figure.edsel{overflow:visible}
.hd{display:none;position:absolute;width:34px;height:34px;background:#f59e0b;border:4px solid #fff;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,.45);z-index:60}
.hd[data-h=nw]{left:-17px;top:-17px;cursor:nwse-resize}.hd[data-h=ne]{right:-17px;top:-17px;cursor:nesw-resize}
.hd[data-h=sw]{left:-17px;bottom:-17px;cursor:nesw-resize}.hd[data-h=se]{right:-17px;bottom:-17px;cursor:nwse-resize}
main.manual>.abs,main.manual>.ring{overflow:visible}
.edwarn{outline:5px solid #dc2626!important}
`;
const EDITOR_JS = `
(async()=>{
  while(!window.__ready)await new Promise(r=>setTimeout(r,50));
  const main=document.querySelector('main'),gal=document.querySelector('.gal');
  const abs=document.querySelector('[data-edit="abstrak"]');
  const figs=()=>[...document.querySelectorAll('.gal figure')];
  const items=()=>[...(abs?[abs]:[]),...figs()];
  const mr=()=>main.getBoundingClientRect();
  if(!main.classList.contains('manual')){
    const m=mr(),snap=items().map(el=>{const b=el.getBoundingClientRect();return [el,{x:(b.left-m.left)/m.width*100,y:(b.top-m.top)/m.height*100,w:b.width/m.width*100,h:b.height/m.height*100}]});
    main.classList.add('manual');if(gal){gal.classList.remove('auto');gal.classList.add('manual')}
    for(const [el,b] of snap)put(el,b);
  }
  function put(el,b){el.style.left=b.x.toFixed(3)+'%';el.style.top=b.y.toFixed(3)+'%';el.style.width=b.w.toFixed(3)+'%';el.style.height=b.h.toFixed(3)+'%'}
  const get=el=>{const m=mr(),b=el.getBoundingClientRect();return {x:(b.left-m.left)/m.width*100,y:(b.top-m.top)/m.height*100,w:b.width/m.width*100,h:b.height/m.height*100}};
  let sel=null,dirty=false;
  const notify=()=>{try{parent.postMessage({t:'ed',kind:sel?(sel===abs?'abstrak':'foto'):null,fs:abs?parseFloat(abs.dataset.fs||'1'):1,afs:window.__afs||1,dirty,meluap:abs?(abs.scrollHeight>abs.clientHeight+1):false},'*')}catch(e){}};
  const pilih=el=>{if(sel)sel.classList.remove('edsel');sel=el;if(el){el.classList.add('edsel');el.style.zIndex=50}notify()};
  for(const el of items()){
    for(const h of ['nw','ne','sw','se']){const d=document.createElement('div');d.className='hd';d.dataset.h=h;el.appendChild(d)}
    el.addEventListener('pointerdown',ev=>{
      ev.preventDefault();ev.stopPropagation();pilih(el);
      const hd=ev.target.closest('.hd'),m=mr(),b0=get(el),sx=ev.clientX,sy=ev.clientY,kind=hd?hd.dataset.h:'move';
      const ar=b0.w*m.width/(b0.h*m.height),lock=el!==abs;
      el.setPointerCapture(ev.pointerId);
      const mv=e=>{
        const dx=(e.clientX-sx)/m.width*100,dy=(e.clientY-sy)/m.height*100;let b={...b0};
        if(kind==='move'){b.x=Math.min(100-b.w,Math.max(0,b0.x+dx));b.y=Math.min(100-b.h,Math.max(0,b0.y+dy))}
        else{
          const west=kind.includes('w'),north=kind.includes('n');
          const ax=west?b0.x+b0.w:b0.x,ay=north?b0.y+b0.h:b0.y;      // sudut yang tetap (berlawanan)
          let px=Math.min(100,Math.max(0,(west?b0.x:b0.x+b0.w)+dx)),py=Math.min(100,Math.max(0,(north?b0.y:b0.y+b0.h)+dy));
          let w=Math.max(4,Math.abs(px-ax)),h=Math.max(3,Math.abs(py-ay));
          if(lock&&!e.shiftKey){   // rasio foto tetap
            const wPx=w*m.width,hPx=h*m.height;
            if(wPx/ar>=hPx){h=wPx/ar/m.height}else{w=hPx*ar/m.width}
          }
          const maxW=west?ax:100-ax,maxH=north?ay:100-ay;
          const k=Math.min(1,maxW/w,maxH/h);
          if(lock&&!e.shiftKey){w*=k;h*=k}else{w=Math.min(w,maxW);h=Math.min(h,maxH)}
          b={x:west?ax-w:ax,y:north?ay-h:ay,w,h};
        }
        put(el,b);dirty=true;if(el===abs&&window.__fitAbs)window.__fitAbs();notify();
      };
      const up=()=>{el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up)};
      el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
    });
  }
  document.addEventListener('pointerdown',()=>pilih(null));
  document.addEventListener('keydown',ev=>{
    if(!sel||!ev.key.startsWith('Arrow'))return;ev.preventDefault();
    const st=ev.shiftKey?1:0.25,b=get(sel);
    if(ev.key==='ArrowLeft')b.x-=st;if(ev.key==='ArrowRight')b.x+=st;if(ev.key==='ArrowUp')b.y-=st;if(ev.key==='ArrowDown')b.y+=st;
    b.x=Math.min(100-b.w,Math.max(0,b.x));b.y=Math.min(100-b.h,Math.max(0,b.y));put(sel,b);dirty=true;notify();
  });
  window.__ed={
    layout(){
      const r2=v=>Math.round(v*100)/100,o={foto:{},ids:figs().map(f=>+f.dataset.id)};
      if(abs){const b=get(abs);o.abstrak={x:r2(b.x),y:r2(b.y),w:r2(b.w),h:r2(b.h),fs:parseFloat(abs.dataset.fs||'1')}}
      for(const f of figs()){const b=get(f);o.foto[f.dataset.id]={x:r2(b.x),y:r2(b.y),w:r2(b.w),h:r2(b.h)}}
      return o},
    setFs(v){if(!abs)return;abs.dataset.fs=String(v);window.__fitAbs&&window.__fitAbs();
      // huruf diperbesar tetapi kotak terlalu rendah: kotak dipertinggi ke bawah selama masih ada ruang
      let g=0;while((window.__afs||1)<v-0.01&&g++<200){const b=get(abs);if(b.y+b.h>=99.9)break;b.h=Math.min(100-b.y,b.h+0.5);put(abs,b);window.__fitAbs()}
      dirty=true;notify()},
    clean(){dirty=false;notify()}
  };
  if(abs&&window.__fitAbs)window.__fitAbs();
  notify();
})();`;

async function posterHtml(r0, fotos, fmt, { baseUrl, inPerPx = 0, editor = false } = {}) {
  const T = petaTampil(r0.tampil);
  const r = tanpaGelar(r0);
  r._t = T;
  // Elemen yang dimatikan dikosongkan sehingga judul bagiannya (mis. "Sumber Anggaran") ikut hilang.
  if (!T.tahun) r.tahun = '';
  if (!T.sponsor) r.sponsor = [];
  if (!T.abstrak) r.abstrak = '';
  if (!T.anggaran) { r.anggaran = ''; r.total_biaya = 0; }
  if (!T.sumber_anggaran) r.sumber_anggaran = '';
  if (!T.output) r.output_penelitian = [];
  if (!T.skema) r.skema = '';
  if (!T.tkt_akhir) r.tkt_akhir = '';
  if (!T.kata_kunci) r.kata_kunci = '';
  if (!T.ucapan) r.ucapan = '';
  if (!T.kontak) r.kontak = '';
  if (!T.foto_produk) fotos = [];
  const t = THEMES[r.tema] || THEMES.biru;
  const target = r.url_qr || (baseUrl ? `${baseUrl}/p/${r.slug}` : '');
  const qr = T.qr ? await qrSvg(target) : '';
  const themeVars = `:root{--p:${t.p};--pd:${t.pd};--a:${t.a};--l:${t.l}}`;
  const sizes = { a2: [66, 58, 50, 42], xbanner: [78, 68, 60, 52], share: [58, 50, 43, 37] }[fmt];
  const fsz = titleSize(r.judul.length, sizes);
  const maxFoto = { a2: 8, xbanner: 6, share: 3 }[fmt];
  const lay = tataLetakManual(r0.tata_letak, fmt, (r0.foto || []).slice(0, maxFoto).map(f => f.id));

  // Urutan isi: identitas peneliti -> abstrak -> foto produk -> penutup
  const body = `
<header><img class="brand" src="/assets/logo-universitas.png" alt="Universitas Ibn Khaldun Bogor">${sponsorHtml(r, 'kiri_atas')}${topRow(r)}
  <h1 style="font-size:${fsz}px">${esc(r.judul)}</h1>
  ${peopleHtml(r, qr, fmt, T)}
</header>
<main${lay ? ' class="manual"' : ''}>${abstrakHtml(r, fmt, lay)}${T.foto_produk ? (await gallery(fotos, maxFoto, fmt, lay) || (lay ? '' : '<div class="gal n1" style="background:var(--l);border-radius:16px"></div>')) : ''}</main>
${penutupHtml(r, fmt)}`;

  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(r.judul)}</title>
<style>${themeVars}${BASE_CSS}${FORMAT_CSS[fmt]}</style></head>
<body><div class="poster" id="poster">${body}</div><script>window.__INPX=${Number(inPerPx) || 0};window.__MANUAL=${lay ? 'true' : 'false'};${AUTOFIT}</script>${editor ? `<style>${EDITOR_CSS}</style><script>${EDITOR_JS}</script>` : ''}</body></html>`;
}

module.exports = { posterHtml, THEMES, esc, ringkas };
