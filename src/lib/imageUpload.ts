// src/lib/imageUpload.ts
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validate, center-crop/resize on an offscreen canvas, and compress an uploaded image
 * to a lightweight JPEG data URL (max 256x256) suitable for airline logos & CEO avatars.
 */
export function compressImageFile(file: File, maxDimension = 256, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      reject(new Error('Format gambar harus JPG, PNG, atau WEBP.'));
      return;
    }
    if (file.size > MAX_RAW_FILE_BYTES) {
      reject(new Error('Ukuran file maksimal 5 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.floor((img.width - size) / 2));
        const sy = Math.max(0, Math.floor((img.height - size) / 2));
        const target = Math.min(maxDimension, size);

        const canvas = document.createElement('canvas');
        canvas.width = target;
        canvas.height = target;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia di browser.'));
          return;
        }
        ctx.drawImage(img, sx, sy, size, size, 0, 0, target, target);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
