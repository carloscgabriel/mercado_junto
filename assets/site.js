/* MercadoJunto — comportamento do site. Sem cookies e sem dados pessoais. */
(function () {
  'use strict';

  // ---- Menu do celular ----
  var header = document.querySelector('.site-header');
  var menuBtn = document.querySelector('.menu-btn');
  if (header && menuBtn) {
    menuBtn.addEventListener('click', function () {
      var open = header.classList.toggle('menu-open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    });
    header.querySelectorAll('.site-nav a').forEach(function (a) {
      a.addEventListener('click', function () {
        header.classList.remove('menu-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.setAttribute('aria-label', 'Abrir menu');
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('menu-open')) {
        header.classList.remove('menu-open');
        menuBtn.setAttribute('aria-expanded', 'false');
        menuBtn.focus();
      }
    });
  }

  // ---- Aviso curto ("Copiado") ----
  var toast;
  function showToast(target, text) {
    if (!toast) {
      toast = document.createElement('div');
      toast.setAttribute('role', 'status');
      toast.style.cssText = 'position:fixed;z-index:200;padding:7px 12px;background:#1a2a23;color:#f4ecdc;' +
        'font:500 13px/1.2 Inter,system-ui,sans-serif;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.18);' +
        'pointer-events:none;opacity:0;transform:translate(-50%,-100%) translateY(4px);' +
        'transition:opacity 160ms ease,transform 160ms ease;white-space:nowrap';
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    var r = target.getBoundingClientRect();
    toast.style.left = (r.left + r.width / 2) + 'px';
    toast.style.top = (r.top - 6) + 'px';
    void toast.offsetWidth;
    toast.style.opacity = '1';
    toast.style.transform = 'translate(-50%,-100%) translateY(0)';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transform = 'translate(-50%,-100%) translateY(4px)';
    }, 1600);
  }
  function copyText(text, target, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast(target, label); }).catch(function () {});
    }
  }

  // ---- E-mail do suporte montado aqui (fora do HTML, contra robôs de spam) ----
  document.querySelectorAll('a[data-mailto-u]').forEach(function (a) {
    var email = a.getAttribute('data-mailto-u') + '@' + a.getAttribute('data-mailto-d');
    a.href = 'mailto:' + email;
    a.addEventListener('click', function () { copyText(email, a, 'E-mail copiado'); });
  });

  // ---- Botões "Copiar" (imprensa) ----
  document.querySelectorAll('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var src = document.getElementById(btn.getAttribute('data-copy'));
      if (src) copyText(src.textContent.replace(/\s+/g, ' ').trim(), btn, 'Texto copiado');
    });
  });

  // ---- Origem da visita nos links das lojas ----
  // Quem chega por um link curto (/ig, /wa, /qr...) traz ?utm_source=<canal>;
  // o canal segue para a Play (aparece em "Aquisição" na Play Console) e para
  // a App Store (ct= do link de campanha; aparece em Análise > Campanhas no
  // App Store Connect).
  var m = /[?&]utm_source=([a-z0-9_-]{1,20})(?:&|$)/i.exec(location.search);
  if (m) {
    var canal = m[1].toLowerCase();
    document.querySelectorAll('a[href*="play.google.com/store/apps/details"]').forEach(function (a) {
      a.href = a.href.replace(/referrer=utm_source%3D[a-z0-9_-]+/i, 'referrer=utm_source%3D' + canal);
    });
    document.querySelectorAll('a[href*="apps.apple.com"][href*="ct="]').forEach(function (a) {
      a.href = a.href.replace(/([?&]ct=)[a-z0-9_-]+/i, '$1' + canal);
    });
  }

  // ---- Painel de transparência: Resumo / Detalhes ----
  // (no celular o Data Studio esconde a navegação entre as páginas)
  var painel = document.getElementById('painel');
  if (painel) {
    var tabs = document.querySelectorAll('[data-panel-page]');
    var base = painel.getAttribute('src').replace(/[^/]+$/, '');
    var fit = function (tab) {
      // No celular, a altura vem do CSS (o painel rola por dentro).
      var mobile = window.matchMedia('(max-width: 760px)').matches;
      painel.style.height = mobile ? '' : tab.getAttribute('data-h') + 'px';
    };
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t) { t.setAttribute('aria-pressed', t === tab ? 'true' : 'false'); });
        painel.setAttribute('src', base + tab.getAttribute('data-panel-page'));
        fit(tab);
      });
    });
    window.addEventListener('resize', function () {
      var cur = document.querySelector('[data-panel-page][aria-pressed="true"]');
      if (cur) fit(cur);
    });
  }

  // ---- Vídeo ----
  var modal = document.getElementById('video-modal');
  if (modal) {
    var video = modal.querySelector('video');
    var closeBtn = modal.querySelector('.video-close');
    var lastFocus = null;
    var open = function (e) {
      if (e) e.preventDefault();
      lastFocus = document.activeElement;
      modal.classList.add('open');
      document.body.style.overflow = 'hidden';
      closeBtn.focus();
      try { video.currentTime = 0; var p = video.play(); if (p && p.catch) p.catch(function () {}); } catch (err) {}
    };
    var close = function () {
      modal.classList.remove('open');
      document.body.style.overflow = '';
      try { video.pause(); } catch (err) {}
      if (lastFocus) lastFocus.focus();
    };
    document.querySelectorAll('[data-open-video]').forEach(function (b) { b.addEventListener('click', open); });
    closeBtn.addEventListener('click', close);
    modal.addEventListener('click', function (e) { if (e.target === modal) close(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('open')) close();
    });
  }
})();
