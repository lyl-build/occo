import assert from "node:assert/strict"
import path from "node:path"
import pkg from "../package.json"

// npm renders the package README without access to repository files, and the package ships no
// images. Point images and brand links at the release tag so the npm page renders like GitHub.
const raw = `https://raw.githubusercontent.com/lyl-build/occo/v${pkg.version}/`
const blob = `https://github.com/lyl-build/occo/blob/v${pkg.version}/`
export const READMES = ["README.md", "README.zh-CN.md"]

export function packageReadme(text: string) {
  return text
    .replace(/(src|srcset)="(docs\/[^"]+)"/g, (_, attribute, file) => `${attribute}="${raw}${file}"`)
    .replace(/\]\((docs\/[^)]+\.png)\)/g, (_, file) => `](${raw}${file})`)
    .replace(/href="(docs\/brand\/[^"]+)"/g, (_, file) => `href="${blob}${file}"`)
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dir, "../../..")
  const check = process.argv.includes("--check")
  const stale = (
    await Promise.all(
      READMES.map(async (name) => {
        const expected = packageReadme(await Bun.file(path.join(root, name)).text())
        assert.ok(!/["(]docs\/[^"')]+\.png/.test(expected), `Relative image left in package ${name}`)
        const target = Bun.file(path.join(root, "packages/occo", name))
        if (!check) return Bun.write(target, expected).then(() => undefined)
        return (await target.exists()) && (await target.text()) === expected ? undefined : name
      }),
    )
  ).filter((name): name is string => !!name)
  assert.deepEqual(stale, [], `Stale package READMEs (run bun run readme): ${stale.join(", ")}`)
  console.log(`${check ? "Verified" : "Generated"} package READMEs for v${pkg.version}.`)
}
