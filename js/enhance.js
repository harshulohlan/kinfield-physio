/*
  enhance.js
  Purpose : Marks the page as JavaScript-capable before it is drawn, so the
            enhanced layout (collapsed mobile menu, entrance motion, form
            submit buttons) appears without a flash. This is the only script
            loaded without "defer": it is tiny and must run first.
  Author  : Harshul (20040235). AI-assisted draft: Claude Code (Claude Opus 5.5).
  Date    : 10 December 2026
*/
(function () {
  'use strict';
  document.documentElement.classList.add('js');
}());
