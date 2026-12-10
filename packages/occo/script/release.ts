import assert from "node:assert/strict"
import { lstat } from "node:fs/promises"
import { homedir } from "node:os"
import path from "node:path"
import manifest from "../../../release-files.json"
import pkg from "../package.json"
import { packageReadme, READMES } from "./readme.ts"

const root = path.resolve(import.meta.dir, "../../..")
const basename = pkg.name.replace(/^@/, "").replace("/", "-")
const files = Object.fromEntries(
  await Promise.all(
    manifest.map(async (file) => {
      assert.ok(!path.isAbsolute(file) && !file.includes("..") && !file.includes("\\"), `Invalid path: ${file}`)
      assert.ok((await lstat(path.join(root, file))).isFile(), `Expected a regular file: ${file}`)
      return [file, await Bun.file(path.join(root, file)).bytes()] as const
    }),
  ),
)
assert.equal(Object.keys(files).length, manifest.length, "Duplicate source entries")
for (const file of [
  "docs/usage.md",
  "docs/usage.zh-CN.md",
  "CHANGELOG.md",
  "CONTRIBUTING.md",
  "VALIDATION.md",
  "LICENSE",
  "THIRD_PARTY_NOTICES.md",
])
  assert.deepEqual(files[file], files[`packages/occo/${file}`], `Documentation copies differ: ${file}`)
for (const file of READMES)
  assert.equal(
    new TextDecoder().decode(files[`packages/occo/${file}`]),
    packageReadme(new TextDecoder().decode(files[file])),
    `Stale package README (run bun run readme): ${file}`,
  )
assert.ok(
  !pkg.files.some((file) => /\.(png|svg)$/.test(file)),
  "The npm package ships no images; READMEs load them from the release tag",
)

const tarball = Bun.file(path.join(root, `artifacts/${basename}-${pkg.version}.tgz`))
// Code plus text docs; a jump past this usually means images or build output slipped into files[].
assert.ok(tarball.size < 300_000, `Package archive is ${tarball.size} bytes, above the 300 KB budget`)
const archive = new Bun.Archive(await tarball.arrayBuffer())
const packaged = await archive.files()
assert.deepEqual([...packaged.keys()].sort(), ["package.json", ...pkg.files].map((file) => `package/${file}`).sort())
for (const [name, file] of packaged) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  assert.deepEqual(
    bytes,
    await Bun.file(path.join(root, "packages/occo", name.slice(8))).bytes(),
    `Stale package: ${name}`,
  )
  if (!name.endsWith(".png")) check(name, new TextDecoder().decode(bytes))
}
for (const [name, bytes] of Object.entries(files))
  if (!name.endsWith(".png")) check(name, new TextDecoder().decode(bytes))

const output = path.join(root, `artifacts/${basename}-${pkg.version}-source.tgz`)
await Bun.Archive.write(
  output,
  Object.fromEntries(Object.entries(files).map(([name, bytes]) => [`occo/${name}`, bytes])),
  { compress: "gzip" },
)
const exported = await new Bun.Archive(await Bun.file(output).arrayBuffer()).files()
assert.deepEqual([...exported.keys()].sort(), manifest.map((file) => `occo/${file}`).sort())
for (const [name, file] of exported) assert.deepEqual(new Uint8Array(await file.arrayBuffer()), files[name.slice(5)])
console.log(`Release checks passed: ${manifest.length} source files, ${packaged.size} package files.`)
console.log(`Created artifacts/${basename}-${pkg.version}-source.tgz`)

function check(name: string, text: string) {
  const normalized = text.replaceAll("\\\\", "/").replaceAll("\\", "/").toLowerCase()
  for (const directory of [root, homedir()])
    assert.ok(!normalized.includes(directory.replaceAll("\\", "/").toLowerCase()), `Local directory in ${name}`)
  assert.ok(!/\b[a-z]:[\\/]+[\w.-]|\/(?:Users|home)\/[^/\s]+\//i.test(text), `Absolute user path in ${name}`)
  assert.ok(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text), `Private key in ${name}`)
  assert.ok(
    !/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16})\b/.test(text),
    `Credential in ${name}`,
  )
  assert.ok(!/https:\/\/registry\.(?!npmjs\.org)[\w.-]+/.test(text), `Non-default registry in ${name}`)
}
