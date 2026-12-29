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
    document.addEventListener('pointerdown', function (event) {
      if (!topbar.classList.contains('is-open')) return;
      if (event.target && topbar.contains(event.target)) return;
      setNavOpen(false);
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

  /* Classes slideshow/tabs: keyboard + buttons + touch swipe */
  var classRoot = document.querySelector('[data-mzp-classes]');
  if (classRoot) {
    var classTabs = Array.prototype.slice.call(classRoot.querySelectorAll('[data-mzp-class-tab]'));
    var classPanels = Array.prototype.slice.call(classRoot.querySelectorAll('[data-mzp-class-panel]'));
    var classPrev = classRoot.querySelector('[data-mzp-class-prev]');
    var classNext = classRoot.querySelector('[data-mzp-class-next]');
    var classStatus = classRoot.querySelector('[data-mzp-class-status]');
    var classViewport = classRoot.querySelector('[data-mzp-class-viewport]');
    var classIndex = 0;
    var selectClass = function (index, focusTab) {
      if (!classTabs.length) return;
      classIndex = (index + classTabs.length) % classTabs.length;
      classTabs.forEach(function (tab, i) {
        var selected = i === classIndex;
        tab.setAttribute('aria-selected', selected ? 'true' : 'false');
        tab.setAttribute('tabindex', selected ? '0' : '-1');
        if (selected && focusTab) tab.focus();
      });
      classPanels.forEach(function (panel, i) {
        if (i === classIndex) panel.removeAttribute('hidden');
        else panel.setAttribute('hidden', '');
      });
      if (classStatus) classStatus.textContent = (classIndex + 1) + ' / ' + classTabs.length;
    };
    classTabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { selectClass(i, false); });
      tab.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault();
          selectClass(classIndex + 1, true);
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault();
          selectClass(classIndex - 1, true);
        } else if (event.key === 'Home') {
          event.preventDefault();
          selectClass(0, true);
        } else if (event.key === 'End') {
          event.preventDefault();
          selectClass(classTabs.length - 1, true);
        }
      });
    });
    if (classPrev) classPrev.addEventListener('click', function () { selectClass(classIndex - 1, false); });
    if (classNext) classNext.addEventListener('click', function () { selectClass(classIndex + 1, false); });
    if (classViewport) {
      var touchStartX = null;
      classViewport.addEventListener('touchstart', function (event) {
        if (event.touches && event.touches.length === 1) touchStartX = event.touches[0].clientX;
      }, { passive: true });
      classViewport.addEventListener('touchend', function (event) {
        if (touchStartX === null || !event.changedTouches || !event.changedTouches.length) return;
        var dx = event.changedTouches[0].clientX - touchStartX;
        touchStartX = null;
        if (Math.abs(dx) < 42) return;
        selectClass(classIndex + (dx < 0 ? 1 : -1), false);
      }, { passive: true });
    }
  }

  /* Reset calculator: shared pure math from portal-tools.js */
  var calcRoot = document.querySelector('[data-mzp-calculator]');
  if (calcRoot && window.MuPortalTools) {
    var calcData = calcRoot.dataset;
    var calcConfig = {
      resetCostZen: Number(calcData.resetCost),
      resetLimit: Number(calcData.resetLimit),
      resetPoints: {
        DW: Number(calcData.pointsDw),
        DK: Number(calcData.pointsDk),
        FE: Number(calcData.pointsFe),
        MG: Number(calcData.pointsMg)
      }
    };
    var calcClass = calcRoot.querySelector('#mzp-reset-class');
    var calcRange = calcRoot.querySelector('#mzp-reset-current');
    var calcOut = calcRoot.querySelector('#mzp-reset-current-out');
    var calcPoints = calcRoot.querySelector('[data-mzp-reset-points]');
    var calcZen = calcRoot.querySelector('[data-mzp-reset-zen]');
    var calcFormula = calcRoot.querySelector('[data-mzp-reset-formula]');
    var calcUpdate = function () {
      if (!calcClass || !calcRange) return;
      var current = Math.max(0, Math.min(calcConfig.resetLimit, Math.floor(Number(calcRange.value) || 0)));
      if (calcOut) calcOut.textContent = String(current);
      var result = window.MuPortalTools.calcReset(calcClass.value, current, calcConfig);
      if (!result) return;
      var fmt = window.MuPortalTools.formatNumber;
      if (calcPoints) calcPoints.textContent = fmt(result.totalPoints);
      if (calcZen) calcZen.textContent = fmt(result.totalZen);
      if (calcFormula) {
        calcFormula.textContent = 'Per-reset bonus: +' + fmt(result.perReset) + ' points · Cost per reset: ' + fmt(result.costZen) + ' Zen · Cap: ' + result.cap + ' resets.';
      }
    };
    calcClass.addEventListener('change', calcUpdate);
    calcRange.addEventListener('input', calcUpdate);
    calcRange.addEventListener('change', calcUpdate);
    calcUpdate();
  }

  /* Rotating DID YOU KNOW? tips + manual next */
  var tipsRoot = document.querySelector('[data-mzp-tips]');
  if (tipsRoot) {
    var tipItems = Array.prototype.slice.call(tipsRoot.querySelectorAll('[data-mzp-tip]'));
    var tipNext = document.querySelector('[data-mzp-tip-next]');
    if (tipItems.length) {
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
        if (reducedMotion || tipItems.length < 2) return;
        tipTimer = window.setInterval(function () { showTip(currentTip + 1); }, 6500);
      };
      if (tipNext) {
        tipNext.addEventListener('click', function () {
          showTip(currentTip + 1);
          if (!reducedMotion) startTips();
        });
      }
      tipsRoot.addEventListener('mouseenter', stopTips);
      tipsRoot.addEventListener('mouseleave', startTips);
      tipsRoot.addEventListener('focusin', stopTips);
      tipsRoot.addEventListener('focusout', startTips);
      startTips();
    }
  }

  /* Equipment image fallback for missing custom item icons */
  var bindFallback = function (img) {
    if (!img || img.dataset.mzpFallbackApplied) return;
    img.dataset.mzpFallbackApplied = '1';
    var fallback = img.getAttribute('data-mzp-fallback');
    if (fallback) img.src = fallback;
  };
  document.querySelectorAll('img[data-mzp-fallback]').forEach(function (img) {
    img.addEventListener('error', function () { bindFallback(img); });
    if (img.complete && img.naturalWidth === 0) bindFallback(img);
  });

  /* Copy-to-clipboard helper (legacy buttons if present) */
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
