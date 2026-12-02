const { execSync } = require("node:child_process");

/** Render postinstall — 빌드는 buildCommand의 `npm run build`만 사용 (중복 빌드 시 OOM·502 방지) */
if (process.env.RENDER !== "true") {
  process.exit(0);
}

if (process.env.MONGODB_URI) {
  try {
    execSync("node scripts/clear-home-footer-text.cjs", { stdio: "inherit" });
  } catch (err) {
    console.warn("[render-build] footer text cleanup skipped:", err?.message ?? err);
  }
}