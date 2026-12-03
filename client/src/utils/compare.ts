export const MAX_COMPARE_ITEMS = 4;

export function toggleCompareId(currentIds: readonly string[], productId: string): string[] {
  if (currentIds.includes(productId)) {
    return currentIds.filter((id) => id !== productId);
  }
  if (currentIds.length >= MAX_COMPARE_ITEMS) {
    return [...currentIds];
  }
  return [...currentIds, productId];
}
