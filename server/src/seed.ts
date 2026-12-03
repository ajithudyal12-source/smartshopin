import "dotenv/config";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { seedCatalog } from "./services/catalogStore.js";

async function runSeed() {
  const dbStatus = await connectDatabase();
  if (!dbStatus.connected) {
    console.error(`Cannot seed MongoDB: ${dbStatus.mode}${dbStatus.error ? ` (${dbStatus.error})` : ""}`);
    process.exitCode = 1;
    return;
  }

  const summary = await seedCatalog();
  console.log(
    `Seeded MongoDB: ${summary.productsCount} products, ${summary.categoriesCount} categories, ${summary.brandsCount} brands.`
  );
  await disconnectDatabase();
}

runSeed();
