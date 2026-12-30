export async function prepareImageDataUrl(file) {
  // Compress large camera photos on-device (free) so mobile uploads are fast
  const readAsDataUrl = () =>
    new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = (err) => reject(err)
      reader.readAsDataURL(file)
    })

  try {
    if (!file.type.startsWith('image/') || file.size <= 700 * 1024) {
      return await readAsDataUrl()
    }

    const bitmap = await createImageBitmap(file)
    const maxDim = 1280
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close?.()
      return await readAsDataUrl()
    }
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    return canvas.toDataURL('image/jpeg', 0.82)
  } catch {
    // Fallback keeps original file MIME type intact
    return await readAsDataUrl()
  }
}

/**
 * Compresses an image file on-device into a compact JPEG Blob before uploading
 * to cloud storage or sending to plant diagnosis APIs.
 */
export async function compressImageToBlob(
  file,
  { maxDim = 1080, quality = 0.78 } = {}
) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.')
  }

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      bitmap.close?.()
      return { blob: file, mimeType: file.type, ext: 'jpg' }
    }

    // Paint white backdrop so transparent PNGs convert cleanly to JPEG
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()

    const blob = await new Promise((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/jpeg', quality)
    )

    if (!blob) {
      return { blob: file, mimeType: file.type, ext: 'jpg' }
    }

    return { blob, mimeType: 'image/jpeg', ext: 'jpg' }
  } catch {
    const ext =
      file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
    return { blob: file, mimeType: file.type, ext }
  }
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB'
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  return `${(kb / 1024).toFixed(1)} MB`
}
