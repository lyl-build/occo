import { deflateSync, inflateSync } from "node:zlib"

export type PngImage = {
  width: number
  height: number
  data: Uint8Array
  phys?: Uint8Array
}

const SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
const CRC_TABLE = new Uint32Array(256).map((_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})

export function decodePng(bytes: Uint8Array): PngImage {
  if (bytes.length < 8 || SIGNATURE.some((byte, index) => bytes[index] !== byte))
    throw new Error("Invalid PNG signature.")
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 8
  let width = 0
  let height = 0
  let colorType = 0
  let phys: Uint8Array | undefined
  const chunks: Uint8Array[] = []
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset)
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7])
    const start = offset + 8
    const end = start + length
    if (end + 4 > bytes.length) throw new Error(`Truncated PNG chunk: ${type}`)
    if (type === "IHDR") {
      width = view.getUint32(start)
      height = view.getUint32(start + 4)
      const bitDepth = bytes[start + 8]
      colorType = bytes[start + 9]
      if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6))
        throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}`)
      if (bytes[start + 10] !== 0 || bytes[start + 11] !== 0 || bytes[start + 12] !== 0)
        throw new Error("Unsupported PNG compression, filter, or interlace mode.")
    }
    if (type === "pHYs" && length === 9) phys = bytes.slice(start, end)
    if (type === "IDAT") chunks.push(bytes.subarray(start, end))
    offset = end + 4
    if (type === "IEND") break
  }
  if (!width || !height || !chunks.length) throw new Error("Incomplete PNG data.")
  const channels = colorType === 6 ? 4 : 3
  const stride = width * channels
  const inflated = inflateSync(concat(chunks))
  if (inflated.length !== height * (stride + 1)) throw new Error("Unexpected decoded PNG byte length.")
  const raw = new Uint8Array(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = inflated[y * (stride + 1)]
    const src = y * (stride + 1) + 1
    const dst = y * stride
    for (let x = 0; x < stride; x++) {
      const value = inflated[src + x]
      const left = x >= channels ? raw[dst + x - channels] : 0
      const up = y > 0 ? raw[dst - stride + x] : 0
      const upLeft = x >= channels && y > 0 ? raw[dst - stride + x - channels] : 0
      raw[dst + x] = (value + predict(filter, left, up, upLeft)) & 0xff
    }
  }
  if (colorType === 6) return { width, height, data: raw, phys }
  const data = new Uint8Array(width * height * 4)
  for (let i = 0, j = 0; i < raw.length; i += 3, j += 4) {
    data[j] = raw[i]
    data[j + 1] = raw[i + 1]
    data[j + 2] = raw[i + 2]
    data[j + 3] = 255
  }
  return { width, height, data, phys }
}

export function encodePng(image: PngImage): Uint8Array {
  const stride = image.width * 4
  const filtered = new Uint8Array(image.height * (stride + 1))
  const candidates = [new Uint8Array(stride), new Uint8Array(stride), new Uint8Array(stride)]
  for (let y = 0; y < image.height; y++) {
    const row = y * stride
    let bestFilter = 0
    let bestScore = Infinity
    for (let filter = 0; filter < 3; filter++) {
      const target = candidates[filter]
      let score = 0
      for (let x = 0; x < stride; x++) {
        const left = x >= 4 ? image.data[row + x - 4] : 0
        const up = y > 0 ? image.data[row - stride + x] : 0
        const delta = (image.data[row + x] - (filter === 1 ? left : filter === 2 ? up : 0)) & 0xff
        target[x] = delta
        score += delta < 128 ? delta : 256 - delta
      }
      if (score < bestScore) {
        bestScore = score
        bestFilter = filter
      }
    }
    const out = y * (stride + 1)
    filtered[out] = bestFilter
    filtered.set(candidates[bestFilter], out + 1)
  }
  const ihdr = new Uint8Array(13)
  const ihdrView = new DataView(ihdr.buffer)
  ihdrView.setUint32(0, image.width)
  ihdrView.setUint32(4, image.height)
  ihdr[8] = 8
  ihdr[9] = 6
  const parts = [SIGNATURE, chunk("IHDR", ihdr)]
  if (image.phys) parts.push(chunk("pHYs", image.phys))
  parts.push(chunk("IDAT", new Uint8Array(deflateSync(filtered, { level: 6 }))), chunk("IEND", new Uint8Array(0)))
  return concat(parts)
}

export function dpiToPhys(dpi: number): Uint8Array {
  const ppm = Math.round(dpi / 0.0254)
  const phys = new Uint8Array(9)
  const view = new DataView(phys.buffer)
  view.setUint32(0, ppm)
  view.setUint32(4, ppm)
  phys[8] = 1
  return phys
}

function predict(filter: number, left: number, up: number, upLeft: number): number {
  if (filter === 0) return 0
  if (filter === 1) return left
  if (filter === 2) return up
  if (filter === 3) return (left + up) >> 1
  if (filter === 4) {
    const p = left + up - upLeft
    const pa = Math.abs(p - left)
    const pb = Math.abs(p - up)
    const pc = Math.abs(p - upLeft)
    return pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft
  }
  throw new Error(`Unsupported PNG filter type: ${filter}`)
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + 12)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(data.length + 8, crc32(out.subarray(4, data.length + 8)))
  return out
}

function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff
  for (let i = 0; i < bytes.length; i++) value = CRC_TABLE[(value ^ bytes[i]) & 0xff] ^ (value >>> 8)
  return (value ^ 0xffffffff) >>> 0
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}
