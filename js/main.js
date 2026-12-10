/*
  main.js
  Purpose : Shared behaviour for every page: the mobile navigation toggle,
            the footer year, the sticky-header shadow and gentle entrance
            motion for sections (skipped when reduced motion is preferred).
  Author  : Harshul (20040235). AI-assisted draft: Claude Code (Claude Opus 5.5).
  Date    : 10 December 2026
*/
(function () {
  'use strict';

  /**
   * Shows and hides the primary navigation on small screens.
   * The toggle button only appears when JavaScript runs (see ".js" rules in styles.css),
   * so without JavaScript the full menu is always visible.
   */
  function initNavToggle() {
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('primary-nav');
    if (!toggle || !nav) {
      return;
    }

    /** @param {boolean} open Whether the menu should be open. */
    function setOpen(open) {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });

    // Escape closes the open menu and returns focus to the toggle button.
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    // If the window grows past the breakpoint, reset to the closed state.
    if (window.matchMedia) {
      var wide = window.matchMedia('(min-width: 48em)');
      if (typeof wide.addEventListener === 'function') {
        wide.addEventListener('change', function (event) {
          if (event.matches) {
            setOpen(false);
          }
        });
      }
    }
  }

  /** Replaces the static fallback year in the footer with the current year. */
  function updateYear() {
    var year = String(new Date().getFullYear());
    Array.prototype.forEach.call(document.querySelectorAll('[data-year]'), function (node) {
      node.textContent = year;
    });
  }

  /** Adds a soft shadow to the sticky header once the page has been scrolled. */
  function initHeaderShadow() {
    var header = document.querySelector('.site-header');
    if (!header) {
      return;
    }
    var ticking = false;

    /** Adds the header shadow once the page has scrolled (runs at most once per frame). */
    function update() {
      header.classList.toggle('is-scrolled', window.scrollY > 8);
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });
    update();
  }

  /**
   * Fades sections in as they scroll into view. Content is only hidden by CSS when
   * the "js" class is present, and everything is shown at once if the visitor
   * prefers reduced motion or IntersectionObserver is unavailable.
   */
  function initReveal() {
    var items = document.querySelectorAll('.reveal');
    if (!items.length) {
      return;
    }
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** Shows every section at once (reduced motion preferred, or no IntersectionObserver). */
    function showAll() {
      Array.prototype.forEach.call(items, function (item) {
        item.classList.add('is-visible');
      });
    }

    if (reduce || !('IntersectionObserver' in window)) {
      showAll();
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });

    Array.prototype.forEach.call(items, function (item) {
      observer.observe(item);
    });

    // Printing should always include every section.
    window.addEventListener('beforeprint', showAll);
  }

  initNavToggle();
  updateYear();
  initHeaderShadow();
  initReveal();
}());
