import path from "node:path"
import { decodePng, encodePng } from "./png.ts"

const MARGIN = 80
const PADDING = 10
const RADIUS = 24
const OFFSET = MARGIN + PADDING
const SCENES = [
  "conversation-en",
  "conversation-zh",
  "library-en",
  "library-zh",
  "optimize-en",
  "optimize-zh",
  "optimize-preview-en",
  "optimize-preview-zh",
]

const checkOnly = process.argv.includes("--check")
const dirFlag = process.argv.indexOf("--dir")
const customDir = dirFlag >= 0 ? process.argv[dirFlag + 1] : undefined
const root = path.resolve(import.meta.dir, "../../..")
const sourceDir = customDir ? path.resolve(customDir) : path.join(root, "docs")

for (const name of SCENES) {
  const source = path.join(sourceDir, `${name}.png`)
  const destination = path.join(sourceDir, `${name}-framed.png`)
  if (checkOnly) {
    await checkFrame(source, destination)
  }
  if (!checkOnly) {
    await createFrame(source, destination)
    if (!customDir)
      await Bun.write(path.join(root, "packages/occo/docs", `${name}-framed.png`), Bun.file(destination))
  }
  console.log(`${name}: original pixels preserved; transparent canvas edges verified.`)
}

async function createFrame(source: string, destination: string) {
  const original = decodePng(await Bun.file(source).bytes())
  const width = original.width + 2 * OFFSET
  const height = original.height + 2 * OFFSET
  const shellWidth = original.width + 2 * PADDING
  const shellHeight = original.height + 2 * PADDING
  const canvas = new Uint8Array(width * height * 4)

  drawShadow(canvas, width, height, shellWidth, shellHeight, 16, 14, 41)
  drawShadow(canvas, width, height, shellWidth, shellHeight, 4, 3, 31)
  drawRoundedShell(canvas, width, MARGIN, MARGIN, shellWidth, shellHeight, RADIUS)
  drawInnerBorder(canvas, width, OFFSET - 1, OFFSET - 1, original.width + 1, original.height + 1)

  // Copy pixels directly so no DPI scaling or interpolation can alter the screenshot.
  for (let row = 0; row < original.height; row++) {
    const src = row * original.width * 4
    const dst = ((OFFSET + row) * width + OFFSET) * 4
    canvas.set(original.data.subarray(src, src + original.width * 4), dst)
  }

  await Bun.write(destination, encodePng({ width, height, data: canvas, phys: original.phys }))
  await checkFrame(source, destination)
}

async function checkFrame(source: string, destination: string) {
  const original = decodePng(await Bun.file(source).bytes())
  const framed = decodePng(await Bun.file(destination).bytes())
  if (framed.width !== original.width + 2 * OFFSET || framed.height !== original.height + 2 * OFFSET)
    throw new Error(`Incorrect frame dimensions for ${destination}.`)
  for (let row = 0; row < original.height; row++) {
    const src = row * original.width * 4
    const dst = ((OFFSET + row) * framed.width + OFFSET) * 4
    for (let i = 0; i < original.width * 4; i++) {
      if (original.data[src + i] !== framed.data[dst + i])
        throw new Error(`Screenshot pixel changed at row ${row}, byte ${i}.`)
    }
  }
  for (let x = 0; x < framed.width; x++) {
    if (framed.data[x * 4 + 3] !== 0 || framed.data[((framed.height - 1) * framed.width + x) * 4 + 3] !== 0)
      throw new Error("Shadow reaches the canvas edge.")
  }
  for (let y = 0; y < framed.height; y++) {
    if (framed.data[y * framed.width * 4 + 3] !== 0 || framed.data[(y * framed.width + framed.width - 1) * 4 + 3] !== 0)
      throw new Error("Shadow reaches the canvas edge.")
  }
  const bottom = MARGIN + original.height + 2 * PADDING
  const mid = Math.floor(framed.width / 2)
  const near = framed.data[((bottom + 6) * framed.width + mid) * 4 + 3]
  const far = framed.data[((bottom + 24) * framed.width + mid) * 4 + 3]
  if (near <= far || far === 0) throw new Error("Expected a fading two-layer shadow below the frame.")
}

function drawShadow(
  canvas: Uint8Array,
  width: number,
  height: number,
  shellWidth: number,
  shellHeight: number,
  offsetY: number,
  radius: number,
  opacity: number,
) {
  let alpha = new Uint8Array(width * height)
  const top = MARGIN + offsetY
  for (let y = top; y < top + shellHeight; y++) {
    const dy = y - top
    const inCornerY = dy < RADIUS || dy >= shellHeight - RADIUS
    const row = y * width
    if (!inCornerY) {
      alpha.fill(opacity, row + MARGIN, row + MARGIN + shellWidth)
      continue
    }
    for (let x = MARGIN; x < MARGIN + shellWidth; x++) {
      const coverage = roundedCoverage(x + 0.5, y + 0.5, MARGIN, top, shellWidth, shellHeight, RADIUS)
      if (coverage > 0) alpha[row + x] = Math.round(opacity * coverage)
    }
  }
  // Three separable box-blur passes approximate each soft shadow.
  for (let pass = 0; pass < 3; pass++) {
    alpha = blur(alpha, width, height, true, radius)
    alpha = blur(alpha, width, height, false, radius)
  }
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i]
    if (a > 0) blendPixel(canvas, i * 4, 0, 0, 0, a)
  }
}

function drawRoundedShell(
  canvas: Uint8Array,
  width: number,
  left: number,
  top: number,
  shellWidth: number,
  shellHeight: number,
  radius: number,
) {
  const minX = left - 2
  const maxX = left + shellWidth + 2
  const minY = top - 2
  const maxY = top + shellHeight + 2
  for (let y = minY; y < maxY; y++) {
    for (let x = minX; x < maxX; x++) {
      const dist = roundedSdf(x + 0.5, y + 0.5, left, top, shellWidth, shellHeight, radius)
      const fill = clamp(0.5 - dist, 0, 1)
      if (fill > 0) blendPixel(canvas, (y * width + x) * 4, 21, 24, 29, Math.round(255 * fill))
      const border = clamp(1.5 - Math.abs(dist), 0, 1)
      if (border > 0) blendPixel(canvas, (y * width + x) * 4, 255, 255, 255, Math.round(38 * border))
    }
  }
}

function drawInnerBorder(canvas: Uint8Array, width: number, x: number, y: number, w: number, h: number) {
  for (let px = x; px <= x + w; px++) {
    blendPixel(canvas, (y * width + px) * 4, 0, 0, 0, 77)
    blendPixel(canvas, ((y + h) * width + px) * 4, 0, 0, 0, 77)
  }
  for (let py = y + 1; py < y + h; py++) {
    blendPixel(canvas, (py * width + x) * 4, 0, 0, 0, 77)
    blendPixel(canvas, (py * width + x + w) * 4, 0, 0, 0, 77)
  }
}

function roundedSdf(px: number, py: number, x: number, y: number, w: number, h: number, r: number): number {
  const dx = Math.abs(px - (x + w / 2)) - (w / 2 - r)
  const dy = Math.abs(py - (y + h / 2)) - (h / 2 - r)
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
}

function roundedCoverage(px: number, py: number, x: number, y: number, w: number, h: number, r: number): number {
  return clamp(0.5 - roundedSdf(px, py, x, y, w, h, r), 0, 1)
}

function blur(input: Uint8Array, width: number, height: number, horizontal: boolean, radius: number) {
  const divisor = 2 * radius + 1
  const half = Math.floor(divisor / 2)
  const output = new Uint8Array(input.length)
  const length = horizontal ? width : height
  const lines = horizontal ? height : width
  const step = horizontal ? 1 : width
  for (let line = 0; line < lines; line++) {
    const start = horizontal ? line * width : line
    let sum = 0
    for (let i = 0; i <= radius && i < length; i++) sum += input[start + i * step]
    for (let i = 0; i < length; i++) {
      output[start + i * step] = Math.floor((sum + half) / divisor)
      if (i - radius >= 0) sum -= input[start + (i - radius) * step]
      if (i + radius + 1 < length) sum += input[start + (i + radius + 1) * step]
    }
  }
  return output
}

function blendPixel(canvas: Uint8Array, index: number, r: number, g: number, b: number, a: number) {
  if (a === 0) return
  if (a === 255) {
    canvas[index] = r
    canvas[index + 1] = g
    canvas[index + 2] = b
    canvas[index + 3] = 255
    return
  }
  const srcA = a / 255
  const dstA = canvas[index + 3] / 255
  const outA = srcA + dstA * (1 - srcA)
  if (outA <= 0) return
  const keep = (dstA * (1 - srcA)) / outA
  const put = srcA / outA
  canvas[index] = Math.round(r * put + canvas[index] * keep)
  canvas[index + 1] = Math.round(g * put + canvas[index + 1] * keep)
  canvas[index + 2] = Math.round(b * put + canvas[index + 2] * keep)
  canvas[index + 3] = Math.round(outA * 255)
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}
