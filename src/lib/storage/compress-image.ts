/**
 * Compresses raster images client-side while preserving original resolution (width x height).
 * Returns the original file if compression isn't supported, fails, or produces a larger file.
 */
export async function compressImagePreservingResolution(
  file: File,
  quality = 0.82
): Promise<File> {
  if (typeof window === 'undefined') return file;
  const type = (file.type || '').toLowerCase();
  // Skip non-raster or animated formats
  if (!type.startsWith('image/') || type === 'image/svg+xml' || type === 'image/gif') {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height);
    bitmap.close();

    // Prefer WebP for smaller size while keeping full resolution; fallback to JPEG for opaque photos
    const targetMime = type === 'image/png' ? 'image/webp' : type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, quality)
    );

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    const ext = targetMime === 'image/webp' ? 'webp' : 'jpg';
    return new File([blob], `${baseName}.${ext}`, {
      type: targetMime,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}
