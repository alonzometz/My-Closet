import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
const db = new DatabaseSync("closet.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,salt TEXT,hash BLOB,data TEXT); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,name TEXT,expires INTEGER)",
);
import { setup, subscribe, tick } from "./morning.mjs";
const key = setup(db);
setInterval(() => tick(db), 20000).unref();
tick(db);
const random = () => randomBytes(32).toString("hex");
let attempts = 0;
setInterval(() => (attempts = 0), 60000).unref();
createServer(async (req, res) => {
  const send = (data, status = 200) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  try {
    const path = req.url.split("?")[0],
      mime = new Map([
        ["/", "text/html"],
        ["/style.css", "text/css"],
        ["/sw.js", "text/javascript"],
        ["/ranking.js", "text/javascript"],
        ["/manifest.webmanifest", "application/manifest+json"],
        ["/icon.png", "image/png"],
        ["/app.js", "text/javascript"],
        ["/wardrobe.webp", "image/webp"],
        ["/extras.webp", "image/webp"],
      ]).get(path);
    if (mime) {
      res.setHeader("Content-Type", mime);
      return res.end(readFileSync(path === "/" ? "index.html" : path.slice(1)));
    }
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json"
    )
      return send(null, 404);
    let body = "";
    req.setEncoding("utf8");
    for await (const part of req) {
      body += part;
      if (body.length > 20000000)
        return send("Photo storage limit reached", 413);
    }
    const { name, password, data } = JSON.parse(body);
    const token = req.headers.cookie?.match(/(?:^|; )sid=(\w+)/)?.[1] || "";
    const user = db
      .prepare(
        "select users.name,data from users join sessions using(name) where token=? and expires>?",
      )
      .get(token, Date.now());
    if (["/login", "/register"].includes(path)) {
      if (++attempts > 25) return send("Try again in a minute", 429);
      if (
        !/^[a-z0-9_-]{2,32}$/i.test(name) ||
        typeof password !== "string" ||
        password.length < 10
      )
        return send(
          "Use a simple username and at least 10 password characters",
          400,
        );
      const row = db.prepare("select * from users where name=?").get(name);
      const salt = row?.salt || random(),
        hash = scryptSync(password, salt, 64);
      if (path === "/register") {
        if (row) return send("Username taken", 409);
        db.prepare("insert into users values(?,?,?,null)").run(
          name,
          salt,
          hash,
        );
      } else if (!row || !timingSafeEqual(row.hash, hash))
        return send("Check your credentials", 401);
      const id = random();
      db.prepare("insert into sessions values(?,?,?)").run(
        id,
        name,
        Date.now() + 604800000,
      );
      res.setHeader(
        "Set-Cookie",
        "sid=" +
          id +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=604800" +
          (process.env.NODE_ENV === "production" ? "; Secure" : ""),
      );
      return send({ name, data: row?.data });
    }
    if (path === "/me") return send(user || null);
    if (!user) return send("Sign in again", 401);
    if (path === "/morning")
      return send({
        key,
        ...db
          .prepare(
            "select time,zone from reminders where name=? and endpoint=?",
          )
          .get(user.name, data || ""),
      });
    if (path === "/subscribe") {
      try {
        subscribe(db, user.name, data);
        return send(true);
      } catch {
        return send("Unsupported push subscription or time", 400);
      }
    }
    if (path === "/unsubscribe") {
      db.prepare("delete from reminders where endpoint=? and name=?").run(
        data,
        user.name,
      );
      return send(true);
    }
    if (path === "/logout" || path === "/delete")
      db.prepare("delete from reminders where name=?").run(user.name);
    if (path === "/save")
      db.prepare("update users set data=? where name=?").run(
        JSON.stringify(data),
        user.name,
      );
    else if (path === "/delete") {
      db.prepare("delete from sessions where name=?").run(user.name);
      db.prepare("delete from users where name=?").run(user.name);
    } else if (path === "/logout")
      db.prepare("delete from sessions where token=?").run(token);
    else return send(null, 404);
    send(true);
  } catch {
    send("Request failed", 400);
  }
}).listen(process.env.PORT || 3000);
