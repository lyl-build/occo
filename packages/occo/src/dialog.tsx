import type { Context } from "@opencode/plugin/tui/context"
import type { JSX } from "@opentui/solid"
import { For, Show } from "solid-js"

export type DialogAction = { title: string; key?: string; run: () => void; disabled?: boolean }

// Custom dialogs mirror the host's default dialog chrome: plain title, 4-column inset (2 when narrow), no top padding of their own.
export function DialogBody(props: { context: Context; narrow: boolean; children: JSX.Element }) {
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

export function DialogHeader(props: { context: Context; title: string; close: () => void }) {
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

export function DialogFooter(props: { context: Context; narrow: boolean; left: DialogAction[]; right: DialogAction[] }) {
  const dialog = props.context.theme.surface("dialog")
  const group = (actions: DialogAction[]) => (
    <box flexDirection={props.narrow ? "column" : "row"} gap={props.narrow ? 0 : 2} flexShrink={0}>
      <For each={actions}>
        {(action) => (
          <text onMouseUp={() => !action.disabled && action.run()} wrapMode="none" flexShrink={0}>
            <Show when={action.key}>
              <span style={{ fg: action.disabled ? dialog.text.muted : dialog.text.base }}>
                {action.key?.toLowerCase()}
              </span>
            </Show>
            <span style={{ fg: dialog.text.muted }}>{`${action.key ? " " : ""}${action.title.toLowerCase()}`}</span>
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

export function closeOnAbort(context: Context, signal: AbortSignal) {
  const close = () => context.ui.dialog.clear()
  signal.addEventListener("abort", close, { once: true })
  return () => signal.removeEventListener("abort", close)
}
