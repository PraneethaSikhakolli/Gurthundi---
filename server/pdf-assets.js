import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/pdf", { recursive: true });
for (const name of ["pdf", "pdf.worker"])
  copyFileSync(
    `node_modules/pdfjs-dist/build/${name}.min.mjs`,
    `public/pdf/${name}.js`,
  );
copyFileSync("node_modules/pdfjs-dist/LICENSE", "public/pdf/LICENSE");
