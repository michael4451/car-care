'use strict';
/* Car Care: everything is stored in this browser (localStorage). No server, no account. */

const STORE_KEY = 'carcare.v1';
const DAY = 86400000;

/* ---------- state ---------- */
function freshState() {
  return {
    version: 1,
    car: { ...DEFAULT_CAR },
    odoLog: [{ date: DEFAULT_CAR.odoDate, km: DEFAULT_CAR.odometer, note: 'From vehicle license (last annual test)' }],
    tasks: DEFAULT_TASKS.map(t => ({ ...t, lastDate: '', lastKm: null, builtin: true })),
    log: [],
    issues: [],
    checks: [],
    soh: [],
    newOwner: {},
    recalls: null,
    lastCheckDraft: {}
  };
}
let S = load();
function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return freshState();
    const s = JSON.parse(raw);
    const base = freshState();
    const merged = { ...base, ...s, car: { ...base.car, ...s.car } };
    // add any new built-in tasks shipped in later versions
    for (const t of base.tasks) if (!merged.tasks.some(x => x.id === t.id)) merged.tasks.push(t);
    return merged;
  } catch (e) { console.error(e); return freshState(); }
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(S)); }

/* ---------- helpers ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const today = () => new Date().toISOString().slice(0, 10);
const parseDate = d => d ? new Date(d + (d.length === 7 ? '-01' : '') + 'T00:00:00') : null;
const daysUntil = d => d ? Math.round((parseDate(d) - parseDate(today())) / DAY) : null;
const addMonths = (d, m) => { const x = parseDate(d); x.setMonth(x.getMonth() + m); return x.toISOString().slice(0, 10); };
const fmtKm = n => (n == null || n === '' || isNaN(n)) ? '-' : Math.round(n).toLocaleString('en-US') + ' km';
const fmtMoney = n => '₪' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US');
const fmtDate = d => d ? parseDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
const num = v => v === '' || v == null ? null : +v;
function rel(days) {
  if (days == null) return '';
  if (days === 0) return 'today';
  const a = Math.abs(days);
  const s = a >= 60 ? Math.round(a / 30) + ' months' : a + ' day' + (a === 1 ? '' : 's');
  return days > 0 ? 'in ' + s : s + ' ago';
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, 2200);
}
function odo() { return S.car.odometer || 0; }
function setOdo(km, date = today(), note = '') {
  km = Math.round(+km);
  if (!km || km < 0) return false;
  S.odoLog.push({ date, km, note });
  S.odoLog.sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
  const last = S.odoLog[S.odoLog.length - 1];
  S.car.odometer = Math.max(...S.odoLog.map(o => o.km));
  S.car.odoDate = last.date;
  return true;
}
function recordDone(t, date, km) {
  if (!t.lastDate || date >= t.lastDate) { t.lastDate = date; t.lastKm = km; }
}
function touchOdo(km, date) {
  if (km == null || km === '' || isNaN(km)) return;
  km = +km;
  if (km > odo() || (km === odo() && date > (S.car.odoDate || ''))) setOdo(km, date);
}
function kmPerDay() {
  const l = S.odoLog.filter(o => o.km);
  if (l.length < 2) return 45; // ~16,000 km/yr default
  const a = l[0], b = l[l.length - 1];
  const d = (parseDate(b.date) - parseDate(a.date)) / DAY;
  return d > 14 ? Math.max(5, (b.km - a.km) / d) : 45;
}

/* ---------- maintenance status ---------- */
function taskStatus(t) {
  const hasKm = t.km > 0 && t.lastKm != null && t.lastKm !== '';
  const hasDate = t.months > 0 && t.lastDate;
  if (!t.lastDate && (t.lastKm == null || t.lastKm === '')) return { status: 'unknown', label: 'Never logged', dueKm: null, dueDate: null };
  const dueKm = hasKm ? +t.lastKm + t.km : null;
  const dueDate = hasDate ? addMonths(t.lastDate, t.months) : null;
  const kmLeft = dueKm != null ? dueKm - odo() : null;
  const dLeft = dueDate ? daysUntil(dueDate) : null;
  let status = 'ok';
  if ((kmLeft != null && kmLeft <= 0) || (dLeft != null && dLeft <= 0)) status = 'overdue';
  else if ((kmLeft != null && kmLeft <= Math.max(1000, t.km * 0.1)) || (dLeft != null && dLeft <= 30)) status = 'soon';
  const parts = [];
  if (kmLeft != null) parts.push(kmLeft <= 0 ? fmtKm(-kmLeft) + ' over' : fmtKm(kmLeft) + ' left');
  if (dLeft != null) parts.push(dLeft <= 0 ? 'due ' + rel(dLeft) : 'due ' + rel(dLeft));
  return { status, label: parts.join(' · '), dueKm, dueDate, kmLeft, dLeft };
}
const STATUS_ORDER = { overdue: 0, unknown: 1, soon: 2, ok: 3 };

/* ---------- health score ---------- */
function health() {
  let score = 100; const reasons = [];
  const hit = (n, why, level = 'bad') => { score -= n; reasons.push({ why, level }); };

  const lic = daysUntil(S.car.licenseExpiry);
  if (lic != null) {
    if (lic < 0) hit(35, 'Vehicle license EXPIRED: do not drive until renewed (insurance is void)');
    else if (lic <= 45) hit(8, `Vehicle license / annual test due ${rel(lic)}`, 'warn');
  }
  for (const [k, name] of [['insuranceMandatoryExpiry', 'Mandatory insurance'], ['insuranceComprehensiveExpiry', 'Comprehensive insurance']]) {
    const d = daysUntil(S.car[k]);
    if (d == null) { if (k === 'insuranceMandatoryExpiry') hit(3, 'Add your mandatory insurance expiry date (Car tab)', 'warn'); continue; }
    if (d < 0) hit(k === 'insuranceMandatoryExpiry' ? 35 : 10, `${name} expired ${rel(d)}`);
    else if (d <= 30) hit(5, `${name} renews ${rel(d)}`, 'warn');
  }
  const sev = { critical: 25, high: 12, medium: 5, low: 2 };
  const open = S.issues.filter(i => i.status !== 'fixed');
  for (const i of open) hit(sev[i.severity] || 3, `Open issue: ${i.title}`, i.severity === 'critical' || i.severity === 'high' ? 'bad' : 'warn');

  let overdue = 0, soon = 0, unknown = 0;
  for (const t of S.tasks) { const s = taskStatus(t).status; if (s === 'overdue') overdue++; else if (s === 'soon') soon++; else if (s === 'unknown') unknown++; }
  if (overdue) hit(Math.min(30, overdue * 6), `${overdue} service item${overdue > 1 ? 's' : ''} overdue`);
  if (soon) hit(Math.min(10, soon * 2), `${soon} service item${soon > 1 ? 's' : ''} due soon`, 'warn');
  if (unknown) hit(Math.min(12, Math.ceil(unknown / 2)), `${unknown} service item${unknown > 1 ? 's have' : ' has'} no history yet: log when it was last done`, 'warn');

  if (S.recalls && S.recalls.open && S.recalls.open.length) hit(15, `${S.recalls.open.length} open recall(s) for your plate: free fix at Nissan`);
  const lastCheck = S.checks[S.checks.length - 1];
  if (!lastCheck) hit(3, 'No walk-around check done yet (Check tab)', 'warn');
  else {
    const ago = -daysUntil(lastCheck.date);
    const fails = Object.values(lastCheck.results).filter(v => v === 'fail').length;
    if (fails) hit(fails * 5, `${fails} item(s) failed the last check`);
    if (ago > 45) hit(3, `Last walk-around check was ${rel(-ago)}`, 'warn');
  }
  const lastSoh = S.soh[S.soh.length - 1];
  if (lastSoh && lastSoh.soh) {
    if (lastSoh.soh < 65) hit(10, `Battery SOH is ${lastSoh.soh}%: noticeably reduced range`, 'warn');
  }
  const odoAge = -daysUntil(S.car.odoDate);
  if (odoAge > 30) hit(2, `Odometer last updated ${rel(-odoAge)}: tap the 🧭 button to update`, 'warn');

  score = Math.max(0, Math.min(100, Math.round(score)));
  const grade = score >= 85 ? ['Good shape', 'var(--ok)'] : score >= 65 ? ['Needs attention', 'var(--warn)'] : ['Action needed', 'var(--bad)'];
  return { score, reasons, grade };
}

/* ---------- modal ---------- */
function modal(title, bodyHtml, onOk, okText = 'Save') {
  const dlg = $('#modal');
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = bodyHtml;
  $('#modalOk').textContent = okText;
  $('#modalOk').hidden = !onOk;
  const form = $('#modalForm');
  form.onsubmit = e => {
    e.preventDefault();
    if (!e.submitter || e.submitter.value !== 'ok' || !onOk) { dlg.close(); return; }
    const fd = Object.fromEntries(new FormData(form).entries());
    if (onOk(fd) === false) return; // keep the dialog open
    dlg.close();
    save(); render();
  };
  dlg.showModal();
  const first = $('#modalBody input, #modalBody select, #modalBody textarea');
  if (first) first.focus();
}
const field = (name, label, value = '', type = 'text', extra = '') =>
  `<div><label for="f_${name}">${label}</label><input id="f_${name}" name="${name}" type="${type}" value="${esc(value)}" ${extra}></div>`;
const area = (name, label, value = '') =>
  `<div style="grid-column:1/-1"><label for="f_${name}">${label}</label><textarea id="f_${name}" name="${name}">${esc(value)}</textarea></div>`;
const select = (name, label, opts, value) =>
  `<div><label for="f_${name}">${label}</label><select id="f_${name}" name="${name}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;

/* ---------- actions ---------- */
function promptOdo() {
  modal('Update odometer', `<div class="form-grid">
    ${field('km', 'Odometer (km)', odo(), 'number', 'required min="0" inputmode="numeric"')}
    ${field('date', 'Date', today(), 'date', 'required')}
  </div><p class="muted small">Tip: update it every week or two so service reminders stay accurate.</p>`, fd => {
    if (+fd.km < odo() - 5 && !confirm('That is lower than the current reading. Save anyway?')) return false;
    setOdo(fd.km, fd.date); toast('Odometer updated');
  });
}

function markTaskDone(id) {
  const t = S.tasks.find(x => x.id === id);
  modal(`Done: ${t.name}`, `<div class="form-grid">
    ${field('date', 'Date done', today(), 'date', 'required')}
    ${field('km', 'Odometer at the time (km)', odo(), 'number', 'inputmode="numeric"')}
    ${field('cost', 'Cost (₪)', '', 'number', 'step="0.01" min="0"')}
    ${field('where', 'Where / who', '')}
    ${area('notes', 'Notes (parts, brand, what they found)')}
  </div>`, fd => {
    recordDone(t, fd.date, num(fd.km));
    S.log.push({ id: uid(), type: 'service', date: fd.date, km: num(fd.km), title: t.name, cost: +fd.cost || 0, where: fd.where, notes: fd.notes, taskId: t.id });
    touchOdo(num(fd.km), fd.date);
    toast('Logged ✔');
  });
}

function editTask(id) {
  const t = id ? S.tasks.find(x => x.id === id) : { name: '', cat: 'General', km: 0, months: 12, why: '', lastDate: '', lastKm: null };
  modal(id ? 'Edit service item' : 'New service item', `<div class="form-grid">
    <div style="grid-column:1/-1">${field('name', 'Name', t.name, 'text', 'required')}</div>
    ${field('cat', 'Category', t.cat)}
    ${field('km', 'Every … km (0 = not by km)', t.km, 'number', 'min="0"')}
    ${field('months', 'Every … months (0 = not by time)', t.months, 'number', 'min="0"')}
    ${field('lastDate', 'Last done (date)', t.lastDate, 'date')}
    ${field('lastKm', 'Last done (km)', t.lastKm ?? '', 'number', 'min="0"')}
    ${area('why', 'Notes / why', t.why)}
  </div>${id ? '<p><button type="button" class="btn danger small" id="delTask">Delete this item</button></p>' : ''}`, fd => {
    const o = { name: fd.name.trim(), cat: fd.cat.trim() || 'General', km: +fd.km || 0, months: +fd.months || 0, lastDate: fd.lastDate, lastKm: num(fd.lastKm), why: fd.why };
    if (!o.name) return false;
    if (id) Object.assign(t, o); else S.tasks.push({ id: uid(), ...o });
  });
  const del = $('#delTask');
  if (del) del.onclick = () => { if (confirm('Delete this service item?')) { S.tasks = S.tasks.filter(x => x.id !== id); save(); $('#modal').close(); render(); } };
}

function editIssue(id) {
  const i = id ? S.issues.find(x => x.id === id) : { title: '', desc: '', severity: 'medium', status: 'open', opened: today(), km: odo(), cost: '', where: '', fixNotes: '' };
  modal(id ? 'Edit issue' : 'Report a problem', `<div class="form-grid">
    <div style="grid-column:1/-1">${field('title', 'What\'s wrong?', i.title, 'text', 'required placeholder="e.g. Squeak from front left when braking"')}</div>
    ${select('severity', 'How bad?', [['low', 'Low: cosmetic / annoying'], ['medium', 'Medium: fix soon'], ['high', 'High: affects safety or driving'], ['critical', 'Critical: do not drive']], i.severity)}
    ${select('status', 'Status', [['open', 'Open'], ['inprogress', 'Booked / in progress'], ['fixed', 'Fixed']], i.status)}
    ${field('opened', 'Noticed on', i.opened, 'date')}
    ${field('km', 'Odometer (km)', i.km ?? '', 'number')}
    ${area('desc', 'Details (when does it happen? sounds? lights?)', i.desc)}
    ${field('where', 'Garage / who fixed it', i.where)}
    ${field('cost', 'Repair cost (₪)', i.cost, 'number', 'step="0.01" min="0"')}
    ${area('fixNotes', 'What was done', i.fixNotes)}
  </div>${id ? '<p><button type="button" class="btn danger small" id="delIssue">Delete issue</button></p>' : ''}`, fd => {
    const wasFixed = i.status === 'fixed';
    const o = { title: fd.title.trim(), desc: fd.desc, severity: fd.severity, status: fd.status, opened: fd.opened, km: num(fd.km), cost: fd.cost, where: fd.where, fixNotes: fd.fixNotes };
    if (!o.title) return false;
    if (o.status === 'fixed' && !wasFixed) o.closed = today();
    if (id) Object.assign(i, o); else S.issues.push({ id: uid(), ...o });
    const rec = id || S.issues[S.issues.length - 1].id;
    if (o.status === 'fixed' && !wasFixed) {
      S.log.push({ id: uid(), type: 'repair', date: today(), km: odo(), title: 'Fixed: ' + o.title, cost: +o.cost || 0, where: o.where, notes: o.fixNotes, issueId: rec });
      toast('Marked fixed and added to the log');
    }
  });
  const del = $('#delIssue');
  if (del) del.onclick = () => { if (confirm('Delete this issue?')) { S.issues = S.issues.filter(x => x.id !== id); save(); $('#modal').close(); render(); } };
}

function editLog(id, presetType = 'expense') {
  const l = id ? S.log.find(x => x.id === id) : { type: presetType, date: today(), km: odo(), title: '', cost: '', where: '', notes: '', kwh: '', chargeType: 'home' };
  const isCharge = l.type === 'charge';
  modal(id ? 'Edit entry' : (isCharge ? 'Log a charge' : 'Add log entry'), `<div class="form-grid">
    ${select('type', 'Type', [['service', 'Service'], ['repair', 'Repair'], ['charge', 'Charging'], ['expense', 'Expense (insurance, license, parking…)'], ['note', 'Note']], l.type)}
    ${field('date', 'Date', l.date, 'date', 'required')}
    <div style="grid-column:1/-1">${field('title', 'Title', l.title || (isCharge ? 'Charge' : ''), 'text', 'required')}</div>
    ${field('km', 'Odometer (km)', l.km ?? '', 'number')}
    ${field('cost', 'Cost (₪)', l.cost, 'number', 'step="0.01" min="0"')}
    ${field('kwh', 'kWh added (charging)', l.kwh ?? '', 'number', 'step="0.1" min="0"')}
    ${select('chargeType', 'Charger (charging)', [['home', 'Home'], ['ac', 'Public AC (Type 2)'], ['dc', 'Fast DC (CHAdeMO)'], ['', '-']], l.chargeType || '')}
    ${field('where', 'Where', l.where)}
    ${area('notes', 'Notes', l.notes)}
  </div>${id ? '<p><button type="button" class="btn danger small" id="delLog">Delete entry</button></p>' : ''}`, fd => {
    const o = { type: fd.type, date: fd.date, title: fd.title.trim(), km: num(fd.km), cost: +fd.cost || 0, kwh: num(fd.kwh), chargeType: fd.chargeType, where: fd.where, notes: fd.notes };
    if (!o.title) return false;
    if (id) Object.assign(l, o); else S.log.push({ id: uid(), ...o });
    touchOdo(o.km, o.date);
  });
  const del = $('#delLog');
  if (del) del.onclick = () => { if (confirm('Delete this entry?')) { S.log = S.log.filter(x => x.id !== id); save(); $('#modal').close(); render(); } };
}

function addSoh() {
  modal('Log battery health', `<div class="form-grid">
    ${field('date', 'Date', today(), 'date', 'required')}
    ${field('km', 'Odometer (km)', odo(), 'number')}
    ${field('soh', 'SOH % (from LeafSpy)', '', 'number', 'step="0.1" min="0" max="110"')}
    ${field('bars', 'Capacity bars on dash (0-12)', '', 'number', 'min="0" max="12"')}
    ${field('range', 'Range shown at 100% (km)', '', 'number', 'min="0"')}
    ${field('ahr', 'Ahr (LeafSpy, optional)', '', 'number', 'step="0.01"')}
    ${area('notes', 'Notes (temperature, conditions)')}
  </div><p class="muted small">Capacity bars are the small segments to the right of the battery gauge. 12 = like new. The first bar goes at about 85% SOH.</p>`, fd => {
    if (!fd.soh && !fd.bars && !fd.range) return false;
    S.soh.push({ id: uid(), date: fd.date, km: num(fd.km), soh: num(fd.soh), bars: num(fd.bars), range: num(fd.range), ahr: num(fd.ahr), notes: fd.notes });
    S.soh.sort((a, b) => a.date.localeCompare(b.date));
    const t = S.tasks.find(x => x.id === 'battery-soh');
    if (t && fd.soh) recordDone(t, fd.date, num(fd.km));
    touchOdo(num(fd.km), fd.date);
  });
}

/* ---------- government open data (data.gov.il) ---------- */
async function gov(resource, filters, extra = {}) {
  const res = await fetch(GOV.base, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resource_id: resource, filters, limit: 50, ...extra })
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  if (!j.success) throw new Error('Lookup failed');
  return j.result.records;
}
function plateNum() { return (S.car.plate || '').replace(/\D/g, ''); }

async function syncRegistry(btn) {
  const p = plateNum();
  if (!p) { toast('Add your plate number in the Car tab first'); return; }
  btn && (btn.disabled = true, btn.textContent = 'Checking…');
  try {
    const [reg] = await gov(GOV.registry, { mispar_rechev: +p });
    const [hist] = await gov(GOV.history, { mispar_rechev: +p }).catch(() => []);
    if (!reg) { toast('Plate not found in the registry'); return; }
    const changes = [];
    if (reg.tokef_dt && reg.tokef_dt.slice(0, 10) !== S.car.licenseExpiry) { S.car.licenseExpiry = reg.tokef_dt.slice(0, 10); changes.push('license expiry'); }
    if (reg.mivchan_acharon_dt && reg.mivchan_acharon_dt.slice(0, 10) !== S.car.lastTest) { S.car.lastTest = reg.mivchan_acharon_dt.slice(0, 10); changes.push('last test date'); }
    if (hist && hist.kilometer_test_aharon && hist.kilometer_test_aharon > odo()) { setOdo(hist.kilometer_test_aharon, S.car.lastTest, 'From registry (last test)'); changes.push('odometer'); }
    S.car.registry = { checked: today(), model: reg.degem_nm, trim: reg.ramat_gimur, name: reg.kinuy_mishari, maker: reg.tozeret_nm, year: reg.shnat_yitzur, ownership: reg.baalut, color: reg.tzeva_rechev };
    save(); render();
    toast(changes.length ? 'Updated: ' + changes.join(', ') : 'Registry checked: everything matches');
  } catch (e) { toast('Could not reach data.gov.il: ' + e.message); }
  finally { btn && (btn.disabled = false, btn.textContent = 'Sync from registry'); }
}

async function checkRecalls(btn) {
  btn && (btn.disabled = true, btn.textContent = 'Checking…');
  try {
    const p = plateNum();
    const open = p ? await gov(GOV.openRecalls, { MISPAR_RECHEV: +p }) : null;
    const all = await gov(GOV.makerRecalls, { TOZAR_TEUR: 'NISSAN' }, { q: 'LEAF', sort: 'SHNAT_RECALL desc' });
    const built = DEFAULT_CAR.onRoad + '-01';
    const model = all.filter(r => /LEAF/i.test(r.DEGEM)).map(r => ({
      ...r, applies: (!r.BUILD_BEGIN_A || r.BUILD_BEGIN_A <= built) && (!r.BUILD_END_A || r.BUILD_END_A >= '2019-01-01') && /ZE1|LEAF$/i.test(r.DEGEM.trim())
    }));
    S.recalls = { checked: new Date().toISOString(), plateChecked: !!p, open: open || [], model };
    save(); render();
    toast(open && open.length ? `${open.length} open recall(s) for your plate!` : (p ? 'No open recalls for your plate 👍' : 'Model recalls loaded. Add your plate for a personal check.'));
  } catch (e) { toast('Could not reach data.gov.il: ' + e.message); }
  finally { btn && (btn.disabled = false, btn.textContent = 'Check recalls'); }
}

/* ---------- views ---------- */
let VIEW = location.hash.slice(1) || 'home';
const filters = { maint: 'all', issues: 'active', log: 'all' };

const views = {
  home() {
    const h = health();
    const lic = daysUntil(S.car.licenseExpiry);
    const ins = daysUntil(S.car.insuranceMandatoryExpiry);
    const tasks = S.tasks.map(t => ({ t, s: taskStatus(t) })).filter(x => x.s.status !== 'ok')
      .sort((a, b) => STATUS_ORDER[a.s.status] - STATUS_ORDER[b.s.status]).slice(0, 6);
    const openIssues = S.issues.filter(i => i.status !== 'fixed');
    const yearAgo = new Date(Date.now() - 365 * DAY).toISOString().slice(0, 10);
    const spent = S.log.filter(l => l.date >= yearAgo).reduce((a, l) => a + (+l.cost || 0), 0);
    const no = S.newOwner; const noDone = NEW_OWNER_ITEMS.filter(i => no[i.id]).length;
    const lastSoh = S.soh[S.soh.length - 1];
    return `
    <section class="card">
      <div class="health">
        <div class="ring" style="--p:${h.score};--c:${h.grade[1]}"><div><div><b>${h.score}</b><small>health</small></div></div></div>
        <div style="flex:1;min-width:220px">
          <h2 style="color:${h.grade[1]}">${h.grade[0]}</h2>
          ${h.reasons.length ? `<ul class="reasons">${h.reasons.slice(0, 7).map(r => `<li class="${r.level === 'bad' ? '' : 'muted'}">${r.level === 'bad' ? '🔴' : '🟡'} ${esc(r.why)}</li>`).join('')}</ul>` : '<p>Everything is up to date. Nice! 🚗✨</p>'}
        </div>
      </div>
    </section>

    <section class="stats" style="margin-bottom:1rem">
      <div class="stat"><div class="label">Odometer</div><div class="value">${fmtKm(odo())}</div><div class="sub">updated ${rel(daysUntil(S.car.odoDate))}</div></div>
      <div class="stat"><div class="label">License / annual test</div><div class="value" style="color:${lic != null && lic < 45 ? 'var(--warn)' : 'inherit'}">${fmtDate(S.car.licenseExpiry)}</div><div class="sub">${lic == null ? 'add date' : (lic < 0 ? 'EXPIRED' : rel(lic))}</div></div>
      <div class="stat"><div class="label">Mandatory insurance</div><div class="value">${S.car.insuranceMandatoryExpiry ? fmtDate(S.car.insuranceMandatoryExpiry) : '-'}</div><div class="sub">${ins == null ? '<a href="#settings">add date</a>' : (ins < 0 ? 'EXPIRED' : rel(ins))}</div></div>
      <div class="stat"><div class="label">Battery health</div><div class="value">${lastSoh && lastSoh.soh ? lastSoh.soh + '%' : (lastSoh && lastSoh.bars != null ? lastSoh.bars + '/12 bars' : '-')}</div><div class="sub">${lastSoh ? 'read ' + rel(daysUntil(lastSoh.date)) : '<a href="#battery">log a reading</a>'}</div></div>
      <div class="stat"><div class="label">Spent, last 12 months</div><div class="value">${fmtMoney(spent)}</div><div class="sub">${S.log.filter(l => l.date >= yearAgo).length} log entries</div></div>
    </section>

    <div class="grid two">
      <section class="card">
        <div class="card-head"><h3>🔧 Service to do</h3><a href="#maint" class="small">All service →</a></div>
        ${tasks.length ? `<div class="list">${tasks.map(({ t, s }) => `
          <div class="item ${s.status}"><div class="main"><div class="title">${esc(t.name)}</div><div class="meta"><span class="pill ${s.status}">${s.status === 'unknown' ? 'no history' : s.status}</span> ${esc(s.label)}</div></div>
          <div class="actions"><button class="btn small" data-done="${t.id}">Done</button></div></div>`).join('')}</div>` : '<div class="empty">All service items are up to date ✔</div>'}
      </section>
      <section class="card">
        <div class="card-head"><h3>🩹 Open problems</h3><button class="btn small primary" data-act="newIssue">+ Report problem</button></div>
        ${openIssues.length ? `<div class="list">${openIssues.map(i => `
          <div class="item ${i.severity}"><div class="main"><div class="title">${esc(i.title)}</div><div class="meta"><span class="pill ${i.severity}">${i.severity}</span> <span class="pill ${i.status}">${i.status === 'inprogress' ? 'in progress' : i.status}</span> · ${fmtDate(i.opened)}</div></div>
          <div class="actions"><button class="btn small" data-issue="${i.id}">Open</button></div></div>`).join('')}</div>` : '<div class="empty">No known problems 👍</div>'}
      </section>
    </div>

    ${noDone < NEW_OWNER_ITEMS.length ? `
    <section class="card" style="margin-top:1rem">
      <div class="card-head"><h3>🆕 New-owner checklist</h3><span class="muted small">${noDone}/${NEW_OWNER_ITEMS.length} done</span></div>
      <div class="bar" style="margin-bottom:.5rem"><i style="width:${noDone / NEW_OWNER_ITEMS.length * 100}%"></i></div>
      ${NEW_OWNER_ITEMS.map(i => `<label class="todo ${no[i.id] ? 'done' : ''}"><input type="checkbox" data-no="${i.id}" ${no[i.id] ? 'checked' : ''}><span>${esc(i.text)}</span></label>`).join('')}
    </section>` : ''}

    <section class="card" style="margin-top:1rem">
      <div class="card-head"><h3>Quick actions</h3></div>
      <div class="btn-row">
        <button class="btn" data-act="odo">🧭 Update km</button>
        <button class="btn" data-act="newIssue">🩹 Report problem</button>
        <button class="btn" data-go="check">✅ Walk-around check</button>
        <button class="btn" data-act="charge">🔌 Log charge</button>
        <button class="btn" data-act="soh">🔋 Battery reading</button>
        <button class="btn" data-act="expense">💸 Add expense</button>
      </div>
    </section>`;
  },

  maint() {
    const rows = S.tasks.map(t => ({ t, s: taskStatus(t) }))
      .filter(x => filters.maint === 'all' || x.s.status === filters.maint)
      .sort((a, b) => STATUS_ORDER[a.s.status] - STATUS_ORDER[b.s.status] || a.t.cat.localeCompare(b.t.cat));
    const counts = { overdue: 0, soon: 0, unknown: 0, ok: 0 };
    S.tasks.forEach(t => counts[taskStatus(t).status]++);
    return `
    <section class="card">
      <div class="card-head"><h2>🔧 Service schedule</h2><button class="btn primary small" data-act="newTask">+ Add item</button></div>
      <p class="muted small">Typical intervals for a 2019 Leaf in a hot climate. Check them against your Nissan service book and edit any item. Tap <b>Done</b> when something is serviced; it's logged and the next due date is calculated from your odometer.</p>
      <div class="filters" data-filter="maint">
        ${[['all', 'All ' + S.tasks.length], ['overdue', 'Overdue ' + counts.overdue], ['soon', 'Soon ' + counts.soon], ['unknown', 'No history ' + counts.unknown], ['ok', 'OK ' + counts.ok]]
          .map(([k, t]) => `<button data-f="${k}" class="${filters.maint === k ? 'active' : ''}">${t}</button>`).join('')}
      </div>
      <div class="list">${rows.map(({ t, s }) => `
        <div class="item ${s.status}">
          <div class="main">
            <div class="title">${esc(t.name)} <span class="pill ${s.status}">${s.status === 'unknown' ? 'no history' : s.status}</span></div>
            <div class="meta">${esc(t.cat)} · every ${[t.km ? fmtKm(t.km) : '', t.months ? t.months + ' mo' : ''].filter(Boolean).join(' / ') || '-'}
              ${t.lastDate || t.lastKm ? ` · last: ${fmtDate(t.lastDate)}${t.lastKm ? ' @ ' + fmtKm(t.lastKm) : ''}` : ''}</div>
            ${s.label && s.status !== 'unknown' ? `<div class="meta"><b>${esc(s.label)}</b></div>` : ''}
            ${t.why ? `<div class="meta">${esc(t.why)}</div>` : ''}
          </div>
          <div class="actions"><button class="btn small primary" data-done="${t.id}">Done</button><button class="btn small" data-task="${t.id}">Edit</button></div>
        </div>`).join('') || '<div class="empty">Nothing here.</div>'}
      </div>
    </section>`;
  },

  issues() {
    const f = filters.issues;
    const list = S.issues.filter(i => f === 'all' || (f === 'active' ? i.status !== 'fixed' : i.status === f))
      .sort((a, b) => ({ critical: 0, high: 1, medium: 2, low: 3 }[a.severity] - { critical: 0, high: 1, medium: 2, low: 3 }[b.severity]) || (b.opened || '').localeCompare(a.opened || ''));
    const fixedCost = S.issues.filter(i => i.status === 'fixed').reduce((a, i) => a + (+i.cost || 0), 0);
    return `
    <section class="card">
      <div class="card-head"><h2>🩹 Problems & fixes</h2><button class="btn primary" data-act="newIssue">+ Report problem</button></div>
      <p class="muted small">Write down anything odd: noises, lights, rattles, scratches. Track it until it's fixed. Not sure what it is? Look at <a href="#info">Info → Symptoms</a>.</p>
      <div class="filters" data-filter="issues">
        ${[['active', 'Active'], ['open', 'Open'], ['inprogress', 'In progress'], ['fixed', 'Fixed'], ['all', 'All']].map(([k, t]) => `<button data-f="${k}" class="${f === k ? 'active' : ''}">${t}</button>`).join('')}
      </div>
      <div class="list">${list.map(i => `
        <div class="item ${i.status === 'fixed' ? 'fixed' : i.severity}">
          <div class="main">
            <div class="title">${esc(i.title)}</div>
            <div class="meta"><span class="pill ${i.severity}">${i.severity}</span> <span class="pill ${i.status}">${i.status === 'inprogress' ? 'in progress' : i.status}</span> · noticed ${fmtDate(i.opened)}${i.km ? ' @ ' + fmtKm(i.km) : ''}${i.closed ? ' · fixed ' + fmtDate(i.closed) : ''}${i.cost ? ' · ' + fmtMoney(i.cost) : ''}</div>
            ${i.desc ? `<div class="meta" dir="auto">${esc(i.desc)}</div>` : ''}
            ${i.fixNotes ? `<div class="meta" dir="auto">🔧 ${esc(i.fixNotes)}${i.where ? ' (' + esc(i.where) + ')' : ''}</div>` : ''}
          </div>
          <div class="actions">
            ${i.status !== 'fixed' ? `<button class="btn small primary" data-fix="${i.id}">Fixed</button>` : ''}
            <button class="btn small" data-issue="${i.id}">Edit</button>
          </div>
        </div>`).join('') || '<div class="empty">Nothing here. 👍</div>'}
      </div>
      ${fixedCost ? `<p class="muted small" style="margin-top:.8rem">Total spent on repairs: <b>${fmtMoney(fixedCost)}</b></p>` : ''}
    </section>`;
  },

  check() {
    const d = S.lastCheckDraft || {};
    const groups = [...new Set(CHECK_ITEMS.map(c => c.group))];
    const done = Object.keys(d).length;
    const prev = S.checks.slice(-5).reverse();
    return `
    <section class="card">
      <div class="card-head"><h2>✅ Walk-around check</h2><span class="muted small">${done}/${CHECK_ITEMS.length} answered</span></div>
      <p class="muted small">Takes about 5 minutes. Do it monthly and before long trips. Anything marked ✖ can be turned into a problem to track.</p>
      ${groups.map(g => `<h3 style="margin-top:.8rem">${esc(g)}</h3>${CHECK_ITEMS.filter(c => c.group === g).map(c => `
        <div class="check-row"><span>${esc(c.text)}</span>
          <span class="tri" data-check="${c.id}">
            <button class="${d[c.id] === 'ok' ? 'sel-ok' : ''}" data-v="ok" title="OK">✔</button>
            <button class="${d[c.id] === 'attn' ? 'sel-attn' : ''}" data-v="attn" title="Keep an eye on it">!</button>
            <button class="${d[c.id] === 'fail' ? 'sel-fail' : ''}" data-v="fail" title="Problem">✖</button>
          </span></div>`).join('')}`).join('')}
      <label for="checkNotes">Notes</label><textarea id="checkNotes">${esc(S.checkNotes || '')}</textarea>
      <div class="btn-row" style="margin-top:.8rem">
        <button class="btn primary" data-act="saveCheck">Save check</button>
        <button class="btn" data-act="allOk">Mark rest as OK</button>
        <button class="btn ghost" data-act="clearCheck">Clear</button>
      </div>
    </section>
    <section class="card">
      <h3>Past checks</h3>
      ${prev.length ? `<div class="list">${prev.map(c => {
        const v = Object.values(c.results); const f = v.filter(x => x === 'fail').length, a = v.filter(x => x === 'attn').length;
        const bad = CHECK_ITEMS.filter(i => c.results[i.id] === 'fail' || c.results[i.id] === 'attn').map(i => (c.results[i.id] === 'fail' ? '✖ ' : '! ') + i.text);
        return `<div class="item ${f ? 'overdue' : a ? 'soon' : 'ok'}"><div class="main"><div class="title">${fmtDate(c.date)} · ${fmtKm(c.km)}</div>
          <div class="meta">${v.length} checked · ${f} problems · ${a} to watch</div>${bad.length ? `<div class="meta">${bad.map(esc).join('<br>')}</div>` : ''}${c.notes ? `<div class="meta" dir="auto">${esc(c.notes)}</div>` : ''}</div></div>`;
      }).join('')}</div>` : '<div class="empty">No checks saved yet.</div>'}
    </section>`;
  },

  battery() {
    const charges = S.log.filter(l => l.type === 'charge');
    const kwh = charges.reduce((a, c) => a + (+c.kwh || 0), 0);
    const cost = charges.reduce((a, c) => a + (+c.cost || 0), 0);
    const byType = { home: 0, ac: 0, dc: 0 };
    charges.forEach(c => { if (byType[c.chargeType] != null) byType[c.chargeType]++; });
    const dcShare = charges.length ? Math.round(byType.dc / charges.length * 100) : 0;
    const last = S.soh[S.soh.length - 1];
    return `
    <div class="grid two">
      <section class="card">
        <div class="card-head"><h2>🔋 Battery health</h2><button class="btn primary small" data-act="soh">+ Reading</button></div>
        ${last ? `<div class="stats"><div class="stat"><div class="label">Latest SOH</div><div class="value">${last.soh ?? '-'}${last.soh ? '%' : ''}</div><div class="sub">${fmtDate(last.date)}</div></div>
          <div class="stat"><div class="label">Capacity bars</div><div class="value">${last.bars ?? '-'}${last.bars != null ? '/12' : ''}</div></div>
          <div class="stat"><div class="label">Range at 100%</div><div class="value">${last.range ? last.range + ' km' : '-'}</div><div class="sub">new: ~270 km WLTP</div></div></div>` : ''}
        ${sohChart()}
        ${S.soh.length ? `<div class="table-wrap"><table><tr><th>Date</th><th>km</th><th>SOH</th><th>Bars</th><th>Range</th><th></th></tr>
          ${S.soh.slice().reverse().map(s => `<tr><td>${fmtDate(s.date)}</td><td>${fmtKm(s.km)}</td><td>${s.soh ?? '-'}</td><td>${s.bars ?? '-'}</td><td>${s.range ?? '-'}</td><td><button class="btn small ghost" data-delsoh="${s.id}">✕</button></td></tr>`).join('')}</table></div>`
          : `<div class="empty">No readings yet.<br><span class="small">Best: buy a cheap OBD2 Bluetooth dongle (ELM327 / OBDLink) and the <b>LeafSpy</b> app to read the exact SOH. Free alternative: count the capacity bars on the dash.</span></div>`}
      </section>
      <section class="card">
        <div class="card-head"><h2>🔌 Charging</h2><button class="btn primary small" data-act="charge">+ Charge</button></div>
        <div class="stats">
          <div class="stat"><div class="label">Energy logged</div><div class="value">${Math.round(kwh)} kWh</div><div class="sub">${charges.length} sessions</div></div>
          <div class="stat"><div class="label">Total cost</div><div class="value">${fmtMoney(cost)}</div><div class="sub">${kwh ? fmtMoney(cost / kwh) + '/kWh avg' : ''}</div></div>
          <div class="stat"><div class="label">Fast-charge share</div><div class="value" style="color:${dcShare > 50 ? 'var(--warn)' : 'inherit'}">${dcShare}%</div><div class="sub">${dcShare > 50 ? 'try to use AC more' : 'good for the battery'}</div></div>
        </div>
        ${charges.length ? `<div class="list" style="margin-top:.8rem">${charges.slice(-6).reverse().map(c => `
          <div class="item"><div class="main"><div class="title">${fmtDate(c.date)} · ${c.kwh ? c.kwh + ' kWh' : ''} ${c.chargeType ? '<span class="pill info">' + ({ home: 'home', ac: 'AC', dc: 'DC' }[c.chargeType]) + '</span>' : ''}</div>
          <div class="meta">${esc(c.where || '')} ${c.cost ? fmtMoney(c.cost) : ''}</div></div><div class="actions"><button class="btn small" data-log="${c.id}">Edit</button></div></div>`).join('')}</div>` : ''}
      </section>
    </div>
    <section class="card" style="margin-top:1rem">
      <h3>Keep the battery healthy</h3>
      <p class="muted small">Your Leaf's 40 kWh battery is air-cooled (no liquid cooling), so heat matters more than on most EVs, especially in Israeli summers.</p>
      <ul>${BATTERY_TIPS.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
    </section>`;
  },

  log() {
    const f = filters.log;
    const list = S.log.filter(l => f === 'all' || l.type === f).sort((a, b) => b.date.localeCompare(a.date));
    const total = list.reduce((a, l) => a + (+l.cost || 0), 0);
    const byYear = {};
    S.log.forEach(l => { const y = (l.date || '').slice(0, 4); byYear[y] = (byYear[y] || 0) + (+l.cost || 0); });
    const icon = { service: '🔧', repair: '🩹', charge: '🔌', expense: '💸', note: '📝' };
    return `
    <section class="card">
      <div class="card-head"><h2>📒 History & expenses</h2><button class="btn primary" data-act="expense">+ Add entry</button></div>
      <div class="filters" data-filter="log">
        ${[['all', 'All'], ['service', 'Service'], ['repair', 'Repairs'], ['charge', 'Charging'], ['expense', 'Expenses'], ['note', 'Notes']].map(([k, t]) => `<button data-f="${k}" class="${f === k ? 'active' : ''}">${t}</button>`).join('')}
      </div>
      <p class="small">Total shown: <b>${fmtMoney(total)}</b> ${Object.keys(byYear).length ? '· ' + Object.entries(byYear).sort().reverse().map(([y, v]) => `${y}: ${fmtMoney(v)}`).join(' · ') : ''}</p>
      <div class="list">${list.map(l => `
        <div class="item"><div class="main">
          <div class="title">${icon[l.type] || ''} ${esc(l.title)}</div>
          <div class="meta">${fmtDate(l.date)}${l.km ? ' · ' + fmtKm(l.km) : ''}${l.cost ? ' · <b>' + fmtMoney(l.cost) + '</b>' : ''}${l.kwh ? ' · ' + l.kwh + ' kWh' : ''}${l.where ? ' · ' + esc(l.where) : ''}</div>
          ${l.notes ? `<div class="meta" dir="auto">${esc(l.notes)}</div>` : ''}
        </div><div class="actions"><button class="btn small" data-log="${l.id}">Edit</button></div></div>`).join('') || '<div class="empty">Nothing logged yet. Service done, repairs, insurance, license fee, parking: put it all here.</div>'}
      </div>
    </section>
    <section class="card">
      <h3>Odometer history</h3>
      <div class="table-wrap"><table><tr><th>Date</th><th>km</th><th>Note</th></tr>
      ${S.odoLog.slice().reverse().slice(0, 15).map(o => `<tr><td>${fmtDate(o.date)}</td><td>${fmtKm(o.km)}</td><td class="muted">${esc(o.note || '')}</td></tr>`).join('')}</table></div>
      <p class="muted small">Average: about ${Math.round(kmPerDay() * 365).toLocaleString()} km/year</p>
    </section>`;
  },

  model() {
    return `<section class="card m3d-card"><div class="card-head"><h2>🧩 Your car in 3D</h2><span class="muted small">Schematic model, roughly to scale</span></div>
      <div id="model3d"><div class="empty">Loading the 3D model…</div></div></section>`;
  },

  info() {
    const r = S.recalls;
    return `
    <section class="card">
      <div class="card-head"><h2>🧩 How it all works</h2><button class="btn primary small" data-go="model">Open 3D model →</button></div>
      <p class="muted small">Explore the battery, motor, brakes, suspension and more in an interactive 3D model. Tap any part to learn what it does and what to look after.</p>
    </section>` + `
    <section class="card">
      <div class="card-head"><h2>🚨 Recalls</h2><button class="btn primary small" data-act="recalls">Check recalls</button></div>
      <p class="muted small">Live from the Israeli Ministry of Transport open data. ${plateNum() ? 'Checks your plate for recalls that have not been done yet.' : 'Add your plate in the <a href="#settings">Car tab</a> to check your car specifically.'} Recall repairs are free at Nissan (Carasso, *6020).</p>
      ${r ? `
        <p class="small">Last checked ${fmtDate(r.checked.slice(0, 10))}.</p>
        ${r.plateChecked ? (r.open.length ? `<div class="list">${r.open.map(o => `<div class="item overdue"><div class="main"><div class="title">⚠️ Open recall #${esc(o.RECALL_ID)}: ${esc(o.SUG_TAKALA)}</div><div class="meta rtl" dir="rtl">${esc(o.TEUR_TAKALA)}</div><div class="meta">Opened ${fmtDate((o.TAARICH_PTICHA || '').slice(0, 10))}</div></div></div>`).join('')}</div>`
          : '<div class="item ok"><div class="main"><div class="title">✔ No open recalls for your plate</div></div></div>') : ''}
        <details style="margin-top:.7rem"><summary>All Nissan Leaf recalls in Israel (${r.model.length})</summary>
          ${r.model.map(m => `<div class="item ${m.applies ? 'soon' : ''}" style="margin:.5rem 0"><div class="main">
            <div class="title">${esc(m.DEGEM)} · ${esc(m.SHNAT_RECALL)} ${m.applies ? '<span class="pill soon">likely applies to a 2019 ZE1</span>' : ''}</div>
            <div class="meta rtl" dir="rtl">${esc(m.TEUR_TAKALA)}<br>תיקון: ${esc(m.OFEN_TIKUN)}</div>
            <div class="meta">Built ${esc(m.BUILD_BEGIN_A || '?')} → ${esc(m.BUILD_END_A || '?')} · recall #${esc(m.RECALL_ID)}</div></div></div>`).join('')}
        </details>` : '<div class="empty">Tap "Check recalls" to look them up.</div>'}
    </section>

    <section class="card">
      <h2>🚦 Warning lights</h2>
      <p class="muted small">🔴 red = stop safely now · 🟡 amber = get it checked soon · 🟢 green = information</p>
      <div class="grid two">${WARNING_LIGHTS.map(w => `<div class="light-tile"><div class="light-icon ${w.color}">${esc(w.icon)}</div><div><b>${esc(w.name)}</b><div class="small">${esc(w.meaning)}</div><div class="small muted">→ ${esc(w.action)}</div></div></div>`).join('')}</div>
      <p class="muted small" style="margin-top:.6rem">Icons are simplified. Your owner's manual has the exact symbols.</p>
    </section>

    <section class="card">
      <h2>🩺 Symptoms: what could it be?</h2>
      ${SYMPTOMS.map(s => `<details><summary>${esc(s.q)}</summary><p>${esc(s.a)}</p><button class="btn small" data-symptom="${esc(s.q)}">Track this as a problem</button></details>`).join('')}
    </section>

    <div class="grid two">
      <section class="card">
        <h2>📋 Your car</h2>
        <div class="table-wrap"><table>${SPECS.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</table></div>
        <p class="muted small">From your vehicle license, plus general Leaf ZE1 specs.</p>
      </section>
      <section class="card">
        <h2>🇮🇱 Paperwork in Israel</h2>
        ${IL_INFO.map(i => `<p><b>${esc(i.title)}.</b> ${esc(i.text)}</p>`).join('')}
        <p class="small"><a href="https://www.gov.il/he/service/annual-vehicle-license-fee" target="_blank" rel="noopener">Pay the annual license fee (gov.il)</a> · <a href="https://www.gov.il/he/service/vehicle_information" target="_blank" rel="noopener">Vehicle info (gov.il)</a></p>
      </section>
    </div>`;
  },

  settings() {
    const c = S.car;
    const reg = c.registry;
    return `
    <section class="card">
      <h2>🚗 Car details</h2>
      <p class="muted small">Saved only in this browser. Your plate is used only when you tap a registry or recall lookup, which asks data.gov.il directly.</p>
      <form id="carForm" class="form-grid">
        ${field('nickname', 'Nickname', c.nickname)}
        ${field('plate', 'License plate (מספר רכב)', c.plate, 'text', 'inputmode="numeric" placeholder="e.g. 12-345-67"')}
        ${field('vin', 'VIN / chassis number', c.vin)}
        ${field('color', 'Color', c.color)}
        ${field('licenseExpiry', 'Vehicle license valid until', c.licenseExpiry, 'date')}
        ${field('lastTest', 'Last annual test', c.lastTest, 'date')}
        ${field('insuranceMandatoryExpiry', 'Mandatory insurance (חובה) until', c.insuranceMandatoryExpiry, 'date')}
        ${field('insuranceComprehensiveExpiry', 'Comprehensive insurance (מקיף) until', c.insuranceComprehensiveExpiry, 'date')}
        ${field('ownedSince', 'Owned since', c.ownedSince, 'date')}
        ${field('purchaseKm', 'Odometer at purchase', c.purchaseKm, 'number')}
        ${area('notes', 'Notes', c.notes)}
        <div style="grid-column:1/-1" class="btn-row"><button class="btn primary" type="submit">Save car details</button>
        <button class="btn" type="button" data-act="sync">Sync from registry</button></div>
      </form>
      ${reg ? `<p class="small muted" dir="auto">Registry (${fmtDate(reg.checked)}): ${esc(reg.maker)} ${esc(reg.name)} ${esc(reg.model)} ${esc(reg.trim)} · ${esc(reg.year)} · ${esc(reg.color)} · ${esc(reg.ownership)}</p>` : ''}
    </section>
    <section class="card">
      <h2>💾 Backup</h2>
      <p class="muted small">Your data lives only in this browser. Export a backup now and then, and use Import to move it to your phone or another computer.</p>
      <div class="btn-row">
        <button class="btn" data-act="export">⬇ Export backup (.json)</button>
        <label class="btn" style="margin:0;color:var(--text)">⬆ Import backup<input type="file" id="importFile" accept=".json,application/json" hidden></label>
        <button class="btn" data-act="csv">⬇ Export log (.csv)</button>
        <button class="btn danger" data-act="reset">Reset everything</button>
      </div>
    </section>`;
  }
};

function sohChart() {
  const pts = S.soh.filter(s => s.soh);
  if (pts.length < 2) return '';
  const W = 600, H = 180, P = 28;
  const xs = pts.map(p => parseDate(p.date).getTime()), ys = pts.map(p => p.soh);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.floor(Math.min(...ys) - 3), y1 = Math.ceil(Math.max(...ys) + 3);
  const X = t => P + (t - x0) / ((x1 - x0) || 1) * (W - 2 * P), Y = v => H - P - (v - y0) / ((y1 - y0) || 1) * (H - 2 * P);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ' ' + Y(p.soh).toFixed(1)).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Battery SOH over time">
    <line x1="${P}" y1="${H - P}" x2="${W - P}" y2="${H - P}" stroke="var(--line)"/>
    <text x="4" y="${Y(y1) + 4}" fill="var(--muted)" font-size="11">${y1}%</text><text x="4" y="${Y(y0) + 4}" fill="var(--muted)" font-size="11">${y0}%</text>
    <path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>
    ${pts.map((p, i) => `<circle cx="${X(xs[i])}" cy="${Y(p.soh)}" r="4" fill="var(--accent)"><title>${fmtDate(p.date)}: ${p.soh}%</title></circle>`).join('')}
  </svg>`;
}

/* ---------- render & events ---------- */
let model3d = null, model3dLoading = false;
function taskInfoFor(id) {
  const t = S.tasks.find(x => x.id === id);
  return t ? { id, name: t.name, ...taskStatus(t) } : null;
}
function mountModel() {
  const el = $('#model3d');
  if (!el || model3d || model3dLoading) return;
  model3dLoading = true;
  import('./model3d.js?v=12').then(m => {
    model3dLoading = false;
    if (VIEW !== 'model' || !$('#model3d')) return;
    model3d = m.mount($('#model3d'), {
      taskInfo: taskInfoFor,
      onTaskDone: markTaskDone,
      onReport: name => { editIssue(); $('#f_title').value = name + ': '; $('#f_title').focus(); }
    });
  }).catch(err => {
    model3dLoading = false;
    console.error(err);
    const e = $('#model3d');
    if (e) e.innerHTML = '<div class="empty">Could not load the 3D engine. It needs an internet connection the first time you open it.</div>';
  });
}

function render() {
  if (!views[VIEW]) VIEW = 'home';
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === VIEW));
  if (VIEW === 'model' && model3d && $('#model3d')) {
    // keep the live 3D scene; just refresh the info panel
    model3d.refresh();
  } else {
    if (model3d) { model3d.dispose(); model3d = null; }
    $('#view').innerHTML = views[VIEW]();
    if (VIEW === 'model') mountModel();
  }
  $('#carTitle').textContent = S.car.nickname || 'Car Care';
  $('#carSub').textContent = `${S.car.year} ${S.car.make} ${S.car.model} ${S.car.trim || ''}`.trim();
  $('#odoTop').textContent = fmtKm(odo());
  const f = $('#carForm');
  if (f) f.onsubmit = e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(f).entries());
    Object.assign(S.car, fd, { purchaseKm: num(fd.purchaseKm) });
    save(); render(); toast('Saved');
  };
  const imp = $('#importFile');
  if (imp) imp.onchange = async () => {
    const file = imp.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.car || !Array.isArray(data.tasks)) throw new Error('Not a Car Care backup');
      if (!confirm('Replace all current data with this backup?')) return;
      localStorage.setItem(STORE_KEY, JSON.stringify(data)); S = load(); render(); toast('Backup restored');
    } catch (e) { alert('Import failed: ' + e.message); }
  };
}

function go(v) { VIEW = v; if (location.hash.slice(1) !== v) history.replaceState(null, '', '#' + v); render(); window.scrollTo(0, 0); }

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const ACTIONS = {
  odo: promptOdo,
  newIssue: () => editIssue(),
  newTask: () => editTask(),
  charge: () => editLog(null, 'charge'),
  expense: () => editLog(null, 'expense'),
  soh: addSoh,
  recalls: b => checkRecalls(b),
  sync: b => syncRegistry(b),
  saveCheck() {
    const d = S.lastCheckDraft || {};
    if (!Object.keys(d).length) { toast('Answer at least one item first'); return; }
    S.checks.push({ id: uid(), date: today(), km: odo(), results: { ...d }, notes: $('#checkNotes').value });
    const fails = CHECK_ITEMS.filter(c => d[c.id] === 'fail');
    S.lastCheckDraft = {}; S.checkNotes = '';
    save(); render();
    if (fails.length && confirm(`${fails.length} item(s) failed. Add them to your problem list?`)) {
      fails.forEach(c => S.issues.push({ id: uid(), title: 'Check failed: ' + c.text, desc: '', severity: 'medium', status: 'open', opened: today(), km: odo() }));
      save(); go('issues');
    } else toast('Check saved');
  },
  allOk() { CHECK_ITEMS.forEach(c => { if (!S.lastCheckDraft[c.id]) S.lastCheckDraft[c.id] = 'ok'; }); save(); render(); },
  clearCheck() { S.lastCheckDraft = {}; save(); render(); },
  export() { download(`car-care-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json'); },
  csv() {
    const rows = [['date', 'type', 'title', 'km', 'cost_ils', 'kwh', 'where', 'notes']]
      .concat(S.log.slice().sort((a, b) => a.date.localeCompare(b.date)).map(l => [l.date, l.type, l.title, l.km ?? '', l.cost ?? '', l.kwh ?? '', l.where ?? '', l.notes ?? '']));
    download(`car-log-${today()}.csv`, '\ufeff' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  },
  reset() {
    if (confirm('Delete ALL data in this browser and start over? Export a backup first if you want to keep it.') && confirm('Really delete everything?')) {
      localStorage.removeItem(STORE_KEY); S = load(); go('home'); toast('Reset done');
    }
  }
};

document.addEventListener('click', e => {
  const b = e.target.closest('button, a[href^="#"]');
  if (!b) return;
  const ds = b.dataset;
  if (b.tagName === 'A') { const v = b.getAttribute('href').slice(1); if (views[v]) { e.preventDefault(); go(v); } return; }
  if (ds.view) return go(ds.view);
  if (ds.go) return go(ds.go);
  if (ds.act && ACTIONS[ds.act]) return ACTIONS[ds.act](b);
  if (ds.done) return markTaskDone(ds.done);
  if (ds.task) return editTask(ds.task);
  if (ds.issue) return editIssue(ds.issue);
  if (ds.fix) { const i = S.issues.find(x => x.id === ds.fix); editIssue(i.id); const s = $('#f_status'); if (s) s.value = 'fixed'; return; }
  if (ds.log) return editLog(ds.log);
  if (ds.delsoh) { if (confirm('Delete this reading?')) { S.soh = S.soh.filter(s => s.id !== ds.delsoh); save(); render(); } return; }
  if (ds.symptom) { editIssue(); $('#f_title').value = ds.symptom; return; }
  if (ds.f) { const grp = b.closest('[data-filter]').dataset.filter; filters[grp] = ds.f; render(); return; }
  if (ds.v) { const id = b.closest('[data-check]').dataset.check; S.lastCheckDraft[id] = S.lastCheckDraft[id] === ds.v ? undefined : ds.v; if (!S.lastCheckDraft[id]) delete S.lastCheckDraft[id]; S.checkNotes = ($('#checkNotes') || {}).value || ''; save(); render(); }
});
document.addEventListener('change', e => {
  if (e.target.dataset.no) { S.newOwner[e.target.dataset.no] = e.target.checked; save(); render(); }
});
document.addEventListener('input', e => { if (e.target.id === 'checkNotes') { S.checkNotes = e.target.value; save(); } });
$('#odoBtn').onclick = promptOdo;
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (views[v] && v !== VIEW) { VIEW = v; render(); } });

render();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
// fetch the 3D engine in the background once the app is idle, so the 3D tab opens quickly
(window.requestIdleCallback || (f => setTimeout(f, 2500)))(() => import('./model3d.js?v=12').catch(() => {}), { timeout: 4000 });
