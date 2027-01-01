import { useState, useRef } from "react";
import { Modal } from "../ui";
import { grid, type Clip } from "../sprites/engine";
import { tr } from "../i18n";
export function Import({
  title,
  close,
  save,
}: {
  title: string;
  close: () => void;
  save: (c: Clip, file: File) => void;
}) {
  const [sheet, set] = useState<{
      image: HTMLImageElement;
      name: string;
      file: File;
    }>(),
    [error, fail] = useState(""),
    serial = useRef(0);
  async function load(file?: File) {
    const id = ++serial.current;
    set(undefined);
    fail("");
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      if (file.size > 16 * 1024 ** 2) throw Error();
      const data = new DataView(await file.arrayBuffer());
      if (
        data.getUint32(0) !== 0x89504e47 ||
        data.getUint32(16) * data.getUint32(20) > 16000000
      )
        throw Error();
      for (let i = 8; i + 12 <= data.byteLength; i += 12 + data.getUint32(i))
        if (data.getUint32(i + 4) === 0x6163544c) throw Error();
      const image = new Image();
      image.src = url;
      await image.decode();
      if (serial.current === id) set({ image, file, name: file.name });
    } catch {
      if (serial.current === id)
        fail("Choose a valid static PNG up to 16 MB and 16 megapixels.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return (
    <Modal title={tr("Import sprite sheet")} close={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!sheet) return;
          const d = new FormData(e.currentTarget);
          try {
            save(
              grid(
                sheet.image,
                sheet.name,
                Number(d.get("Width")),
                Number(d.get("Height")),
                Number(d.get("Frames")),
              ),
              sheet.file,
            );
            close();
          } catch (err) {
            fail((err as Error).message);
          }
        }}
      >
        <b>{title}</b>
        <p>
          {tr("Replaces this slot only. Static PNG, transparent or opaque. Equal cells, left to right then top to bottom, without gutters.")}
        </p>
        <input
          aria-label={tr("PNG sheet")}
          type="file"
          accept="image/png"
          onChange={(e) => load(e.target.files?.[0])}
        />
        {sheet && (
          <>
            <p>
              {sheet.image.naturalWidth} × {sheet.image.naturalHeight} px
            </p>
            <div className="row">
              {["Width", "Height", "Frames"].map((s, i) => (
                <label key={s}>
                  {s}
                  <input
                    type="number"
                    min="1"
                    max={i === 2 ? 256 : 2048}
                    defaultValue={i === 2 ? 1 : 256}
                    required
                    name={s}
                  />
                </label>
              ))}
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={!sheet} className="action">
          {tr("Apply sheet")}
        </button>
      </form>
    </Modal>
  );
}
