import { activity, ensureIndexes, pageviews, type PageViewDoc } from "@/lib/db";
import { mongoCreated, startOfKoreaToday } from "@/lib/korea-time";

export type RoleBucket = "guest" | "member" | "admin" | "supervisor";

export type RoleCounts = Record<RoleBucket, number>;

export type DailyRoleRow = {
  date: string;
  guest: number;
  member: number;
  admin: number;
  supervisor: number;
  total: number;
};

export type TopPageRow = {
  path: string;
  total: number;
  guest: number;
  member: number;
};

const EMPTY_COUNTS: RoleCounts = { guest: 0, member: 0, admin: 0, supervisor: 0 };

function normalizeKind(kind: string | undefined): RoleBucket {
  if (kind === "member") return "member";
  if (kind === "supervisor") return "supervisor";
  if (kind === "admin" || kind === "staff") return "admin";
  return "guest";
}

function reduceRoleRows(rows: { _id: string; count: number }[]): RoleCounts {
  const out: RoleCounts = { ...EMPTY_COUNTS };
  for (const row of rows) {
    out[normalizeKind(row._id)] += row.count;
  }
  return out;
}

export async function recordPageView(input: {
  path: string;
  locale: PageViewDoc["locale"];
  device: PageViewDoc["device"];
  kind: PageViewDoc["kind"];
}) {
  await ensureIndexes();
  await (await pageviews()).insertOne({ ...input, ...mongoCreated() });
}

export async function getDashboard(rawDays = 7) {
  await ensureIndexes();
  const days = rawDays === 30 || rawDays === 90 ? rawDays : 7;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const today = startOfKoreaToday();
  const views = await pageviews();
  const logs = await activity();

  const [
    todayByKind,
    periodByKind,
    totalByKind,
    byLocale,
    byDevice,
    topPagesRaw,
    dailyRaw,
    loginsToday,
    recent,
  ] = await Promise.all([
    views
      .aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: today } } },
        { $group: { _id: "$kind", count: { $sum: 1 } } },
      ])
      .toArray(),
    views
      .aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: "$kind", count: { $sum: 1 } } },
      ])
      .toArray(),
    views
      .aggregate<{ _id: string; count: number }>([
        { $group: { _id: "$kind", count: { $sum: 1 } } },
      ])
      .toArray(),
    views
      .aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: "$locale", count: { $sum: 1 } } },
      ])
      .toArray(),
    views
      .aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: "$device", count: { $sum: 1 } } },
      ])
      .toArray(),
    views
      .aggregate<{ _id: { path: string; kind: string }; count: number }>([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { path: "$path", kind: "$kind" }, count: { $sum: 1 } } },
      ])
      .toArray(),
    views
      .aggregate<{ _id: { date: string; kind: string }; count: number }>([
        { $match: { createdAt: { $gte: since } } },
        {
          $group: {
            _id: {
              date: {
                $dateToString: {
                  format: "%m-%d",
                  date: "$createdAt",
                  timezone: "Asia/Seoul",
                },
              },
              kind: "$kind",
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { "_id.date": 1 } },
      ])
      .toArray(),
    logs.countDocuments({ action: "login", createdAt: { $gte: today } }),
    logs.find({}).sort({ createdAt: -1 }).limit(30).toArray(),
  ]);

  const byRoleToday = reduceRoleRows(todayByKind);
  const byRolePeriod = reduceRoleRows(periodByKind);
  const byRoleTotal = reduceRoleRows(totalByKind);

  const dailyMap = new Map<string, DailyRoleRow>();
  for (const row of dailyRaw) {
    const date = row._id.date;
    const bucket = normalizeKind(row._id.kind);
    const entry = dailyMap.get(date) ?? {
      date,
      guest: 0,
      member: 0,
      admin: 0,
      supervisor: 0,
      total: 0,
    };
    entry[bucket] += row.count;
    entry.total += row.count;
    dailyMap.set(date, entry);
  }
  const daily = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));

  const pageMap = new Map<string, TopPageRow>();
  for (const row of topPagesRaw) {
    const p = row._id.path;
    const bucket = normalizeKind(row._id.kind);
    const entry = pageMap.get(p) ?? { path: p, total: 0, guest: 0, member: 0 };
    entry.total += row.count;
    if (bucket === "guest") entry.guest += row.count;
    if (bucket === "member") entry.member += row.count;
    pageMap.set(p, entry);
  }
  const topPages = Array.from(pageMap.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 10);

  return {
    days,
    byRoleToday,
    byRolePeriod,
    byRoleTotal,
    loginsToday,
    byLocale,
    byDevice,
    topPages,
    daily,
    recent,
  };
}
