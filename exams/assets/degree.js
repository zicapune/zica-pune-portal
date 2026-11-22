// ZICA Pune Portal · Degree submissions (B.Voc / APP A & VFX)
// Student tile + page, phone photo upload (QR), and the faculty / Academic Head review page.
import { rpc, $, $$, esc, toast, modal, errText, fmtDT, confirmBox } from './common.js?v=25';

export const UP_PAGE = () => new URL('up.html', location.href.split('#')[0]).href;
const SEM_TXT = { done: 'Completed', now: 'Current semester', open: 'Open', later: 'Coming up' };

// ------------------------------------------------------------------ photos → the Academic Head's Drive (via ExamSync web app)
async function shrink(file) {
  if (!/^image\//.test(file.type)) return file;
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const k = Math.min(1, 1800 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.74));
}
const b64 = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
export async function sendFiles(url, key, files, onProg = () => {}) {
  let ok = 0, last = 0;
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    onProg(i, files.length, f.name);
    if (!/^image\/|application\/pdf/.test(f.type)) { toast(`${f.name}: only photos or PDF`, 'bad'); continue; }
    const blob = await shrink(f);
    if (blob.size > 8.5 * 1024 * 1024) { toast(`${f.name} is too large (max 8 MB)`, 'bad'); continue; }
    let done = false;
    for (let t = 0; t < 3 && !done; t++) {
      try {
        const r = await fetch(url, { method: 'POST', body: JSON.stringify({ key, name: f.name, mime: blob.type || 'image/jpeg', data: await b64(blob) }) }).then((x) => x.json());
        if (r.ok) { done = true; ok++; last = r.count || last; } else if (r.error === 'expired') { toast('This upload link has expired. Open a new one from the portal.', 'bad'); return { ok, count: last, expired: true }; }
      } catch (e) { await new Promise((z) => setTimeout(z, 2000 * (t + 1))); }
    }
    if (!done) toast(`${f.name} could not be uploaded. Check the connection and try again.`, 'bad');
  }
  onProg(files.length, files.length, '');
  return { ok, count: last };
}
async function qrInto(el, text) {
  if (!window.QRCode) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  el.innerHTML = ''; new window.QRCode(el, { text, width: 176, height: 176, correctLevel: window.QRCode.CorrectLevel.M });
}

// ------------------------------------------------------------------ student: tile + page
export function degTile(deg) {
  if (!deg) return '';
  const fin = deg.sem > 6;
  return `<a class="ccard degcard" href="#/deg" style="text-decoration:none">
    <div class="spread"><div class="ic">🎓</div><span class="pill ${fin ? 'ok' : 'info'}">${fin ? 'Course complete' : 'Semester ' + deg.sem}</span></div>
    <h3>Degree submissions</h3>
    <div class="small muted">${esc(deg.programme || 'APP A & VFX')}</div>
    <div class="tiny dim" style="margin-top:4px">Assignments, question banks and internal tests for your university subjects</div></a>`;
}

function taskState(t) {
  const m = t.my, z = t.zica;
  if (m?.status === 'approved') return { done: true, cls: 'ok', txt: `Approved${m.marks != null ? ' · ' + m.marks + ' marks' : ''}` };
  if (m?.status === 'received') return { done: true, cls: 'ok', txt: 'Received at college' };
  if (m?.status === 'redo') return { done: false, cls: 'warn', txt: 'Revision requested' };
  if (m?.status === 'marked') return { done: true, cls: 'info', txt: 'Submitted · being reviewed' };
  if (m?.status === 'submitted') return { done: true, cls: 'info', txt: `Submitted${m.files ? ` · ${m.files} photo${m.files === 1 ? '' : 's'}` : ''}` };
  if (z?.done) return { done: true, cls: 'ok', txt: 'Done in your ZICA course' };
  return { done: false, cls: '', txt: 'Not submitted yet' };
}
const lockBox = (f) => (f?.access === 'Locked' ? `<div class="dglock"><b>🔒 Internal test locked: attendance ${f.attendance ?? '—'}%.</b>
    <div>${esc(f.note || 'Attendance is below 60%.')}</div>
    <div class="tiny" style="margin-top:6px"><b>What clears it:</b> your attendance reaching 60% in the subject ledger, <i>or</i> the Academic Head's approval once your submissions below are in. Please meet your faculty and the Academic Head. You can keep submitting your work meanwhile.</div></div>`
  : f?.tier && /extra/i.test(f.tier) ? `<div class="dgnote">📌 Attendance ${f.attendance}% (below 75%): ${esc(f.note || 'extra assignments apply.')}</div>` : '');

function subjectBlock(s, live) {
  const T = s.tasks.filter((t) => t.kind !== 'qb'), Q = s.tasks.find((t) => t.kind === 'qb');
  const all = s.tasks.map(taskState), done = all.filter((x) => x.done).length;
  const pct = s.tasks.length ? Math.round((done / s.tasks.length) * 100) : 0;
  const row = (t) => {
    const st = taskState(t), act = live && !['approved', 'received'].includes(t.my?.status);
    const zline = t.zica ? `<div class="tiny ${t.zica.done ? 'okt' : 'dim'}">${t.zica.done ? '✔ Already submitted in your ZICA course' : 'Same work as your ZICA course task'} (${esc(t.zica.code)} · ${esc(t.zica.title)}) — ${t.zica.done ? 'counts here, nothing more to do' : 'one submission counts for both'}</div>`
      : t.my && t.my.status !== 'received' && t.zica ? '' : '';
    return `<div class="dgrow"><div class="dgt"><b>${t.kind === 'qb' ? '📝 Question bank' : t.no + '. ' + esc(t.title)}</b>
        ${t.kind === 'qb' ? `<div class="tiny dim">${t.qn} questions · write every answer by hand in your assignment book, then photograph the pages</div>` : ''}
        ${t.kind === 'activity' ? `<div class="tiny dim">Classroom activity: upload a photo, short video link or one-page write-up as proof</div>` : ''}
        ${t.deliver === 'ai+img' ? `<div class="tiny dim">Upload the .jpg/.png here, and add the Drive link of the .ai file</div>` : ''}
        ${zline}${t.my?.status === 'redo' && t.my.note ? `<div class="dgnote">${esc(t.my.note)}</div>` : ''}${t.my?.status === 'approved' && t.my.note ? `<div class="tiny okt">${esc(t.my.note)}</div>` : ''}</div>
      <div class="dga"><span class="pill ${st.cls}">${st.txt}</span>
        ${t.kind === 'qb' ? `<button class="btn sm ghost" data-qb="${s.id}">View questions</button>` : ''}
        ${act && !(t.zica?.done && !t.my) ? `<button class="btn sm" data-up="${t.id}">📷 Photos</button><button class="btn sm ghost" data-link="${t.id}">🔗 Link</button>` : ''}</div></div>`;
  };
  return `<div class="card dgsub mt16"><div class="spread" style="align-items:flex-start;gap:10px"><div><h3 style="margin:0">${esc(s.title)}</h3>
      <div class="tiny dim">Theory ${esc(s.theory)} · Practical ${esc(s.prac)}${s.feed?.attendance != null ? ` · Attendance ${s.feed.attendance}%` : ''}</div></div>
      <div style="text-align:right;min-width:110px"><b>${done} of ${s.tasks.length}</b><div class="tiny dim">submitted</div></div></div>
    <div class="prog" style="margin:10px 0 4px"><i style="width:${pct}%"></i></div>
    ${lockBox(s.feed)}
    ${T.map(row).join('')}${Q ? row(Q) : ''}
    <div class="dgrow"><div class="dgt"><b>🧪 Internal test · 20 marks</b><div class="tiny dim">MCQ on screen plus a short written part you photograph at the end. Opens once half of your submissions above are in.</div></div>
      <div class="dga"><span class="pill">Opens soon</span></div></div></div>`;
}

export async function degView(shell, api = rpc) {
  shell('<div class="spin"></div>');
  let D;
  try { D = await api('exam_deg_me'); } catch (e) { return shell(`<div class="empty mt24">${esc(errText(e))}</div>`); }
  if (!D) return shell(`<div class="empty mt24">No degree record is linked to your account yet. Please contact the Academic Head.</div>`);
  const fin = D.sem > 6;
  const steps = D.sems.map((x) => `<span class="dgstep ${x.state}">Sem ${x.sem}<small>${SEM_TXT[x.state] || ''}</small></span>`).join('');
  const body = D.sems.map((x) => {
    const live = x.state === 'now' || x.state === 'open';
    if (x.state === 'later') return `<div class="dgsem later"><h3>Semester ${x.sem} <span class="pill">Coming up</span></h3><div class="small muted">${x.subjects.map((s) => esc(s.title)).join(' · ')}</div></div>`;
    if (x.state === 'done') return `<details class="dgsem done"><summary><h3 style="display:inline">Semester ${x.sem}</h3> <span class="pill ok">Completed</span> <span class="small muted">· handled at college; open to see your record</span></summary>${x.subjects.map((s) => subjectBlock(s, false)).join('')}</details>`;
    return `<div class="dgsem"><h3>Semester ${x.sem} <span class="pill info">${SEM_TXT[x.state]}</span></h3>${x.subjects.map((s) => subjectBlock(s, live)).join('')}</div>`;
  }).join('');
  shell(`<div class="phead"><a class="small muted" href="#/">← Home</a><h1 style="margin-top:6px">Degree submissions</h1>
      <p class="muted" style="margin:6px 0 0">${esc(D.programme || '')} · ${fin ? 'all semesters complete' : 'you are in Semester ' + D.sem}. Submit every assignment and the question-bank answers for your current subjects. Work you already submitted in your ZICA course for the same task counts here automatically, and the other way round.</p></div>
    <div class="dgsteps mt16">${steps}</div>${body}
    <div class="card mt24 small muted">Also hand in your assignment book/file at college as your faculty asks. Faculty review your work; the Academic Head approves the marks. Questions? Speak to your faculty or the Academic Head.</div>`);
  const rerender = () => degView(shell, api);
  $$('[data-qb]').forEach((b) => (b.onclick = () => qbModal(b.dataset.qb, api)));
  $$('[data-link]').forEach((b) => (b.onclick = () => linkModal(+b.dataset.link, api, rerender)));
  $$('[data-up]').forEach((b) => (b.onclick = () => upModal(+b.dataset.up, api, rerender)));
}

async function qbModal(sid, api) {
  const Q = await api('exam_deg_qb', { p_subject: sid }).catch((e) => toast(errText(e), 'bad'));
  if (!Q) return;
  const S = Q.items.filter((x) => !x.long), L = Q.items.filter((x) => x.long);
  const m = modal(`<div class="spread"><h2 style="margin:0">Question bank · ${esc(Q.subject)}</h2><button class="btn sm ghost" data-x>✕</button></div>
    <p class="small muted">Answer every question by hand in your assignment book. Short answers: 2–4 lines. Long answers: about one page, point-wise, with diagrams where asked. Then photograph the pages and upload them.</p>
    <div class="dgqb"><h3>Short answers (${S.length})</h3><ol>${S.map((x) => `<li>${esc(x.q)}</li>`).join('')}</ol>
    <h3>Long answers (${L.length})</h3><ol>${L.map((x) => `<li>${esc(x.q)}</li>`).join('')}</ol></div>
    <div class="row mt16" style="justify-content:flex-end"><button class="btn sm" data-p>🖨 Print / save PDF</button></div>`, 'wide');
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-p]').onclick = () => { const w = window.open('', '_blank'); w.document.write(`<title>${esc(Q.subject)} · Question bank</title><style>body{font:14px/1.6 system-ui;margin:32px;color:#111}h1{font-size:20px}h2{font-size:16px;margin-top:22px}</style><h1>ZICA Pune · ${esc(Q.subject)} · Question bank</h1><h2>Short answers</h2><ol>${S.map((x) => `<li>${esc(x.q)}</li>`).join('')}</ol><h2>Long answers</h2><ol>${L.map((x) => `<li>${esc(x.q)}</li>`).join('')}</ol>`); w.document.close(); setTimeout(() => w.print(), 300); };
}
function linkModal(task, api, done) {
  const m = modal(`<h2>Add a Drive link</h2><p class="small muted">For large files (.ai, videos, 3D scenes): upload to Google Drive, set sharing to “Anyone with the link can view”, and paste the link here.</p>
    <label class="lb">Link</label><input class="inp" id="dlU" placeholder="https://drive.google.com/…">
    <label class="lb">Note (optional)</label><input class="inp" id="dlN" maxlength="300">
    <div class="row mt16" style="justify-content:flex-end;gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Submit</button></div>`);
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = async () => {
    const u = $('#dlU', m.el).value.trim();
    if (!/^https:\/\/\S+\.\S+/.test(u)) return toast('Paste a full link starting with https://', 'bad');
    try { await api('exam_deg_submit', { p_task: task, p_link: u, p_note: $('#dlN', m.el).value.trim() || null }); m.close(); toast('Submitted. Thank you!', 'ok'); done(); } catch (e) { toast(errText(e), 'bad'); }
  };
}
async function upModal(task, api, done) {
  let K; try { K = await api('exam_deg_upload_key', { p_task: task }); } catch (e) { return toast(errText(e), 'bad'); }
  if (!K.url) return toast('Photo upload is being set up by the Academic Head. Please use a Drive link for now.', 'bad');
  const phone = `${UP_PAGE()}#k=${K.key}&u=${encodeURIComponent(K.url)}`;
  const m = modal(`<div class="spread"><h2 style="margin:0">Upload photos</h2><button class="btn sm ghost" data-x>✕</button></div>
    <div class="two mt16"><div style="text-align:center"><div class="qrbox" id="upQ"></div><div class="small mt8"><b>Scan with your phone camera</b><br><span class="muted">Take the photos on your phone and upload them there. Valid for 30 minutes.</span></div></div>
      <div><b class="small">Or choose files on this device</b><p class="tiny dim">Photos or PDF, up to 8 MB each. Pages are added in the order you choose them.</p>
        <input type="file" id="upF" accept="image/*,application/pdf" multiple class="inp" style="padding:8px">
        <div id="upP" class="small mt8"></div></div></div>
    <div class="row mt16" style="justify-content:flex-end"><button class="btn" data-x2>Done</button></div>`);
  const close = () => { m.close(); done(); };
  m.el.querySelector('[data-x]').onclick = close; m.el.querySelector('[data-x2]').onclick = close;
  qrInto($('#upQ', m.el), phone).catch(() => ($('#upQ', m.el).innerHTML = `<a href="${esc(phone)}" target="_blank" class="small">Open the phone upload page</a>`));
  $('#upF', m.el).onchange = async (e) => {
    const files = [...e.target.files]; if (!files.length) return;
    const P = $('#upP', m.el);
    const r = await sendFiles(K.url, K.key, files, (i, n) => (P.textContent = i < n ? `Uploading ${i + 1} of ${n}…` : 'Finishing…'));
    P.innerHTML = r.ok ? `<span class="okt">✔ ${r.ok} file${r.ok === 1 ? '' : 's'} uploaded${r.count ? ` (${r.count} in total)` : ''}.</span>` : 'Nothing was uploaded.';
    e.target.value = '';
  };
}

// ------------------------------------------------------------------ faculty / Academic Head
const thumb = (f) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(f.id)}&sz=w2000`;
const drivePrev = (u) => { const m = String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]{20,})/); return m ? `https://drive.google.com/file/d/${m[1]}/preview` : null; };
function viewer(files, start = 0) {
  let i = start, z = 1;
  const m = modal(`<div class="spread"><b id="vwN"></b><span class="row" style="gap:6px"><button class="btn sm ghost" data-zo>−</button><button class="btn sm ghost" data-zi>+</button>
      <button class="btn sm ghost" data-pv>‹ Prev</button><button class="btn sm ghost" data-nx>Next ›</button><button class="btn sm ghost" data-x>✕</button></span></div>
    <div class="vwbox" id="vwB"></div>`, 'wide');
  const show = () => {
    const f = files[i]; $('#vwN', m.el).textContent = `${i + 1} of ${files.length} · ${f.name || ''}`;
    $('#vwB', m.el).innerHTML = f.mime === 'application/pdf' ? `<iframe src="https://drive.google.com/file/d/${encodeURIComponent(f.id)}/preview" allow="autoplay"></iframe>`
      : `<img src="${thumb(f)}" style="width:${z * 100}%" alt="page ${i + 1}">`;
  };
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-nx]').onclick = () => { i = (i + 1) % files.length; show(); };
  m.el.querySelector('[data-pv]').onclick = () => { i = (i - 1 + files.length) % files.length; show(); };
  m.el.querySelector('[data-zi]').onclick = () => { z = Math.min(3, z + 0.5); show(); };
  m.el.querySelector('[data-zo]').onclick = () => { z = Math.max(0.5, z - 0.5); show(); };
  show();
}

export async function adminDeg(pg, META) {
  const adm = !!META?.is_admin;
  const st = adminDeg.S = adminDeg.S || { tab: 'review', status: 'open', subject: '', batch: '' };
  pg.innerHTML = '<div class="spin"></div>';
  let A; try { A = await rpc('exam_deg_admin'); } catch (e) { pg.innerHTML = `<div class="empty">${esc(errText(e))}</div>`; return; }
  const batches = [...new Set(A.students.map((s) => s.batch).filter(Boolean))].sort((a, b) => b - a);
  if (!st.batch) st.batch = String(batches.find((b) => A.students.some((s) => s.batch === b && s.sem <= 6)) || batches[0] || '');
  const tabsH = [['review', 'To review'], ['students', 'Students & semesters'], ['tasks', 'Task lists'], ...(adm ? [['settings', 'Settings']] : [])]
    .map(([k, t]) => `<button class="btn sm ${st.tab === k ? 'pri' : 'ghost'}" data-tb="${k}">${t}</button>`).join('');
  pg.innerHTML = `<div class="spread mt16"><div><h2 style="margin:0">Degree submissions</h2><div class="small muted">${A.students.length} degree students · ${adm ? 'your approval releases marks to students' : 'your marks go to the Academic Head for approval before the student sees them'}</div></div>
    <div class="row" style="gap:6px;flex-wrap:wrap">${tabsH}</div></div><div id="dgP" class="mt16"></div>`;
  $$('[data-tb]', pg).forEach((b) => (b.onclick = () => { st.tab = b.dataset.tb; adminDeg(pg, META); }));
  const P = $('#dgP', pg);
  const subjOpts = (sel) => `<option value="">All subjects</option>${A.subjects.map((s) => `<option value="${s.id}" ${sel === s.id ? 'selected' : ''}>Sem ${s.sem} · ${esc(s.title)}</option>`).join('')}`;
  const batchOpts = () => batches.map((b) => `<option ${String(b) === st.batch ? 'selected' : ''}>${b}</option>`).join('');

  if (st.tab === 'review') {
    P.innerHTML = `<div class="toolbar"><select class="inp" id="dgS">${subjOpts(st.subject)}</select>
      <select class="inp" id="dgT">${[['open', 'Waiting'], ['approved', 'Approved'], ['redo', 'Revision asked'], ['received', 'Received at college'], ['all', 'All']].map(([v, t]) => `<option value="${v}" ${st.status === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      ${adm ? '<button class="btn sm" id="dgBulk">Approve selected</button>' : ''}</div><div id="dgL" class="mt16"><div class="spin"></div></div>`;
    $('#dgS', P).onchange = (e) => { st.subject = e.target.value; adminDeg(pg, META); };
    $('#dgT', P).onchange = (e) => { st.status = e.target.value; adminDeg(pg, META); };
    let L = []; try { L = await rpc('exam_deg_queue', { p_status: st.status, p_subject: st.subject || null }); } catch (e) { return toast(errText(e), 'bad'); }
    const pillOf = (x) => x.status === 'marked' ? `<span class="pill mark">Faculty: ${x.proposal === 'redo' ? 'revision' : 'approve'}${x.marks != null ? ' · ' + x.marks : ''}</span>` : `<span class="pill ${x.status === 'approved' || x.status === 'received' ? 'ok' : x.status === 'redo' ? 'warn' : 'info'}">${x.status}</span>`;
    $('#dgL', P).innerHTML = L.length ? L.map((x) => `<div class="card mt8 dgq" data-id="${x.id}">
      <div class="spread" style="align-items:flex-start;gap:10px"><div>${adm ? `<input type="checkbox" class="dgck" value="${x.id}"> ` : ''}<b>${esc(x.student)}</b> <span class="tiny dim">${esc(x.code || '')}</span>
        <div class="small">${esc(x.subject)} · Sem ${x.sem} · ${x.kind === 'qb' ? 'Question bank' : esc(x.task)}${x.zica ? ` <span class="pill">also ZICA ${esc(x.zica)}</span>` : ''}</div>
        <div class="tiny dim">${fmtDT(x.at)}${x.marked_by ? ' · marked by ' + esc(x.marked_by) : ''}${x.snote ? ' · “' + esc(x.snote) + '”' : ''}</div></div>${pillOf(x)}</div>
      <div class="dgthumbs mt8">${(x.files || []).map((f, i) => f.mime === 'application/pdf' ? `<button class="btn sm ghost" data-v="${i}">📄 PDF ${i + 1}</button>` : `<img src="https://drive.google.com/thumbnail?id=${encodeURIComponent(f.id)}&sz=w240" data-v="${i}" loading="lazy" alt="page ${i + 1}">`).join('')}
        ${x.link ? `<a class="btn sm ghost" href="${esc(x.link)}" target="_blank" rel="noopener">🔗 Open link</a>${drivePrev(x.link) ? `<button class="btn sm ghost" data-pl="${esc(drivePrev(x.link))}">👁 Preview</button>` : ''}` : ''}</div>
      ${x.status === 'received' ? '' : `<div class="row mt8" style="gap:8px;flex-wrap:wrap"><input class="inp" style="width:90px" type="number" min="0" max="100" step="0.5" placeholder="Marks" data-mk value="${x.marks ?? ''}">
        <input class="inp" style="flex:1;min-width:200px" placeholder="Note to the student (polite, optional)" data-nt value="${esc(x.note || '')}">
        <button class="btn sm pri" data-ap>${adm ? 'Approve' : 'Suggest approve'}</button><button class="btn sm" data-rd>${adm ? 'Ask for revision' : 'Suggest revision'}</button></div>`}</div>`).join('')
      : '<div class="empty">Nothing here right now.</div>';
    L.forEach((x) => {
      const c = $(`.dgq[data-id="${x.id}"]`, P); if (!c) return;
      $$('[data-v]', c).forEach((el) => (el.onclick = () => viewer(x.files, +el.dataset.v)));
      $$('[data-pl]', c).forEach((el) => (el.onclick = () => { const m = modal(`<div class="spread"><b>Preview</b><button class="btn sm ghost" data-x>✕</button></div><div class="vwbox"><iframe src="${esc(el.dataset.pl)}"></iframe></div>`, 'wide'); m.el.querySelector('[data-x]').onclick = m.close; }));
      const go = async (action) => {
        const mk = $('[data-mk]', c).value, nt = $('[data-nt]', c).value.trim();
        try { await rpc('exam_deg_mark', { p_ids: [x.id], p_action: action, p_marks: mk === '' ? null : +mk, p_note: nt || null });
          toast(adm ? (action === 'approve' ? 'Approved' : 'Revision requested — the student is emailed') : 'Sent to the Academic Head', 'ok'); c.remove(); } catch (e) { toast(errText(e), 'bad'); }
      };
      $('[data-ap]', c) && ($('[data-ap]', c).onclick = () => go('approve'));
      $('[data-rd]', c) && ($('[data-rd]', c).onclick = () => go('redo'));
    });
    $('#dgBulk', P) && ($('#dgBulk', P).onclick = async () => {
      const ids = $$('.dgck:checked', P).map((x) => +x.value); if (!ids.length) return toast('Tick the submissions to approve', 'bad');
      if (!(await confirmBox('Approve selected', `Approve ${ids.length} submission(s) with the marks shown? Students see them after approval.`, 'Approve'))) return;
      try { await rpc('exam_deg_mark', { p_ids: ids, p_action: 'approve' }); toast('Approved', 'ok'); adminDeg(pg, META); } catch (e) { toast(errText(e), 'bad'); }
    });
    return;
  }

  if (st.tab === 'students') {
    const S = A.students.filter((s) => String(s.batch) === st.batch), auto = S[0]?.sem;
    const semRow = [1, 2, 3, 4, 5, 6].map((n) => { const cur = A.sems.find((x) => String(x.batch) === st.batch && x.sem === n)?.state || 'auto';
      return `<label class="small">Sem ${n}<select class="inp" data-sem="${n}" ${adm ? '' : 'disabled'}>${['auto', 'done', 'open'].map((v) => `<option ${v === cur ? 'selected' : ''} value="${v}">${v === 'auto' ? 'automatic' : v === 'done' ? 'completed' : 'open'}</option>`).join('')}</select></label>`; }).join('');
    P.innerHTML = `<div class="toolbar"><label class="small">Batch <select class="inp" id="dgB">${batchOpts()}</select></label>
      ${adm ? `<label class="small">Current semester <select class="inp" id="dgCS">${[['', 'automatic'], ...[1, 2, 3, 4, 5, 6].map((n) => [n, 'Semester ' + n]), [7, 'Course complete']].map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>` : ''}</div>
      <div class="small muted mt8">Automatic: odd semesters from 1 June, even ones from 15 November. Now showing Semester ${auto ?? '—'} for ${st.batch}. Earlier semesters show as completed (handled at college) unless you open them.</div>
      <div class="dgsemset mt8">${semRow}</div>
      <div class="card mt16"><b>Bulk: work handed in at college</b><div class="small muted">Marks the chosen subject's tasks as “Received at college” for the ticked students. Anything already submitted on the portal is left as it is.</div>
        <div class="row mt8" style="gap:8px;flex-wrap:wrap"><select class="inp" id="dgRS" style="flex:1">${A.subjects.map((s) => `<option value="${s.id}">Sem ${s.sem} · ${esc(s.title)}</option>`).join('')}</select>
        <label class="small row" style="gap:6px"><input type="checkbox" id="dgRQ" checked> include question bank</label><button class="btn sm pri" id="dgRB">Mark received</button></div></div>
      <table class="tbl mt16"><thead><tr><th><input type="checkbox" id="dgAll"></th><th>Student</th><th>ID</th><th>Semester</th><th>This semester</th></tr></thead><tbody>
      ${S.map((s) => `<tr><td><input type="checkbox" class="dgst" value="${s.id}"></td><td>${esc(s.name)}${s.nc ? ' <span class="pill warn" title="No contact: never emailed">no contact</span>' : ''}</td><td>${esc(s.code || '')}</td>
        <td>${s.sem > 6 ? 'Complete' : s.sem}</td><td>${s.done} submitted</td></tr>`).join('')}</tbody></table>`;
    $('#dgB', P).onchange = (e) => { st.batch = e.target.value; adminDeg(pg, META); };
    $('#dgAll', P).onchange = (e) => $$('.dgst', P).forEach((x) => (x.checked = e.target.checked));
    $('#dgCS', P) && ($('#dgCS', P).onchange = async (e) => { try { await rpc('exam_deg_batch_sem', { p_batch: +st.batch, p_sem: e.target.value ? +e.target.value : null }); toast('Saved', 'ok'); adminDeg(pg, META); } catch (er) { toast(errText(er), 'bad'); } });
    $$('[data-sem]', P).forEach((el) => (el.onchange = async () => { try { await rpc('exam_deg_sem_set', { p_batch: +st.batch, p_sem: +el.dataset.sem, p_state: el.value }); toast('Saved', 'ok'); } catch (er) { toast(errText(er), 'bad'); } }));
    $('#dgRB', P).onclick = async () => {
      const ids = $$('.dgst:checked', P).map((x) => x.value), sj = $('#dgRS', P).value, q = $('#dgRQ', P).checked;
      if (!ids.length) return toast('Tick the students first', 'bad');
      const tasks = A.tasks.filter((t) => t.subject === sj && (q || t.kind !== 'qb') && (t.batches?.[st.batch] ?? t.on)).map((t) => t.id);
      if (!(await confirmBox('Mark received', `Mark ${tasks.length} task(s) of this subject as received at college for ${ids.length} student(s)?`, 'Mark received'))) return;
      try { const r = await rpc('exam_deg_received', { p_students: ids, p_tasks: tasks }); toast(`${r.done} marked received`, 'ok'); adminDeg(pg, META); } catch (e) { toast(errText(e), 'bad'); }
    };
    return;
  }

  if (st.tab === 'tasks') {
    const sj = st.subject || A.subjects[0]?.id;
    const T = A.tasks.filter((t) => t.subject === sj);
    P.innerHTML = `<div class="toolbar"><select class="inp" id="dgS">${A.subjects.map((s) => `<option value="${s.id}" ${sj === s.id ? 'selected' : ''}>Sem ${s.sem} · ${esc(s.title)}</option>`).join('')}</select>
      <label class="small">Batch <select class="inp" id="dgB">${batchOpts()}</select></label></div>
      <div class="small muted mt8">Switch tasks on or off for one batch, for example the Story & Script tasks your faculty actually issued. Switching off never deletes anything a student submitted.</div>
      <div class="mt16">${T.map((t) => { const on = t.batches?.[st.batch] ?? t.on; return `<label class="dgtask"><input type="checkbox" data-t="${t.id}" ${on ? 'checked' : ''}>
        <span>${t.kind === 'qb' ? 'Question bank' : t.no + '. ' + esc(t.title)} <span class="tiny dim">${t.src === 'issued' ? '· issued by faculty' : t.src === 'illustrator' ? '· Illustrator' : ''}</span></span></label>`; }).join('')}</div>`;
    $('#dgS', P).onchange = (e) => { st.subject = e.target.value; adminDeg(pg, META); };
    $('#dgB', P).onchange = (e) => { st.batch = e.target.value; adminDeg(pg, META); };
    $$('[data-t]', P).forEach((el) => (el.onchange = async () => { try { await rpc('exam_deg_task_switch', { p_task: +el.dataset.t, p_batch: +st.batch, p_on: el.checked }); toast('Saved', 'ok'); } catch (e) { el.checked = !el.checked; toast(errText(e), 'bad'); } }));
    return;
  }

  if (st.tab === 'settings') {
    P.innerHTML = `<div class="card"><b>Photo uploads</b><div class="small mt8">${A.upload ? '✅ Ready: photos go to your Google Drive folder “ZICA Degree Submissions”.' : '⚠️ Not set up yet. In the ExamSync script: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone) → Deploy, then run ExamSync.gs → degSetup.'}</div></div>
      <div class="card mt16"><b>Start-of-semester emails</b><div class="small muted mt8">When on, every degree student is emailed once per semester to start their submissions. No-contact students, completed or placed students and Student 469787 are never emailed.</div>
        <div class="row mt8" style="gap:8px"><span class="pill ${A.notify ? 'ok' : ''}">${A.notify ? 'On' : 'Off'}</span><button class="btn sm" id="dgNt">${A.notify ? 'Turn off' : 'Turn on'}</button></div></div>`;
    $('#dgNt', P).onclick = async () => {
      if (!A.notify && !(await confirmBox('Turn on emails', 'This emails each current degree student once now (about their current semester), and again when a new semester starts. Continue?', 'Turn on'))) return;
      try { await rpc('exam_deg_settings', { p_notify: !A.notify }); toast('Saved', 'ok'); adminDeg(pg, META); } catch (e) { toast(errText(e), 'bad'); }
    };
  }
}
