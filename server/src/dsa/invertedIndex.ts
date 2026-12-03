import type { ProductDTO } from "../types/catalog.js";
import { tokenizeUnique, tokenizeWithFrequencies } from "./tokenizer.js";

export type IndexedField = "name" | "brand" | "category" | "tags" | "description";

const FIELD_WEIGHTS: Record<IndexedField, number> = {
  name: 5.0,
  brand: 3.5,
  tags: 3.0,
  category: 2.5,
  description: 1.0,
};

export interface Posting {
  productId: string;
  tf: number;
  fieldScore: number;
  fields: Set<IndexedField>;
}

export interface InvertedIndexMatch {
  productId: string;
  relevanceScore: number;
  matchedTokens: string[];
  matchedFields: IndexedField[];
}

export interface InvertedIndexSearchResult {
  tokens: string[];
  postingListSizes: Record<string, number>;
  matches: InvertedIndexMatch[];
  matchMode: "AND" | "OR";
}

export interface InvertedIndexStats {
  indexedDocuments: number;
  uniqueTokens: number;
  totalPostings: number;
  avgPostingListLength: number;
}

/**
 * Inverted Index mapping normalized tokens to per-document posting lists
 * with field-weighted term frequencies and IDF relevance scoring.
 */
export class InvertedIndex {
  private index = new Map<string, Map<string, Posting>>();
  private docTokens = new Map<string, Set<string>>();

  clear(): void {
    this.index.clear();
    this.docTokens.clear();
  }

  indexProduct(product: ProductDTO): void {
    // Remove prior postings if updating an existing document.
    if (this.docTokens.has(product.id)) {
      this.removeProduct(product.id);
    }

    const tokenSet = new Set<string>();
    this.docTokens.set(product.id, tokenSet);

    const fieldTexts: Array<[IndexedField, string]> = [
      ["name", product.name],
      ["brand", product.brand],
      ["category", product.category],
      ["tags", product.tags.join(" ")],
      ["description", product.description],
    ];

    for (const [field, text] of fieldTexts) {
      const weight = FIELD_WEIGHTS[field];
      const freqs = tokenizeWithFrequencies(text);

      for (const [token, count] of freqs.entries()) {
        tokenSet.add(token);
        let postingList = this.index.get(token);
        if (!postingList) {
          postingList = new Map<string, Posting>();
          this.index.set(token, postingList);
        }

        const existing = postingList.get(product.id);
        if (existing) {
          existing.tf += count;
          existing.fieldScore += count * weight;
          existing.fields.add(field);
        } else {
          postingList.set(product.id, {
            productId: product.id,
            tf: count,
            fieldScore: count * weight,
            fields: new Set<IndexedField>([field]),
          });
        }
      }
    }
  }

  removeProduct(productId: string): void {
    const tokens = this.docTokens.get(productId);
    if (!tokens) return;

    for (const token of tokens) {
      const postingList = this.index.get(token);
      if (!postingList) continue;
      postingList.delete(productId);
      if (postingList.size === 0) {
        this.index.delete(token);
      }
    }

    this.docTokens.delete(productId);
  }

  getPostingListSize(token: string): number {
    return this.index.get(token)?.size ?? 0;
  }

  search(query: string, mode: "AND" | "OR" = "AND"): InvertedIndexSearchResult {
    const tokens = tokenizeUnique(query);
    const postingListSizes: Record<string, number> = {};

    if (tokens.length === 0) {
      return { tokens: [], postingListSizes, matches: [], matchMode: mode };
    }

    const tokenLists: Array<{ token: string; list: Map<string, Posting> }> = [];
    for (const token of tokens) {
      const list = this.index.get(token);
      const size = list?.size ?? 0;
      postingListSizes[token] = size;
      if (list) {
        tokenLists.push({ token, list });
      }
    }

    if (mode === "AND" && tokenLists.length < tokens.length) {
      return { tokens, postingListSizes, matches: [], matchMode: mode };
    }

    if (tokenLists.length === 0) {
      return { tokens, postingListSizes, matches: [], matchMode: mode };
    }

    // Sort smallest posting list first to minimize intersection work.
    tokenLists.sort((a, b) => a.list.size - b.list.size);

    let candidateIds: Set<string>;
    if (mode === "AND") {
      candidateIds = new Set<string>(tokenLists[0].list.keys());
      for (let i = 1; i < tokenLists.length; i++) {
        const nextList = tokenLists[i].list;
        for (const id of candidateIds) {
          if (!nextList.has(id)) {
            candidateIds.delete(id);
          }
        }
        if (candidateIds.size === 0) break;
      }
    } else {
      candidateIds = new Set<string>();
      for (const { list } of tokenLists) {
        for (const id of list.keys()) {
          candidateIds.add(id);
        }
      }
    }

    const totalDocs = Math.max(1, this.docTokens.size);
    const matches: InvertedIndexMatch[] = [];

    for (const productId of candidateIds) {
      let score = 0;
      const matchedTokens: string[] = [];
      const matchedFieldsSet = new Set<IndexedField>();

      for (const { token, list } of tokenLists) {
        const posting = list.get(productId);
        if (!posting) continue;
        matchedTokens.push(token);
        const idf = Math.log(1 + totalDocs / (1 + list.size));
        score += posting.fieldScore * idf;
        for (const field of posting.fields) {
          matchedFieldsSet.add(field);
        }
      }

      // Bonus when multiple query tokens match in title/brand.
      if (matchedTokens.length === tokens.length && matchedFieldsSet.has("name")) {
        score *= 1.25;
      }

      matches.push({
        productId,
        relevanceScore: Number(score.toFixed(4)),
        matchedTokens,
        matchedFields: Array.from(matchedFieldsSet),
      });
    }

    matches.sort((a, b) => b.relevanceScore - a.relevanceScore);

    return {
      tokens,
      postingListSizes,
      matches,
      matchMode: mode,
    };
  }

  getStats(): InvertedIndexStats {
    let totalPostings = 0;
    for (const list of this.index.values()) {
      totalPostings += list.size;
    }
    const uniqueTokens = this.index.size;
    return {
      indexedDocuments: this.docTokens.size,
      uniqueTokens,
      totalPostings,
      avgPostingListLength:
        uniqueTokens > 0 ? Number((totalPostings / uniqueTokens).toFixed(2)) : 0,
    };
  }
}
