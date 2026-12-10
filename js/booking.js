/*
  booking.js
  Purpose : The booking page: pre-selects a service from ?service=, filters the
            practitioner list, limits the date to the next 60 days (clinic time),
            rejects closed days, generates time slots from opening hours and
            service length, marks some as "Booked" (seeded by the date, so a date
            always looks the same), keeps a live summary, and on a valid submit
            shows a confirmation with a reference code and an .ics calendar file.
            Nothing is stored or sent. Data comes from js/data.js (window.SITE).
  Author  : Harshul (20040235). AI-assisted draft: Claude Code (Claude Opus 5.5).
  Date    : 10 December 2026
*/
(function () {
  'use strict';

  var SITE = window.SITE;
  var form = document.querySelector('[data-booking-form]');
  if (!SITE || !form || typeof Intl === 'undefined') {
    return;
  }

  var dateInput = form.querySelector('#booking-date');
  var slotHost = form.querySelector('[data-slots]');
  var slotStatus = form.querySelector('[data-slot-status]');
  var practitionerHint = form.querySelector('[data-practitioner-hint]');
  var layout = document.querySelector('[data-booking-layout]');
  var confirmation = document.querySelector('[data-confirmation]');
  var pageHeading = document.querySelector('h1');
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  var busyCache = {};
  var lastBooking = null;

  /* ---------------------------------------------------------------- dates */

  /** @param {number} n @returns {string} two-digit number */
  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  /** @param {{y:number,m:number,d:number}} day @returns {string} YYYY-MM-DD */
  function toIso(day) {
    return day.y + '-' + pad(day.m) + '-' + pad(day.d);
  }

  /**
   * Parses "YYYY-MM-DD" by splitting it. new Date("YYYY-MM-DD") is not used
   * because it is read as UTC and can shift the day.
   * @param {string} value
   * @returns {{y:number,m:number,d:number}|null}
   */
  function parseIso(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
    if (!match) {
      return null;
    }
    var day = { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
    var check = new Date(Date.UTC(day.y, day.m - 1, day.d));
    if (check.getUTCMonth() !== day.m - 1 || check.getUTCDate() !== day.d) {
      return null;
    }
    return day;
  }

  /** Calendar arithmetic in UTC, so daylight saving never shifts the result. */
  function addDays(day, count) {
    var t = new Date(Date.UTC(day.y, day.m - 1, day.d + count));
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }

  /** @returns {number} 0 = Sunday ... 6 = Saturday */
  function weekday(day) {
    return new Date(Date.UTC(day.y, day.m - 1, day.d)).getUTCDay();
  }

  /** @returns {number} -1, 0 or 1 */
  function compareDays(a, b) {
    var x = toIso(a);
    var y = toIso(b);
    return x < y ? -1 : (x > y ? 1 : 0);
  }

  /**
   * Today's date and the current minute in the clinic's time zone (Sydney),
   * so visitors elsewhere still see the clinic's calendar.
   * @returns {{day:Object, minutes:number}}
   */
  function clinicNow() {
    var parts = {};
    try {
      new Intl.DateTimeFormat('en-AU', {
        timeZone: SITE.timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      }).formatToParts(new Date()).forEach(function (part) {
        parts[part.type] = part.value;
      });
      return {
        day: { y: Number(parts.year), m: Number(parts.month), d: Number(parts.day) },
        minutes: Number(parts.hour) * 60 + Number(parts.minute)
      };
    } catch (error) {
      var now = new Date();
      return {
        day: { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() },
        minutes: now.getHours() * 60 + now.getMinutes()
      };
    }
  }

  /** @returns {string} e.g. "Thursday 17 December 2026" */
  function formatDate(day) {
    return new Intl.DateTimeFormat('en-AU', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    }).format(new Date(Date.UTC(day.y, day.m - 1, day.d)));
  }

  /** @param {number} minutes since midnight @returns {string} e.g. "9:30 am" */
  function formatTime(minutes) {
    return new Intl.DateTimeFormat('en-AU', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
      .format(new Date(Date.UTC(2000, 0, 1, Math.floor(minutes / 60), minutes % 60)));
  }

  /** @param {string} hhmm @returns {number} minutes since midnight */
  function toMinutes(hhmm) {
    var bits = hhmm.split(':');
    return Number(bits[0]) * 60 + Number(bits[1]);
  }

  /** @param {number} minutes @returns {string} HH:MM */
  function toHhmm(minutes) {
    return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60);
  }

  /* ---------------------------------------------------------- current form state */

  function serviceById(id) {
    return SITE.services.filter(function (service) {
      return service.id === id;
    })[0] || null;
  }

  /** @returns {object|null} the practitioner with this id in js/data.js, or null */
  function practitionerById(id) {
    return SITE.practitioners.filter(function (person) {
      return person.id === id;
    })[0] || null;
  }

  /** @returns {string} the value of the checked radio button called `name`, or "" if none is checked */
  function checkedValue(name) {
    var checked = form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : '';
  }

  /** @returns {object|null} the service chosen in step 1, or null */
  function currentService() {
    return serviceById(checkedValue('service'));
  }

  /** @returns {string} practitioner id, or "any" for No preference */
  function currentPractitioner() {
    return checkedValue('practitioner') || 'any';
  }

  /* --------------------------------------------------- seeded availability */

  /** FNV-1a 32-bit hash of a string. */
  function hash(text) {
    var h = 0x811c9dc5;
    for (var i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  /** Small seeded random-number generator (mulberry32). */
  function seededRandom(seed) {
    return function () {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** About one open day in eight is fully booked, to show the "no times" state. */
  function isFullDay(dayIso) {
    return seededRandom(hash('full|' + dayIso))() < 0.125;
  }

  /**
   * The 15-minute blocks a practitioner already has booked on a date.
   * Seeded by "date|practitioner", so the same date always looks the same.
   * @returns {Object<number, boolean>}
   */
  function busyBlocks(dayIso, personId, open, close) {
    var key = dayIso + '|' + personId;
    if (busyCache[key]) {
      return busyCache[key];
    }
    var busy = {};
    var random = seededRandom(hash(key));
    var full = isFullDay(dayIso);
    var t = open;
    while (t < close) {
      if (full || random() < 0.4) {
        var length = [30, 45, 60][Math.floor(random() * 3)];
        for (var b = t; b < t + length && b < close; b += SITE.blockMinutes) {
          busy[b] = true;
        }
        t += length;
      } else {
        t += SITE.slotStepMinutes;
      }
    }
    busyCache[key] = busy;
    return busy;
  }

  /**
   * Finds the first listed practitioner who is free for the whole appointment.
   * @returns {string|null} practitioner id
   */
  function freePractitioner(dayIso, start, service, people, hours) {
    var open = toMinutes(hours.open);
    var close = toMinutes(hours.close);
    for (var i = 0; i < people.length; i += 1) {
      var busy = busyBlocks(dayIso, people[i], open, close);
      var free = true;
      for (var b = start; b < start + service.minutes; b += SITE.blockMinutes) {
        if (busy[b]) {
          free = false;
          break;
        }
      }
      if (free) {
        return people[i];
      }
    }
    return null;
  }

  /* -------------------------------------------------------- date checking */

  /**
   * Explains why a date cannot be booked, or returns '' if it is fine.
   * @param {{y:number,m:number,d:number}} day
   * @returns {string}
   */
  function dateProblem(day) {
    var today = clinicNow().day;
    var last = addDays(today, SITE.bookingWindowDays);
    if (compareDays(day, today) < 0) {
      return 'Choose a date from today onwards.';
    }
    if (compareDays(day, last) > 0) {
      return 'Choose a date in the next ' + SITE.bookingWindowDays + ' days (up to ' + formatDate(last) + ').';
    }
    var holiday = SITE.closedDates[toIso(day)];
    if (holiday) {
      return 'We are closed on ' + formatDate(day) + ' (' + holiday + '). Please choose another day.';
    }
    if (!SITE.hours[weekday(day)]) {
      return 'We are closed on Sundays. Please choose a day from Monday to Saturday.';
    }
    return '';
  }

  /** Updates the date field's custom validity and shows the message straight away. */
  function checkDate() {
    if (!dateInput.value) {
      dateInput.setCustomValidity('');
      return;
    }
    var day = parseIso(dateInput.value);
    dateInput.setCustomValidity(day ? dateProblem(day) : 'Enter a real date, for example 17/12/2026.');
    form.dispatchEvent(new CustomEvent('revalidate', { detail: { name: 'date', force: true } }));
  }

  /* --------------------------------------------------------------- slots */

  function el(tag, className) {
    var node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    return node;
  }

  /** Builds the tick icon shown on the selected time slot (decorative, hidden from screen readers). */
  function tickIcon() {
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon slot__tick');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#i-check');
    svg.appendChild(use);
    return svg;
  }

  /** Rebuilds the time-slot radios for the chosen service, practitioner and date. */
  function renderSlots() {
    var previous = checkedValue('time');
    var service = currentService();
    var day = parseIso(dateInput.value);
    slotHost.textContent = '';

    if (!service) {
      slotStatus.textContent = 'Choose a service first: the times depend on how long the appointment takes.';
    } else if (!day || dateProblem(day)) {
      slotStatus.textContent = 'Choose an open day to see the available times.';
    } else {
      var hours = SITE.hours[weekday(day)];
      var open = toMinutes(hours.open);
      var close = toMinutes(hours.close);
      var dayIso = toIso(day);
      var now = clinicNow();
      var earliest = compareDays(day, now.day) === 0 ? now.minutes + SITE.minimumNoticeMinutes : -1;
      var choice = currentPractitioner();
      var people = choice === 'any' ? service.practitioners : [choice];
      var groups = [
        { label: 'Morning', items: [] },
        { label: 'Afternoon', items: [] },
        { label: 'Evening', items: [] }
      ];
      var available = 0;

      for (var start = open; start + service.minutes <= close; start += SITE.slotStepMinutes) {
        if (start < earliest) {
          continue; // times already past today are not offered
        }
        var free = freePractitioner(dayIso, start, service, people, hours);
        if (free) {
          available += 1;
        }
        groups[start < 720 ? 0 : (start < 1020 ? 1 : 2)].items.push({ start: start, booked: !free });
      }

      groups.forEach(function (group) {
        if (!group.items.length) {
          return;
        }
        var fieldset = el('fieldset', 'slot-group');
        var legend = el('legend', 'slot-group__legend');
        legend.textContent = group.label;
        fieldset.appendChild(legend);
        var list = el('ul', 'slot-list');
        group.items.forEach(function (slot) {
          var hhmm = toHhmm(slot.start);
          var item = el('li', 'slot');
          var input = el('input', 'slot__input');
          input.type = 'radio';
          input.name = 'time';
          input.value = hhmm;
          input.id = 'time-' + hhmm.replace(':', '');
          input.disabled = slot.booked;
          input.checked = !slot.booked && hhmm === previous;
          var label = el('label', 'slot__label');
          label.htmlFor = input.id;
          label.appendChild(tickIcon());
          var time = el('span');
          time.textContent = formatTime(slot.start);
          label.appendChild(time);
          if (slot.booked) {
            var gap = el('span', 'visually-hidden');
            gap.textContent = ', ';
            var status = el('span', 'slot__status');
            status.textContent = 'Booked';
            label.appendChild(gap);
            label.appendChild(status);
          }
          item.appendChild(input);
          item.appendChild(label);
          list.appendChild(item);
        });
        fieldset.appendChild(list);
        slotHost.appendChild(fieldset);
      });

      slotStatus.textContent = available
        ? available + (available === 1 ? ' time is' : ' times are') + ' available on ' + formatDate(day) + '.'
        : 'No times left on ' + formatDate(day) + ' — try another day.';
    }
    updateSummary();
    form.dispatchEvent(new CustomEvent('revalidate', { detail: { name: 'time' } }));
  }

  /* ------------------------------------------------------ practitioners */

  /** Shows only the practitioners who offer the chosen service. */
  function filterPractitioners() {
    var service = currentService();
    Array.prototype.forEach.call(form.querySelectorAll('input[name="practitioner"]'), function (radio) {
      if (radio.value === 'any') {
        return;
      }
      var offers = !service || service.practitioners.indexOf(radio.value) !== -1;
      radio.disabled = !offers;
      var item = radio.closest('li');
      if (item) {
        item.hidden = !offers;
      }
      if (!offers && radio.checked) {
        form.querySelector('input[name="practitioner"][value="any"]').checked = true;
      }
    });
    if (practitionerHint) {
      practitionerHint.textContent = service
        ? 'Showing the physiotherapists who offer ' + service.name + '.'
        : 'Choose a service to see who offers it.';
    }
  }

  /* ------------------------------------------------------------ summary */

  function setText(selector, text) {
    var node = document.querySelector(selector);
    if (node && node.textContent !== text) {
      node.textContent = text;
    }
  }

  /** Updates the "Your booking" panel (an aria-live region). */
  function updateSummary() {
    var service = currentService();
    var day = parseIso(dateInput.value);
    var time = checkedValue('time');
    var choice = currentPractitioner();
    setText('[data-sum-service]', service ? service.name : 'Not chosen yet');
    setText('[data-sum-length]', service ? service.minutes + ' minutes' : 'Not chosen yet');
    setText('[data-sum-price]', service ? '$' + service.price + ' (illustrative)' : 'Not chosen yet');
    setText('[data-sum-with]', choice === 'any' ? 'No preference' : practitionerById(choice).name);
    setText('[data-sum-date]', day && !dateProblem(day) ? formatDate(day) : 'Not chosen yet');
    setText('[data-sum-time]', time ? formatTime(toMinutes(time)) + ' (Sydney time)' : 'Not chosen yet');
  }

  /* ------------------------------------------------------- confirmation */

  /** @returns {string} e.g. "KIN-7K2Q" from an alphabet without 0/O/1/I/L */
  function referenceCode() {
    var values = new Uint32Array(4);
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      window.crypto.getRandomValues(values);
    } else {
      for (var i = 0; i < values.length; i += 1) {
        values[i] = Math.floor(Math.random() * 4294967296);
      }
    }
    return 'KIN-' + Array.prototype.map.call(values, function (value) {
      return REF_ALPHABET.charAt(value % REF_ALPHABET.length);
    }).join('');
  }

  /** Escapes text for an iCalendar property value. */
  function icsText(text) {
    return String(text).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  /** Folds an iCalendar line to 75 octets (continuation lines start with a space). */
  function foldLine(line) {
    var encoder = typeof TextEncoder === 'function' ? new TextEncoder() : null;
    /** @returns {number} the length of `text` in UTF-8 bytes (octets), as RFC 5545 counts it */
    var size = function (text) {
      return encoder ? encoder.encode(text).length : text.length;
    };
    var out = [];
    var current = '';
    Array.prototype.forEach.call(line, function (ch) {
      var limit = out.length ? 74 : 75;
      if (size(current + ch) > limit) {
        out.push(current);
        current = '';
      }
      current += ch;
    });
    out.push(current);
    return out.join('\r\n ');
  }

  /**
   * Builds an .ics file for the booking. Times use the Australia/Sydney zone,
   * with its daylight-saving rules, so calendars anywhere show the right time.
   * @returns {string}
   */
  function buildIcs(booking) {
    var d = booking.day;
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    var date = d.y + pad(d.m) + pad(d.d);
    var start = date + 'T' + toHhmm(booking.start).replace(':', '') + '00';
    var end = date + 'T' + toHhmm(booking.start + booking.service.minutes).replace(':', '') + '00';
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Kinfield Physiotherapy//Demo booking//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VTIMEZONE',
      'TZID:Australia/Sydney',
      'BEGIN:STANDARD',
      'DTSTART:19700405T030000',
      'RRULE:FREQ=YEARLY;BYMONTH=4;BYDAY=1SU',
      'TZOFFSETFROM:+1100',
      'TZOFFSETTO:+1000',
      'TZNAME:AEST',
      'END:STANDARD',
      'BEGIN:DAYLIGHT',
      'DTSTART:19701004T020000',
      'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=1SU',
      'TZOFFSETFROM:+1000',
      'TZOFFSETTO:+1100',
      'TZNAME:AEDT',
      'END:DAYLIGHT',
      'END:VTIMEZONE',
      'BEGIN:VEVENT',
      'UID:' + booking.ref + '-' + Date.now() + '@kinfield-physio.example',
      'DTSTAMP:' + stamp,
      'DTSTART;TZID=Australia/Sydney:' + start,
      'DTEND;TZID=Australia/Sydney:' + end,
      'SUMMARY:' + icsText(booking.service.name + ' - Kinfield Physiotherapy (demo)'),
      'LOCATION:' + icsText(booking.location),
      'DESCRIPTION:' + icsText('Demo booking ' + booking.ref + ' with ' + booking.practitioner +
        '. Kinfield Physiotherapy is a fictional business created for ICT726 at KOI: no real appointment exists.'),
      'END:VEVENT',
      'END:VCALENDAR'
    ];
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  /** Downloads the .ics file built in the browser (nothing leaves the device). */
  function downloadIcs() {
    if (!lastBooking || typeof Blob === 'undefined' || !window.URL) {
      return;
    }
    var blob = new Blob([buildIcs(lastBooking)], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'kinfield-booking-' + lastBooking.ref + '.ics';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  /** Shows the confirmation panel for a valid booking. */
  function confirmBooking() {
    var service = currentService();
    var day = parseIso(dateInput.value);
    var time = checkedValue('time');
    var hours = SITE.hours[weekday(day)];
    var choice = currentPractitioner();
    var people = choice === 'any' ? service.practitioners : [choice];
    var who = freePractitioner(toIso(day), toMinutes(time), service, people, hours);
    if (!who) {
      renderSlots();
      return;
    }
    var name = (form.querySelector('#booking-name').value.trim().split(/\s+/)[0]) || 'there';
    lastBooking = {
      ref: referenceCode(),
      service: service,
      practitioner: practitionerById(who).name,
      day: day,
      start: toMinutes(time),
      location: service.online ? 'Online (video link sent by email)' : SITE.business.address
    };
    var when = new Intl.DateTimeFormat('en-AU', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC'
    }).format(new Date(Date.UTC(day.y, day.m - 1, day.d, Math.floor(lastBooking.start / 60), lastBooking.start % 60)));

    setText('[data-conf-name]', name);
    setText('[data-conf-ref]', lastBooking.ref);
    setText('[data-conf-service]', service.name + ' (' + service.minutes + ' minutes)');
    setText('[data-conf-with]', lastBooking.practitioner + (choice === 'any' ? ' (first available)' : ''));
    setText('[data-conf-when]', when + ' (Sydney time)');
    setText('[data-conf-where]', lastBooking.location);

    layout.hidden = true;
    confirmation.hidden = false;
    var heading = confirmation.querySelector('h2');
    heading.focus();
  }

  /** Resets everything for a new booking. */
  function newBooking() {
    form.reset();
    window.setTimeout(function () {
      dateInput.setCustomValidity('');
      filterPractitioners();
      renderSlots();
      confirmation.hidden = true;
      layout.hidden = false;
      lastBooking = null;
      pageHeading.focus();
    }, 0);
  }

  /* ------------------------------------------------------------- set up */

  function preselectService() {
    var id = '';
    try {
      id = new URLSearchParams(window.location.search).get('service') || '';
    } catch (error) {
      id = '';
    }
    if (serviceById(id)) {
      // Only ids that exist in data.js reach the selector, so it is safe.
      form.querySelector('input[name="service"][value="' + id + '"]').checked = true;
    }
  }

  var today = clinicNow().day;
  dateInput.min = toIso(today);
  dateInput.max = toIso(addDays(today, SITE.bookingWindowDays));

  form.addEventListener('change', function (event) {
    var name = event.target.name;
    if (name === 'service') {
      filterPractitioners();
      renderSlots();
    } else if (name === 'practitioner') {
      renderSlots();
    } else if (name === 'date') {
      checkDate();
      renderSlots();
    } else {
      updateSummary();
    }
  });

  dateInput.addEventListener('input', function () {
    if (parseIso(dateInput.value)) {
      checkDate();
      renderSlots();
    }
  });

  form.addEventListener('validsubmit', confirmBooking);
  document.querySelector('[data-add-calendar]').addEventListener('click', downloadIcs);
  document.querySelector('[data-new-booking]').addEventListener('click', newBooking);

  preselectService();
  filterPractitioners();
  checkDate();
  renderSlots();
}());
