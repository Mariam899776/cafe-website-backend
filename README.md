> **This is the first version of the site, kept for reference.**
>
> The site in use is [`cafe-website`](https://github.com/Mariam899776/cafe-website), live at
> https://cafe-website-murex.vercel.app. It has the same menu and booking pages, a real
> Postgres database, server-checked prices and availability, and an owner dashboard, and it
> runs on free hosting. This repository is the earlier Node-and-JSON-files version.

# Coffee Corner

Cafe website with a menu, workspace/room booking, an admin page and email alerts. Node.js, no dependencies. Bookings are saved to `DATA_DIR/bookings.json`; the menu and the cafe info are saved to `DATA_DIR/content.json`.

## The problem

A cafe needs a menu it can change itself and a record of bookings, without paying for a booking platform. This is a small server that does both: the owner edits the menu and reads bookings from one page, and the site keeps working if the server is off.

## Stack

- Node.js standard library only. No Express, no build step, no `node_modules`.
- JSON files on disk for storage, so the whole app is `server.js` plus a `public/` folder.
- Optional email alerts through any SMTP account.

## Admin page (`/admin`)

Sign in with `ADMIN_PASSWORD`.

- **Bookings** - every booking with its status (new / confirmed / cancelled), a tap-to-call number and a WhatsApp link.
- **Menu & prices** - add, edit, reorder by deleting, hide or show items, change prices, categories and photos.
  Saving writes `DATA_DIR/content.json`, and the public menu page reads it from `/api/content`, so the
  customer sees the new prices immediately. On a plain static host the menu page falls back to its built-in list.
- **Cafe info** - opening hours, address, phone and the note under the menu.

Every admin route checks the session cookie on the server; a request without it gets 401. The cookie is HttpOnly, Secure and SameSite=Strict, and the session token is signed so it cannot be edited in the browser.

## Environment variables

- `ADMIN_PASSWORD` (required for /admin)
- `SMTP_USER`, `SMTP_PASS` (Gmail address and app password), `ALERT_TO` (who gets booking emails)
- `DATA_DIR` (where bookings are stored; use a persistent volume)
- `PORT` (default 3000)

## Run locally

```bash
npm start
```

Then open http://localhost:3000. If `ADMIN_PASSWORD` is not set the admin page stays disabled, and if the SMTP variables are missing the booking emails are skipped. Both are logged at startup.

## Tests

There are no automated tests. The flows were checked by hand: a booking through the public page, the admin login with a wrong and a right password, editing a price and seeing it change on the menu page, and changing a booking status.

## Files

```
server.js      the whole server: static files, booking API, admin API, email alerts
public/        the site the customer sees, and admin.html / admin.js
docs/          a copy of the public site kept for GitHub Pages
apps-script/   a small Google Apps Script version of the booking email
```

## Deploy

Any host that runs Node and gives the app a writable disk, with `DATA_DIR` pointing at it. A serverless host is not a good fit because the JSON files need to survive between requests.

## What it does not do

- No payment. The booking page shows the total and the customer pays at the cafe.
- No customer accounts. A booking is identified by its reference and phone number.
- No database. Two instances writing the same JSON file at once would lose data, so it is meant for a single small server.
- No email confirmation to the customer, only an alert to the cafe.

## License

MIT

## How this was built

I chose the idea, wrote the requirements and decided what shipped.
An AI assistant wrote a large part of the code with me, including most of the first drafts.
I reviewed every file, ran the app and the tests, and fixed what broke.
When something did not match what I wanted, I changed it or had it redone.
The limits above are things I ran into while testing, not guesses.
