/*
 * Classic (non-module) script loaded in <head> BEFORE the stylesheet is painted.
 * It restores the saved theme immediately so the page never flashes the wrong colours.
 * Dark is the default (the original SkillBridge look). The user's choice lives in localStorage.
 */
(function () {
  try {
    var saved = localStorage.getItem('sb_theme');
    if (saved === 'light' || saved === 'dark') {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch (e) { /* storage blocked: keep the default theme */ }
})();
