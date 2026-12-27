const fs = require("node:fs");
const path = require("node:path");

// Google Fonts가 확장자 없는 주소를 반환해도 빌드가 실패하지 않도록 보정합니다.
// https://github.com/vercel/next.js/issues/99114
const loaderPath = path.join(
  __dirname,
  "..",
  "node_modules",
  "next",
  "dist",
  "compiled",
  "@next",
  "font",
  "dist",
  "google",
  "loader.js",
);

const marker = "/* carebase: extensionless google font urls */";
const original = String.raw`const ext = /\.(woff|woff2|eot|ttf|otf)$/.exec(googleFontFileUrl)[1];`;
const replacement = `${marker}
            const extMatch = /\\.(woff|woff2|eot|ttf|otf)$/.exec(googleFontFileUrl);
            const fontSignature = Buffer.isBuffer(fontFileBuffer)
                ? fontFileBuffer.subarray(0, 4).toString("latin1")
                : "";
            const ext = extMatch
                ? extMatch[1]
                : fontSignature === "wOFF" ? "woff"
                : fontSignature === "OTTO" ? "otf"
                : fontSignature === "\\u0000\\u0001\\u0000\\u0000" || fontSignature === "true" ? "ttf"
                : "woff2";`;

if (!fs.existsSync(loaderPath)) {
  console.warn("[patch-next-font] Next.js font loader not found; skipping.");
} else {
  const source = fs.readFileSync(loaderPath, "utf8");
  if (source.includes(marker)) {
    console.log("[patch-next-font] Already applied.");
  } else if (source.includes(original)) {
    fs.writeFileSync(loaderPath, source.replace(original, () => replacement));
    console.log("[patch-next-font] Applied support for extensionless Google Font URLs.");
  } else {
    console.warn("[patch-next-font] Font loader differs from the expected version; skipping.");
  }
}
