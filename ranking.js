globalThis.rankCloset = function (d, cats, locks = []) {
  function eligible(x) {
    return (
      !x.dirty &&
      !(d.temp < 65 && /shorts|sandals|tank/i.test(x.name)) &&
      !(d.temp >= 74 && /sweater|sweatshirt|hoodie|coat|boots/i.test(x.name)) &&
      !(d.temp >= 55 && /wool overcoat/i.test(x.name))
    );
  }
  const count = (id) => d.logs.filter((l) => l.ids.includes(id)).length;
  let looks;
  let groups = (d.temp < 65 ? [0, 2, 3, 1] : [1, 2, 3]).map((c) =>
    d.items.filter((x) => x.c === c && eligible(x)),
  );
  let missing = groups
    .map((g, i) =>
      g.length ? "" : cats[(d.temp < 65 ? [0, 2, 3, 1] : [1, 2, 3])[i]],
    )
    .filter(Boolean);
  locks = locks.filter((id) => groups.some((g) => g.some((x) => x.id === id)));
  let combinations = [[]];
  for (let g of groups) {
    let pin = g.find((x) => locks.includes(x.id));
    combinations = combinations.flatMap((a) =>
      (pin ? [pin] : g.slice(0, 16)).map((x) => a.concat(x)),
    );
  }
  const preference = {
    Work: /oxford|loafer|trouser|chino/i,
    Sport: /runner|hoodie|shorts/i,
    Casual: /jean|tee|court|chore/i,
  }[d.style];
  const affinity = {};
  for (const [key, v] of Object.entries(d.votes || {}))
    for (const id of key.split(","))
      affinity[id] = Math.max(-2, Math.min(2, (affinity[id] || 0) + v * 0.35));
  looks = combinations
    .map((a) => ({
      ids: a.map((x) => x.id),
      score:
        (d.votes?.[a.map((x) => x.id).join()] || 0) * 12 +
        a.reduce(
          (s, x) =>
            s +
            (affinity[x.id] || 0) +
            (preference.test(x.name) ? 3 : 0) +
            (x.fav ? 2 : 0) -
            Math.min(4, count(x.id)) +
            (d.temp < 45 && /wool|sweater|boots/i.test(x.name) ? 5 : 0),
          0,
        ),
    }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.ids);
  return { looks, locks, missing: missing.join(", ") };
};
