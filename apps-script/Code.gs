/**
 * Plánovač akcí – most mezi stránkou planovani.html a soukromým Google Kalendářem.
 *
 * Nasazení: viz NAVOD-google-kalendar.md v repozitáři.
 *  1) Do CALENDAR_ID níže vložte ID kalendáře a jednou spusťte funkci nastavit().
 *  2) Nasaďte jako webovou aplikaci (Spustit jako: Já, Přístup: Kdokoli).
 *
 * Bezpečnost: každý požadavek musí obsahovat klíč APP_KEY (uložený ve vlastnostech skriptu,
 * ne v kódu). Bez klíče skript nevrátí žádná data. Kalendář samotný zůstává soukromý.
 */

/* ===== Jediné místo, které je potřeba upravit před spuštěním nastavit() ===== */
const CALENDAR_ID = 'SEM_VLOZTE_ID_KALENDARE@group.calendar.google.com';

/* Typy akcí – musí odpovídat stránce. Barvy = barvy událostí v Google Kalendáři. */
const TYPES = {
  'Voda':     CalendarApp.EventColor.PALE_BLUE,
  'Hory':     CalendarApp.EventColor.ORANGE,
  'Vandr':    CalendarApp.EventColor.PALE_GREEN,
  'Festival': CalendarApp.EventColor.YELLOW,
  'Jeřmanka': CalendarApp.EventColor.MAUVE,
  'Ostatní':  CalendarApp.EventColor.GRAY
};
/* true = typ se píše i do názvu události („[Voda] Sázava“), aby ho viděli všichni včetně odběratelů iCal */
const TYPE_IN_TITLE = true;

/* ================= Jednorázové nastavení ================= */
function nastavit() {
  const cal = CalendarApp.getCalendarById(CALENDAR_ID);
  if (!cal) throw new Error('Kalendář s tímto ID nebyl nalezen. Zkontrolujte CALENDAR_ID.');
  const props = PropertiesService.getScriptProperties();
  let key = props.getProperty('APP_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8);
    props.setProperty('APP_KEY', key);
  }
  props.setProperty('CALENDAR_ID', CALENDAR_ID);
  Logger.log('Kalendář: ' + cal.getName() + ' (' + cal.getTimeZone() + ')');
  Logger.log('KLÍČ PRO APLIKACI (zkopírujte, nikde ho nezveřejňujte): ' + key);
}

/* Vygeneruje nový klíč – staré klíče v prohlížečích přestanou fungovat. */
function zmenitKlic() {
  PropertiesService.getScriptProperties().deleteProperty('APP_KEY');
  nastavit();
}

/* ================= HTTP ================= */
function doGet() {
  return ContentService.createTextOutput('Plánovač akcí – API běží. Data jsou dostupná jen s klíčem.');
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'Neplatný požadavek' }); }

  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('APP_KEY');
  if (!key || !req || req.key !== key) {
    Utilities.sleep(1500);                         // zpomalí hádání klíče
    return out_({ ok: false, error: 'auth' });
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return out_({ ok: false, error: 'Server je zaneprázdněný, zkuste to znovu.' });
  try {
    const cal = getCal_();
    switch (req.action) {
      case 'ping':   return out_({ ok: true, calendar: cal.getName(), timeZone: cal.getTimeZone() });
      case 'list':   return out_({ ok: true, events: list_(cal, Number(req.year)) });
      case 'upsert': return out_({ ok: true, event: upsert_(cal, req.event) });
      case 'bulk':   return out_({ ok: true, events: (req.events || []).slice(0, 300).map(function (ev) { return upsert_(cal, ev); }) });
      case 'delete': return out_({ ok: true, deleted: remove_(cal, req.ids || []) });
      default:       return out_({ ok: false, error: 'Neznámá akce' });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ================= Kalendář ================= */
function getCal_() {
  const id = PropertiesService.getScriptProperties().getProperty('CALENDAR_ID') || CALENDAR_ID;
  const cal = CalendarApp.getCalendarById(id);
  if (!cal) throw new Error('Kalendář nebyl nalezen – spusťte znovu nastavit().');
  return cal;
}

const TZ_ = function () { return Session.getScriptTimeZone(); };
function fmt_(d) { return Utilities.formatDate(d, TZ_(), 'yyyy-MM-dd'); }
function parseDate_(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  if (!m) throw new Error('Neplatné datum: ' + s);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));   // půlnoc v časovém pásmu skriptu
}
function addDays_(d, n) { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

function normType_(t) {
  const s = String(t || '').trim().toLowerCase();
  const k = Object.keys(TYPES).filter(function (x) { return x.toLowerCase() === s; })[0];
  return k || null;
}

function toApp_(ev) {
  let start, end;
  if (ev.isAllDayEvent()) {
    start = ev.getAllDayStartDate();
    end = addDays_(ev.getAllDayEndDate(), -1);       // Google vrací den PO konci akce
  } else {
    start = ev.getStartTime();
    end = new Date(ev.getEndTime().getTime() - 1);   // akce končící o půlnoci patří ještě k předchozímu dni
    if (end < start) end = start;
  }
  let title = ev.getTitle() || '';
  let type = normType_(ev.getTag('typ'));
  const m = /^\[(.+?)\]\s*/.exec(title);
  if (m && normType_(m[1])) { if (!type) type = normType_(m[1]); title = title.slice(m[0].length); }
  return {
    id: ev.getId(),
    start: fmt_(start),
    end: fmt_(end),
    title: title,
    type: type || 'Ostatní',
    desc: (ev.getDescription() || '').replace(/<[^>]*>/g, ' ').replace(/\s*\n+\s*/g, ' · ').trim(),
    off: String(ev.getTag('bezDovolene') || '').split(',').filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); }),
    ro: ev.isRecurringEvent() || !ev.isAllDayEvent()   // opakované a časované akce upravujte přímo v Google Kalendáři
  };
}

function list_(cal, year) {
  if (!(year > 1900 && year < 3000)) throw new Error('Neplatný rok');
  const from = new Date(year, 0, 1), to = new Date(year + 1, 0, 1);
  return cal.getEvents(from, to).map(toApp_);
}

function upsert_(cal, e) {
  if (!e) throw new Error('Chybí akce');
  const type = normType_(e.type) || 'Ostatní';
  const start = parseDate_(e.start);
  let last = parseDate_(e.end || e.start);
  if (last < start) last = start;
  const endEx = addDays_(last, 1);                    // konec je v Google Kalendáři exkluzivní
  const plain = String(e.title || '').trim().slice(0, 200) || 'Akce';
  const title = TYPE_IN_TITLE ? '[' + type + '] ' + plain : plain;
  const desc = String(e.desc || '').slice(0, 2000);

  let ev = null;
  if (e.id && String(e.id).indexOf('tmp_') !== 0) {
    try { ev = cal.getEventById(String(e.id)); } catch (err) { ev = null; }
  }
  if (ev && (ev.isRecurringEvent() || !ev.isAllDayEvent())) throw new Error('Tuto akci upravte přímo v Google Kalendáři (opakovaná / s časem).');

  if (ev) {
    ev.setTitle(title);
    ev.setDescription(desc);
    ev.setAllDayDates(start, endEx);
    // pojistka: dokumentace neuvádí, zda je konec u setAllDayDates exkluzivní – ověříme a případně opravíme
    if (fmt_(ev.getAllDayEndDate()) !== fmt_(endEx)) ev.setAllDayDates(start, last);
  } else {
    ev = cal.createAllDayEvent(title, start, endEx, { description: desc });
  }
  ev.setTag('typ', type);
  // dny akce, které se NEpočítají do dovolené (např. odjezd až po práci)
  const off = (Array.isArray(e.off) ? e.off : []).filter(function (d) { return /^\d{4}-\d{2}-\d{2}$/.test(d); });
  ev.setTag('bezDovolene', off.join(','));
  ev.setColor(TYPES[type]);
  return toApp_(ev);
}

function remove_(cal, ids) {
  let n = 0;
  ids.slice(0, 500).forEach(function (id) {
    if (!id || String(id).indexOf('tmp_') === 0) return;
    let ev = null;
    try { ev = cal.getEventById(String(id)); } catch (err) { ev = null; }
    if (ev && !ev.isRecurringEvent()) { ev.deleteEvent(); n++; }
  });
  return n;
}
