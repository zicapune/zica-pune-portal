// ZICA Pune Portal · Admin panel
import { sb, rpc, $, $$, esc, toast, modal, confirmBox, errText, device, topBar, signInScreen, signOut,
         fmtDate, fmtTime, fmtRange, fmtDT, ago, mmss, initials } from './common.js?v=26';
import { adminDeg } from './degree.js?v=26';

const root = $('#admin');
let META = null, ME = null, timer = null;
const S = { tab: 'dash', course: '', scope: 'active', q: '', sel: new Set() };
const LV = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
// clean line icons (stroke = text colour)
const svg = (d, w = 18) => `<svg class="ico" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  group: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.6 14.2c2.6-.4 4.6 1.2 5 4.3"/>'),
  cal: svg('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M12 13v5M9.5 15.5h5"/>'),
  users: svg('<path d="M4 20v-1a6 6 0 0 1 12 0v1"/><circle cx="10" cy="8" r="4"/><path d="M18 11l1.6 1.6L22 10"/>'),
};

async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { signInScreen(root, 'Exam <span>Admin</span>', 'Academic Head, admin and faculty accounts only.'); return facultySignIn(); }
  try {
    META = await rpc('exam_admin_meta');
    ME = META.is_admin ? await rpc('exam_admin_overview') : { me: META.me, counts: {} };
    if (!sessionStorage.getItem('za_in')) { rpc('exam_event', { p_attempt: null, p_kind: META.is_admin ? 'admin_login' : 'staff_login', p_detail: device() }).catch(() => {}); sessionStorage.setItem('za_in', '1'); }
  } catch (e) {
    root.innerHTML = topBar({ email: session.user.email, name: session.user.email }) +
      `<section class="hero"><div class="box"><div class="bigic b" style="margin:0 auto 14px">!</div><h2>${esc(errText(e))}</h2>
       <p class="muted">Signed in as ${esc(session.user.email)}.</p><button class="btn mt16" data-signout>Use another account</button></div></section>`;
    return bindTop();
  }
  window.addEventListener('hashchange', route);
  route();
}
// faculty without a Gmail sign in with the username and password the Academic Head gave them
function facultySignIn() {
  const g = $('#gsign'); if (!g) return;
  g.insertAdjacentHTML('afterend', `<form id="fsign" class="card mt16" style="max-width:420px;padding:16px">
    <b class="small">Faculty · sign in with username</b>
    <input class="inp mt8" id="fsU" autocomplete="username" placeholder="Username" required>
    <input class="inp mt8" id="fsP" type="password" autocomplete="current-password" placeholder="Password" required>
    <button class="btn pri mt8" style="width:100%">Sign in</button>
    <div class="tiny dim mt8">Forgot it? Ask the Academic Head to reset your password.</div></form>`);
  $('#fsign').onsubmit = async (e) => {
    e.preventDefault();
    const u = $('#fsU').value.trim().toLowerCase(), email = u.includes('@') ? u : u + '@faculty.zicapune.in';
    const b = e.target.querySelector('button'); b.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email, password: $('#fsP').value });
    if (error) { b.disabled = false; return toast(/invalid/i.test(error.message) ? 'Username or password is not right.' : errText(error), 'bad'); }
    location.reload();
  };
}
function bindTop() {
  $$('[data-signout]').forEach((b) => (b.onclick = signOut));
  $$('.tourbtn').forEach((b) => (b.onclick = () => runTour(true)));
}
async function runTour(force) {
  const T = await import('./tour.js?v=26');
  const key = 'adm_' + (ME?.me || ''), steps = META?.is_admin ? T.ADMIN_TOUR : T.STAFF_TOUR;
  if (META?.is_admin && force && S.tab !== 'dash') { location.hash = '#/dash'; setTimeout(() => T.startTour(key, steps, { force }), 1400); return; }
  T.startTour(key, steps, { force });
}

const ADMIN_TABS = [['dash', 'Dashboard'], ['wall', 'Live cameras'], ['requests', 'Requests'], ['approve', 'Approvals'], ['students', 'Students'], ['batches', 'Batches'], ['slots', 'Slots'], ['prac', 'Practicals'], ['subs', 'Assignments'], ['deg', 'Degree'], ['banks', 'Question banks'], ['reports', 'Reports'], ['settings', 'Settings']];
const STAFF_TABS = [['prac', 'Practical marking'], ['subs', 'Assignment reviews'], ['deg', 'Degree reviews']];
const tabs = () => (META?.is_admin ? ADMIN_TABS : STAFF_TABS);
function frame(inner) {
  const c = ME?.counts || {}, live = c.live || 0, req = (c.requests || 0) + (c.claims || 0), sub = c.submissions || 0;
  (async () => { try {
    if (window.ZicaPreview) { const { data } = await sb.rpc('acad_whoami'); if (data) window.ZicaPreview.show(data, sb); }
  } catch (e) {} })();
  root.innerHTML = topBar({ email: ME.me, name: ME.me }, `<button class="btn sm ghost tourbtn" data-tour="tourbtn" title="Show me around">${svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 0 1 5 .9c0 1.7-2.5 2.2-2.5 3.9M12 17h.01"/>', 16)} Tour</button>` + (META.is_admin ? `<a class="btn sm ghost" href="./" target="_blank">Student view ↗</a>` : '<span class="pill">Faculty</span>')) +
    `<nav class="anav"><div class="wrap">${tabs().map(([k, t]) => `<a href="#/${k}" class="${S.tab === k ? 'on' : ''}">${t}${
      k === 'dash' && live ? `<span class="pill bad">${live} live</span>` : k === 'requests' && req ? `<span class="pill warn">${req}</span>` : k === 'subs' && sub ? `<span class="pill info">${sub}</span>` : ''}</a>`).join('')}</div></nav>
    <main class="wrap" id="pg">${inner}</main><div class="foot">ZICA Pune Portal · ${META.is_admin ? 'Exam admin' : 'Faculty'}</div>`;
  bindTop();
}
async function counts() { if (META.is_admin) try { ME = await rpc('exam_admin_overview'); } catch {} }
function route() {
  clearInterval(timer);
  $$('.ov').forEach((o) => o.remove());
  const p = location.hash.replace(/^#\/?/, '').split('/');
  S.tab = tabs().some((t) => t[0] === p[0]) ? p[0] : tabs()[0][0];
  if (p[0] === 'students' && p[1] !== undefined) S.course = decodeURIComponent(p[1] || '');
  if (p[0] === 'prac' && p[1] === 'papers') return pracPapers();
  if (p[0] === 'prac' && p[1]) return pracMark(p[1]);
  if (S.tab !== 'wall' && LIVE) { LIVE.stop(); LIVE = null; }
  ({ dash, wall, requests, approve, students, batches, slots, prac, subs, deg, banks, reports, settings })[S.tab]();
}
const subjName = (id) => META.subjects.find((s) => s.id === id)?.name || id;
const subjShort = (id) => META.subjects.find((s) => s.id === id)?.short || id;

// ================================================================= set an exam for one student (now or later)
function setExamModal(R, sid, after) {
  const s = R.student, subs = R.subjects.filter((x) => !x.done_external);
  const local = (d) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 16);
  const m = modal(`<h2 class="row" style="gap:10px">${IC.cal} Set exam · ${esc(s.name)}</h2>
    <label class="lb">Subject</label><select class="inp" id="sxS">${subs.map((x) => `<option value="${x.id}" ${x.id === sid ? 'selected' : ''}>${esc(x.name)} — ${esc(ST_LBL[x.state] || x.state)} · used ${x.used}/${x.max_attempts}</option>`).join('')}</select>
    <label class="lb">When</label>
    <label class="row small" style="gap:8px"><input type="radio" name="sxW" value="now" checked> Open now</label>
    <label class="row small mt8" style="gap:8px"><input type="radio" name="sxW" value="at"> At <input class="inp" id="sxT" type="datetime-local" value="${local(new Date(Date.now() + 3600000))}" style="width:auto;padding:6px 10px"> IST</label>
    <div class="two"><div><label class="lb">Window (minutes the slot stays open)</label><input class="inp" id="sxM" type="number" min="60" max="600" value="${META.settings.book_window_min || 120}"></div>
      <div><label class="lb">Attempts</label><label class="row small" style="gap:8px;margin-top:10px"><input type="checkbox" id="sxX" checked> Add one more attempt if none are left</label></div></div>
    <label class="lb">Note to the student (optional)</label><input class="inp" id="sxN" maxlength="300" placeholder="e.g. Retake approved after the camera problem.">
    <div class="tiny dim mt8">An exam on hold is released, any pending date request for this subject is replaced, and the student is emailed.</div>
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Set exam</button></div>`, 'wide');
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = () => {
    const at = m.el.querySelector('input[name=sxW]:checked').value === 'at' ? new Date($('#sxT', m.el).value + ':00+05:30') : null;
    if (at && !(at > new Date())) return toast('Pick a future time.', 'bad');
    const p = { p_student: s.id, p_subject: $('#sxS', m.el).value, p_at: at ? at.toISOString() : null, p_window: +$('#sxM', m.el).value || 120, p_extra: $('#sxX', m.el).checked, p_note: $('#sxN', m.el).value.trim() || null };
    m.close(); run(async () => { const r = await rpc('exam_admin_set_exam', p); if (r?.slot) waForSlots([r.slot], { title: 'Message for the student / group' }); return r; },
      at ? `Exam set for ${fmtDT(at)} — student emailed` : 'Exam open now — student emailed', after);
  };
}

// ================================================================= live camera wall
let LIVE = null;
async function wall() {
  frame(`<div class="phead spread"><div><h1>Live cameras</h1>
      <div class="small muted">Video and sound come straight from each student's device. Press 🔈 on a tile to listen to that student. Hold 🎤 to speak to one student, or hold “Talk to all”. If a network blocks video, the tile shows a photo every 10 seconds instead.</div></div>
      <div class="row" style="gap:8px"><button class="btn" id="wR">↻ Refresh</button><button class="btn pri" id="wAll">🎤 Hold to talk to all</button></div></div>
    <div class="lwall mt16" id="wg"><div class="spin"></div></div>
    <p class="tiny dim mt16">🎙 on a tile = times speech was heard in that exam; the clips play in the student's report. Students see a “being watched” badge while you view them.</p>`);
  let mod; try { mod = await import('./live.js?v=26'); } catch (e) { return toast('Live view could not load.', 'bad'); }
  const tiles = {};
  const upd = (key, u) => {
    const t = tiles[key]; if (!t) return;
    const ph = t.querySelector('.ph'), im = t.querySelector('img.sn'), v = t.querySelector('video');
    if (u.stream) { v.srcObject = u.stream; v.style.display = ''; v.play().catch(() => {}); ph.style.display = 'none'; im.style.display = 'none'; }
    if (u.audio) { const a = t.querySelector('audio'); a.srcObject = u.audio; t.querySelector('.ls').style.display = ''; if (!a.muted) a.play().catch(() => {}); }
    if (u.photo) { im.src = u.photo; im.style.display = 'block'; ph.style.display = 'none'; v.style.display = 'none'; t.dataset.snapAt = Date.now(); }
    if (u.state) { t.dataset.state = u.state; const p = t.querySelector('.st');
      p.className = 'st pill ' + ({ connected: 'ok', live: 'ok', failed: 'bad', disconnected: 'warn', photo: 'info' }[u.state] || '');
      p.textContent = { connected: '● Live', live: '● Live', connecting: 'Connecting…', new: 'Connecting…', failed: 'No video', disconnected: 'Reconnecting…', closed: 'Closed', photo: '📷 Photo · every 10 s' }[u.state] || u.state;
      if (u.state === 'photo' && !u.photo && im.style.display !== 'block') { ph.style.display = 'grid'; ph.textContent = 'Video blocked by the network — waiting for a photo…'; }
      if (['failed', 'closed'].includes(u.state)) { ph.style.display = 'grid'; ph.textContent = 'No video — tap to retry'; } }
  };
  if (!LIVE) LIVE = mod.adminLive(upd);
  const holdTalk = (el, key) => {
    const on = async (e) => { e.preventDefault(); if (!(await LIVE.talk(key, true))) return toast('Allow the microphone in the browser to talk.', 'bad'); (key ? [tiles[key]] : Object.values(tiles)).forEach((t) => t?.classList.add('talking')); };
    const off = () => { LIVE.talk(key, false); Object.values(tiles).forEach((t) => t.classList.remove('talking')); };
    el.onpointerdown = on; el.onpointerup = off; el.onpointerleave = off; el.oncontextmenu = (e) => e.preventDefault();
  };
  const load = async () => {
    let L; try { L = await rpc('exam_admin_live_feed'); } catch (e) { return toast(errText(e), 'bad'); }
    const g = $('#wg'); if (!g) return;
    if (!L.length) { g.innerHTML = '<div class="empty">Nobody is writing an exam right now.</div>'; LIVE.keys().forEach((k) => LIVE.drop(k)); Object.keys(tiles).forEach((k) => delete tiles[k]); return; }
    g.querySelector('.spin, .empty')?.remove();
    const keys = new Set(L.map((x) => x.key));
    Object.keys(tiles).forEach((k) => { if (!keys.has(k)) { tiles[k].remove(); delete tiles[k]; LIVE.drop(k); } });
    L.forEach((x) => {
      let t = tiles[x.key];
      if (!t) {
        t = tiles[x.key] = document.createElement('div'); t.className = 'ltile';
        t.innerHTML = `<video playsinline muted autoplay></video><img class="sn" alt=""><audio autoplay muted></audio><div class="ph">Connecting to camera…</div><span class="st pill">Connecting…</span>
          <div class="tbtns"><button class="btn sm ls" style="display:none" title="Listen to this student">🔈</button><button class="btn sm tk" title="Hold to talk to this student">🎤</button></div><div class="cap"><b></b><span></span></div>`;
        t.querySelector('.ph').onclick = () => LIVE.retry(x.key);
        t.querySelector('.ls').onclick = () => { const a = t.querySelector('audio'), b = t.querySelector('.ls');
          a.muted = !a.muted; if (!a.muted) a.play().catch(() => {}); b.textContent = a.muted ? '🔈' : '🔊'; b.classList.toggle('pri', !a.muted); t.classList.toggle('listening', !a.muted); };
        holdTalk(t.querySelector('.tk'), x.key);
        g.appendChild(t); LIVE.watch(x);
      }
      t.querySelector('.cap b').textContent = x.name;
      t.querySelector('.cap span').textContent = `${x.subject} · ${x.answered}/${x.total} answered · ${x.violations} warning${x.violations === 1 ? '' : 's'}${x.voice ? ` · 🎙 ${x.voice}` : ''}${x.status === 'paused' ? ' · paused' : ''}`;
      t.classList.toggle('voiced', !!x.voice);
    });
  };
  $('#wR').onclick = load;
  holdTalk($('#wAll'), null);
  await load();
  timer = setInterval(() => { if (S.tab === 'wall') load(); }, 20000);
}

// ================================================================= approvals: practical papers + retakes
async function approve() {
  frame(`<div class="phead spread"><div><h1>Approvals</h1><div class="small muted">Open practical papers for students who passed their theory, and allow exam retakes. Each student is emailed automatically.</div></div>
    <button class="btn" id="apR">↻ Refresh</button></div>
    <div id="ap0"><div class="spin"></div></div><div id="ap1" class="mt32"><div class="spin"></div></div><div id="ap2" class="mt32"><div class="spin"></div></div><div id="ap3" class="mt32"><div class="spin"></div></div>`);
  $('#apR').onclick = approve;
  rpc('exam_admin_voice_list', { p_days: 14 }).then((V) => {
    const box = $('#ap0'); if (!box) return;
    box.innerHTML = `<h3>🎙 Voice heard during exams · last 14 days · ${V.length}</h3>
      <p class="small muted">Speech was picked up by the student's microphone (the student, someone else, or a phone/AI voice assistant). Press <b>▶ Review</b> to play the clips and see time spent on each question. Nothing is decided automatically — you judge.</p>
      ${V.length ? `<div class="tscroll mt8" style="max-height:none"><table class="tbl"><tr><th>Student</th><th>Subject</th><th>Times heard</th><th>At questions</th><th>Result</th><th>Last</th><th></th></tr>
        ${V.map((x) => `<tr><td><a href="#" data-stu="${x.student_id}"><b>${esc(x.name)}</b></a>${x.test ? ' <span class="pill">test</span>' : ''}<div class="tiny dim">${esc(x.email)}</div></td><td>${esc(x.subject)}</td>
          <td><b>${x.voice}</b> <span class="tiny dim">· ${x.clips} clip${x.clips === 1 ? '' : 's'}</span></td><td class="small">${(x.qs || []).filter((q) => q != null).sort((a, b) => a - b).map((q) => 'Q' + q).join(', ') || '—'}</td>
          <td class="small">${x.status === 'done' ? (x.held ? 'on hold' : `${esc(x.grade || '')} · ${x.score ?? 0}/${x.max ?? 0}`) : esc(x.status)}</td><td class="small">${fmtDT(x.last)}</td>
          <td><button class="btn sm pri" data-ev="${x.attempt_id}" data-done="${x.status === 'done' ? 1 : 0}">▶ Review</button></td></tr>`).join('')}</table></div>` : '<div class="empty mt8">No speech heard in any exam.</div>'}`;
    $$('#ap0 [data-stu]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); studentDrawer(a.dataset.stu, approve); }));
    $$('#ap0 [data-ev]').forEach((b) => (b.onclick = () => (b.dataset.done === '1' ? reportModal(b.dataset.ev) : voiceModal(b.dataset.ev))));
  }).catch(() => { const box = $('#ap0'); if (box) box.innerHTML = ''; });
  let P = [], R = [];
  const all = (box, attr) => { const c = $(`#${box} [data-all]`); if (c) c.onchange = () => $$(`#${box} [${attr}]`).forEach((x) => (x.checked = c.checked)); };
  let B = [];
  try { [P, R, B] = await Promise.all([rpc('exam_admin_prac_pending'), rpc('exam_admin_retake_list'), rpc('exam_admin_blocked_list')]); } catch (e) { return toast(errText(e), 'bad'); }
  $('#ap3').innerHTML = `<div class="spread"><h3>⛔ Exams on hold (blocked) · ${B.length}</h3>${B.length ? '<button class="btn pri" id="ubGo">Release selected</button>' : ''}</div>
    <p class="small muted">Blocked from a student's page (Eligibility → Block), e.g. for misconduct. Releasing emails the student that they may request a retake. Students can also request one while blocked — it arrives in Requests.</p>
    ${B.length ? `<div class="tscroll mt8" style="max-height:none"><table class="tbl"><tr><th><input type="checkbox" data-all></th><th>Student</th><th>Subject</th><th>Since</th><th>Student's request</th></tr>
      ${B.map((x, i) => `<tr><td><input type="checkbox" data-ub="${i}"></td><td><a href="#" data-stu="${x.student_id}"><b>${esc(x.name)}</b></a><div class="tiny dim">${esc(x.email)}</div></td><td>${esc(x.subject)}</td>
        <td class="small">${fmtDT(x.since)}${x.by ? '<div class="tiny dim">' + esc(x.by) + '</div>' : ''}</td><td class="small">${x.request ? esc(x.request) : '<span class="dim">—</span>'}</td></tr>`).join('')}</table></div>` : '<div class="empty mt8">No exams are on hold.</div>'}`;
  all('ap3', 'data-ub');
  $$('#ap3 [data-stu]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); studentDrawer(a.dataset.stu, approve); }));
  $('#ubGo') && ($('#ubGo').onclick = async () => {
    const items = $$('#ap3 [data-ub]:checked').map((c) => B[+c.dataset.ub]).map((x) => ({ student_id: x.student_id, subject_id: x.subject_id }));
    if (!items.length) return toast('Tick at least one.', 'bad');
    run(() => rpc('exam_admin_unblock', { p_items: items }), 'Released — students emailed', approve);
  });
  $('#ap1').innerHTML = `<div class="spread"><h3>🎨 Practical papers to open · ${P.length}</h3>${P.length ? '<button class="btn pri" id="apGo">Open selected practicals</button>' : ''}</div>
    <p class="small muted">These students passed every theory exam the practical needs. Opening it emails them that the paper is available; results still wait for all assignments.</p>
    ${P.length ? `<div class="tscroll mt8" style="max-height:none"><table class="tbl"><tr><th><input type="checkbox" data-all></th><th>Student</th><th>Course</th><th>Practical</th><th>Theory passed</th></tr>
      ${P.map((x, i) => `<tr><td><input type="checkbox" data-pp="${i}"></td><td><b>${esc(x.name)}</b><div class="tiny dim">${esc(x.email)}</div></td><td class="small">${esc(x.course)}</td>
        <td>${x.module && x.paper ? `M${esc(x.module)} · P${esc(x.paper)} · ` : ''}${esc(x.title)}</td><td class="small">${esc(x.reqs || '')}</td></tr>`).join('')}</table></div>` : '<div class="empty mt8">Nobody is waiting for a practical paper.</div>'}`;
  all('ap1', 'data-pp');
  $('#apGo') && ($('#apGo').onclick = async () => {
    const items = $$('#ap1 [data-pp]:checked').map((c) => P[+c.dataset.pp]).map((x) => ({ student_id: x.student_id, paper_id: x.paper_id }));
    if (!items.length) return toast('Tick at least one student.', 'bad');
    if (!(await confirmBox(`Open ${items.length} practical paper(s)?`, 'The students get an email that their practical exam is available.', 'Open papers'))) return;
    run(() => rpc('exam_admin_prac_approve', { p_items: items }), 'Practicals opened — students emailed', approve);
  });
  const HOW = { submitted: 'Submitted', time_up: 'Time ran out', admin_ended: 'Ended by admin', face_limit: 'Camera warnings (auto-submitted)' };
  $('#ap2').innerHTML = `<div class="spread"><h3>🔁 Allow a retake · ${R.length}</h3>${R.length ? '<button class="btn pri" id="rtGo">Allow retake for selected</button>' : ''}</div>
    <p class="small muted">Students whose last exam was not passed, or was auto-submitted / ended. Allowing a retake adds one attempt and emails them to book a new date.</p>
    ${R.length ? `<label class="lb">Note to the students (optional)</label><input class="inp" id="rtN" maxlength="300" placeholder="e.g. Please keep your face in the camera and stay on the exam screen this time.">
      <div class="tscroll mt8" style="max-height:none"><table class="tbl"><tr><th><input type="checkbox" data-all></th><th>Student</th><th>Subject</th><th>Result</th><th>How it ended</th><th>Warnings</th><th>Attempts</th><th>When</th></tr>
      ${R.map((x, i) => `<tr><td><input type="checkbox" data-rt="${i}"></td><td><b>${esc(x.name)}</b><div class="tiny dim">${esc(x.email)}</div></td><td>${esc(x.subject)}</td>
        <td>${x.grade ? `<b>${esc(x.grade)}</b> ` : ''}${x.score ?? 0}/${x.max ?? 0}</td><td class="small">${esc(HOW[x.how] || x.how || '')}</td>
        <td>${x.violations}${x.face ? ' + ' + x.face + ' face' : ''}</td><td>${x.used}/${x.max_attempts}</td><td class="small">${fmtDT(x.at)}</td></tr>`).join('')}</table></div>` : '<div class="empty mt8">No failed or interrupted exams.</div>'}`;
  all('ap2', 'data-rt');
  $('#rtGo') && ($('#rtGo').onclick = async () => {
    const items = $$('#ap2 [data-rt]:checked').map((c) => R[+c.dataset.rt]).map((x) => ({ student_id: x.student_id, subject_id: x.subject_id }));
    if (!items.length) return toast('Tick at least one student.', 'bad');
    if (!(await confirmBox(`Allow ${items.length} retake(s)?`, 'Each student gets one more attempt and an email to book a new date.', 'Allow retake'))) return;
    run(() => rpc('exam_admin_retake', { p_items: items, p_note: $('#rtN').value.trim() || null }), 'Retakes allowed — students emailed', approve);
  });
}

// ================================================================= dashboard
let PC = {};
async function dash() {
  const draw = async () => {
    try { [ME, PC] = await Promise.all([rpc('exam_admin_overview'), rpc('exam_admin_prac_counts').catch(() => ({}))]); } catch (e) { return toast(errText(e), 'bad'); }
    const c = ME.counts;
    const off = Date.parse(ME.server_now) - Date.now();
    frame(`
      <div class="phead spread"><div><h1>Exam control room</h1><div class="small muted">Auto-refreshes every 15 seconds · ${fmtDT(ME.server_now)}</div></div>
        <div class="row"><button class="btn pri" id="grpX">${IC.group} Group exam</button><a class="btn" href="#/slots">${IC.cal} Slot</a><a class="btn" href="#/students">${IC.users} Students & unlocks</a></div></div>
      <div class="grid kpi">
        <div><b>${c.students}</b><small>Students on portal</small></div>
        <div><b>${c.active}</b><small>Active students</small><i>in progress · on hold</i></div>
        <div><b>${c.logged_in}</b><small>Have logged in</small></div>
        <a href="#/wall" class="${c.live ? 'hot' : ''}" style="text-decoration:none;color:inherit"><b>${c.live}</b><small>Live exams now</small>${c.paused ? `<i>${c.paused} paused</i>` : '<i>open camera wall ›</i>'}</a>
        <div><b>${c.done_today}</b><small>Finished today</small></div>
        <div><b>${c.done ? Math.round((c.passed / c.done) * 100) : 0}%</b><small>Pass rate</small><i>${c.passed} of ${c.done} exams · test student excluded</i></div>
        <a href="#/requests" class="${c.requests + c.claims ? 'hot' : ''}" style="text-decoration:none;color:inherit"><b>${c.requests + c.claims}</b><small>Requests waiting</small>${c.claims ? `<i>${c.claims} account links</i>` : ''}</a>
        <a href="#/subs" style="text-decoration:none;color:inherit"><b>${c.submissions}</b><small>Assignments to review</small></a>
        <div><b>${c.today}</b><small>Exam slots today</small></div>
        <a href="#/prac" class="${PC.submitted ? 'hot' : ''}" style="text-decoration:none;color:inherit"><b>${PC.submitted || 0}</b><small>Practicals to mark</small>${PC.in_progress ? `<i>${PC.in_progress} in progress</i>` : ''}</a>
      </div>
      ${ME.upcoming?.length ? `<div class="card mt24"><div class="spread"><h3>Next 48 hours</h3><a class="small" href="#/slots">All slots ›</a></div>
        <div class="tscroll mt16" style="max-height:320px"><table class="tbl"><tr><th>When</th><th>Subject</th><th>Students</th></tr>
        ${ME.upcoming.map((u) => `<tr><td style="white-space:nowrap">${fmtRange(u.starts_at, u.ends_at)}</td><td>${esc(u.subject || 'Any')}</td><td class="small">${esc((u.names || []).join(', '))}</td></tr>`).join('')}</table></div></div>` : ''}
      <div class="card mt24"><div class="spread"><h3>Live exams</h3><span class="small muted">Max 20 at a time</span></div>
        ${ME.live.length ? `<div class="tscroll mt16" style="max-height:none"><table class="tbl"><tr><th>Student</th><th>Subject</th><th>Level</th><th>Answered</th><th>Warnings</th><th>Time left</th><th>Status</th><th></th></tr>
        ${ME.live.map((l) => `<tr><td><a href="#" data-stu="${l.student_id}"><b>${esc(l.name)}</b></a><div class="tiny dim">${esc(l.email)}</div></td>
          <td>${esc(l.subject)}</td><td>${LV[l.level]}</td><td>${l.answered}/${l.total}</td>
          <td><span class="pill ${l.violations ? 'warn' : ''}">${l.violations}</span></td>
          <td style="font-variant-numeric:tabular-nums"><b data-dl="${l.deadline_at}">${mmss(Date.parse(l.deadline_at) - Date.now() - off)}</b></td>
          <td>${liveStatus(l)}${l.request ? ` <span class="pill warn">asks +${l.request} min</span>` : ''}</td>
          <td><div class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm ${l.request || l.hold_reason ? 'pri' : ''}" data-act="time" data-a="${l.attempt_id}">⏱ Time</button>
            <button class="btn sm bad" data-act="end" data-a="${l.attempt_id}">End</button></div></td></tr>`).join('')}</table></div>`
        : '<div class="empty mt16">Nobody is writing an exam right now.</div>'}</div>
      <div id="heldBox"></div><div id="planBox"></div>
      <div class="grid mt24" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr)">
        <div><h3>Courses</h3><div class="grid courses">${ME.courses.map((co) => `
          <a class="ccard" data-fam="${co.family}" href="#/students/${encodeURIComponent(co.id)}" style="text-decoration:none;min-height:150px">
            <h3>${esc(co.name)}</h3><div class="row" style="gap:6px;flex-wrap:wrap"><span class="pill">${co.students} students</span>
            <span class="pill info">${co.active} active</span><span class="pill ok">${co.done} exams done</span></div></a>`).join('')}</div></div>
        <div><h3>Activity</h3><div class="feed mt16">${ME.feed.map((f) => `<div><span class="pill ${feedCls(f.kind)}">${esc(f.kind.replace('_', ' '))}</span>
          <span style="flex:1;min-width:0"><b>${esc(f.name || '—')}</b> ${f.subject ? '· ' + esc(f.subject) : ''}${feedDetail(f)}</span><span class="tiny dim">${ago(f.at)}</span></div>`).join('') || '<div class="empty">No activity yet.</div>'}</div></div>
      </div>`);
    $$('[data-stu]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); studentDrawer(a.dataset.stu); }));
    $$('[data-act]').forEach((b) => (b.onclick = () => attemptAction(b.dataset.a, b.dataset.act, draw)));
    $('#grpX').onclick = () => groupExam(draw);
    heldCard(); planCard(draw); feedCard(); loginsCard();
    if (!S.toured) { S.toured = true; setTimeout(() => { if (!$('.ov') && !$('.drawer')) runTour(false); }, 1000); }
  };
  await draw();
  timer = setInterval(() => {
  // never redraw out from under someone who is reading or typing
  if ($('.ov') || $('.drawer')) return;
  if (document.querySelector('details[open]')) return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (window.getSelection && String(window.getSelection()).length > 2) return;
  if (S.tab === 'dash') draw();
}, 30000);
}
setInterval(() => $$('[data-dl]').forEach((b) => (b.textContent = mmss(Date.parse(b.dataset.dl) - Date.now()))), 1000);
const feedCls = (k) => ({ violation: 'warn', paused: 'bad', finished: 'ok', start: 'info', absence_request: 'warn', booking_request: 'warn', booking_approved: 'ok', assignment_submit: 'info', claim: 'warn', admin: 'mark' }[k] || '');
const feedDetail = (f) => {
  const d = f.detail || {};
  if (f.kind === 'violation') return ` · ${esc(d.kind)} #${d.n ?? d.face}${d.face ? ' (face)' : ''}`;
  if (f.kind === 'finished') return ` · <b>${esc(d.grade)}</b> ${d.score}/${d.max}${d.held ? ' · held' : ''}${d.how === 'face_limit' ? ' · face limit' : ''}`;
  if (f.kind === 'start') return ` · ${esc(d.level || '')}`;
  if (f.kind === 'login' && d.registered === false) return ' · <span style="color:#ffb3c0">not registered</span>';
  if (f.kind === 'admin') return ` · ${esc(d.action || '')}`;
  if (f.kind === 'booking_request') return ` · ${d.at ? fmtDT(d.at) : ''} ${d.kind && d.kind !== 'new' ? '(' + esc(d.kind) + ')' : ''}`;
  if (f.kind === 'booking_approved') return ` · ${d.at ? fmtDT(d.at) : ''}`;
  if (f.kind === 'assignment_submit') return ` · ${esc(d.code || '')}`;
  return '';
};

const liveStatus = (l) => l.hold_reason === 'disconnected' ? '<span class="pill bad">On hold · went offline</span>'
  : l.hold_reason === 'scheduled' ? `<span class="pill info">Reopens ${fmtDT(l.resume_at)}</span>`
  : l.status === 'paused' ? '<span class="pill bad">Paused · warnings</span>'
  : l.offline ? `<span class="pill warn">Offline ${Math.max(1, Math.round((Date.now() - Date.parse(l.last_seen)) / 60000))} min</span>`
  : '<span class="pill ok"><span class="dot pulse"></span>Writing</span>';

// add time now, or reopen at a set time — shows how much time the student has already used
async function timeDialog(id, after) {
  let I; try { I = await rpc('exam_admin_attempt_info', { p_attempt: id }); } catch (e) { return toast(errText(e), 'bad'); }
  const pend = (I.requests || []).find((r) => r.status === 'pending');
  const hold = I.hold_reason === 'disconnected' ? 'On hold — time ran out while offline' : I.hold_reason === 'scheduled' ? `Reopens ${fmtDT(I.resume_at)}` : I.status === 'paused' ? 'Paused (warnings)' : 'Writing';
  let mins = pend ? pend.minutes : Math.max(15, Math.ceil((I.left_min || 0) / 5) * 5);
  const local = (d) => { const t = new Date(d.getTime() + 330 * 60000); return t.toISOString().slice(0, 16); };
  const m = modal(`<h2>Exam time · ${esc(I.name)}</h2><div class="small muted">${esc(I.subject)} · ${esc(I.level)} · ${esc(I.email)}</div>
    <div class="grid kpi mt16" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr))">
      <div><b>${I.used_min} min</b><small>Time used (of ${I.duration}${I.extra_min ? ' + ' + I.extra_min : ''})</small></div>
      <div><b>${I.left_min} min</b><small>Left at last activity</small></div>
      <div><b>${I.answered}/${I.total}</b><small>Answered</small></div>
      <div><b>${I.violations}${I.face_violations ? ' · ' + I.face_violations + ' face' : ''}</b><small>Warnings</small></div></div>
    <div class="small mt16"><span class="pill">${esc(hold)}</span> Started ${fmtDT(I.started_at)}${I.last_seen ? ` · last active ${fmtDT(I.last_seen)}${I.offline_min > 1 ? ` (${I.offline_min} min ago)` : ''}` : ''}</div>
    ${(I.requests || []).length ? `<div class="mt16">${I.requests.map((r) => `<div class="small" style="padding:8px 10px;border:1px solid var(--line);border-radius:10px;margin-top:6px">
      <b>${r.status === 'pending' ? 'Asks' : esc(r.status)} +${r.minutes} min</b> · ${fmtDT(r.at)}<div class="muted">${esc(r.reason || '')}</div></div>`).join('')}</div>` : ''}
    <label class="lb">Minutes to add</label>
    <div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" id="tm" type="number" min="1" max="300" value="${mins}" style="width:110px">
      ${[15, 20, 30, 50].map((n) => `<button class="btn sm" data-add="${n}">+${n}</button>`).join('')}<button class="btn sm ghost" data-add="0">Reset</button></div>
    <div class="tiny dim mt8">Added on top of any time still left on the clock.</div>
    <label class="lb">When can the student continue?</label>
    <label class="row small" style="gap:8px"><input type="radio" name="tw" value="now" checked> Reopen now</label>
    <label class="row small mt8" style="gap:8px"><input type="radio" name="tw" value="later"> Reopen at <input class="inp" id="tat" type="datetime-local" value="${local(new Date(Date.now() + 86400000))}" style="width:auto;padding:6px 10px"> IST</label>
    <label class="lb">Note to the student (optional)</label><input class="inp" id="tn" maxlength="300" placeholder="e.g. Please sit near your router this time.">
    <div class="row mt24" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
      ${pend ? '<button class="btn ghost bad" data-dec>Decline request</button>' : '<span></span>'}
      <div class="row" style="gap:8px"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Add time</button></div></div>`, 'wide');
  $$('[data-add]', m.el).forEach((b) => (b.onclick = () => { const n = +b.dataset.add; $('#tm', m.el).value = n ? (+$('#tm', m.el).value || 0) + n : 0; }));
  m.el.querySelector('[data-x]').onclick = m.close;
  const dec = m.el.querySelector('[data-dec]');
  if (dec) dec.onclick = () => { m.close(); run(() => rpc('exam_admin_time', { p_attempt: id, p_minutes: 0, p_at: null, p_request: pend.id, p_note: $('#tn', m.el).value.trim() || null }), 'Request declined — student emailed', after); };
  m.el.querySelector('[data-ok]').onclick = () => {
    const n = +$('#tm', m.el).value;
    if (!(n >= 1 && n <= 300)) return toast('Enter 1–300 minutes.', 'bad');
    const later = m.el.querySelector('input[name=tw]:checked').value === 'later';
    const at = later ? new Date($('#tat', m.el).value + ':00+05:30') : null;
    if (later && !(at > new Date())) return toast('Pick a future date and time.', 'bad');
    m.close();
    run(() => rpc('exam_admin_time', { p_attempt: id, p_minutes: n, p_at: at ? at.toISOString() : null, p_request: pend ? pend.id : null, p_note: $('#tn', m.el).value.trim() || null }),
      later ? `+${n} min · reopens ${fmtDT(at)} — student emailed` : `+${n} min · exam open now — student emailed`, after);
  };
}

async function attemptAction(id, act, after) {
  if (act === 'time') return timeDialog(id, after);
  if (act === 'end') {
    if (!(await confirmBox('End this exam now?', 'It will be scored on the answers given so far.', 'End exam', true))) return;
    return run(() => rpc('exam_admin_attempt', { p_attempt: id, p_action: 'end', p_minutes: 0 }), 'Exam ended', after);
  }
  const m = modal(`<h2>${act === 'resume' ? 'Resume paused exam' : 'Give extra time'}</h2>
    <p class="muted">${act === 'resume' ? 'The student can continue. Optionally add minutes to cover the paused time.' : 'Add minutes to this student\'s timer.'}</p>
    <label class="lb">Extra minutes</label><select class="inp" id="mins">${[0, 5, 10, 15, 20, 30].map((n) => `<option ${n === (act === 'resume' ? 0 : 10) ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>${act === 'resume' ? 'Resume exam' : 'Add time'}</button></div>`);
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = () => { const n = +$('#mins', m.el).value; m.close();
    run(() => rpc('exam_admin_attempt', { p_attempt: id, p_action: act, p_minutes: n }), act === 'resume' ? 'Exam resumed' : `+${n} minutes added`, after); };
}
async function run(fn, okMsg, after) {
  try { await fn(); if (okMsg) toast(okMsg, 'ok'); after && (await after()); } catch (e) { toast(errText(e), 'bad'); }
}

// ================================================================= batches (from the Subject Ledger) + batch notices
const CLOSE_LINE = 'We would be grateful if you could reply to this email, or let your faculty or the Academic Head know, once you have seen these updates.';
const bName = (t) => String(t || '').replace(/\s*\([^)]*\)\s*$/, '');
const dd = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }) : '—');
async function batches() {
  S.bsc = S.bsc || 'current';
  frame(`<div class="phead"><h1>Batches</h1><div class="small muted">From the Subject Ledger (“Ledger Subjects”), refreshed by ExamSync. Open a batch to see its students and send them a notice — each student gets their own email.</div></div>
    <div class="toolbar"><select class="inp" id="bsc"><option value="current" ${S.bsc === 'current' ? 'selected' : ''}>Running & upcoming</option><option value="all" ${S.bsc === 'all' ? 'selected' : ''}>All batches</option></select>
      <input class="inp" id="bq" placeholder="Search batch, subject or faculty" style="flex:1" value="${esc(S.bq || '')}"></div>
    <div id="bl"><div class="spin"></div></div><h3 class="mt32">Notices sent</h3><div id="blog"><div class="spin"></div></div>`);
  $('#bsc').onchange = (e) => { S.bsc = e.target.value; batches(); };
  let d; try { d = await rpc('exam_admin_batches'); } catch (e) { $('#bl').innerHTML = `<div class="empty">${esc(errText(e))}</div>`; return; }
  const draw = () => {
    const q = (S.bq || '').toLowerCase();
    const L = d.batches.filter((b) => (S.bsc === 'all' || b.cur) && (!q || [b.tab, b.subject, b.faculty].join(' ').toLowerCase().includes(q)));
    $('#bl').innerHTML = !d.gen ? '<div class="empty">No batches yet. Paste the new ExamSync.gs and run <b>batchSyncNow</b> once.</div>' : `<div class="tiny dim">Last ledger sync ${d.synced ? ago(d.synced) : '—'} · ${L.length} batch(es)</div>
      <div class="tscroll mt8" style="max-height:none"><table class="tbl"><tr><th>Batch</th><th>Subject</th><th>Faculty</th><th>Dates</th><th>Status</th><th>Students</th><th></th></tr>
      ${L.map((b) => `<tr><td><b>${esc(bName(b.tab))}</b></td><td class="small">${esc(b.subject || '')}</td><td class="small">${esc(b.faculty || '—')}</td>
        <td class="small">${dd(b.starts)} → ${dd(b.ends)}</td><td><span class="pill ${b.cur ? 'ok' : ''}">${esc(b.status || '—')}</span></td>
        <td class="small">${b.members}${b.linked < b.members ? ` <span class="dim">(${b.members - b.linked} not on portal)</span>` : ''} · ${b.logged_in} signed in</td>
        <td><button class="btn sm pri" data-bt="${esc(b.tab)}">Open</button></td></tr>`).join('') || '<tr><td colspan="7" class="dim">No batches match.</td></tr>'}</table></div>`;
    $$('[data-bt]').forEach((x) => (x.onclick = () => batchModal(d.batches.find((b) => b.tab === x.dataset.bt))));
  };
  $('#bq').oninput = (e) => { S.bq = e.target.value; draw(); };
  draw();
  notesLog('#blog');
}
async function notesLog(sel) {
  try {
    const L = await rpc('exam_admin_notes_log');
    $(sel).innerHTML = L.length ? `<div class="tscroll" style="max-height:340px"><table class="tbl"><tr><th>When</th><th>To</th><th>Subject</th><th>Sent</th></tr>
      ${L.map((n) => `<tr><td class="small">${fmtDT(n.at)}</td><td class="small">${n.kind === 'staff' ? '👤 Faculty · ' : '👥 '}${esc(bName(n.target))}</td><td class="small"><b>${esc(n.subject)}</b><div class="tiny dim">${esc(String(n.body || '').slice(0, 140))}</div></td>
        <td class="small">${n.sent}${(n.skipped || []).length ? `<div class="tiny dim">skipped: ${n.skipped.map(esc).join(', ')}</div>` : ''}</td></tr>`).join('')}</table></div>` : '<div class="empty">Nothing sent yet.</div>';
  } catch (e) { $(sel).innerHTML = `<div class="empty">${esc(errText(e))}</div>`; }
}
async function batchModal(b) {
  const m = modal(`<div class="spin"></div>`, 'wide');
  let mem; try { mem = await rpc('exam_admin_batch', { p_tab: b.tab }); } catch (e) { m.close(); return toast(errText(e), 'bad'); }
  const nm = bName(b.tab);
  m.el.querySelector('.modal').innerHTML = `<h2>${esc(nm)}</h2><div class="small muted">${esc(b.subject || '')} · ${esc(b.faculty || 'no faculty')} · ${dd(b.starts)} → ${dd(b.ends)} · ${esc(b.status || '')}${b.link ? ` · <a href="${esc(b.link)}" target="_blank" rel="noopener">attendance sheet ↗</a>` : ''}</div>
    <div class="spread mt16"><b class="small">Students (${mem.length})</b><label class="small row" style="gap:6px"><input type="checkbox" id="bmAll" checked> Select all who can be emailed</label></div>
    <div class="picklist" style="max-height:220px">${mem.map((x, i) => `<label title="${esc(x.email || '')}"><input type="checkbox" data-mi="${i}" ${x.contact ? 'checked' : 'disabled'}> ${esc(x.name)}
      <span class="tiny dim">${!x.student_id ? '· not on the portal' : !x.contact ? '· no contact' : x.logins ? '· signed in' : '· never signed in'}${x.attendance != null ? ' · ' + Math.round(x.attendance) + '%' : ''}</span></label>`).join('')}</div>
    <label class="lb">Email subject</label><input class="inp" id="bmS" maxlength="140" value="${esc(`${b.subject || 'Batch'} · update for your batch`)}">
    <label class="lb">Message (each student gets their own email, starting “Dear &lt;name&gt;,”)</label>
    <textarea class="inp" id="bmB" rows="7" maxlength="4000" placeholder="What is new for this batch — e.g. new assignments are on the portal, exam dates are open, a class change…"></textarea>
    <div class="tiny dim mt8">Added at the end automatically: “${esc(CLOSE_LINE)}”</div>
    <div class="row mt24" style="justify-content:flex-end;flex-wrap:wrap;gap:8px"><button class="btn ghost" data-x>Close</button><button class="btn" id="bmW">Copy WhatsApp text</button><button class="btn" id="bmP">Preview email</button><button class="btn pri" id="bmG">Send emails</button></div>`;
  const pick = () => $$('[data-mi]', m.el).filter((x) => x.checked).map((x) => mem[+x.dataset.mi]);
  $('#bmAll', m.el).onchange = (e) => $$('[data-mi]', m.el).forEach((x) => { if (!x.disabled) x.checked = e.target.checked; });
  m.el.querySelector('[data-x]').onclick = m.close;
  const body = () => $('#bmB', m.el).value.trim();
  $('#bmP', m.el).onclick = () => {
    const first = pick()[0];
    const pm = modal(`<div class="small muted">Preview · to ${esc(first?.email || 'student')}</div><h2>${esc($('#bmS', m.el).value)}</h2>
      <div class="card mt8" style="white-space:pre-wrap">Dear ${esc(first?.name || 'Student')},

${esc(body() || '(your message)')}

<span class="small muted">Batch: ${esc(nm)}${b.faculty ? ' · Faculty: ' + esc(b.faculty) : ''}</span>

${esc(CLOSE_LINE)}

Warm regards,
Academic Head · ZICA Pune</div>
      <div class="row mt16" style="justify-content:flex-end"><button class="btn pri" data-x>Back</button></div>`);
    pm.el.querySelector('[data-x]').onclick = pm.close;
  };
  $('#bmW', m.el).onclick = async () => {
    const names = pick().map((x) => '• ' + x.name).join('\n');
    const t = `*${nm}*\n\n${body() || ''}\n\n${names}\n\n${CLOSE_LINE}\n— Academic Head, ZICA Pune`;
    try { await navigator.clipboard.writeText(t); toast('WhatsApp text copied. Tag each student by name in the group.', 'ok'); } catch { toast('Could not copy — select and copy manually.', 'bad'); }
  };
  $('#bmG', m.el).onclick = async () => {
    const L = pick();
    if (!L.length) return toast('Select at least one student.', 'bad');
    if (!body()) return toast('Write the message first.', 'bad');
    if (!(await confirmBox(`Send to ${L.length} student(s)?`, `Each gets a separate email. About ${L.length} of today's ~100 Gmail emails; anything over the limit goes out automatically the next day.`, 'Send'))) return;
    try {
      const r = await rpc('exam_admin_batch_notify', { p_tab: b.tab, p_subject: $('#bmS', m.el).value.trim(), p_body: body(), p_ids: L.map((x) => x.student_id) });
      m.close(); toast(`Queued ${r.sent} email(s)${r.skipped.length ? ` · skipped ${r.skipped.length} (no contact)` : ''}.`, 'ok'); notesLog('#blog');
    } catch (e) { toast(errText(e), 'bad'); }
  };
}

// ================================================================= students matrix
async function students() {
  frame(`<div class="phead"><h1>Students & exam unlocks</h1><div class="small muted">Tap a cell to unlock / lock, set a fixed level or give an extra attempt. Tap a name for the full record.</div></div>
    <div class="toolbar"><select class="inp" id="fc"><option value="">All courses</option>${META.courses.map((c) => `<option value="${c.id}" ${S.course === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <select class="inp" id="fs">${[['active', 'Active (in progress / on hold)'], ['completed', 'Completed / placed'], ['all', 'All statuses']].map(([v, t]) => `<option value="${v}" ${S.scope === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <input class="inp" id="fq" placeholder="Search name or email" value="${esc(S.q)}" style="flex:1">
      <button class="btn" id="addStu">+ Add student</button></div>
    <div id="mx"><div class="spin"></div></div>`);
  $('#fc').onchange = (e) => { S.course = e.target.value; S.sel.clear(); location.hash = '#/students/' + encodeURIComponent(S.course); };
  $('#fs').onchange = (e) => { S.scope = e.target.value; S.sel.clear(); load(); };
  $('#fq').oninput = (e) => { S.q = e.target.value; draw(); };
  $('#addStu').onclick = () => studentForm(null, load);
  let D = null;
  const load = async () => {
    $('#mx').innerHTML = '<div class="spin"></div>';
    try { D = await rpc('exam_admin_course', { p_course: S.course || null, p_scope: S.scope }); } catch (e) { return toast(errText(e), 'bad'); }
    draw();
  };
  const draw = () => {
    if (!D) return;
    const q = S.q.trim().toLowerCase();
    const rows = D.students.filter((s) => !q || s.name.toLowerCase().includes(q) || s.email.includes(q));
    const subs = D.subjects;
    $('#mx').innerHTML = !rows.length ? '<div class="empty">No students match.</div>' : `
      <div class="small muted" style="margin-bottom:8px">${rows.length} students · ${subs.length} subjects ·
        <span class="cb open" style="display:inline-grid;place-items:center;height:20px;width:auto;padding:0 6px">open</span> unlocked ·
        <span class="cb lk" style="display:inline-grid;place-items:center;height:20px;width:30px"></span> locked ·
        <span class="cb ext" style="display:inline-grid;place-items:center;height:20px;width:auto;padding:0 6px">✓</span> done earlier ·
        <span class="cb req" style="display:inline-grid;place-items:center;height:20px;width:auto;padding:0 6px">REQ</span> date requested ·
        corner dot = override</div>
      <div class="tscroll"><table class="tbl matrix"><tr><th class="nm"><label class="row" style="gap:8px"><input type="checkbox" id="all"> Student</label></th><th>Status</th><th>ID</th><th>Logins</th>
        ${subs.map((s) => `<th class="sub" title="${esc(s.name)}">${esc(s.short || s.name)}</th>`).join('')}</tr>
      ${rows.map((s) => `<tr><td class="nm"><div class="row" style="gap:8px"><input type="checkbox" data-sel="${s.id}" ${S.sel.has(s.id) ? 'checked' : ''}>
          <div class="who2" data-stu="${s.id}"><b>${esc(s.name)}${s.test ? ' <span class="pill mark">test</span>' : ''}</b><span class="tiny dim">${esc(s.email)}</span></div></div></td>
        <td><span class="pill ${/progress/i.test(s.status) ? 'info' : /hold/i.test(s.status) ? 'warn' : ''}">${esc(shortStatus(s.status))}</span></td>
        <td class="tiny dim">${esc(s.code || '')}</td>
        <td class="small">${s.logins ? `${s.logins} · ${ago(s.last_login)}` : '<span class="dim">never</span>'}</td>
        ${subs.map((sj) => cellHtml(s, sj)).join('')}</tr>`).join('')}</table></div>
      <div class="bulk ${S.sel.size ? '' : 'hide'}" id="bulk"><b>${S.sel.size} selected</b>
        <select class="inp" id="bsub" style="width:auto">${subs.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}<option value="__all">All subjects shown</option></select>
        <button class="btn sm ok" data-b="unlock">Unlock</button><button class="btn sm" data-b="lock">Lock</button>
        <select class="inp" id="blv" style="width:auto"><option value="-">Level: keep</option><option value="">Student chooses</option><option value="easy">Fix Easy</option><option value="medium">Fix Medium</option><option value="hard">Fix Hard</option></select>
        <button class="btn sm" data-b="level">Apply level</button>
        <button class="btn sm" data-b="ext">Mark done earlier</button><button class="btn sm ghost" data-b="unext">Undo done</button>
        <select class="inp" id="bov" style="width:auto"><option value="auto">Eligibility: auto</option><option value="allow">Allow (skip order & assignments)</option><option value="block">Block</option></select>
        <button class="btn sm" data-b="ov">Apply</button>
        <button class="btn sm pri" data-b="slot">Schedule slot for them</button>
        <button class="btn sm ghost" data-b="clear">Clear</button></div>`;
    $$('[data-stu]').forEach((a) => (a.onclick = () => studentDrawer(a.dataset.stu, load)));
    $$('[data-cell]').forEach((b) => (b.onclick = () => cellModal(rows.find((r) => r.id === b.dataset.cell), b.dataset.sub, load)));
    $$('[data-sel]').forEach((c) => (c.onchange = () => { c.checked ? S.sel.add(c.dataset.sel) : S.sel.delete(c.dataset.sel); draw(); }));
    $('#all') && ($('#all').onchange = (e) => { rows.forEach((r) => (e.target.checked ? S.sel.add(r.id) : S.sel.delete(r.id))); draw(); });
    $$('[data-b]').forEach((b) => (b.onclick = () => bulk(b.dataset.b, subs, load)));
  };
  const bulk = async (act, subs, after) => {
    const ids = [...S.sel]; const sub = $('#bsub').value; const sjs = sub === '__all' ? subs.map((s) => s.id) : [sub];
    if (act === 'clear') { S.sel.clear(); return draw(); }
    if (act === 'slot') return slotForm({ members: ids, subject_id: sub === '__all' ? '' : sub }, () => { S.sel.clear(); load(); });
    let p;
    if (act === 'unlock') p = { unlocked: true }; else if (act === 'lock') p = { unlocked: false };
    else if (act === 'ext') p = { done_external: true, ext_note: 'Completed earlier' };
    else if (act === 'unext') p = { done_external: false };
    else if (act === 'ov') p = { override: $('#bov').value };
    else { const v = $('#blv').value; if (v === '-') return toast('Pick a level first'); p = { level_lock: v }; }
    await run(() => rpc('exam_admin_set_unlock', { p_students: ids, p_subjects: sjs, p }), `Updated ${ids.length} student(s)`, after);
  };
  load();
}
const shortStatus = (s) => String(s || '—').replace('Completed', 'Done').replace("Don't Need Job", 'No job').slice(0, 26);
const asgTxt = (c) => { const [ap, sub] = String(c.as || '0/0').split('/').map((x) => +x || 0); return `${sub} of ${c.ar} submitted · ${ap} of ${c.ar} approved`; };
function cellHtml(s, sj) {
  const c = s.cells[sj.id];
  if (!c) return `<td class="cell"><button class="cb" data-cell="${s.id}" data-sub="${sj.id}" title="Not unlocked">·</button></td>`;
  let cls = 'cb', txt = '';
  if (c.live) { cls += ' live'; txt = c.live === 'paused' ? 'PAUSE' : 'LIVE'; }
  else if (c.best) { cls += c.best.p ? ' pass' : ' fail'; txt = c.best.g; }
  else if (c.ext) { cls += ' ext'; txt = '✓'; }
  else if (c.bk) { cls += ' req'; txt = 'REQ'; }
  else if (c.u) { cls += ' open'; txt = c.ll ? c.ll[0].toUpperCase() : 'open'; }
  else cls += ' lk';
  if (c.ov === true) cls += ' ova'; else if (c.ov === false) cls += ' ovb';
  const tip = (c.best ? `${c.best.sc}/${c.best.mx} · ${c.best.lv} · ${c.n}/${c.ma} attempts` : `${c.u ? 'unlocked' : 'locked'} (${c.src || '—'}) · ${c.n}/${c.ma} attempts${c.ll ? ' · level ' + c.ll : ''}`)
    + (c.ext ? ' · done earlier' : '') + (c.ov === true ? ' · override: allow' : c.ov === false ? ' · override: block' : '')
    + (c.ar ? ` · assignments ${asgTxt(c)}` : '') + (c.tk ? ' · ticked in Summary' : '') + (c.bk ? ' · date requested' : '');
  return `<td class="cell"><button class="${cls}" data-cell="${s.id}" data-sub="${sj.id}" title="${esc(tip)}">${esc(txt)}</button></td>`;
}
function cellModal(s, sid, after) {
  const c = s.cells[sid] || { u: false, ma: 2, n: 0 };
  const m = modal(`<div class="small muted">${esc(s.name)}</div><h2>${esc(subjName(sid))}</h2>
    <div class="row" style="gap:6px;flex-wrap:wrap">${c.best ? `<span class="pill ${c.best.p ? 'ok' : 'bad'}">Best ${esc(c.best.g)} · ${c.best.sc}/${c.best.mx} · ${c.best.lv}</span>` : ''}
      <span class="pill">${c.n} of ${c.ma} attempts used</span>${c.src ? `<span class="pill">source: ${esc(c.src)}</span>` : ''}</div>
    ${c.ar ? `<div class="asgline mt16"><b>Assignments</b><span>${asgTxt(c)}</span><div class="prog"><i style="width:${Math.round(((+String(c.as || '0/0').split('/')[1] || 0) / c.ar) * 100)}%"></i></div></div>` : ''}
    ${c.ar ? `<button class="btn sm mt8" data-brief>⬇ Assignment briefs (PDF)</button> <button class="btn sm mt8" data-min title="Lets this student book the exam without the assignment minimum. Logged with your name and time.">✓ Mark bare minimum complete</button>` : ''}
    ${c.live ? '' : `<div class="setnow mt16"><div><b>${IC.cal} Schedule this exam</b><span>Open it now, or pick a date and time — ${esc(s.name.split(' ')[0])} gets an email.</span></div><button class="btn pri" data-setx>Set exam</button></div>`}
    <label class="lb">Exam access</label>
    <div class="row"><button class="btn ${c.u ? 'ok' : ''}" data-u="1">Unlocked</button><button class="btn ${!c.u ? 'bad' : ''}" data-u="0">Locked</button></div>
    <div class="two"><div><label class="lb">Level</label><select class="inp" id="ll"><option value="">Student chooses</option>
      ${['easy', 'medium', 'hard'].map((l) => `<option value="${l}" ${c.ll === l ? 'selected' : ''}>Fixed: ${LV[l]}</option>`).join('')}</select></div>
      <div><label class="lb">Attempts allowed</label><input class="inp" type="number" min="1" max="9" id="ma" value="${c.ma || 2}"></div></div>
    <div class="two"><div><label class="lb">Eligibility</label><select class="inp" id="ov">
        <option value="auto" ${c.ov == null ? 'selected' : ''}>Auto — course order + assignments</option>
        <option value="allow" ${c.ov === true ? 'selected' : ''}>Allow — skip order & assignment checks</option>
        <option value="block" ${c.ov === false ? 'selected' : ''}>Block — on hold</option></select></div>
      <div><label class="lb">Completed earlier (no exam needed)</label><label class="row small" style="height:46px"><input type="checkbox" id="ex" ${c.ext ? 'checked' : ''}> Mark this software as done</label></div></div>
    <div class="row mt24" style="justify-content:space-between;flex-wrap:wrap">${c.best ? `<button class="btn ghost" data-rep="${c.best.id}">View report</button>` : '<span></span>'}
      <div class="row"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div></div>`);
  let u = !!c.u;
  $$('[data-u]', m.el).forEach((b) => (b.onclick = () => { u = b.dataset.u === '1'; $$('[data-u]', m.el).forEach((x) => (x.className = 'btn ' + (x.dataset.u === '1' ? (u ? 'ok' : '') : (!u ? 'bad' : '')))); }));
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-rep]')?.addEventListener('click', () => { m.close(); reportModal(c.best.id); });
  m.el.querySelector('[data-min]')?.addEventListener('click', () => { if (!confirm(`Mark the assignment minimum as complete for ${s.name} · ${subjName(sid)}?`)) return; m.close();
    run(() => rpc('exam_admin_assign_skip', { p_student: s.id, p_subject: sid, p_skip: true }), 'Marked — the exam is open for booking', after); });
  m.el.querySelector('[data-brief]')?.addEventListener('click', async (e) => { e.target.disabled = true;
    try { const d = await rpc('exam_admin_assignments', { p_subject: sid }); const { briefPDF } = await import('./pdf.js?v=26'); await briefPDF({ subject: d.subject, items: d.items, student: s }); }
    catch (er) { toast(errText(er), 'bad'); } e.target.disabled = false; });
  m.el.querySelector('[data-setx]')?.addEventListener('click', () => { m.close();
    const subs = Object.entries(s.cells || {}).map(([id, x]) => ({ id, name: subjName(id), state: x.live ? 'live' : x.best ? (x.best.p ? 'done' : 'book') : x.u ? 'ready' : 'locked', used: x.n || 0, max_attempts: x.ma || 2, done_external: !!x.ext }));
    if (!subs.some((x) => x.id === sid)) subs.unshift({ id: sid, name: subjName(sid), state: 'locked', used: c.n || 0, max_attempts: c.ma || 2 });
    setExamModal({ student: s, subjects: subs }, sid, after); });
  m.el.querySelector('[data-ok]').onclick = () => { m.close();
    run(() => rpc('exam_admin_set_unlock', { p_students: [s.id], p_subjects: [sid], p: { unlocked: u, level_lock: $('#ll', m.el).value, max_attempts: +$('#ma', m.el).value || 2,
      override: $('#ov', m.el).value, done_external: $('#ex', m.el).checked, ...($('#ex', m.el).checked && !c.ext ? { ext_note: 'Completed earlier' } : {}) } }), 'Saved', after); };
}

// ---- voice clips + time per question
const secTxt = (n) => (n == null ? '—' : n >= 60 ? `${Math.floor(n / 60)}m ${String(n % 60).padStart(2, '0')}s` : `${n}s`);
function clipsHtml(E) {
  const C = (E.clips || []), heard = C.filter((c) => c.kind === 'voice'), files = C.filter((c) => c.path);
  if (!C.length) return '<div class="small muted mt8">🎙 No speech was heard in this exam.</div>';
  return `<div class="sec"><h4>🎙 Voice heard ${heard.length} time${heard.length === 1 ? '' : 's'}${heard.length ? ' · at ' + [...new Set(heard.map((c) => 'Q' + c.q))].join(', ') : ''}</h4>
    ${files.length ? `<div class="clips">${files.map((c) => `<div class="clip" data-clip="${esc(c.path)}" data-kind="${c.kind}">
      <div class="small"><b>${c.kind === 'av' ? '🎥 Video + sound' : '🔉 Sound just before'}</b> · Q${c.q ?? '?'}</div>
      <div class="pl tiny dim mt8">loading…</div><div class="t">${fmtDT(c.at)} · ${c.secs ?? '?'} s · ${Math.round((c.bytes || 0) / 1024)} KB</div></div>`).join('')}</div>`
      : '<div class="small muted">Speech was heard but no clip reached the server (old page, or upload failed).</div>'}</div>`;
}
async function bindClips(el) {
  const boxes = $$('[data-clip]', el); if (!boxes.length) return;
  let urls = [];
  try { const { data, error } = await sb.storage.from('exam-clips').createSignedUrls(boxes.map((b) => b.dataset.clip), 3600); if (error) throw error; urls = data || []; }
  catch (e) { boxes.forEach((b) => (b.querySelector('.pl').textContent = 'Could not load: ' + (e.message || e))); return; }
  boxes.forEach((b, i) => {
    const u = urls[i]?.signedUrl; const pl = b.querySelector('.pl');
    if (!u) { pl.textContent = 'File missing'; return; }
    pl.outerHTML = b.dataset.kind === 'av' ? `<video controls preload="metadata" playsinline src="${esc(u)}"></video>` : `<audio controls preload="metadata" src="${esc(u)}"></audio>`;
    // browser-recorded clips carry no length → find it once so the seek bar works
    const v = b.querySelector('video,audio');
    v.addEventListener('loadedmetadata', () => { if (v.duration === Infinity) { v.currentTime = 1e7; v.addEventListener('timeupdate', function f() { v.removeEventListener('timeupdate', f); v.currentTime = 0; }); } }, { once: true });
  });
}
async function voiceModal(attemptId) {
  let E; try { E = await rpc('exam_admin_evidence', { p_attempt: attemptId }); } catch (e) { return toast(errText(e), 'bad'); }
  const m = modal(`<div class="spread"><h2 style="margin:0">Voice clips</h2><button class="btn ghost" data-x>Close</button></div>${clipsHtml(E)}
    <div class="sec"><h4>Time on each question</h4><div class="small">${(E.times || []).map((t, i) => `Q${i + 1} ${secTxt(t)}`).join(' · ')}</div></div>`, 'wide');
  m.el.querySelector('[data-x]').onclick = m.close; bindClips(m.el);
}
async function reportModal(attemptId) {
  let r, E; try { [r, E] = await Promise.all([rpc('exam_result', { p_attempt: attemptId }), rpc('exam_admin_evidence', { p_attempt: attemptId }).catch(() => ({ times: [], clips: [] }))]); } catch (e) { return toast(errText(e), 'bad'); }
  const T = E.times || [], vq = new Set((E.clips || []).filter((c) => c.kind === 'voice').map((c) => c.q));
  const known = T.filter((x) => x != null), avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0;
  const m = modal(`<div class="spread"><div><div class="small muted">${esc(LV[r.level])} level · ${fmtDT(r.submitted_at)}</div><h2>${esc(r.subject)} — ${esc(r.grade)}</h2></div><button class="btn ghost" data-x>Close</button></div>
    <div class="row" style="gap:6px;flex-wrap:wrap"><span class="pill ${r.passed ? 'ok' : 'bad'}">${r.score}/${r.max} · ${r.percent}%</span><span class="pill">${r.correct} correct · ${r.answered} answered of ${r.total}</span>
      <span class="pill warn">${r.violations} warnings</span><span class="pill">${esc(r.how)}</span>${vq.size ? `<span class="pill bad">🎙 voice at ${vq.size} question${vq.size === 1 ? '' : 's'}</span>` : ''}
      ${known.length ? `<span class="pill">avg ${secTxt(Math.round(avg))} per question</span>` : ''}</div>
    ${clipsHtml(E)}
    ${r.review.map((q) => { const t = T[q.n - 1], slow = t != null && avg && t > Math.max(45, avg * 2.2);
      return `<div class="rv ${vq.has(q.n) ? 'voiceq' : ''}"><div class="spread"><b>Q${q.n} ${vq.has(q.n) ? '🎙' : ''}</b><div class="row" style="gap:6px"><span class="qt ${slow ? 'slow' : ''}" title="Time spent on this question">⏱ ${secTxt(t)}</span>
      <span class="pill ${q.your == null ? '' : q.your === q.correct ? 'ok' : 'bad'}">${q.your == null ? 'skipped' : q.your === q.correct ? '+' + q.marks : '0'}</span></div></div>
      <div class="small mt8">${esc(q.q)}</div>${q.options.map((o, i) => `<div class="o ${i === q.correct ? 'c' : i === q.your ? 'w' : ''}"><b>${'ABCD'[i]}</b> ${esc(o)}</div>`).join('')}</div>`; }).join('')}`, 'wide');
  m.el.querySelector('[data-x]').onclick = m.close; bindClips(m.el);
}

// ================================================================= student drawer
async function studentDrawer(id, after) {
  $('.drawer')?.remove();
  const d = document.createElement('div'); d.className = 'drawer'; d.innerHTML = '<div class="spin"></div>';
  document.body.appendChild(d);
  const close = () => { d.remove(); document.removeEventListener('keydown', esc1); after && after(); };
  const esc1 = (e) => e.key === 'Escape' && close();
  document.addEventListener('keydown', esc1);
  let R, RP, VC; try { [R, RP, VC] = await Promise.all([rpc('exam_admin_student', { p_id: id }), rpc('exam_admin_student_prac', { p_id: id }).catch(() => []), rpc('exam_admin_student_voice', { p_student: id }).catch(() => ({}))]); } catch (e) { d.remove(); return toast(errText(e), 'bad'); }
  const s = R.student;
  d.innerHTML = `<div class="dh"><div class="avatar" style="width:44px;height:44px">${esc(initials(s.name))}</div>
      <div style="flex:1;min-width:0"><h3>${esc(s.name)}</h3><div class="small muted">${esc(s.email)}${s.alt_emails?.length ? ' · alt: ' + esc(s.alt_emails.join(', ')) : ''}</div></div>
      <button class="btn sm pri" data-setx title="Schedule an exam for this student now or at a time">📅 Set exam</button><button class="btn sm" data-edit title="Edit details or change the student's course(s)">Edit · change course</button><button class="btn sm ghost" data-close>✕</button></div>
    <div class="db">
      <div class="row" style="gap:6px;flex-wrap:wrap"><span class="pill info">${esc(s.status || '—')}</span>${s.blocked ? '<span class="pill bad">Blocked</span>' : ''}
        ${s.cert_given ? '<span class="pill ok">Certificate given</span>' : ''}<span class="pill">${s.login_count} logins · last ${ago(s.last_login)}</span>
        ${s.first_login ? `<span class="pill">first ${fmtDT(s.first_login)}</span>` : ''}</div>
      <div class="small muted mt8">${s.zica_code || s.student_code ? `ID <b style="color:var(--ink)">${esc(s.zica_code || s.student_code)}</b> · ` : ''}${R.courses.map((c) => `${esc(c.name)}${c.cert?.by ? ` <span class="pill ${c.cert.key === 'partner' ? 'info' : ''}" title="Certificate issuer${c.org ? ' · Summary: ' + esc(c.org) : ''}">🎓 ${esc(c.cert.by)}</span>` : ''}`).join(' · ') || 'No course linked'}</div>
      ${s.notes ? `<div class="small mt8" style="color:#fcd34d">Note: ${esc(s.notes)}</div>` : ''}

      <div class="sec"><h4>Subjects</h4><div class="tscroll" style="max-height:none"><table class="tbl"><tr><th>Subject</th><th>State</th><th>Access</th><th>Level</th><th>Attempts</th><th>Eligibility</th></tr>
        ${R.subjects.map((x) => `<tr><td><b>${esc(x.name)}</b>${x.ticked ? ' <span class="tiny dim" title="Ticked in Summary">✓S</span>' : ''}
            ${x.assign?.req ? `<div class="tiny dim">assignments: ${x.assign.submitted || 0} of ${x.assign.req} submitted · ${x.assign.approved || 0} approved</div>` : ''}</td>
          <td><span class="pill ${stCls(x.state)}" title="${esc(x.seq_block ? 'after ' + x.seq_block : '')}">${esc(ST_LBL[x.state] || x.state)}</span></td>
          <td><div class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm ${x.unlocked ? 'ok' : ''}" data-tog="${x.id}" data-v="${x.unlocked ? 0 : 1}">${x.unlocked ? 'Unlocked' : '🔒 Locked'}</button><button class="btn sm" data-setx="${x.id}" title="Set this exam now or at a time">📅</button></div></td>
          <td><select class="inp" style="padding:6px 8px" data-lvl="${x.id}"><option value="">Student chooses</option>${['easy', 'medium', 'hard'].map((l) => `<option value="${l}" ${x.level_lock === l ? 'selected' : ''}>${LV[l]}</option>`).join('')}</select></td>
          <td><input class="inp" style="padding:6px 8px;width:64px" type="number" min="1" max="9" value="${x.max_attempts}" data-ma="${x.id}"><span class="tiny dim"> used ${x.used}</span></td>
          <td><select class="inp" style="padding:6px 8px" data-ov="${x.id}">
            <option value="auto" ${x.override == null && !x.done_external ? 'selected' : ''}>Auto</option><option value="allow" ${x.override === true ? 'selected' : ''}>Allow</option>
            <option value="block" ${x.override === false ? 'selected' : ''}>Block</option><option value="ext" ${x.done_external ? 'selected' : ''}>Done earlier</option></select></td></tr>`).join('')}</table></div></div>

      ${(RP || []).length ? `<div class="sec"><h4>Specialisation & practicals</h4>${RP.map((c) => `<div class="rv" style="margin-top:8px">
          <div class="spread"><b>${esc(c.course)}</b>${c.specs.length ? `<select class="inp" style="padding:6px 8px;width:auto" data-spec="${c.course_id}">
            <option value="" ${!c.spec ? 'selected' : ''} disabled>Not chosen yet</option>${c.specs.map((x) => `<option value="${x.id}" ${c.spec === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : ''}</div>
          ${c.papers.length ? `<div class="tscroll mt8" style="max-height:none"><table class="tbl"><tr><th>Paper</th><th>State</th><th>Result</th></tr>${c.papers.map((p) => `<tr>
            <td><b>${String(p.id || '').startsWith('msw_') ? 'Software' : `M${p.module} P${p.paper}`}</b> <span class="small">${esc(p.title)}</span></td>
            <td><span class="pill ${PST_CLS[p.state] || ''}" title="${esc((p.missing || []).map((m) => m.name).join(', '))}">${esc(PST_LBL[p.state] || p.state)}</span></td>
            <td>${p.attempt ? (p.attempt.total != null ? `<a href="#/prac/${p.attempt.id}">${p.attempt.total}/${p.marks} · ${esc(p.attempt.grade || '')}</a>` : `<a href="#/prac/${p.attempt.id}">open ›</a>`) : '<span class="dim">—</span>'}</td></tr>`).join('')}</table></div>` : ''}</div>`).join('')}</div>` : ''}

      ${R.bookings.length ? `<div class="sec"><h4>Exam date requests</h4>${R.bookings.map((b) => `<div class="rv" style="margin-top:8px"><div class="spread">
          <div><b>${esc(b.subject || '—')}</b> <span class="small muted">· ${b.want_at ? fmtDT(b.want_at) : 'no time'} · ${esc(b.kind)} · via ${esc(b.source)}</span></div>
          <span class="pill ${b.status === 'pending' ? 'warn' : b.status === 'approved' ? 'ok' : ''}">${esc(b.status)}</span></div>
          ${b.note ? `<div class="small mt8">${esc(b.note)}</div>` : ''}</div>`).join('')}</div>` : ''}

      ${R.submissions.length ? `<div class="sec"><h4>Assignment submissions</h4>${R.submissions.map((x) => `<div class="rv" style="margin-top:8px"><div class="spread">
          <div><b>${esc(subjShort(x.subject))} · ${esc(x.code)}</b> <span class="small muted">${esc(x.title)} · ${fmtDT(x.at)}</span></div>
          <div class="row" style="gap:6px"><a class="btn sm" href="${esc(x.link)}" target="_blank" rel="noopener">Open ↗</a><span class="pill ${x.status === 'approved' ? 'ok' : x.status === 'redo' ? 'bad' : 'info'}">${esc(x.status)}</span></div></div>
          ${x.feedback ? `<div class="small muted mt8">${esc(x.feedback)}</div>` : ''}</div>`).join('')}</div>` : ''}

      <div class="sec"><h4>Attempts</h4>${R.attempts.length ? R.attempts.map((a) => `<div class="rv" style="margin-top:8px"><div class="spread">
          <div><b>${esc(a.subject)}</b> <span class="small muted">· ${LV[a.level]} · ${fmtDT(a.started_at)}</span></div>
          ${a.status === 'done' ? `<span class="pill ${a.passed ? 'ok' : 'bad'}">${esc(a.grade)} · ${a.score}/${a.max}</span>` : `<span class="pill ${a.status === 'paused' ? 'bad' : 'info'}">${a.status}</span>`}</div>
          <div class="small muted mt8">Answered ${a.answered}/${a.total} · warnings ${a.violations} · ${esc(a.how || 'running')}${a.submitted_at ? ' · ended ' + fmtTime(a.submitted_at) : ' · deadline ' + fmtTime(a.deadline_at)}
            ${a.device?.ua ? `<br><span class="tiny dim">${esc(a.device.ua.slice(0, 110))}</span>` : ''}</div>
          <div class="row mt8" style="gap:6px">${VC?.[a.id] ? `<button class="btn sm bad" data-${a.status === 'done' ? 'rep' : 'voc'}="${a.id}">🎙 Voice ×${VC[a.id].voice} · ${VC[a.id].clips} clip${VC[a.id].clips === 1 ? '' : 's'}</button>` : ''}${a.status === 'done' ? `<button class="btn sm" data-rep="${a.id}">Question-wise report</button>`
            : `${a.status === 'paused' ? `<button class="btn sm ok" data-act="resume" data-a="${a.id}">Resume</button>` : `<button class="btn sm" data-act="extend" data-a="${a.id}">+ time</button>`}
               <button class="btn sm bad" data-act="end" data-a="${a.id}">End</button>`}</div></div>`).join('') : '<div class="empty">No attempts yet.</div>'}</div>

      <div class="sec"><h4>Camera snapshots (${R.snapshots.length})</h4>${R.snapshots.length ? `<div class="snaps">${R.snapshots.map((x) => `
        <div class="snap ${x.kind?.startsWith('violation') ? 'v' : ''}" data-snap="${x.id}"><div class="im">${x.has_image ? 'tap to load' : 'in Drive'}</div>
          <div class="t">${esc(x.kind)}<br>${fmtDT(x.at)}</div></div>`).join('')}</div>` : '<div class="empty">No snapshots.</div>'}</div>


      <div class="sec"><h4>Activity log</h4><div class="tl">${R.events.map((e) => `<div><time>${fmtDT(e.at)}</time><b>${esc(e.kind)}</b>
        <span class="muted" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis">${e.subject ? esc(subjShort(e.subject)) + ' · ' : ''}${esc(evDetail(e))}</span></div>`).join('') || '<div>No activity.</div>'}</div></div>
    </div>`;
  const reload = () => studentDrawer(id, after);
  d.querySelector('[data-close]').onclick = close;
  d.querySelector('[data-edit]').onclick = () => studentForm(R, reload);
  $$('[data-setx]', d).forEach((b) => (b.onclick = () => setExamModal(R, b.dataset.setx || '', reload)));
  $$('[data-tog]', d).forEach((b) => (b.onclick = () => run(() => rpc('exam_admin_set_unlock', { p_students: [id], p_subjects: [b.dataset.tog], p: { unlocked: b.dataset.v === '1' } }), 'Saved', reload)));
  $$('[data-lvl]', d).forEach((b) => (b.onchange = () => run(() => rpc('exam_admin_set_unlock', { p_students: [id], p_subjects: [b.dataset.lvl], p: { level_lock: b.value } }), 'Level saved')));
  $$('[data-ma]', d).forEach((b) => (b.onchange = () => run(() => rpc('exam_admin_set_unlock', { p_students: [id], p_subjects: [b.dataset.ma], p: { max_attempts: +b.value } }), 'Attempts saved')));
  $$('[data-ov]', d).forEach((b) => (b.onchange = () => run(() => rpc('exam_admin_set_unlock', { p_students: [id], p_subjects: [b.dataset.ov],
    p: b.value === 'ext' ? { done_external: true, ext_note: 'Completed earlier', override: 'auto' } : { done_external: false, override: b.value } }), 'Saved', reload)));
  $$('[data-rep]', d).forEach((b) => (b.onclick = () => reportModal(b.dataset.rep)));
  $$('[data-voc]', d).forEach((b) => (b.onclick = () => voiceModal(b.dataset.voc)));
  $$('[data-spec]', d).forEach((b) => (b.onchange = () => run(() => rpc('exam_admin_spec_set', { p_student: id, p_course: b.dataset.spec, p_spec: b.value }), 'Specialisation saved', reload)));
  $$('a[href^="#/prac/"]', d).forEach((a) => a.addEventListener('click', () => d.remove()));
  $$('[data-act]', d).forEach((b) => (b.onclick = () => attemptAction(b.dataset.a, b.dataset.act, reload)));
  $$('[data-snap]', d).forEach((b) => (b.onclick = async () => {
    const im = b.querySelector('.im'); im.textContent = '…';
    try { const r = await rpc('exam_admin_snapshot', { p_id: +b.dataset.snap });
      if (r?.image) { im.innerHTML = `<img src="${r.image}">`; im.onclick = (e) => { e.stopPropagation(); modal(`<img src="${r.image}" style="width:100%;border-radius:12px"><div class="small muted mt8">${esc(r.kind)} · ${fmtDT(r.at)}</div><button class="btn mt16" onclick="this.closest('.ov').remove()">Close</button>`); }; }
      else im.textContent = r?.drive_name ? 'Saved in Drive' : 'not available'; } catch (e) { im.textContent = 'error'; }
  }));
}
const PST_LBL = { approval: 'Awaiting your approval', ready: 'Can start', theory: 'Theory pending', spec: 'Needs specialisation', preparing: 'Paper being prepared', in_progress: 'Working now', submitted: 'To mark', marked: 'Marked' };
const PST_CLS = { ready: 'ok', theory: '', spec: 'warn', preparing: '', in_progress: 'info', submitted: 'warn', marked: 'ok' };
const ST_LBL = { held: 'Result on hold', spec: 'Needs specialisation', live: 'Writing now', exempt: 'Done earlier', locked: 'Locked', done: 'Attempts used', preparing: 'Bank not ready', blocked: 'Blocked', sequence: 'Waiting (order)',
  assignments: 'Needs assignments', ready: 'Open now', requested: 'Date requested', scheduled: 'Scheduled', missed: 'Missed', book: 'Can book' };
const stCls = (st) => ({ held: 'warn', spec: 'warn', live: 'bad', exempt: 'ok', ready: 'ok', requested: 'warn', scheduled: 'info', missed: 'bad', blocked: 'bad', assignments: 'warn', book: 'info' }[st] || '');
const evDetail = (e) => { const d = e.detail || {}; return Object.entries(d).filter(([k]) => !['ua'].includes(k)).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ').slice(0, 160); };

function studentForm(R, after) {
  const s = R?.student || {};
  const cur = new Set((R?.courses || []).map((c) => c.id));
  const m = modal(`<h2>${s.id ? 'Edit student' : 'Add student'}</h2>
    <div class="two"><div><label class="lb">Name</label><input class="inp" id="n" value="${esc(s.name || '')}"></div>
      <div><label class="lb">Login email (Gmail)</label><input class="inp" id="e" value="${esc(s.email || '')}"></div></div>
    <div class="two"><div><label class="lb">Other emails that may sign in (comma separated)</label><input class="inp" id="alt" value="${esc((s.alt_emails || []).join(', '))}"></div>
      <div><label class="lb">ZICA student ID</label><input class="inp" id="zc" value="${esc(s.zica_code || '')}"></div></div>
    <div class="two"><div><label class="lb">Status</label><select class="inp" id="st">${['In Progress', 'On Hold', 'Registered', 'Completed'].map((x) => `<option ${s.status === x ? 'selected' : ''}>${x}</option>`).join('')}
      ${s.status && !['In Progress', 'On Hold', 'Registered', 'Completed'].includes(s.status) ? `<option selected>${esc(s.status)}</option>` : ''}</select></div>
      <div><label class="lb">Flags</label><div class="row"><label class="row small"><input type="checkbox" id="bl" ${s.blocked ? 'checked' : ''}> Blocked</label>
        <label class="row small"><input type="checkbox" id="ts" ${s.is_test ? 'checked' : ''}> Test account</label></div></div></div>
    <label class="lb">Courses</label><div class="picklist" style="max-height:200px">${META.courses.map((c) => `<label><input type="checkbox" value="${c.id}" ${cur.has(c.id) ? 'checked' : ''}> ${esc(c.name)}</label>`).join('')}</div>
    <label class="lb">Note</label><input class="inp" id="nt" value="${esc(s.notes || '')}">
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div>`, 'wide');
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = async () => {
    const p = { id: s.id || '', name: $('#n', m.el).value.trim(), email: $('#e', m.el).value.trim(),
      alt_emails: $('#alt', m.el).value.split(',').map((x) => x.trim()).filter(Boolean), status: $('#st', m.el).value,
      blocked: $('#bl', m.el).checked, is_test: $('#ts', m.el).checked, notes: $('#nt', m.el).value, code: $('#zc', m.el).value.trim(),
      courses: $$('.picklist input:checked', m.el).map((x) => x.value) };
    try { await rpc('exam_admin_student_save', { p }); m.close(); toast('Saved', 'ok'); after && after(); } catch (e) { toast(errText(e), 'bad'); }
  };
}

// ================================================================= slots
async function slots() {
  frame(`<div class="phead spread"><div><h1>Exam slots</h1><div class="small muted">A slot is a time window. Students in it can start any unlocked exam (or one subject) anytime inside the window. Max 20 live at once.</div></div>
    <div class="row"><button class="btn pri" id="grpSlot">${IC.group} Group exam for one software</button><button class="btn" id="newSlot">+ Custom slot</button></div></div><div id="sl"><div class="spin"></div></div>`);
  $('#newSlot').onclick = () => slotForm({}, slots);
  $('#grpSlot').onclick = () => groupExam(slots);
  let L; try { L = await rpc('exam_admin_slots'); } catch (e) { return toast(errText(e), 'bad'); }
  const now = Date.now();
  const card = (s) => `<div class="card" style="padding:18px;${s.cancelled ? 'opacity:.5' : ''}"><div class="spread"><div>
      <div class="row" style="gap:6px;flex-wrap:wrap">${s.cancelled ? '<span class="pill bad">Cancelled</span>' : Date.parse(s.starts_at) <= now && Date.parse(s.ends_at) > now ? '<span class="pill ok"><span class="dot pulse"></span>Open now</span>' : Date.parse(s.ends_at) <= now ? '<span class="pill">Ended</span>' : '<span class="pill info">Upcoming</span>'}
        <span class="pill">${s.subject ? esc(s.subject) : 'Any unlocked subject'}</span><span class="pill">${s.members.length} students · cap ${s.capacity}</span>
        ${s.live ? `<span class="pill bad">${s.live} live</span>` : ''}<span class="pill">${s.started} started</span></div>
      <h3 class="mt8">${esc(s.title || 'Exam slot')}</h3><div class="small" style="color:var(--ink2)">${fmtRange(s.starts_at, s.ends_at)}</div></div>
      <div class="row">${!s.cancelled ? `<button class="btn sm" data-ed="${s.id}">Edit</button><button class="btn sm bad" data-cx="${s.id}">Cancel</button>` : ''}</div></div>
    <div class="small muted mt8">${s.members.map((m) => esc(m.name)).join(', ') || 'No students'}</div></div>`;
  const up = L.filter((s) => Date.parse(s.ends_at) > now), past = L.filter((s) => Date.parse(s.ends_at) <= now).reverse();
  $('#sl').innerHTML = `<div class="grid">${up.map(card).join('') || '<div class="empty">No upcoming slots. Create one to let students start.</div>'}</div>
    ${past.length ? `<h3 class="mt32">Past 14 days</h3><div class="grid mt16">${past.map(card).join('')}</div>` : ''}`;
  $$('[data-ed]').forEach((b) => (b.onclick = () => { const s = L.find((x) => x.id == b.dataset.ed); slotForm({ ...s, members: s.members.map((m) => m.id) }, slots); }));
  $$('[data-cx]').forEach((b) => (b.onclick = async () => { if (await confirmBox('Cancel this slot?', 'Students in it will no longer be able to start from this slot.', 'Cancel slot', true)) run(() => rpc('exam_admin_slot_cancel', { p_id: +b.dataset.cx }), 'Slot cancelled', slots); }));
}

const istLocal = (iso, part) => { // yyyy-mm-dd / HH:MM in IST
  const d = new Date(iso || Date.now());
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const g = (t) => f.find((x) => x.type === t).value;
  return part === 'date' ? `${g('year')}-${g('month')}-${g('day')}` : `${g('hour') === '24' ? '00' : g('hour')}:${g('minute')}`;
};
const toISO = (date, time) => new Date(`${date}T${time}:00+05:30`).toISOString();

async function slotForm(pre = {}, after) {
  const sel = new Set(pre.members || []);
  let pool = [];
  const m = modal(`<h2>${pre.id ? 'Edit slot' : 'New exam slot'}</h2>
    <label class="lb">Title</label><input class="inp" id="t" value="${esc(pre.title || 'Software exam')}">
    <div class="three"><div><label class="lb">Date</label><input class="inp" type="date" id="d" value="${istLocal(pre.starts_at, 'date')}"></div>
      <div><label class="lb">From</label><input class="inp" type="time" id="a" value="${pre.starts_at ? istLocal(pre.starts_at, 'time') : '10:00'}"></div>
      <div><label class="lb">To</label><input class="inp" type="time" id="b" value="${pre.ends_at ? istLocal(pre.ends_at, 'time') : '18:00'}"></div></div>
    <div class="two"><div><label class="lb">Subject</label><select class="inp" id="sj"><option value="">Any unlocked subject</option>${META.subjects.map((s) => `<option value="${s.id}" ${pre.subject_id === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
      <div><label class="lb">Max live at once</label><input class="inp" type="number" id="cap" min="1" max="20" value="${pre.capacity || 20}"></div></div>
    <label class="lb">Students — <span id="cnt">${sel.size}</span> selected</label>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><select class="inp" id="pc" style="width:auto;flex:1"><option value="">Pick a course to list students…</option>${META.courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      <select class="inp" id="ps" style="width:auto"><option value="all">All statuses</option><option value="active">Active</option><option value="completed">Completed</option></select>
      <input class="inp" id="pq" placeholder="or search by name" style="width:auto;flex:1"></div>
    <div class="picklist" id="pl"><div class="small muted" style="padding:12px">Choose a course or search.</div></div>
    <div class="row mt8" style="justify-content:space-between"><button class="btn sm ghost" id="pall">Select all listed</button>
      <label class="row small"><input type="checkbox" id="nt" checked> Email the students their slot</label></div>
    <label class="lb">Note to students (optional)</label><input class="inp" id="nts" value="${esc(pre.notes || '')}" placeholder="e.g. Sit in a quiet room, laptop with camera preferred">
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Save slot</button></div>`, 'wide');
  const drawPool = () => {
    $('#pl', m.el).innerHTML = pool.length ? pool.map((s) => `<label><input type="checkbox" value="${s.id}" ${sel.has(s.id) ? 'checked' : ''}><span style="flex:1"><b>${esc(s.name)}</b> <span class="tiny dim">${esc(s.email)}</span></span><span class="pill">${esc(shortStatus(s.status))}</span></label>`).join('')
      : '<div class="small muted" style="padding:12px">No students.</div>';
    $$('#pl input', m.el).forEach((c) => (c.onchange = () => { c.checked ? sel.add(c.value) : sel.delete(c.value); $('#cnt', m.el).textContent = sel.size; }));
  };
  const loadCourse = async () => {
    const c = $('#pc', m.el).value; if (!c) return;
    const D = await rpc('exam_admin_course', { p_course: c, p_scope: $('#ps', m.el).value });
    pool = D.students.map((s) => ({ id: s.id, name: s.name, email: s.email, status: s.status })); drawPool();
  };
  $('#pc', m.el).onchange = loadCourse; $('#ps', m.el).onchange = loadCourse;
  let qt; $('#pq', m.el).oninput = (e) => { clearTimeout(qt); qt = setTimeout(async () => { pool = await rpc('exam_admin_search', { p_q: e.target.value.trim() }); drawPool(); }, 300); };
  if (pre.members?.length) {
    // show currently selected members
    const all = await rpc('exam_admin_course', { p_course: null, p_scope: 'all' }).catch(() => null);
    if (all) { pool = all.students.filter((s) => sel.has(s.id)).map((s) => ({ id: s.id, name: s.name, email: s.email, status: s.status })); drawPool(); }
  }
  $('#pall', m.el).onclick = () => { pool.forEach((s) => sel.add(s.id)); drawPool(); $('#cnt', m.el).textContent = sel.size; };
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = async () => {
    const d = $('#d', m.el).value;
    const p = { id: pre.id || '', title: $('#t', m.el).value, starts_at: toISO(d, $('#a', m.el).value), ends_at: toISO(d, $('#b', m.el).value),
      capacity: +$('#cap', m.el).value || 20, subject_id: $('#sj', m.el).value, notes: $('#nts', m.el).value, members: [...sel], notify: $('#nt', m.el).checked };
    if (!sel.size && !(await confirmBox('No students selected', 'Save an empty slot anyway?', 'Save'))) return;
    try { const r = await rpc('exam_admin_slot_save', { p }); m.close(); toast(`Slot saved for ${sel.size} student(s)`, 'ok'); if (r?.id && sel.size) waForSlots([r.id]); after && after(r); } catch (e) { toast(errText(e), 'bad'); }
  };
}

// ================================================================= requests (exam dates + account links)
async function requests() {
  await counts();
  frame(`<div class="phead spread"><div><h1>Requests</h1><div class="small muted">Exam dates students asked for, reschedules, missed-exam reasons and Google accounts to link. Approving emails the student.</div></div>
    <button class="btn" id="rf">↻ Refresh</button></div><div id="rq"><div class="spin"></div></div>`);
  $('#rf').onclick = requests;
  let R; try { R = await rpc('exam_admin_requests'); } catch (e) { return toast(errText(e), 'bad'); }
  const pend = R.bookings.filter((b) => b.status === 'pending'), done = R.bookings.filter((b) => b.status !== 'pending');
  const cpend = R.claims.filter((c) => c.status === 'pending');
  const sel = new Set();
  const KIND = { new: ['info', 'New'], reschedule: ['warn', 'Reschedule'], missed: ['bad', 'Missed'], email: ['mark', 'By email'], retake: ['mark', 'Retake request'] };
  const bRow = (b) => `<div class="card rqc" style="padding:16px"><div class="spread" style="align-items:flex-start;gap:12px">
      <label class="row" style="gap:10px;align-items:flex-start"><input type="checkbox" data-bs="${b.id}" style="margin-top:4px">
        <div><div class="row" style="gap:6px;flex-wrap:wrap"><span class="pill ${KIND[b.kind]?.[0] || ''}">${KIND[b.kind]?.[1] || esc(b.kind)}</span>
          ${b.clash >= 15 ? `<span class="pill bad">${b.clash} others that hour</span>` : b.clash ? `<span class="pill">${b.clash} others that hour</span>` : ''}</div>
        <h3 class="mt8"><a href="#" data-stu="${b.student_id}">${esc(b.name)}</a> · ${esc(b.subject || 'subject?')}</h3>
        <div class="small muted">${esc(b.email)}${b.code ? ' · ' + esc(b.code) : ''} · asked ${ago(b.created_at)}</div></div></label>
      <div style="text-align:right"><div class="small muted">Wants</div><b style="font-size:16px">${b.want_at ? fmtDT(b.want_at) : '—'}</b></div></div>
    ${b.note ? `<div class="rv" style="margin-top:10px">${esc(b.note)}</div>` : ''}
    <div class="row mt16" style="gap:8px;flex-wrap:wrap">
      <input class="inp" type="date" data-dd="${b.id}" value="${b.want_at ? istLocal(b.want_at, 'date') : ''}" style="width:auto">
      <input class="inp" type="time" data-dt="${b.id}" value="${b.want_at ? istLocal(b.want_at, 'time') : '10:00'}" style="width:auto">
      ${!b.subject_id ? `<select class="inp" data-dsj="${b.id}" style="width:auto"><option value="">Subject…</option>${META.subjects.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>` : ''}
      <input class="inp" data-dn="${b.id}" placeholder="Note to student (optional)" style="flex:1;min-width:180px">
      <button class="btn ok" data-ap="${b.id}">Approve</button><button class="btn bad" data-rj="${b.id}">Decline</button></div>
    ${META.is_admin ? `<label class="row small mt8" style="gap:6px"><input type="checkbox" data-skip="${b.id}" data-sst="${b.student_id}" data-ssj="${b.subject_id || ''}"> Skip assignment check for this student &amp; software (result and certificate released without assignments)</label>` : ''}</div>`;
  const cRow = (c) => `<div class="card" style="padding:16px"><div class="spread"><div><span class="pill warn">Link Google account</span>${c.source === 'email' ? ' <span class="pill mark">by email</span>' : ''}
      <h3 class="mt8">${esc(c.name || '—')}</h3><div class="small muted">Signed in as <b style="color:var(--ink)">${esc(c.google_email)}</b>${c.phone ? ' · ' + esc(c.phone) : ''}${c.course ? ' · ' + esc(c.course) : ''}${c.old_email ? ' · old email ' + esc(c.old_email) : ''} · ${ago(c.created_at)}</div></div></div>
    <div class="row mt16" style="gap:8px;flex-wrap:wrap"><select class="inp" data-cs="${c.id}" style="flex:1;min-width:220px"><option value="">Link to student…</option>
      ${c.suggest.map((s) => `<option value="${s.id}">${esc(s.name)} · ${esc(s.email)} · ${esc(shortStatus(s.status))}</option>`).join('')}<option value="__search">Search another student…</option></select>
      <input class="inp" data-cn="${c.id}" placeholder="Note (optional)" style="flex:1;min-width:160px">
      <button class="btn ok" data-cl="${c.id}">Link</button><button class="btn bad" data-cr="${c.id}">Decline</button></div></div>`;
  const help = (ME.live || []).filter((l) => l.request || l.hold_reason || l.offline);
  $('#rq').innerHTML = `
    ${help.length ? `<h3 class="mt8">⏱ Exams needing your attention · ${help.length}</h3><div class="grid mt16">${help.map((l) => `<div class="card rqc" style="padding:16px">
      <div class="spread" style="gap:12px;flex-wrap:wrap"><div><b>${esc(l.name)}</b> · ${esc(l.subject)} <div class="row mt8" style="gap:6px;flex-wrap:wrap">${liveStatus(l)}${l.request ? ` <span class="pill warn">asks +${l.request} min</span>` : ''}
        <span class="pill">${l.answered}/${l.total} answered</span></div></div>
        <button class="btn pri" data-tm="${l.attempt_id}">⏱ Review time</button></div></div>`).join('')}</div>` : ''}
    <div class="spread mt8"><h3>Exam dates · ${pend.length} waiting</h3>${pend.length ? `<div class="row" style="gap:8px"><label class="row small"><input type="checkbox" id="ball"> Select all</label>
      <button class="btn sm ok" id="bapp">Approve selected at requested time</button></div>` : ''}</div>
    <div class="grid mt16">${pend.map(bRow).join('') || '<div class="empty">No exam-date requests waiting.</div>'}</div>
    ${cpend.length ? `<h3 class="mt32">Google accounts to link · ${cpend.length}</h3><div class="grid mt16">${cpend.map(cRow).join('')}</div>` : ''}
    ${done.length ? `<h3 class="mt32">Decided in the last 14 days</h3><div class="tscroll mt16" style="max-height:420px"><table class="tbl"><tr><th>Student</th><th>Subject</th><th>Time</th><th>Kind</th><th>Status</th><th>Decided</th></tr>
      ${done.map((b) => `<tr><td><a href="#" data-stu="${b.student_id}">${esc(b.name)}</a></td><td>${esc(b.subject || '—')}</td><td>${b.want_at ? fmtDT(b.want_at) : '—'}</td><td>${esc(b.kind)}</td>
        <td><span class="pill ${b.status === 'approved' ? 'ok' : b.status === 'rejected' ? 'bad' : ''}">${esc(b.status)}</span></td><td class="small">${b.decided_at ? ago(b.decided_at) : ''}</td></tr>`).join('')}</table></div>` : ''}`;
  $$('[data-stu]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); studentDrawer(a.dataset.stu); }));
  $$('[data-tm]').forEach((x) => (x.onclick = () => timeDialog(x.dataset.tm, requests)));
  $$('[data-bs]').forEach((c) => (c.onchange = () => (c.checked ? sel.add(+c.dataset.bs) : sel.delete(+c.dataset.bs))));
  $('#ball') && ($('#ball').onchange = (e) => $$('[data-bs]').forEach((c) => { c.checked = e.target.checked; c.onchange(); }));
  $('#bapp') && ($('#bapp').onclick = async () => {
    if (!sel.size) return toast('Tick the requests to approve first.', 'bad');
    if (!(await confirmBox(`Approve ${sel.size} request(s)?`, 'Each student gets a 2-hour slot at the time they asked for, and an email.', 'Approve'))) return;
    const ids = [...sel];
    run(async () => { await skipFor(ids); const r = await rpc('exam_admin_booking_decide', { p_ids: ids, p_action: 'approve' }); waForBookings(ids); return r; }, `Approved ${sel.size}`, requests);
  });
  $$('[data-ap]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.ap, d = $(`[data-dd="${id}"]`).value, t = $(`[data-dt="${id}"]`).value;
    if (!d || !t) return toast('Pick a date and time.', 'bad');
    run(async () => { await skipFor([+id]); return rpc('exam_admin_booking_decide', { p_ids: [+id], p_action: 'approve', p_at: toISO(d, t), p_subject: $(`[data-dsj="${id}"]`)?.value || null,
      p_note: $(`[data-dn="${id}"]`).value.trim() || null }).then((r) => { waForBookings([+id]); return r; }); }, 'Approved — student will be emailed', requests);
  }));
  async function skipFor(ids) {
    for (const id of ids) {
      const c = $(`[data-skip="${id}"]`); if (!c || !c.checked) continue;
      const sj = c.dataset.ssj || $(`[data-dsj="${id}"]`)?.value; if (!sj) continue;
      await rpc('exam_admin_assign_skip', { p_student: c.dataset.sst, p_subject: sj, p_skip: true });
    }
  }
  $$('[data-rj]').forEach((b) => (b.onclick = async () => {
    const id = b.dataset.rj, note = $(`[data-dn="${id}"]`).value.trim();
    if (!note && !(await confirmBox('Decline without a note?', 'The student will be told to pick another time. Add a note to explain why.', 'Decline anyway', true))) return;
    run(() => rpc('exam_admin_booking_decide', { p_ids: [+id], p_action: 'reject', p_note: note || null }), 'Declined', requests);
  }));
  $$('[data-cs]').forEach((s) => (s.onchange = async () => {
    if (s.value !== '__search') return;
    const q = prompt('Search student by name, email or ID'); s.value = '';
    if (!q) return;
    const L = await rpc('exam_admin_search', { p_q: q.trim() }).catch(() => []);
    L.forEach((x) => { const o = document.createElement('option'); o.value = x.id; o.textContent = `${x.name} · ${x.email} · ${shortStatus(x.status)}`; s.insertBefore(o, s.lastElementChild); });
    if (L[0]) s.value = L[0].id; else toast('No match', 'bad');
  }));
  $$('[data-cl]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.cl, st = $(`[data-cs="${id}"]`).value;
    if (!st || st === '__search') return toast('Pick the student to link.', 'bad');
    run(() => rpc('exam_admin_claim_decide', { p_id: +id, p_student: st, p_note: $(`[data-cn="${id}"]`).value.trim() || null }), 'Linked — they can sign in now', requests);
  }));
  $$('[data-cr]').forEach((b) => (b.onclick = () => run(() => rpc('exam_admin_claim_decide', { p_id: +b.dataset.cr, p_student: null, p_note: $(`[data-cn="${b.dataset.cr}"]`).value.trim() || null }), 'Declined', requests)));
}

// ================================================================= assignment reviews (admins + faculty)
async function deg() {
  await counts();
  frame('<div id="dgRoot"></div>');
  adminDeg($('#dgRoot'), META);
}
async function subs() {
  await counts();
  const mine = META.my_subjects; // null = all
  const subjOpts = META.subjects.filter((x) => !mine || mine.includes(x.id));
  frame(`<div class="phead spread"><div><h1>${META.is_admin ? 'Assignment submissions' : 'Assignment reviews'}</h1>
      <div class="small muted">Open the Drive link, check the work, then approve or ask for a redo. ${META.is_admin ? '' : 'You see the subjects assigned to you.'}</div></div>
      ${META.is_admin ? '<button class="btn" data-dlb="subs">⬇ Submissions & progress (Excel)</button>' : ''}</div>
    <div class="toolbar"><select class="inp" id="fst">${[['submitted', 'Waiting for review'], ['redo', 'Redo requested'], ['approved', 'Approved'], ['all', 'All']].map(([v, t]) => `<option value="${v}" ${S.sst === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="inp" id="fsj"><option value="">All my subjects</option>${subjOpts.map((x) => `<option value="${x.id}" ${S.ssj === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <input class="inp" id="fsq" placeholder="Search student" style="flex:1" value="${esc(S.sq || '')}"></div>
    <div id="sb"><div class="spin"></div></div>`);
  S.sst = S.sst || 'submitted'; bindDl();
  if (!META.is_admin && !S.toured) { S.toured = true; setTimeout(() => runTour(false), 1000); }
  $('#fst').onchange = (e) => { S.sst = e.target.value; subs(); };
  $('#fsj').onchange = (e) => { S.ssj = e.target.value; subs(); };
  let L; try { L = await rpc('exam_admin_submissions', { p_status: S.sst, p_subject: S.ssj || null }); } catch (e) { return toast(errText(e), 'bad'); }
  const sel = new Set();
  const draw = () => {
    const q = (S.sq || '').toLowerCase();
    const rows = L.filter((x) => !q || x.name.toLowerCase().includes(q) || x.email.includes(q) || (x.code || '').includes(q));
    $('#sb').innerHTML = !rows.length ? '<div class="empty">Nothing here.</div>' : `<div class="tscroll"><table class="tbl"><tr><th><input type="checkbox" id="sall"></th><th>Student</th><th>Assignment</th><th>Submitted</th><th>Work</th><th>Status</th><th>Review</th></tr>
      ${rows.map((x) => `<tr><td><input type="checkbox" data-ss="${x.id}" ${sel.has(x.id) ? 'checked' : ''}></td>
        <td><b>${esc(x.name)}</b><div class="tiny dim">${esc(x.email)}${x.code ? ' · ' + esc(x.code) : ''}</div></td>
        <td><b>${esc(subjShort(x.subject_id))} · ${esc(x.acode)}</b><div class="tiny dim">${esc(x.title)}</div>${x.note ? `<div class="tiny" style="color:#fcd34d">“${esc(x.note)}”</div>` : ''}</td>
        <td class="small" style="white-space:nowrap">${fmtDT(x.at)}</td>
        <td><a class="btn sm" href="${esc(x.link)}" target="_blank" rel="noopener">Open ↗</a></td>
        <td><span class="pill ${x.status === 'approved' ? 'ok' : x.status === 'redo' ? 'bad' : 'info'}">${esc(x.status)}</span>${x.reviewed_by ? `<div class="tiny dim">${esc(x.reviewed_by.split('@')[0])}</div>` : ''}</td>
        <td><div class="row" style="gap:6px"><button class="btn sm ok" data-ok1="${x.id}">Approve</button><button class="btn sm bad" data-rd="${x.id}">Redo</button></div></td></tr>`).join('')}</table></div>
      <div class="bulk ${sel.size ? '' : 'hide'}"><b>${sel.size} selected</b><button class="btn sm ok" id="sapp">Approve selected</button><button class="btn sm ghost" id="sclr">Clear</button></div>`;
    $$('[data-ss]').forEach((c) => (c.onchange = () => { c.checked ? sel.add(+c.dataset.ss) : sel.delete(+c.dataset.ss); draw(); }));
    $('#sall') && ($('#sall').onchange = (e) => { rows.forEach((r) => (e.target.checked ? sel.add(r.id) : sel.delete(r.id))); draw(); });
    $('#sapp') && ($('#sapp').onclick = () => run(() => rpc('exam_admin_review', { p_ids: [...sel], p_status: 'approved' }), `Approved ${sel.size}`, subs));
    $('#sclr') && ($('#sclr').onclick = () => { sel.clear(); draw(); });
    $$('[data-ok1]').forEach((b) => (b.onclick = () => reviewModal(L.find((x) => x.id === +b.dataset.ok1), 'approved')));
    $$('[data-rd]').forEach((b) => (b.onclick = () => reviewModal(L.find((x) => x.id === +b.dataset.rd), 'redo')));
  };
  $('#fsq').oninput = (e) => { S.sq = e.target.value; draw(); };
  draw();
}
function reviewModal(x, status) {
  const m = modal(`<div class="small muted">${esc(x.name)} · ${esc(x.subject)}</div><h2>${status === 'approved' ? 'Approve' : 'Ask for a redo'} · ${esc(x.acode)}</h2>
    <p class="muted small">${esc(x.title)} · <a href="${esc(x.link)}" target="_blank" rel="noopener">open work ↗</a></p>
    <div class="two"><div><label class="lb">Marks (optional, out of 10)</label><input class="inp" type="number" min="0" max="10" step="0.5" id="rm" value="${x.marks ?? ''}"></div><div></div></div>
    <label class="lb">Feedback ${status === 'redo' ? '(the student sees this — say what to fix)' : '(optional)'}</label><textarea class="inp" rows="4" id="rf2">${esc(x.feedback || '')}</textarea>
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn ${status === 'approved' ? 'ok' : 'bad'}" data-ok>${status === 'approved' ? 'Approve' : 'Send back for redo'}</button></div>`);
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = () => {
    const fb = $('#rf2', m.el).value.trim(); const mk = $('#rm', m.el).value;
    if (status === 'redo' && fb.length < 5) return toast('Write what needs to be fixed.', 'bad');
    m.close(); run(() => rpc('exam_admin_review', { p_ids: [x.id], p_status: status, p_feedback: fb || null, p_marks: mk === '' ? null : +mk }), status === 'approved' ? 'Approved' : 'Sent back for redo', subs);
  };
}

// ================================================================= banks & settings
async function banks() {
  META = await rpc('exam_admin_meta').catch(() => META);
  const L = META.settings.levels;
  const need = { E: Math.max(L.easy.E, L.medium.E, L.hard.E), M: Math.max(L.easy.M, L.medium.M, L.hard.M), H: Math.max(L.easy.H, L.medium.H, L.hard.H) };
  frame(`<div class="phead spread"><div><h1>Question banks</h1><div class="small muted">A paper is ready when it has at least ${need.E} easy, ${need.M} medium and ${need.H} hard questions. Double that lets retakes get fresh questions.</div></div>
      <div class="row" style="gap:8px"><button class="btn" data-dlb="bank">⬇ Theory banks (Excel)</button><button class="btn" data-dlb="prac">⬇ Practical papers (Excel)</button></div></div>
    <div class="tscroll"><table class="tbl"><tr><th>Subject</th><th>Easy</th><th>Medium</th><th>Hard</th><th>Total</th><th>Status</th><th>Assignments</th></tr>
    ${META.subjects.map((s) => { const b = s.bank, t = b.E + b.M + b.H; const ready = b.E >= need.E && b.M >= need.M && b.H >= need.H;
      return `<tr><td><b>${esc(s.name)}</b></td><td>${b.E}</td><td>${b.M}</td><td>${b.H}</td><td><b>${t}</b></td>
      <td>${ready ? `<span class="pill ok">Ready${b.E >= need.E * 2 && b.M >= need.M * 2 && b.H >= need.H * 2 ? ' · retake-safe' : ''}</span>` : t ? '<span class="pill warn">Partial</span>' : '<span class="pill">Not started</span>'}</td>
      <td>${s.assignments || '<span class="dim">—</span>'}</td></tr>`; }).join('')}</table></div>`);
  bindDl();
}
function bindDl() {
  $$('[data-dlb]').forEach((b) => (b.onclick = async () => { b.disabled = true; const t = b.textContent; b.textContent = 'Preparing…';
    try { await doDownload(b.dataset.dlb, null); toast('Downloaded', 'ok'); } catch (e) { toast(errText(e), 'bad'); } b.disabled = false; b.textContent = t; }));
}

let LOGINS = [];
async function settings() {
  META = await rpc('exam_admin_meta').catch(() => META);
  LOGINS = await rpc('exam_admin_logins').catch(() => []);
  const st = META.settings;
  const yn = (id, v, y, n) => `<select class="inp" id="${id}"><option value="true" ${v ? 'selected' : ''}>${y}</option><option value="false" ${!v ? 'selected' : ''}>${n}</option></select>`;
  frame(`<div class="phead"><h1>Settings</h1><div class="small muted">Changes apply immediately to new exams and bookings.</div></div>
    <div class="card"><h3>Exam</h3><div class="three mt8">
      <div><label class="lb">Exam duration (minutes)</label><input class="inp" type="number" id="dur" value="${st.duration_min}"></div>
      <div><label class="lb">Warnings before pause</label><input class="inp" type="number" id="vl" value="${st.violation_limit}"></div>
      <div><label class="lb">Max students live at once</label><input class="inp" type="number" id="ml" value="${st.max_live}"></div>
      <div><label class="lb">Default attempts per subject</label><input class="inp" type="number" id="da" value="${st.default_attempts}"></div>
      <div><label class="lb">Pass mark (%)</label><input class="inp" type="number" id="pp" value="${st.pass_pct}"></div>
      <div><label class="lb">Students need a slot to start</label>${yn('rs', st.require_slot, 'Yes — only inside an approved slot', 'No — anytime once eligible')}</div>
    </div></div>
    <div class="card mt16"><h3>Eligibility</h3><div class="three mt8">
      <div><label class="lb">Exams follow course order</label>${yn('es', st.enforce_sequence, 'Yes — one subject after another', 'No — any order')}</div>
      <div><label class="lb">Assignments needed (%)</label><input class="inp" type="number" min="0" max="100" id="ap" value="${st.assign_pct}"><div class="tiny dim mt8">0 = no assignment requirement</div></div>
      <div><label class="lb">Counts as done when</label><select class="inp" id="am"><option value="approved" ${st.assign_mode === 'approved' ? 'selected' : ''}>Approved by faculty</option><option value="submitted" ${st.assign_mode === 'submitted' ? 'selected' : ''}>Just submitted</option></select></div>
    </div></div>
    <div class="card mt16"><h3>Booking</h3><div class="three mt8">
      <div><label class="lb">Students can book up to (days ahead)</label><input class="inp" type="number" id="bd" value="${st.book_days}"></div>
      <div><label class="lb">Slot window after start (minutes)</label><input class="inp" type="number" id="bw" value="${st.book_window_min}"></div>
      <div><label class="lb">Bookable hours (IST)</label><div class="row"><input class="inp" type="number" id="bh0" min="0" max="23" value="${st.book_hours[0]}"><span>to</span><input class="inp" type="number" id="bh1" min="1" max="24" value="${st.book_hours[1]}"></div></div>
      <div><label class="lb">Approve new bookings automatically</label>${yn('ba', st.book_auto, 'Yes — auto-approve', 'No — I approve each one')}</div>
      <div><label class="lb">Email students on every approval of assignments</label>${yn('nr', st.notify_reviews, 'Yes', 'No — only for redo')}</div>
      <div><label class="lb">Admin alert emails go to</label><input class="inp" id="an" value="${esc((st.admin_notify || []).join(', '))}"></div>
    </div><button class="btn pri mt24" id="sv">Save settings</button></div>
    <div class="card mt16"><div class="spread"><h3>Faculty logins</h3><div class="row" style="gap:8px"><button class="btn sm" id="mailF">✉ Email faculty</button><button class="btn sm" id="addF">+ Add faculty</button></div></div>
      <p class="small muted">Staff sign in at this admin link. <b>Faculty</b> review and mark only their ticked subjects · <b>Viewer</b> sees their subjects, read-only · <b>Manager</b> sees all normal subjects and can mark · <b>Observer</b> sees all normal subjects, read-only. Only admins schedule, unlock or change settings. Private (APP) subjects are visible only if ticked.</p>
      <p class="small muted">Faculty never get emails from the portal on their own — only what you send with <b>Email faculty</b>, and the copy (CC) of help messages from students in their batches. Recordings and camera photos are visible to admins only.</p>
      <div class="tscroll mt8" style="max-height:none"><table class="tbl"><tr><th>Name</th><th>Email</th><th>Role</th><th>Subjects</th><th>Username login</th><th>Active</th><th></th></tr>
      ${META.staff.map((f) => { const L = LOGINS.find((l) => l.staff_email === f.email);
        return `<tr><td><b>${esc(f.name || '')}</b></td><td class="small">${/@faculty\.zicapune\.in$/.test(f.email) ? '<span class="dim">username only</span>' : esc(f.email)}${(f.alt_emails || []).filter((x) => !/@faculty\.zicapune\.in$/.test(x)).length ? `<div class="tiny dim">also ${f.alt_emails.filter((x) => !/@faculty\.zicapune\.in$/.test(x)).map(esc).join(', ')}</div>` : ''}</td><td><span class="pill">${esc(f.role || 'faculty')}</span></td><td class="small">${f.subjects.length ? f.subjects.map((x) => esc(subjShort(x))).join(', ') : `<span class="dim">${['manager', 'observer'].includes(f.role) ? 'all normal subjects' : 'none'}</span>`}</td>
        <td class="small">${L ? `<div><b>${esc(L.username)}</b> · <code>${esc(L.password)}</code></div><div class="row mt8" style="gap:6px"><button class="btn sm ghost" data-lc="${esc(f.email)}">Copy</button><button class="btn sm ghost" data-lr="${esc(f.email)}">Reset password</button></div>`
          : `<button class="btn sm" data-lr="${esc(f.email)}">Create login</button>`}</td>
        <td>${f.active ? '<span class="pill ok">yes</span>' : '<span class="pill">no</span>'}</td><td><button class="btn sm" data-ef="${esc(f.email)}">Edit</button></td></tr>`; }).join('')}</table></div>
      <div class="tiny dim mt8">Faculty sign in at <b>${esc(location.origin + location.pathname)}</b> → “Faculty · sign in with username”.</div></div>
    <div class="card mt16"><h3>Levels & grades</h3><p class="small muted">Easy ${st.levels.easy.E}/${st.levels.easy.M}/${st.levels.easy.H} (max ${st.levels.easy.cap}) · Medium ${st.levels.medium.E}/${st.levels.medium.M}/${st.levels.medium.H} (max ${st.levels.medium.cap}) · Hard ${st.levels.hard.E}/${st.levels.hard.M}/${st.levels.hard.H} (max ${st.levels.hard.cap}) · Marks ${st.marks.E}/${st.marks.M}/${st.marks.H}</p>
      <div class="bands">${st.bands.map((b) => `<span><b>${b[0]}</b>${b[1]}%+</span>`).join('')}</div></div>
    <div class="card mt16"><h3>Admins</h3><p class="small muted">${META.admins.map(esc).join(' · ')}</p></div>`);
  $('#sv').onclick = () => run(() => rpc('exam_admin_settings', { p: {
    duration_min: +$('#dur').value, violation_limit: +$('#vl').value, max_live: +$('#ml').value, default_attempts: +$('#da').value, pass_pct: +$('#pp').value,
    require_slot: $('#rs').value === 'true', enforce_sequence: $('#es').value === 'true', assign_pct: Math.max(0, Math.min(100, +$('#ap').value || 0)), assign_mode: $('#am').value,
    book_days: +$('#bd').value || 30, book_window_min: +$('#bw').value || 120, book_hours: [+$('#bh0').value, +$('#bh1').value], book_auto: $('#ba').value === 'true',
    notify_reviews: $('#nr').value === 'true', admin_notify: $('#an').value.split(',').map((x) => x.trim().toLowerCase()).filter((x) => x.includes('@')) } }), 'Settings saved', settings);
  $('#addF').onclick = () => staffForm({ subjects: [], active: true });
  $('#mailF').onclick = staffMail;
  $$('[data-lc]').forEach((b) => (b.onclick = async () => { const L = LOGINS.find((l) => l.staff_email === b.dataset.lc), f = META.staff.find((x) => x.email === b.dataset.lc);
    const t = `ZICA Pune exam portal — faculty login\n${location.origin + location.pathname}\nUsername: ${L.username}\nPassword: ${L.password}\n(Use “Faculty · sign in with username”.)`;
    try { await navigator.clipboard.writeText(t); toast(`Login for ${f?.name || L.username} copied.`, 'ok'); } catch { toast('Could not copy.', 'bad'); } }));
  $$('[data-lr]').forEach((b) => (b.onclick = () => loginForm(META.staff.find((f) => f.email === b.dataset.lr))));
  $$('[data-ef]').forEach((b) => (b.onclick = () => staffForm(META.staff.find((f) => f.email === b.dataset.ef))));
}
function loginForm(f) {
  const L = LOGINS.find((l) => l.staff_email === f.email);
  const sug = L?.username || String(f.name || f.email.split('@')[0]).trim().toLowerCase().split(/\s+/).slice(0, 2).join('.').replace(/[^a-z0-9.]/g, '');
  const m = modal(`<h2>${L ? 'Reset password' : 'Create login'} · ${esc(f.name || f.email)}</h2>
    <label class="lb">Username</label><input class="inp" id="lgU" value="${esc(sug)}" ${L ? 'disabled' : ''}>
    <label class="lb">Password (leave empty for a new random one, or at least 8 characters)</label><input class="inp" id="lgP" placeholder="auto">
    <div class="tiny dim mt8">They see only the subjects ticked for them. You can copy, reset or check this login here any time.</div>
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>${L ? 'Reset' : 'Create'}</button></div>`);
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = async (e) => {
    e.target.disabled = true;
    const { data, error } = await sb.functions.invoke('faculty-login', { body: { username: $('#lgU', m.el).value.trim(), password: $('#lgP', m.el).value.trim() || null, staff_email: f.email } });
    let msg = data?.error;
    if (error) { try { msg = (await error.context.json()).error; } catch { msg = errText(error); } }
    if (msg) { e.target.disabled = false; return toast(msg, 'bad'); }
    m.close(); toast(`Login ready · ${data.username} / ${data.password}`, 'ok'); settings();
  };
}
function staffMail() {
  const L = META.staff.filter((f) => f.active && f.role !== 'observer');
  const real = (f) => !/@faculty\.zicapune\.in$/.test(f.email) || (f.alt_emails || []).some((x) => !/@faculty\.zicapune\.in$/.test(x));
  const m = modal(`<h2>Email faculty</h2><p class="small muted">Only the people you tick get this. Each gets a separate email.</p>
    <div class="picklist" style="max-height:200px">${L.map((f) => `<label><input type="checkbox" value="${esc(f.email)}" ${real(f) ? '' : 'disabled'}> ${esc(f.name || f.email)} ${real(f) ? '' : '<span class="tiny dim">· no Gmail on record</span>'}</label>`).join('')}</div>
    <label class="lb">Subject</label><input class="inp" id="smS" maxlength="140">
    <label class="lb">Message</label><textarea class="inp" id="smB" rows="7" maxlength="4000"></textarea>
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Send</button></div>`, 'wide');
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = () => {
    const to = $$('.picklist input:checked', m.el).map((x) => x.value);
    if (!to.length) return toast('Tick at least one person.', 'bad');
    m.close(); run(async () => { const r = await rpc('exam_admin_staff_mail', { p_emails: to, p_subject: $('#smS', m.el).value.trim(), p_body: $('#smB', m.el).value.trim() }); toast(`Queued ${r.sent} email(s).`, 'ok'); });
  };
}
function staffForm(f) {
  const cur = new Set(f.subjects || []);
  const m = modal(`<h2>${f.email ? 'Edit staff' : 'Add staff'}</h2>
    <div class="two"><div><label class="lb">Name</label><input class="inp" id="fn" value="${esc(f.name || '')}"></div>
      <div><label class="lb">Gmail</label><input class="inp" id="fe" value="${esc(f.email || '')}" ${f.email ? 'disabled' : ''}></div></div>
    <label class="lb">Other Gmail IDs of the same person (comma-separated)</label><input class="inp" id="fx" value="${esc((f.alt_emails || []).join(', '))}" placeholder="e.g. second.gmail@gmail.com — signs in with the same rights">
    <label class="lb">Role</label><select class="inp" id="fr">${[['faculty', 'Faculty — reviews & marks ticked subjects'], ['viewer', 'Viewer — ticked subjects, read-only'], ['manager', 'Manager — all normal subjects, can mark'], ['observer', 'Observer — all normal subjects, read-only']].map(([v, t]) => `<option value="${v}" ${(f.role || 'faculty') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
    <label class="lb">Subjects</label><div class="picklist" style="max-height:260px">${META.subjects.map((x) => `<label><input type="checkbox" value="${x.id}" ${cur.has(x.id) ? 'checked' : ''}> ${esc(x.name)}</label>`).join('')}</div>
    <label class="row small mt16"><input type="checkbox" id="fa" ${f.active ? 'checked' : ''}> Active (can sign in)</label>
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div>`, 'wide');
  m.el.querySelector('[data-x]').onclick = m.close;
  m.el.querySelector('[data-ok]').onclick = () => {
    const email = (f.email || $('#fe', m.el).value).trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return toast('Enter a valid Gmail.', 'bad');
    m.close(); run(() => rpc('exam_admin_staff_save', { p: { email, name: $('#fn', m.el).value.trim(), subjects: $$('.picklist input:checked', m.el).map((x) => x.value), role: $('#fr', m.el).value, active: $('#fa', m.el).checked,
      alt_emails: $('#fx', m.el).value.split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(x) && x !== email) } }), 'Staff saved', settings);
  };
}


// ================================================================= practicals (admins + faculty)
const LV3 = { easy: 'Basic', medium: 'Standard', hard: 'Advanced' };
const driveEmbed = (u) => {
  const s = String(u || '');
  const f = s.match(/folders\/([\w-]+)/); if (f) return `https://drive.google.com/embeddedfolderview?id=${f[1]}#grid`;
  const d = s.match(/\/d\/([\w-]+)/) || s.match(/[?&]id=([\w-]+)/); if (d) return `https://drive.google.com/file/d/${d[1]}/preview`;
  return s;
};
async function prac() {
  S.pst = S.pst || 'submitted';
  frame(`<div class="phead spread"><div><h1>Practical papers</h1><div class="small muted">Students start a paper from the portal; the timer runs from that moment. Mark submissions against the rubric (150 marks).</div></div>
    <a class="btn" href="#/prac/papers">📦 Papers & asset packs</a></div>
    <div class="toolbar"><select class="inp" id="pst">${[['submitted', 'Waiting for marks'], ['in_progress', 'In progress now'], ['marked', 'Marked'], ['all', 'All']].map(([v, t]) => `<option value="${v}" ${S.pst === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <input class="inp" id="pq" placeholder="Search student" style="flex:1" value="${esc(S.pq || '')}"></div><div id="pl"><div class="spin"></div></div>`);
  if (!META.is_admin && !S.toured) { S.toured = true; setTimeout(() => runTour(false), 1000); }
  $('#pst').onchange = (e) => { S.pst = e.target.value; prac(); };
  let L; try { L = await rpc('exam_admin_prac_list', { p_status: S.pst }); } catch (e) { return toast(errText(e), 'bad'); }
  const draw = () => {
    const q = (S.pq || '').toLowerCase();
    const rows = L.filter((x) => !q || x.name.toLowerCase().includes(q) || (x.code || '').includes(q) || x.email.includes(q));
    $('#pl').innerHTML = !rows.length ? '<div class="empty">Nothing here.</div>' : `<div class="tscroll"><table class="tbl"><tr><th>Student</th><th>Paper</th><th>Level</th><th>Started</th><th>Deadline / submitted</th><th>Check-ins</th><th>Status</th><th></th></tr>
      ${rows.map((x) => `<tr><td><b>${esc(x.name)}</b><div class="tiny dim">${esc(x.code || x.email)}</div></td>
        <td><b>${esc(x.title)}</b><div class="tiny dim">${esc(x.course)} · ${String(x.paper_id || x.id || '').startsWith('msw_') || x.course_id === 'modular' ? 'Software practical' : `M${x.module} P${x.paper}`} · Option ${x.option_no}</div></td>
        <td>${LV3[x.level]}</td><td class="small" style="white-space:nowrap">${fmtDT(x.started_at)}</td>
        <td class="small" style="white-space:nowrap">${x.submitted_at ? fmtDT(x.submitted_at) + (x.late_min ? `<div style="color:#ffb3c0">${x.late_min} min late</div>` : '<div class="tiny" style="color:#86efac">on time</div>') : 'by ' + fmtDT(x.deadline_at)}</td>
        <td>${x.checkpoints}/2</td>
        <td>${x.status === 'marked' ? `<span class="pill ok">${x.total}/150 · ${esc(x.grade)}</span>` : x.status === 'submitted' ? '<span class="pill info">To mark</span>' : '<span class="pill warn">Working</span>'}</td>
        <td><div class="row" style="gap:6px;justify-content:flex-end">${x.status === 'in_progress' ? (META.is_admin ? `<button class="btn sm" data-pext="${x.id}">+ time</button>` : '')
          : `<a class="btn sm ${x.status === 'submitted' ? 'pri' : ''}" href="#/prac/${x.id}">${x.status === 'marked' ? 'Review' : 'Mark'}</a>`}
          ${META.is_admin ? `<button class="btn sm ghost" data-pvoid="${x.id}" title="Cancel this attempt so the student can start again with a new option">Reset</button>` : ''}</div></td></tr>`).join('')}</table></div>`;
    $$('[data-pext]').forEach((b) => (b.onclick = () => { const n = +prompt('Add how many minutes?', '30'); if (n > 0) run(() => rpc('exam_admin_prac_action', { p_attempt: b.dataset.pext, p_action: 'extend', p_minutes: n }), `+${n} min`, prac); }));
    $$('[data-pvoid]').forEach((b) => (b.onclick = async () => { if (await confirmBox('Reset this practical?', 'The attempt is cancelled (kept in records) and the student can start again — they will get a different option.', 'Reset', true)) run(() => rpc('exam_admin_prac_action', { p_attempt: b.dataset.pvoid, p_action: 'void' }), 'Reset', prac); }));
  };
  $('#pq').oninput = (e) => { S.pq = e.target.value; draw(); };
  draw();
}
async function pracMark(id) {
  S.tab = 'prac';
  frame('<div class="spin"></div>');
  let d; try { d = await rpc('exam_admin_prac_get', { p_attempt: id }); } catch (e) { return toast(errText(e), 'bad'); }
  const P = d.paper, O = d.option, K = O.content || {}, R = K.rubric || [], sc = d.scores || {};
  const links = [['Submission folder', d.submit_link], ['Walkthrough', d.walkthrough_link], ...(d.checkpoints_full || []).map((c, i) => [`Check-in ${i + 1} · ${fmtTime(c.at)}`, c.link])].filter((x) => x[1]);
  $('#pg').innerHTML = `<div class="phead spread"><div><div class="crumb"><a href="#/prac">Practicals</a> › <span>${esc(d.student.name)}</span></div>
      <h1 style="font-size:24px">${esc(P.title)}</h1><div class="small muted">${esc(d.student.name)} · ${esc(d.student.code || d.student.email)} · ${esc(P.course)} · Option ${O.no} (${esc(O.title)}) · ${LV3[d.level]} level · started ${fmtDT(d.started_at)} · ${d.submitted_at ? 'submitted ' + fmtDT(d.submitted_at) + (d.late_min ? ` (${d.late_min} min late)` : ' (on time)') : 'not submitted'}</div></div></div>
    <div class="mark-wrap"><div><div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:8px">${links.map(([t, u], i) => `<button class="btn sm ${i === 0 ? 'pri' : ''}" data-view="${esc(u)}">${esc(t)}</button>`).join('')}
        ${d.submit_link ? `<a class="btn sm ghost" href="${esc(d.submit_link)}" target="_blank" rel="noopener">Open in Drive ↗</a>` : ''}</div>
      <iframe id="pv" src="${esc(driveEmbed(d.submit_link))}" allow="autoplay" referrerpolicy="no-referrer"></iframe></div>
    <div class="mark-side card"><h3>Rubric · ${P.marks} marks</h3>
      ${R.map(([k, mx]) => `<div class="rub"><div>${esc(k)}<br><small>out of ${mx}</small></div><input type="number" min="0" max="${mx}" step="0.5" data-k="${esc(k)}" data-mx="${mx}" value="${sc[k] ?? ''}"></div>`).join('') || '<div class="empty">This option has no rubric.</div>'}
      <div class="spread mt16"><b>Total</b><b id="ptot" style="font-size:22px;font-family:var(--disp)">0 / ${P.marks}</b></div>
      <label class="lb">Feedback for the student</label><textarea class="inp" id="pfb" rows="5">${esc(d.feedback || '')}</textarea>
      <button class="btn pri block mt16" id="psave" ${d.status === 'in_progress' ? 'disabled' : ''}>${d.status === 'marked' ? 'Update marks' : 'Save marks & email result'}</button>
      <div class="tiny dim mt8" style="text-align:center">${META.is_admin ? 'Marks go to the student by email.' : 'Kindly note: your marks are submitted to the Academic Head, who does the final review of every grade.'}</div>
      ${d.submit_note ? `<div class="ex mt16">Student note: ${esc(d.submit_note)}</div>` : ''}
      <details class="mt16"><summary class="small muted">The paper this student got</summary><div class="small mt8" style="white-space:pre-wrap">${esc(K.brief || '')}</div>
        ${(K.questions || []).map((q) => `<div class="small mt8"><b>Q${q.no}. ${esc(q.title || '')} (${q.marks})</b><br>${esc(q.task || '')}</div>`).join('')}
        <div class="small mt8"><b>${LV3[d.level]} deliverables:</b> ${esc(((K.levels || {})[d.level] || []).join(' · '))}</div></details></div></div>`;
  bindTop();
  const sum = () => { let t = 0; $$('[data-k]').forEach((i) => (t += Math.min(+i.dataset.mx, Math.max(0, +i.value || 0)))); $('#ptot').textContent = `${t} / ${P.marks}`; };
  $$('[data-k]').forEach((i) => (i.oninput = sum)); sum();
  $$('[data-view]').forEach((b) => (b.onclick = () => { $('#pv').src = driveEmbed(b.dataset.view); $$('[data-view]').forEach((x) => x.classList.toggle('pri', x === b)); }));
  $('#psave').onclick = async () => {
    const scores = {}; let bad = false;
    $$('[data-k]').forEach((i) => { const v = +i.value; if (i.value === '' ) bad = true; if (v > +i.dataset.mx || v < 0) bad = true; scores[i.dataset.k] = v || 0; });
    if (bad) return toast('Fill every criterion with a score within its maximum.', 'bad');
    try { const r = await rpc('exam_admin_prac_mark', { p_attempt: id, p_scores: scores, p_feedback: $('#pfb').value.trim() || null }); toast(`Saved · ${r.total}/${P.marks} · ${r.grade}`, 'ok'); location.hash = '#/prac'; }
    catch (e) { toast(errText(e), 'bad'); }
  };
}

boot();

// ================================================================= practical papers & asset packs
async function pracPapers() {
  S.tab = 'prac';
  frame(`<div class="phead"><div class="crumb"><a href="#/prac">Practicals</a> › <span>Papers & asset packs</span></div><h1>Papers & asset packs</h1><div class="small muted">An option is handed to students only once its asset-pack link is set — so nobody starts the timer without the files.
      Put each pack in the academics Google Drive, share it as <b>Anyone with the link · Viewer</b>, and paste the folder link here. Use <b>Preview PDF</b> to read the paper exactly as students get it.</div></div>
    <div class="toolbar"><select class="inp" id="pcf"><option value="">All courses</option></select>
      <select class="inp" id="pcs"><option value="">All options</option><option value="missing">Missing asset link</option><option value="ready">Ready</option></select></div>
    <div id="pp"><div class="spin"></div></div>`);
  let C; try { C = await rpc('exam_admin_prac_catalog'); } catch (e) { return toast(errText(e), 'bad'); }
  const courses = [...new Map(C.map((p) => [p.course_id, p.course])).entries()];
  $('#pcf').innerHTML += courses.map(([id, n]) => `<option value="${id}" ${S.pcf === id ? 'selected' : ''}>${esc(n)}</option>`).join('');
  $('#pcs').value = S.pcs || '';
  const draw = () => {
    const opts = C.flatMap((p) => p.options);
    const ready = opts.filter((o) => o.ready).length;
    const rows = C.filter((p) => !S.pcf || p.course_id === S.pcf).map((p) => ({ ...p, options: p.options.filter((o) => !S.pcs || (S.pcs === 'ready' ? o.ready : !o.ready)) })).filter((p) => p.options.length);
    $('#pp').innerHTML = `<div class="small muted" style="margin-bottom:10px">${ready} of ${opts.length} options ready · ${C.filter((p) => p.options.some((o) => o.ready)).length} of ${C.length} papers can be started</div>` +
      (rows.map((p) => `<div class="card mt16"><div class="spread"><div><div class="tiny dim">${p.course_id === 'modular' ? 'Software practical · shown to Modular students and to courses without their own papers · no asset pack needed' : `${esc(p.course)} · Module ${p.module} · Paper ${p.paper}${p.spec_id ? ' · specialisation' : ''} · ${p.enrolled} enrolled`}</div><h3 style="margin:2px 0 0">${esc(p.title)}</h3></div>
          <span class="pill ${p.options.some((o) => o.ready) ? 'ok' : 'warn'}">${p.options.some((o) => o.ready) ? 'Can be started' : 'Waiting for asset packs'}</span></div>
        ${p.options.map((o) => `<div class="rv" style="margin-top:10px"><div class="spread" style="align-items:flex-start;gap:12px;flex-wrap:wrap">
            <div style="flex:1;min-width:220px"><b>Option ${o.no} · ${esc(o.title)}</b>${o.attempts ? ` <span class="pill">${o.attempts} taken</span>` : ''}
              <div class="tiny dim mt8">Pack needs: ${esc((o.assets || []).join(' · ') || '—')}</div></div>
            <span class="pill ${o.ready ? 'ok' : 'warn'}">${o.ready ? 'Ready' : 'No asset link'}</span></div>
          <div class="row mt8" style="gap:6px;flex-wrap:wrap"><input class="inp" style="flex:1;min-width:220px" data-url="${o.id}" placeholder="https://drive.google.com/drive/folders/…" value="${esc(o.asset_url || '')}">
            ${META.is_admin ? `<button class="btn sm pri" data-save="${o.id}">Save link</button>` : ''}
            ${o.asset_url ? `<a class="btn sm ghost" href="${esc(o.asset_url)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
            <button class="btn sm" data-prev="${o.id}">Preview PDF</button></div></div>`).join('')}</div>`).join('') || '<div class="empty">Nothing matches.</div>');
    $$('[data-save]').forEach((b) => (b.onclick = () => { const v = $(`[data-url="${b.dataset.save}"]`).value.trim();
      run(() => rpc('exam_admin_prac_option_set', { p_option: +b.dataset.save, p_url: v, p_active: true }), v ? 'Asset link saved — option is live' : 'Link removed', async () => { C = await rpc('exam_admin_prac_catalog'); draw(); }); }));
    $$('[data-prev]').forEach((b) => (b.onclick = async () => {
      toast('Preparing the PDF…');
      try { const d = await rpc('exam_admin_prac_option', { p_option: +b.dataset.prev });
        const now = new Date();
        const { practicalPDF } = await import('./pdf.js?v=26');
        await practicalPDF({ ...d, level: 'medium', started_at: now.toISOString(), deadline_at: new Date(now.getTime() + (d.paper.window_min || 480) * 60000).toISOString(),
          student: { name: 'Sample Student', code: 'PREVIEW' } });
      } catch (e) { toast(errText(e), 'bad'); } }));
  };
  $('#pcf').onchange = (e) => { S.pcf = e.target.value; draw(); };
  $('#pcs').onchange = (e) => { S.pcs = e.target.value; draw(); };
  draw();
}

// ================================================================= results on hold (assignments pending)
let PLAN = null, PLAN_AT = 0;
async function planCard(after) {
  const box = $('#planBox'); if (!box) return;
  if (!PLAN || Date.now() - PLAN_AT > 120000) { try { PLAN = await rpc('exam_admin_planner'); PLAN_AT = Date.now(); } catch (e) { PLAN = null; return; } }
  if (!$('#planBox')) return;
  const rows = (PLAN || []).filter((x) => x.pending || x.scheduled);
  $('#planBox').innerHTML = `<div class="card mt24"><div class="spread"><div><h3>📅 Exam planner</h3>
      <div class="small muted">Students who still need each software (not passed, retakes left). Pick one and schedule a bulk exam in two clicks.</div></div>
      <button class="btn sm ghost" id="planR">↻ Refresh</button></div>
    ${rows.length ? `<div class="tscroll mt16" style="max-height:420px"><table class="tbl"><tr><th>Software</th><th title="Never attempted">New</th><th title="Failed, retake left">Retake</th><th>Asked for a date</th><th>Already scheduled</th><th></th></tr>
      ${rows.map((x) => `<tr><td><b>${esc(x.name)}</b></td>
        <td><b>${x.fresh}</b></td><td>${x.retake ? `<span class="pill warn">${x.retake}</span>` : '0'}</td>
        <td>${x.requested ? `<span class="pill info">${x.requested}</span>` : '0'}</td><td class="small muted">${x.scheduled}</td>
        <td style="text-align:right"><button class="btn sm pri" data-plan="${x.id}">Schedule ${x.pending}</button></td></tr>`).join('')}</table></div>`
      : '<div class="empty mt16">Everyone is up to date.</div>'}</div>`;
  $('#planR').onclick = () => { PLAN = null; planCard(after); };
  $$('[data-plan]').forEach((b) => (b.onclick = () => groupExam(() => { PLAN = null; after && after(); }, b.dataset.plan)));
}
async function heldCard() {
  const box = $('#heldBox'); if (!box) return;
  let H; try { H = await rpc('exam_admin_held'); } catch { return; }
  if (!H.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="card mt24"><div class="spread"><h3>Results on hold · ${H.length}</h3><span class="small muted">Released automatically when all assignments are submitted</span></div>
    <div class="tscroll mt16" style="max-height:320px"><table class="tbl"><tr><th>Student</th><th>Software</th><th>Score</th><th>Assignments</th><th></th></tr>
    ${H.map((h) => `<tr><td><b>${esc(h.name)}</b><div class="tiny dim">${esc(h.email)}</div></td><td>${esc(h.subject)}</td>
      <td><span class="pill ${h.passed ? 'ok' : 'bad'}">${esc(h.grade)} · ${h.score}/${h.max}</span></td>
      <td>${h.assign.submitted}/${h.assign.req} submitted</td>
      <td><button class="btn sm" data-rel="${h.id}" title="Show the result now, without waiting for assignments">Release now</button></td></tr>`).join('')}</table></div></div>`;
  $$('[data-rel]', box).forEach((b) => (b.onclick = async () => {
    if (await confirmBox('Release this result now?', 'The student sees the grade and gets the result email, even though assignments are pending.', 'Release'))
      run(() => rpc('exam_admin_result_release', { p_attempt: b.dataset.rel }), 'Result released', heldCard);
  }));
}

// ================================================================= group exam: one software, many students, one click
async function groupExam(after, pre) {
  const subs = META.subjects.filter((x) => ((x.bank?.E || 0) + (x.bank?.M || 0) + (x.bank?.H || 0)) >= 50);
  const m = modal(`<h2 class="row" style="gap:10px">${IC.group} Group exam</h2><p class="small muted" style="margin-top:4px">Pick a software — everyone who can take it right now is listed (date requests first). Choose a window and send. Their pending date requests are closed automatically.</p>
    <label class="lb">Software</label><select class="inp" id="gs"><option value="">Choose…</option>${subs.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
    <div class="three"><div><label class="lb">Date</label><input class="inp" type="date" id="gd" value="${istLocal(new Date(Date.now() + 864e5).toISOString(), 'date')}"></div>
      <div><label class="lb">From</label><input class="inp" type="time" id="ga" value="10:00"></div><div><label class="lb">To</label><input class="inp" type="time" id="gb" value="18:00"></div></div>
    <div class="spread mt16"><label class="lb" style="margin:0">Students — <span id="gc">0</span> selected</label>
      <div class="row" style="gap:6px"><button class="btn sm ghost" id="gall">All</button><button class="btn sm ghost" id="greq">Only date requests</button><button class="btn sm ghost" id="gnone">None</button></div></div>
    <div class="picklist mt8" id="gl"><div class="small muted" style="padding:12px">Choose a software.</div></div>
    <label class="lb">Note to students (optional)</label><input class="inp" id="gn" placeholder="e.g. Laptop with camera preferred · sit in a quiet room">
    <div class="row mt24" style="justify-content:flex-end"><button class="btn ghost" data-x>Cancel</button><button class="btn pri" id="gok" disabled>Schedule & email</button></div>`, 'wide');
  let pool = [], sel = new Set();
  const LBL = { requested: ['warn', 'Asked for'], missed: ['bad', 'Missed'], book: ['ok', 'Ready'], ready: ['ok', 'Open now'], scheduled: ['info', 'Already scheduled'] };
  const draw = () => {
    $('#gl', m.el).innerHTML = pool.length ? pool.map((x) => `<label><input type="checkbox" value="${x.id}" ${sel.has(x.id) ? 'checked' : ''}>
      <span style="flex:1;min-width:0"><b>${esc(x.name)}</b> <span class="tiny dim">${esc(x.code || x.email)} · ${esc(x.course)}</span></span>
      <span class="pill ${LBL[x.state]?.[0] || ''}">${LBL[x.state]?.[1] || x.state}${x.state === 'requested' && x.want_at ? ' ' + fmtDT(x.want_at) : ''}</span></label>`).join('')
      : '<div class="small muted" style="padding:12px">Nobody can take this software right now.</div>';
    $$('#gl input', m.el).forEach((c) => (c.onchange = () => { c.checked ? sel.add(c.value) : sel.delete(c.value); cnt(); }));
    cnt();
  };
  const cnt = () => { $('#gc', m.el).textContent = sel.size; $('#gok', m.el).disabled = !sel.size; $('#gok', m.el).textContent = sel.size ? `Schedule & email ${sel.size}` : 'Schedule & email'; };
  $('#gs', m.el).onchange = async (e) => {
    $('#gl', m.el).innerHTML = '<div class="spin"></div>';
    try { pool = await rpc('exam_admin_group_ready', { p_subject: e.target.value }); } catch (er) { pool = []; toast(errText(er), 'bad'); }
    sel = new Set(pool.filter((x) => x.state !== 'scheduled').map((x) => x.id)); draw();
  };
  $('#gall', m.el).onclick = () => { pool.forEach((x) => sel.add(x.id)); draw(); };
  $('#gnone', m.el).onclick = () => { sel.clear(); draw(); };
  $('#greq', m.el).onclick = () => { sel = new Set(pool.filter((x) => x.state === 'requested').map((x) => x.id)); draw(); };
  if (pre) setTimeout(() => { $('#gs', m.el).value = pre; $('#gs', m.el).dispatchEvent(new Event('change')); }, 0);
  m.el.querySelector('[data-x]').onclick = m.close;
  $('#gok', m.el).onclick = async () => {
    const sj = $('#gs', m.el).value, d = $('#gd', m.el).value;
    const name = META.subjects.find((x) => x.id === sj)?.name || 'Software';
    const p = { id: '', title: name + ' exam', starts_at: toISO(d, $('#ga', m.el).value), ends_at: toISO(d, $('#gb', m.el).value), capacity: 20,
      subject_id: sj, notes: $('#gn', m.el).value, members: [...sel], notify: true };
    if (Date.parse(p.ends_at) <= Date.parse(p.starts_at)) return toast('The end time must be after the start time', 'bad');
    $('#gok', m.el).disabled = true; $('#gok', m.el).textContent = 'Scheduling…';
    try {
      const r = await rpc('exam_admin_slot_save', { p });
      const c = await rpc('exam_admin_group_close', { p_students: [...sel], p_subject: sj, p_slot: r.id });
      m.close(); toast(`${name}: ${sel.size} students scheduled and emailed${c.closed ? ` · ${c.closed} requests closed` : ''}`, 'ok');
      waForSlots([r.id], { title: `${name} · group message` }); after && after();
    } catch (e) { toast(errText(e), 'bad'); cnt(); }
  };
}

// ================================================================= Reports · schedule PDF + WhatsApp · notice-board results · downloads
const dIn = (days) => istLocal(new Date(Date.now() + days * 864e5).toISOString(), 'date');
const docs = () => import('./docs.js?v=26');
const waMod = () => import('./wa.js?v=26');
// after anything is scheduled: WhatsApp draft for those slot(s)
async function waForSlots(ids, { title = 'Exam schedule' } = {}) {
  try {
    const all = await rpc('exam_admin_schedule', { p_from: new Date(Date.now() - 864e5).toISOString(), p_to: new Date(Date.now() + 400 * 864e5).toISOString() });
    const items = all.filter((x) => ids.map(String).includes(String(x.id)));
    if (!items.length) return;
    const W = await waMod();
    W.waPanel(W.scheduleText(items), { title, hint: 'Ready for your class group' });
  } catch (e) { console.warn(e); }
}

// Subject Ledger feed: status, refresh, and the switch that makes the ledger decide who can book
// who has logged in — for the Academic Head only
async function loginsCard() {
  if (!META.is_admin || !$('.kpi')) return;
  let L; try { L = await rpc('exam_admin_logins'); } catch { return; }
  let el = $('#loginCard'); if (!el) { el = document.createElement('div'); el.id = 'loginCard'; el.className = 'card mt16'; ($('#feedCard') || $('.kpi')).after(el); }
  const ago = (t) => { const m = Math.round((Date.now() - new Date(t)) / 60000); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : fmtDate(t); };
  const tile = (k, n, label, list, fmt) => `<button class="lgt ${S.lg === k ? 'on' : ''}" data-lg="${k}"><b>${n}</b><small>${label}</small></button>`;
  const lists = { today: L.today, week: L.week, never: L.never };
  el.innerHTML = `<div class="spread"><h3 style="margin:0">Student logins</h3><span class="small muted">${L.ever} students have logged in at least once · only you see this</span></div>
    <div class="lgts mt8">${tile('today', L.today.length, 'Logged in today')}${tile('week', L.week.length, 'This week')}${tile('never', L.never.length, 'Active, never logged in')}</div>
    <div id="lgL" class="mt8"></div>`;
  const draw = () => {
    const k = S.lg; const box = $('#lgL', el); if (!k) { box.innerHTML = ''; return; }
    const l = lists[k];
    box.innerHTML = l.length ? `<div class="lgnames">${l.map((x) => `<a href="#" data-stu="${x.id}">${esc(x.name)}<i>${k === 'never' ? (x.invited ? 'invited ' + fmtDate(x.invited) : 'not invited yet') : ago(x.at) + (x.n ? ` · ${x.n} login${x.n === 1 ? '' : 's'}` : '')}</i></a>`).join('')}</div>` : '<div class="small muted">Nobody yet.</div>';
    $$('[data-stu]', box).forEach((a) => (a.onclick = (e) => { e.preventDefault(); studentDrawer(a.dataset.stu, () => {}); }));
    $$('[data-lg]', el).forEach((b) => b.classList.toggle('on', b.dataset.lg === S.lg));
  };
  $$('[data-lg]', el).forEach((b) => (b.onclick = () => { S.lg = S.lg === b.dataset.lg ? null : b.dataset.lg; draw(); }));
  draw();
}
async function feedCard(R) {
  if (!META.is_admin || !$('.kpi')) return;
  try { R = R || await rpc('exam_admin_feed_status'); } catch { return; }
  let el = $('#feedCard'); if (!el) { el = document.createElement('div'); el.id = 'feedCard'; el.className = 'card mt16'; $('.kpi').after(el); }
  const I = R.last_ok?.info || {}, list = (a, n = 12) => (a || []).slice(0, n).map(esc).join(', ') + ((a || []).length > n ? ` … +${a.length - n} more` : '');
  el.innerHTML = `<div class="spread"><div><h3 style="margin:0">Subject Ledger</h3><div class="small muted">${R.last_ok ? `Last read ${fmtDT(R.last_ok.at)} · feed built ${esc(I.feed_time || '—')} · ${R.last_ok.n} lines` : 'Not read yet — paste ExamSync v11, then press Refresh.'}${R.refresh ? ' · <b>refresh queued (up to 5 min)</b>' : ''}</div></div>
      <div class="row" style="gap:8px"><button class="btn sm" id="fdR">↻ Refresh from Subject Ledger</button>
      <button class="btn sm ${R.enforce ? '' : 'pri'}" id="fdE" ${R.last_ok ? '' : 'disabled'}>${R.enforce ? 'Ledger rules are ON · turn off' : 'Turn ON ledger rules'}</button></div></div>
    ${R.last_err ? `<div class="notice small mt8" style="border-color:var(--bad)">⚠ The ledger could not be read at ${fmtDT(R.last_err.at)} (${esc(R.last_err.error)}). The last good copy is still in use; no student is affected.</div>` : ''}
    ${R.last_ok ? `<div class="row mt8" style="gap:6px;flex-wrap:wrap"><span class="pill ok">${I.matched} students matched</span><span class="pill">${I.unlocked} exams unlocked · ${I.locked} locked</span>
      <span class="pill ${I.not_on_portal?.length ? 'warn' : ''}">${I.not_on_portal?.length || 0} in ledger, not on portal</span><span class="pill ${I.not_in_feed?.length ? 'warn' : ''}">${I.not_in_feed?.length || 0} active on portal, not in ledger</span>
      ${I.unknown_subjects?.length ? `<span class="pill bad">${I.unknown_subjects.length} subject names not recognised</span>` : ''}</div>
      <details class="small mt8"><summary class="muted">Details</summary>
        ${I.unknown_subjects?.length ? `<p><b>Subject names the portal does not recognise</b> (their exams stay locked until matched): ${list(I.unknown_subjects, 40)}</p>` : ''}
        <p><b>In the ledger, not on the portal:</b> ${list(I.not_on_portal, 40) || '—'}</p><p><b>Active on the portal, not in the ledger</b> (locked once rules are ON): ${list(I.not_in_feed, 60) || '—'}</p>
        ${R.checks?.conflicts?.length ? `<p><b style="color:var(--bad)">Left unmatched on purpose</b> (two different names share an email or ID in the source data): ${list(R.checks.conflicts, 30)}</p>` : ''}
        ${R.checks?.id_only?.length ? `<p><b>Matched by Student ID only</b> (no email in the ledger): ${list(R.checks.id_only, 30)}</p>` : ''}
        ${I.unknown_programmes?.length ? `<p><b>Programme names that differ from the portal:</b> ${list(I.unknown_programmes, 30)}</p>` : ''}</details>` : ''}
    <div class="tiny dim mt8">${R.enforce ? 'ON: a student can book only what the ledger shows as Unlocked. Your own unlocks and “Set exam” still win.' : 'OFF: the ledger is only being read. Booking works as before until you turn the rules on.'}</div>`;
  $('#fdR').onclick = async () => { try { feedCard(await rpc('exam_admin_feed_set', { p_refresh: true })); toast('Refresh queued — the ledger is read within 5 minutes', 'ok'); } catch (e) { toast(errText(e), 'bad'); } };
  $('#fdE').onclick = async () => { if (!confirm(R.enforce ? 'Turn the ledger rules OFF? Booking goes back to the old rules.' : `Turn the ledger rules ON?\n\n${I.not_in_feed?.length || 0} active portal students are not in the ledger and will be locked, and ${I.locked || 0} subject lines are Locked.`)) return;
    try { feedCard(await rpc('exam_admin_feed_set', { p_enforce: !R.enforce })); } catch (e) { toast(errText(e), 'bad'); } };
}
async function waForBookings(ids) { try { const sl = await rpc('exam_admin_booking_slots', { p_ids: ids.map(Number) }); if (sl.length) waForSlots(sl, { title: 'Approved dates · message' }); } catch {} }
async function reports() {
  frame(`<div class="phead spread"><div><h1>Reports & downloads</h1><div class="small muted">A4 PDFs in the ZICA print style, WhatsApp drafts for your groups, and Excel downloads.</div></div></div>
    <div class="rgrid">
      <section class="card rcard" id="rS"><div class="rhead"><span class="rico">${IC.cal}</span><div><h3>Exam schedule</h3><div class="small muted">Who writes what, when — for the group and the notice board.</div></div></div>
        <div class="three mt16"><div><label class="lb">From</label><input class="inp" type="date" id="sF" value="${dIn(0)}"></div><div><label class="lb">To</label><input class="inp" type="date" id="sT" value="${dIn(7)}"></div>
          <div style="align-self:end"><button class="btn block" id="sL">Show sessions</button></div></div>
        <div id="sBox" class="mt16"></div></section>
      <section class="card rcard" id="rR"><div class="rhead"><span class="rico">${svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>')}</span><div><h3>Results for the notice board</h3>
          <div class="small muted">Only results that are ready to publish are ticked — passed, best attempt, all assignments submitted.</div></div></div>
        <div class="four mt16"><div><label class="lb">Exams from</label><input class="inp" type="date" id="rF" value="${dIn(-30)}"></div><div><label class="lb">To</label><input class="inp" type="date" id="rT" value="${dIn(0)}"></div>
          <div><label class="lb">Software</label><select class="inp" id="rSj"><option value="">All software</option>${META.subjects.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></div>
          <div style="align-self:end"><button class="btn block" id="rL">Show results</button></div></div>
        <div id="rBox" class="mt16"></div></section>
      <section class="card rcard" id="rD"><div class="rhead"><span class="rico">${svg('<path d="M12 3v12m0 0-4-4m4 4 4-4"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>')}</span><div><h3>Downloads (Excel)</h3><div class="small muted">Opens in Excel or Google Sheets. Test student left out.</div></div></div>
        <div class="two mt16"><div><label class="lb">Course (optional)</label><select class="inp" id="dC"><option value="">All courses</option>${(ME.courses || []).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div><div></div></div>
        <div class="dlgrid mt16">
          <button class="dl" data-xl="marks"><b>Marks register</b><span>Every finished exam · score, grade, level, attempt no., warnings, voice flags</span></button>
          <button class="dl" data-xl="subs"><b>Assignment submissions</b><span>Every submission with link & review + a per-student progress sheet</span></button>
          <button class="dl" data-xl="bank"><b>Theory question banks</b><span>All MCQs with options, answer, difficulty & concept — one sheet per software</span></button>
          <button class="dl" data-xl="prac"><b>Practical papers</b><span>Every module paper and its question options, marks and asset links</span></button>
        </div></section>
    </div>`);
  // ---- schedule
  const loadS = async () => {
    const box = $('#sBox'); box.innerHTML = '<div class="spin"></div>';
    let L; try { L = await rpc('exam_admin_schedule', { p_from: toISO($('#sF').value, '00:00'), p_to: toISO($('#sT').value, '23:59') }); } catch (e) { box.innerHTML = ''; return toast(errText(e), 'bad'); }
    L = L.filter((x) => x.students.some((s) => !s.test));
    if (!L.length) { box.innerHTML = '<div class="empty">No sessions with students in these dates.</div>'; return; }
    const subs = [...new Set(L.map((x) => x.subject))];
    const on = new Set(subs);
    const draw = () => {
      const pick = L.filter((x) => on.has(x.subject));
      box.innerHTML = `<div class="chips">${subs.map((s) => `<button class="chip ${on.has(s) ? 'on' : ''}" data-sj="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        <div class="tscroll mt16"><table class="tbl"><tr><th>When</th><th>Software</th><th>Students</th></tr>${pick.map((x) => `<tr><td style="white-space:nowrap">${fmtRange(x.starts_at, x.ends_at)}</td><td><b>${esc(x.subject)}</b></td>
          <td class="small">${x.students.filter((s) => !s.test).map((s) => esc(s.name)).join(', ')}</td></tr>`).join('')}</table></div>
        <div class="row mt16" style="gap:8px;justify-content:flex-end"><button class="btn" id="sW" ${pick.length ? '' : 'disabled'}>WhatsApp message</button><button class="btn pri" id="sP" ${pick.length ? '' : 'disabled'}>A4 schedule PDF</button></div>`;
      $$('[data-sj]', box).forEach((b) => (b.onclick = () => { on.has(b.dataset.sj) ? on.delete(b.dataset.sj) : on.add(b.dataset.sj); draw(); }));
      $('#sW').onclick = async () => { const W = await waMod(); W.waPanel(W.scheduleText(pick), { title: 'Exam schedule', hint: `${pick.length} session(s) · ready for your group` }); };
      $('#sP').onclick = async (e) => { e.target.disabled = true; try { await (await docs()).schedulePDF(pick); } catch (er) { toast(er.message || 'PDF failed', 'bad'); } e.target.disabled = false; };
    };
    draw();
  };
  $('#sL').onclick = loadS; loadS();
  // ---- results
  const loadR = async () => {
    const box = $('#rBox'); box.innerHTML = '<div class="spin"></div>';
    let L; try { L = await rpc('exam_admin_results', { p_from: toISO($('#rF').value, '00:00'), p_to: toISO($('#rT').value, '23:59'), p_course: null, p_subject: $('#rSj').value || null }); } catch (e) { box.innerHTML = ''; return toast(errText(e), 'bad'); }
    if (!L.length) { box.innerHTML = '<div class="empty">No finished exams in these dates.</div>'; return; }
    const why = (x) => { const a = x.assign || {}, all = !(a.req > 0) || (a.submitted || 0) >= a.req;
      if (!x.best) return ['', 'A better attempt exists'];
      if (!x.passed) return ['bad', 'Not passed'];
      if (!all) return ['warn', `Assignments ${a.submitted || 0} of ${a.req}`];
      return ['ok', 'Ready to publish']; };
    const ready = (x) => why(x)[1] === 'Ready to publish';
    const sel = new Set(L.filter(ready).map((x) => x.attempt_id));
    let showScore = true;
    const draw = () => {
      const n = L.filter(ready).length;
      box.innerHTML = `<div class="rsum"><span class="pill ok">${n} ready</span><span class="pill warn">${L.filter((x) => why(x)[0] === 'warn').length} waiting for assignments</span><span class="pill bad">${L.filter((x) => why(x)[0] === 'bad').length} not passed</span>
          <span style="flex:1"></span><button class="btn sm ghost" data-q="ready">Select ready</button><button class="btn sm ghost" data-q="pass">All passed</button><button class="btn sm ghost" data-q="none">None</button></div>
        <div class="tscroll mt8" style="max-height:440px"><table class="tbl"><tr><th></th><th>Student</th><th>Software</th><th>Grade</th><th>Assignments</th><th>Status</th></tr>
        ${L.map((x) => { const [c, t] = why(x); const a = x.assign || {}; return `<tr class="${sel.has(x.attempt_id) ? 'picked' : ''}"><td><input type="checkbox" data-r="${x.attempt_id}" ${sel.has(x.attempt_id) ? 'checked' : ''}></td>
          <td><b>${esc(x.name)}</b><div class="tiny dim">${esc(String(x.code || '').replace(/\.0$/, '') || x.email)}</div></td><td>${esc(x.subject)}<div class="tiny dim">${fmtDate(x.at)} · ${esc(LV[x.level] || x.level)}</div></td>
          <td><b>${esc(x.grade || '')}</b> <span class="tiny dim">${Math.round(x.percent ?? 0)}%</span></td>
          <td>${a.req ? `<div class="prog sm"><i style="width:${Math.round(((a.submitted || 0) / a.req) * 100)}%"></i></div><div class="tiny dim">${a.submitted || 0} of ${a.req} submitted</div>` : '<span class="tiny dim">none needed</span>'}</td>
          <td><span class="pill ${c}">${t}</span></td></tr>`; }).join('')}</table></div>
        <div class="row mt16" style="gap:10px;justify-content:flex-end;flex-wrap:wrap"><label class="small row" style="gap:6px"><input type="checkbox" id="rSc" ${showScore ? 'checked' : ''}> Show scores</label>
          <button class="btn" id="rW" ${sel.size ? '' : 'disabled'}>WhatsApp message</button><button class="btn pri" id="rP" ${sel.size ? '' : 'disabled'}>Print A4 results (${sel.size})</button></div>`;
      $$('[data-r]', box).forEach((c) => (c.onchange = () => { c.checked ? sel.add(c.dataset.r) : sel.delete(c.dataset.r); draw(); }));
      $$('[data-q]', box).forEach((b) => (b.onclick = () => { sel.clear(); L.filter((x) => (b.dataset.q === 'ready' ? ready(x) : b.dataset.q === 'pass' ? x.passed && x.best : false)).forEach((x) => sel.add(x.attempt_id)); draw(); }));
      $('#rSc').onchange = (e) => { showScore = e.target.checked; };
      const rows = () => L.filter((x) => sel.has(x.attempt_id));
      $('#rW').onclick = async () => { const W = await waMod(); W.waPanel(W.resultsText(rows(), { showScore }), { title: 'Results message', hint: `${sel.size} result(s)` }); };
      $('#rP').onclick = async (e) => {
        const r = rows(); const subs = [...new Set(r.map((x) => x.subject))];
        e.target.disabled = true;
        try { await (await docs()).resultsPDF(r, { title: subs.length === 1 ? `${subs[0]} — results` : 'Exam results', showScore }); } catch (er) { toast(er.message || 'PDF failed', 'bad'); }
        e.target.disabled = false;
      };
    };
    draw();
  };
  $('#rL').onclick = loadR; loadR();
  // ---- downloads
  $$('[data-xl]').forEach((b) => (b.onclick = async () => {
    b.classList.add('busy');
    try { await doDownload(b.dataset.xl, $('#dC').value || null); toast('Downloaded', 'ok'); } catch (e) { toast(errText(e), 'bad'); }
    b.classList.remove('busy');
  }));
}
async function doDownload(k, course) {
  const dt = (v) => (v ? new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/am|pm/i, (x) => x.toUpperCase()) : '');
  const today = istLocal(null, 'date');
      const D = await docs();
      if (k === 'marks') {
        const L = await rpc('exam_admin_export_marks', { p_course: course });
        await D.xlsx(`ZICA-Pune_Marks_${today}.xlsx`, [{ name: 'Marks', rows: L.map((x) => ({ Student: x.name, 'Student ID': String(x.code || '').replace(/\.0$/, ''), Email: x.email, Courses: x.courses || '', Status: x.status || '', Software: x.subject,
          Attempt: x.attempt_no, Level: LV[x.level] || x.level, Score: x.score, 'Max marks': x.max, 'Percent': x.percent, Grade: x.grade, Result: x.passed ? 'Passed' : 'Not passed',
          'Result on hold (assignments)': x.held ? 'Yes' : '', 'Finished by': x.how, Warnings: x.warnings, 'Face warnings': x.face, 'Voice heard': x.voice, Started: dt(x.started), Submitted: dt(x.submitted) })) }]);
      }
      if (k === 'subs') {
        const R = await rpc('exam_admin_export_submissions', { p_course: course });
        await D.xlsx(`ZICA-Pune_Assignments_${today}.xlsx`, [
          { name: 'Progress per student', rows: R.progress.map((x) => ({ Student: x.name, 'Student ID': String(x.code || '').replace(/\.0$/, ''), Email: x.email, Courses: x.courses || '', Status: x.status || '', Software: x.subject,
            Required: x.req, Submitted: x.submitted, Approved: x.approved, Redo: x.redo, 'All submitted': x.submitted >= x.req ? 'Yes' : 'No' })) },
          { name: 'All submissions', rows: R.rows.map((x) => ({ Student: x.name, 'Student ID': String(x.code || '').replace(/\.0$/, ''), Email: x.email, Software: x.subject, Module: x.module || '', Assignment: x.acode, Title: x.title,
            Status: x.status, Marks: x.marks ?? '', Link: x.link, 'Student note': x.note || '', Feedback: x.feedback || '', Submitted: dt(x.submitted), Reviewed: dt(x.reviewed), 'Reviewed by': x.by || '' })) }]);
      }
      if (k === 'bank') {
        const Q = await rpc('exam_admin_export_bank', { p_subject: null });
        const DF = { E: 'Easy', M: 'Medium', H: 'Hard' };
        const subs = [...new Set(Q.map((q) => q.subject))];
        const sum = subs.map((s) => { const l = Q.filter((q) => q.subject === s && q.active); return { Software: s, Easy: l.filter((q) => q.difficulty === 'E').length, Medium: l.filter((q) => q.difficulty === 'M').length, Hard: l.filter((q) => q.difficulty === 'H').length, Total: l.length }; });
        await D.xlsx(`ZICA-Pune_Theory-question-banks_${today}.xlsx`, [{ name: 'Summary', rows: sum }, ...subs.map((s) => ({ name: s, rows: Q.filter((q) => q.subject === s).map((q, i) => ({
          '#': i + 1, Difficulty: DF[q.difficulty] || q.difficulty, Concept: q.concept || '', Question: q.q, 'Option A': q.options?.[0] ?? '', 'Option B': q.options?.[1] ?? '', 'Option C': q.options?.[2] ?? '', 'Option D': q.options?.[3] ?? '',
          Answer: 'ABCD'[q.correct] || '', Explanation: q.explanation || '', Active: q.active ? 'Yes' : 'No', 'Question ID': q.id })) }))]);
      }
      if (k === 'prac') {
        const P = await rpc('exam_admin_export_prac', { p_course: course });
        const flat = (c) => (c == null ? '' : typeof c === 'string' ? c : Array.isArray(c) ? c.map(flat).join('\n') : Object.entries(c).map(([k2, v]) => `${k2}: ${flat(v)}`).join('\n'));
        await D.xlsx(`ZICA-Pune_Practical-papers_${today}.xlsx`, [
          { name: 'Papers', rows: P.map((p) => ({ Course: p.course, Module: p.module, Paper: p.paper, Title: p.title, Kind: p.kind, Marks: p.marks, Needs: (p.requires || []).join(', '), 'Needs one of': (p.requires_any || []).join(', '), Options: p.options.length, 'With asset pack': p.options.filter((o) => o.asset_url).length, About: p.blurb || '', Active: p.active ? 'Yes' : 'No' })) },
          { name: 'Question options', rows: P.flatMap((p) => p.options.map((o) => ({ Course: p.course, Module: p.module, Paper: p.paper, 'Paper title': p.title, Option: o.no, 'Option title': o.title, 'Asset pack link': o.asset_url || '(missing)', Content: flat(o.content).slice(0, 32000) }))) }]);
      }
}
