# Kinfield Physiotherapy: appointment booking website

A static website for **Kinfield Physiotherapy**, a *fictional* physiotherapy clinic in Parramatta, NSW. It was built for ICT726 Web Development, Assessment 3, at King's Own Institute.

> Fictional business created for ICT726 at KOI. No real bookings are made, and nothing typed into the site is stored or sent.

**Author:** Harshul (20040235). The first draft was AI-assisted (Claude Code, Claude Opus 5.5); see the AI-use declaration in the report.

## How to view it

- **Directly:** open `index.html` in a browser. Everything works from the file system. The one exception is Chrome, which blocks video caption files on `file://` URLs, so captions there need a server or the live site.
- **On a local server:** run `python -m http.server` in this folder, then go to <http://localhost:8000/>.
- **Live:** <https://harshulohlan.github.io/kinfield-physio/>, hosted on GitHub Pages from the `main` branch. The source is at <https://github.com/harshulohlan/kinfield-physio>.

## What's inside

| Path | Contents |
|---|---|
| `index.html` | Home |
| `services.html` | Services and prices (cards link to booking with the service pre-selected) |
| `booking.html` | Three-step booking form: generated time slots, validation, confirmation, `.ics` download |
| `gallery.html` | Photo gallery with a `<dialog>` lightbox, captioned video, audio with transcript |
| `about.html` | Story, values and team |
| `contact.html` | Contact details, opening hours, directions, contact form |
| `privacy.html`, `credits.html`, `404.html` | Privacy note, media credits, page not found |
| `css/styles.css` | The only stylesheet (mobile-first; CSS3 features tagged `CSS3:`) |
| `js/` | `enhance.js`, `main.js`, `data.js`, `form-validation.js`, `booking.js`, `contact-form.js`, `faq.js`, `gallery.js` |
| `images/`, `media/`, `fonts/` | Optimised images (AVIF/WebP/JPEG), video and audio with captions, self-hosted fonts with their licences |

## Standards

- **Hand-written code:** HTML5, CSS and vanilla JavaScript only. No frameworks, libraries, templates, icon fonts or CDNs.
- **Accessibility:** WCAG 2.2 AA target. Semantic landmarks, a skip link, visible focus, accessible forms and lightbox, and captions.
- **Privacy:** no cookies, analytics, trackers or third-party embeds.
- **Media:** credited in [CREDITS.md](CREDITS.md) and on `credits.html`.
