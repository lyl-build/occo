import { spawn } from "node:child_process"
import { chmodSync, existsSync } from "node:fs"
import path from "node:path"
import { dpiToPhys, encodePng } from "./png.ts"

type Layout = {
  Width: number
  Height: number
  Cols: number
  Rows: number
  PixelWidth: number
  PixelHeight: number
  DPI: number
  CellWidth: number
  CellHeight: number
}

type WindowState = {
  Class: string
  Socket: string
  PaneId: number
  WindowId: string
  Pid: number
  Capture?: Layout
}

type WezPane = {
  pane_id: number
  size: {
    rows: number
    cols: number
    pixel_width: number
    pixel_height: number
    dpi: number
  }
}

const args = parseArgs(process.argv.slice(2))
const action = requireArg(args, "action")
const stateDir = requireArg(args, "state-dir")
const wezterm = process.env.OCCO_WEZTERM_BIN || "wezterm"
const stateFile = path.join(stateDir, "window.json")

await main()

async function main() {
  if (action === "launch") return launch()
  if (action === "input") return sendInput(requireArg(args, "text-base64"))
  if (action === "capture") return captureWindow(requireArg(args, "output"))
  if (action === "close") return closeWindow()
  throw new Error(`Unsupported action: ${action}`)
}

async function launch() {
  if (!process.env.DISPLAY) throw new Error("Linux screenshot capture requires an X11 DISPLAY.")
  const token = `occo-readme-${crypto.randomUUID().replaceAll("-", "").slice(0, 8)}`
  const runtime = (await Bun.file(path.join(stateDir, "runtime.json")).json()) as {
    executable: string
    directory: string
    environment: Record<string, string>
  }
  const launcherPath = path.join(stateDir, "launch.sh")
  const socketFile = path.join(stateDir, "wezterm.socket")
  const envExports = Object.entries(runtime.environment).map(([key, value]) => `export ${key}=${shellQuote(value)}`)
  const launcher = [
    "#!/bin/sh",
    "set -eu",
    `printf '%s\\n%s\\n' "\${WEZTERM_UNIX_SOCKET:-}" "\${WEZTERM_PANE:-}" > ${shellQuote(`${socketFile}.next`)}`,
    `mv ${shellQuote(`${socketFile}.next`)} ${shellQuote(socketFile)}`,
    "unset OPENCODE_CLI_CONFIG_CONTENT OPENCODE_CONFIG_CONTENT",
    ...envExports,
    `cd ${shellQuote(runtime.directory)}`,
    `exec ${shellQuote(runtime.executable)} --standalone`,
    "",
  ].join("\n")
  await Bun.write(launcherPath, launcher)
  chmodSync(launcherPath, 0o755)

  // Always start an isolated WezTerm process with a unique WM_CLASS so existing sessions are never touched.
  const child = spawn(
    wezterm,
    [
      "--config",
      "enable_tab_bar=false",
      "--config",
      'window_close_confirmation="NeverPrompt"',
      "start",
      "--always-new-process",
      "--no-auto-connect",
      "--class",
      token,
      "--",
      launcherPath,
    ],
    {
      cwd: runtime.directory,
      detached: true,
      stdio: "ignore",
    },
  )
  child.unref()
  if (!child.pid) throw new Error("Failed to launch isolated WezTerm window.")

  let socket: string | undefined
  let pane: WezPane | undefined
  let windowId: string | undefined
  for (let attempt = 0; attempt < 100 && (!socket || !pane || !windowId); attempt++) {
    await Bun.sleep(100)
    if (!socket && existsSync(socketFile)) {
      const [sock] = (await Bun.file(socketFile).text()).trim().split("\n")
      if (sock) socket = sock
    }
    if (socket && !pane) pane = tryListPane(socket)
    if (!windowId) windowId = findWindowId(token)
  }
  if (!socket || !pane || !windowId) {
    if (socket && pane) killPane(socket, pane.pane_id)
    killPid(child.pid)
    throw new Error("Could not identify the isolated WezTerm demonstration window.")
  }

  await Bun.write(
    stateFile,
    JSON.stringify({ Class: token, Socket: socket, PaneId: pane.pane_id, WindowId: windowId, Pid: child.pid }, null, 2),
  )
  await Bun.sleep(2000)

  const layout = readLayout(socket, pane.pane_id, windowId)
  await Bun.write(
    stateFile,
    JSON.stringify(
      { Class: token, Socket: socket, PaneId: pane.pane_id, WindowId: windowId, Pid: child.pid, Capture: layout },
      null,
      2,
    ),
  )
  console.log(
    `Default terminal: ${layout.Width}x${layout.Height}, DPI ${layout.DPI}, ${layout.Cols}x${layout.Rows}, cells ${layout.CellWidth.toFixed(2)}x${layout.CellHeight.toFixed(2)}.`,
  )
}

async function sendInput(textBase64: string) {
  const state = await readState()
  assertMatchingLayout(state.Capture!, readLayout(state.Socket, state.PaneId, state.WindowId))
  const text = Buffer.from(textBase64, "base64")
  const result = Bun.spawnSync(
    [wezterm, "cli", "--no-auto-start", "send-text", "--pane-id", String(state.PaneId), "--no-paste"],
    { env: { ...process.env, WEZTERM_UNIX_SOCKET: state.Socket }, stdin: text, stderr: "pipe", stdout: "pipe" },
  )
  if (result.exitCode !== 0)
    throw new Error(`Could not send input to WezTerm pane: ${new TextDecoder().decode(result.stderr).trim()}`)
}

async function captureWindow(output: string) {
  const state = await readState()
  const actual = readLayout(state.Socket, state.PaneId, state.WindowId)
  assertMatchingLayout(state.Capture!, actual)
  const xwd = Bun.spawnSync(["xwd", "-id", state.WindowId, "-silent"], { stdout: "pipe", stderr: "pipe" })
  if (xwd.exitCode !== 0)
    throw new Error(`Could not capture demonstration window: ${new TextDecoder().decode(xwd.stderr).trim()}`)
  const image = decodeXwd(xwd.stdout)
  if (image.width !== actual.Width || image.height !== actual.Height)
    throw new Error(`Captured dimensions differ: expected ${actual.Width}x${actual.Height}, got ${image.width}x${image.height}.`)
  await Bun.write(output, encodePng({ width: image.width, height: image.height, data: image.data, phys: dpiToPhys(actual.DPI) }))
  await Bun.write(`${output}.layout.json`, JSON.stringify(actual, null, 2))
}

async function closeWindow() {
  if (!existsSync(stateFile)) return
  const state = await readState()
  killPane(state.Socket, state.PaneId)
  await Bun.sleep(200)
  killPid(state.Pid)
}

function killPane(socket: string, paneId: number) {
  Bun.spawnSync([wezterm, "cli", "--no-auto-start", "kill-pane", "--pane-id", String(paneId)], {
    env: { ...process.env, WEZTERM_UNIX_SOCKET: socket },
    stdout: "ignore",
    stderr: "ignore",
  })
}

function killPid(pid: number) {
  try {
    process.kill(pid, "SIGTERM")
  } catch {
    // Process already exited.
  }
}

async function readState(): Promise<WindowState> {
  return (await Bun.file(stateFile).json()) as WindowState
}

function tryListPane(socket: string): WezPane | undefined {
  const result = Bun.spawnSync([wezterm, "cli", "--no-auto-start", "list", "--format", "json"], {
    env: { ...process.env, WEZTERM_UNIX_SOCKET: socket },
    stdout: "pipe",
    stderr: "pipe",
  })
  if (result.exitCode !== 0) return undefined
  const panes = JSON.parse(new TextDecoder().decode(result.stdout)) as WezPane[]
  if (panes.length !== 1) return undefined
  return panes[0]
}

function findWindowId(token: string): string | undefined {
  const tree = Bun.spawnSync(["xwininfo", "-root", "-tree"], { stdout: "pipe", stderr: "pipe" })
  if (tree.exitCode !== 0) return undefined
  const candidates = new TextDecoder()
    .decode(tree.stdout)
    .split("\n")
    .filter((line) => line.includes(`"${token}"`))
    .map((line) => line.trim().match(/^(0x[0-9a-f]+)\b/i)?.[1])
    .filter((id): id is string => Boolean(id))

  let best: { id: string; area: number } | undefined
  for (const id of candidates) {
    const info = inspectWindow(id)
    if (!info || !info.viewable || info.width < 100 || info.height < 100) continue
    const area = info.width * info.height
    if (!best || area > best.area) best = { id, area }
  }
  return best?.id
}

function inspectWindow(id: string): { width: number; height: number; viewable: boolean } | undefined {
  const result = Bun.spawnSync(["xwininfo", "-id", id], { stdout: "pipe", stderr: "pipe" })
  if (result.exitCode !== 0) return undefined
  const text = new TextDecoder().decode(result.stdout)
  const width = Number(text.match(/^\s*Width:\s*(\d+)/m)?.[1] ?? 0)
  const height = Number(text.match(/^\s*Height:\s*(\d+)/m)?.[1] ?? 0)
  const viewable = /^\s*Map State:\s*IsViewable\b/m.test(text)
  if (!width || !height) return undefined
  return { width, height, viewable }
}

function readLayout(socket: string, paneId: number, windowId: string): Layout {
  const pane = tryListPane(socket)
  if (!pane || pane.pane_id !== paneId) throw new Error("The demonstration terminal pane is unavailable.")
  const win = inspectWindow(windowId)
  if (!win || !win.viewable) throw new Error("The demonstration window is closed or hidden.")
  return {
    Width: win.width,
    Height: win.height,
    Cols: pane.size.cols,
    Rows: pane.size.rows,
    PixelWidth: pane.size.pixel_width,
    PixelHeight: pane.size.pixel_height,
    DPI: pane.size.dpi,
    CellWidth: pane.size.pixel_width / pane.size.cols,
    CellHeight: pane.size.pixel_height / pane.size.rows,
  }
}

function assertMatchingLayout(expected: Layout, actual: Layout) {
  for (const key of ["Width", "Height", "Cols", "Rows", "PixelWidth", "PixelHeight", "DPI"] as const) {
    if (expected[key] !== actual[key])
      throw new Error(`Terminal ${key} differs: expected ${expected[key]}, got ${actual[key]}.`)
  }
}

function decodeXwd(bytes: Uint8Array): { width: number; height: number; data: Uint8Array } {
  if (bytes.length < 100) throw new Error("Truncated XWD header.")
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const headerSize = view.getUint32(0)
  const version = view.getUint32(4)
  const format = view.getUint32(8)
  const width = view.getUint32(16)
  const height = view.getUint32(20)
  const byteOrder = view.getUint32(28)
  const bitsPerPixel = view.getUint32(44)
  const bytesPerLine = view.getUint32(48)
  const redMask = view.getUint32(56)
  const greenMask = view.getUint32(60)
  const blueMask = view.getUint32(64)
  const colorCount = view.getUint32(76)

  if (version !== 7 || format !== 2) throw new Error(`Unsupported XWD format: version=${version}, format=${format}`)
  if (bitsPerPixel !== 24 && bitsPerPixel !== 32) throw new Error(`Unsupported XWD bpp: ${bitsPerPixel}`)

  const pixelOffset = headerSize + colorCount * 12
  const stride = bitsPerPixel / 8
  if (pixelOffset + height * bytesPerLine > bytes.length) throw new Error("Truncated XWD pixel payload.")

  const red = maskInfo(redMask)
  const green = maskInfo(greenMask)
  const blue = maskInfo(blueMask)
  const little = byteOrder === 0
  const data = new Uint8Array(width * height * 4)

  for (let y = 0; y < height; y++) {
    const row = pixelOffset + y * bytesPerLine
    const outRow = y * width * 4
    for (let x = 0; x < width; x++) {
      const p = row + x * stride
      const value =
        stride === 4
          ? view.getUint32(p, little)
          : little
            ? bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16)
            : (bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2]
      const dst = outRow + x * 4
      data[dst] = scaleChannel((value & redMask) >>> red.shift, red.max)
      data[dst + 1] = scaleChannel((value & greenMask) >>> green.shift, green.max)
      data[dst + 2] = scaleChannel((value & blueMask) >>> blue.shift, blue.max)
      data[dst + 3] = 255
    }
  }
  return { width, height, data }
}

function maskInfo(mask: number): { shift: number; max: number } {
  if (!mask) return { shift: 0, max: 1 }
  let shift = 0
  let shifted = mask >>> 0
  while ((shifted & 1) === 0) {
    shifted >>>= 1
    shift++
  }
  return { shift, max: shifted }
}

function scaleChannel(value: number, max: number): number {
  if (max === 255) return value
  return Math.round((value * 255) / max)
}

function parseArgs(argv: string[]): Map<string, string> {
  const parsed = new Map<string, string>()
  for (let i = 0; i < argv.length; i++) {
    const raw = argv[i]
    if (!raw.startsWith("-")) continue
    const key = raw
      .replace(/^-+/, "")
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .toLowerCase()
    const next = argv[i + 1]
    if (next && !next.startsWith("-")) {
      parsed.set(key, next)
      i++
      continue
    }
    parsed.set(key, "true")
  }
  return parsed
}

function requireArg(parsed: Map<string, string>, name: string): string {
  const value = parsed.get(name)
  if (!value) throw new Error(`Missing required argument: --${name}`)
  return value
}

function shellQuote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`
}
