import type { Language } from "../src/i18n";

type Example = {
  pattern: RegExp;
  // Starts with the animation to play, like the answers of the models
  answer: Record<Language, string>;
};

const NOTE: Record<Language, string> = {
  de: "*Beispielantwort*",
  en: "*Example answer*",
};

const EXAMPLES: Example[] = [
  {
    pattern: /himmel.*blau|sky.*blue/i,
    answer: {
      de: "[Explain] Die Luft streut das kurzwellige blaue Licht der Sonne viel stärker als das rote. Deshalb kommt aus allen Richtungen blaues Licht bei uns an.\n\nAbends ist der Weg durch die Luft länger. Dann bleibt vor allem Rot übrig.",
      en: "[Explain] The air scatters the short-wave blue light of the sun much more than the red. That is why blue light reaches us from every direction.\n\nIn the evening the way through the air is longer. Then mostly red is left.",
    },
  },
  {
    pattern: /excel|formel|formula|tabelle|spreadsheet/i,
    answer: {
      de: "[GetTechy] Leere Zellen zählst du so:\n\n`=ANZAHLLEEREZELLEN(A1:A100)`\n\nPasse den Bereich `A1:A100` an deine Tabelle an.",
      en: "[GetTechy] This counts empty cells:\n\n`=COUNTBLANK(A1:A100)`\n\nChange the range `A1:A100` to fit your sheet.",
    },
  },
  {
    pattern: /python|programm|funktion|function|code/i,
    answer: {
      de: "[GetTechy] So geht es in Python:\n\n```\ndef mittelwert(zahlen):\n    return sum(zahlen) / len(zahlen)\n```\n\n`mittelwert([2, 4, 9])` ergibt `5.0`. Bei einer leeren Liste gibt es einen Fehler.",
      en: "[GetTechy] This is how it works in Python:\n\n```\ndef mean(numbers):\n    return sum(numbers) / len(numbers)\n```\n\n`mean([2, 4, 9])` gives `5.0`. An empty list causes an error.",
    },
  },
  {
    pattern: /übersetz|translate|spanisch|spanish/i,
    answer: {
      de: "[Writing] „Guten Morgen“ heißt auf Spanisch **„Buenos días“**. Man sagt es bis zum Mittagessen, danach „Buenas tardes“.",
      en: "[Writing] “Good morning” is **“Buenos días”** in Spanish. People say it until lunch, after that “Buenas tardes”.",
    },
  },
  {
    pattern: /witz|lustig|joke|funny/i,
    answer: {
      de: "[Congratulate] Treffen sich zwei Büroklammern. Sagt die eine: „Ich hänge so an dir.“",
      en: "[Congratulate] What did one paperclip say to the other? “I am so attached to you.”",
    },
  },
  {
    pattern: /brief|absage|e-?mail|letter|schreib|write/i,
    answer: {
      de: "[Writing] Es sieht so aus, als möchtest du einen Brief schreiben. Dabei helfe ich gern:\n\n> Hallo Alex,\n>\n> am Freitag schaffe ich es leider nicht. Passt dir der Montag?\n>\n> Viele Grüße",
      en: "[Writing] It looks like you're writing a letter. I'd love to help:\n\n> Hi Alex,\n>\n> I'm afraid I can't make it on Friday. Does Monday work for you?\n>\n> Best wishes",
    },
  },
  {
    pattern: /was kannst|kannst du|hilf|what can you|help/i,
    answer: {
      de: "[GetAttention] In der App beantworte ich Fragen, schreibe Texte und helfe beim Programmieren, mit Claude, Gemini oder ChatGPT.\n\nProbier hier auch **Einstellungen** aus: Design, Größe und Sprache wirken sofort.",
      en: "[GetAttention] In the app I answer questions, write texts and help with programming, using Claude, Gemini or ChatGPT.\n\nTry the **Settings** here, too: design, size and language take effect right away.",
    },
  },
  {
    pattern: /wer bist|who are you|clippy|karl klammer|büroklammer|paperclip/i,
    answer: {
      de: "[Wave] Ich bin Clippy, die Büroklammer aus Microsoft Office 1997. Auf Deutsch hieß ich Karl Klammer. Jetzt sitze ich wieder auf dem Bildschirm, diesmal mit KI.",
      en: "[Wave] I am Clippy, the paperclip from Microsoft Office 1997. Now I am back on the screen, this time with AI.",
    },
  },
  {
    pattern: /dank|thank/i,
    answer: {
      de: "[Congratulate] Gern geschehen!",
      en: "[Congratulate] You're welcome!",
    },
  },
  {
    pattern: /^\s*(hallo|hi|hey|moin|servus|guten (tag|morgen|abend)|hello)\b/i,
    answer: {
      de: "[Wave] Hallo! Klick auf eine der Fragen unter mir, dann zeige ich dir, wie ich antworte.",
      en: "[Wave] Hello! Click one of the questions below me and I'll show you how I answer.",
    },
  },
];

const UNKNOWN: Record<Language, string> = {
  de: "[IdleHeadScratch] Darauf habe ich hier keine Antwort. Diese Vorschau kennt nur ein paar Beispiele, probier die Fragen unter mir.\n\nIn der App beantworten Claude, Gemini oder ChatGPT deine Frage.",
  en: "[IdleHeadScratch] I have no answer to that here. This preview only knows a few examples, try the questions below me.\n\nIn the app Claude, Gemini or ChatGPT answers your question.",
};

/**
 * The prepared answer to a question
 */
export function getExampleAnswer(question: string, language: Language): string {
  const example = EXAMPLES.find(({ pattern }) => pattern.test(question));

  return example
    ? `${example.answer[language]}\n\n${NOTE[language]}`
    : UNKNOWN[language];
}
