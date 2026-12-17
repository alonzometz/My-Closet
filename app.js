const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog"),
  cats = ["Layers", "Tops", "Bottoms", "Shoes"],
  pages = ["Today", "My closet", "Outfits", "Insights"];
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const names =
  "Sage chore jacket|Ivory crew tee|Straight blue jeans|White court sneakers|Suede bomber|Black cotton tee|Khaki chinos|Leather loafers|Navy hoodie|Oxford shirt|Black trousers|Grey runners|Wool overcoat|Cable sweater|Cargo shorts|Black boots|Denim jacket|Burgundy tee|Ivory jeans|Green sneakers|Camel trench coat|Navy polo|Brown trousers|Tan boots|Leather jacket|Charcoal tank|Beige shorts|Black sandals|Red windbreaker|Grey sweatshirt|Navy joggers|Canvas sneakers".split(
    "|",
  );
function fresh(demo = false) {
  return {
    name: demo ? "Alex" : "",
    items: demo
      ? names.map((name, id) => ({
          name,
          id,
          img: id,
          c: id % 4,
          added: Date.now(),
        }))
      : [],
    saved: [],
    logs: [],
    temp: 62,
    city: "",
    style: "Casual",
  };
}
let user,
  d = JSON.parse(localStorage.demo || "null") || fresh(true),
  page = 0,
  index = 0,
  filter = -1,
  query = "",
  locks = [],
  looks = [],
  draft,
  timer,
  queue = Promise.resolve();
function notice(t) {
  clearTimeout(timer);
  $("#toast").textContent = t;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 3000);
}
async function api(url, payload = {}) {
  let r = await fetch("/" + url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
    result = await r.json();
  if (!r.ok) throw Error(result);
  return result;
}
function save() {
  if (user) {
    let data = structuredClone(d);
    queue = queue
      .then(() => api("save", { data }))
      .catch((e) => alert("Could not save. " + e.message));
  } else
    try {
      localStorage.demo = JSON.stringify(d);
    } catch {
      alert("Demo storage full. Remove a photo or create an account.");
    }
  modal.close();
  render();
}
const btn = (label, action, cls = "") =>
  `<button class="${cls}" onclick="${action}">${label}</button>`;
const options = (arr, val) =>
  arr
    .map(
      (x, i) =>
        `<option value="${i}" ${i == val ? "selected" : ""}>${x}</option>`,
    )
    .join("");
function pop(title, body) {
  modal.innerHTML =
    "<div class=row><h3>" +
    title +
    "</h3>" +
    btn("✕", "modal.close()", "link") +
    "</div>" +
    body;
  modal.showModal();
}
function account() {
  pop(
    user ? "Your profile" : "Demo wardrobe",
    `<p>${user ? "Signed in as " + esc(user) : "Sample data stays in this browser. Create an account to start with an empty personal closet."}</p>
<label>First name<input id=first value="${esc(d.name)}"></label>
<label>Preferred style<select id=style>${["Casual", "Work", "Sport"].map((x) => "<option " + (d.style === x ? "selected" : "") + ">" + x + "</option>").join("")}</select></label>
${btn("Morning notifications", "morningSettings()")} ${btn("Update preferences", "d.name=$('#first').value;d.style=$('#style').value;go(0);save()")}
${user ? "<div class=actions>" + btn("Sign out", "leave(false)") + btn("Delete account", "leave(true)") + "</div>" : `<hr><label>Username<input id=login></label><label>Password · 10+ characters<input id=pw type=password></label><div class=actions>${btn("Create account", "auth('register')", "primary") + btn("Sign in", "auth('login')")}</div>`}`,
  );
}
async function leave(remove) {
  if (remove && !confirm("Permanently delete your account and photos?")) return;
  await queue;
  await api(remove ? "delete" : "logout");
  location.reload();
}
async function auth(path) {
  try {
    let r = await api(path, {
      name: $("#login").value,
      password: $("#pw").value,
    });
    user = r.name;
    d = r.data ? JSON.parse(r.data) : fresh();
    go(0);
    save();
    if (!r.data) account();
  } catch (e) {
    alert(e.message);
  }
}
const item = (id) => d.items.find((x) => x.id === id);
function pic(x) {
  if (!x) return "";
  let style = x.photo?.startsWith("data:image/jpeg;base64,")
    ? "background:center/contain no-repeat url(" +
      x.photo.replace(/[^A-Za-z0-9/:;,+=]/g, "") +
      ")"
    : x.img != null
      ? `background-image:url(${x.img >= 16 ? "extras" : "wardrobe"}.webp);background-position:${((x.img % 4) * 100) / 3}% ${(Math.floor((x.img % 16) / 4) * 100) / 3}%`
      : "display:grid;place-items:center;background:#dfdfd5;border-radius:12px;overflow:auto";
  return `<span role=img aria-label="${esc(x.name)}" class=pic style="${style}">${x.photo || x.img != null ? "" : esc(x.name)}</span>`;
}
function tiles(list) {
  return (
    "<div class=grid>" +
    list
      .map((x) => {
        const checked = selection?.has(x.id);
        const action = selection ? "togglePiece" : "edit";
        return `<button class="tile" onclick="${action}(${x.id},this)" ${selection ? `aria-pressed="${checked}" style="box-shadow:0 0 0 2px ${checked ? "#33472f" : "transparent"}"` : ""}><div>${pic(x)}</div><p>${selection ? (checked ? "☑ " : "☐ ") : ""}${esc(x.name)}${x.sample ? " · Sample image" : ""}${x.dirty ? " · Laundry" : ""}</p></button>`;
      })
      .join("") +
    "</div>" +
    (list.length
      ? ""
      : "<p>No pieces here yet. Use Add item to get started.</p>")
  );
}
function go(n) {
  focusFit(false);
  selection = null;
  page = n;
  filter = -1;
  query = "";
  index = 0;
  locks = [];
  render();
}
function render() {
  settle();
  $("nav").innerHTML = pages
    .map((x, i) => btn(x, "go(" + i + ")", page === i ? "active" : ""))
    .join("");
  $("#profile").textContent = (d.name || user || "A")[0].toUpperCase();
  main.innerHTML = [today, closet, outfits, insights][page]();
}
function eligible(x) {
  return (
    !x.dirty &&
    !(d.temp < 65 && /shorts|sandals|tank/i.test(x.name)) &&
    !(d.temp >= 74 && /sweater|sweatshirt|hoodie|coat|boots/i.test(x.name)) &&
    !(d.temp >= 55 && /wool overcoat/i.test(x.name))
  );
}
const count = (id) => d.logs.filter((l) => l.ids.includes(id)).length;
function generate() {
  const ranking = rankCloset(d, cats, locks);
  locks = ranking.locks;
  looks = ranking.looks;
  index = index % looks.length || 0;
  return ranking.missing;
}
function today() {
  let missing = generate(),
    ids = looks[index],
    date = new Date(),
    hour = date.getHours();
  if (ids)
    return `<section class="deck hero">
 <div class=deckBar><button class=exitFit onclick="focusFit(false)" aria-label="Close full screen">✕</button><span class=eyebrow>Today’s picks${user ? "" : " · Demo"}</span>
 <button onclick="weather()">${d.temp}°F ⌄</button><button class=openFit aria-label="Full screen" onclick="focusFit(true)">⛶</button></div>
 <article class=fitCard>
 <div class=cardTitle><h2>${d.temp < 65 ? "Easy layers" : d.temp >= 75 ? "Light & breezy" : "Everyday ease"}</h2><small>${esc(d.style)} · ${d.rain >= 40 ? "Bring an umbrella" : d.temp < 65 ? "Layer up" : "Keep it light"}</small></div>
 <div class=scene>${ids.map((id) => pic(item(id))).join("")}</div>
 <div class=pieces>${ids.map((id) => esc(item(id).name)).join(" · ")}</div>
 </article>
 <div class=choices><button onclick="fling(-1)" aria-label="Pass">✕</button><button class=primary onclick="fling(0)">↑ Wear this</button><button onclick="fling(1)" aria-label="Like and save">♥</button></div>
 <div class=tools>${btn("‹", "stepLook(-1)") + btn(d.saved.some((x) => same(x, ids)) ? "♥ Saved" : "♡ Save", "bookmark()") + btn("Swap", "swap()") + btn("Shuffle", "shuffle()") + btn("›", "stepLook(1)")}</div></section>`;
  return `<div class=row><div><span class=eyebrow>${date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} ${user ? "" : " · Demo"}</span><h1>Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}${d.name ? ", " + esc(d.name) : ""}</h1></div>
${btn("<svg viewBox='0 0 40 40'><circle cx=16 cy=16 r=9 fill='#e7bc62' stroke=none /><path fill='#fafafa' d='M9 33a6 6 0 0 1 0-12 10 10 0 0 1 19 1 6 6 0 0 1 0 11Z'/></svg><b>" + d.temp + "°F</b><span>" + esc(d.city || "Set location") + " ⌄<br><small>" + esc(d.forecast || "Manual weather") + "</small></span>", "weather()", "weather")}</div>
<div class=hero><div class=scene style="touch-action:pinch-zoom">${(
    ids ||
    d.items
      .filter(eligible)
      .slice(0, 3)
      .map((x) => x.id)
  )
    .map((id) => pic(item(id)))
    .join(
      "",
    )}</div><div class=copy><span class=eyebrow>✧ &nbsp; Today’s pick &nbsp; / &nbsp; ${d.style}</span>
<h2>Build your look</h2><p>Add or clean weather-ready pieces in these categories · ${missing}</p>${btn("＋ Add item", "edit()", "primary")}</div></div>
<div class=row><h2>My closet <small>(${d.items.length})</small></h2>${btn("View all &nbsp; →", "go(1)", "link")}</div>${tiles(d.items.slice(0, 6))}`;
}
const same = (a, b) => a.join() == b.join();
function stepLook(delta) {
  if (looks.length < 2) return notice("No other combinations available");
  index = (index + delta + looks.length) % looks.length;
  render();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    $(".scene").animate(
      [
        { opacity: 0.5, transform: "translateX(" + delta * 22 + "px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 200 },
    );
}
function vote(value) {
  const ids = looks[index];
  if (!ids) return;
  d.votes ??= {};
  d.votes[ids.join()] = value;
  if (value === 1 && !d.saved.some((a) => same(a, ids))) d.saved.push(ids);
  const next =
    looks.find((a) => !d.votes[a.join()]) || looks[(index + 1) % looks.length];
  generate();
  index = looks.findIndex((a) => same(a, next));
  save();
}
let drag;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function focusFit(open) {
  document.body.classList.toggle("immersive", open);
  $("header").inert = open;
  if (open) $(".exitFit").focus();
  else $(".openFit")?.focus();
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.open) focusFit(false);
});
function paint(card, x, y) {
  const vertical = y < 0 && -y > Math.abs(x) * 1.35;
  const action = vertical ? "Wear" : x > 0 ? "Like" : "Pass";
  const strength = Math.min(1, (vertical ? -y : Math.abs(x)) / 80);
  card.dataset.action = action;
  card.style.setProperty("--strength", strength);
  card.style.setProperty(
    "--ink",
    vertical ? "#345597" : x > 0 ? "#087647" : "#c33442",
  );
  if (!reduced())
    card.style.transform =
      "translate(" +
      x +
      "px," +
      (vertical ? y : y * 0.2) +
      "px) rotate(" +
      x * 0.045 +
      "deg)";
}
function settle() {
  if (!drag) return;
  const { card } = drag;
  drag = null;
  card.classList.remove("moving");
  card.style.transform = "";
  card.style.setProperty("--strength", 0);
}
function fling(direction) {
  const card = $(".fitCard");
  if (!card || !looks[index]) return;
  const box = card.getBoundingClientRect();
  if (!drag) paint(card, direction * 4, direction ? 0 : -5);
  const start = card.style.transform;
  drag = null;
  const copy = card.cloneNode(true);
  copy.inert = true;
  copy.classList.add("flying");
  Object.assign(copy.style, {
    width: card.offsetWidth + "px",
    height: card.offsetHeight + "px",
    top: box.top + (box.height - card.offsetHeight) / 2 + "px",
    left: box.left + (box.width - card.offsetWidth) / 2 + "px",
  });
  copy.style.setProperty("--strength", 1);
  document.body.append(copy);
  const angle = start.match(/rotate\((.*?)\)/)?.[0] || "rotate(0deg)";
  const end = direction
    ? "translateX(" + direction * 110 + "vw) rotate(" + direction * 24 + "deg)"
    : "translateY(-110vh)";
  copy.animate(
    reduced()
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [{ transform: angle }, { transform: end, opacity: 0.6 }],
    { duration: reduced() ? 120 : 300, easing: "ease-in" },
  ).onfinish = () => copy.remove();
  settle();
  card.style.transform = "";
  card.style.setProperty("--strength", 0);
  card.classList.remove("moving");
  if (direction) vote(direction);
  else wear(looks[index]);
}
main.addEventListener("pointerdown", (e) => {
  const card = e.target.closest(".fitCard");
  if (!card || e.button !== 0 || !e.isPrimary) return;
  card.setPointerCapture(e.pointerId);
  drag = { card, x: e.clientX, y: e.clientY, id: e.pointerId };
  card.classList.add("moving");
});
main.addEventListener("pointermove", (e) => {
  if (drag?.id === e.pointerId)
    paint(drag.card, e.clientX - drag.x, e.clientY - drag.y);
});
main.addEventListener("pointerup", (e) => {
  if (drag?.id !== e.pointerId) return;
  const x = e.clientX - drag.x,
    y = e.clientY - drag.y;
  paint(drag.card, x, y);
  if (Math.abs(x) >= 64 && Math.abs(x) > Math.abs(y) * 1.25)
    fling(Math.sign(x));
  else if (y <= -95 && -y > Math.abs(x) * 1.5) fling(0);
  else settle();
});
main.addEventListener("lostpointercapture", (e) => {
  if (drag?.id === e.pointerId) settle();
});
const kinds =
  "Jacket|T-shirt|Jeans|Sneakers|Bomber jacket|T-shirt|Chinos|Loafers|Hoodie|Shirt|Trousers|Sneakers|Coat|Sweater|Shorts|Boots|Jacket|T-shirt|Jeans|Sneakers|Trench coat|Polo|Trousers|Boots|Leather jacket|Tank|Shorts|Sandals|Windbreaker|Sweatshirt|Joggers|Sneakers".split(
    "|",
  );
const palette = {
  Pink: "#ed94bb",
  Red: "#c93738",
  Burgundy: "#752539",
  Orange: "#ee8237",
  Yellow: "#efcc4b",
  Green: "#34724d",
  Olive: "#777549",
  Blue: "#4878bd",
  Navy: "#222e51",
  Purple: "#754392",
  Brown: "#754733",
  Khaki: "#bba077",
  Cream: "#ede3cb",
  White: "#fafafa",
  Grey: "#969696",
  Black: "#202020",
};
function rgb(hex) {
  return hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
}
function distance(a, b) {
  return Math.hypot(...a.map((v, i) => v - b[i]));
}
let sheets;
function sheetImages() {
  return (sheets ??= Promise.all(
    ["wardrobe.webp", "extras.webp"].map(async (src) => {
      let im = new Image();
      im.src = src;
      await im.decode();
      return im;
    }),
  ));
}
async function sample(i, size) {
  const image = (await sheetImages())[i >> 4],
    w = image.width / 4;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas
    .getContext("2d")
    .drawImage(
      image,
      (i % 4) * w,
      Math.floor((i % 16) / 4) * w,
      w,
      w,
      0,
      0,
      size,
      size,
    );
  return canvas;
}
// Compare normalized silhouettes on a small grid, ignoring the surrounding margin.
function signature(canvas) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  ctx.drawImage(canvas, 0, 0, 64, 64);
  const pixels = ctx.getImageData(0, 0, 64, 64).data;
  const read = (i) => Array.from(pixels.slice(i * 4, i * 4 + 3));
  const edge = [65, 126, 3969, 4030].map(read);
  const bg = [0, 1, 2].map((k) => edge.reduce((s, v) => s + v[k], 0) / 4);
  const points = [];
  let left = 64,
    right = 0,
    top = 64,
    bottom = 0;
  for (let y = 1; y < 63; y++)
    for (let x = 1; x < 63; x++) {
      let color = read(y * 64 + x);
      if (distance(color, bg) < 42) continue;
      points.push({ x, y, color });
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  if (points.length < 120 || points.length > 3670) return null;
  const w = right - left + 1,
    h = bottom - top + 1,
    grid = Array(100).fill(0);
  for (const p of points)
    grid[
      Math.floor(((p.y - top) * 10) / h) * 10 +
        Math.floor(((p.x - left) * 10) / w)
    ] += 100 / (w * h);
  for (let k = 0; k < 100; k++) {
    const x = k % 10,
      y = Math.floor(k / 10);
    const span = (i, n) =>
      Math.ceil(((i + 1) * n) / 10) - Math.ceil((i * n) / 10);
    grid[k] *= (w * h) / (100 * span(x, w) * span(y, h) || 1);
  }
  const median = [0, 1, 2].map(
    (k) =>
      points.map((p) => p.color[k]).sort((a, b) => a - b)[points.length >> 1],
  );
  return {
    grid,
    ratio: (w * canvas.width) / (h * canvas.height),
    color: Object.keys(palette).sort(
      (a, b) =>
        distance(rgb(palette[a]), median) - distance(rgb(palette[b]), median),
    )[0],
  };
}
let references;
async function recognize(canvas) {
  const input = signature(canvas);
  if (!input) return [];
  references ??= Promise.all(
    kinds.map(async (_, i) => signature(await sample(i, 400))),
  );
  const scores = (await references)
    .map((r, i) => ({
      i,
      score: r
        ? Math.abs(input.ratio - r.ratio) * 13 +
          r.grid.reduce((s, v, k) => s + Math.abs(v - input.grid[k]), 0)
        : Infinity,
    }))
    .sort((a, b) => a.score - b.score);
  return [
    ...new Set(
      scores
        .filter((x) => x.score < Math.min(49, scores[0].score + 15))
        .map((x) => input.color + " " + kinds[x.i]),
    ),
  ].slice(0, 3);
}
let suggestions = [],
  photoVersion = 0;
function suggest(list, label) {
  suggestions = list;
  $("#suggestions").innerHTML =
    "<small>" +
    esc(label) +
    "</small><div class=actions>" +
    list.map((s, i) => btn(esc(s), "chooseSuggestion(" + i + ")")).join("") +
    "</div>";
}
function chooseSuggestion(i) {
  const s = suggestions[i];
  $("#desc").value = s;
  detect(s);
  $("#suggestions").textContent = "Selected · " + s;
}
function templateIndex(s) {
  if (/sweatshirt|crewneck/i.test(s)) return 29;
  if (/sneaker|nike air|shoes/i.test(s)) return 3;
  if (/pants/i.test(s)) return 10;
  return kinds.findIndex((k) => s.toLowerCase().includes(k.toLowerCase()));
}
async function illustrate(name) {
  const i = templateIndex(name);
  if (i < 0) return;
  const c = await sample(i, 320),
    ctx = c.getContext("2d");
  const tone = Object.keys(palette).find((k) =>
    name.toLowerCase().split(/\s+/).includes(k.toLowerCase()),
  );
  if (tone) {
    const image = ctx.getImageData(0, 0, 320, 320),
      a = image.data,
      base = rgb(palette[tone]);
    for (let j = 0; j < a.length; j += 4) {
      const l = (a[j] + a[j + 1] + a[j + 2]) / 3;
      if (l < 236)
        for (let k = 0; k < 3; k++) a[j + k] = base[k] * (0.5 + l / 300);
    }
    ctx.putImageData(image, 0, 0);
  }
  return c.toDataURL("image/jpeg", 0.78);
}

function shuffle() {
  if (looks.length < 2) return notice("No other combinations available");
  index =
    (index + 1 + Math.floor(Math.random() * Math.min(12, looks.length - 1))) %
    looks.length;
  render();
}
function swap() {
  pop(
    "Keep your favorites",
    looks[index]
      .map(
        (id) =>
          `<p><label><input type=checkbox value=${id} ${locks.includes(id) ? "checked" : ""}> Lock ${esc(item(id).name)}</label></p>`,
      )
      .join("") +
      btn(
        "Apply & shuffle",
        "locks=Array.from(modal.querySelectorAll('input:checked'),x=>+x.value);modal.close();index=0;render();shuffle()",
        "primary",
      ),
  );
}
function bookmark() {
  let a = looks[index],
    i = d.saved.findIndex((b) => same(a, b));
  if (i < 0) d.saved.push(a);
  else d.saved.splice(i, 1);
  save();
}
function wear(ids) {
  if (ids.some((id) => item(id).dirty)) return notice("Check laundry first");
  let date = new Date().toLocaleDateString();
  if (d.logs.some((l) => l.date === date && same(l.ids, ids)))
    return notice("Already logged today");
  d.logs.unshift({ date, ids, time: Date.now() });
  save();
  notice("Logged in Outfits · Undo there");
}
let selection = null;
function togglePiece(id, button) {
  if (selection.has(id)) selection.delete(id);
  else selection.add(id);
  const position = Array.from(document.querySelectorAll(".tile")).indexOf(
    button,
  );
  refresh();
  document.querySelectorAll(".tile")[position]?.focus({ preventScroll: true });
}
function selectionBar() {
  if (!selection) return "";
  return `<div class=actions style="position:sticky;top:0;z-index:2;background:#fcfbf8;padding:10px 0">
 <span aria-live=polite>${selection.size} selected</span>
 ${btn("Select visible", "matches().forEach(x=>selection.add(x.id));refresh()")}
 ${btn("Clear", "selection.clear();refresh()")}
 <button style="color:white;background:#98392e" onclick="reviewRemoval()" ${selection.size ? "" : "disabled"}>Delete selected</button>
 ${btn("Cancel", "selection=null;render()")}</div>`;
}
function reviewRemoval() {
  if (!selection?.size) return;
  const affected = d.saved.filter((a) =>
    a.some((id) => selection.has(id)),
  ).length;
  pop(
    "Delete " +
      selection.size +
      " piece" +
      (selection.size === 1 ? "" : "s") +
      "?",
    '<ul style="max-height:35vh;overflow:auto">' +
      d.items
        .filter((x) => selection.has(x.id))
        .map((x) => "<li>" + esc(x.name) + "</li>")
        .join("") +
      "</ul>" +
      "<p>Saved outfits removed with these pieces: " +
      affected +
      ". Wear history stays. This cannot be undone.</p>" +
      btn("Cancel", "modal.close()") +
      " " +
      btn("Delete permanently", "removePieces(selection)", "primary"),
  );
}
function closet() {
  return (
    "<div class=row><h1>My closet</h1>" +
    (selection ? "" : btn("Select items", "selection=new Set();render()")) +
    '</div><div class=actions><input value="' +
    esc(query) +
    '" placeholder="Search pieces" oninput="query=this.value;refresh()">' +
    ["All", ...cats, "Favorites", "Laundry"]
      .map((x, i) =>
        btn(
          x,
          "filter=" + (i - 1) + ";render()",
          filter === i - 1 ? "primary" : "",
        ),
      )
      .join("") +
    "</div><section>" +
    selectionBar() +
    tiles(matches()) +
    "</section>"
  );
}
function matches() {
  return d.items.filter(
    (x) =>
      (filter < 0 ||
        filter === x.c ||
        (filter === 4 && x.fav) ||
        (filter === 5 && x.dirty)) &&
      x.name.toLowerCase().includes(query.toLowerCase()),
  );
}
function refresh() {
  $("section").innerHTML = selectionBar() + tiles(matches());
}
function edit(id) {
  photoVersion++;
  draft = {
    ...(item(id) || { id: Date.now(), added: Date.now(), c: 1, name: "" }),
  };
  pop(
    id != null ? "Edit piece" : "Add a piece",
    `<div id=preview>${pic(draft)}</div><small>Lay one piece flat on a contrasting plain surface. Include the whole item.</small><label>Photo or camera<input type=file accept="image/*" onchange="photo(this.files[0])"></label>
<label>Describe your piece<input id=desc placeholder="Pink Sp5der sweatshirt" value="${esc(draft.name)}" oninput="detect(this.value)"></label>
<div id=suggestions aria-live=polite></div><label>Confirm category<select id=category>${options(cats, draft.c)}</select></label>
<label>Price in USD (optional)<input type=number min=0 id=price value="${esc(draft.price)}"></label>
<label><input type=checkbox id=dirty ${draft.dirty ? "checked" : ""}> In laundry</label> &nbsp; <label><input type=checkbox id=fav ${draft.fav ? "checked" : ""}> Favorite</label>
<p>${count(draft.id)} wears · Last worn ${d.logs.find((l) => l.ids.includes(draft.id))?.date || "never"}</p>
<div class=actions>${btn("Save piece", "commit()", "primary") + (id != null ? btn("Delete", "removeItem()") : btn("Save & add next", "commit(true)"))}</div>`,
  );
}
function detect(s) {
  const name = s.trim().replace(/abercrombiee\b/gi, "Abercrombie");
  suggest(
    name.length > 2 ? [name] : [],
    draft.photo
      ? "Use description"
      : templateIndex(name) >= 0
        ? "Suggested entry · sample image, exact product unverified"
        : "Use description",
  );

  $("#category").value = /jacket|coat|hoodie|blazer|parka/i.test(s)
    ? 0
    : /pants|jeans|trousers|chinos|shorts|skirt/i.test(s)
      ? 2
      : /sneaker|shoe|boot|loafer|nike air|sandal/i.test(s)
        ? 3
        : 1;
}
async function photo(file) {
  if (!file) return;
  const target = draft,
    version = ++photoVersion;
  const saveButton = modal.querySelector("button.primary");
  saveButton.disabled = true;
  suggest([], "Reading photo…");
  try {
    let im = await createImageBitmap(file),
      c = document.createElement("canvas"),
      size = 640;
    if (draft !== target || version !== photoVersion) return;
    c.width = c.height = size;
    let ctx = c.getContext("2d"),
      r = size / Math.max(im.width, im.height);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(
      im,
      (size - im.width * r) / 2,
      (size - im.height * r) / 2,
      im.width * r,
      im.height * r,
    );
    draft.photo = c.toDataURL("image/jpeg", 0.76);
    draft.sample = false;
    const cropped = document.createElement("canvas");
    cropped.width = Math.round(im.width * r);
    cropped.height = Math.round(im.height * r);
    cropped.getContext("2d").drawImage(im, 0, 0, cropped.width, cropped.height);
    im.close();

    $("#preview").innerHTML = pic(draft);
    const original = $("#desc").value;
    const guesses = await recognize(cropped).catch(() => []);
    if (version !== photoVersion || $("#desc").value !== original) return;
    if (!original && guesses.length) {
      $("#desc").value = guesses[0];
      detect(guesses[0]);
    }
    suggest(
      guesses,
      guesses.length
        ? "Photo estimates · check color and type"
        : "No clear match. Type a description.",
    );
  } catch {
    suggest([], "Try a JPEG or PNG image.");
  } finally {
    if (version === photoVersion) saveButton.disabled = false;
  }
}
async function commit(again = false) {
  if (modal.querySelector("button.primary").disabled) return;
  let name = $("#desc")
    .value.trim()
    .replace(/abercrombiee\b/gi, "Abercrombie");
  if (!name) return alert("Enter a description");
  if ((!draft.photo || draft.sample) && draft.img == null) {
    const target = draft,
      v = photoVersion;
    const preview = await illustrate(name).catch(() => null);
    if (target !== draft || v !== photoVersion || !modal.open) return;
    draft.photo = preview;
    draft.sample = !!preview;
  }
  Object.assign(draft, {
    name,
    c: +$("#category").value,
    dirty: $("#dirty").checked,
    fav: $("#fav").checked,
    price: $("#price").value,
  });
  if (item(draft.id)) Object.assign(item(draft.id), draft);
  else d.items.unshift(draft);
  index = 0;
  save();
  if (again) edit();
}

function removeItem() {
  if (!confirm("Remove this item and its saved outfits?")) return;
  removePieces(new Set([draft.id]));
}
function removePieces(ids) {
  d.items = d.items.filter((x) => !ids.has(x.id));
  d.saved = d.saved.filter((a) => !a.some((id) => ids.has(id)));
  selection = null;
  save();
}
function record(a, i, log = false) {
  return (
    "<div class=record>" +
    a
      .map(
        (id) =>
          "<div class=mini>" +
          (item(id) ? pic(item(id)) : "Deleted") +
          "</div>",
      )
      .join("") +
    (log
      ? d.logs[i].date + btn("Undo", "d.logs.splice(" + i + ",1);save()")
      : btn("Wear this", "wear(d.saved[" + i + "])") +
        btn("Remove", "d.saved.splice(" + i + ",1);save()")) +
    "</div>"
  );
}
function outfits() {
  return (
    "<div class=row><h1>Saved outfits</h1>" +
    btn("＋ Build outfit", "build()", "primary") +
    "</div>" +
    (d.saved.map((a, i) => record(a, i)).join("") ||
      "<p>Save a look from Today or build your own.</p>") +
    "<h2>Wear history</h2>" +
    (d.logs.map((l, i) => record(l.ids, i, true)).join("") ||
      "<p>Choose Wear this to record a look.</p>")
  );
}
function build() {
  pop(
    "Build an outfit",
    cats
      .map(
        (c, i) =>
          "<label>" +
          c +
          '<select><option value="">Skip</option>' +
          d.items
            .filter((x) => x.c === i && !x.dirty)
            .map(
              (x) => "<option value=" + x.id + ">" + esc(x.name) + "</option>",
            )
            .join("") +
          "</select></label>",
      )
      .join("") + btn("Save outfit", "custom()", "primary"),
  );
}
function custom() {
  let a = Array.from(modal.querySelectorAll("select"), (x) => +x.value).filter(
    Boolean,
  );
  if (!a.length) return alert("Choose a piece");
  d.saved.push(a);
  save();
}
function insights() {
  let ranked = [...d.items].sort((a, b) => count(b.id) - count(a.id));
  let idle = ranked.filter(
    (x) =>
      Date.now() -
        Math.max(
          x.keep || 0,
          d.logs.find((l) => l.ids.includes(x.id))?.time || x.added,
        ) >
        90 * 86400000 &&
      eligible(x) &&
      !(x.c === 0 && d.temp >= 65),
  );
  return (
    "<h1>Wardrobe insights</h1><p>" +
    ranked.filter((x) => count(x.id)).length +
    " of " +
    ranked.length +
    " pieces worn · $" +
    ranked.reduce((s, x) => s + (+x.price || 0), 0).toFixed(2) +
    " in recorded purchases</p><h2>Time to reconsider?</h2><p>Pieces unused for 90 days in the current season</p>" +
    (idle
      .map(
        (x) =>
          "<div class=record>" +
          esc(x.name) +
          btn("Style again", "go(0);locks=[" + x.id + "];render()") +
          btn("Keep", "item(" + x.id + ").keep=Date.now();save()") +
          btn("Sell", "sell(" + x.id + ")") +
          "</div>",
      )
      .join("") || "<p>Nothing due for review yet.</p>") +
    "<h2>Most worn</h2>" +
    ranked
      .map(
        (x) =>
          "<div class=record><div class=mini>" +
          pic(x) +
          "</div>" +
          esc(x.name) +
          " · " +
          count(x.id) +
          " wears " +
          (x.price && count(x.id)
            ? " · $" + (x.price / count(x.id)).toFixed(2) + " per wear"
            : "") +
          "</div>",
      )
      .join("")
  );
}
function sell(id) {
  pop(
    "Resale draft",
    '<textarea rows=7 style="width:100%">' +
      esc(item(id).name) +
      "\nSize — \nCondition — \nAsking price — </textarea>" +
      btn(
        "Copy listing",
        "navigator.clipboard.writeText($('textarea').value).then(()=>modal.close())",
      ),
  );
}
function weather() {
  pop(
    "Local weather",
    `<label>City<input id=city value="${esc(d.city)}"></label>${btn("Find forecast", "forecast($('#city').value)", "primary")}<p id=status></p><label>Or set temperature manually (°F)<input type=number id=temp value="${d.temp}"></label>${btn("Use temperature", "if($('#temp').value)applyWeather(+$('#temp').value)")}`,
  );
}
function applyWeather(temp, city = "", forecast = "", rain = 0) {
  Object.assign(d, { temp, city, forecast, rain });
  index = 0;
  save();
}
async function forecast(city, auto = false) {
  if (!city) return;
  if (!auto) $("#status").textContent = "Checking forecast…";
  let target = d;
  try {
    const {
      results: [place],
    } = await (
      await fetch(
        "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
          encodeURIComponent(city),
      )
    ).json();
    let { current, daily } = await (
      await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&temperature_unit=fahrenheit&current=apparent_temperature&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto`,
      )
    ).json();
    if (target !== d || (auto && modal.open)) return;
    d.coords = [place.latitude, place.longitude];
    applyWeather(
      Math.round(current.apparent_temperature),
      place.name,
      "Feels like · H " +
        Math.round(daily.temperature_2m_max[0]) +
        "° L " +
        Math.round(daily.temperature_2m_min[0]) +
        "° · " +
        daily.precipitation_probability_max[0] +
        "% rain",
      daily.precipitation_probability_max[0],
    );
  } catch {
    if (auto) {
      d.forecast = "Cached · refresh failed";
      render();
    } else if ($("#status"))
      $("#status").textContent =
        "Weather unavailable. Try another city or set a temperature.";
  }
}
api("me")
  .then((r) => {
    if (r) {
      user = r.name;
      d = r.data ? JSON.parse(r.data) : fresh();
    }
    render();
    if (d.city) forecast(d.city, true);
  })
  .catch(() => {
    render();
    notice("Offline demo");
  });

async function morningSettings() {
  if (!user)
    return pop(
      "Morning notifications",
      "<p>Sign in or create a personal closet to schedule daily outfit reminders.</p>" +
        btn("Account", "account()"),
    );
  if (!window.PushManager || !window.Notification || !navigator.serviceWorker)
    return pop(
      "Morning notifications",
      "<p>Use a supported browser over HTTPS. On iPhone or iPad, add this site to your Home Screen and launch it there.</p>",
    );
  pop("Morning notifications", "<p>Checking this device…</p>");
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const old = await reg.pushManager.getSubscription();
    const settings = await api("morning", { data: old?.endpoint });
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!modal.open) return;
    pop(
      "Morning notifications",
      `<p>${settings.time ? "On · " + esc(settings.time) + " " + esc(settings.zone) : "Off on this device"}</p><label>Daily time · ${esc(zone)}<input type=time id=when value="${esc(settings.time || "07:30")}"></label>
 <p>Your first name, weather when available and outfit ideas may appear on your lock screen. Set your city on Today for live weather.</p>
 <div class=actions><button class=primary id=enable>${settings.time ? "Update time" : "Enable reminders"}</button><button id=disable ${old ? "" : "hidden"}>Turn off</button></div><p id=pushStatus role=status></p>`,
    );
    const status = $("#pushStatus");
    $("#enable").onclick = async () => {
      const time = $("#when").value;
      if (!time) return;
      try {
        if ((await Notification.requestPermission()) !== "granted")
          throw Error("Allow notifications in your browser settings first.");
        const sub =
          old ||
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: settings.key,
          }));
        await api("subscribe", { data: { sub, time, zone } });
        modal.close();
        notice("Daily reminder set for " + time);
      } catch (e) {
        status.textContent = e.message;
      }
    };
    $("#disable").onclick = async () => {
      try {
        await api("unsubscribe", { data: old.endpoint });
        await old.unsubscribe();
        modal.close();
        notice("Reminders off");
      } catch (e) {
        status.textContent = e.message;
      }
    };
  } catch (e) {
    pop("Morning notifications", "<p>" + esc(e.message) + "</p>");
  }
}
