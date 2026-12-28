import http from "node:http";
import { readFileSync } from "node:fs";
import { route } from "./route.js";

const files = new Set([
  "/index.html",
  "/pdf/pdf.js",
  "/pdf/unzip.js",
  "/pdf/pdf.worker.js",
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
      if (
        files.has(f) ||
        /^\/(?:domain|storage|ui)\/[a-z-]+\.(?:css|js)$/.test(f)
      ) {
        res.setHeader(
          "Content-Type",
          {
            js: "text/javascript",
            css: "text/css",
            html: "text/html",
            jpg: "image/jpeg",
            svg: "image/svg+xml",
          }[f.split(".").at(-1)],
        );
        return res.end(readFileSync("public" + f));
      }
      let raw = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 6000000) throw Error();
      }
      req.body = raw ? JSON.parse(raw) : {};
      const { body, status } = await route(req, true);
      res.setHeader("X-Request-ID", body.requestId);
      send(body, status);
    } catch {
      send(
        {
          code: "INVALID_INPUT",
          error: "Check the file size or request format.",
          requestId: crypto.randomUUID(),
        },
        400,
      );
    }
  })
  .listen(process.env.PORT || 4173, process.env.HOST || "127.0.0.1");
