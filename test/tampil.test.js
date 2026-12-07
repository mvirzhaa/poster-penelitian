const test = require('node:test');
const assert = require('node:assert/strict');
const { ELEMEN, KEYS, petaTampil, bacaTampil } = require('../src/tampil');
const { posterHtml } = require('../src/templates');

test('ELEMEN and KEYS definition', () => {
  assert.ok(Array.isArray(ELEMEN));
  assert.ok(ELEMEN.length >= 14);
  assert.ok(KEYS.includes('sumber_anggaran'));
  assert.ok(KEYS.includes('abstrak'));
  assert.ok(KEYS.includes('logo_apt'));
});

test('petaTampil returns default map when empty', () => {
  const p = petaTampil({});
  assert.equal(p.abstrak, true);
  assert.equal(p.sumber_anggaran, false);
  assert.equal(p.logo_apt, true);
});

test('petaTampil respects custom booleans', () => {
  const p = petaTampil({ abstrak: false, sumber_anggaran: true });
  assert.equal(p.abstrak, false);
  assert.equal(p.sumber_anggaran, true);
});

test('bacaTampil parses form input array or object', () => {
  assert.equal(bacaTampil({}), undefined);
  assert.equal(bacaTampil({ tampil_ada: '1', tampil: [] }), undefined);
  const fromForm = bacaTampil({ tampil_ada: '1', tampil: ['abstrak', 'logo_apt'] });
  assert.equal(fromForm.abstrak, true);
  assert.equal(fromForm.logo_apt, true);
  assert.equal(fromForm.sumber_anggaran, false);
  assert.equal(fromForm.anggaran, false);
});

test('posterHtml hides Total Anggaran Penelitian when tampil.anggaran is false even with total_biaya > 0', async () => {
  const baseRow = {
    slug: 'tes', judul: 'Judul Uji', peneliti_nama: 'Peneliti Uji',
    total_biaya: 7000000, anggaran: 'Rp 7.000.000',
    tampil: { anggaran: false },
  };
  const hiddenHtml = await posterHtml(baseRow, [], 'share');
  assert.equal(hiddenHtml.includes('Total Anggaran Penelitian'), false);
  assert.equal(hiddenHtml.includes('7.000.000'), false);

  const shownHtml = await posterHtml({ ...baseRow, tampil: { anggaran: true } }, [], 'share');
  assert.equal(shownHtml.includes('Total Anggaran Penelitian'), true);
  assert.equal(shownHtml.includes('7.000.000'), true);
});
