import { normalizePrefix } from "./tokenizer.js";

export type SuggestionType = "product" | "brand" | "category" | "tag";

export interface TrieSuggestion {
  term: string;
  score: number;
  type: SuggestionType;
  productCount: number;
}

interface TrieEntry {
  term: string;
  score: number;
  type: SuggestionType;
  productIds: Set<string>;
}

class TrieNode {
  children = new Map<string, TrieNode>();
  entries = new Map<string, TrieEntry>();
}

export interface TrieStats {
  nodeCount: number;
  terminalEntries: number;
}

/**
 * Prefix Trie supporting O(L + K) autocomplete suggestions ranked by score and popularity.
 */
export class AutocompleteTrie {
  private root = new TrieNode();
  private nodeCount = 1;
  private terminalEntries = 0;

  clear(): void {
    this.root = new TrieNode();
    this.nodeCount = 1;
    this.terminalEntries = 0;
  }

  insert(term: string, score: number, type: SuggestionType, productId?: string): void {
    const normalized = normalizePrefix(term).trim();
    if (!normalized) return;

    let current = this.root;
    for (const ch of normalized) {
      let next = current.children.get(ch);
      if (!next) {
        next = new TrieNode();
        current.children.set(ch, next);
        this.nodeCount += 1;
      }
      current = next;
    }

    const entryKey = `${type}:${normalized}`;
    const existing = current.entries.get(entryKey);
    if (existing) {
      existing.score = Math.max(existing.score, score);
      if (productId) existing.productIds.add(productId);
      return;
    }

    const ids = new Set<string>();
    if (productId) ids.add(productId);
    current.entries.set(entryKey, {
      term: term.trim(),
      score,
      type,
      productIds: ids,
    });
    this.terminalEntries += 1;
  }

  searchPrefix(prefix: string, limit = 8): TrieSuggestion[] {
    const normalized = normalizePrefix(prefix).trim();
    if (!normalized) return [];

    let current: TrieNode | undefined = this.root;
    for (const ch of normalized) {
      current = current.children.get(ch);
      if (!current) return [];
    }

    const collected: TrieEntry[] = [];
    this.collectSubtree(current, collected);

    // Deduplicate terms by normalized lowercase label using a Set while keeping highest-ranked type.
    collected.sort(
      (a, b) =>
        b.score - a.score ||
        b.productIds.size - a.productIds.size ||
        a.term.length - b.term.length
    );

    const seenTerms = new Set<string>();
    const results: TrieSuggestion[] = [];
    for (const entry of collected) {
      const dedupeKey = entry.term.toLowerCase();
      if (seenTerms.has(dedupeKey)) continue;
      seenTerms.add(dedupeKey);
      results.push({
        term: entry.term,
        score: entry.score,
        type: entry.type,
        productCount: entry.productIds.size,
      });
      if (results.length >= limit) break;
    }

    return results;
  }

  private collectSubtree(node: TrieNode, output: TrieEntry[]): void {
    for (const entry of node.entries.values()) {
      output.push(entry);
    }
    for (const child of node.children.values()) {
      this.collectSubtree(child, output);
    }
  }

  getStats(): TrieStats {
    return {
      nodeCount: this.nodeCount,
      terminalEntries: this.terminalEntries,
    };
  }
}
