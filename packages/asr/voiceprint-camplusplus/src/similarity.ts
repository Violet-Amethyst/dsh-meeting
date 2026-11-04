/**
 * Pure embedding comparison math, independent of the ONNX runtime so it is
 * exercised by ordinary unit tests without a loaded model.
 * @module @deepseek-ai/dsh-voiceprint-camplusplus/src/similarity
 */

/**
 * Cosine similarity between two equal-length embeddings.
 * @param a - first embedding.
 * @param b - second embedding, same dimension as `a`.
 * @returns a value in `[-1, 1]`; `0` when either vector has zero magnitude.
 * @throws when the embeddings have different dimensions.
 */
export function cosineSimilarity(a: readonly number[], b: readonly number[]): number {
  if (a.length !== b.length) throw new Error(`Embedding dimension mismatch: ${a.length} vs ${b.length}`)
  let dot = 0
  let normA = 0
  let normB = 0
  for (let index = 0; index < a.length; index++) {
    // The length check above guarantees both indices are in range; `?? 0` only satisfies noUncheckedIndexedAccess.
    /* v8 ignore next -- see above */
    const valueA = a[index] ?? 0
    /* v8 ignore next -- see above */
    const valueB = b[index] ?? 0
    dot += valueA * valueB
    normA += valueA * valueA
    normB += valueB * valueB
  }
  const denominator = Math.sqrt(normA) * Math.sqrt(normB)
  return denominator === 0 ? 0 : dot / denominator
}
