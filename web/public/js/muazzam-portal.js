(function () {
  'use strict';

  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function formatDuration(totalSeconds) {
    var total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    var hours = Math.floor(total / 3600);
    var minutes = Math.floor((total % 3600) / 60);
    var seconds = total % 60;
    return pad2(hours) + ':' + pad2(minutes) + ':' + pad2(seconds);
  }

  /* Mobile navigation */
  var topbar = document.querySelector('[data-mzp-topbar]');
  var navToggle = document.querySelector('[data-mzp-nav-toggle]');
  if (topbar && navToggle) {
    var setNavOpen = function (open) {
      topbar.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    navToggle.addEventListener('click', function () {
      setNavOpen(!topbar.classList.contains('is-open'));
    });
    topbar.querySelectorAll('.mzp-nav a').forEach(function (link) {
      link.addEventListener('click', function () { setNavOpen(false); });
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && topbar.classList.contains('is-open')) {
        setNavOpen(false);
        navToggle.focus();
      }
    });
  }

  /* Hero slider */
  var slider = document.querySelector('[data-mzp-slider]');
  if (slider) {
    var slides = Array.prototype.slice.call(slider.querySelectorAll('[data-mzp-slide]'));
    var dots = Array.prototype.slice.call(slider.querySelectorAll('[data-mzp-slide-to]'));
    var pauseButton = slider.querySelector('[data-mzp-slider-toggle]');
    var current = 0;
    var timer = null;
    var userPaused = false;

    var showSlide = function (index) {
      if (!slides.length) return;
      current = (index + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        var active = i === current;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
      });
      dots.forEach(function (dot, i) {
        var active = i === current;
        dot.classList.toggle('is-active', active);
        if (active) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
    };

    var stopAuto = function () {
      if (timer) {
        window.clearInterval(timer);
        timer = null;
      }
    };

    var startAuto = function () {
      stopAuto();
      if (!reducedMotion && !userPaused && slides.length > 1) {
        timer = window.setInterval(function () { showSlide(current + 1); }, 7000);
      }
    };

    dots.forEach(function (dot, index) {
      dot.addEventListener('click', function () {
        showSlide(index);
        startAuto();
      });
    });

    slider.addEventListener('mouseenter', stopAuto);
    slider.addEventListener('mouseleave', startAuto);
    slider.addEventListener('focusin', stopAuto);
    slider.addEventListener('focusout', startAuto);
    slider.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowLeft') {
        showSlide(current - 1);
        startAuto();
      } else if (event.key === 'ArrowRight') {
        showSlide(current + 1);
        startAuto();
      }
    });

    if (pauseButton) {
      if (reducedMotion) {
        pauseButton.hidden = true;
      } else {
        pauseButton.addEventListener('click', function () {
          userPaused = !userPaused;
          pauseButton.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
          pauseButton.setAttribute('aria-label', userPaused ? 'Play slideshow' : 'Pause slideshow');
          if (userPaused) stopAuto();
          else startAuto();
        });
      }
    }

    showSlide(0);
    startAuto();
  }

  /* Event countdowns from the real events array */
  var countdowns = Array.prototype.slice.call(document.querySelectorAll('[data-countdown]'));
  var updateCountdowns = function () {
    var now = Date.now();
    countdowns.forEach(function (el) {
      var target = Date.parse(el.getAttribute('data-countdown'));
      if (Number.isNaN(target)) return;
      el.textContent = formatDuration(Math.max(0, Math.floor((target - now) / 1000)));
    });
  };
  if (countdowns.length) {
    updateCountdowns();
    window.setInterval(updateCountdowns, 1000);
  }

  /* Live server clock: UTC and AZT (UTC+4) */
  var clockText = function (date) {
    return pad2(date.getUTCHours()) + ':' + pad2(date.getUTCMinutes()) + ':' + pad2(date.getUTCSeconds());
  };
  var updateClocks = function () {
    var now = new Date();
    var utc = clockText(now);
    var azt = clockText(new Date(now.getTime() + 4 * 60 * 60 * 1000));
    document.querySelectorAll('[data-mzp-clock="utc"]').forEach(function (el) { el.textContent = utc; });
    document.querySelectorAll('[data-mzp-clock="azt"]').forEach(function (el) { el.textContent = azt; });
  };
  updateClocks();
  window.setInterval(updateClocks, 1000);

  /* Copy-to-clipboard host button */
  var fallbackCopy = function (text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var copied = false;
    try { copied = document.execCommand('copy'); } catch (err) { copied = false; }
    document.body.removeChild(area);
    return copied;
  };

  var copyText = function (text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  };

  document.querySelectorAll('[data-copy-text]').forEach(function (button) {
    var label = button.querySelector('[data-copy-label]');
    var defaultLabel = label ? label.textContent : '';
    button.addEventListener('click', function () {
      var text = button.getAttribute('data-copy-text') || '';
      var status = document.querySelector('[data-copy-status]');
      copyText(text).then(function (ok) {
        if (label) label.textContent = ok ? 'Copied' : 'Copy failed';
        if (status) status.textContent = ok ? 'Server host copied: ' + text : 'Could not copy server host.';
        window.setTimeout(function () {
          if (label) label.textContent = defaultLabel;
          if (status) status.textContent = '';
        }, 2200);
      });
    });
  });
})();
