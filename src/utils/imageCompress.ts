export const MAX_RECEIPT_BYTES = 800 * 1024; // 800 KB

export interface CompressedImageResult {
  blob: Blob;
  sizeBytes: number;
  mimeType: string;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('INVALID_IMAGE_FILE'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('CANVAS_ENCODE_FAILED'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Compresses an image file using Canvas to JPEG strictly <= 800 KB
 * before uploading to Firebase Storage.
 */
export async function compressReceiptImage(
  file: File,
  maxBytes: number = MAX_RECEIPT_BYTES
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('INVALID_IMAGE_FILE');
  }

  const img = await loadImageFromFile(file);
  const dimensionSteps = [1600, 1200, 900];
  const qualitySteps = [0.82, 0.68, 0.54, 0.4, 0.28];

  for (const maxDim of dimensionSteps) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('CANVAS_NOT_SUPPORTED');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const q of qualitySteps) {
      const blob = await canvasToBlob(canvas, q);
      if (blob.size <= maxBytes) {
        return {
          blob,
          sizeBytes: blob.size,
          mimeType: 'image/jpeg',
        };
      }
    }
  }

  throw new Error('IMAGE_TOO_LARGE');
}
