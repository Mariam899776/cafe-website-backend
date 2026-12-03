# Coffee Corner

Cafe website with a menu, workspace/room booking, an admin page and email alerts.
Node.js, no dependencies. Bookings are saved to `DATA_DIR/bookings.json`.

Environment variables:
- `ADMIN_PASSWORD` (required for /admin)
- `SMTP_USER`, `SMTP_PASS` (Gmail address and app password), `ALERT_TO` (who gets booking emails)
- `DATA_DIR` (where bookings are stored; use a persistent volume)

Run: `npm start`
