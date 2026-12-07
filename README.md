# Coffee Corner

Cafe website with a menu, workspace/room booking, an admin page and email alerts.
Node.js, no dependencies. Bookings are saved to `DATA_DIR/bookings.json`; the menu and the cafe info
are saved to `DATA_DIR/content.json`.

## Admin page (`/admin`)

Sign in with `ADMIN_PASSWORD`.

- **Bookings** - every booking with its status (new / confirmed / cancelled), a tap-to-call number and a WhatsApp link.
- **Menu & prices** - add, edit, reorder by deleting, hide or show items, change prices, categories and photos.
  Saving writes `DATA_DIR/content.json`, and the public menu page reads it from `/api/content`, so the
  customer sees the new prices immediately. On a plain static host the menu page falls back to its built-in list.
- **Cafe info** - opening hours, address, phone and the note under the menu.

Every admin route checks the session cookie on the server; a request without it gets 401.

Environment variables:
- `ADMIN_PASSWORD` (required for /admin)
- `SMTP_USER`, `SMTP_PASS` (Gmail address and app password), `ALERT_TO` (who gets booking emails)
- `DATA_DIR` (where bookings are stored; use a persistent volume)

Run: `npm start`
