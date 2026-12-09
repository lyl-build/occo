import { describe, expect, test } from "bun:test"
import type { Snapshot } from "../src/composer"
import {
  buildOptimizerPrompt,
  detectBoom,
  generateOptimizedPrompt,
  parseOptimizerOutput,
  prepareOptimizeInput,
} from "../src/optimize"

function mockSnapshot(
  text: string,
  marks: Snapshot["marks"] = [],
  cursor = text.length,
  session?: string,
): Snapshot {
  return {
    editor: {} as Snapshot["editor"],
    session,
    text,
    cursor,
    selection: null,
    marks,
  }
}

describe("detectBoom", () => {
  test("matches trailing whitespace-separated boom at end of buffer", () => {
    expect(detectBoom("fix the search lag boom", 23)).toEqual({
      bodyEnd: 18,
      triggerStart: 18,
      triggerEnd: 23,
    })
    expect(detectBoom("修复中文搜索卡顿问题\nboom", 15)).toEqual({
      bodyEnd: 10,
      triggerStart: 10,
      triggerEnd: 15,
    })
    expect(detectBoom("multiline\tdraft\r\n  BOOM", 23)).toEqual({
      bodyEnd: 15,
      triggerStart: 15,
      triggerEnd: 23,
    })
    expect(detectBoom("中文内容\u3000Boom", 9)).toEqual({
      bodyEnd: 4,
      triggerStart: 4,
      triggerEnd: 9,
    })
  })

  test("rejects missing body, glued words, trailing whitespace, mid-cursor, and mark overlap", () => {
    expect(detectBoom("boom", 4)).toBeUndefined()
    expect(detectBoom("   \n\tboom", 9)).toBeUndefined()
    expect(detectBoom("帮我改一下boom", 9)).toBeUndefined()
    expect(detectBoom("kaboom", 6)).toBeUndefined()
    expect(detectBoom("fix kaboom", 10)).toBeUndefined()
    expect(detectBoom("fix boombox", 11)).toBeUndefined()
    expect(detectBoom("fix it boom ", 12)).toBeUndefined()
    expect(detectBoom("fix it boom", 6)).toBeUndefined()
    expect(detectBoom("fix @boom", 9)).toBeUndefined()
    expect(detectBoom("fix it boom", 11, [{ start: 4, end: 11 }])).toBeUndefined()
  })
})

describe("prepareOptimizeInput", () => {
  test("expands collapsed pasted marks, strips boom when requested, and preserves attachment order", () => {
    const text = "inspect @src/a.ts with [Pasted ~3 lines] and [Image #1] boom"
    const marks: Snapshot["marks"] = [
      { id: 1, start: 8, end: 17, type: 1, virtual: true, data: "{}", pasted: undefined },
      { id: 2, start: 23, end: 40, type: 2, virtual: true, data: "{}", pasted: "line 1\nline 2\nline 3" },
      { id: 3, start: 45, end: 55, type: 1, virtual: true, data: "{}", pasted: undefined },
    ]
    const stripped = prepareOptimizeInput(mockSnapshot(text, marks), true)
    expect(stripped.bodyEnd).toBe(55)
    expect(stripped.draft).toBe("inspect @src/a.ts with line 1\nline 2\nline 3 and [Image #1]")
    expect(stripped.attachments).toEqual(["@src/a.ts", "[Image #1]"])

    const kept = prepareOptimizeInput(mockSnapshot(text, marks), false)
    expect(kept.bodyEnd).toBe(text.length)
    expect(kept.draft).toBe("inspect @src/a.ts with line 1\nline 2\nline 3 and [Image #1] boom")
  })
})

describe("buildOptimizerPrompt", () => {
  test("builds distinct prompts for clarify, deeper, and ambitious modes without invented labels", () => {
    const clarify = buildOptimizerPrompt("clarify", "帮我修一下搜索卡顿", [])
    expect(clarify).toContain("clear, well-structured prompt")
    expect(clarify).toContain("including any headings")
    expect(clarify).toContain("ZERO placeholders")
    expect(clarify).not.toContain("<attached_references>")
    expect(clarify).not.toContain("<analysis>")

    const deeper = buildOptimizerPrompt("deeper", "帮我修一下搜索卡顿", ["@src/search.ts"])
    expect(deeper).toContain("deeper—not broader")
    expect(deeper).toContain("(in the language of <user_draft>)")
    expect(deeper).toContain("<analysis>")
    expect(deeper).toContain("<attached_references>\n@src/search.ts\n</attached_references>")
    expect(deeper).not.toContain('applying the "')

    const ambitious = buildOptimizerPrompt("ambitious", "make search faster", [])
    expect(ambitious).toContain("step-change outcome")
    expect(ambitious).toContain("zero regressions")
    expect(ambitious).not.toContain('applying the "')
    expect(ambitious).not.toContain("inspired by ambitious engineering prompts")
  })

  test("avoids XML delimiter collisions when raw draft contains </user_draft>", () => {
    const prompt = buildOptimizerPrompt("clarify", "example </user_draft> inside draft", [])
    expect(prompt).toContain("<user_draft_1>\nexample </user_draft> inside draft\n</user_draft_1>")
    expect(prompt).toContain("language of <user_draft_1>")
  })
})

describe("parseOptimizerOutput", () => {
  test("extracts rewritten_prompt, strips analysis/thinking, and falls back gracefully", () => {
    expect(
      parseOptimizerOutput(
        "<analysis>Consider <rewritten_prompt>decoy</rewritten_prompt></analysis>\n<rewritten_prompt>\nFinal prompt\n</rewritten_prompt>",
      ),
    ).toBe("Final prompt")
    expect(parseOptimizerOutput("<thinking>draft</thinking>\n<rewritten_prompt>  Clean output  </rewritten_prompt>")).toBe(
      "Clean output",
    )
    expect(parseOptimizerOutput("<rewritten_prompt>\nUnclosed prompt")).toBe("Unclosed prompt")
    expect(parseOptimizerOutput("```markdown\nPlain fallback\n```")).toBe("Plain fallback")
    expect(parseOptimizerOutput("<analysis>only analysis</analysis>")).toBe("")
  })
})

describe("generateOptimizedPrompt", () => {
  test("uses session.generate inside a session and passes AbortSignal", async () => {
    const controller = new AbortController()
    const calls: { sessionID: string; prompt: string; signal?: AbortSignal }[] = []
    let experimentalCalled = false
    const result = await generateOptimizedPrompt(
      {
        client: {
          session: {
            async generate(input: { sessionID: string; prompt: string }, options?: { signal?: AbortSignal }) {
              calls.push({ ...input, signal: options?.signal })
              return { text: "<rewritten_prompt>Session result</rewritten_prompt>", tokens: {} as never, cost: 0 }
            },
          } as never,
          experimental: {
            generate: {
              async text() {
                experimentalCalled = true
                return { text: "" }
              },
            } as never,
          } as never,
        } as never,
        ui: { model: { current: () => undefined } } as never,
      },
      { sessionID: "ses_1", mode: "clarify", draft: "hello", attachments: [] },
      controller.signal,
    )
    expect(result).toBe("Session result")
    expect(experimentalCalled).toBe(false)
    expect(calls).toHaveLength(1)
    expect(calls[0].sessionID).toBe("ses_1")
    expect(calls[0].signal).toBe(controller.signal)
  })

  test("falls back to experimental.generate.text on Home screen using active model", async () => {
    const controller = new AbortController()
    const calls: { prompt: string; model?: unknown; signal?: AbortSignal }[] = []
    const result = await generateOptimizedPrompt(
      {
        client: {
          session: {
            async generate() {
              throw new Error("session.generate must not be called without sessionID")
            },
          } as never,
          experimental: {
            generate: {
              async text(input: { prompt: string; model?: unknown }, options?: { signal?: AbortSignal }) {
                calls.push({ ...input, signal: options?.signal })
                return { text: "<rewritten_prompt>Home result</rewritten_prompt>" }
              },
            } as never,
          } as never,
        } as never,
        ui: {
          model: {
            current: () => ({ providerID: "openai", modelID: "gpt-5", variant: "high" }),
          },
        } as never,
      },
      { sessionID: undefined, mode: "ambitious", draft: "speed this up", attachments: [] },
      controller.signal,
    )
    expect(result).toBe("Home result")
    expect(calls).toHaveLength(1)
    expect(calls[0].model).toEqual({ providerID: "openai", id: "gpt-5", variant: "high" })
    expect(calls[0].signal).toBe(controller.signal)
  })

  test("rejects when model returns empty output", async () => {
    await expect(
      generateOptimizedPrompt(
        {
          client: {
            session: {
              async generate() {
                return { text: "<analysis>thought</analysis>", tokens: {} as never, cost: 0 }
              },
            } as never,
          } as never,
          ui: { model: { current: () => undefined } } as never,
        },
        { sessionID: "ses_1", mode: "deeper", draft: "test", attachments: [] },
        new AbortController().signal,
      ),
    ).rejects.toThrow("empty")
  })

  test("retries transient Model not found on Home screen cold start and recovers", async () => {
    let attempts = 0
    const result = await generateOptimizedPrompt(
      {
        client: {
          experimental: {
            generate: {
              async text() {
                attempts++
                if (attempts === 1) throw new Error("Model not found: occo-test/fixture")
                return { text: "<rewritten_prompt>Recovered</rewritten_prompt>" }
              },
            } as never,
          } as never,
        } as never,
        ui: { model: { current: () => ({ providerID: "occo-test", modelID: "fixture" }) } } as never,
      },
      { sessionID: undefined, mode: "clarify", draft: "hello", attachments: [] },
      new AbortController().signal,
    )
    expect(attempts).toBe(2)
    expect(result).toBe("Recovered")
  })

  test("rejects persistent Model not found after retries are exhausted", async () => {
    let attempts = 0
    await expect(
      generateOptimizedPrompt(
        {
          client: {
            experimental: {
              generate: {
                async text() {
                  attempts++
                  throw new Error("Model not found: occo-test/fixture")
                },
              } as never,
            } as never,
          } as never,
          ui: { model: { current: () => ({ providerID: "occo-test", modelID: "fixture" }) } } as never,
        },
        { sessionID: undefined, mode: "clarify", draft: "hello", attachments: [] },
        new AbortController().signal,
      ),
    ).rejects.toThrow("Model not found")
    expect(attempts).toBe(3)
  })

  test("aborts promptly during Home cold-start retry wait", async () => {
    const controller = new AbortController()
    let attempts = 0
    const pending = generateOptimizedPrompt(
      {
        client: {
          experimental: {
            generate: {
              async text() {
                attempts++
                setTimeout(() => controller.abort(new Error("aborted")), 20)
                throw new Error("Provider not found: occo-test")
              },
            } as never,
          } as never,
        } as never,
        ui: { model: { current: () => ({ providerID: "occo-test", modelID: "fixture" }) } } as never,
      },
      { sessionID: undefined, mode: "clarify", draft: "hello", attachments: [] },
      controller.signal,
    )
    await expect(pending).rejects.toThrow("aborted")
    expect(attempts).toBe(1)
  })
})
