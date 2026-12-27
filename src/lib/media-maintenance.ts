type MaintenanceState = {
  running?: Promise<void>;
  mirrors?: Promise<void>;
  timer?: ReturnType<typeof setInterval>;
  lastRun: number;
  initialized: boolean;
};

const g = globalThis as typeof globalThis & { carebaseMediaMaintenance?: MaintenanceState };
const state: MaintenanceState = (g.carebaseMediaMaintenance ??= {
  lastRun: 0,
  initialized: false,
});

const INTERVAL_MS = 10 * 60 * 1000;
const RETRY_MS = 60 * 1000;

async function runMaintenance() {
  const { ensureMediaReady } = await import("@/lib/seed-media");
  const { backfillCmsMediaChannels } = await import("@/lib/cms-gallery-seed");
  const {
    repairGalleryImageMime,
    repairGalleryPublicChannels,
    repairGalleryDiskMirrors,
  } = await import("@/lib/media-crud");
  const {
    ensureProductLineGalleryFromCatalog,
    backfillProductLineCategoryFromCatalog,
  } = await import("@/lib/product-line-gallery-migrate");
  const { repairProductLineChannelsShape } = await import("@/lib/gallery-product-line-limit");
  const { PRODUCT_LINE_CATEGORIES } = await import("@/lib/product-categories");

  await ensureMediaReady();
  await repairGalleryImageMime();
  await backfillCmsMediaChannels();
  await repairGalleryPublicChannels();
  await ensureProductLineGalleryFromCatalog();
  for (const category of PRODUCT_LINE_CATEGORIES) {
    await backfillProductLineCategoryFromCatalog(category);
  }
  await repairProductLineChannelsShape();

  const { scheduleMediaPrebuild } = await import("@/lib/media-prebuild");
  scheduleMediaPrebuild();

  if (!state.mirrors) {
    state.mirrors = repairGalleryDiskMirrors()
      .catch((err) => {
        console.warn("[CAREBASE media mirror]", err instanceof Error ? err.message : err);
      })
      .finally(() => {
        state.mirrors = undefined;
      });
  }
}

/** 서버 시작 시 및 주기적으로 백그라운드에서 미디어 데이터를 보정합니다. */
export function startMediaMaintenance(): Promise<void> {
  if (!process.env.MONGODB_URI) return Promise.resolve();

  if (!state.timer) {
    state.timer = setInterval(() => {
      if (!state.running) {
        state.lastRun = 0;
        void startMediaMaintenance();
      }
    }, INTERVAL_MS);
    state.timer.unref?.();
  }

  if (state.running) return state.running;

  const interval = state.initialized ? INTERVAL_MS : RETRY_MS;
  if (state.lastRun && Date.now() - state.lastRun < interval) {
    return Promise.resolve();
  }

  state.lastRun = Date.now();
  state.running = runMaintenance()
    .then(() => {
      state.initialized = true;
    })
    .catch((err) => {
      state.initialized = false;
      state.lastRun = Date.now();
      console.warn("[CAREBASE media maintenance]", err instanceof Error ? err.message : err);
    })
    .finally(() => {
      state.running = undefined;
    });
  return state.running;
}

/** 페이지 요청은 보정 작업을 기다리지 않고 DB에서 바로 읽습니다. */
export async function readGalleryMedia(category?: import("@/lib/db").MediaCategory) {
  const initial = !state.initialized ? startMediaMaintenance() : null;
  if (!initial) void startMediaMaintenance();
  const { media } = await import("@/lib/db");
  const col = await media();
  const read = () =>
    col
      .find(category ? { category } : {})
      .sort({ createdAt: -1 })
      .toArray();
  const docs = await read();
  // 최초 설치로 데이터가 비어 있는 경우에만 초기 시드를 기다립니다.
  if (initial && docs.length === 0 && (await col.estimatedDocumentCount()) === 0) {
    await initial;
    return read();
  }
  return docs;
}
