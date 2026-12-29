/* ===========================================================================
   ZICA portal switcher
   ---------------------------------------------------------------------------
   One component, dropped into both repositories, so that wherever a student,
   a faculty member or the management lands they can reach everything else.

   Until now each portal was its own island: the Production Portal had no way
   back to the dashboard, and the dashboard linked out without coming home.
   This puts the same door in every wall.

   It carries its own styles in a shadow root, so it looks the same on the
   dark exam portal and the cream Production Portal and cannot be disturbed by
   either one's CSS. Drop in the file, call ZicaSwitch.mount(), nothing else.

     <script src="assets/zica-switch.js"></script>
     ZicaSwitch.mount({ here: 'production', role: 'student', into: el });

   `here`  which portal we are on, so it is marked as current
   `role`  'student' | 'faculty' | 'admin' | 'management' | 'sales'
   `into`  optional element to place the button in; otherwise it floats
   =========================================================================== */
(function (root) {
  'use strict';

  var BASE = 'https://zicapune.github.io';

  // Who sees what. Students never see the faculty register or the admin desk.
  var PLACES = [
    { id: 'dashboard', name: 'Dashboard', note: 'Where you start',
      url: BASE + '/zica-pune-portal/exams/dashboard.html',
      roles: ['student', 'faculty', 'admin', 'management', 'sales'] },

    { id: 'notes', name: 'Notes & material', note: 'Your subjects, to read',
      url: BASE + '/zica-pune-portal/exams/notes.html',
      roles: ['student', 'faculty', 'admin', 'management'] },

    { id: 'leave', name: 'Leave & online', note: 'Apply, attach proof, follow it',
      url: BASE + '/zica-pune-portal/exams/leave.html',
      roles: ['student'] },

    { id: 'syllabus-mine', name: 'My syllabus', note: 'What you are taught, to keep',
      url: BASE + '/zica-pune-portal/exams/syllabus.html',
      roles: ['student'] },

    { id: 'exams', name: 'Software exams', note: 'Book and sit your exams',
      url: BASE + '/zica-pune-portal/exams/',
      roles: ['student', 'faculty', 'admin', 'management'] },

    { id: 'syllabus', name: 'Syllabus & attendance', note: 'Mark the register, cover topics',
      url: BASE + '/zica-pune-portal/exams/faculty-syllabus.html',
      roles: ['faculty', 'admin', 'management'] },

    { id: 'courses', name: 'Courses & software', note: 'The flow, and who finished what',
      url: BASE + '/zica-pune-portal/exams/courses.html',
      roles: ['faculty', 'admin', 'management', 'sales'] },

    { id: 'requests', name: 'Requests desk', note: 'Leave, approvals, anything waiting',
      url: BASE + '/zica-pune-portal/exams/requests.html',
      roles: ['admin', 'management'] },

    { id: 'production', name: 'Production Portal', note: 'War rooms and showcases',
      url: BASE + '/zica-production-portal/',
      roles: ['student', 'faculty', 'admin', 'management', 'sales'] }
  ];

  var ICON = {
    dashboard: 'M3 10.5 12 3l9 7.5M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5',
    notes: 'M4 4.5A1.5 1.5 0 0 1 5.5 3H17l3 3v14.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20.5zM8 9h7M8 13h8M8 17h5',
    'syllabus-mine': 'M5 4.5h11l3 3V21H5zM9 9h5M9 13h7M9 17h4',
    leave: 'M3.5 5h17v16h-17zM8 3v4M16 3v4M3.5 10h17M9 15l2 2 4-4',
    exams: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2zM9 7h7',
    syllabus: 'M22 10 12 5 2 10l10 5 10-5zM6 12v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5',
    courses: 'M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13l-5.5 2zM9 4.5v13M15 6.5v13',
    requests: 'M9 4.5h6a1.5 1.5 0 0 1 1.5 1.5v.5h2A1.5 1.5 0 0 1 20 8v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20V8a1.5 1.5 0 0 1 1.5-1.5h2V6A1.5 1.5 0 0 1 9 4.5zM8.5 13l2.5 2.5 4.5-5',
    production: 'M2.5 4h19v16h-19zM7 4v16M17 4v16M2.5 12h19M2.5 8h4.5M2.5 16h4.5M17 8h4.5M17 16h4.5'
  };

  var CSS = [
    ':host{all:initial}',
    '*{box-sizing:border-box;font-family:Figtree,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',

    '.btn{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 11px 0 10px;',
    'border-radius:9px;border:1px solid var(--zs-line);background:var(--zs-btn);color:var(--zs-ink);',
    'font-size:13px;font-weight:600;cursor:pointer;transition:.16s;white-space:nowrap}',
    '.btn:hover{border-color:#ec6a22;color:#ec6a22}',
    '.btn svg{flex:none}',
    '.btn .cap{display:inline}',
    '@media(max-width:620px){.btn .cap{display:none}.btn{padding:0 9px}}',

    '.fl{position:fixed;right:16px;bottom:16px;z-index:2147483000}',

    '.sheet{position:fixed;inset:0;z-index:2147483001;display:none}',
    '.sheet.on{display:block}',
    '.scrim{position:absolute;inset:0;background:rgba(10,11,14,.55);backdrop-filter:blur(3px);',
    'animation:f .16s ease both}',
    '@keyframes f{from{opacity:0}to{opacity:1}}',

    '.card{position:absolute;width:min(94vw,340px);background:var(--zs-card);color:var(--zs-ink);',
    'border:1px solid var(--zs-line);border-radius:16px;overflow:hidden;',
    'box-shadow:0 24px 60px -18px rgba(0,0,0,.5);animation:p .18s cubic-bezier(.2,.9,.3,1) both}',
    '@keyframes p{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}',

    '.hd{position:relative;padding:14px 16px 11px;border-bottom:1px solid var(--zs-line);',
    'background:linear-gradient(135deg,rgba(236,106,34,.12),transparent 62%)}',
    '.hd b{display:block;font-family:Jost,Figtree,sans-serif;font-size:14.5px;font-weight:600;letter-spacing:-.01em}',
    '.hd span{display:block;margin-top:2px;font-size:11.5px;color:var(--zs-dim)}',

    '.list{padding:6px}',
    'a.it{display:flex;align-items:center;gap:11px;padding:9px 10px;border-radius:10px;',
    'text-decoration:none;color:inherit;transition:background .13s}',
    'a.it:hover{background:var(--zs-hov)}',
    'a.it .ic{width:32px;height:32px;flex:none;border-radius:9px;display:grid;place-items:center;',
    'background:var(--zs-hov);color:var(--zs-ink2)}',
    'a.it b{display:block;font-size:13.5px;font-weight:600}',
    'a.it span{display:block;font-size:11.5px;color:var(--zs-dim);margin-top:1px}',
    'a.it[aria-current]{background:rgba(236,106,34,.12)}',
    'a.it[aria-current] .ic{background:linear-gradient(140deg,#ec6a22,#ff8a4c);color:#fff}',
    'a.it[aria-current] b{color:#ec6a22}',
    '.now{margin-left:auto;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#ec6a22}',

    '.ft{padding:9px 16px 12px;border-top:1px solid var(--zs-line);font-size:11px;color:var(--zs-dim)}',

    /* On a phone the card becomes a sheet at the bottom, where the thumb is.
       It also gets a grab handle so it reads as something you can dismiss. */
    '@media(max-width:560px){',
    '.card{left:0 !important;right:0 !important;bottom:0 !important;top:auto !important;',
    'width:100%;border-radius:18px 18px 0 0;max-height:86vh;overflow:auto;',
    'padding-bottom:env(safe-area-inset-bottom,0);animation:u .2s cubic-bezier(.2,.9,.3,1) both}',
    '@keyframes u{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}',
    '.hd{padding-top:18px}',
    '.hd::before{content:"";position:absolute;top:7px;left:50%;transform:translateX(-50%);',
    'width:36px;height:4px;border-radius:99px;background:var(--zs-line)}',
    'a.it{padding:12px 10px}',
    'a.it .ic{width:36px;height:36px}',
    '}',

    /* the component reads the page it is on, so it suits either theme */
    ':host{--zs-card:#1b1e25;--zs-ink:#f1efea;--zs-ink2:#cfccc4;--zs-dim:#97948c;',
    '--zs-line:#2d323c;--zs-hov:#242932;--zs-btn:transparent}',
    ':host(.light){--zs-card:#fffdf8;--zs-ink:#1a1b20;--zs-ink2:#4a4d57;--zs-dim:#6f7380;',
    '--zs-line:#e5dfd3;--zs-hov:#f4f0e7;--zs-btn:transparent}'
  ].join('');

  function svg(d) {
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"' +
           ' stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  }

  // Is the bar we are sitting IN a light one? Reading the page body was
  // wrong: the Production Portal's header is yellow, or navy, or white,
  // depending on which world you are in, while the body behind it is
  // something else entirely — so the button came out black on black. Walk
  // up from where we are actually mounted and use the first real colour.
  function nearestBg(el) {
    for (var n = el; n && n !== document.documentElement; n = n.parentElement) {
      var cs = getComputedStyle(n);
      var m = /rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?/.exec(cs.backgroundColor);
      if (m && (m[4] === undefined || parseFloat(m[4]) > 0.35)) return m;
      // a header painted with a gradient rather than a flat colour
      var g = /rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(cs.backgroundImage || '');
      if (g) return g;
    }
    return /rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(
      getComputedStyle(document.body).backgroundColor) || null;
  }

  function placeIsLight(el) {
    try {
      var m = nearestBg(el);
      if (!m) return false;
      return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) > 145;
    } catch (e) { return false; }
  }

  function mount(opts) {
    opts = opts || {};
    var here = opts.here || '';
    var role = opts.role || 'student';

    var old = document.getElementById('zica-switch');
    if (old) old.remove();

    var host = document.createElement('div');
    host.id = 'zica-switch';
    if (!opts.into) host.className = 'fl';
    var sr = host.attachShadow({ mode: 'open' });

    var places = PLACES.filter(function (p) { return p.roles.indexOf(role) >= 0; });

    var items = places.map(function (p) {
      var cur = p.id === here;
      return '<a class="it" href="' + p.url + '"' + (cur ? ' aria-current="page"' : '') + '>' +
             '<span class="ic">' + svg(ICON[p.id]) + '</span>' +
             '<span><b>' + p.name + '</b><span>' + p.note + '</span></span>' +
             (cur ? '<span class="now">Here</span>' : '') + '</a>';
    }).join('');

    sr.innerHTML =
      '<style>' + CSS + '</style>' +
      '<button class="btn" part="button" aria-haspopup="menu" aria-expanded="false">' +
      svg('M4 6h16M4 12h16M4 18h16') +
      '<span class="cap">ZICA portals</span></button>' +
      '<div class="sheet" role="dialog" aria-label="ZICA portals">' +
      '<div class="scrim"></div>' +
      '<div class="card"><div class="hd"><b>ZICA Pune Kothrud</b>' +
      '<span>Everything you have access to, in one place</span></div>' +
      '<div class="list">' + items + '</div>' +
      '<div class="ft">Signed in once — the same account works across all of them.</div>' +
      '</div></div>';

    var parent = opts.into || document.body;
    parent.appendChild(host);

    // Read the theme now, and again whenever the page changes it, so the
    // switcher never ends up dark text on a dark bar (or the reverse).
    function matchTheme() {
      var light = placeIsLight(parent);
      host.classList.toggle('light', light);
    }
    matchTheme();
    try {
      var mo = new MutationObserver(matchTheme);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    } catch (e) {}
    try {
      window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', matchTheme);
    } catch (e) {}
    window.addEventListener('zica:theme', matchTheme);

    var btn = sr.querySelector('.btn');
    var sheet = sr.querySelector('.sheet');
    var card = sr.querySelector('.card');

    function place() {
      var r = btn.getBoundingClientRect();
      var w = Math.min(window.innerWidth * 0.94, 340);
      var left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      var below = window.innerHeight - r.bottom;
      card.style.left = left + 'px';
      if (below > 380 || below > r.top) {
        card.style.top = (r.bottom + 8) + 'px';
        card.style.bottom = 'auto';
      } else {
        card.style.bottom = (window.innerHeight - r.top + 8) + 'px';
        card.style.top = 'auto';
      }
    }
    function open(on) {
      sheet.classList.toggle('on', on);
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { place(); sr.querySelector('a.it').focus(); }
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      open(!sheet.classList.contains('on'));
    });
    sr.querySelector('.scrim').addEventListener('click', function () { open(false); });

    // Choosing somewhere to go has to shut the sheet. It did not, and a
    // student reported it: tapping the page you are already on navigates
    // nowhere, so the sheet just sat there looking stuck. Even for a real
    // destination, GitHub Pages takes a moment, and an open sheet over a
    // page that is clearly loading reads as broken. Close it either way.
    Array.prototype.forEach.call(sr.querySelectorAll('a.it'), function (a) {
      a.addEventListener('click', function (e) {
        var samePlace = a.hasAttribute('aria-current') ||
                        a.getAttribute('href').split('#')[0] ===
                        location.href.split('#')[0].replace(/index\.html$/, '');
        if (samePlace) e.preventDefault();   // already here; just shut it
        open(false);
      });
    });

    // Coming back with the browser's Back button restores the page from
    // cache with the sheet exactly as it was — open. Shut it on arrival.
    window.addEventListener('pageshow', function () { open(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') open(false);
    });
    window.addEventListener('resize', function () {
      if (sheet.classList.contains('on')) place();
    });

    return host;
  }

  root.ZicaSwitch = { mount: mount, places: PLACES };
})(window);
