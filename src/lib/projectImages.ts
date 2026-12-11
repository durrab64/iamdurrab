export const PROJECT_IMAGE_SIZES =
  '(min-width: 1200px) 440px, (min-width: 768px) calc(100vw - 140px), 100vw'

/**
 * Responsive WebP candidates that mirror the files in public/images.
 * Projects without an explicit width are assumed to use the 1440px master.
 */
export function projectImageSrcSet(project: { image?: string; imageWidth?: number }) {
  if (!project.image) return undefined
  const base = project.image.replace(/\.jpe?g$/i, '')
  const width = project.imageWidth ?? 1440
  const candidates = [480, 768, 1200]
    .filter((candidate) => candidate < width)
    .map((candidate) => `${base}-${candidate}.webp ${candidate}w`)
  return [...candidates, `${base}.webp ${width}w`].join(', ')
}
