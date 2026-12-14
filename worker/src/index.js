// commits.exe views counter.
//
// GET /<login>.svg  counts one view of <login>'s profile, then serves the card that the
// daily Action committed to <login>/<login> (commits-exe/card.svg, or ?path=<file.svg>), with the views written next to the eye of
// Horus: today (d), last 7 days (w), this month (m), this year (y) and lifetime (t).
// Days are UTC. One Durable Object per login keeps a row per day and a lifetime total.
//
// GitHub shows README images through its camo proxy, which asks again on every page
// view only if the answer says it must not be cached, hence the no-store headers.
import { DurableObject } from "cloudflare:workers";

const MARK = "<!--commits-exe:views-->";
const CARD_URL = "https://raw.githubusercontent.com/{login}/{login}/HEAD/{path}";
const CARD_PATH = /^(?!.*\.\.)[A-Za-z0-9._\/-]{1,200}\.svg$/;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
const KEEP_DAYS = 400;
const NO_STORE = {
  "cache-control": "no-cache, no-store, must-revalidate, max-age=0",
  expires: "0",
  pragma: "no-cache",
};

const day = (d) => d.toISOString().slice(0, 10);

export class Views extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, n INTEGER NOT NULL);
                   CREATE TABLE IF NOT EXISTS total (id INTEGER PRIMARY KEY CHECK (id = 0), n INTEGER NOT NULL);`);
  }

  // Adds one view (unless count is false) and returns the five totals.
  hit(count = true) {
    const now = new Date();
    const today = day(now);
    if (count) {
      this.sql.exec("INSERT INTO days (day, n) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1", today);
      this.sql.exec("INSERT INTO total (id, n) VALUES (0, 1) ON CONFLICT (id) DO UPDATE SET n = n + 1");
      this.sql.exec("DELETE FROM days WHERE day < ?", day(new Date(now - KEEP_DAYS * 864e5)));
    }
    const since = (from) => this.sql.exec("SELECT COALESCE(SUM(n), 0) AS s FROM days WHERE day >= ?", from).one().s;
    const t = this.sql.exec("SELECT n FROM total").toArray()[0]?.n ?? 0;
    return {
      d: since(today),
      w: since(day(new Date(now - 6 * 864e5))),
      m: since(today.slice(0, 8) + "01"),
      y: since(today.slice(0, 5) + "01-01"),
      t,
    };
  }
}

function fmt(n) {
  if (n < 100_000) return n.toLocaleString("en-US");
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n).toLowerCase();
}

function viewsText(v) {
  const sep = `<tspan style="font:9px ${MONO};fill:#3d444d"> · </tspan>`;
  return ["d", "w", "m", "y", "t"]
    .map((k) => `<tspan>${fmt(v[k])}</tspan><tspan style="fill:#39d353">${k}</tspan>`)
    .join(sep);
}

function svg(body, status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "image/svg+xml; charset=utf-8", ...NO_STORE },
  });
}

const notFound = (msg) =>
  svg(`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="40" viewBox="0 0 420 40">` +
      `<rect width="420" height="40" rx="8" fill="#0b0f14"/>` +
      `<text x="16" y="25" style="font:12px ${MONO};fill:#8b949e">commits.exe: ${msg}</text></svg>`, 404);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/+|\/+$/g, "");
    if (!path) return Response.redirect("https://github.com/collasanta/commits-exe", 302);

    const login = path.replace(/\.svg$/, "");
    if (!LOGIN.test(login)) return notFound("not a GitHub login");
    if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405 });

    const cardPath = url.searchParams.get("path") || "commits-exe/card.svg";
    if (!CARD_PATH.test(cardPath)) return notFound("bad card path");

    // The card the daily Action drew. Cached here for 5 minutes, it changes once a day.
    const card = await fetch((env.CARD_URL || CARD_URL).replaceAll("{login}", login).replaceAll("{path}", cardPath), {
      cf: { cacheTtl: 300, cacheEverything: true },
    });
    if (!card.ok) return notFound(`no card for @${login} yet`);
    const text = await card.text();

    const stub = env.VIEWS.get(env.VIEWS.idFromName(login.toLowerCase()));
    const views = await stub.hit(req.method === "GET" && url.searchParams.get("count") !== "0");
    return svg(text.replace(MARK, viewsText(views)));
  },
};
