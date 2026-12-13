// AI Plug Guide page script. Pages work without it; it only adds the copy buttons and the home page filter.
// It sets no cookies and sends nothing anywhere.
(function () {
  'use strict';
  document.documentElement.classList.add('js');

  // ---- copy buttons on every command or settings block
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest ? ev.target.closest('.copy') : null;
    if (!btn) return;
    var code = btn.parentNode.querySelector('pre');
    if (!code) return;
    var text = code.textContent;
    var done = function () {
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallback(text, done); });
    } else fallback(text, done);
  });
  function fallback(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* nothing to do */ }
    document.body.removeChild(ta);
  }

  // ---- home page: filter the list of apps as you type
  var q = document.getElementById('q'), all = document.getElementById('all-apps');
  if (q && all) {
    var none = document.getElementById('q-none'), popular = document.getElementById('popular');
    var items = all.querySelectorAll('li');
    q.addEventListener('input', function () {
      var v = q.value.trim().toLowerCase(), shown = 0;
      for (var i = 0; i < items.length; i++) {
        var hit = !v || items[i].getAttribute('data-name').indexOf(v) !== -1;
        items[i].hidden = !hit;
        if (hit) shown++;
      }
      // While searching, the matches move up under the box.
      if (popular) { popular.hidden = !!v; popular.previousElementSibling.hidden = !!v; }
      if (v) q.parentNode.insertBefore(all, none.nextSibling); else document.getElementById('all').after(all);
      none.hidden = shown > 0;
    });
    q.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter') return;
      for (var i = 0; i < items.length; i++) if (!items[i].hidden) { location.href = items[i].querySelector('a').href; return; }
    });
  }
})();
