import type { ProductDTO } from "../types/catalog.js";
import {
  InvertedIndex,
  type IndexedField,
  type InvertedIndexStats,
} from "./invertedIndex.js";
import { AutocompleteTrie, type TrieStats, type TrieSuggestion } from "./trie.js";

export interface SearchTrace {
  query: string;
  tokens: string[];
  matchMode: "AND" | "OR";
  postingListSizes: Record<string, number>;
  matchedIdsCount: number;
  totalIndexedProducts: number;
  scannedVia: "inverted-index" | "hash-map-catalog";
  executionTimeMs: number;
}

export interface SearchMatch {
  product: ProductDTO;
  relevanceScore: number;
  matchedTokens: string[];
  matchedFields: IndexedField[];
}

export interface SearchExecutionResult {
  matches: SearchMatch[];
  trace: SearchTrace;
}

export interface AutocompleteResult {
  query: string;
  suggestions: TrieSuggestion[];
  meta: {
    algorithm: "Trie";
    prefixLength: number;
    executionTimeMs: number;
    trieStats: TrieStats;
  };
}

export interface SearchEngineStats {
  hashMapSize: number;
  trie: TrieStats;
  invertedIndex: InvertedIndexStats;
}

/**
 * Coordinates Hash Map O(1) lookups, Trie O(L + K) autocomplete,
 * and Inverted Index multi-keyword posting-list search.
 */
export class SearchEngine {
  private productMap = new Map<string, ProductDTO>();
  private slugToId = new Map<string, string>();
  private skuToId = new Map<string, string>();
  private trie = new AutocompleteTrie();
  private invertedIndex = new InvertedIndex();

  rebuild(products: ProductDTO[]): void {
    this.productMap.clear();
    this.slugToId.clear();
    this.skuToId.clear();
    this.trie.clear();
    this.invertedIndex.clear();

    for (const product of products) {
      this.indexSingleProduct(product);
    }
  }

  upsertProduct(product: ProductDTO): void {
    const hadPrevious = this.productMap.has(product.id);
    this.indexSingleProduct(product);
    if (hadPrevious) {
      this.rebuildTrie();
    }
  }

  removeProduct(id: string): boolean {
    const existing = this.productMap.get(id);
    if (!existing) return false;

    this.productMap.delete(id);
    this.slugToId.delete(existing.slug.toLowerCase());
    this.skuToId.delete(existing.sku.toUpperCase());
    this.invertedIndex.removeProduct(id);
    this.rebuildTrie();
    return true;
  }

  getById(id: string): ProductDTO | null {
    return this.productMap.get(id) ?? null;
  }

  getBySlug(slug: string): ProductDTO | null {
    const id = this.slugToId.get(slug.trim().toLowerCase());
    return id ? (this.productMap.get(id) ?? null) : null;
  }

  getBySku(sku: string): ProductDTO | null {
    const id = this.skuToId.get(sku.trim().toUpperCase());
    return id ? (this.productMap.get(id) ?? null) : null;
  }

  getAllProducts(): ProductDTO[] {
    return Array.from(this.productMap.values());
  }

  autocomplete(prefix: string, limit = 8): AutocompleteResult {
    const start = performance.now();
    const trimmed = prefix.trim();
    const suggestions = this.trie.searchPrefix(trimmed, limit);
    const executionTimeMs = Number((performance.now() - start).toFixed(4));

    return {
      query: trimmed,
      suggestions,
      meta: {
        algorithm: "Trie",
        prefixLength: trimmed.length,
        executionTimeMs,
        trieStats: this.trie.getStats(),
      },
    };
  }

  search(query: string, mode: "AND" | "OR" = "AND"): SearchExecutionResult {
    const start = performance.now();
    const trimmed = query.trim();

    if (!trimmed) {
      const all = this.getAllProducts().map((product) => ({
        product,
        relevanceScore: product.popularityScore,
        matchedTokens: [] as string[],
        matchedFields: [] as IndexedField[],
      }));
      return {
        matches: all,
        trace: {
          query: "",
          tokens: [],
          matchMode: mode,
          postingListSizes: {},
          matchedIdsCount: all.length,
          totalIndexedProducts: this.productMap.size,
          scannedVia: "hash-map-catalog",
          executionTimeMs: Number((performance.now() - start).toFixed(4)),
        },
      };
    }

    const indexResult = this.invertedIndex.search(trimmed, mode);
    const seenIds = new Set<string>();
    const matches: SearchMatch[] = [];

    for (const match of indexResult.matches) {
      if (seenIds.has(match.productId)) continue;
      seenIds.add(match.productId);

      // O(1) Hash Map lookup by product ID
      const product = this.productMap.get(match.productId);
      if (!product) continue;

      matches.push({
        product,
        relevanceScore: match.relevanceScore,
        matchedTokens: match.matchedTokens,
        matchedFields: match.matchedFields,
      });
    }

    return {
      matches,
      trace: {
        query: trimmed,
        tokens: indexResult.tokens,
        matchMode: indexResult.matchMode,
        postingListSizes: indexResult.postingListSizes,
        matchedIdsCount: matches.length,
        totalIndexedProducts: this.productMap.size,
        scannedVia: "inverted-index",
        executionTimeMs: Number((performance.now() - start).toFixed(4)),
      },
    };
  }

  getStats(): SearchEngineStats {
    return {
      hashMapSize: this.productMap.size,
      trie: this.trie.getStats(),
      invertedIndex: this.invertedIndex.getStats(),
    };
  }

  private indexSingleProduct(product: ProductDTO): void {
    const prev = this.productMap.get(product.id);
    if (prev) {
      this.slugToId.delete(prev.slug.toLowerCase());
      this.skuToId.delete(prev.sku.toUpperCase());
    }

    this.productMap.set(product.id, product);
    this.slugToId.set(product.slug.toLowerCase(), product.id);
    this.skuToId.set(product.sku.toUpperCase(), product.id);
    this.invertedIndex.indexProduct(product);
    this.insertTrieTerms(product);
  }

  private insertTrieTerms(product: ProductDTO): void {
    const baseScore = product.popularityScore + product.rating * 5;
    this.trie.insert(product.name, 100 + baseScore, "product", product.id);
    this.trie.insert(product.brand, 140 + baseScore * 0.5, "brand", product.id);
    this.trie.insert(product.category, 125 + baseScore * 0.5, "category", product.id);

    for (const tag of product.tags) {
      this.trie.insert(tag, 70 + baseScore * 0.3, "tag", product.id);
    }

    // Index word-aligned suffixes of product names so typing mid-title prefixes (e.g. "galaxy", "airpods") works.
    const words = product.name.trim().split(/\s+/);
    for (let i = 1; i < words.length; i++) {
      const suffix = words.slice(i).join(" ");
      if (suffix.length >= 3) {
        this.trie.insert(suffix, 85 + baseScore * 0.8, "product", product.id);
      }
    }
  }

  private rebuildTrie(): void {
    this.trie.clear();
    for (const product of this.productMap.values()) {
      this.insertTrieTerms(product);
    }
  }
}
