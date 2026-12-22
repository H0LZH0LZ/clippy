/**
 * Split the beginning of an answer into its text and the animation keyword
 *
 * @param content - The answer so far
 * @param keys - The known animation keywords
 * @returns The text to show and the animation key. While a keyword is still
 * incomplete, both are empty.
 */
export function splitAnimationKey(
  content: string,
  keys: string[],
): { text: string; animationKey: string } {
  const trimmed = content.trimStart();

  for (const key of keys) {
    if (trimmed.startsWith(`[${key}]`)) {
      return {
        text: trimmed.slice(key.length + 2).trimStart(),
        animationKey: key,
      };
    }
  }

  // The rest of the keyword is still on its way
  if (keys.some((key) => `[${key}]`.startsWith(trimmed))) {
    return { text: "", animationKey: "" };
  }

  return { text: trimmed, animationKey: "" };
}
