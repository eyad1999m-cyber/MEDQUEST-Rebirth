// Infographic prompts the student copies into their own ChatGPT, Claude or Gemini account.

export type Style = { id: string; name: string; hint: string; ask: string };

export const styles: Style[] = [
  { id: "summary", name: "One-page summary", hint: "Everything on one revision sheet",
    ask: "a one-page study infographic. Sections: definition, causes and risk factors, pathophysiology, clinical features, investigations, management, and 3 key exam points" },
  { id: "flowchart", name: "Flowchart", hint: "Steps, pathways, algorithms",
    ask: "a step-by-step flowchart infographic (mechanism, pathway or management algorithm, whichever fits the topic best), with arrows and one short line per box" },
  { id: "compare", name: "Comparison chart", hint: "Versus its look-alikes",
    ask: "a comparison chart infographic against its main differential diagnoses or related conditions: rows for key features, signs, investigations and treatment" },
  { id: "diagram", name: "Labelled diagram", hint: "Anatomy or physiology picture",
    ask: "a clear labelled medical diagram infographic (anatomy or physiology) with numbered labels and a short legend explaining each label" },
  { id: "mnemonic", name: "Mnemonic", hint: "A memory trick to remember it",
    ask: "a mnemonic infographic: one easy-to-remember mnemonic, each letter on its own row with an icon and a short explanation" },
];

/** The full prompt for one topic in one style. */
export function buildPrompt(topic: string, style: Style) {
  return `Create ${style.ask}, about "${topic.trim()}" for a medical student revising for exams.
Portrait layout (3:4), clear headings, simple icons, high contrast colours, short bullet text, and every word spelled correctly in English.
If I attached pages from my book, use only their content.
Generate it as an image. If you cannot make images, make it as one SVG file I can download.`;
}
