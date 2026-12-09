/*
  contact-form.js
  Purpose : Contact page extras on top of form-validation.js: the phone number
            becomes required when "Phone" is the preferred contact method, and a
            valid submit shows a success message, then resets the form.
            Nothing is stored or sent.
  Author  : Harshul (20040235). AI-assisted draft: Claude Code (Claude Opus 5.5).
  Date    : 10 December 2026
*/
(function () {
  'use strict';

  var form = document.querySelector('[data-contact-form]');
  if (!form) {
    return;
  }
  var phone = form.querySelector('#contact-phone');
  var phoneTag = form.querySelector('[data-phone-tag]');
  var success = document.querySelector('[data-contact-success]');

  /** Makes the phone field required only when the visitor prefers a call. */
  function syncPhoneRule() {
    var method = form.querySelector('input[name="contact-method"]:checked');
    var needed = Boolean(method) && method.value === 'phone';
    phone.required = needed;
    phoneTag.textContent = needed ? '(required)' : '(optional)';
    form.dispatchEvent(new CustomEvent('revalidate', { detail: { name: 'phone' } }));
  }

  form.addEventListener('change', function (event) {
    if (event.target.name === 'contact-method') {
      syncPhoneRule();
    }
  });

  form.addEventListener('validsubmit', function () {
    var first = form.querySelector('#contact-name').value.trim().split(/\s+/)[0] || 'there';
    success.querySelector('[data-success-name]').textContent = first;
    form.reset();
    success.hidden = false;
    success.focus();
  });

  form.addEventListener('reset', function () {
    window.setTimeout(syncPhoneRule, 0);
  });

  // Hide an old success message as soon as the visitor starts a new message.
  form.addEventListener('input', function () {
    if (!success.hidden) {
      success.hidden = true;
    }
  });

  syncPhoneRule();
}());
