import { getDatabase, resolveMongoUri } from "@/lib/mongodb";
import {
  mongoConnectHint,
  reasonFromMongoError,
  redactMongoError,
} from "@/lib/mongo-error-hint";

export const dynamic = "force-dynamic";

/** 배포·Atlas 연동 점검용(민감값 미노출). 문제 해결 후 제거 가능 */
export async function GET() {
  const configured = Boolean(resolveMongoUri());
  if (!configured) {
    return Response.json({
      configured: false,
      ok: false,
      reason: "missing_uri",
      hint: mongoConnectHint("MONGODB_URI is not set"),
    });
  }

  try {
    const db = await getDatabase();
    await db.command({ ping: 1 });
    return Response.json({ configured: true, ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[CAREBASE health db]", message);
    return Response.json({
      configured: true,
      ok: false,
      reason: reasonFromMongoError(message),
      hint: mongoConnectHint(message),
      detail: redactMongoError(message),
    });
  }
}