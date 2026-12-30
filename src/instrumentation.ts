export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.MONGODB_URI) {
    const { startMediaMaintenance } = await import("./lib/media-maintenance");
    const { repairLegacyMenuLabels } = await import("./lib/content");
    void startMediaMaintenance();
    void repairLegacyMenuLabels();
  }
}
