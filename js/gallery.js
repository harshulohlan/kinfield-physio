/*
  gallery.js
  Purpose : Upgrades the gallery's thumbnail links into an accessible lightbox
            using the native <dialog> element and showModal(): large image,
            caption, "3 of 8" counter, previous/next buttons, left/right arrow
            keys, Esc or Close, click on the backdrop to close, focus returned
            to the thumbnail, neighbouring images preloaded. Without JavaScript
            (or without <dialog> support) each thumbnail simply opens its image.
  Author  : Harshul (20040235). AI-assisted draft: Claude Code (Claude Opus 5.5).
  Date    : 10 December 2026
*/
(function () {
  'use strict';

  var links = document.querySelectorAll('[data-lightbox]');
  var dialog = document.querySelector('.lightbox');
  if (!links.length || !dialog || typeof dialog.showModal !== 'function') {
    return;
  }

  var image = dialog.querySelector('.lightbox__img');
  var title = dialog.querySelector('.lightbox__title');
  var credit = dialog.querySelector('.lightbox__credit');
  var counter = dialog.querySelector('.lightbox__counter');
  var items = Array.prototype.map.call(links, function (link) {
    var thumb = link.querySelector('img');
    return {
      link: link,
      href: link.getAttribute('href'),
      alt: thumb ? thumb.getAttribute('alt') : '',
      caption: link.getAttribute('data-caption') || '',
      credit: link.getAttribute('data-credit') || ''
    };
  });
  var index = 0;
  var opener = null;

  /** Starts loading an image so the next or previous photo appears instantly. */
  function preload(i) {
    var item = items[(i + items.length) % items.length];
    var img = new Image();
    img.src = item.href;
  }

  /**
   * Shows the photo at position i (wraps around at either end).
   * @param {number} i
   */
  function show(i) {
    index = (i + items.length) % items.length;
    var item = items[index];
    image.src = item.href;
    image.alt = item.alt;
    title.textContent = item.caption;
    credit.textContent = item.credit;
    counter.textContent = (index + 1) + ' of ' + items.length;
    preload(index + 1);
    preload(index - 1);
  }

  Array.prototype.forEach.call(links, function (link, i) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      opener = link;
      show(i);
      dialog.showModal();
    });
  });

  dialog.querySelector('[data-prev]').addEventListener('click', function () {
    show(index - 1);
  });
  dialog.querySelector('[data-next]').addEventListener('click', function () {
    show(index + 1);
  });
  dialog.querySelector('[data-close]').addEventListener('click', function () {
    dialog.close();
  });

  dialog.addEventListener('keydown', function (event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      show(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + 1);
    }
  });

  // A click on the dimmed backdrop reaches the <dialog> itself, not its content.
  dialog.addEventListener('click', function (event) {
    if (event.target === dialog) {
      dialog.close();
    }
  });

  // Esc closes the dialog natively; either way, focus goes back to the thumbnail.
  dialog.addEventListener('close', function () {
    if (opener) {
      opener.focus();
    }
  });
}());
