export interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
}

export function fileToCompressedImage(
  file: File | Blob,
  maxDimension = 1600,
  quality = 0.84
): Promise<CompressedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Kunne ikke læse billedfilen."));
    reader.onload = () => {
      const src = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error("Ugyldigt billedformat."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Kunne ikke behandle billedet."));
          return;
        }
        ctx.fillStyle = "#FAF7F2";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const mimeType = "image/jpeg";
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64 = dataUrl.split(",")[1] ?? "";
        resolve({ dataUrl, base64, mimeType, width, height });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export interface NormalizedCrop {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export function cropImageFromDataUrl(
  imageSrc: string,
  crop: NormalizedCrop,
  maxWidth = 1200
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => reject(new Error("Kunne ikke indlæse billede til beskæring."));
    img.onload = () => {
      const sx = Math.max(0, Math.round(crop.x * img.naturalWidth));
      const sy = Math.max(0, Math.round(crop.y * img.naturalHeight));
      const sw = Math.max(20, Math.round(crop.width * img.naturalWidth));
      const sh = Math.max(20, Math.round(crop.height * img.naturalHeight));

      const scale = sw > maxWidth ? maxWidth / sw : 1;
      const outW = Math.round(sw * scale);
      const outH = Math.round(sh * scale);

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Kunne ikke beskære billedet."));
        return;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.src = imageSrc;
  });
}
