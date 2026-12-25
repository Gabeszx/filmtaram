/**
 * Filmtáram – szerveroldal.
 * Beállítás: Projektbeállítások → Script-tulajdonságok:
 *   TMDB_KULCS  a themoviedb.org API-kulcsa (v3 kulcs vagy v4 token)
 *   JELSZO      nem kötelező: tartalék jelszó (legalább 8 karakter), ha nem a Google-fiókoddal lépsz be
 * Utána futtasd egyszer a telepites() függvényt.
 */
const LAP = 'Filmek';
// A táblázat oszlopai ebben a sorrendben.
const MEZOK = ['id', 'title', 'orig', 'year', 'director', 'status', 'about', 'note', 'links', 'cover', 'tmdb', 'order', 'rec', 'stream', 'type', 'cast'];
const FEJLEC = ['Azonosító', 'Cím', 'Eredeti cím', 'Év', 'Rendező', 'Státusz', 'Miről szól', 'Megjegyzés', 'Linkek', 'Borító', 'TMDB', 'Sorrend', 'Ajánlotta', 'Streaming', 'Típus', 'Szereplők'];
const STATUSZOK = ['Megnézendő', 'Imádtam', 'Tetszett', 'Láttam', 'Jelöletlen', 'Nem tetszett', 'Utáltam'];
const SOROZAT = 'Sorozat'; // a Típus oszlop értéke; filmnél üres
const KEP = 'https://image.tmdb.org/t/p/w342';

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Filmtáram')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); // a GitHubos keret miatt kell
}

/** Egyszer futtasd: létrehozza a táblázatot, és betölti a kezdő listát. Újra futtatva semmit nem ír felül. */
function telepites() {
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('TABLAZAT_ID')) {
    const ss = SpreadsheetApp.create('Filmtáram adatok');
    const l = ss.getSheets()[0].setName(LAP);
    l.getRange(1, 1, l.getMaxRows(), MEZOK.length).setNumberFormat('@');
    l.getRange(1, 1, 1, MEZOK.length).setValues([FEJLEC]).setFontWeight('bold');
    l.setFrozenRows(1);
    const sorok = kezdoLista().map(sorra_);
    l.getRange(2, 1, sorok.length, MEZOK.length).setValues(sorok);
    SpreadsheetApp.flush();
    p.setProperty('TABLAZAT_ID', ss.getId());
  }
  Logger.log('Táblázat: ' + SpreadsheetApp.openById(p.getProperty('TABLAZAT_ID')).getUrl());
  // Ha hiányzik az e-mail-cím vagy a Drive (fájlok átnevezése) engedélye, itt kéri a Google.
  ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, ['https://www.googleapis.com/auth/userinfo.email', 'https://www.googleapis.com/auth/drive']);
  Logger.log(tulaj_() ? 'Google-belépés: rendben' : 'Google-belépés: nem sikerült azonosítani a fiókot');
  if (!p.getProperty('TMDB_KULCS')) { Logger.log('HIÁNYZIK: TMDB_KULCS'); return; }
  try { tmdb_('/configuration', {}); Logger.log('TMDB-kulcs: rendben'); } catch (e) { Logger.log(e.message); }
}

/** Igaz, ha a script tulajdonosa van bejelentkezve a Google-fiókjával. Más látogatónál az e-mail üres vagy eltér. */
function tulaj_() {
  try {
    const ki = Session.getActiveUser().getEmail();
    return !!ki && ki === Session.getEffectiveUser().getEmail();
  } catch (e) { return false; }
}

/** Az oldal egyetlen belépési pontja. A tulajdonost a Google-fiókja engedi be, mindenki mástól jelszót kér. */
function hivas(jelszo, muvelet, adat) {
  if (!tulaj_()) {
    const nem = jelszoHiba_(jelszo);
    if (nem) return nem;
  }
  const M = { lista: lista_, ment: ment_, statusz: statusz_, torol: torol_, borito: borito_, keres: keres_, reszlet: reszlet_, hol: hol_, direkt: direkt_, stream: stream_, drivenevek: driveNevek_, atnevez: atnevez_ };
  if (!Object.prototype.hasOwnProperty.call(M, muvelet)) return { hiba: 'Ismeretlen művelet.' };
  try { return { ok: M[muvelet](adat || {}) }; } catch (e) { return { hiba: e.message }; }
}

function jelszoHiba_(jelszo) {
  const c = CacheService.getScriptCache();
  const jo = PropertiesService.getScriptProperties().getProperty('JELSZO') || '';
  if (jo.length < 8) return { hiba: 'Ehhez az apphoz csak a tulajdonos fér hozzá. Jelentkezz be a Google-fiókjával.', belepes: true };
  const rossz = Number(c.get('rossz') || 0);
  if (rossz >= 20) return { hiba: 'Túl sok hibás próbálkozás. Próbáld újra 10 perc múlva.', belepes: true };
  if (String(jelszo) === jo) return null;
  if (jelszo) c.put('rossz', String(rossz + 1), 600);
  return { hiba: jelszo ? 'Hibás jelszó.' : '', belepes: true };
}

// ---------- Táblázat ----------
function lap_() {
  const id = PropertiesService.getScriptProperties().getProperty('TABLAZAT_ID');
  if (!id) throw new Error('Előbb futtasd a telepites() függvényt.');
  const l = SpreadsheetApp.openById(id).getSheetByName(LAP);
  if (!l) throw new Error('Nem találom a „' + LAP + '” lapot a táblázatban.');
  return l;
}
/** Ami képletnek látszik, az is szövegként kerüljön a cellába. */
function szoveg_(v) { const s = v == null ? '' : String(v); return /^[=+\-@']/.test(s) ? "'" + s : s; }
function sorra_(f) { return MEZOK.map(k => szoveg_(k === 'links' ? JSON.stringify(f.links || []) : f[k])); }
function filmme_(r) {
  const f = {};
  MEZOK.forEach((k, i) => { f[k] = String(r[i] == null ? '' : r[i]); });
  try { f.links = JSON.parse(f.links || '[]'); } catch (e) { f.links = []; }
  if (!Array.isArray(f.links)) f.links = [];
  f.year = Number(f.year) || null;
  f.order = Number(f.order) || 0;
  return f;
}
/** Az ajanlatok() és a driveLista() új filmjeit egyszer felveszi, a meglévőkhöz a videólinket teszi hozzá. Ami egyszer bekerült, azt törlés után sem teszi vissza. */
function ajanlatokBe_() {
  const D = typeof driveLista === 'function' ? driveLista() : { filmek: [], linkek: {} };
  const p = PropertiesService.getScriptProperties();
  const kesz = JSON.parse(p.getProperty('AJANLOTT') || '[]');
  const a = typeof ajanlatok === 'function' ? ajanlatok() : { korabbiak: [], filmek: [] };
  const uj = a.filmek.concat(D.filmek).filter(f => kesz.indexOf(f.id) < 0);
  if (!uj.length) return;
  zarral_(() => {
    if (p.getProperty('AJANLOTT') !== (kesz.length ? JSON.stringify(kesz) : null)) return; // közben más már felvette
    const l = lap_(), n = l.getLastRow() - 1, van = n < 1 ? [] : l.getRange(2, 1, n, MEZOK.length).getValues().map(filmme_);
    l.getRange(1, 1, 1, MEZOK.length).setValues([FEJLEC]);
    l.getRange(1, MEZOK.indexOf('rec') + 1, l.getMaxRows(), 1).setNumberFormat('@');
    if (!kesz.length) van.forEach((f, i) => { if (a.korabbiak.indexOf(f.id) >= 0) l.getRange(i + 2, MEZOK.indexOf('rec') + 1).setValue('Claude'); });
    const cim = f => [norm_(f.orig), norm_(f.title)].filter(String);
    const linkel = (i, links) => {
      const uj2 = (links || []).filter(x => !van[i].links.some(y => y.url === x.url));
      if (!uj2.length) return;
      van[i].links = van[i].links.concat(uj2);
      l.getRange(i + 2, MEZOK.indexOf('links') + 1).setValue(JSON.stringify(van[i].links));
    };
    if (!kesz.some(x => /^d\d/.test(x))) Object.keys(D.linkek).forEach(id => {
      const i = van.findIndex(f => f.id === id);
      if (i >= 0) linkel(i, D.linkek[id]);
    });
    const sorok = [];
    uj.forEach((f, n) => {
      const i = van.findIndex(v => v.id === f.id || (v.type === (f.type || '') && (!v.year || !f.year || Math.abs(v.year - f.year) < 3) && cim(v).some(c => cim(f).indexOf(c) >= 0)));
      if (i >= 0) linkel(i, f.links);
      else sorok.push(sorra_(Object.assign({ status: 'Megnézendő', links: [], cover: '', tmdb: '', order: Date.now() + n, rec: 'Claude' }, f)));
    });
    if (sorok.length) {
      const s = l.getLastRow() + 1;
      if (s + sorok.length - 1 > l.getMaxRows()) l.insertRowsAfter(l.getMaxRows(), sorok.length + 50);
      l.getRange(s, 1, sorok.length, MEZOK.length).setNumberFormat('@').setValues(sorok);
    }
    p.setProperty('AJANLOTT', JSON.stringify(kesz.concat(uj.map(f => f.id))));
  });
}
function lista_() {
  ajanlatokBe_();
  const l = lap_();
  if (l.getRange(1, MEZOK.length).getValue() !== FEJLEC[MEZOK.length - 1]) l.getRange(1, 1, 1, MEZOK.length).setValues([FEJLEC]); // új oszlop került be
  const n = l.getLastRow() - 1;
  return n < 1 ? [] : l.getRange(2, 1, n, MEZOK.length).getValues().map(filmme_).filter(f => f.id && f.title);
}
function sorSzam_(l, id) {
  const n = l.getLastRow() - 1;
  const i = n < 1 ? -1 : l.getRange(2, 1, n, 1).getValues().findIndex(r => String(r[0]) === String(id));
  if (i < 0) throw new Error('Ez már nincs a listában.');
  return i + 2;
}
function olvas_(l, sor) { return filmme_(l.getRange(sor, 1, 1, MEZOK.length).getValues()[0]); }
function zarral_(fn) {
  const z = LockService.getScriptLock();
  if (!z.tryLock(15000)) throw new Error('Épp egy másik mentés fut. Próbáld újra.');
  try { const r = fn(); SpreadsheetApp.flush(); return r; } finally { z.releaseLock(); }
}
function ment_(a) {
  const f = {};
  ['title', 'orig', 'director', 'cast', 'about', 'note', 'cover', 'tmdb'].forEach(k => { f[k] = String(a[k] || '').trim(); });
  if (!f.title) throw new Error('A címet add meg.');
  if (a.year && !/^(18|19|20)\d\d$/.test(String(a.year))) throw new Error('Az év négy számjegy legyen.');
  f.year = a.year ? Number(a.year) : '';
  if (STATUSZOK.indexOf(a.status) < 0) throw new Error('Ismeretlen státusz.');
  f.status = a.status;
  f.type = a.type === SOROZAT ? SOROZAT : '';
  f.links = (Array.isArray(a.links) ? a.links : []).slice(0, 30)
    .map(x => ({ label: String(x.label || '').slice(0, 100), url: String(x.url || '') })).filter(x => /^https:\/\//i.test(x.url));
  if (f.cover && !/^https:\/\//i.test(f.cover) && !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(f.cover)) throw new Error('Érvénytelen borító.');
  if (f.cover.length > 49000) throw new Error('Túl nagy a borítókép.');
  return zarral_(() => {
    const l = lap_();
    if (a.id) {
      const s = sorSzam_(l, a.id), regi = olvas_(l, s);
      f.id = regi.id; f.order = regi.order; f.rec = regi.rec; f.stream = f.tmdb === regi.tmdb && f.type === regi.type ? regi.stream : '';
      if (!f.cast && regi.cast === '-' && f.tmdb === regi.tmdb) f.cast = '-'; // a TMDB-n sincs szereplő
      l.getRange(s, 1, 1, MEZOK.length).setValues([sorra_(f)]);
    } else {
      f.id = Utilities.getUuid(); f.order = Date.now(); f.rec = ''; f.stream = '';
      const s = l.getLastRow() + 1;
      if (s > l.getMaxRows()) l.insertRowsAfter(l.getMaxRows(), 50);
      l.getRange(s, 1, 1, MEZOK.length).setNumberFormat('@').setValues([sorra_(f)]);
    }
    f.year = f.year || null;
    return f;
  });
}
function statusz_(a) {
  if (STATUSZOK.indexOf(a.status) < 0) throw new Error('Ismeretlen státusz.');
  return zarral_(() => { const l = lap_(); l.getRange(sorSzam_(l, a.id), MEZOK.indexOf('status') + 1).setValue(a.status); return true; });
}
function torol_(a) { return zarral_(() => { const l = lap_(); l.deleteRow(sorSzam_(l, a.id)); return true; }); }

// ---------- Drive-fájlok átnevezése ----------
/** Csak a filmhez felvett linkek fájljai érhetők el. */
function driveIdk_(f) { return f.links.map(x => (/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/.exec(x.url) || [])[1]).filter((x, i, t) => x && t.indexOf(x) === i); }
function driveFajl_(fid) { try { const d = DriveApp.getFileById(fid); d.getName(); return d; } catch (e) { throw new Error('Nem érem el a fájlt a Drive-on. Lehet, hogy törölted, vagy hiányzik a Drive-engedély.'); } }
function kiterjesztes_(nev) { return (/\.[a-z0-9]{2,4}$/i.exec(nev) || [''])[0]; }
function orszag_(f) {
  if (!f.tmdb) return '';
  try {
    const m = tmdb_('/' + ag_(f.type) + '/' + szam_(f.tmdb), {}), o = m.production_countries || [], k = (m.origin_country || [])[0];
    const p = o.find(x => x.iso_3166_1 === k) || o[0];
    return p ? { US: 'USA', GB: 'UK' }[p.iso_3166_1] || p.name : '';
  } catch (e) { return ''; }
}
/** A filmhez tartozó fájlok mostani neve, és ha csak egy van, a javasolt új név: Cím (Ország, Év). */
function driveNevek_(a) {
  const l = lap_(), f = olvas_(l, sorSzam_(l, a.id)), idk = driveIdk_(f);
  const zarojel = idk.length === 1 ? [orszag_(f), f.year].filter(Boolean).join(', ') : '';
  return idk.map(fid => {
    const nev = driveFajl_(fid).getName(), kit = kiterjesztes_(nev);
    return { fid: fid, nev: nev, kit: kit, uj: idk.length === 1 ? f.title + (zarojel ? ' (' + zarojel + ')' : '') : nev.slice(0, nev.length - kit.length) };
  });
}
/** Egy fájl átnevezése. A kiterjesztés mindig a régi marad. */
function atnevez_(a) {
  const l = lap_(), f = olvas_(l, sorSzam_(l, a.id));
  if (driveIdk_(f).indexOf(String(a.fid)) < 0) throw new Error('Ez a fájl nem ehhez a filmhez tartozik.');
  const uj = String(a.nev || '').replace(/[\x00-\x1f\/\\]+/g, ' ').trim();
  if (!uj) throw new Error('A fájlnév nem lehet üres.');
  if (uj.length > 200) throw new Error('Túl hosszú a fájlnév.');
  const d = driveFajl_(a.fid), nev = uj + kiterjesztes_(d.getName());
  try { d.setName(nev); } catch (e) { throw new Error('A Drive nem engedte átnevezni a fájlt.'); }
  return nev;
}

// ---------- TMDB ----------
function tmdb_(ut, q) {
  const k = PropertiesService.getScriptProperties().getProperty('TMDB_KULCS');
  if (!k) throw new Error('Nincs beállítva a TMDB_KULCS script-tulajdonság.');
  const v4 = k.trim().indexOf('ey') === 0, par = Object.assign({}, q);
  if (!v4) par.api_key = k.trim();
  const url = 'https://api.themoviedb.org/3' + ut + '?' + Object.keys(par)
    .filter(x => par[x] !== '' && par[x] != null).map(x => encodeURIComponent(x) + '=' + encodeURIComponent(par[x])).join('&');
  let r;
  // A hálózati hiba szövegében benne lehet a kulcsos cím, ezért nem adjuk tovább.
  try { r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: v4 ? { Authorization: 'Bearer ' + k.trim() } : {} }); }
  catch (e) { throw new Error('A TMDB most nem érhető el. Próbáld újra később.'); }
  const kod = r.getResponseCode();
  if (kod === 401) throw new Error('A TMDB nem fogadta el a kulcsot. Ellenőrizd a TMDB_KULCS értékét.');
  if (kod !== 200) throw new Error('A TMDB hibát jelzett (' + kod + ').');
  return JSON.parse(r.getContentText());
}
/** A TMDB útvonala: a sorozat „tv”, a film „movie”. */
function ag_(tipus) { return tipus === SOROZAT ? 'tv' : 'movie'; }
/** A sorozatok mezőit a filmekéhez igazítja, hogy a többi függvény egyformán kezelje őket. */
function egyseges_(m) {
  return m.name === undefined ? m : Object.assign({}, m, { title: m.name, original_title: m.original_name, release_date: m.first_air_date });
}
function talalatok_(q, tipus) { return (tmdb_('/search/' + ag_(tipus), { query: q, language: 'hu-HU' }).results || []).map(egyseges_); }
function norm_(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
function ev_(m) { return Number(String(m.release_date || '').slice(0, 4)) || null; }
/** Filmnél a rendezők, sorozatnál az alkotók. */
function rendezok_(m) { return m.created_by ? m.created_by.map(x => x.name) : ((m.credits && m.credits.crew) || []).filter(x => x.job === 'Director').map(x => x.name); }

/** Az első nyolc szereplő neve. */
function szereplok_(m) { return ((m.credits && m.credits.cast) || []).slice(0, 8).map(x => x.name).join(', '); }

/** Csak akkor fogad el találatot, ha a rendező egyezik, vagy rendező híján a cím és az év is. */
function parosit_(f) {
  const latott = {}, jelolt = [];
  [f.orig, f.title].filter((x, i, t) => x && t.indexOf(x) === i).forEach(q => {
    talalatok_(q, f.type).slice(0, 20).forEach(m => {
      if (!latott[m.id]) { latott[m.id] = 1; jelolt.push(m); }
    });
  });
  const cimek = [norm_(f.orig), norm_(f.title)].filter(String);
  const pont = m => {
    const cim = cimek.indexOf(norm_(m.original_title)) >= 0 || cimek.indexOf(norm_(m.title)) >= 0;
    const d = f.year && ev_(m) ? Math.abs(ev_(m) - f.year) : 9;
    return (cim ? 5 : 0) + (d <= 2 ? 4 - d : 0);
  };
  const sor = jelolt.filter(m => m.poster_path).map(m => ({ m: m, p: pont(m) })).filter(x => x.p >= 2).sort((a, b) => b.p - a.p).slice(0, 4);
  const kell = String(f.director || '').split(',').map(norm_).filter(String);
  // Rendező nélkül: egyező cím és közeli év, vagy egyetlen, évre is stimmelő találat.
  if (!kell.length) return sor.length && (sor[0].p >= 7 || (sor.length === 1 && jelolt.length < 4 && ev_(sor[0].m) && Math.abs(ev_(sor[0].m) - f.year) <= 1)) ? sor[0].m : null;
  for (let i = 0; i < sor.length; i++) {
    const r = rendezok_(tmdb_('/' + ag_(f.type) + '/' + sor[i].m.id, { append_to_response: 'credits' })).map(norm_);
    // Sok sorozatnál a TMDB nem ad meg alkotót: ott az egyező cím és a közeli év dönt.
    if (kell.some(k => r.indexOf(k) >= 0) || (f.type === SOROZAT && !r.length && sor[i].p >= 7)) return sor[i].m;
  }
  return null;
}
/** Egy film vagy sorozat hiányzó borítóját keresi meg és menti. A meglévőt nem írja felül. */
function borito_(a) {
  const l = lap_(), f = olvas_(l, sorSzam_(l, a.id));
  if (f.cover) return f;
  const m = parosit_(f);
  if (!m) return null;
  // Ami üres (rendező, leírás, eredeti cím, év), azt is kitölti; a meglévőt nem írja át.
  const uj = { cover: KEP + m.poster_path, tmdb: String(m.id) };
  if (!f.director || !f.about || !f.orig || !f.year) { const r = reszlet_({ tmdb: m.id, type: f.type }); ['director', 'about', 'orig', 'year'].forEach(k => { uj[k] = r[k]; }); }
  try { const h = hol_({ tmdb: m.id, type: f.type }); uj.stream = streamSzoveg_(h); uj.cast = h.szereplok || '-'; } catch (e) { uj.stream = ''; }
  return zarral_(() => {
    const s = sorSzam_(l, a.id), most = olvas_(l, s);
    if (most.cover) return most;
    Object.keys(uj).forEach(k => { if (!most[k]) most[k] = uj[k]; });
    l.getRange(s, 1, 1, MEZOK.length).setValues([sorra_(most)]);
    return most;
  });
}
function keres_(a) {
  const q = String(a.q || '').trim().slice(0, 200);
  if (!q) return [];
  return talalatok_(q, a.type).slice(0, 12).map(m => ({
    tmdb: String(m.id), title: m.title, orig: m.original_title, year: ev_(m), cover: m.poster_path ? KEP + m.poster_path : ''
  }));
}
function reszlet_(a) {
  const m = egyseges_(tmdb_('/' + ag_(a.type) + '/' + szam_(a.tmdb), { language: 'hu-HU', append_to_response: 'credits' }));
  return { tmdb: String(m.id), title: m.title, orig: m.original_title, year: ev_(m), director: rendezok_(m).join(', '), cast: szereplok_(m), about: m.overview || '', cover: m.poster_path ? KEP + m.poster_path : '' };
}
function szam_(x) { if (!/^\d{1,10}$/.test(String(x))) throw new Error('Érvénytelen TMDB-azonosító.'); return String(x); }
/** Magyar streamingkínálat (a TMDB a JustWatch adatait adja), szereplők és közvetlen IMDb-azonosító. 12 óráig tárolja. */
function hol_(a) {
  const id = szam_(a.tmdb), ag = ag_(a.type), c = CacheService.getScriptCache();
  const kulcs = (ag === 'tv' ? 'hol2tv' : 'hol2') + id, van = c.get(kulcs); // a film- és sorozatazonosítók egybeeshetnek
  if (van) return JSON.parse(van);
  const m = tmdb_('/' + ag + '/' + id, { append_to_response: 'watch/providers,external_ids,credits' });
  const h = ((m['watch/providers'] || {}).results || {}).HU || {}, nev = t => (h[t] || []).map(x => x.provider_name);
  const r = { elofizetes: nev('flatrate').concat(nev('free'), nev('ads')), berles: nev('rent').concat(nev('buy')).filter((x, i, t) => t.indexOf(x) === i), link: h.link || '', imdb: (m.external_ids || {}).imdb_id || '', szereplok: szereplok_(m) };
  c.put(kulcs, JSON.stringify(r), 43200);
  return r;
}
// A Wikidata azonosítói, amelyekből közvetlen link lesz. Egy szolgáltatónál az első találat számít.
const DIREKT = [
  ['netflix', 'P1874', /^\d+$/, 'https://www.netflix.com/title/'],
  ['disney', 'P13902', /^entity-[\w-]+$/, 'https://www.disneyplus.com/browse/'],
  ['disney', 'P7595', /^\w+$/, 'https://www.disneyplus.com/movies/wd/'],
  ['disney', 'P7596', /^\w+$/, 'https://www.disneyplus.com/series/wp/'],
  ['hbo', 'P8298', /^(movie|show)\/[\w-]+$/, 'https://play.hbomax.com/'],
  ['apple', 'P9586', /^umc\.[\w.]+$/, 'https://tv.apple.com/movie/'],
  ['apple', 'P9751', /^umc\.[\w.]+$/, 'https://tv.apple.com/show/'],
  ['amazon', 'P14440', /^\w+$/, 'https://www.primevideo.com/detail/'],
  ['amazon', 'P14462', /^amzn1\.[\w.-]+$/, 'https://www.primevideo.com/detail/'],
  ['mubi', 'P7299', /^\d+$/, 'https://mubi.com/films/']
];
/** Közvetlen linkek a szolgáltatók oldalára, ahol a Wikidata ismeri az azonosítót. A linkeket 12 óráig tárolja. */
function direkt_(a) {
  const id = szam_(a.tmdb), tv = a.type === SOROZAT, c = CacheService.getScriptCache(), kulcs = 'direkt' + (tv ? 'tv' : '') + id, van = c.get(kulcs);
  if (van) return JSON.parse(van);
  const q = 'SELECT ?p ?v WHERE { VALUES ?p { ' + DIREKT.map(d => 'wdt:' + d[1]).join(' ') + ' } ?i wdt:' + (tv ? 'P4983' : 'P4947') + ' "' + id + '"; ?p ?v }';
  let r;
  try { r = UrlFetchApp.fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { muteHttpExceptions: true }); }
  catch (e) { return {}; }
  if (r.getResponseCode() !== 200) return {}; // ilyenkor marad a kereső vagy a TMDB oldala
  const sorok = JSON.parse(r.getContentText()).results.bindings, ki = {};
  DIREKT.forEach(d => {
    const t = sorok.find(s => s.p.value.split('/').pop() === d[1] && d[2].test(s.v.value));
    if (t && !ki[d[0]]) ki[d[0]] = d[3] + t.v.value;
  });
  c.put(kulcs, JSON.stringify(ki), 43200);
  return ki;
}
/** Az előfizetéssel vagy ingyen nézhető szolgáltatók vesszővel elválasztva, vagy kötőjel, ha nincs ilyen. */
function streamSzoveg_(h) { return h.elofizetes.filter((x, i, t) => t.indexOf(x) === i).join(', ') || '-'; }
/** Legfeljebb 10 film vagy sorozat streamingadatát frissíti egyszerre, és pótolja a hiányzó szereplőket. */
function stream_(a) {
  const kell = (Array.isArray(a.ids) ? a.ids : []).slice(0, 10).map(String), l = lap_(), uj = {};
  lista0_(l).filter(f => kell.indexOf(f.id) >= 0 && f.tmdb).forEach(f => {
    const h = hol_({ tmdb: f.tmdb, type: f.type });
    uj[f.id] = { stream: streamSzoveg_(h), cast: f.cast || h.szereplok || '-' };
  });
  return zarral_(() => {
    lista0_(l).forEach((f, i) => {
      const u = uj[f.id];
      if (!u) return;
      if (f.cast) u.cast = f.cast; // közben kézzel kitöltötték
      ['stream', 'cast'].forEach(k => { if (u[k] !== f[k]) l.getRange(i + 2, MEZOK.indexOf(k) + 1).setValue(szoveg_(u[k])); });
    });
    return uj;
  });
}
function lista0_(l) { const n = l.getLastRow() - 1; return n < 1 ? [] : l.getRange(2, 1, n, MEZOK.length).getValues().map(filmme_); }
