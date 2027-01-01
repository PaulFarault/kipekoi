/**
 * Makes the extension in dist/, readable: Mozilla reviews it.
 * With --watch, again at each change of the code; run it again after changing another file.
 */
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { type BuildOptions, context } from "esbuild";
import { CARDS, type Card, iconOf, paintedIcon } from "../src/ui/look.ts";

const PAGES = ["review", "settings", "popup"];
/** pdf.js is used as published, so that Mozilla recognises it. */
const PDFJS_FILES = ["build/pdf.min.mjs", "build/pdf.worker.min.mjs"];
const ICON_SIZES = [16, 32, 48, 64, 128];

const common: BuildOptions = {
  bundle: true,
  outdir: "dist",
  target: "firefox142",
  charset: "utf8",
  jsx: "automatic",
  jsxImportSource: "preact",
  loader: { ".shadow.css": "text" },
  legalComments: "inline",
  logLevel: "info",
};

const builds: BuildOptions[] = [
  {
    ...common,
    format: "iife",
    entryPoints: { background: "src/background/index.ts", content: "src/content/index.ts" },
  },
  {
    ...common,
    format: "esm",
    entryPoints: Object.fromEntries(PAGES.map((page) => [page, `src/${page}/index.tsx`])),
    plugins: [
      {
        name: "pdfjs",
        setup: ({ onResolve }) =>
          onResolve({ filter: /^pdfjs-dist$/ }, () => ({
            path: "./pdfjs/pdf.min.mjs",
            external: true,
          })),
      },
    ],
  },
  { ...common, entryPoints: PAGES.map((page) => ({ in: `src/${page}/${page}.css`, out: page })) },
];

await rm("dist", { recursive: true, force: true });
await mkdir("dist/pdfjs", { recursive: true });
const contexts = await Promise.all(builds.map((options) => context(options)));
await Promise.all(contexts.map((build) => build.rebuild()));
await Promise.all([
  cp("src/manifest.json", "dist/manifest.json"),
  ...ICON_SIZES.map((size) => cp(`src/icon-${size}.png`, `dist/icon-${size}.png`)),
  ...PDFJS_FILES.map((file) =>
    cp(`node_modules/pdfjs-dist/${file}`, `dist/pdfjs/${file.split("/").at(-1)}`),
  ),
  ...Object.keys(CARDS).map((card) => writeIcon(card as Card)),
  cp("LICENSE", "dist/licenses/kipekoi.txt"),
  cp("node_modules/preact/LICENSE", "dist/licenses/preact.txt"),
  cp("node_modules/pdfjs-dist/LICENSE", "dist/licenses/pdfjs.txt"),
  ...PAGES.map(writePage),
]);
if (process.argv.includes("--watch")) await Promise.all(contexts.map((build) => build.watch()));
else await Promise.all(contexts.map((build) => build.dispose()));

async function writeIcon(card: Card): Promise<void> {
  const svg = await readFile("src/icon.svg", "utf8");
  await writeFile(`dist/${iconOf(card)}`, paintedIcon(svg, card));
}

/** Firefox keeps the former styles after an update, unless their address changes. */
async function writePage(page: string): Promise<void> {
  const html = await readFile(`src/${page}/${page}.html`, "utf8");
  const css = await readFile(`dist/${page}.css`);
  const hash = createHash("sha256").update(css).digest("hex").slice(0, 8);
  await writeFile(`dist/${page}.html`, html.replace(`${page}.css`, `${page}.css?${hash}`));
}
