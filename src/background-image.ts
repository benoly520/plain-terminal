const allowed = ['image/png', 'image/jpeg', 'image/webp'];
const budget = 768 * 1024;
/** 校验本地存储的背景图片是否为受限大小的 WebP Data URL。 */
export function isBackgroundImage(value: unknown): value is string {
  return typeof value === 'string' && value.length <= budget && /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}

/** 将用户选择的本地图片缩放并压缩为可持久化的 WebP Data URL。 */
export async function importBackgroundImage(file: File): Promise<string> {
  if (!allowed.includes(file.type) || !file.size || file.size > 20 * 1024 * 1024) throw new Error('Unsupported image');
  const image = await createImageBitmap(file);
  try {
    if (image.width * image.height > 64_000_000) throw new Error('Image dimensions too large');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    for (const edge of [2560, 1920, 1280, 960]) {
      const scale = Math.min(1, edge / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/webp', .86);
      if (isBackgroundImage(data)) return data;
    }
    throw new Error('Could not prepare image');
  } finally { image.close(); }
}
