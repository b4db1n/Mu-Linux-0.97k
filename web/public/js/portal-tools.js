(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MuPortalTools = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  function formatNumber(value) {
    var n = Math.trunc(Number(value) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // Reset bonus math: total = resets * class points; cost = resets * Zen per reset.
  function calcReset(classKey, resets, config) {
    var key = String(classKey || '').toUpperCase();
    if (!config || typeof config !== 'object') return null;
    var points = config.resetPoints || config.points || {};
    var perReset = Number(points[key]);
    var costZen = Number(config.resetCostZen !== undefined ? config.resetCostZen : config.costZen);
    var cap = Number(config.resetLimit !== undefined ? config.resetLimit : config.cap);
    if (!Number.isFinite(perReset) || perReset < 0 || !Number.isFinite(costZen) || costZen < 0 || !Number.isFinite(cap) || cap <= 0) {
      return null;
    }
    var current = Math.floor(Number(resets) || 0);
    var n = Math.max(0, Math.min(cap, current));
    return {
      classKey: key,
      resets: n,
      perReset: perReset,
      totalPoints: n * perReset,
      costZen: costZen,
      totalZen: n * costZen,
      cap: cap,
      remaining: cap - n
    };
  }

  return { calcReset: calcReset, formatNumber: formatNumber };
});
