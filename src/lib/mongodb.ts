import { MongoClient, type Collection, type Document } from "mongodb";

const databaseName = "carebaseone";

const globalForMongo = globalThis as typeof globalThis & {
  mongoClient?: MongoClient;
  mongoConnectPromise?: Promise<MongoClient>;
};

/** Render 대시보드 붙여넣기 시 따옴표·공백·키 이름 접두 제거 */
export function resolveMongoUri(): string {
  let uri = process.env.MONGODB_URI?.trim() ?? "";
  const keyPrefix = /^MONGODB_URI\s*=\s*/i;
  if (keyPrefix.test(uri)) {
    uri = uri.replace(keyPrefix, "").trim();
  }
  if (
    (uri.startsWith('"') && uri.endsWith('"')) ||
    (uri.startsWith("'") && uri.endsWith("'"))
  ) {
    uri = uri.slice(1, -1).trim();
  }
  return uri;
}

function mongoClientOptions(): ConstructorParameters<typeof MongoClient>[1] {
  return {
    serverSelectionTimeoutMS: 20_000,
    connectTimeoutMS: 20_000,
    maxPoolSize: 10,
  };
}

async function getClient(): Promise<MongoClient> {
  const uri = resolveMongoUri();
  if (!uri) {
    throw new Error("MONGODB_URI is not set");
  }

  if (globalForMongo.mongoClient) {
    return globalForMongo.mongoClient;
  }

  if (!globalForMongo.mongoConnectPromise) {
    const client = new MongoClient(uri, mongoClientOptions());
    globalForMongo.mongoConnectPromise = client
      .connect()
      .then(() => {
        globalForMongo.mongoClient = client;
        return client;
      })
      .catch((err) => {
        globalForMongo.mongoConnectPromise = undefined;
        void client.close().catch(() => undefined);
        throw err;
      });
  }

  return globalForMongo.mongoConnectPromise;
}

export async function getDatabase() {
  const client = await getClient();
  return client.db(databaseName);
}

export async function getCollection<T extends Document>(
  name: string,
): Promise<Collection<T>> {
  const client = await getClient();
  return client.db(databaseName).collection<T>(name);
}