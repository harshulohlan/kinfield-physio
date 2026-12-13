/*
  faq.js
  Purpose : Adds two tools to the Services page FAQ (the <details> list):
            - a search box that hides questions that don't match, checking
              both the question and its answer, and announces "Showing 2 of
              10 questions" in a role="status" region;
            - an "Expand all" / "Collapse all" button for the questions shown.
            Without JavaScript the tools stay hidden and every question still
            opens on its own, because <details> is native HTML.
  Author  : Harshul (20040235). Customisation added after the AI draft;
            implemented with Claude Code (Claude Opus 5.5) at Harshul's direction.
  Date    : 13 December 2026
*/
(function () {
  'use strict';

  var tools = document.querySelector('[data-faq-tools]');
  var list = document.getElementById('faq-list');
  if (!tools || !list) {
    return;
  }

  var search = tools.querySelector('#faq-search');
  var toggle = tools.querySelector('[data-faq-toggle]');
  var status = tools.querySelector('[data-faq-status]');
  var items = Array.prototype.slice.call(list.querySelectorAll('.faq__item'));

  /** Lower-cases text and collapses runs of spaces, so matching ignores case and spacing. */
  function normalise(text) {
    return text.toLowerCase().replace(/\s+/g, ' ').trim();
  }

  // The words each question can be found by: its question and answer text.
  var haystacks = items.map(function (item) {
    return normalise(item.textContent);
  });

  /** The questions that are not hidden by the search. */
  function shownItems() {
    return items.filter(function (item) {
      return !item.hidden;
    });
  }

  /** Labels the button "Collapse all" when every shown question is open, else "Expand all". */
  function updateToggle() {
    var shown = shownItems();
    var allOpen = shown.length > 0 && shown.every(function (item) {
      return item.open;
    });
    toggle.textContent = allOpen ? 'Collapse all' : 'Expand all';
    toggle.disabled = shown.length === 0;
  }

  /** Shows only the questions that contain every word typed, and reports the count. */
  function applySearch() {
    var query = normalise(search.value);
    var words = query ? query.split(' ') : [];
    var count = 0;

    items.forEach(function (item, i) {
      var match = words.every(function (word) {
        return haystacks[i].indexOf(word) !== -1;
      });
      item.hidden = !match;
      if (match) {
        count += 1;
      }
    });

    if (!query) {
      status.textContent = '';
    } else if (count === 0) {
      status.textContent = 'No questions match "' + search.value.trim() +
        '". Try another word, or call us on (02) 5550 4821.';
    } else {
      status.textContent = 'Showing ' + count + ' of ' + items.length +
        (items.length === 1 ? ' question' : ' questions') + ' for "' + search.value.trim() + '".';
    }
    updateToggle();
  }

  /** Opens every shown question, or closes them all if they are already open. */
  function toggleAll() {
    var shown = shownItems();
    var open = !shown.every(function (item) {
      return item.open;
    });
    shown.forEach(function (item) {
      item.open = open;
    });
    updateToggle();
  }

  search.addEventListener('input', applySearch);
  toggle.addEventListener('click', toggleAll);
  // A question opened or closed by hand can change the button's label.
  items.forEach(function (item) {
    item.addEventListener('toggle', updateToggle);
  });

  tools.hidden = false;
  updateToggle();
}());
