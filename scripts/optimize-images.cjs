const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const publicDir = path.join(root, "public");
const outDir = path.join(publicDir, "optimized");
const manifestPath = path.join(root, "src", "data", "optimized-images.json");

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(jpe?g|png|webp)$/i.test(entry.name) ? [full] : [];
  });
}

async function main() {
  let sharp;
  try {
    sharp = require("sharp");
  } catch (err) {
    if (fs.existsSync(manifestPath)) {
      console.warn("[optimize-images] sharp unavailable; using existing optimized images.");
      return;
    }
    throw err;
  }

  fs.mkdirSync(outDir, { recursive: true });
  const files = walk(path.join(publicDir, "images"));
  const logo = path.join(publicDir, "logo.png");
  if (fs.existsSync(logo)) files.push(logo);

  const manifest = {};
  const keep = new Set();
  let before = 0;
  let after = 0;

  for (const file of files.sort()) {
    const input = fs.readFileSync(file);
    const url = "/" + path.relative(publicDir, file).split(path.sep).join("/");
    const isLogo = file === logo;
    const hash = crypto.createHash("sha256").update(input).update(url).update(isLogo ? "logo-480-q88-v1" : "800-1200-h1.25-q76-v1").digest("hex").slice(0, 16);
    const variants = {};
    for (const [name, width] of Object.entries(isLogo ? { thumb: 480, display: 480 } : { thumb: 800, display: 1200 })) {
      const filename = `${hash}-${width}.webp`;
      const target = path.join(outDir, filename);
      if (!fs.existsSync(target)) {
        const output = await sharp(input)
          .rotate()
          .resize({ width, height: isLogo ? 480 : Math.round(width * 1.25), fit: "inside", withoutEnlargement: true })
          .webp({ quality: isLogo ? 88 : 76, effort: 4 })
          .toBuffer();
        fs.writeFileSync(target, output);
      }
      keep.add(filename);
      variants[name] = `/optimized/${filename}`;
    }
    manifest[url] = variants;
    before += input.length;
    after += fs.statSync(path.join(publicDir, variants.display)).size;
  }

  for (const name of fs.readdirSync(outDir)) {
    if (/^[a-f0-9]{16}-\d+\.webp$/.test(name) && !keep.has(name)) {
      fs.unlinkSync(path.join(outDir, name));
    }
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[optimize-images] ${files.length} images: ${Math.round(before / 1024)}KB -> ${Math.round(after / 1024)}KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
