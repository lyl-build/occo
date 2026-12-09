import { BoxRenderable, TextRenderable, StyledText, TextAttributes, RGBA, type TextChunk } from "@opentui/core"
import type { Context } from "@opencode/plugin/tui/context"
import { createEffect, createMemo, createSignal, onCleanup, onMount, untrack } from "solid-js"
import { type bindComposer, type Snapshot } from "./composer"
import { automatic, queries, complete, displayHits, type Completion, type prepare } from "./search"
import type { conversationHistory } from "./history"
import { copy } from "./copy"
import { detectBoom, type OptimizeMode } from "./optimize"

type OptimizeRow = {
  kind: "optimize"
  id: string
  mode: OptimizeMode
  icon: string
  title: string
  detail: string
  source: string
}
type MenuRow = OptimizeRow | { kind: "completion"; id: string; item: Completion }

const OPTIMIZE_ROWS: readonly OptimizeRow[] = [
  {
    kind: "optimize",
    id: "optimize:clarify",
    mode: "clarify",
    icon: "✨",
    title: copy.optimizeTitle,
    detail: copy.optimizeDetail,
    source: "",
  },
  {
    kind: "optimize",
    id: "optimize:deeper",
    mode: "deeper",
    icon: "🔥",
    title: copy.deepenTitle,
    detail: copy.deepenDetail,
    source: copy.deepenSource,
  },
  {
    kind: "optimize",
    id: "optimize:ambitious",
    mode: "ambitious",
    icon: "🚀",
    title: copy.ambitiousTitle,
    detail: copy.ambitiousDetail,
    source: copy.ambitiousSource,
  },
]
const OPTIMIZE_TITLE_WIDTH = Math.max(...OPTIMIZE_ROWS.map((row) => Bun.stringWidth(row.title)))
const OPTIMIZE_SOURCE_WIDTH = Math.max(...OPTIMIZE_ROWS.map((row) => Bun.stringWidth(row.source)))

export function suggestions(
  context: Context,
  composer: ReturnType<typeof bindComposer>,
  items: () => ReturnType<typeof prepare>,
  enabled: () => boolean,
  save: (text: string) => void,
  history: Pick<ReturnType<typeof conversationHistory>, "status" | "retry">,
  optimize: (mode: OptimizeMode, target: Snapshot) => void,
) {
  const [open, setOpen] = createSignal(false)
  const colors = createMemo(() => {
    const dialog = context.theme.surface("dialog")
    const footer = context.theme.surface("dialog.footer")
    return {
      ...suggestionPalette(dialog.background.base, dialog.text.formfield.focused, context.themeMode),
      text: dialog.text.base,
      muted: dialog.text.muted,
      selectedMuted: blend(dialog.text.muted, dialog.text.base, 0.5),
      accent: dialog.text.formfield.focused,
      footerBackground: footer.background.base,
      footerText: footer.text.base,
      footerMuted: footer.text.muted,
      footerWarning: footer.text.feedback.warning.base,
    }
  })
  const popup = new BoxRenderable(context.renderer, {
    id: `occo.suggestions.${composer.marker.num}`,
    position: "absolute",
    zIndex: 101,
    visible: false,
    flexDirection: "column",
  })
  let timer: ReturnType<typeof setTimeout> | undefined
  let cooldown = 0
  let snapshot: Snapshot | undefined
  let results: MenuRow[] = []
  let hasBoom = false
  let selected = -1
  let manual = false
  let disposed = false
  let bounds = ""
  let first = 0
  let layoutKey = ""
  let timeColumns = 0
  let now = new Date()
  let railID = 0
  const layouts = new Map<number, StyledText[]>()

  function close(dismissed = false) {
    clearTimeout(timer)
    if (dismissed) cooldown = Date.now() + 3000
    selected = -1
    setOpen(false)
    popup.visible = false
  }

  function paint() {
    if (!open()) return
    const anchor = composer.anchor()
    if (!anchor || anchor.y < 2) return close()
    popup.getChildren().forEach((child) => child.destroyRecursively())
    popup.backgroundColor = colors().surface
    const width = Math.max(1, Math.min(anchor.width, context.renderer.width - anchor.x))
    popup.width = width
    popup.left = Math.max(0, anchor.x)
    const budget = Math.min(8, anchor.y - 1)
    // Reserve the rail, its gap, two emoji columns, one separating space and the right padding.
    const contentWidth = width - 2 - 3 - 2
    const clockWidth = Math.max(0, Math.min(timeColumns, contentWidth - 1 - 12))
    const bodyWidth = Math.max(1, contentWidth - (clockWidth ? clockWidth + 1 : 0))
    // Keep at least 32 description columns before showing the right-hand attribution column.
    const sourceWidth =
      contentWidth >= OPTIMIZE_TITLE_WIDTH + 2 + 32 + 1 + OPTIMIZE_SOURCE_WIDTH ? OPTIMIZE_SOURCE_WIDTH : 0
    const optimizeBodyWidth = Math.max(1, contentWidth - (sourceWidth ? sourceWidth + 1 : 0))
    const key = `${bodyWidth}:${optimizeBodyWidth}:${budget}`
    if (key !== layoutKey) layouts.clear()
    layoutKey = key
    const lines = (index: number) => {
      const cached = layouts.get(index)
      if (cached) return cached
      const row = results[index]
      const value =
        row.kind === "optimize"
          ? optimizePreview(row, optimizeBodyWidth, { muted: colors().muted })
          : preview(row.item, bodyWidth, Math.min(3, budget), {
              muted: colors().muted,
              highlight: colors().highlight,
            })
      layouts.set(index, value)
      return value
    }
    const view = suggestionWindow(results.length, selected, first, budget, (index) => lines(index).length)
    first = view.start
    const background = (position: number) =>
      selected === position ? colors().selected : position % 2 ? colors().stripe : colors().surface
    if (!results.length) {
      const empty = new BoxRenderable(context.renderer, {
        height: 1,
        flexShrink: 0,
        paddingLeft: 2,
        paddingRight: 1,
        backgroundColor: colors().surface,
      })
      empty.add(rail(1, colors().rail))
      empty.add(
        new TextRenderable(context.renderer, {
          content: history.status() === "ready" ? copy.empty : copy.noSuggestions,
          height: 1,
          fg: colors().muted,
          truncate: true,
        }),
      )
      popup.add(empty)
    }
    results.slice(view.start, view.end).forEach((entry, index) => {
      const position = view.start + index
      const highlighted = selected === position
      const content = highlighted
        ? entry.kind === "optimize"
          ? optimizePreview(entry, optimizeBodyWidth, { muted: colors().selectedMuted })
          : preview(entry.item, bodyWidth, Math.min(3, budget), {
              muted: colors().selectedMuted,
              highlight: colors().highlight,
            })
        : lines(position)
      const row = new BoxRenderable(context.renderer, {
        id: `occo.candidate.${position}`,
        height: content.length,
        flexDirection: "row",
        flexShrink: 0,
        paddingLeft: 2,
        paddingRight: 2,
        backgroundColor: background(position),
        onMouseDown(event) {
          event.preventDefault()
          event.stopPropagation()
        },
        onMouseUp(event) {
          event.preventDefault()
          event.stopPropagation()
          if (event.button !== 0) return
          selected = position
          paint()
        },
      })
      row.add(
        new TextRenderable(context.renderer, {
          content: entry.kind === "optimize" ? entry.icon : entry.item.entry.saved ? "⭐" : "💬",
          width: 2,
          height: 1,
          flexShrink: 0,
          selectable: false,
          fg: colors().text,
        }),
      )
      row.add(
        new TextRenderable(context.renderer, {
          content: new StyledText(
            content.flatMap((line, index) => [
              ...(index ? [{ text: "\n", __isChunk: true as const }] : []),
              ...line.chunks,
            ]),
          ),
          height: content.length,
          width: entry.kind === "optimize" ? optimizeBodyWidth : bodyWidth,
          marginLeft: 1,
          flexShrink: 0,
          wrapMode: "none",
          truncate: true,
          selectable: false,
          fg: colors().text,
        }),
      )
      if (entry.kind === "optimize" && sourceWidth && entry.source)
        row.add(
          new TextRenderable(context.renderer, {
            content: entry.source,
            width: sourceWidth,
            marginLeft: 1,
            height: 1,
            flexShrink: 0,
            wrapMode: "none",
            truncate: true,
            selectable: false,
            textAlign: "left",
            fg: highlighted ? colors().selectedMuted : colors().muted,
          }),
        )
      if (entry.kind === "completion" && clockWidth)
        row.add(
          new TextRenderable(context.renderer, {
            content: fitChunks([{ text: formatTime(entry.item.entry.time, now), __isChunk: true }], clockWidth)
              .map((chunk) => chunk.text)
              .join(""),
            width: clockWidth,
            marginLeft: 1,
            height: 1,
            flexShrink: 0,
            wrapMode: "none",
            truncate: true,
            selectable: false,
            textAlign: "right",
            fg: highlighted ? colors().text : colors().muted,
          }),
        )
      row.add(rail(content.length, highlighted ? colors().accent : colors().rail, `occo.bar.${position}`))
      popup.add(row)
    })
    const used = results
      .slice(view.start, view.end)
      .reduce((height, _, index) => height + lines(view.start + index).length, 0)
    if (results.length && used < view.height) {
      const filler = new BoxRenderable(context.renderer, {
        height: view.height - used,
        flexShrink: 0,
        backgroundColor: colors().surface,
      })
      filler.add(rail(view.height - used, colors().rail))
      popup.add(filler)
    }
    const controls = new BoxRenderable(context.renderer, {
      id: "occo.footer",
      flexDirection: "row",
      height: 1,
      flexShrink: 0,
      paddingLeft: 2,
      paddingRight: 2,
      gap: 2,
      backgroundColor: colors().footerBackground,
    })
    controls.add(rail(1, colors().rail))
    const footerMode = selected >= 0 && results[selected]?.kind === "optimize" ? "optimize" : "insert"
    const footer = suggestionFooter(width - 4, selected, results.length, history.status(), footerMode)
    footer.left.forEach((action) =>
      controls.add(
        new TextRenderable(context.renderer, {
          id: `occo.footer.${action.action}`,
          content: new StyledText([
            { text: action.key, fg: colors().footerText, __isChunk: true },
            {
              text: action.label ? ` ${action.label}` : "",
              fg: colors().footerMuted,
              __isChunk: true,
            },
          ]),
          selectable: false,
          height: 1,
          minWidth: 0,
          wrapMode: "none",
          truncate: true,
          flexShrink: 0,
          onMouseDown(event) {
            event.preventDefault()
            event.stopPropagation()
          },
          onMouseUp(event) {
            event.preventDefault()
            event.stopPropagation()
            if (event.button !== 0) return
            if (action.action === "select" && results.length) {
              selected = 0
              paint()
            }
            if (action.action === "insert") accept()
            if (action.action === "close") close(true)
            if (action.action === "save") saveSelected()
          },
        }),
      ),
    )
    if (footer.right)
      controls.add(
        new TextRenderable(context.renderer, {
          id: "occo.footer.state",
          content: footer.right.text,
          fg: footer.right.kind === "failed" ? colors().footerWarning : colors().footerMuted,
          height: 1,
          flexGrow: 1,
          textAlign: "right",
          wrapMode: "none",
          selectable: false,
        }),
      )
    popup.add(controls)
    const height = view.height + 1
    popup.height = height
    // Renderable.height is measured on the next layout pass, not by its setter.
    popup.top = anchor.y - height
    popup.visible = true
    bounds = `${anchor.x}:${anchor.y}:${anchor.width}:${context.renderer.width}:${context.renderer.height}`
  }

  // The rail runs down the menu's left edge into the prompt's own bar; it lives in row padding so clicks reach the row.
  function rail(height: number, color: RGBA, id = `occo.rail.${railID++}`) {
    return new TextRenderable(context.renderer, {
      id,
      position: "absolute",
      left: 0,
      top: 0,
      width: 1,
      height,
      content: Array.from({ length: height }, () => "┃").join("\n"),
      fg: color,
      wrapMode: "none",
      selectable: false,
    })
  }

  function show() {
    const current = composer.current()
    if (!current) return close()
    const boom = detectBoom(current.text, current.cursor, current.marks)
    const previous = selected >= 0 ? results[selected]?.id : undefined
    const changed =
      !open() ||
      !snapshot ||
      snapshot.session !== current.session ||
      hasBoom !== Boolean(boom) ||
      JSON.stringify(queries(snapshot.text, snapshot.cursor)) !== JSON.stringify(queries(current.text, current.cursor))
    hasBoom = Boolean(boom)
    snapshot = current
    const completions: MenuRow[] = complete(items(), current, manual).map((item) => ({
      kind: "completion",
      id: item.entry.id,
      item,
    }))
    results = [...(boom ? OPTIMIZE_ROWS : []), ...completions]
    layouts.clear()
    now = new Date()
    timeColumns = results.reduce((width, row) => {
      if (row.kind !== "completion") return width
      const date = new Date(row.item.entry.time)
      if (!Number.isFinite(date.getTime())) return width
      return Math.max(
        width,
        date.getFullYear() !== now.getFullYear() ? 16 : date.toDateString() !== now.toDateString() ? 11 : 5,
      )
    }, 0)
    const retained = previous ? results.findIndex((item) => item.id === previous) : -1
    selected = changed ? -1 : retained
    if (changed) first = 0
    if (!manual && !results.length) return close()
    setOpen(true)
    paint()
  }

  function refresh() {
    if (disposed) return
    clearTimeout(timer)
    const current = composer.current()
    if (!current) return close()
    if (open()) {
      if (!manual && (!enabled() || !automatic(queries(current.text, current.cursor)))) return close()
      return show()
    }
    if (!enabled() || Date.now() < cooldown || !automatic(queries(current.text, current.cursor))) return
    manual = false
    timer = setTimeout(show, 300)
  }

  function toggle() {
    if (open()) return close(true)
    clearTimeout(timer)
    manual = true
    history.retry()
    snapshot = undefined
    show()
  }

  function accept() {
    const entry = results[selected]
    const target = snapshot
    if (!entry || !target) return
    close(true)
    if (entry.kind === "optimize") {
      optimize(entry.mode, target)
      return
    }
    const result = composer.apply(target, entry.item.edit)
    if (result !== "applied")
      context.ui.toast.show({
        title: copy.brand,
        message: result === "protected" ? copy.protected : copy.stale,
        variant: "warning",
      })
  }

  function saveSelected() {
    const entry = results[selected]
    if (!entry || entry.kind !== "completion") return
    close(true)
    save(entry.item.entry.text)
  }

  context.keymap.layer(() => ({
    priority: 1000,
    target: composer.editor,
    enabled: open(),
    commands: [
      {
        bind: "up",
        run() {
          if (!results.length) return
          selected = selected < 0 ? results.length - 1 : selected - 1
          paint()
        },
      },
      {
        bind: "down",
        run() {
          if (!results.length) return
          selected = selected >= results.length - 1 ? -1 : selected + 1
          paint()
        },
      },
      { bind: "escape", run: () => close(true) },
      {
        bind: "return",
        run() {
          if (selected < 0) {
            close()
            return false
          }
          accept()
        },
      },
      {
        bind: "ctrl+s",
        run() {
          if (selected < 0 || results[selected]?.kind !== "completion") return false
          saveSelected()
        },
      },
    ],
  }))
  createEffect(() => {
    items()
    history.status()
    enabled()
    context.keymap.mode.current()
    context.ui.router.current()
    untrack(refresh)
  })
  createEffect(() => {
    colors()
    layouts.clear()
    untrack(paint)
  })
  onMount(() => {
    context.renderer.root.add(popup)
    context.renderer.setFrameCallback(frame)
    context.renderer.on("resize", paint)
  })
  async function frame() {
    const anchor = composer.anchor()
    if (
      open() &&
      anchor &&
      bounds !== `${anchor.x}:${anchor.y}:${anchor.width}:${context.renderer.width}:${context.renderer.height}`
    )
      paint()
  }
  onCleanup(() => {
    disposed = true
    close()
    context.renderer.removeFrameCallback(frame)
    context.renderer.off("resize", paint)
    popup.destroyRecursively()
  })
  return { refresh, toggle, close }
}

export function shiftLightness(color: RGBA, delta: number) {
  const lightness = (Math.max(color.r, color.g, color.b) + Math.min(color.r, color.g, color.b)) / 2
  const adjusted = Math.max(0, Math.min(1, lightness + delta))
  // Scaling RGB offsets from HSL lightness preserves hue and saturation, including across L = 0.5.
  const scale =
    lightness > 0 && lightness < 1 ? Math.min(adjusted, 1 - adjusted) / Math.min(lightness, 1 - lightness) : 0
  return RGBA.fromValues(
    adjusted + (color.r - lightness) * scale,
    adjusted + (color.g - lightness) * scale,
    adjusted + (color.b - lightness) * scale,
    color.a,
  )
}

// Derived from the dialog surface instead of theme tokens, because many themes give every surface the same color.
export function suggestionPalette(background: RGBA, accent: RGBA, mode: "dark" | "light") {
  const direction = mode === "dark" ? 1 : -1
  // Lift the menu away from the session in the direction the theme raises its own surfaces.
  const surface = shiftLightness(background, direction * (mode === "dark" ? 0.06 : 0.055))
  const stripe = shiftLightness(surface, direction * (mode === "dark" ? 0.06 : 0.055))
  const accentLightness = (Math.max(accent.r, accent.g, accent.b) + Math.min(accent.r, accent.g, accent.b)) / 2
  return {
    surface,
    stripe,
    // Tinting with the focus color keeps the selection distinct even when the theme's selection matches the stripes.
    selected: blend(surface, accent, mode === "dark" ? 0.28 : 0.2),
    // Anchoring the rail above the stripe keeps it visible even when the theme's own border matches the stripe.
    rail: shiftLightness(stripe, direction * 0.16),
    // Clamp highlight lightness so matched text stays readable on both light and dark tinted selections.
    highlight:
      mode === "dark"
        ? accentLightness < 0.8
          ? shiftLightness(accent, 0.8 - accentLightness)
          : accent
        : accentLightness > 0.46
          ? shiftLightness(accent, 0.46 - accentLightness)
          : accent,
  }
}

function blend(from: RGBA, to: RGBA, amount: number) {
  return RGBA.fromValues(
    from.r + (to.r - from.r) * amount,
    from.g + (to.g - from.g) * amount,
    from.b + (to.b - from.b) * amount,
    from.a,
  )
}

export function suggestionFooter(
  width: number,
  selected: number,
  total: number,
  status: "loading" | "ready" | "failed",
  mode: "insert" | "optimize" = "insert",
) {
  const hasSelection = total > 0 && selected >= 0
  const actions = [
    ...(hasSelection
      ? mode === "optimize"
        ? [{ key: "enter", label: copy.optimizeAction, action: "insert" as const }]
        : [
            { key: "enter", label: copy.insert, action: "insert" as const },
            { key: "ctrl+s", label: copy.save, action: "save" as const },
          ]
      : total
        ? [{ key: "↑↓", label: copy.select, action: "select" as const }]
        : []),
    { key: "esc", label: copy.close, action: "close" as const },
  ].map((item) => ({ ...item, label: item.label.toLowerCase() }))
  const primary = actions.filter((item) => item.action !== "save")
  const compact = primary.map((item) => ({ ...item, label: "" }))
  const right =
    status === "loading"
      ? { text: copy.historyLoading, kind: status }
      : status === "failed"
        ? { text: copy.historyFailed, kind: status }
        : total > 1
          ? { text: hasSelection ? `↑↓ ${selected + 1}/${total}` : String(total), kind: status }
          : undefined
  const short = right && {
    kind: right.kind,
    text:
      status === "loading"
        ? copy.historyLoadingShort
        : status === "failed"
          ? copy.historyFailedShort
          : hasSelection
            ? `${selected + 1}/${total}`
            : String(total),
  }
  const essential = compact.slice(0, 1)
  // Ordered layouts preserve whole labels, without truncation or width-specific breakpoints.
  return [
    ...(status === "failed"
      ? [
          {
            left: actions,
            right: {
              text: `${copy.historyFailed} · ${copy.historyRetry}`,
              kind: status,
            },
          },
        ]
      : []),
    { left: actions, right },
    { left: primary, right },
    { left: compact, right },
    { left: compact, right: short },
    ...(status === "ready" ? [{ left: compact, right: undefined }] : []),
    { left: essential, right: short },
    { left: essential, right: undefined },
    { left: [], right: undefined },
  ].find(
    (layout) =>
      Bun.stringWidth(
        [
          ...layout.left.map((item) => item.key + (item.label ? ` ${item.label}` : "")),
          ...(layout.right ? [layout.right.text] : []),
        ].join("  "),
      ) <= Math.max(0, width),
  )!
}

export function optimizePreview(
  row: Pick<OptimizeRow, "title" | "detail">,
  width: number,
  style: { muted: RGBA },
) {
  const gap = Math.max(2, OPTIMIZE_TITLE_WIDTH - Bun.stringWidth(row.title) + 2)
  return [
    new StyledText(
      fitChunks(
        [
          { text: row.title, __isChunk: true, attributes: TextAttributes.BOLD },
          { text: " ".repeat(gap) + row.detail, __isChunk: true, fg: style.muted },
        ],
        width,
      ),
    ),
  ]
}

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" })

export function preview(item: Completion, width: number, limit = 3, style?: { muted: RGBA; highlight: RGBA }) {
  const hits = displayHits(item)
  // Lines after a hard break read as secondary detail; soft-wrapped lines keep their source line's tone.
  const lines: { chunks: TextChunk[]; width: number; detail: boolean }[] = [{ chunks: [], width: 0, detail: false }]
  Array.from(graphemes.segment(item.edit.text)).forEach((part) => {
    if (/^(?:\r\n|\r|\n)$/.test(part.segment)) {
      lines.push({ chunks: [], width: 0, detail: true })
      return
    }
    const text = part.segment === "\t" ? "  " : part.segment
    const columns = Bun.stringWidth(text)
    if (lines.at(-1)!.width && lines.at(-1)!.width + columns > width)
      lines.push({ chunks: [], width: 0, detail: lines.at(-1)!.detail })
    const hit = hits.some((hit) => hit.start <= part.index && hit.end > part.index)
    lines.at(-1)!.chunks.push({
      text,
      __isChunk: true,
      attributes: hit ? TextAttributes.BOLD : 0,
      fg: hit ? style?.highlight : lines.at(-1)!.detail ? style?.muted : undefined,
    })
    lines.at(-1)!.width += columns
  })
  if (lines.length <= limit) return lines.map((line) => new StyledText(line.chunks))
  const prefix = limit === 3 ? "... " : ""
  const suffix =
    lines.length > 3 && Bun.stringWidth(`${prefix} (${lines.length} lines)`) <= width ? ` (${lines.length} lines)` : ""
  const marker = limit === 3 ? prefix : "…"
  const content = fitChunks(
    lines[limit === 3 ? lines.length - 1 : limit - 1].chunks,
    Math.max(0, width - Bun.stringWidth(marker + suffix)),
    limit === 3,
  )
  const muted = (text: string): TextChunk => ({
    text,
    __isChunk: true,
    fg: style?.muted,
    attributes: TextAttributes.DIM,
  })
  return [
    ...lines.slice(0, limit - 1).map((line) => new StyledText(line.chunks)),
    new StyledText(limit === 3 ? [muted(marker), ...content, muted(suffix)] : [...content, muted(marker + suffix)]),
  ]
}

function fitChunks(chunks: readonly TextChunk[], width: number, tail = false) {
  const pieces = chunks.flatMap((chunk) =>
    Array.from(graphemes.segment(chunk.text), (part) => ({
      ...chunk,
      text: part.segment,
    })),
  )
  const result: TextChunk[] = []
  let used = 0
  for (const chunk of tail ? pieces.toReversed() : pieces) {
    const columns = Bun.stringWidth(chunk.text)
    if (used + columns > width) break
    used += columns
    result.push(chunk)
  }
  return tail ? result.reverse() : result
}

export function formatTime(time: number, now: Date) {
  const date = new Date(time)
  if (!Number.isFinite(date.getTime())) return ""
  const clock = `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
  if (date.toDateString() === now.toDateString()) return clock
  const day = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
  return `${date.getFullYear() === now.getFullYear() ? "" : `${date.getFullYear()}-`}${day} ${clock}`
}

export function suggestionWindow(
  total: number,
  selected: number,
  first: number,
  budget: number,
  measure: (index: number) => number,
) {
  if (!total) return { start: 0, end: 0, height: 1 }
  let height = 0
  for (let index = 0; index < total && height < budget; index++) height += measure(index)
  height = Math.max(1, Math.min(budget, height))
  if (selected < 0) {
    const start = Math.max(0, Math.min(first, total - 1))
    let used = 0
    let end = start
    while (end < total && used + measure(end) <= height) used += measure(end++)
    return { start, end, height }
  }
  let start = Math.max(0, Math.min(first, selected))
  // Every candidate occupies at least one row; a distant selection never needs an all-results scan.
  if (selected - start >= height) start = selected - height + 1
  while (
    Array.from({ length: selected - start + 1 }, (_, index) => measure(start + index)).reduce(
      (sum, value) => sum + value,
      0,
    ) > height
  )
    start++
  let used = 0
  let end = start
  while (end < total && used + measure(end) <= height) used += measure(end++)
  return { start, end, height }
}
