// Some voices give up on long texts, so they get one piece after the other
const MAX_PIECE_LENGTH = 220;

/**
 * Turn an answer in Markdown into what a person would read out: no symbols, no
 * addresses and no program code.
 */
export function getSpokenText(markdown: string): string {
  return (
    markdown
      // An answer that was stopped may end inside of a block
      .replace(/^ {0,3}(```|~~~)[\s\S]*?(?:^ {0,3}\1.*$|$(?![\s\S]))/gm, "\n")
      .replace(/`([^`\n]+)`/g, "$1")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/<?https?:\/\/[^\s>)]+>?/g, "")
      // Lines and columns of tables
      .replace(/^[ \t]*\|?[ \t:|-]*-{3}[ \t:|-]*$/gm, "")
      .replace(/^[ \t]*\||\|[ \t]*$/gm, "")
      .replace(/[ \t]*\|[ \t]*/g, ", ")
      .replace(/^[ \t]*(?:#{1,6}|>|[-*+])[ \t]+/gm, "")
      .replace(/(\*\*|__|~~)(?=\S)([\s\S]*?\S)\1/g, "$2")
      .replace(/(^|[^\w*])[*_](?=\S)([^*_\n]*\S)[*_](?![\w*])/g, "$1$2")
      .replace(/\p{Extended_Pictographic}[\uFE0F\u200D\p{Emoji_Modifier}]*/gu, "")
      .replace(/[ \t]+/g, " ")
      .replace(/ *\n\s*/g, "\n")
      .trim()
  );
}

/**
 * Split a text between sentences, or between words if a sentence is too long
 */
export function splitForSpeech(text: string): string[] {
  const pieces: string[] = [];

  for (const line of text.split("\n")) {
    let piece = "";

    for (const sentence of line.split(/(?<=[.!?…:;])\s+/)) {
      const parts =
        sentence.length > MAX_PIECE_LENGTH ? sentence.split(" ") : [sentence];

      for (const part of parts) {
        if (piece && piece.length + part.length >= MAX_PIECE_LENGTH) {
          pieces.push(piece);
          piece = "";
        }

        piece = piece ? `${piece} ${part}` : part;
      }
    }

    if (piece.trim()) {
      pieces.push(piece);
    }
  }

  return pieces;
}
