import type { Context } from "@opencode/plugin/tui/context"
import type { ScrollBoxRenderable, TextareaRenderable } from "@opentui/core"
import { useTerminalDimensions } from "@opentui/solid"
import { createSignal, Match, onCleanup, onMount, Switch, untrack } from "solid-js"
import type { Snapshot } from "./composer"
import { copy } from "./copy"
import { DialogBody, DialogFooter, DialogHeader, closeOnAbort, type DialogAction } from "./dialog"
import type { Library } from "./library"
import { generateOptimizedPrompt, prepareOptimizeInput, type OptimizeMode } from "./optimize"

const MODE_COPY = {
  clarify: {
    title: copy.clarifyDialogTitle,
    status: copy.optimizingStatus,
  },
  deeper: {
    title: copy.deeperDialogTitle,
    status: copy.deepeningStatus,
  },
  ambitious: {
    title: copy.ambitiousDialogTitle,
    status: copy.escalatingStatus,
  },
} as const

export function optimizeDialog(
  context: Context,
  library: Library,
  target: Snapshot,
  mode: OptimizeMode,
  stripBoom: boolean,
  apply: (target: Snapshot, text: string) => void,
  signal: AbortSignal,
) {
  if (signal.aborted) return
  const prepared = prepareOptimizeInput(target, stripBoom)
  const labels = MODE_COPY[mode]
  let controller: AbortController | undefined
  let timer: ReturnType<typeof setInterval> | undefined

  const stopRequest = () => {
    clearInterval(timer)
    timer = undefined
    controller?.abort()
    controller = undefined
  }

  context.ui.dialog.show(() => {
    context.ui.dialog.set({ size: "large", centered: true })
    const closeAbort = closeOnAbort(context, signal)
    onCleanup(() => {
      stopRequest()
      closeAbort()
    })
    const dimensions = useTerminalDimensions()
    const dialog = context.theme.surface("dialog")
    const narrow = () => dimensions().width < 60
    const [status, setStatus] = createSignal<"loading" | "ready" | "editing" | "error">("loading")
    const [elapsed, setElapsed] = createSignal(0)
    const [result, setResult] = createSignal("")
    const [error, setError] = createSignal("")
    const [saving, setSaving] = createSignal(false)
    const [lines, setLines] = createSignal(1)
    const [rows, setRows] = createSignal(3)
    let scroll: ScrollBoxRenderable
    let body: TextareaRenderable | undefined

    const start = () => {
      stopRequest()
      if (signal.aborted) return
      const current = new AbortController()
      controller = current
      setElapsed(0)
      setError("")
      setStatus("loading")
      timer = setInterval(() => setElapsed((value) => value + 1), 1000)
      void generateOptimizedPrompt(
        context,
        {
          sessionID: target.session,
          mode,
          draft: prepared.draft,
          attachments: prepared.attachments,
        },
        AbortSignal.any([signal, current.signal]),
      ).then(
        (text) => {
          if (current.signal.aborted || signal.aborted) return
          stopRequest()
          setResult(text)
          setLines(text.split("\n").length)
          setStatus("ready")
        },
        (reason: unknown) => {
          if (current.signal.aborted || signal.aborted) return
          stopRequest()
          setError(formatError(reason))
          setStatus("error")
        },
      )
    }

    const close = () => {
      stopRequest()
      context.ui.dialog.clear()
    }

    const applyResult = (text: string) => {
      if (!text.trim()) {
        context.ui.toast.show({ title: copy.brand, message: copy.optimizeEmpty, variant: "warning" })
        return
      }
      stopRequest()
      context.ui.dialog.clear()
      queueMicrotask(() => apply(target, text))
    }

    const save = () => {
      const state = status()
      if (saving() || (state !== "ready" && state !== "editing")) return
      const text = state === "editing" ? (body?.plainText ?? result()) : result()
      if (state === "editing") setResult(text)
      if (!text.trim()) {
        context.ui.toast.show({ title: copy.brand, message: copy.emptyText, variant: "warning" })
        return
      }
      setSaving(true)
      void library
        .save({ text })
        .then(
          (outcome) => {
            if (signal.aborted) return
            if (outcome.status === "empty")
              return context.ui.toast.show({ title: copy.brand, message: copy.emptyText, variant: "warning" })
            if (outcome.status === "duplicate")
              return context.ui.toast.show({ title: copy.brand, message: copy.duplicate })
            if (outcome.status === "conflict")
              return context.ui.toast.show({ title: copy.brand, message: copy.conflict, variant: "warning" })
            context.ui.toast.show({ title: copy.brand, message: copy.saved })
          },
          () => {
            if (!signal.aborted) context.ui.toast.show({ title: copy.brand, message: copy.failed, variant: "error" })
          },
        )
        .finally(() => setSaving(false))
    }

    const enterEdit = () => {
      if (status() !== "ready") return
      setRows(result().split("\n").length)
      setStatus("editing")
    }

    const leaveEdit = () => {
      if (status() !== "editing") return
      const edited = body?.plainText ?? result()
      setResult(edited)
      setLines(edited.split("\n").length)
      setStatus("ready")
    }

    context.keymap.layer(() => ({
      mode: "modal",
      priority: 1000,
      commands: [
        { bind: "up", enabled: status() === "ready", run: () => scroll.scrollBy(-1) },
        { bind: "down", enabled: status() === "ready", run: () => scroll.scrollBy(1) },
        { bind: "pageup", enabled: status() === "ready", run: () => scroll.scrollBy(-scroll.height) },
        { bind: "pagedown", enabled: status() === "ready", run: () => scroll.scrollBy(scroll.height) },
        {
          bind: "return",
          enabled: status() === "ready" || status() === "error",
          run: () => (status() === "error" ? start() : applyResult(result())),
        },
        {
          bind: "ctrl+r",
          enabled: status() === "editing",
          run: () => applyResult(body?.plainText ?? result()),
        },
        { bind: "ctrl+e", enabled: status() === "ready", run: enterEdit },
        { bind: "ctrl+s", enabled: status() === "ready" || status() === "editing", run: save },
        {
          bind: "escape",
          run: () => (status() === "editing" ? leaveEdit() : close()),
        },
      ],
    }))

    onMount(start)

    const title = () => {
      if (status() === "error") return copy.optimizeFailed
      if (status() === "editing") return copy.editPrompt
      return labels.title
    }

    const metadata = () => {
      const current = status() === "editing" ? (body?.plainText ?? result()) : result()
      return [
        copy.lines(current.split("\n").length),
        copy.chars(Array.from(current).length),
        ...(prepared.attachments.length ? [copy.attachmentsKept(prepared.attachments.length)] : []),
      ].join(" · ")
    }

    const leftActions = (): DialogAction[] => {
      if (status() === "loading") return [{ title: copy.cancel, key: "esc", run: close }]
      if (status() === "error") return [{ title: copy.close, key: "esc", run: close }]
      if (status() === "editing")
        return [
          { title: copy.back, key: "esc", run: leaveEdit },
          { title: saving() ? copy.saving : copy.save, key: saving() ? undefined : "ctrl+s", run: save, disabled: saving() },
        ]
      return [
        { title: copy.discardResult, key: "esc", run: close },
        { title: copy.edit, key: "ctrl+e", run: enterEdit },
        { title: saving() ? copy.saving : copy.save, key: saving() ? undefined : "ctrl+s", run: save, disabled: saving() },
      ]
    }

    const rightActions = (): DialogAction[] => {
      if (status() === "error") return [{ title: copy.retry, key: "enter", run: start }]
      if (status() === "ready") return [{ title: copy.replace, key: "enter", run: () => applyResult(result()) }]
      if (status() === "editing")
        return [{ title: copy.replace, key: "ctrl+r", run: () => applyResult(body?.plainText ?? result()) }]
      return []
    }

    return (
      <DialogBody context={context} narrow={narrow()}>
        <DialogHeader
          context={context}
          title={title()}
          close={() => (status() === "editing" ? leaveEdit() : close())}
        />
        <Switch>
          <Match when={status() === "loading"}>
            <box
              border={["left"]}
              borderStyle="heavy"
              borderColor={dialog.text.formfield.focused}
              paddingLeft={1}
              flexShrink={0}
            >
              <text fg={dialog.text.muted} wrapMode="none" truncate>
                {labels.status(elapsed())}
              </text>
            </box>
          </Match>
          <Match when={status() === "error"}>
            <box
              border={["left"]}
              borderStyle="heavy"
              borderColor={dialog.text.feedback.error.base}
              paddingLeft={1}
              flexShrink={0}
            >
              <text fg={dialog.text.feedback.error.base}>{error()}</text>
            </box>
          </Match>
          <Match when={status() === "ready"}>
            <box
              border={["left"]}
              borderStyle="heavy"
              borderColor={dialog.text.formfield.focused}
              paddingLeft={1}
              flexShrink={0}
            >
              <scrollbox
                ref={(node) => (scroll = node)}
                height={Math.max(1, Math.min(20, dimensions().height - (narrow() ? 18 : 13), lines()))}
              >
                <text
                  onSizeChange={function () {
                    setLines(this.virtualLineCount)
                  }}
                  fg={dialog.text.base}
                >
                  {result()}
                </text>
              </scrollbox>
            </box>
            <text fg={dialog.text.muted} wrapMode="none" truncate>
              {metadata()}
            </text>
          </Match>
          <Match when={status() === "editing"}>
            <EditTextarea
              initial={untrack(result)}
              rows={rows()}
              heightLimit={dimensions().height - (narrow() ? 18 : 13)}
              textColor={dialog.text.base}
              backgroundColor={dialog.background.base}
              borderColor={dialog.text.formfield.focused}
              placeholderColor={dialog.text.muted}
              onReady={(node) => {
                body = node
                setRows(node.virtualLineCount)
              }}
              onChange={(node) => {
                setResult(node.plainText)
                setRows(node.virtualLineCount)
              }}
            />
            <text fg={dialog.text.muted} wrapMode="none" truncate>
              {metadata()}
            </text>
          </Match>
        </Switch>
        <DialogFooter context={context} narrow={narrow()} left={leftActions()} right={rightActions()} />
      </DialogBody>
    )
  })
}

function EditTextarea(props: {
  initial: string
  rows: number
  heightLimit: number
  textColor: ReturnType<Context["theme"]["surface"]>["text"]["base"]
  backgroundColor: ReturnType<Context["theme"]["surface"]>["background"]["base"]
  borderColor: ReturnType<Context["theme"]["surface"]>["text"]["formfield"]["focused"]
  placeholderColor: ReturnType<Context["theme"]["surface"]>["text"]["muted"]
  onReady: (node: TextareaRenderable) => void
  onChange: (node: TextareaRenderable) => void
}) {
  let node: TextareaRenderable
  onMount(() => {
    node.focus()
    node.gotoBufferEnd()
    props.onReady(node)
  })
  return (
    <box border={["left"]} borderStyle="heavy" borderColor={props.borderColor} paddingLeft={1} flexShrink={0}>
      <textarea
        ref={(value) => (node = value)}
        initialValue={props.initial}
        placeholder={copy.placeholder}
        placeholderColor={props.placeholderColor}
        height={Math.max(3, Math.min(props.rows + 1, 14, props.heightLimit))}
        onContentChange={() => props.onChange(node)}
        onSizeChange={() => props.onChange(node)}
        textColor={props.textColor}
        focusedTextColor={props.textColor}
        backgroundColor={props.backgroundColor}
        focusedBackgroundColor={props.backgroundColor}
      />
    </box>
  )
}

function formatError(reason: unknown) {
  if (reason instanceof Error && reason.message === "empty") return copy.optimizeEmpty
  if (reason instanceof Error) {
    const first = reason.message.split("\n")[0]?.trim()
    if (first) return first.slice(0, 160)
  }
  return copy.optimizeError
}
