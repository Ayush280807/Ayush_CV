#!/usr/bin/env node
/* Local preview server: static files from the project root with the same
   security headers as vercel.json. Binds to 127.0.0.1 only. No dependencies.
   Usage: node tools/serve.js [port] */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.argv[2]) || 5180;
const HOST = "127.0.0.1";
const config = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
const PRIVATE = [/^\/\.git/, /^\/private\//, /^\/tools\//, /^\/\.env/, /^\/\.vercel/];

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

function toRegex(source) {
  return new RegExp("^" + source + "$");
}

function headersFor(urlPath) {
  const out = {};
  for (const rule of config.headers || []) {
    if (toRegex(rule.source).test(urlPath)) {
      for (const h of rule.headers) out[h.key] = h.value;
    }
  }
  // HSTS and upgrade-insecure-requests only make sense over HTTPS; drop them locally.
  delete out["Strict-Transport-Security"];
  if (out["Content-Security-Policy"]) {
    out["Content-Security-Policy"] = out["Content-Security-Policy"].replace(/;\s*upgrade-insecure-requests/, "");
  }
  return out;
}

function send(res, status, body, headers) {
  res.writeHead(status, headers);
  res.end(body);
}

http.createServer((req, res) => {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return send(res, 400, "Bad request", { "Content-Type": "text/plain" });
  }

  for (const r of config.rewrites || []) if (r.source === urlPath) urlPath = r.destination;

  if (PRIVATE.some((re) => re.test(urlPath))) {
    return send(res, 404, "Not found", { "Content-Type": "text/plain" });
  }

  const ext = path.extname(urlPath);
  if (config.trailingSlash && !ext && !urlPath.endsWith("/")) {
    return send(res, 308, "", { Location: urlPath + "/" });
  }

  let file = path.join(ROOT, urlPath);
  if (!file.startsWith(ROOT)) return send(res, 403, "Forbidden", { "Content-Type": "text/plain" });
  if (urlPath.endsWith("/")) file = path.join(file, "index.html");

  fs.readFile(file, (err, data) => {
    const base = headersFor(urlPath);
    if (err) {
      const notFound = path.join(ROOT, "404.html");
      const body = fs.existsSync(notFound) ? fs.readFileSync(notFound) : "Not found";
      return send(res, 404, body, { ...headersFor("/404.html"), "Content-Type": TYPES[".html"] });
    }
    send(res, 200, req.method === "HEAD" ? "" : data, {
      ...base,
      "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
  });
}).listen(PORT, HOST, () => {
  console.log(`Serving ${ROOT} at http://${HOST}:${PORT}/`);
});
