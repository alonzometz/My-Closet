import * as push from "web-push";
import "./ranking.js";
export function setup(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS reminders(endpoint TEXT PRIMARY KEY,name TEXT,sub TEXT,time TEXT,zone TEXT,last TEXT);CREATE TABLE IF NOT EXISTS vapid(id INTEGER PRIMARY KEY,keys TEXT)",
  );
  if (!db.prepare("select id from vapid").get())
    db.prepare("insert into vapid values(1,?)").run(
      JSON.stringify(push.generateVAPIDKeys()),
    );
  const keys = JSON.parse(db.prepare("select keys from vapid").get().keys);
  push.setVapidDetails(
    process.env.VAPID_SUBJECT || "https://github.com/alonzometz/My-Closet",
    keys.publicKey,
    keys.privateKey,
  );
  return keys.publicKey;
}
export function subscribe(db, name, { sub, time, zone }) {
  const url = new URL(sub.endpoint);
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
      url.hostname,
    )
  )
    throw Error("Unsupported provider");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || typeof zone !== "string")
    throw Error("Invalid time");
  new Intl.DateTimeFormat("en", { timeZone: zone });
  if (
    Buffer.from(sub.keys.auth, "base64url").length !== 16 ||
    Buffer.from(sub.keys.p256dh, "base64url").length !== 65
  )
    throw Error("Invalid subscription");
  db.prepare(
    "insert into reminders values(?,?,?,?,?,null) on conflict(endpoint) do update set name=excluded.name,sub=excluded.sub,time=excluded.time,zone=excluded.zone",
  ).run(sub.endpoint, name, JSON.stringify(sub), time, zone);
}
async function message(d, name) {
  let weather = "";
  if (d.city && d.coords) {
    try {
      const [lat, lon] = d.coords.map(Number);
      const r = await fetch(
        "https://api.open-meteo.com/v1/forecast?latitude=" +
          lat +
          "&longitude=" +
          lon +
          "&temperature_unit=fahrenheit&current=apparent_temperature&daily=temperature_2m_max,precipitation_probability_max&timezone=auto",
        { signal: AbortSignal.timeout(6000) },
      );
      const { current, daily } = await r.json();
      if (Number.isFinite(current.apparent_temperature)) {
        d.temp = Math.round(current.apparent_temperature);
        weather =
          "Feels like " +
          d.temp +
          "°F, high " +
          Math.round(daily.temperature_2m_max[0]) +
          "°F. " +
          (daily.precipitation_probability_max[0] >= 40
            ? "Bring an umbrella. "
            : "");
      }
    } catch {}
  }
  const { looks, missing } = rankCloset(d, [
    "layers",
    "tops",
    "bottoms",
    "shoes",
  ]);
  const look = looks.find((a) => d.votes?.[a.join()] !== -1);
  const title = "Good morning, " + String(d.name || name).slice(0, 32) + "!";
  const body =
    (weather || "Using your last temperature setting. ") +
    (look
      ? "Try " +
        look
          .map((id) =>
            String(d.items.find((x) => x.id === id).name).slice(0, 42),
          )
          .join(" + ") +
        "."
      : missing
        ? "Complete your look with " + missing + "."
        : "Revisit your saved outfits.");
  return JSON.stringify({ title, body });
}
export async function tick(
  db,
  now = new Date(),
  deliver = push.sendNotification,
) {
  for (const row of db.prepare("select * from reminders").all()) {
    try {
      const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-US", {
          timeZone: row.zone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        })
          .formatToParts(now)
          .map((x) => [x.type, x.value]),
      );
      const day = [parts.year, parts.month, parts.day].join("-");
      if (row.last === day || parts.hour + ":" + parts.minute !== row.time)
        continue;
      const data = db
        .prepare("select data from users where name=?")
        .get(row.name)?.data;
      if (!data) continue;
      const payload = await message(JSON.parse(data), row.name);
      if (
        !db
          .prepare(
            "update reminders set last=? where endpoint=? and name=? and time=? and last is not ?",
          )
          .run(day, row.endpoint, row.name, row.time, day).changes
      )
        continue;
      await deliver(JSON.parse(row.sub), payload, {
        TTL: 3600,
        timeout: 10000,
      });
    } catch (e) {
      if ([404, 410].includes(e.statusCode))
        db.prepare("delete from reminders where endpoint=?").run(row.endpoint);
      else console.warn("Morning notification failed", e.statusCode || e.name);
    }
  }
}
