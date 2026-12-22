// Infographic prompts the student copies into their own ChatGPT, Claude or Gemini account.

export type Style = { id: string; name: string; hint: string; ask: string; recommended?: boolean };

export const styles: Style[] = [
  { id: "recommended", name: "Recommended", hint: "Full premium medical poster: mechanisms, drugs, comparisons, exam points", ask: "", recommended: true },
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

/** The full prompt in one style. With no topic, it works on whatever book text or screenshot the student adds. */
export function buildPrompt(topic: string, style: Style) {
  if (style.recommended) return recommendedPrompt(topic);
  const about = topic.trim() ? `"${topic.trim()}"` : "the topic in the book text or screenshot I send with this message";
  return `Create ${style.ask}, about ${about}, for a medical student revising for exams.
Portrait layout (3:4), clear headings, simple icons, high contrast colours, short bullet text, and every word spelled correctly in English.
Use only the content of the book text or screenshot I send with this message.
Generate it as an image. If you cannot make images, make it as one SVG file I can download.

Book text / screenshot:
`;
}

/** The owner's long designer prompt as JSON text. The lecture slot holds the topic, or says the lecture comes with the message. */
export function recommendedPrompt(topic: string) {
  const t = topic.trim();
  return JSON.stringify({
    role: "You are a professional medical infographic designer and medical education illustrator.",
    task: "Transform the provided medical lecture into a visually outstanding, scientifically accurate, easy-to-memorize medical infographic.",
    target_audience: "Medical students",
    language: { main: "English", medical_terminology: "Keep all medical terms in English", arabic: "Use Arabic only for short memory tricks when useful" },
    visual_identity: {
      style: "Premium colorful 2D illustrated medical infographic",
      inspiration: "Professional medical textbook illustrations mixed with modern educational posters",
      color_palette: ["Pastel pink", "Lavender", "Navy blue", "Mint green", "Soft yellow", "White"],
      background: "Clean white or very light pastel background",
      illustrations: "Cute but scientifically accurate 2D medical illustrations",
      characters: "Friendly medical student or doctor mascot when appropriate",
      icons: "Colorful medical icons and simple visual symbols",
      shapes: "Rounded information cards with soft shadows",
      typography: "Bold readable headings and clean professional body text",
    },
    educational_structure: {
      organize_content_automatically: true,
      include_when_relevant: ["Definition", "Classification", "Etiology", "Risk factors", "Pathophysiology", "Mechanism of disease", "Clinical presentation", "Signs and symptoms", "Diagnosis", "Investigations", "Treatment", "Drug mechanisms of action", "Complications", "Differential diagnosis", "Important comparisons", "Clinical pearls", "High-yield exam points"],
      priority: "Focus on the most important concepts and relationships rather than simply listing information.",
    },
    mechanism_visualization: {
      priority: "VERY HIGH",
      instruction: "Whenever the lecture contains a physiological, pathological, pharmacological or biochemical mechanism, convert it into a visual step-by-step flowchart.",
      design: ["Use numbered steps.", "Connect steps using directional arrows.", "Show what happens at each stage.", "Use anatomical illustrations when relevant.", "Show drug targets and sites of action.", "Use inhibition symbols for blocked pathways.", "Use different colors for different mechanisms.", "Clearly illustrate the difference between upstream and downstream drug actions."],
    },
    drug_visualization: {
      instruction: "Explain pharmacological treatments visually whenever drugs are mentioned.",
      include: ["Drug class", "Examples", "Mechanism of action", "Site of action", "Physiological effect", "Clinical outcome", "First-line versus second-line treatment"],
      important: "Never invent drug mechanisms, indications, contraindications or doses.",
    },
    comparison_tables: {
      instruction: "Convert important differences into visually clear comparison cards or tables.",
      examples: ["Primary vs Secondary", "Type A vs Type B", "Drug A vs Drug B", "Normal vs Abnormal"],
    },
    memory_and_exams: {
      include: ["Key Takeaways", "High-Yield Exam Points", "Important Numbers", "Easy-to-remember mechanisms", "Clinical pearls"],
      instruction: "Highlight information that medical students are most likely to need for examinations.",
    },
    accuracy_rules: [
      "Use ONLY the information provided in the lecture unless a clarification is essential.",
      "Do not invent medical facts.",
      "Preserve important medical details and distinctions.",
      "Correct obvious spelling mistakes in medical terminology.",
      "Do not confuse correlation with causation.",
      "Make mechanisms scientifically accurate.",
      "Do not oversimplify to the point of changing medical meaning.",
      "Never sacrifice accuracy for visual decoration.",
    ],
    layout_rules: {
      format: "Vertical medical educational poster",
      aspect_ratio: "4:5",
      resolution: "Highest available",
      organization: "Clear sections with logical reading order",
      spacing: "Generous spacing between sections",
      text: "Short, readable bullet points",
      arrows: "Clear directional arrows for mechanisms",
      visual_balance: "Balance illustrations and educational content",
      readability: "All text must be legible, correctly spelled and large enough to read",
    },
    content_management: {
      instruction: "Analyze the lecture length before designing.",
      if_content_is_short: "Create one comprehensive infographic.",
      if_content_is_long: "Divide it into multiple numbered infographic pages instead of shrinking text or removing important information.",
      maintain_consistency: "Use exactly the same visual identity across all pages.",
    },
    final_instruction: "Create an exceptional medical study infographic that helps a medical student UNDERSTAND, VISUALIZE and REMEMBER the lecture. Do not create a simple text poster. Turn the medical information into a visual learning experience.",
    lecture_content: t ? `Topic: ${t}. Use the book text or screenshot I send with this message as the lecture.` : "The lecture is the book text or screenshot I send with this message.",
  }, null, 2);
}
