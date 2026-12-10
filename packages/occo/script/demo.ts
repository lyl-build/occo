import assert from "node:assert/strict"
import path from "node:path"
import { inflateSync } from "node:zlib"
import { Resvg } from "@resvg/resvg-js"
import opentype from "opentype.js"
import { decodeApng, decodePng, encodeApng } from "./png.ts"

// Builds docs/demo-<language>.png: one looping APNG per README language that cycles through the
// framed screenshots with a caption pill in the frame's transparent top margin.
// Run `bun run demo` to regenerate, or `bun script/demo.ts --check` to verify the committed files.
const SHELL_TOP = 80 // frame-screenshots.ts MARGIN: everything from this row down is the framed screenshot
const DELAYS = [3000, 3000, 3000, 4500]
const SCENES = [
  { name: "conversation", en: "Reuse the conversation", zh: "复用对话" },
  { name: "library", en: "Reuse your prompts", zh: "复用提示词" },
  { name: "optimize", en: "Rewrite with boom", zh: "用 boom 重写" },
  { name: "optimize-preview", en: "Preview before you replace", zh: "先预览，再替换" },
]
const color = { pill: "#0E1116", edge: "#2A303B", text: "#F6F5F1", dot: "#5B616B", active: "#F5A524" }

const root = path.resolve(import.meta.dir, "../../..")
const modules = path.join(import.meta.dir, "../node_modules/@fontsource")
const latin = opentype.parse(
  sfnt(await Bun.file(path.join(modules, "jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff")).bytes()),
)
const cjk = await Promise.all(
  [...new Bun.Glob("noto-sans-sc-*-700-normal.woff").scanSync(path.join(modules, "noto-sans-sc/files"))]
    .sort()
    .map(async (file) => opentype.parse(sfnt(await Bun.file(path.join(modules, "noto-sans-sc/files", file)).bytes()))),
)

const check = process.argv.includes("--check")
for (const language of ["en", "zh"] as const) {
  const frames = await Promise.all(
    SCENES.map(async (scene, index) => {
      const framed = decodePng(await Bun.file(path.join(root, "docs", `${scene.name}-${language}-framed.png`)).bytes())
      const layer = decodePng(new Resvg(pill(framed.width, framed.height, index, scene[language])).render().asPng())
      return { ...framed, data: composite(framed.data, layer.data, framed.width) }
    }),
  )
  const target = path.join(root, "docs", `demo-${language}.png`)
  if (!check) await Bun.write(target, encodeApng(frames, DELAYS))
  verify(decodeApng(await Bun.file(target).bytes()), frames, target)
  console.log(`${check ? "Verified" : "Generated"} docs/demo-${language}.png: ${frames.length} scenes.`)
}

function pill(width: number, height: number, active: number, caption: string) {
  const size = 17
  const runs = shape(caption, size)
  const textWidth = runs.reduce((sum, run) => sum + run.advance, 0)
  const dots = SCENES.map((_, index) => index)
  const inner = dots.length * 14 - 6 + 18 + textWidth
  const pillWidth = Math.round(inner + 44)
  const x = Math.round((width - pillWidth) / 2)
  const y = 20
  const textX = x + 22 + dots.length * 14 - 6 + 18
  const glyphs = runs.reduce(
    (state, run) => ({
      x: state.x + run.advance,
      paths: [...state.paths, run.font.getPath(run.text, state.x, y + 26, size).toPathData(1)],
    }),
    { x: textX, paths: [] as string[] },
  )
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect x="${x + 0.5}" y="${y + 0.5}" width="${pillWidth - 1}" height="39" rx="19.5" fill="${color.pill}" stroke="${color.edge}"/>` +
    dots
      .map(
        (index) =>
          `<circle cx="${x + 26 + index * 14}" cy="${y + 20}" r="4" fill="${index === active ? color.active : color.dot}"/>`,
      )
      .join("") +
    `<path fill="${color.text}" d="${glyphs.paths.join("")}"/></svg>`
  )
}

// Splits a caption into runs: JetBrains Mono for ASCII, the Noto Sans SC subset that has the glyph otherwise.
function shape(text: string, size: number) {
  return [...text].reduce(
    (runs, char) => {
      const font = char.charCodeAt(0) < 128 ? latin : cjk.find((face) => face.charToGlyphIndex(char) > 0)
      assert.ok(font, `No caption font covers ${JSON.stringify(char)}`)
      const last = runs.at(-1)
      if (last && last.font === font) {
        last.text += char
        last.advance = font.getAdvanceWidth(last.text, size)
        return runs
      }
      return [...runs, { font, text: char, advance: font.getAdvanceWidth(char, size) }]
    },
    [] as { font: opentype.Font; text: string; advance: number }[],
  )
}

// Straight-alpha "over" composite. The pill lives above SHELL_TOP, so screenshot pixels are untouched.
function composite(base: Uint8Array, layer: Uint8Array, width: number) {
  const out = base.slice()
  for (let i = 0; i < layer.length; i += 4) {
    const alpha = layer[i + 3] / 255
    if (!alpha) continue
    assert.ok(i / 4 / width < SHELL_TOP, "Caption pill overlaps the framed screenshot")
    const below = (out[i + 3] / 255) * (1 - alpha)
    const total = alpha + below
    for (let c = 0; c < 3; c++) out[i + c] = Math.round((layer[i + c] * alpha + out[i + c] * below) / total)
    out[i + 3] = Math.round(total * 255)
  }
  return out
}

// opentype.js's bundled inflater rejects some Noto WOFF tables, so unpack WOFF 1.0 with zlib first.
function sfnt(woff: Uint8Array) {
  const view = new DataView(woff.buffer, woff.byteOffset, woff.byteLength)
  assert.equal(view.getUint32(0), 0x774f4646, "Expected a WOFF 1.0 font")
  const count = view.getUint16(12)
  const tables = Array.from({ length: count }, (_, index) => {
    const entry = 44 + index * 20
    const offset = view.getUint32(entry + 4)
    const compressed = view.getUint32(entry + 8)
    const original = view.getUint32(entry + 12)
    const raw = woff.subarray(offset, offset + compressed)
    return {
      tag: view.getUint32(entry),
      checksum: view.getUint32(entry + 16),
      data: compressed < original ? new Uint8Array(inflateSync(raw)) : raw,
    }
  })
  const directory = 12 + count * 16
  const offsets = tables.reduce(
    (list, table) => [...list, list.at(-1)! + Math.ceil(table.data.length / 4) * 4],
    [directory],
  )
  const out = new Uint8Array(offsets.at(-1)!)
  const outView = new DataView(out.buffer)
  outView.setUint32(0, view.getUint32(4))
  outView.setUint16(4, count)
  tables.forEach((table, index) => {
    outView.setUint32(12 + index * 16, table.tag)
    outView.setUint32(16 + index * 16, table.checksum)
    outView.setUint32(20 + index * 16, offsets[index])
    outView.setUint32(24 + index * 16, table.data.length)
    out.set(table.data, offsets[index])
  })
  return out.buffer
}

function verify(
  decoded: ReturnType<typeof decodeApng>,
  frames: { width: number; height: number; data: Uint8Array }[],
  target: string,
) {
  const stale = `Stale ${path.relative(root, target)} (run bun run demo)`
  assert.equal(decoded.plays, 0, "The demo loops forever")
  assert.deepEqual(
    decoded.frames.map((frame) => frame.delay),
    DELAYS,
    stale,
  )
  assert.equal(decoded.width, frames[0].width, stale)
  assert.equal(decoded.height, frames[0].height, stale)
  // Compare decoded pixels, not bytes: zlib output may differ across platforms and Bun versions.
  decoded.frames.forEach((frame, index) =>
    assert.ok(Buffer.from(frame.data).equals(Buffer.from(frames[index].data)), `${stale}: scene ${index + 1} differs`),
  )
}
