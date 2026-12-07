import {bundled,builtin} from "../rush/assets";import { useEffect, useRef, useState } from "react";
import { catalog, register, preload, type Metadata } from "../sprites/registry";
import type { Clip } from "../sprites/engine";
export function useRegistry(id: string) {
  const [index, set] = useState<Record<string, Metadata>>();
  const [asset, load] = useState<{ id: string; clip: Clip; version: string }>();
  const [status, message] = useState("Opening local registry…");
  const serial = useRef(0);
  useEffect(() => {
    catalog()
      .then((entries) => {
        set({...bundled,...Object.fromEntries(entries.map((e) => [e.id,e.meta]))});
        message("Local registry ready");
      })
      .catch(() =>
        message("Registry unavailable. Enable site storage and reload."),
      );
  }, []);
  const ready = !!index;
  useEffect(() => {
    let active = true;
    load(undefined);
    if (index?.[id])
      (index[id]===bundled[id]?builtin(id):preload(id))
        .then((a) => {
          if (active) load((old) => old ?? { id, ...a });
        })
        .catch(() => {
          if (active) message("Could not load PNG. Reimport this sheet.");
        });
    return () => {
      active = false;
    };
  }, [id, ready]);
  function save(clip: Clip, file?: File) {
    const version = file
      ? Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-")
      : asset!.version;
    const { image, ...meta } = clip,
      request = ++serial.current;
    load({ id, clip, version });
    set((old) => ({ ...old, [id]: meta }));
    message("Saving…");
    register({ id, meta, version }, file)
      .then(() => {
        if (request === serial.current) message("Saved locally");
      })
      .catch(() =>
        message("Save failed. Check storage or reload and reimport."),
      );
  }
  return {
    clips: index ?? {},
    ready,
    status,
    save,
    asset: asset?.id === id ? asset : undefined,
  };
}

