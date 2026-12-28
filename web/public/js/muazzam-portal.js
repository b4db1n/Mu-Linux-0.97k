(function () {
  'use strict';

  var BAKU_OFFSET_MS = 4 * 60 * 60 * 1000;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function pad2(value) {
    return value < 10 ? '0' + value : String(value);
  }

  function formatDuration(totalSeconds) {
    var total = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    var days = Math.floor(total / 86400);
    var hours = Math.floor((total % 86400) / 3600);
    var minutes = Math.floor((total % 3600) / 60);
    var seconds = total % 60;
    var clock = pad2(hours) + ':' + pad2(minutes) + ':' + pad2(seconds);
    return days > 0 ? days + 'd ' + clock : clock;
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

  /* Live server clock: Asia/Baku (GMT+4, no DST) */
  var updateClock = function () {
    var now = new Date();
    var shifted = new Date(now.getTime() + BAKU_OFFSET_MS);
    var text = pad2(shifted.getUTCHours()) + ':' + pad2(shifted.getUTCMinutes()) + ':' + pad2(shifted.getUTCSeconds());
    document.querySelectorAll('[data-mzp-clock="baku"]').forEach(function (el) {
      el.textContent = text;
    });
  };
  if (document.querySelector('[data-mzp-clock="baku"]')) {
    updateClock();
    window.setInterval(updateClock, 1000);
  }

  /* Weekend 100x: Friday 00:00 to Monday 00:00 in Asia/Baku (GMT+4) */
  var weekendEls = Array.prototype.slice.call(document.querySelectorAll('[data-mzp-weekend]'));
  var weekendState = function (nowMs) {
    var shifted = new Date(nowMs + BAKU_OFFSET_MS);
    var day = shifted.getUTCDay();
    var active = day === 5 || day === 6 || day === 0;
    var daysUntilTarget = active ? (day === 5 ? 3 : day === 6 ? 2 : 1) : (5 - day + 7) % 7;
    var targetMs = Date.UTC(
      shifted.getUTCFullYear(),
      shifted.getUTCMonth(),
      shifted.getUTCDate() + daysUntilTarget,
      0, 0, 0
    ) - BAKU_OFFSET_MS;
    return {
      active: active,
      remainingSeconds: Math.max(0, Math.floor((targetMs - nowMs) / 1000))
    };
  };
  var updateWeekend = function () {
    if (!weekendEls.length) return;
    var state = weekendState(Date.now());
    weekendEls.forEach(function (el) {
      el.classList.toggle('is-active', state.active);
      var timer = el.querySelector('[data-mzp-weekend-timer]');
      if (timer) timer.textContent = formatDuration(state.remainingSeconds);
      var label = el.querySelector('[data-mzp-weekend-state]');
      if (label) label.textContent = state.active ? 'ACTIVE · ENDS IN' : 'STARTS IN';
    });
  };
  if (weekendEls.length) {
    updateWeekend();
    window.setInterval(updateWeekend, 1000);
  }

  /* Scheduled event countdowns from the real events config */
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

  /* Player search: clean loading state while the server answers */
  var searchForm = document.querySelector('.mzp-search-form');
  if (searchForm) {
    var searchPage = document.querySelector('.mzp-page');
    var searchInput = searchForm.querySelector('.mzp-input');
    var searchButton = searchForm.querySelector('button[type="submit"]');
    var searchLabel = searchForm.querySelector('.mzp-btn__label');
    var searchLoading = document.querySelector('[data-mzp-search-loading]');
    var resetSearch = function () {
      searchForm.classList.remove('is-loading');
      searchForm.removeAttribute('aria-busy');
      if (searchButton) searchButton.disabled = false;
      if (searchLabel) searchLabel.textContent = 'SEARCH';
      if (searchLoading) searchLoading.hidden = true;
      if (searchPage) searchPage.classList.remove('is-loading');
    };
    searchForm.addEventListener('submit', function (event) {
      var query = searchInput ? searchInput.value.trim() : '';
      if (!query) return;
      event.preventDefault();
      searchForm.classList.add('is-loading');
      searchForm.setAttribute('aria-busy', 'true');
      if (searchButton) searchButton.disabled = true;
      if (searchLabel) searchLabel.textContent = 'SEARCHING…';
      if (searchLoading) searchLoading.hidden = false;
      if (searchPage) searchPage.classList.add('is-loading');
      window.setTimeout(function () { searchForm.submit(); }, 20);
    });
    window.addEventListener('pageshow', resetSearch);
    resetSearch();
  }

  /* Rotating DID YOU KNOW? tips */
  var tipsRoot = document.querySelector('[data-mzp-tips]');
  if (tipsRoot && !reducedMotion) {
    var tipItems = Array.prototype.slice.call(tipsRoot.querySelectorAll('[data-mzp-tip]'));
    if (tipItems.length > 1) {
      var currentTip = 0;
      var tipTimer = null;
      var showTip = function (index) {
        currentTip = (index + tipItems.length) % tipItems.length;
        tipItems.forEach(function (item, i) {
          var active = i === currentTip;
          item.classList.toggle('is-active', active);
          item.setAttribute('aria-hidden', active ? 'false' : 'true');
        });
      };
      var stopTips = function () {
        if (tipTimer) {
          window.clearInterval(tipTimer);
          tipTimer = null;
        }
      };
      var startTips = function () {
        stopTips();
        tipTimer = window.setInterval(function () { showTip(currentTip + 1); }, 6500);
      };
      tipsRoot.addEventListener('mouseenter', stopTips);
      tipsRoot.addEventListener('mouseleave', startTips);
      tipsRoot.addEventListener('focusin', stopTips);
      tipsRoot.addEventListener('focusout', startTips);
      startTips();
    }
  }

  /* Copy-to-clipboard realm host button */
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
