/*
  data.js
  Purpose : The clinic's data in one place: business details, opening hours,
            closed dates, services, practitioners and booking rules. booking.js
            reads it. The service ids, durations and prices must match the
            cards in services.html and booking.html (checked in QA).
            window.SITE holds data only, never functions.
  Author  : Harshul (20040235). AI-assisted draft: Claude Code (Claude Opus 5.5).
  Date    : 10 December 2026
  Note    : Kinfield Physiotherapy is a fictional business created for ICT726
            at KOI. Prices, people and availability are illustrative.
*/
(function () {
  'use strict';

  window.SITE = {
    business: {
      name: 'Kinfield Physiotherapy',
      email: 'hello@kinfield-physio.example',
      phoneDisplay: '(02) 5550 4821',
      address: 'Level 1, 27 Tallowwood Lane, Parramatta NSW 2150'
    },

    // All times are clinic times in Sydney.
    timeZone: 'Australia/Sydney',
    bookingWindowDays: 60,
    slotStepMinutes: 30,
    blockMinutes: 15,
    minimumNoticeMinutes: 30,

    // Opening hours by weekday (0 = Sunday). null means closed.
    hours: {
      0: null,
      1: { open: '07:30', close: '18:30' },
      2: { open: '07:30', close: '18:30' },
      3: { open: '07:30', close: '18:30' },
      4: { open: '07:30', close: '18:30' },
      5: { open: '07:30', close: '18:30' },
      6: { open: '08:00', close: '13:00' }
    },

    // NSW public holidays (nsw.gov.au). Sunday holidays are already closed.
    closedDates: {
      '2026-12-25': 'Christmas Day',
      '2026-12-26': 'Boxing Day',
      '2026-12-28': 'Boxing Day (additional public holiday)',
      '2027-01-01': "New Year's Day",
      '2027-01-26': 'Australia Day',
      '2027-03-26': 'Good Friday',
      '2027-03-27': 'Easter Saturday',
      '2027-03-29': 'Easter Monday',
      '2027-04-26': 'Anzac Day (additional public holiday)',
      '2027-06-14': "King's Birthday",
      '2027-10-04': 'Labour Day',
      '2027-12-27': 'Christmas Day (additional public holiday)',
      '2027-12-28': 'Boxing Day (additional public holiday)'
    },

    services: [
      { id: 'initial-assessment', name: 'Initial Assessment', minutes: 60, price: 125,
        practitioners: ['priya', 'daniel', 'mei', 'rami'] },
      { id: 'follow-up', name: 'Follow-up Treatment', minutes: 30, price: 95,
        practitioners: ['priya', 'daniel', 'mei', 'rami'] },
      { id: 'sports-injury', name: 'Sports Injury Rehab', minutes: 45, price: 115,
        practitioners: ['priya', 'rami'] },
      { id: 'clinical-pilates', name: 'Clinical Pilates (1:1)', minutes: 45, price: 100,
        practitioners: ['mei'] },
      { id: 'post-surgery', name: 'Post-Surgery Rehab', minutes: 45, price: 115,
        practitioners: ['daniel', 'priya'] },
      { id: 'telehealth', name: 'Telehealth Check-in', minutes: 30, price: 80, online: true,
        practitioners: ['priya', 'daniel', 'mei', 'rami'] }
    ],

    practitioners: [
      { id: 'priya', name: 'Priya Raman', role: 'Senior Physiotherapist' },
      { id: 'daniel', name: 'Daniel Okafor', role: 'Physiotherapist' },
      { id: 'mei', name: 'Mei Chen', role: 'Physiotherapist and Clinical Pilates instructor' },
      { id: 'rami', name: 'Rami Haddad', role: 'Physiotherapist' }
    ]
  };
}());
