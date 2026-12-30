// Turns a question PDF into a ready-made book of the Library: public/library/<slug>.json, questions only (students never get the PDF).
// Run `pnpm dev`, then: node scripts/medquest-book.cjs <file.pdf> <slug> "<name>" [http://localhost:5173]
// Then add the book to src/library/ourBooks.ts and the printed topics to src/library/medquestTopics.ts.
const { chromium } = require("playwright"), fs = require("node:fs");
const [, , pdf, slug, name, site = "http://localhost:5173"] = process.argv;
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined }), p = await b.newPage(), file = fs.readFileSync(pdf);
  await p.addInitScript(() => location.protocol.startsWith("http") && localStorage.setItem("medquest.noor.v1", '{"on":false}')); // its card covers the form
  await p.goto(site + "/#library");
  await p.locator(".lib-tabs button").nth(1).click();
  await p.locator(".lib-add input[list]").fill("Book");
  await p.locator(".lib-add input[type=file]").setInputFiles({ name: name + ".pdf", mimeType: "application/pdf", buffer: file });
  await p.locator(".lib-add button[type=submit]").click();
  const chapters = await (await p.waitForFunction(() => Object.values(JSON.parse(localStorage.getItem("medquest.qbank.v5") ?? "{}"))[0]?.chapters, null, { timeout: 120000 })).jsonValue();
  fs.writeFileSync(`${__dirname}/../public/library/${slug}.json`, JSON.stringify(chapters));
  const n = (c, l) => c.questions.filter((q) => q.mark?.level === l).length;
  console.log(`id: ${name}.pdf:${file.length}`);
  for (const c of chapters) console.log(JSON.stringify([c.title, c.questions.length, n(c, "red"), n(c, "yellow")]) + ",");
  await b.close();
})();
