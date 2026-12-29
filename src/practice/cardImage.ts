/** Turns a picture (file, or data URL) into a small JPEG data URL, so cards with pictures stay light in the browser's storage. */
export function shrinkImage(src: Blob | string, max = 800, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = typeof src === "string" ? src : URL.createObjectURL(src), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff"; // JPEG has no transparency
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      if (typeof src !== "string") URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { if (typeof src !== "string") URL.revokeObjectURL(url); reject(new Error("Not a picture")); };
    img.src = url;
  });
}
