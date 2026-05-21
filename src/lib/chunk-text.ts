const DEFAULT_CHUNK_SIZE = 1200;
const DEFAULT_OVERLAP = 180;

export function chunkText(
  text: string,
  chunkSize = DEFAULT_CHUNK_SIZE,
  overlap = DEFAULT_OVERLAP
) {
  const normalized = text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) {
    return [];
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const targetEnd = Math.min(start + chunkSize, normalized.length);
    const paragraphBreak = normalized.lastIndexOf("\n\n", targetEnd);
    const sentenceBreak = normalized.lastIndexOf(". ", targetEnd);
    const end =
      paragraphBreak > start + chunkSize * 0.55
        ? paragraphBreak
        : sentenceBreak > start + chunkSize * 0.55
          ? sentenceBreak + 1
          : targetEnd;

    const chunk = normalized.slice(start, end).trim();
    if (chunk.length > 80) {
      chunks.push(chunk);
    }

    if (end >= normalized.length) {
      break;
    }

    start = Math.max(0, end - overlap);
  }

  return chunks;
}
