import { createClient, type RedisClientType } from "redis";
import { LRUCache, type LruCacheStats } from "../dsa/lruCache.js";

export type CacheBackend = "redis" | "lru-memory";

export interface CacheStats {
  backend: CacheBackend;
  redisConnected: boolean;
  lru: LruCacheStats;
  redisHits: number;
  redisMisses: number;
}

class QueryCacheService {
  private lru = new LRUCache<string, string>(250, 60_000);
  private redisClient: RedisClientType | null = null;
  private redisConnected = false;
  private redisHits = 0;
  private redisMisses = 0;

  async connectRedis(url = process.env.REDIS_URL): Promise<boolean> {
    if (!url || !url.trim()) {
      return false;
    }
    try {
      const client: RedisClientType = createClient({
        url,
        socket: { connectTimeout: 2000, reconnectStrategy: false },
      });
      client.on("error", () => {
        this.redisConnected = false;
      });
      await client.connect();
      this.redisClient = client;
      this.redisConnected = true;
      return true;
    } catch {
      this.redisClient = null;
      this.redisConnected = false;
      return false;
    }
  }

  async disconnectRedis(): Promise<void> {
    if (this.redisClient && this.redisConnected) {
      await this.redisClient.quit();
    }
    this.redisClient = null;
    this.redisConnected = false;
  }

  async getJson<T>(key: string): Promise<{ value: T; source: CacheBackend } | null> {
    if (this.redisClient && this.redisConnected) {
      try {
        const raw = await this.redisClient.get(key);
        if (raw) {
          this.redisHits += 1;
          return { value: JSON.parse(raw) as T, source: "redis" };
        }
        this.redisMisses += 1;
      } catch {
        this.redisConnected = false;
      }
    }

    const cached = this.lru.get(key);
    if (!cached) return null;
    return { value: JSON.parse(cached) as T, source: "lru-memory" };
  }

  async setJson<T>(key: string, value: T, ttlSeconds = 60): Promise<void> {
    const serialized = JSON.stringify(value);
    this.lru.set(key, serialized, ttlSeconds * 1000);

    if (this.redisClient && this.redisConnected) {
      try {
        await this.redisClient.set(key, serialized, { EX: ttlSeconds });
      } catch {
        this.redisConnected = false;
      }
    }
  }

  async invalidateAll(): Promise<void> {
    this.lru.clear();
    if (this.redisClient && this.redisConnected) {
      try {
        const keys = await this.redisClient.keys("shopsmart:*");
        if (keys.length > 0) {
          await this.redisClient.del(keys);
        }
      } catch {
        this.redisConnected = false;
      }
    }
  }

  getStats(): CacheStats {
    return {
      backend: this.redisConnected ? "redis" : "lru-memory",
      redisConnected: this.redisConnected,
      lru: this.lru.getStats(),
      redisHits: this.redisHits,
      redisMisses: this.redisMisses,
    };
  }
}

export const queryCache = new QueryCacheService();
