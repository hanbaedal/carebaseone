const { MongoClient } = require("mongodb");

function resolveMongoUri() {
  let uri = (process.env.MONGODB_URI ?? "").trim();
  uri = uri.replace(/^MONGODB_URI\s*=\s*/i, "").trim();
  if (
    (uri.startsWith('"') && uri.endsWith('"')) ||
    (uri.startsWith("'") && uri.endsWith("'"))
  ) {
    uri = uri.slice(1, -1).trim();
  }
  return uri;
}

async function main() {
  const uri = resolveMongoUri();
  if (!uri) {
    console.error("MONGODB_URI is not set");
    process.exit(1);
  }

  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 20_000,
    connectTimeoutMS: 20_000,
  });

  try {
    await client.connect();
    await client.db("carebaseone").command({ ping: 1 });
    const users = await client.db("carebaseone").collection("users").countDocuments();
    console.log(`OK — carebaseone ping, users=${users}`);
  } catch (err) {
    const msg = err?.message ?? String(err);
    console.error("FAIL —", msg.split("\n")[0]);
    if (/whitelist|IP/i.test(msg)) {
      console.error(
        "Atlas → Network Access: Render는 고정 IP가 없으므로 0.0.0.0/0 허용(또는 Atlas Private Endpoint)이 필요합니다.",
      );
    }
    process.exit(1);
  } finally {
    await client.close().catch(() => undefined);
  }
}

main();