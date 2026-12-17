# My Closet

Use Node.js 24 and run `npm ci` followed by `npm start`. Open http://localhost:3000. No external API keys required.

The demo contains 32 pieces with generated product illustrations. Its changes stay in local storage on this device. Use the initial in the header to register a separate empty closet. Add a photo and description, confirm the suggested category and set your city on Today. Weather uses [Open-Meteo](https://open-meteo.com/) city search and forecasts on load or manual refresh. The first matching city is used. Temperature starts at a manual 62°F. Suggestions use apparent temperature, style, favorites, laundry and wear counts. Lock pieces under Swap. Log outfits and undo in Outfits. Insights offers a manual resale draft after 90 days of inactivity.

## Hosting and limitations

Use a Node host with persistent disk, HTTPS, NODE_ENV=production and optional PORT. SQLite tables initialize automatically. Protect and back up closet.sqlite outside public web roots. GitHub Pages cannot run the account server. This prototype saves each wardrobe as a single JSON document including compressed JPEGs (20 MB request limit, last save wins). Before public launch add input schema validation, scalable photo storage, per-user rate limits and account recovery. No external AI or retailer integration. Photo content needs a user description. Text classification and seasonal filtering rely on keywords. Outfit generation considers up to 16 items per category. No automatic sales.

Run the smoke test on a disposable local database with the server running, Python Playwright installed and Chromium at /usr/bin/chromium using `python test.py`. It creates a test account and a local screenshot.

## Swipe and morning reminders

On Today, swipe the clothes right to like and save, left to pass, or up to log a wear. Likes and passes influence future rankings. Undo wear records in Outfits. Previous and next arrows browse without rating.

Sign in, choose a city on Today, and open Profile → Morning notifications. Choose a time and allow notifications on each device. The schedule uses the device time zone when set. Update it after changing zones. Turning off disables that subscription. Signing out disables all reminders for that account. On iOS 16.4+ use Safari → Share → Add to Home Screen and launch from the new icon.

Host the Node server continuously on HTTPS at the origin root with persistent SQLite storage. The server generates and stores VAPID keys there. Keep this database private. Set VAPID_SUBJECT to a public HTTPS contact URL or mailto address. The default is the project repository. The scheduler checks every 20 seconds during the chosen minute. There is no catch-up for missed minutes. Push delivery depends on browser support and OS settings. Alerts may display your first name and outfit on the lock screen. With a city selected, refresh the forecast once in Today after upgrading to store coordinates. Forecast failure falls back to the last temperature.

Run npm test for an offline scheduling and encryption test. Run python decktest.py with the local server and Chromium Playwright for gesture tests.
