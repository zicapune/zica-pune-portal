/* ===========================================================================
   ZICA note runtime
   ---------------------------------------------------------------------------
   Injected into every note alongside zica-note.css. It does three things:

     1. sets the course family, so the note picks up its secondary colour
     2. keeps the material on the portal — no menu, no save, no drag, no print
     3. tells the viewer how long the student stayed, so the open is recorded
        with a duration rather than a bare timestamp

   None of this is a lock. A determined student can read the page source like
   anyone can with any web page. It is here so that the ordinary paths —
   right-click and save, Ctrl+S, print to PDF, drag the image out — do not
   quietly hand out a copy that then circulates with nobody's name on it.
   =========================================================================== */
(function () {
  'use strict';

  var cfg = {};
  try {
    var tag = document.currentScript || document.querySelector('script[data-zica-note]');
    if (tag) cfg = JSON.parse(tag.getAttribute('data-zica-note') || '{}');
  } catch (e) { cfg = {}; }

  /* --- 1. the course family ---------------------------------------------- */
  if (cfg.family) document.documentElement.setAttribute('data-fam', cfg.family);

  /* --- 1b. reconciling nine palettes -------------------------------------
     The stylesheet remaps every custom property the notes declare, which
     carries most of each document across. What it cannot reach from CSS alone
     is colour written literally into a rule: a hero band painted with a dark
     gradient, or a heading filled through background-clip. Those are found
     here, once, by reading what the browser actually computed.

     A dark band is left dark — on warm paper it reads as a deliberate opening
     rather than a mistake — and only the text inside it is lifted. Gradient
     headings are refilled in ZICA orange so a Premiere note and a CorelDRAW
     note open the same way.                                                 */
  function lum(c) {
    var m = /rgba?\(([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?/.exec(c || '');
    if (!m) return null;
    if (m[4] !== undefined && parseFloat(m[4]) < 0.5) return null;   // see-through
    var f = [m[1], m[2], m[3]].map(function (v) {
      v = parseFloat(v) / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2];
  }

  function darkImage(img) {
    if (!img || img === 'none') return false;
    var stops = img.match(/rgba?\([^)]+\)|#[0-9a-f]{3,8}/gi) || [];
    if (!stops.length) return false;
    var vals = stops.map(function (s) {
      if (s[0] === '#') {
        var h = s.slice(1);
        if (h.length === 3) h = h.replace(/./g, '$&$&');
        return lum('rgb(' + [0, 2, 4].map(function (i) {
          return parseInt(h.substr(i, 2), 16);
        }).join(',') + ')');
      }
      return lum(s);
    }).filter(function (v) { return v !== null; });
    if (!vals.length) return false;
    return vals.reduce(function (a, b) { return a + b; }, 0) / vals.length < 0.22;
  }

  function normalise() {
    var all = document.body.querySelectorAll('*');
    var dark = [];

    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      var cs = getComputedStyle(el);

      // a heading poured through a gradient: refill it in the house orange
      if (cs.webkitTextFillColor === 'rgba(0, 0, 0, 0)' ||
          cs.webkitTextFillColor === 'transparent') {
        el.style.setProperty('background-image',
          'linear-gradient(92deg,#ec6a22,#ff9a4d)', 'important');
        continue;
      }

      var bl = lum(cs.backgroundColor);
      var isDark = (bl !== null && bl < 0.17) || darkImage(cs.backgroundImage);
      if (!isDark) continue;
      var r = el.getBoundingClientRect();
      if (r.width * r.height < 12000) continue;       // a chip, not a band
      dark.push(el);
    }

    // keep the band, lift the words out of it
    dark.forEach(function (band) {
      if (dark.some(function (o) { return o !== band && o.contains(band); })) return;
      band.setAttribute('data-zica-dark', '');
      var kids = band.querySelectorAll('*');
      [band].concat([].slice.call(kids)).forEach(function (el) {
        var es = getComputedStyle(el);
        // a pale chip sitting on the band keeps its own dark text
        if (el !== band) {
          var own = lum(es.backgroundColor);
          if (own !== null && own > 0.45) return;
          for (var p = el.parentElement; p && p !== band; p = p.parentElement) {
            var pl = lum(getComputedStyle(p).backgroundColor);
            if (pl !== null && pl > 0.45) return;
          }
        }
        var l = lum(es.color);
        if (l !== null && l < 0.42) {
          el.style.setProperty('color',
            /^(H1|H2|H3|H4|STRONG|B)$/.test(el.tagName) ? '#f8f5f0' : '#ded9d1',
            'important');
        }
      });
    });
  }

  /* --- 2. keep it on the portal ------------------------------------------ */
  function stop(e) { e.preventDefault(); return false; }

  document.addEventListener('contextmenu', stop);
  document.addEventListener('dragstart', stop);
  document.addEventListener('copy', function (e) {
    // allow copying out of a field the student is typing into
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    stop(e);
  });

  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    if (mod && (k === 's' || k === 'p' || k === 'u')) return stop(e);
    if (mod && e.shiftKey && (k === 's')) return stop(e);
  });

  window.addEventListener('beforeprint', function () {
    try { window.parent.postMessage({ zica: 'print-attempt' }, '*'); } catch (e) {}
  });

  /* --- 3. the colophon ---------------------------------------------------- */
  function colophon() {
    if (document.querySelector('.zica-colophon')) return;
    var who = cfg.author_name || 'Chaitanya Jadkar';
    var post = cfg.author_role || 'Academic Head';
    var org = cfg.centre || 'ZICA Pune Kothrud';
    var el = document.createElement('footer');
    el.className = 'zica-colophon';
    el.innerHTML =
      '<div class="zc-by">Designed and written by <b>' + esc(who) + '</b><br>' + esc(post) + '</div>' +
      '<div class="zc-org">' + esc(org) + '</div>' +
      '<div class="zc-note">Study material for enrolled students. Read on the portal — please do not copy, ' +
      'redistribute or post it elsewhere.</div>';
    document.body.appendChild(el);
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* --- 4. how long they stayed -------------------------------------------- */
  var started = Date.now();
  var active = 0;
  var last = Date.now();
  var awake = true;

  function tick() {
    var now = Date.now();
    if (awake && now - last < 60000) active += now - last;
    last = now;
  }
  ['scroll', 'click', 'keydown', 'mousemove', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function () { awake = true; tick(); }, { passive: true });
  });
  document.addEventListener('visibilitychange', function () {
    tick();
    awake = !document.hidden;
  });
  setInterval(function () {
    tick();
    send();
  }, 20000);

  function send() {
    try {
      window.parent.postMessage({
        zica: 'note-seen',
        slug: cfg.slug || null,
        seconds: Math.round(active / 1000),
        total: Math.round((Date.now() - started) / 1000)
      }, '*');
    } catch (e) {}
  }
  window.addEventListener('pagehide', function () { tick(); send(); });
  window.addEventListener('beforeunload', function () { tick(); send(); });

  /* --- go ----------------------------------------------------------------- */
  function start() {
    colophon();
    try { normalise(); } catch (e) { /* a note must still open if this fails */ }
    // panels that were hidden at load get the same treatment when they appear
    var again = null;
    new MutationObserver(function () {
      clearTimeout(again);
      again = setTimeout(function () { try { normalise(); } catch (e) {} }, 350);
    }).observe(document.body, { childList: true, subtree: true, attributes: true,
                                attributeFilter: ['class', 'style'] });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
