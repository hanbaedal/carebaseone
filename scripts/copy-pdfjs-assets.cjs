const fs = require("node:fs");
const path = require("node:path");

const srcRoot = path.join(__dirname, "..", "node_modules", "pdfjs-dist");
const destRoot = path.join(__dirname, "..", "public", "pdfjs");

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const target = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(source, target);
    else fs.copyFileSync(source, target);
  }
}

if (!fs.existsSync(srcRoot)) {
  console.warn("[CAREBASE pdfjs] pdfjs-dist is not installed");
  process.exit(0);
}

fs.mkdirSync(destRoot, { recursive: true });
fs.copyFileSync(
  path.join(srcRoot, "build", "pdf.worker.min.mjs"),
  path.join(destRoot, "pdf.worker.min.mjs"),
);
copyDir(path.join(srcRoot, "cmaps"), path.join(destRoot, "cmaps"));
copyDir(path.join(srcRoot, "standard_fonts"), path.join(destRoot, "standard_fonts"));
