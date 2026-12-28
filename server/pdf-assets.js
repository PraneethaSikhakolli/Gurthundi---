import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/pdf", { recursive: true });
for (const name of ["pdf", "pdf.worker"])
  copyFileSync(
    `node_modules/pdfjs-dist/build/${name}.min.mjs`,
    `public/pdf/${name}.js`,
  );
copyFileSync("node_modules/pdfjs-dist/LICENSE", "public/pdf/LICENSE");
copyFileSync("node_modules/fflate/esm/browser.js", "public/pdf/unzip.js");
copyFileSync("node_modules/fflate/LICENSE", "public/pdf/fflate-LICENSE");
