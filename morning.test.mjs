import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { setup, subscribe, tick } from "./morning.mjs";
import * as push from "web-push";
test("local morning, personalized ranking, encrypted payload and one send per day", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec("create table users(name,data)");
  setup(db);
  const sub = {
    endpoint: "https://fcm.googleapis.com/test",
    keys: {
      auth: Buffer.alloc(16).toString("base64url"),
      p256dh: push.generateVAPIDKeys().publicKey,
    },
  };
  const plan = { sub, time: "07:30", zone: "America/New_York" };
  subscribe(db, "test", plan);
  assert.throws(() =>
    subscribe(db, "test", {
      ...plan,
      sub: { ...sub, endpoint: "https://example.com/" },
    }),
  );
  const d = {
    name: "Alex",
    logs: [],
    style: "Casual",
    temp: 70,
    items: ["Tee", "Jeans", "Sneakers", "Shirt"].map((name, i) => ({
      id: i,
      c: (i % 3) + 1,
      name,
    })),
    votes: { "0,1,2": -1 },
  };
  db.prepare("insert into users values(?,?)").run("test", JSON.stringify(d));
  const sent = [];
  async function check(at) {
    await tick(db, new Date(at), async (s, p, o) => {
      assert.ok(push.generateRequestDetails(s, p, o).body.length);
      sent.push(JSON.parse(p));
    });
  }
  await check("2026-06-04T11:29Z");
  assert.equal(sent.length, 0);
  await check("2026-06-04T11:30Z");
  await check("2026-06-04T11:30:30Z");
  assert.equal(sent.length, 1);
  assert.match(sent[0].title, /Alex/);
  assert.match(sent[0].body, /Shirt/);
  await check("2026-12-04T12:30Z");
  assert.equal(sent.length, 2);
});
