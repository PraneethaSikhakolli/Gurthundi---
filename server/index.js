import http from "node:http";
import { readFileSync } from "node:fs";
import { api, key, assert } from "./sarvam.js";

const files = new Set([
  "/index.html",
  "/js/app.js",
  "/js/input.js",
  "/js/book.js",
  "/js/book-art.js",
  "/book.css",
  "/reading.css",
  "/js/reading.js",
  "/js/bodyville.js",
  "/js/i18n.js",
  "/js/messages.js",
  "/js/story.js",
  "/js/study.js",
  "/js/examples.js",
  "/js/scenes.js",
  "/story.css",
  "/js/core.js",
  "/js/samples.js",
  "/js/audio.js",
  "/js/icons.js",
  "/style.css",
  "/assets/book.jpg",
  "/assets/icon.svg",
]);
const hits = new Map();
http
  .createServer(async (req, res) => {
    const send = (data, status = 200) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(data));
    };
    try {
      const url = req.url.split("?")[0];
      const f = url === "/" ? "/index.html" : url;
      if (files.has(f)) {
        res.setHeader(
          "Content-Type",
          {
            js: "text/javascript",
            css: "text/css",
            html: "text/html",
            jpg: "image/jpeg",
            svg: "image/svg+xml",
          }[f.split(".")[1]],
        );
        return res.end(readFileSync("public" + f));
      }
      if (url === "/api/status") return send({ live: !!key() });
      assert(
        req.method === "POST" &&
          req.headers["content-type"] === "application/json" &&
          (!req.headers.origin ||
            new URL(req.headers.origin).host === req.headers.host),
      );
      const ip = req.socket.remoteAddress,
        now = Date.now();
      const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
      assert(recent.length < 35, "Take a minute and try again.");
      hits.set(ip, [...recent, now]);
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        assert(body.length < 6000000, "File too large. Try a smaller photo.");
      }
      send(await api(url.slice(5), JSON.parse(body)));
    } catch (e) {
      send(
        {
          error:
            e.name === "Error"
              ? e.message
              : "Request failed. Check your connection and try again.",
        },
        400,
      );
    }
  })
  .listen(process.env.PORT || 4173, process.env.HOST || "127.0.0.1");
