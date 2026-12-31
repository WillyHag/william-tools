import { gzipSync } from "node:zlib";
const origins = [
  process.env.BASELINE_ORIGIN || "http://localhost:3181",
  process.env.CURRENT_ORIGIN || "http://localhost:3180",
];
for (const origin of origins) {
  if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname)) {
    throw Error("Bare lokale bygg kan måles.");
  }
}
for (const route of ["/spill", "/spill/arkade", "/spill/numerix", "/spill/min-profil", "/"]) {
  const measurements = [];
  for (const origin of origins) {
    const response = await fetch(origin + route);
    if (!response.ok) throw Error(response.status + " " + route);
    const html = await response.text();
    const js = [...new Set([...html.matchAll(/<script[^>]+src="([^"]+\.js[^"]*)"/g)].map(m=>m[1].replaceAll("&amp;","&")))];
    const css = [...new Set([...html.matchAll(/<link[^>]+href="([^"]+\.css[^"]*)"/g)].map(m=>m[1].replaceAll("&amp;","&")))];
    const size = async urls => (await Promise.all(urls.map(async url => {
      const res = await fetch(new URL(url, origin));
      if (!res.ok) throw Error(res.status + " " + url);
      return gzipSync(Buffer.from(await res.arrayBuffer())).length;
    }))).reduce((a,b)=>a+b,0);
    measurements.push({ js:await size(js), css:await size(css), scripts:js.length, styles:css.length });
  }
  console.log(route, JSON.stringify(measurements));
}
