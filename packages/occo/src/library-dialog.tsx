import type { Context } from "@opencode/plugin/tui/context"
import type { TextareaRenderable, ScrollBoxRenderable } from "@opentui/core"
import { createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { useTerminalDimensions, type JSX } from "@opentui/solid"
import { copy } from "./copy"
import type { Library, SavedPrompt } from "./library"
import { prepare, rank } from "./search"
import { formatTime } from "./suggestions"
import type { Snapshot } from "./composer"

export function libraryDialog(
  context: Context,
  library: Library,
  target: Snapshot | undefined,
  insert: (target: Snapshot, text: string) => void,
  signal: AbortSignal,
) {
  let current: string | undefined
  const preview = (prompt: SavedPrompt) => {
    if (signal.aborted) return
    current = prompt.id
    context.ui.dialog.show(() => {
      context.ui.dialog.set({ size: "large", centered: true })
      onCleanup(closeOnAbort(context, signal))
      const dimensions = useTerminalDimensions()
      const dialog = context.theme.surface("dialog")
      const narrow = () => dimensions().width < 60
      const [lines, setLines] = createSignal(prompt.text.split("\n").length)
      let scroll: ScrollBoxRenderable
      context.keymap.layer(() => ({
        mode: "modal",
        priority: 1000,
        commands: [
          { bind: "up", run: () => scroll.scrollBy(-1) },
          { bind: "down", run: () => scroll.scrollBy(1) },
          { bind: "pageup", run: () => scroll.scrollBy(-scroll.height) },
          { bind: "pagedown", run: () => scroll.scrollBy(scroll.height) },
          { bind: "ctrl+r", enabled: Boolean(target), run: () => apply(prompt) },
          { bind: "ctrl+e", run: () => edit(prompt.text, prompt, true) },
          {
            bind: "escape",
            run: () => {
              void browse()
            },
          },
        ],
      }))
      return (
        <DialogBody context={context} narrow={narrow()}>
          <Header context={context} title={copy.preview} close={() => void browse()} />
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
                {prompt.text}
              </text>
            </scrollbox>
          </box>
          <text fg={dialog.text.muted} wrapMode="none" truncate>
            {[
              copy.lines(prompt.text.split("\n").length),
              copy.chars(Array.from(prompt.text).length),
              copy.savedAt(formatTime(prompt.updatedAt, new Date())),
            ].join(" · ")}
          </text>
          <Footer
            context={context}
            narrow={narrow()}
            left={[
              { title: copy.back, key: "esc", run: () => void browse() },
              { title: copy.edit, key: "ctrl+e", run: () => edit(prompt.text, prompt, true) },
            ]}
            right={
              target
                ? [
                    {
                      title: target.selection ? copy.replaceSelection : copy.insert,
                      key: "ctrl+r",
                      run: () => apply(prompt),
                    },
                  ]
                : []
            }
          />
        </DialogBody>
      )
    })
  }
  const apply = (prompt: SavedPrompt) => {
    if (!target) return context.ui.toast.show({ title: copy.brand, message: copy.unavailable, variant: "warning" })
    context.ui.dialog.clear()
    queueMicrotask(() => insert(target, prompt.text))
  }
  const edit = (text = "", expected?: SavedPrompt, fromPreview = false) => {
    if (expected) current = expected.id
    return promptForm(
      context,
      library,
      text,
      expected,
      (saved) => {
        if (saved) return preview(saved)
        if (fromPreview && expected) return preview(expected)
        void browse()
      },
      signal,
      !expected ? copy.newPrompt : undefined,
    )
  }
  const browse = async () => {
    if (signal.aborted) return
    const prompts = library.state.prompts.map((prompt) => ({ ...prompt })).toSorted((a, b) => b.updatedAt - a.updatedAt)
    const prepared = prepare([], prompts)
    const now = new Date()
    const options = prompts.map((prompt, index) => ({
      title: (prepared[index].readable || prompt.text).replace(/\s+/g, " ").trim(),
      // The host right-aligns the footer and drops it when the row is too narrow.
      footer: [
        ...(prompt.text.split("\n").length > 1 ? [copy.lines(prompt.text.split("\n").length)] : []),
        formatTime(prompt.updatedAt, now),
      ].join(" · "),
      value: prompt,
    }))
    const byID = new Map(options.map((option) => [`saved:${option.value.id}`, option]))
    const pending = context.ui.dialog.select({
      title: copy.library,
      placeholder: prompts.length ? copy.search : copy.emptyLibrary,
      options,
      current: prompts.find((prompt) => prompt.id === current),
      search: (query) => rank(prepared, query).map((item) => byID.get(item.entry.id)!),
      actions: [
        { bind: "ctrl+a", title: copy.newAction, selection: "none", onTrigger: () => edit() },
        { bind: "ctrl+e", title: copy.edit, onTrigger: (prompt) => edit(prompt.text, prompt) },
        {
          bind: "ctrl+d",
          title: copy.delete,
          onTrigger: (prompt) => {
            current = prompt.id
            const pending = context.ui.dialog.confirm({
              title: copy.deletePrompt,
              message: Array.from(prompt.text.replace(/\s+/g, " ").trim()).slice(0, 120).join(""),
              label: { confirm: copy.delete, cancel: copy.cancel },
            })
            const stop = closeOnAbort(context, signal)
            void pending.then(async (confirmed) => {
              stop()
              if (signal.aborted) return
              if (confirmed)
                await library.remove(prompt).then(
                  (removed) => {
                    if (!removed)
                      context.ui.toast.show({ title: copy.brand, message: copy.conflict, variant: "warning" })
                    if (removed)
                      current = prompts[prompts.indexOf(prompt) + 1]?.id ?? prompts[prompts.indexOf(prompt) - 1]?.id
                  },
                  () => context.ui.toast.show({ title: copy.brand, message: copy.deleteFailed, variant: "error" }),
                )
              void browse()
            })
          },
        },
        ...(target
          ? [
              {
                bind: "ctrl+r",
                title: target.selection ? copy.replaceSelection : copy.insert,
                onTrigger: apply,
              },
            ]
          : []),
      ],
    })
    // The host groups selection actions on the right; a large dialog keeps the whole footer on one row.
    context.ui.dialog.set({ size: "large" })
    const stop = closeOnAbort(context, signal)
    const selected = await pending
    stop()
    if (signal.aborted) return
    if (selected) preview(selected)
  }
  return {
    open: browse,
    save: (text: string) => promptForm(context, library, text, undefined, () => {}, signal, copy.saveToLibrary, true),
  }
}

export function promptForm(
  context: Context,
  library: Library,
  initial: string,
  expected: SavedPrompt | undefined,
  done: (prompt?: SavedPrompt) => void,
  signal: AbortSignal,
  title: string = expected ? copy.editPrompt : copy.saveToLibrary,
  notify = false,
) {
  let text = initial
  let finishing = false
  let busy = false
  const show = () => {
    if (signal.aborted) return
    context.ui.dialog.show(
      () => {
        context.ui.dialog.set({ size: "large", centered: true })
        onCleanup(closeOnAbort(context, signal))
        const dimensions = useTerminalDimensions()
        const dialog = context.theme.surface("dialog")
        const narrow = () => dimensions().width < 60
        const [error, setError] = createSignal("")
        const [pending, setPending] = createSignal(false)
        const [draft, setDraft] = createSignal(text)
        const [rows, setRows] = createSignal(text.split("\n").length)
        let body: TextareaRenderable
        const save = (asNew = false) => {
          if (busy) return
          text = body.plainText
          busy = true
          setPending(true)
          void library
            .save({ text }, asNew ? undefined : expected)
            .then(
              (result) => {
                if (signal.aborted) return
                if (result.status === "empty") return setError(copy.emptyText)
                if (result.status === "conflict") return setError(copy.conflict)
                finishing = true
                context.ui.dialog.clear()
                if (result.status === "duplicate") context.ui.toast.show({ title: copy.brand, message: copy.duplicate })
                if (notify && result.status !== "duplicate")
                  context.ui.toast.show({ title: copy.brand, message: copy.saved })
                done(result.prompt)
              },
              () => setError(copy.failed),
            )
            .finally(() => {
              busy = false
              setPending(false)
            })
        }
        const cancel = () => {
          text = body.plainText
          if (!busy) context.ui.dialog.clear()
        }
        const changed = () => {
          text = body.plainText
          setDraft(text)
          setRows(body.virtualLineCount)
        }
        context.keymap.layer(() => ({
          mode: "modal",
          priority: 1000,
          commands: [
            { bind: "ctrl+s", run: () => save() },
            { bind: "ctrl+o", enabled: error() === copy.conflict, run: () => save(true) },
            { bind: "escape", run: cancel },
          ],
        }))
        onMount(() => {
          body.focus()
          setRows(body.virtualLineCount)
        })
        return (
          <DialogBody context={context} narrow={narrow()}>
            <Header context={context} title={title} close={cancel} />
            <box
              border={["left"]}
              borderStyle="heavy"
              borderColor={dialog.text.formfield.focused}
              paddingLeft={1}
              flexShrink={0}
            >
              <textarea
                ref={(node) => (body = node)}
                initialValue={text}
                placeholder={copy.placeholder}
                placeholderColor={dialog.text.muted}
                // Grow with the draft (plus a spare row for the cursor) instead of opening a mostly empty box.
                height={Math.max(
                  3,
                  Math.min(
                    rows() + 1,
                    14,
                    dimensions().height -
                      (narrow() ? 18 : 13) -
                      (error()
                        ? Math.ceil(
                            Bun.stringWidth(error()) /
                              Math.max(1, Math.min(88, dimensions().width - 4) - (narrow() ? 4 : 8)),
                          ) - 1
                        : 0),
                  ),
                )}
                onContentChange={changed}
                onSizeChange={() => setRows(body.virtualLineCount)}
                textColor={dialog.text.base}
                focusedTextColor={dialog.text.base}
                backgroundColor={dialog.background.base}
                focusedBackgroundColor={dialog.background.base}
              />
            </box>
            <Show
              when={error()}
              fallback={
                <text fg={dialog.text.muted} wrapMode="none" truncate>
                  {draft().trim()
                    ? `${copy.lines(draft().split("\n").length)} · ${copy.chars(Array.from(draft()).length)}`
                    : copy.local}
                </text>
              }
            >
              <text fg={dialog.text.feedback.error.base}>{error()}</text>
            </Show>
            <Footer
              context={context}
              narrow={narrow()}
              left={[
                { title: copy.cancel, key: "esc", run: cancel },
                ...(error() === copy.conflict ? [{ title: copy.saveAsNew, key: "ctrl+o", run: () => save(true) }] : []),
              ]}
              right={[
                pending()
                  ? { title: copy.saving, run: () => {}, disabled: true }
                  : { title: copy.save, key: "ctrl+s", run: () => save() },
              ]}
            />
          </DialogBody>
        )
      },
      () =>
        queueMicrotask(() => {
          if (finishing || signal.aborted) return
          if (busy) return show()
          if (text === initial) return done()
          const pending = context.ui.dialog.confirm({
            title: copy.discard,
            message: copy.discardMessage,
            label: { confirm: copy.discardAction, cancel: copy.keepEditing },
          })
          const stop = closeOnAbort(context, signal)
          void pending.then((discard) => {
            stop()
            if (signal.aborted) return
            if (discard) return done()
            show()
          })
        }),
    )
  }
  show()
}

type Action = { title: string; key?: string; run: () => void; disabled?: boolean }

// Custom dialogs mirror the host's default dialog chrome: plain title, 4-column inset (2 when narrow), no top padding of their own.
function DialogBody(props: { context: Context; narrow: boolean; children: JSX.Element }) {
  return (
    <box
      paddingLeft={props.narrow ? 2 : 4}
      paddingRight={props.narrow ? 2 : 4}
      gap={1}
      backgroundColor={props.context.theme.surface("dialog").background.base}
    >
      {props.children}
    </box>
  )
}

function Header(props: { context: Context; title: string; close: () => void }) {
  const dialog = props.context.theme.surface("dialog")
  return (
    <box flexDirection="row" justifyContent="space-between" gap={2} flexShrink={0}>
      <text fg={dialog.text.base} wrapMode="none" truncate>
        {props.title}
      </text>
      <text onMouseUp={props.close} fg={dialog.text.muted} flexShrink={0}>
        esc
      </text>
    </box>
  )
}

function Footer(props: { context: Context; narrow: boolean; left: Action[]; right: Action[] }) {
  const dialog = props.context.theme.surface("dialog")
  const group = (actions: Action[]) => (
    <box flexDirection={props.narrow ? "column" : "row"} gap={props.narrow ? 0 : 2} flexShrink={0}>
      <For each={actions}>
        {(action) => (
          <text onMouseUp={() => !action.disabled && action.run()} wrapMode="none" flexShrink={0}>
            <span style={{ fg: action.disabled ? dialog.text.muted : dialog.text.base }}>{action.title}</span>
            <Show when={action.key}>
              <span style={{ fg: dialog.text.muted }}> {action.key}</span>
            </Show>
          </text>
        )}
      </For>
    </box>
  )
  // The band bleeds to the dialog edges like the host footer; primary actions sit on the right.
  return (
    <box
      flexDirection={props.narrow ? "column" : "row"}
      justifyContent="space-between"
      flexShrink={0}
      marginLeft={props.narrow ? -2 : -4}
      marginRight={props.narrow ? -2 : -4}
      paddingLeft={props.narrow ? 2 : 4}
      paddingRight={props.narrow ? 2 : 4}
      paddingTop={1}
      paddingBottom={1}
      backgroundColor={dialog.background.raised.high}
    >
      {group(props.left)}
      {group(props.right)}
    </box>
  )
}

function closeOnAbort(context: Context, signal: AbortSignal) {
  const close = () => context.ui.dialog.clear()
  signal.addEventListener("abort", close, { once: true })
  return () => signal.removeEventListener("abort", close)
}
