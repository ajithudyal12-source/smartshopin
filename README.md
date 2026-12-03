# ShopSmart – Advanced Product Search & Sorting System

A full-stack MERN + TypeScript e-commerce platform built to demonstrate real-world **Data Structures & Algorithms (DSA)** in production-style search, ranking, sorting, caching, and interactive visualization.

## DSA Architecture

| Data Structure / Algorithm | Where Used | Complexity | Implementation |
| --- | --- | --- | --- |
| **Hash Map** | Product lookup by ID, slug, and SKU | $O(1)$ avg | `server/src/dsa/searchEngine.ts` |
| **Prefix Trie** | Instant autocomplete suggestions | $O(L + K)$ | `server/src/dsa/trie.ts` |
| **Inverted Index** | Multi-keyword posting-list intersection (`AND`/`OR`) & TF-IDF scoring | $O(\min \text{posting list})$ | `server/src/dsa/invertedIndex.ts` |
| **Min-Heap** | Top-$K$ highest-rated product extraction | $O(N \log K)$ | `server/src/dsa/heap.ts` |
| **Merge Sort** | Stable sorting preserving relevance ties | $O(N \log N)$ | `server/src/dsa/sorting.ts` |
| **Quick Sort** | Median-of-three comparison sort for benchmarking | $O(N \log N)$ avg | `server/src/dsa/sorting.ts` |
| **Binary Search** | Price-range lower/upper bound lookup | $O(\log N)$ | `server/src/dsa/binarySearch.ts` |
| **Set** | Token & result deduplication | $O(1)$ avg | `server/src/dsa/tokenizer.ts` |
| **LRU Cache + Redis** | Query result caching (Doubly Linked List + Hash Map L1, Redis L2) | $O(1)$ | `server/src/dsa/lruCache.ts`, `server/src/services/cacheService.ts` |

## Frontend Pages
1. **Home Page** – Trie-powered hero search, category cards, Min-Heap Top-Rated products, and Featured catalog.
2. **Catalog & Search Page** – Inverted Index multi-keyword search (`AND`/`OR`), multi-faceted filter sidebar (category, brand, availability, price range, rating), Merge/Quick sort switcher, cache telemetry, and numbered pagination.
3. **Product Details Page** – Full specs table, customer reviews, stock & discount badges, Compare & Wishlist actions.
4. **Compare Page** – Side-by-side comparison of up to 4 products with aligned specification keys.
5. **DSA Lab Dashboard** – Live Hash Map/Trie/Inverted Index/Cache telemetry, query pipeline tracer, Prefix Trie explorer, Merge vs. Quick vs. Native sort benchmarks, and interactive Binary Search price-range explorer.

## Local Development

```bash
# Install dependencies
cd server && npm install
cd ../client && npm install

# Optional: configure server/.env from server/.env.example (MONGODB_URI, REDIS_URL, JWT_SECRET)
# Note: server runs with an automatic seeded in-memory fallback when MongoDB/Redis are unconfigured.

# Start backend (http://localhost:5000)
npm run dev:server

# Start frontend (http://localhost:5173)
npm run dev:client
```

## Testing & Verification

```bash
# Run all server + client tests
npm test

# Build server + client
npm run build
```

## Docker Deployment

```bash
docker compose up --build
```
- Frontend (Nginx): `http://localhost:3000`
- Backend API: `http://localhost:5000`
- MongoDB: `localhost:27017`
- Redis: `localhost:6379`

## API Collection
Import [`docs/ShopSmart.postman_collection.json`](docs/ShopSmart.postman_collection.json) into Postman to test all endpoints.
