/* eslint-disable @typescript-eslint/no-require-imports -- Isolated CI diagnostics. */
const { chromium } = require("playwright");
const origin = process.env.TEST_ORIGIN;
const id = "G-6EHBLB7KW4";
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    await Promise.all(["standard", "update", "delayed"].map(async mode => {
      const ctx = await browser.newContext({ serviceWorkers: "block" });
      const hits = [];
      await ctx.route("**/*", async route => {
        const req = route.request(), u = new URL(req.url());
        if (u.origin === origin) return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Test</title>" });
        if (u.origin === "https://www.googletagmanager.com" && u.pathname === "/gtag/js") return route.continue();
        if (u.pathname.endsWith("/collect")) {
          const body = req.postData() || "";
          hits.push({ query: [...u.searchParams].filter(([k]) => ["en","dl","_ss","_fv"].includes(k)),
            bodyEvents: body.split(/\r?\n/).map(s => new URLSearchParams(s).get("en")).filter(Boolean) });
          return route.fulfill({ status: 204, body: "" });
        }
        return route.abort();
      });
      const page = await ctx.newPage();
      await page.goto(origin + "/diagnostic");
      await page.evaluate(({ id, mode }) => {
        window.dataLayer = [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("set", { page_location: location.origin + "/min-okonomi", page_title: "/min-okonomi" });
        window.gtag("js", new Date());
        window.gtag("config", id, { send_page_view: false, ...(mode === "update" ? { update: true } : {}),
          page_location: location.origin + "/min-okonomi", page_title: "/min-okonomi" });
        const s = document.createElement("script");
        s.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
        s.onload = () => { window.__loaded = true; };
        document.head.appendChild(s);
      }, { id, mode });
      await page.waitForFunction(() => window.__loaded, { timeout: 20000 });
      await page.waitForTimeout(6000);
      const before = hits.slice();
      await page.evaluate(() => window.gtag("event", "page_view", {
        page_location: location.origin + "/min-okonomi", page_title: "/min-okonomi"
      }));
      await page.waitForTimeout(6000);
      console.log("TAG_DIAGNOSTIC", JSON.stringify({ mode, before, after: hits.slice(before.length) }));
      await ctx.close();
    }));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
