/*
  form-validation.js
  Purpose : One accessible validation engine shared by the booking and contact
            forms (any <form data-validate>):
            - adds novalidate, so the browser's pop-up bubbles are replaced by
              specific, friendly messages written in the HTML (data-msg-*);
            - checks a field when the visitor leaves it, re-checks it while they
              fix it, and checks everything on submit;
            - shows each message next to its field with an icon and text, sets
              aria-invalid and links the message with aria-describedby;
            - on a failed submit, fills the error summary (role="alert") with a
              link to each problem, in page order, and moves focus to it;
            - runs live character counters for fields with data-counter;
            - fires a "validsubmit" event when the form passes.
            Nothing is ever sent: every submit is cancelled with preventDefault().
  Author  : Harshul (20040235). AI-assisted draft: Claude Code (Claude Opus 5.5).
  Date    : 10 December 2026
*/
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * Creates the decorative error icon used beside every message.
   * @returns {SVGElement}
   */
  function errorIcon() {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#i-alert');
    svg.appendChild(use);
    return svg;
  }

  /**
   * Adds or removes one id in an element's aria-describedby list.
   * @param {Element} el
   * @param {string} id
   * @param {boolean} add
   */
  function setDescribedBy(el, id, add) {
    var ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    var at = ids.indexOf(id);
    if (add && at === -1) {
      ids.push(id);
    } else if (!add && at !== -1) {
      ids.splice(at, 1);
    }
    if (ids.length) {
      el.setAttribute('aria-describedby', ids.join(' '));
    } else {
      el.removeAttribute('aria-describedby');
    }
  }

  /**
   * Returns the enabled radios of a named group.
   * @param {HTMLFormElement} form
   * @param {string} name
   * @returns {HTMLInputElement[]}
   */
  function groupRadios(form, name) {
    return Array.prototype.filter.call(form.querySelectorAll('input[type="radio"]'), function (radio) {
      return radio.name === name && !radio.disabled;
    });
  }

  /**
   * Lists everything to check, in page order: radio groups declared with
   * data-group on their fieldset, and every other named control.
   * @param {HTMLFormElement} form
   * @returns {Object[]} units
   */
  function getUnits(form) {
    var units = [];
    var groups = {};
    Array.prototype.forEach.call(form.querySelectorAll('[data-group]'), function (container) {
      var name = container.getAttribute('data-group');
      groups[name] = true;
      units.push({ type: 'group', name: name, node: container });
    });
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.disabled || groups[el.name] || el.type === 'radio') {
        return;
      }
      if (/^(submit|reset|button|hidden|fieldset)$/.test(el.type)) {
        return;
      }
      units.push({ type: 'control', name: el.name, node: el });
    });
    units.sort(function (a, b) {
      return a.node.compareDocumentPosition(b.node) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    return units;
  }

  /**
   * Returns the message for a failing radio group, or '' when it is valid.
   * @param {HTMLFormElement} form
   * @param {Object} unit
   * @returns {string}
   */
  function checkGroup(form, unit) {
    var chosen = groupRadios(form, unit.name).some(function (radio) {
      return radio.checked;
    });
    if (unit.node.hasAttribute('data-required') && !chosen) {
      return unit.node.getAttribute('data-msg-required') || 'Choose one of the options.';
    }
    return '';
  }

  /**
   * Returns the message for a failing control, or '' when it is valid.
   * Messages come from data-msg-* attributes written in the HTML.
   * @param {HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement} el
   * @returns {string}
   */
  function checkControl(el) {
    var data = el.dataset;
    var validity = el.validity;
    var value = el.value || '';
    var trimmed = value.trim();

    if (validity.customError) {
      return el.validationMessage;
    }
    if (el.type === 'checkbox') {
      return el.required && !el.checked ? (data.msgRequired || 'Tick this box to continue.') : '';
    }
    if (el.required && trimmed === '') {
      return data.msgRequired || 'Answer this question to continue.';
    }
    if (trimmed === '') {
      return '';
    }
    if (validity.typeMismatch || validity.badInput) {
      return data.msgType || 'Check the format of this answer.';
    }
    if (validity.patternMismatch) {
      return data.msgPattern || 'Check the format of this answer.';
    }
    var min = el.getAttribute('minlength');
    if (min && trimmed.length < Number(min)) {
      return (data.msgMinlength || 'Enter at least {min} characters.')
        .replace('{min}', min).replace('{count}', String(trimmed.length));
    }
    var max = el.getAttribute('maxlength');
    if (max && value.length > Number(max)) {
      return (data.msgMaxlength || 'Use {max} characters or fewer.').replace('{max}', max);
    }
    return '';
  }

  /**
   * Shows (or updates) the inline message for a unit.
   * @param {HTMLFormElement} form
   * @param {Object} unit
   * @param {string} message
   */
  function showError(form, unit, message) {
    var id = form.id + '-' + unit.name + '-error';
    var box = document.getElementById(id);
    if (!box) {
      box = document.createElement('p');
      box.className = 'field__error';
      box.id = id;
      if (unit.type === 'group') {
        var legend = unit.node.querySelector('legend');
        unit.node.insertBefore(box, legend ? legend.nextSibling : unit.node.firstChild);
      } else {
        var anchor = unit.node.closest('.choice') || unit.node;
        anchor.parentNode.insertBefore(box, anchor);
      }
    }
    box.textContent = '';
    box.appendChild(errorIcon());
    var prefix = document.createElement('span');
    prefix.className = 'visually-hidden';
    prefix.textContent = 'Error: ';
    box.appendChild(prefix);
    box.appendChild(document.createTextNode(message));

    if (unit.type === 'group') {
      setDescribedBy(unit.node, id, true);
      groupRadios(form, unit.name).forEach(function (radio) {
        radio.setAttribute('aria-invalid', 'true');
      });
    } else {
      setDescribedBy(unit.node, id, true);
      unit.node.setAttribute('aria-invalid', 'true');
    }
  }

  /**
   * Removes a unit's inline message and its ARIA links.
   * @param {HTMLFormElement} form
   * @param {Object} unit
   */
  function clearError(form, unit) {
    var id = form.id + '-' + unit.name + '-error';
    var box = document.getElementById(id);
    if (box) {
      box.parentNode.removeChild(box);
    }
    setDescribedBy(unit.node, id, false);
    if (unit.type === 'group') {
      Array.prototype.forEach.call(form.querySelectorAll('input[type="radio"]'), function (radio) {
        if (radio.name === unit.name) {
          radio.removeAttribute('aria-invalid');
        }
      });
    } else {
      unit.node.removeAttribute('aria-invalid');
    }
  }

  /**
   * Checks one unit, updates its message and returns the message ('' if valid).
   * @param {HTMLFormElement} form
   * @param {Object} unit
   * @returns {string}
   */
  function validateUnit(form, unit) {
    var message = unit.type === 'group' ? checkGroup(form, unit) : checkControl(unit.node);
    if (message) {
      showError(form, unit, message);
    } else {
      clearError(form, unit);
    }
    return message;
  }

  /**
   * The element an error-summary link should move focus to.
   * @param {HTMLFormElement} form
   * @param {Object} unit
   * @returns {string} element id
   */
  function focusTargetId(form, unit) {
    if (unit.type === 'group') {
      var first = groupRadios(form, unit.name)[0];
      return first ? first.id : (unit.node.getAttribute('data-focus-target') || '');
    }
    return unit.node.id;
  }

  /**
   * Moves focus to a field, scrolling its label into view first.
   * @param {string} id
   */
  function focusField(id) {
    var target = document.getElementById(id);
    if (!target) {
      return;
    }
    var wrapper = target.closest('.field, fieldset') || target;
    if (typeof wrapper.scrollIntoView === 'function') {
      wrapper.scrollIntoView({ block: 'center' });
    }
    target.focus({ preventScroll: true });
  }

  /**
   * Fills the error summary with a link per problem and moves focus to it.
   * @param {HTMLFormElement} form
   * @param {Object[]} problems
   */
  function showSummary(form, problems) {
    var summary = form.querySelector('[data-error-summary]');
    if (!summary) {
      return;
    }
    var list = summary.querySelector('ul');
    list.textContent = '';
    problems.forEach(function (problem) {
      var item = document.createElement('li');
      var link = document.createElement('a');
      link.href = '#' + problem.target;
      link.textContent = problem.message;
      link.addEventListener('click', function (event) {
        event.preventDefault();
        focusField(problem.target);
      });
      item.appendChild(link);
      list.appendChild(item);
    });
    summary.hidden = false;
    summary.focus();
  }

  /** @param {HTMLFormElement} form */
  function hideSummary(form) {
    var summary = form.querySelector('[data-error-summary]');
    if (summary) {
      summary.hidden = true;
    }
  }

  /**
   * Live character counters. The visible counter updates at once; a separate
   * polite live region is updated after a short pause, so screen readers are
   * not interrupted on every keystroke.
   * @param {HTMLFormElement} form
   * @returns {Function} refresh function (used after a reset)
   */
  function initCounters(form) {
    var updaters = [];
    Array.prototype.forEach.call(form.querySelectorAll('[data-counter]'), function (field) {
      var counter = document.getElementById(field.getAttribute('data-counter'));
      var live = document.getElementById(field.getAttribute('data-counter') + '-live');
      var timer = null;
      if (!counter) {
        return;
      }

      /** Updates the character counter; when `announce` is true, also updates the screen-reader live text. */
      function update(announce) {
        var max = field.getAttribute('maxlength');
        var min = field.getAttribute('minlength');
        var count = field.value.length;
        var text = count + (max ? ' of ' + max : '') + ' characters';
        if (min && field.value.trim().length < Number(min)) {
          text += ' (at least ' + min + ' needed)';
        }
        counter.textContent = text;
        if (live && announce) {
          window.clearTimeout(timer);
          timer = window.setTimeout(function () {
            live.textContent = text;
          }, 900);
        }
      }

      field.addEventListener('input', function () {
        update(true);
      });
      update(false);
      updaters.push(update);
    });
    return function () {
      updaters.forEach(function (update) {
        update(false);
      });
    };
  }

  /**
   * Wires the engine to one form.
   * @param {HTMLFormElement} form
   */
  function initForm(form) {
    var touched = {};
    var refreshCounters = initCounters(form);

    form.setAttribute('novalidate', '');

    /** @param {string} name */
    function findUnit(name) {
      return getUnits(form).filter(function (unit) {
        return unit.name === name;
      })[0];
    }

    /** @param {string} name */
    function hasError(name) {
      return Boolean(document.getElementById(form.id + '-' + name + '-error'));
    }

    form.addEventListener('input', function (event) {
      var name = event.target.name;
      if (!name) {
        return;
      }
      touched[name] = true;
      if (hasError(name)) {
        var unit = findUnit(name);
        if (unit) {
          validateUnit(form, unit);
        }
      }
    });

    form.addEventListener('change', function (event) {
      var target = event.target;
      if (target.type === 'radio' || target.type === 'checkbox' || target.tagName === 'SELECT') {
        var unit = findUnit(target.name);
        if (unit) {
          validateUnit(form, unit);
        }
      }
    });

    form.addEventListener('focusout', function (event) {
      var name = event.target.name;
      if (!name || !touched[name] || event.target.type === 'radio') {
        return;
      }
      var unit = findUnit(name);
      if (unit) {
        validateUnit(form, unit);
      }
    });

    // Page scripts can ask for a field to be re-checked (detail.force shows the
    // message even if the visitor has not finished with the field yet).
    form.addEventListener('revalidate', function (event) {
      var detail = event.detail || {};
      if (detail.force || hasError(detail.name)) {
        var unit = findUnit(detail.name);
        if (unit) {
          validateUnit(form, unit);
        } else if (hasError(detail.name)) {
          clearError(form, { type: 'group', name: detail.name, node: form });
        }
      }
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var problems = [];
      getUnits(form).forEach(function (unit) {
        var message = validateUnit(form, unit);
        if (message) {
          problems.push({ message: message, target: focusTargetId(form, unit) });
        }
      });
      if (problems.length) {
        showSummary(form, problems);
      } else {
        hideSummary(form);
        form.dispatchEvent(new CustomEvent('validsubmit', { bubbles: true }));
      }
    });

    form.addEventListener('reset', function () {
      window.setTimeout(function () {
        getUnits(form).forEach(function (unit) {
          clearError(form, unit);
        });
        hideSummary(form);
        touched = {};
        refreshCounters();
      }, 0);
    });
  }

  if (typeof window.CustomEvent !== 'function' || !('validity' in document.createElement('input'))) {
    return; // very old browser: the forms keep their HTML5 behaviour
  }
  Array.prototype.forEach.call(document.querySelectorAll('form[data-validate]'), initForm);
}());
