import assert from "node:assert/strict";
import test from "node:test";
import { checkPdf } from "../src/tutor/readerStore.ts";

test("only real PDFs of a sane size are accepted", async () => {
  await checkPdf(new Blob(["%PDF-1.7\n..."]));
  await checkPdf(new Blob(["junk before\n%PDF-1.4\n"])); // some scanners add bytes in front
  await assert.rejects(checkPdf(new Blob(["<html><script>"])), /not a PDF/);
  await assert.rejects(checkPdf(new Blob([""])), /not a PDF/);
  const huge = { size: 301 * 1024 ** 2, slice: () => new Blob(["%PDF-"]) };
  await assert.rejects(checkPdf(huge), /300 MB/);
});
