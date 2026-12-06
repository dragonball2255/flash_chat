const fs = require("fs");
const html = fs.readFileSync("index.html", "utf8");
const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
const set = new Set(ids);
const parts = html.split("<script>");
const js = parts.slice(1).join("<script>");
const refs = [...new Set([...js.matchAll(/\$\(["']#([A-Za-z0-9_-]+)/g)].map((m) => m[1]))];
const missing = refs.filter((id) => !set.has(id));
console.log("html ids", ids.length);
console.log("js #refs", refs.length);
console.log("missing", missing);
console.log("external", html.match(/<script[^>]*src="([^"]+)"/g));
const links = [...html.matchAll(/<(?:link)[^>]*href="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((u) => !u.startsWith("data:") && !u.startsWith("http"));
console.log("local links", links);
const start = html.indexOf("<script>\n");
const end = html.lastIndexOf("</script>");
fs.writeFileSync("_app.js", html.slice(start + 8, end));
