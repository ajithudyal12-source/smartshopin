import "dotenv/config";
import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { queryCache } from "./services/cacheService.js";
import { getCatalogCount, seedCatalog } from "./services/catalogStore.js";

const PORT = Number(process.env.PORT ?? 5000);

async function bootstrap() {
  const dbStatus = await connectDatabase();
  if (dbStatus.connected) {
    console.log(`Connected to MongoDB (${dbStatus.dbName} @ ${dbStatus.host})`);
    const existingCount = await getCatalogCount();
    if (existingCount === 0) {
      const seeded = await seedCatalog();
      console.log(`Auto-seeded MongoDB with ${seeded.productsCount} sample products.`);
    }
  } else if (dbStatus.mode === "unconfigured") {
    console.log("MongoDB URI not configured yet; using seeded in-memory catalog store.");
  } else {
    console.warn(
      `MongoDB connection unavailable (${dbStatus.mode}); falling back to in-memory catalog store.`
    );
  }

  const redisConnected = await queryCache.connectRedis();
  console.log(
    redisConnected
      ? "Connected to Redis query cache."
      : "Redis not connected; using O(1) in-memory LRU cache."
  );

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`ShopSmart API server listening on http://localhost:${PORT}`);
  });
}

bootstrap();
