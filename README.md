# My Closet

Run with Node.js 24 from the repository root using `node server.mjs`. Open http://localhost:3000. No npm install or API keys required.

The demo contains 32 pieces with generated product illustrations. Its changes stay in local storage on this device. Use the initial in the header to register a separate empty closet. Add a photo and description, confirm the suggested category and set your city on Today. Weather uses [Open-Meteo](https://open-meteo.com/) city search and forecasts on load or manual refresh. The first matching city is used. Temperature starts at a manual 62°F. Suggestions use apparent temperature, style, favorites, laundry and wear counts. Lock pieces under Swap. Log outfits and undo in Outfits. Insights offers a manual resale draft after 90 days of inactivity.

## Hosting and limitations

Use a Node host with persistent disk, HTTPS, NODE_ENV=production and optional PORT. SQLite tables initialize automatically. Protect and back up closet.sqlite outside public web roots. GitHub Pages cannot run the account server. This prototype saves each wardrobe as a single JSON document including compressed JPEGs (20 MB request limit, last save wins). Before public launch add input schema validation, scalable photo storage, per-user rate limits and account recovery. No external AI or retailer integration. Photo content needs a user description. Text classification and seasonal filtering rely on keywords. Outfit generation considers up to 16 items per category. No background reminders or automatic sales.

Run the smoke test on a disposable local database with the server running, Python Playwright installed and Chromium at /usr/bin/chromium using `python test.py`. It creates a test account and a local screenshot.
