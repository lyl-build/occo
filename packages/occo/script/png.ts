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
  const raw = unfilter(inflateSync(concat(chunks)), width, height, channels)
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
  const parts = [SIGNATURE, chunk("IHDR", header(image))]
  if (image.phys) parts.push(chunk("pHYs", image.phys))
  parts.push(chunk("IDAT", new Uint8Array(deflateSync(filter(image), { level: 6 }))), chunk("IEND", new Uint8Array(0)))
  return concat(parts)
}

// Animated PNG: every frame covers the full canvas and replaces the previous one.
export function encodeApng(frames: PngImage[], delays: number[]): Uint8Array {
  const first = frames[0]
  if (!first || frames.length !== delays.length) throw new Error("Each APNG frame needs a delay.")
  if (frames.some((frame) => frame.width !== first.width || frame.height !== first.height))
    throw new Error("APNG frames must share one size.")
  const sequence = { next: 0 }
  const parts = [SIGNATURE, chunk("IHDR", header(first)), chunk("acTL", u32(frames.length, 0))]
  if (first.phys) parts.push(chunk("pHYs", first.phys))
  frames.forEach((frame, index) => {
    const control = new Uint8Array(26)
    const view = new DataView(control.buffer)
    view.setUint32(0, sequence.next++)
    view.setUint32(4, frame.width)
    view.setUint32(8, frame.height)
    view.setUint16(20, delays[index])
    view.setUint16(22, 1000)
    parts.push(chunk("fcTL", control))
    const data = new Uint8Array(deflateSync(filter(frame), { level: 9 }))
    parts.push(index === 0 ? chunk("IDAT", data) : chunk("fdAT", concat([u32(sequence.next++), data])))
  })
  parts.push(chunk("IEND", new Uint8Array(0)))
  return concat(parts)
}

// Reads the full-canvas RGBA APNGs written by encodeApng and checks their chunk structure.
export function decodeApng(bytes: Uint8Array) {
  if (bytes.length < 8 || SIGNATURE.some((byte, index) => bytes[index] !== byte))
    throw new Error("Invalid PNG signature.")
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const frames: { delay: number; chunks: Uint8Array[] }[] = []
  const state = { offset: 8, width: 0, height: 0, count: 0, plays: -1, sequence: 0 }
  while (state.offset + 12 <= bytes.length) {
    const length = view.getUint32(state.offset)
    const type = String.fromCharCode(...bytes.subarray(state.offset + 4, state.offset + 8))
    const start = state.offset + 8
    if (type === "IHDR") {
      state.width = view.getUint32(start)
      state.height = view.getUint32(start + 4)
      if (bytes[start + 8] !== 8 || bytes[start + 9] !== 6) throw new Error("APNG must be 8-bit RGBA.")
    }
    if (type === "acTL") {
      state.count = view.getUint32(start)
      state.plays = view.getUint32(start + 4)
    }
    if (type === "fcTL" || type === "fdAT") {
      if (view.getUint32(start) !== state.sequence++) throw new Error(`Out-of-order APNG sequence in ${type}.`)
    }
    if (type === "fcTL") {
      if (view.getUint32(start + 4) !== state.width || view.getUint32(start + 8) !== state.height)
        throw new Error("APNG frames must cover the full canvas.")
      frames.push({ delay: (view.getUint16(start + 20) * 1000) / (view.getUint16(start + 22) || 100), chunks: [] })
    }
    if (type === "IDAT") {
      if (frames.length !== 1) throw new Error("IDAT must hold the first frame.")
      frames[0].chunks.push(bytes.subarray(start, start + length))
    }
    if (type === "fdAT") frames.at(-1)!.chunks.push(bytes.subarray(start + 4, start + length))
    state.offset = start + length + 4
    if (type === "IEND") break
  }
  if (!state.count || frames.length !== state.count) throw new Error("APNG frame count does not match acTL.")
  return {
    width: state.width,
    height: state.height,
    plays: state.plays,
    frames: frames.map((frame) => ({
      delay: frame.delay,
      data: unfilter(inflateSync(concat(frame.chunks)), state.width, state.height, 4),
    })),
  }
}

function header(image: PngImage) {
  const ihdr = new Uint8Array(13)
  const ihdrView = new DataView(ihdr.buffer)
  ihdrView.setUint32(0, image.width)
  ihdrView.setUint32(4, image.height)
  ihdr[8] = 8
  ihdr[9] = 6
  return ihdr
}

function filter(image: PngImage) {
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
  return filtered
}

function unfilter(inflated: Uint8Array, width: number, height: number, channels: number) {
  const stride = width * channels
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
  return raw
}

function u32(...values: number[]) {
  const out = new Uint8Array(values.length * 4)
  const view = new DataView(out.buffer)
  values.forEach((value, index) => view.setUint32(index * 4, value))
  return out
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
