import { Plugin } from "@opencode/plugin/tui"
import type { JSX } from "@opentui/solid"
import { createEffect, createMemo, onCleanup, onMount, untrack } from "solid-js"
import { bindComposer, savedText, type Snapshot } from "./composer"
import { createLibrary } from "./library"
import { prepare } from "./search"
import { conversationHistory } from "./history"
import { suggestions } from "./suggestions"
import { libraryDialog } from "./library-dialog"
import { optimizeDialog } from "./optimize-dialog"
import { prepareOptimizeInput, type OptimizeMode } from "./optimize"
import { copy } from "./copy"

export default Plugin.define({
  id: "occo",
  setup(context) {
    const library = createLibrary(context.storage)
    const lifetime = new AbortController()
    let active: { composer: ReturnType<typeof bindComposer>; menu: ReturnType<typeof suggestions> } | undefined
    const failure = (result: string) => {
      if (result !== "applied")
        context.ui.toast.show({
          title: copy.brand,
          message: result === "protected" ? copy.protected : copy.stale,
          variant: "warning",
        })
    }
    const insert = (target: Snapshot, text: string) => {
      if (!active) return failure("stale")
      failure(
        active.composer.apply(target, {
          start: target.selection?.start ?? target.cursor,
          end: target.selection?.end ?? target.cursor,
          text,
        }),
      )
    }
    const replace = (target: Snapshot, text: string) => {
      if (!active) return
      const result = active.composer.applyOptimized(target, text)
      if (result !== "applied")
        context.ui.toast.show({
          title: copy.brand,
          message: result === "protected" ? copy.protected : copy.optimizeStale,
          variant: "warning",
        })
    }
    const runOptimize = (mode: OptimizeMode, provided?: Snapshot, stripBoom = false) => {
      const target = provided ?? active?.composer.current(true, true)
      if (!target) return context.ui.toast.show({ title: copy.brand, message: copy.unavailable, variant: "warning" })
      if (!prepareOptimizeInput(target, stripBoom).draft)
        return context.ui.toast.show({ title: copy.brand, message: copy.noTextToOptimize, variant: "warning" })
      active?.menu.close(true)
      optimizeDialog(context, library, target, mode, stripBoom, replace, lifetime.signal)
    }
    const save = (selection = false) => {
      const target = active?.composer.current(true, true)
      if (!target) return context.ui.toast.show({ title: copy.brand, message: copy.unavailable, variant: "warning" })
      const text = savedText(target, selection)
      if (!text.trim()) return context.ui.toast.show({ title: copy.brand, message: copy.noText, variant: "warning" })
      active?.menu.close(true)
      libraryDialog(context, library, target, insert, lifetime.signal).save(text)
    }
    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "occo.suggestions",
          title: copy.show,
          group: copy.brand,
          palette: true,
          bind: false,
          run: () => active?.menu.toggle(),
        },
        { id: "occo.save", title: copy.saveCurrent, group: copy.brand, palette: true, run: () => save() },
        {
          id: "occo.save-selection",
          title: copy.saveSelection,
          group: copy.brand,
          palette: true,
          run: () => save(true),
        },
        {
          id: "occo.library",
          title: copy.openLibrary,
          group: copy.brand,
          palette: true,
          run() {
            const target = active?.composer.current(true, true)
            active?.menu.close(true)
            void libraryDialog(context, library, target, insert, lifetime.signal).open()
          },
        },
        {
          id: "occo.optimize",
          title: copy.optimizeCurrent,
          group: copy.brand,
          palette: true,
          run: () => runOptimize("clarify", undefined, true),
        },
        {
          id: "occo.deepen",
          title: copy.deepenCurrent,
          group: copy.brand,
          palette: true,
          run: () => runOptimize("deeper", undefined, true),
        },
        {
          id: "occo.ambitious",
          title: copy.ambitiousCurrent,
          group: copy.brand,
          palette: true,
          run: () => runOptimize("ambitious", undefined, true),
        },
        {
          id: "occo.automatic",
          title: library.state.automaticSuggestions ? copy.disable : copy.enable,
          group: copy.brand,
          palette: true,
          run: () =>
            library
              .toggle()
              .catch(() => context.ui.toast.show({ title: copy.brand, message: copy.settingFailed, variant: "error" })),
        },
      ],
    }))
    context.keymap.layer(() => ({ commands: [{ bind: "f12", run: () => active?.menu.toggle() }] }))
    const unmount = context.ui.slot({
      append: "prompt.footer",
      render(input) {
        let refresh = () => {}
        const composer = bindComposer(context, input, () => refresh())
        const history = conversationHistory(context, () => input.sessionID)
        const items = createMemo(() => prepare(history.entries(), library.state.prompts))
        const menu = suggestions(
          context,
          composer,
          items,
          () => library.state.automaticSuggestions,
          (text) => libraryDialog(context, library, composer.current(true, true), insert, lifetime.signal).save(text),
          history,
          (mode, target) => runOptimize(mode, target, true),
        )
        refresh = () => {
          if (composer.current(true)) active = { composer, menu }
          menu.refresh()
        }
        createEffect(() => {
          input.sessionID
          input.mode
          untrack(refresh)
        })
        onMount(() => composer.mount())
        onCleanup(() => {
          if (active?.composer === composer) active = undefined
          composer.dispose()
        })
        return composer.marker as unknown as JSX.Element
      },
    })
    return () => {
      lifetime.abort()
      unmount()
    }
  },
})
