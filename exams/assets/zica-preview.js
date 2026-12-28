/* ===========================================================================
   ZICA preview bar
   ---------------------------------------------------------------------------
   When the Academic Head is looking at the portal as someone else, this sits
   across the top of whatever page they are on and offers the way back.

   Previewing is stored on the server against the signed-in user, so it
   already follows them from page to page. What was missing was any sign of
   it outside the two pages that drew their own bar, and any way back from
   the others. One file, included everywhere, fixes both.

     <script src="assets/zica-preview.js"></script>
     ZicaPreview.show(whoami, supabaseClient);

   Call it with whatever acad_whoami returned. If nobody is being previewed
   it does nothing at all.
   =========================================================================== */
(function (root) {
  'use strict';

  var CSS = [
    ':host{all:initial}',
    '@media print{:host{display:none !important}.bar{display:none !important}}',
    '*{box-sizing:border-box;font-family:Figtree,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}',
    '.bar{position:fixed;left:0;right:0;top:0;z-index:2147483600;display:flex;align-items:center;',
    'gap:12px;padding:8px 14px;background:linear-gradient(90deg,#4c2a86,#6d4ee0);color:#fff;',
    'font-size:13.5px;box-shadow:0 6px 20px -8px rgba(0,0,0,.55)}',
    '.eye{flex:none;opacity:.9}',
    '.txt{min-width:0;line-height:1.3}',
    '.txt b{font-weight:700}',
    '.txt span{display:block;font-size:11.5px;opacity:.82;margin-top:1px}',
    '.sp{flex:1}',
    'button{font:inherit;cursor:pointer;border:0;border-radius:8px;padding:7px 13px;font-weight:600;',
    'font-size:13px;background:rgba(255,255,255,.16);color:#fff;transition:.15s;white-space:nowrap}',
    'button:hover{background:rgba(255,255,255,.28)}',
    'button.out{background:#fff;color:#3b2168}',
    'button.out:hover{background:#f2ecff}',
    '@media(max-width:640px){.txt span{display:none}.bar{padding:7px 10px;gap:8px}}'
  ].join('');

  function eye() {
    return '<svg class="eye" width="17" height="17" viewBox="0 0 24 24" fill="none"' +
      ' stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var WORD = {
    student: 'a student', faculty: 'a faculty member',
    management: 'management', sales: 'the sales team'
  };

  function show(me, sb) {
    var old = document.getElementById('zica-preview');
    if (old) old.remove();

    var v = me && me.viewing;
    if (!v) { document.documentElement.style.paddingTop = ''; return null; }

    var host = document.createElement('div');
    host.id = 'zica-preview';
    var sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="bar" role="status">' + eye() +
      '<div class="txt"><b>Seeing the portal as ' + esc(v.label || WORD[v.kind] || v.kind) + '</b>' +
      '<span>Read only — nothing you click here changes anything, and this follows you ' +
      'from page to page until you stop.</span></div>' +
      '<div class="sp"></div>' +
      '<button class="out" id="stop">Back to myself</button>' +
      '</div>';

    host.setAttribute('data-noprint','1');
    host.style.setProperty('--zp','1');
    if(!document.getElementById('zp-print')){
      var ps=document.createElement('style'); ps.id='zp-print';
      ps.textContent='@media print{#zica-preview{display:none !important}}';
      document.head.appendChild(ps);
    }
    document.body.appendChild(host);
    // push the page down so a sticky header is not hidden behind the bar
    document.documentElement.style.paddingTop = '44px';

    sr.getElementById('stop').onclick = async function () {
      var b = sr.getElementById('stop');
      b.disabled = true; b.textContent = 'Going back…';
      try { if (sb) await sb.rpc('acad_view_as_clear'); } catch (e) {}
      location.reload();
    };

    return host;
  }

  root.ZicaPreview = { show: show };
})(window);
