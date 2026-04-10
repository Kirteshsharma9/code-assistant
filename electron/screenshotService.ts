import { desktopCapturer, nativeImage, screen } from 'electron'
import { randomUUID } from 'node:crypto'
import type { ScreenshotItem, ScreenshotLabel } from '../shared/types'

let labelToggle: ScreenshotLabel = 'question'

const queue: ScreenshotItem[] = []

export function getScreenshotQueue(): ScreenshotItem[] {
  return [...queue]
}

export function deleteLastScreenshot(): ScreenshotItem | undefined {
  return queue.pop()
}

export function clearScreenshots(): void {
  queue.length = 0
}

export function toggleNextLabel(): void {
  labelToggle = labelToggle === 'question' ? 'code' : 'question'
}

export function getNextLabel(): ScreenshotLabel {
  return labelToggle
}

/**
 * Captures the full display under the cursor (whole monitor thumbnail).
 * Requires Screen Recording on macOS.
 */
export async function captureScreenToQueue(): Promise<ScreenshotItem> {
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: { width: 3840, height: 2160 },
    fetchWindowIcons: false
  })

  if (sources.length === 0) {
    throw new Error('No screen sources available. Grant Screen Recording permission on macOS.')
  }

  const cursor = screen.getCursorScreenPoint()
  const display = screen.getDisplayNearestPoint(cursor)
  const displayId = String(display.id)

  const primary =
    sources.find((s) => s.display_id === displayId) ??
    sources.find((s) => s.display_id === screenPrimaryDisplayId()) ??
    sources.sort(sortByArea)[0]!

  const img = nativeImage.createFromDataURL(primary.thumbnail.toDataURL())
  const png = img.toPNG()
  const pngBase64 = png.toString('base64')
  const item: ScreenshotItem = {
    id: randomUUID(),
    label: labelToggle,
    pngBase64,
    createdAt: Date.now()
  }
  labelToggle = labelToggle === 'question' ? 'code' : 'question'
  queue.push(item)
  return item
}

function sortByArea(a: Electron.DesktopCapturerSource, b: Electron.DesktopCapturerSource): number {
  const area = (s: Electron.DesktopCapturerSource) => s.thumbnail.getSize().width * s.thumbnail.getSize().height
  return area(b) - area(a)
}

function screenPrimaryDisplayId(): string {
  return String(screen.getPrimaryDisplay().id)
}
