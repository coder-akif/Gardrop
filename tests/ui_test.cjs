// Arayüz testi (sanal tarayıcı: jsdom). Gerçek Supabase / Gemini / arka plan modeli kullanılmaz, hepsi sahte.
// Çalıştır:  cd tests && npm i jsdom && node ui_test.cjs
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(process.env.INDEX_HTML || path.join(__dirname, '..', 'index.html'), 'utf8');

let failures = 0;
const ok = (c, m) => { if (c) console.log('  ✓', m); else { failures++; console.log('  ✗ FAIL:', m); } };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 4000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await sleep(20); } return false; }

async function boot({ aiResponses = [], insertFailsOnce = false, rows = [], bg = 'ok' }) {
  const log = { inserts: [], updates: [], uploads: [], aiCalls: [], fetched: [], bgCalls: 0 };
  let insertCount = 0;
  const dom = new JSDOM(html, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://gardroppakif.netlify.app/',
    beforeParse(w) {
      w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
      w.HTMLElement.prototype.scrollTo = function () {};
      let n = 0;
      w.URL.createObjectURL = () => 'blob:fake-' + (++n);
      w.URL.revokeObjectURL = () => {};
      w.crypto.randomUUID = w.crypto.randomUUID || (() => 'uuid-' + Math.random().toString(16).slice(2));
      // PNG (arka planı silinmiş kesim) küçük, diğerleri büyük gelsin
      w.createImageBitmap = async (f) => (f && f.type === 'image/png') ? { width: 300, height: 200, close() {} } : { width: 3000, height: 2000, close() {} };
      w.HTMLCanvasElement.prototype.getContext = function () {
        return {
          fillRect() {}, drawImage() {}, putImageData() {},
          set fillStyle(v) {}, set imageSmoothingEnabled(v) {}, set imageSmoothingQuality(v) {},
          getImageData(x, y, ww, hh) {
            const d = new Uint8ClampedArray(ww * hh * 4);
            for (let yy = Math.floor(hh * .2); yy < Math.floor(hh * .8); yy++)
              for (let xx = Math.floor(ww * .3); xx < Math.floor(ww * .7); xx++) d[(yy * ww + xx) * 4 + 3] = 255;
            return { data: d, width: ww, height: hh };
          },
        };
      };
      // 1000 px'lik tuval = beyaz zeminli temiz ürün fotoğrafı ("clean", 5 bayt); diğeri küçültülmüş orijinal ("prep", 4 bayt)
      w.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new w.Blob([this.width === 1000 ? 'clean' : 'prep'], { type: 'image/jpeg' })); };
      if (bg === 'ok') w.__GARDROP_BG_MODULE__ = { removeBackground: async (blob, cfg) => { log.bgCalls++; log.bgCfg = cfg; await sleep(30); return new w.Blob(['png'], { type: 'image/png' }); } };
      if (bg === 'fail') w.__GARDROP_BG_MODULE__ = { removeBackground: async () => { log.bgCalls++; throw new Error('model çöktü'); } };
      w.fetch = async (url, init = {}) => {
        const u = String(url);
        if (u.includes('/functions/v1/')) {
          const body = JSON.parse(init.body);
          log.aiCalls.push({ url: u, headers: init.headers, body });
          const r = aiResponses.shift() || { status: 200, json: { ok: true, item: {} } };
          return { ok: r.status === 200, status: r.status, json: async () => r.json };
        }
        log.fetched.push(u);
        return { ok: true, status: 200, blob: async () => new w.Blob(['img'], { type: 'image/jpeg' }) };
      };
      const builder = () => {
        const st = { op: 'select', payload: null };
        const b = {
          select() { return b; }, order() { return b; }, limit() { return b; }, eq() { return b; }, single() { return b; },
          insert(p) { st.op = 'insert'; st.payload = p; return b; },
          update(p) { st.op = 'update'; st.payload = p; return b; },
          delete() { st.op = 'delete'; return b; },
          then(res, rej) {
            let out;
            if (st.op === 'insert') {
              log.inserts.push(st.payload); insertCount++;
              if (insertFailsOnce && insertCount === 1) out = { data: null, error: { code: 'PGRST204', message: "Could not find the 'color_hex' column of 'clothes' in the schema cache" } };
              else out = { data: { id: 100 + insertCount, ...st.payload }, error: null };
            } else if (st.op === 'update') { log.updates.push(st.payload); out = { data: { id: 1, ...st.payload }, error: null }; }
            else out = { data: rows, error: null };
            return Promise.resolve(out).then(res, rej);
          },
        };
        return b;
      };
      w.supabase = { createClient: () => ({
        from: builder,
        channel: () => ({ on() { return this; }, subscribe() { return this; } }),
        storage: { from: () => ({
          upload: async (p, blob, opts) => { log.uploads.push({ p, size: blob.size, type: blob.type, opts }); return { error: null }; },
          getPublicUrl: (p) => ({ data: { publicUrl: 'https://cdn.example/' + p } }),
        }) },
      }) };
    },
  });
  const w = dom.window, d = w.document;
  await until(() => d.getElementById('connLabel').textContent.includes('supabase bağlı'));
  await sleep(50);
  return { w, d, log };
}
const pick = (w, d, id) => {
  const input = d.getElementById(id);
  const file = new w.File(['x'.repeat(5000)], 'IMG_1.jpg', { type: 'image/jpeg' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new w.Event('change', { bubbles: true }));
};
const submitAdd = (w, d) => d.getElementById('addClothForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
const AI_OK = () => structuredClone({ status: 200, json: { ok: true, model: 'gemini-3.5-flash-lite', item: {
  is_clothing: true, name: 'Gri Örgü Kazak', category: 'kislik', subtype: 'Kazak', color: 'gri', color_hex: '#8a8a8a',
  pattern: 'duz', style: 'gunluk', description: 'kalın örgü, bol kesim', confidence: 0.93 } } });
const allDone = (d) => !d.getElementById('submitAddBtn').disabled;

(async () => {
  console.log('\n[1] Fotoğraf seç → AI formu doldurur + arka plan temizlenir → onayla → kaydet');
  { const { w, d, log } = await boot({ aiResponses: [AI_OK()] });
    d.getElementById('addBtn').click();
    pick(w, d, 'fieldPhotoCam');
    ok(await until(() => d.getElementById('fieldName').value === 'Gri Örgü Kazak'), 'isim otomatik doldu');
    ok(log.aiCalls.length === 1 && log.aiCalls[0].url.endsWith('/functions/v1/rapid-api'), 'doğru adrese istek gitti (rapid-api)');
    ok(log.aiCalls[0].body.mime_type === 'image/jpeg' && log.aiCalls[0].body.image_base64.length > 0, 'küçültülmüş JPEG gönderildi');
    ok(Buffer.from(log.aiCalls[0].body.image_base64, 'base64').toString() === 'prep', 'AI ORİJİNAL (arka planı silinmemiş) fotoğrafı gördü');
    ok(d.querySelector('#categorySegmented button[data-category="kislik"]').classList.contains('is-active'), 'kategori Kışlık seçildi');
    ok(d.querySelector('#colorPicker .color-swatch[data-color="gri"]').classList.contains('is-active'), 'renk Gri seçildi');
    ok(await until(() => d.getElementById('bgStatus').classList.contains('is-ok')), 'arka plan temizlendi');
    ok(log.bgCalls === 1 && log.bgCfg.model && log.bgCfg.output.format === 'image/png', 'temizleme aracı doğru ayarlarla çağrıldı');
    ok(await until(() => allDone(d)), 'Kaydet tekrar açıldı');
    ok(!d.getElementById('photoPreview').hidden, 'büyük önizleme görünüyor');
    ok(!d.getElementById('bgToggle').hidden, 'Temiz/Orijinal anahtarı görünüyor');
    ok(log.inserts.length === 0, 'ONAYDAN ÖNCE hiçbir şey kaydedilmedi');
    d.getElementById('fieldName').value = 'Benim Gri Kazağım'; d.getElementById('fieldName').dispatchEvent(new w.Event('input'));
    submitAdd(w, d);
    ok(await until(() => log.inserts.length === 1), 'onaylayınca kayıt yapıldı');
    const ins = log.inserts[0];
    ok(ins.name === 'Benim Gri Kazağım' && ins.category === 'kislik' && ins.color === 'gri', 'kullanıcının düzeltmesi korundu');
    ok(ins.color_hex === '#8a8a8a' && ins.pattern === 'duz' && ins.style === 'gunluk' && ins.description.includes('örgü'), 'yeni alanlar kaydedildi');
    ok(ins.ai_status === 'done' && ins.ai_meta && ins.ai_meta.confidence === 0.93, 'ai_status=done ve ai_meta var');
    ok(!('status' in ins), 'artık "durum" alanı gönderilmiyor');
    ok(log.uploads.length === 1 && log.uploads[0].size === 5 && log.uploads[0].p.endsWith('.jpg'), 'BEYAZ ZEMİNLİ temiz fotoğraf yüklendi');
    ok(await until(() => d.body.textContent.includes('Benim Gri Kazağım')), 'kart listeye eklendi');
    ok(!d.getElementById('addModalOverlay').classList.contains('open'), 'pencere kapandı');
    w.close(); }

  console.log('\n[2] "Orijinal"e basınca orijinal fotoğraf yüklenir');
  { const { w, d, log } = await boot({ aiResponses: [AI_OK()] });
    d.getElementById('addBtn').click(); pick(w, d, 'fieldPhoto');
    await until(() => d.getElementById('bgStatus').classList.contains('is-ok') && allDone(d));
    d.querySelector('#bgToggle button[data-view="orig"]').click();
    ok(d.querySelector('#bgToggle button[data-view="orig"]').classList.contains('is-active'), 'anahtar Orijinal gösteriyor');
    submitAdd(w, d);
    ok(await until(() => log.uploads.length === 1), 'kayıt yapıldı');
    ok(log.uploads[0].size === 4, 'küçültülmüş ORİJİNAL yüklendi (temiz değil)');
    w.close(); }

  console.log('\n[3] Arka plan kutusu kapalıysa temizleme çalışmaz');
  { const { w, d, log } = await boot({ aiResponses: [AI_OK()] });
    d.getElementById('addBtn').click();
    const cb = d.getElementById('optCleanBg'); cb.checked = false; cb.dispatchEvent(new w.Event('change'));
    pick(w, d, 'fieldPhoto');
    await until(() => d.getElementById('fieldName').value === 'Gri Örgü Kazak' && allDone(d));
    ok(log.bgCalls === 0, 'temizleme aracı hiç çağrılmadı');
    ok(d.getElementById('bgToggle').hidden, 'anahtar gizli');
    submitAdd(w, d); await until(() => log.uploads.length === 1);
    ok(log.uploads[0].size === 4, 'orijinal yüklendi');
    w.close(); }

  console.log('\n[4] Arka plan temizleme hata verirse: orijinalle devam, AI yine çalışır');
  { const { w, d, log } = await boot({ aiResponses: [AI_OK()], bg: 'fail' });
    d.getElementById('addBtn').click(); pick(w, d, 'fieldPhoto');
    ok(await until(() => d.getElementById('bgStatus').classList.contains('is-error')), 'hata kutusu gösterildi');
    ok(d.getElementById('bgStatus').textContent.includes('model çöktü'), 'hata sebebi gösterildi');
    ok(!!d.querySelector('#bgStatus .ai-retry'), '"Tekrar dene" var');
    ok(await until(() => d.getElementById('fieldName').value === 'Gri Örgü Kazak'), 'AI yine de formu doldurdu');
    ok(await until(() => allDone(d)), 'Kaydet engellenmedi');
    submitAdd(w, d); await until(() => log.uploads.length === 1);
    ok(log.uploads[0].size === 4, 'orijinal fotoğraf yüklendi');
    w.close(); }

  console.log('\n[5] Elle yazılan isim AI tarafından ezilmez');
  { const { w, d } = await boot({ aiResponses: [AI_OK()] });
    d.getElementById('addBtn').click();
    d.getElementById('fieldName').value = 'Babamın Kazağı';
    pick(w, d, 'fieldPhoto');
    ok(await until(() => d.getElementById('fieldSubtype').value === 'Kazak'), 'diğer alanlar dolduruldu');
    ok(d.getElementById('fieldName').value === 'Babamın Kazağı', 'elle yazılan isim korundu');
    w.close(); }

  console.log('\n[6] AI hata verirse (kota dolu): elle devam, ai_status=failed');
  { const { w, d, log } = await boot({ aiResponses: [{ status: 429, json: { ok: false, error: 'quota', message: 'Yapay zekânın ücretsiz kotası şu an dolu.' } }] });
    d.getElementById('addBtn').click(); pick(w, d, 'fieldPhoto');
    ok(await until(() => d.getElementById('aiStatus').classList.contains('is-error')), 'hata kutusu gösterildi');
    ok(d.getElementById('aiStatus').textContent.includes('kotası'), 'sunucunun Türkçe mesajı gösterildi');
    await until(() => allDone(d));
    d.getElementById('fieldName').value = 'Elle Eklenen';
    d.querySelector('#categorySegmented button[data-category="alt_giyim"]').click();
    submitAdd(w, d);
    ok(await until(() => log.inserts.length === 1), 'elle kayıt yapıldı');
    ok(log.inserts[0].ai_status === 'failed' && !log.inserts[0].ai_meta, 'ai_status=failed');
    w.close(); }

  console.log('\n[7] "Tekrar dene" ve düşük güven uyarısı');
  { const low = AI_OK(); low.json.item.confidence = 0.4;
    const { w, d, log } = await boot({ aiResponses: [{ status: 503, json: { ok: false, error: 'unavailable', message: 'Yapay zekâ şu an yanıt vermiyor.' } }, low] });
    d.getElementById('addBtn').click(); pick(w, d, 'fieldPhoto');
    await until(() => !!d.querySelector('#aiStatus .ai-retry'));
    d.querySelector('#aiStatus .ai-retry').click();
    ok(await until(() => d.getElementById('aiStatus').classList.contains('is-warn')), 'ikinci denemede "emin değilim" uyarısı');
    ok(log.aiCalls.length === 2, 'iki istek gitti'); w.close(); }

  console.log('\n[8] Veritabanında yeni sütunlar yoksa eski alanlarla kaydeder');
  { const { w, d, log } = await boot({ aiResponses: [AI_OK()], insertFailsOnce: true });
    d.getElementById('addBtn').click(); pick(w, d, 'fieldPhoto');
    await until(() => d.getElementById('fieldName').value === 'Gri Örgü Kazak' && allDone(d));
    submitAdd(w, d);
    ok(await until(() => log.inserts.length === 2), 'ikinci (eski alanlı) deneme yapıldı');
    ok(!('color_hex' in log.inserts[1]), 'yeni sütunlar olmadan kaydedildi');
    ok(await until(() => d.getElementById('toast').textContent.includes('migration_01')), 'migration uyarısı gösterildi');
    w.close(); }

  console.log('\n[9] Düzenleme: mevcut fotoğraftan AI + arka plan temizleme');
  { const rows = [{ id: 1, name: 'Eski Kıyafet', category: 'ust_giyim', subtype: null, color: null, image_url: 'https://cdn.example/old.jpg' }];
    const { w, d, log } = await boot({ aiResponses: [AI_OK()], rows });
    await until(() => d.querySelector('.card-name'));
    d.querySelector('[data-menu-toggle="1"]').click();
    d.querySelector('[data-action="edit"][data-id="1"]').click();
    ok(d.getElementById('editModalOverlay').classList.contains('open'), 'düzenleme penceresi açıldı');
    d.getElementById('aiFillEditBtn').click();
    ok(await until(() => d.getElementById('fieldNameEdit').value === 'Gri Örgü Kazak'), 'AI mevcut fotoğraftan formu doldurdu');
    ok(log.fetched.includes('https://cdn.example/old.jpg'), 'mevcut fotoğraf indirildi');
    d.getElementById('bgCleanEditBtn').click();
    ok(await until(() => d.getElementById('bgStatusEdit').classList.contains('is-ok')), 'arka plan temizlendi');
    ok(log.bgCalls === 1, 'tek temizleme çağrısı');
    d.getElementById('editClothForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
    ok(await until(() => log.updates.length === 1), 'güncelleme kaydedildi');
    ok(log.uploads.length === 1 && log.uploads[0].size === 5, 'temiz fotoğraf yüklendi (eskisinin yerine)');
    ok(log.updates[0].ai_status === 'done' && log.updates[0].pattern === 'duz', 'AI alanları güncellemede var');
    w.close(); }

  console.log('\n[10] Düzenleme: fotoğrafa dokunulmazsa yeniden yüklenmez');
  { const rows = [{ id: 1, name: 'Eski', category: 'ust_giyim', image_url: 'https://cdn.example/old.jpg' }];
    const { w, d, log } = await boot({ rows });
    await until(() => d.querySelector('.card-name'));
    d.querySelector('[data-menu-toggle="1"]').click(); d.querySelector('[data-action="edit"][data-id="1"]').click();
    d.getElementById('fieldNameEdit').value = 'Yeni Ad';
    d.getElementById('editClothForm').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true }));
    ok(await until(() => log.updates.length === 1), 'güncellendi');
    ok(log.uploads.length === 0, 'fotoğraf yeniden yüklenmedi');
    w.close(); }

  console.log('\n[11] Durum sistemi kalktı: kategori sekmeleri ve sayaçlar');
  { const rows = [
      { id: 1, name: 'Beyaz Tişört', category: 'ust_giyim' }, { id: 2, name: 'Gri Kazak', category: 'kislik' },
      { id: 3, name: 'Siyah Pantolon', category: 'alt_giyim' }, { id: 4, name: 'Mont', category: 'dis_giyim' },
      { id: 5, name: 'Sneaker', category: 'ayakkabi' }, { id: 6, name: 'Kot', category: 'alt_giyim' } ];
    const { w, d } = await boot({ rows });
    await until(() => d.querySelectorAll('.card').length === 6);
    const labels = [...d.querySelectorAll('#tabs .tab')].map(t => t.firstChild.textContent.trim());
    ok(labels.join(',') === 'Tümü,Üst,Kışlık,Alt,Dış giyim,Ayakkabı', 'sekmeler kategori: ' + labels.join(','));
    ok(!d.body.innerHTML.includes('status-chip') && !/Kirlide|Makinede/.test(d.body.textContent), 'durum çipleri / "Kirlide" / "Makinede" yok');
    d.querySelector('#tabs .tab[data-filter="alt_giyim"]').click();
    ok(d.querySelectorAll('.card').length === 2, 'Alt sekmesi 2 kıyafet gösteriyor');
    ok(d.querySelector('#tabs .tab[data-filter="alt_giyim"] .count').textContent === '(2)', 'sayaç (2)');
    d.querySelector('#tabs .tab[data-filter="kislik"]').click();
    ok(d.querySelectorAll('.card').length === 1 && d.body.textContent.includes('Gri Kazak'), 'Kışlık sekmesi doğru');
    w.close(); }

  console.log('\n[12] Kombin: tüm kıyafetler kullanılır, kışlık üst olarak seçilir');
  { const rows = [{ id: 2, name: 'Gri Kazak', category: 'kislik' }, { id: 3, name: 'Siyah Pantolon', category: 'alt_giyim' }];
    const { w, d } = await boot({ rows });
    await until(() => d.querySelectorAll('.card').length === 2);
    d.getElementById('comboBtn').click();
    ok(d.getElementById('comboModalOverlay').classList.contains('open'), 'kombin penceresi açıldı');
    ok(d.getElementById('comboModalBody').textContent.includes('Gri Kazak') && d.getElementById('comboModalBody').textContent.includes('Siyah Pantolon'), 'kışlık + alt ile kombin üretildi');
    w.close(); }
  { const { w, d } = await boot({ rows: [{ id: 3, name: 'Siyah Pantolon', category: 'alt_giyim' }] });
    await until(() => d.querySelectorAll('.card').length === 1);
    d.getElementById('comboBtn').click();
    ok(/en az bir üst/.test(d.getElementById('comboModalBody').textContent), 'üst yoksa açıklayıcı mesaj var');
    ok(!/çamaşır/i.test(d.getElementById('comboModalBody').textContent), 'çamaşır mesajı kalmadı');
    w.close(); }

  console.log('\n[13] Güvenlik: isimdeki HTML kodu çalıştırılmaz');
  { const rows = [{ id: 5, name: '<img src=x onerror=alert(1)>Kazak', category: 'ust_giyim', image_url: null }];
    const { w, d } = await boot({ rows });
    await until(() => d.querySelector('.card-name'));
    ok(!d.querySelector('.card-name img'), 'isim HTML olarak yorumlanmadı');
    w.close(); }

  console.log(failures ? `\n❌ ${failures} test başarısız` : '\n✅ Tüm testler geçti');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
