import assert from "node:assert/strict";
globalThis.window = new EventTarget();
globalThis.CustomEvent ??= class extends Event { constructor(t, o) { super(t); this.detail = o?.detail; } };
const { topicsFromOutline, readBook, writeBook, listBooks, markRead, pagesRead, topicPages, PAGE_READ } = await import("../src/bookTopics.ts");

assert.deepEqual(topicsFromOutline([{ title: "B", page: 10 }, { title: "A", page: 3 }, { title: " ", page: 5 }, { title: "Same", page: 10 }], 20).map(t => [t.title, t.from, t.to]),
  [["A", 3, 9], ["B", 10, 10], ["Same", 10, 20]]);

const m = new Map();
const store = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), key: i => [...m.keys()][i], get length() { return m.size; } };
let heard = null;
window.addEventListener(PAGE_READ, e => { heard = e.detail; });
markRead("f1", "Book.pdf", 4, store);
markRead("f1", "Book.pdf", 2, store);
markRead("f1", "Book.pdf", 4, store);
assert.deepEqual(readBook("f1", store).read, [2, 4]);
assert.deepEqual(heard, { fileId: "f1", page: 4 });
const t = { id: "t", title: "Cycle", from: 3, to: 6 };
writeBook({ ...readBook("f1", store), topics: [t] }, store);
assert.equal(pagesRead(t, readBook("f1", store).read), 1);
assert.equal(topicPages(t), 4);
m.set("medquest.book.v1.bad", "{");
m.set("medquest.book.v1.f2", JSON.stringify({ fileId: "f2", fileName: "x", topics: [{ id: "a", title: "a", from: 5, to: 2 }], read: [] }));
assert.deepEqual(listBooks(store).map(b => b.fileId), ["f1"]); // damaged records are skipped
console.log("book-topics ok");
