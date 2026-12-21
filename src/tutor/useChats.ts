import { sessionId } from "./model";
import { useEffect, useState } from "react";
import { seed, fresh, defaults, type Chat, type Turn } from "./model";
import { demoService } from "./service";
import type { ReaderContext } from "./annotations";
import { bump, bumpMax } from "../achievements/engine.ts";
export function useChats() {
  const [list, set] = useState(() => [seed()]),
    [id, select] = useState(list[0].id),
    [prefs, save] = useState(defaults),
    [pending, wait] = useState<{ turn: string; controller: AbortController }>(),
    [partial, setPartial] = useState(""); // the answer so far, while it is still being written
  const c = list.find((x) => x.id === id)!;
  useEffect(() => { bumpMax(localStorage, "ai.chats", list.length - 1); }, [list.length]);
  function patch(data: Partial<Chat>, key = id) {
    set((all) => all.map((x) => (x.id === key ? { ...x, ...data } : x)));
  }
  function stop() {
    pending?.controller.abort();
  }
  function choose(x: Chat) {
    stop();
    select(x.id);
  }
  function create(draft = "") {
    const x = { ...fresh(), draft };
    set((all) => [x, ...all]);
    choose(x);
  }
  function remove(x: Chat, archive: boolean) {
    if (archive) patch({ archived: !x.archived }, x.id);
    else set((all) => all.filter((y) => y.id !== x.id));
    if (id === x.id && (!archive || !x.archived)) {
      const next = list.find((y) => !y.archived && y.id !== id);
      if (next) choose(next);
      else create();
    }
  }
  function update(key: string, data: Partial<Turn>) {
    set((all) =>
      all.map((x) =>
        x.id !== id
          ? x
          : {
              ...x,
              turns: x.turns.map((t) => (t.id === key ? { ...t, ...data } : t)),
            },
      ),
    );
  }
  async function send(prompt = c.draft.trim(), previous?: Turn, context?: ReaderContext) {
    if (!prompt || pending) return;
    const turn: Turn = previous ?? { prompt, id: sessionId(), context };
    context = turn.context;
    const controller = new AbortController();
    wait({ turn: turn.id, controller });
    if (!previous) { bump(localStorage, "ai.asked"); bumpMax(localStorage, "ai.deep", c.turns.length + 1); }
    if (!previous)
      patch({
        turns: [...c.turns, turn],
        archived: false,
        draft: prompt === c.draft.trim() ? "" : c.draft,
        title: c.title === "New conversation" ? prompt.slice(0, 60) : c.title,
      });
    else update(turn.id, { status: undefined });
    set((all) => [
      all.find((x) => x.id === id)!,
      ...all.filter((x) => x.id !== id),
    ]);
    try {
      const reply = await demoService.respond(
        {
          mode: c.mode,
          selected: c.selected,
          preferences: prefs,
          prompt,
          context,
          turns: previous
            ? c.turns.slice(0, c.turns.indexOf(previous))
            : c.turns,
        },
        controller.signal,
        setPartial,
      );
      update(turn.id, { reply: { ...reply, answer: previous?.reply?.answer } });
    } catch (e) {
      update(turn.id, {
        status: e instanceof Error ? e.message : "Demo unavailable",
      });
    } finally {
      setPartial("");
      wait(undefined);
    }
  }
  return {
    list,
    c,
    prefs,
    save,
    patch,
    choose,
    create,
    remove,
    send,
    update,
    pending,
    partial,
    stop,
  };
}
