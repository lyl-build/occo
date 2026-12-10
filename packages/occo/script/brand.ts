import assert from "node:assert/strict"
import path from "node:path"
import { Resvg } from "@resvg/resvg-js"
import opentype from "opentype.js"

// Single source of truth for every file in docs/brand. Run `bun run brand` to regenerate,
// or `bun script/brand.ts --check` to verify the committed files are current.
const TAGLINE = "Type less. Prompt better."
const DESCRIPTOR = "Autocomplete and prompt rewriting for OpenCode."
const TITLE = `OCCO — ${TAGLINE} ${DESCRIPTOR}`

const palette = {
  light: { bg: "#F6F5F1", ink: "#0E1116", muted: "#5B616B", accent: "#B45309" },
  dark: { bg: "#0E1116", ink: "#F6F5F1", muted: "#9AA0AA", accent: "#F5A524" },
}
// The tile keeps its own dark palette on every background, so the mark never inverts.
const tile = { light: "#0E1116", dark: "#1B2029", edge: "#2A303B", ink: "#F6F5F1", ghost: "#6B7280", accent: "#F5A524" }

const root = path.resolve(import.meta.dir, "../../..")
const output = path.join(root, "docs/brand")
const fonts = {
  bold: await font(700),
  regular: await font(400),
}

requireContrast()

const files = [
  svg("icon-light", 64, 64, "OCCO", icon(tile.light)),
  svg("icon-dark", 64, 64, "OCCO", icon(tile.dark, tile.edge)),
  svg("icon-mono-black", 64, 64, "OCCO", monoIcon("#000000")),
  svg("icon-mono-white", 64, 64, "OCCO", monoIcon("#FFFFFF")),
  ...["light", "dark"].map((mode) => {
    const p = palette[mode as keyof typeof palette]
    return svg(`wordmark-${mode}`, ...wordmarkSize(), "OCCO", wordmark(p.ink, p.accent))
  }),
  svg("wordmark-mono-black", ...wordmarkSize(), "OCCO", wordmark("#000000", "#000000")),
  svg("wordmark-mono-white", ...wordmarkSize(), "OCCO", wordmark("#FFFFFF", "#FFFFFF")),
  svg("lockup-light", 584, 136, TITLE, lockup(palette.light, tile.light)),
  svg("lockup-dark", 584, 136, TITLE, lockup(palette.dark, tile.dark, tile.edge)),
  svg("social", 1280, 640, TITLE, social()),
  svg(
    "avatar",
    512,
    512,
    "OCCO",
    `<rect width="512" height="512" fill="${tile.light}"/><g transform="translate(-8 0) scale(8)">${glyph()}</g>`,
  ),
]
const outputs = [
  ...files.map((file) => [`${file.name}.svg`, new TextEncoder().encode(file.svg)] as const),
  ...[
    ["icon-light", 512],
    ["icon-dark", 512],
    ["avatar", 512],
    ["social", 1280],
  ].map(
    ([name, width]) => [`${name}.png`, png(files.find((file) => file.name === name)!.svg, width as number)] as const,
  ),
]

const check = process.argv.includes("--check")
const stale = (
  await Promise.all(
    outputs.map(async ([name, bytes]) => {
      const target = path.join(output, name)
      if (!check) return Bun.write(target, bytes).then(() => undefined)
      const file = Bun.file(target)
      if (!(await file.exists())) return name
      return Buffer.compare(Buffer.from(await file.bytes()), Buffer.from(bytes)) === 0 ? undefined : name
    }),
  )
).filter((name) => name !== undefined)
assert.deepEqual(stale, [], `Stale brand assets (run bun run brand): ${stale.join(", ")}`)
console.log(`${check ? "Verified" : "Generated"} ${outputs.length} brand files in docs/brand.`)

// The mark: a prompt chevron, the amber cursor, and a ghost suggestion after it, on a 64-unit grid.
function glyph(ink = tile.ink, accent = tile.accent, ghost = tile.ghost) {
  return (
    `<path d="M15 22 L25 32 L15 42" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect x="30" y="20" width="8" height="24" rx="1.5" fill="${accent}"/>` +
    `<path d="M44 32 H51" stroke="${ghost}" stroke-width="6" stroke-linecap="round"/>`
  )
}

function icon(fill: string, edge?: string) {
  const stroke = edge ? ` stroke="${edge}" stroke-width="1.5"` : ""
  return `<rect x="2" y="2" width="60" height="60" rx="14" fill="${fill}"${stroke}/>${glyph()}`
}

// Single-color icons cut the mark out of the tile; the ghost stays at half strength.
function monoIcon(color: string) {
  return (
    `<mask id="m"><rect width="64" height="64" fill="#fff"/>${glyph("#000", "#000", "#808080")}</mask>` +
    `<rect x="2" y="2" width="60" height="60" rx="14" fill="${color}" mask="url(#m)"/>`
  )
}

function wordmarkSize() {
  const box = fonts.bold.getPath("occo", 0, 0, 64).getBoundingBox()
  return [Math.ceil(fonts.bold.getAdvanceWidth("occo", 64) + 18), Math.ceil(-box.y1 + 8)] as const
}

function wordmark(ink: string, accent: string, x = 0, baseline = wordmarkSize()[1] - 4, size = 64) {
  const cursorX = x + fonts.bold.getAdvanceWidth("occo", size) + size * 0.06
  return (
    text(fonts.bold, "occo", x, baseline, size, ink) +
    `<rect x="${round(cursorX)}" y="${round(baseline - size * 0.56)}" width="${round(size * 0.12)}" height="${round(size * 0.56)}" fill="${accent}"/>`
  )
}

function lockup(p: (typeof palette)["light"], fill: string, edge?: string) {
  return (
    `<g transform="translate(8 16) scale(1.625)">${icon(fill, edge)}</g>` +
    wordmark(p.ink, p.accent, 128, 58, 56) +
    text(fonts.regular, TAGLINE, 130, 92, 22, p.ink) +
    text(fonts.regular, DESCRIPTOR, 130, 118, 15, p.muted)
  )
}

function social() {
  const p = palette.dark
  const row = (y: number, label: string, detail: string) =>
    `<rect x="88" y="${y - 26}" width="4" height="36" rx="2" fill="${tile.ghost}"/>` +
    text(fonts.bold, label, 112, y, 22, p.ink) +
    text(fonts.regular, detail, 112 + fonts.bold.getAdvanceWidth(label, 22) + 18, y, 22, p.muted)
  return (
    `<rect width="1280" height="640" fill="${p.bg}"/>` +
    `<g transform="translate(80 72) scale(2.5)">${icon(tile.dark, tile.edge)}</g>` +
    wordmark(p.ink, p.accent, 270, 172, 112) +
    text(fonts.regular, TAGLINE, 82, 330, 56, p.ink) +
    text(fonts.regular, DESCRIPTOR, 85, 384, 29, p.muted) +
    row(470, "conversation", "complete from any earlier reply") +
    row(518, "saved prompts", "reuse what you wrote before") +
    row(566, "boom", "rewrite a rough draft before sending")
  )
}

function svg(name: string, width: number, height: number, title: string, body: string) {
  return {
    name,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title"><title id="title">${title}</title>${body}</svg>\n`,
  }
}

function text(face: opentype.Font, value: string, x: number, y: number, size: number, fill: string) {
  return `<path fill="${fill}" d="${face.getPath(value, x, y, size).toPathData(1)}"/>`
}

function png(source: string, width: number) {
  return new Resvg(source, { fitTo: { mode: "width", value: width }, font: { loadSystemFonts: false } })
    .render()
    .asPng()
}

async function font(weight: number) {
  return opentype.parse(
    await Bun.file(
      path.join(
        import.meta.dir,
        `../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${weight}-normal.woff`,
      ),
    ).arrayBuffer(),
  )
}

function round(value: number) {
  return Math.round(value * 100) / 100
}

// Text pairs meet WCAG AA (ink AAA); graphic pairs meet the 3:1 non-text minimum.
function requireContrast() {
  const pairs = [
    ...Object.values(palette).flatMap((p) => [
      [p.ink, p.bg, 7] as const,
      [p.muted, p.bg, 4.5] as const,
      [p.accent, p.bg, 4.5] as const,
    ]),
    ...[tile.light, tile.dark].flatMap((fill) => [
      [tile.ink, fill, 7] as const,
      [tile.accent, fill, 4.5] as const,
      [tile.ghost, fill, 3] as const,
    ]),
  ]
  pairs.forEach(([fg, bg, minimum]) =>
    assert.ok(ratio(fg, bg) >= minimum, `${fg} on ${bg} is ${ratio(fg, bg).toFixed(2)}:1, below ${minimum}:1`),
  )
}

function ratio(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high! + 0.05) / (low! + 0.05)
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
