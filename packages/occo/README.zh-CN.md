<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/brand/lockup-dark.svg">
    <img src="https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/brand/lockup-light.svg" width="584" alt="OCCO — Type less. Prompt better. Autocomplete and prompt rewriting for OpenCode.">
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@lyl-build/occo"><img src="https://img.shields.io/npm/v/@lyl-build/occo?color=B45309&label=npm" alt="npm 版本"></a>
  <a href="https://www.npmjs.com/package/@lyl-build/occo"><img src="https://img.shields.io/npm/dm/@lyl-build/occo?color=0E1116&label=downloads" alt="npm 下载量"></a>
  <a href="https://github.com/lyl-build/occo/actions/workflows/check.yml"><img src="https://github.com/lyl-build/occo/actions/workflows/check.yml/badge.svg" alt="Check"></a>
  <img src="https://img.shields.io/badge/OpenCode-%E2%89%A5%202.3-0E1116" alt="OpenCode 2.3 或更高版本">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-5B616B" alt="MIT 许可证"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>简体中文</b></p>

<p align="center">
  <a href="#快速开始">快速开始</a> · <a href="#功能">功能</a> · <a href="#按键">按键</a> · <a href="docs/usage.zh-CN.md">使用细节</a> · <a href="CHANGELOG.md">更新日志</a>
</p>

**少打字，问得更好。** OCCO 是 OpenCode 终端界面插件：输入时，它会从当前对话和已保存的提示词中给出补全建议；在草稿末尾输入 `boom`，它会用当前模型重写草稿——结果先供你预览，绝不自动发送。

| 💬 复用对话 | ⭐ 复用提示词 | ✨ 用 `boom` 重写 |
| --- | --- | --- |
| 从任意历史回复、表格单元格或代码块续写，不必回头翻找复制。 | 输入已保存提示词的前几个字，即可插入完整内容。 | 三种模式把零散草稿整理成清晰的提示词，再编辑、存库或替换。 |

## 快速开始

```sh
opencode plugin add @lyl-build/occo
```

重启 OpenCode，输入几个字，按 <kbd>↓</kbd> 选中建议，再按 <kbd>Enter</kbd> 插入；或在一段草稿末尾加空格输入 `boom`，在发送前先预览重写结果。

需要 OpenCode 2.3.0 或更高版本。无需 API 密钥或额外配置：重写直接使用 OpenCode 当前选中的模型。

## 功能

### 💬 复用对话

输入之前回复中的几个字符——文件路径、表格单元格、句子或代码——即可从命中处补全到该片段末尾。不必回头翻找、不必鼠标选中，也不会打错路径。代码从命中字符补全到代码块末尾。

[![在排查重复扣款的会话中输入“先修重试问题：src”，列出智能体审查表格中的三个文件:行号位置。](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/conversation-zh-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/conversation-zh.png)

### ⭐ 复用提示词

把反复重写的提示词保存下来——审查清单、发布步骤、团队规范。下次只需输入前两字，就能插入完整提示词。

[![输入“审查”，列出三条已保存的代码审查提示词，展示单行、两行和折叠的四行预览。](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/library-zh-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/library-zh.png)

### ✨ 用 `boom` 重写

写完一段意识流草稿后，在末尾加空格或换行输入 `boom`，菜单顶部会置顶三种重写模式。按 <kbd>↓</kbd> 选择模式，再按 <kbd>Enter</kbd> 生成：

- **✨ Clarify & structure** — 忠实去噪并整理结构，不改原意、不扩范围。
- **🔥 Deeper, not bigger** *（灵感源自 `@felixrieseberg`）* — 从原始素材、具体工具与独立外部验证加深任务，而非把任务做大。
- **🚀 Unreal, yet provable** *（灵感源自 `@poteto`）* — 10x–100x 质变目标、激进精简、属性测试与形式化不变量证明。

[![一段关于不稳定结账测试的草稿以“boom”结尾，菜单顶部置顶 ✨ Clarify & structure、🔥 Deeper, not bigger 与 🚀 Unreal, yet provable。](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-zh-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-zh.png)

结果先在预览弹窗中展示、绝不自动发送：按 <kbd>Enter</kbd> 替换草稿，按 <kbd>Ctrl</kbd>+<kbd>E</kbd> 弹窗内微调（<kbd>Ctrl</kbd>+<kbd>R</kbd> 替换），按 <kbd>Ctrl</kbd>+<kbd>S</kbd> 直接存入提示词库，或按 <kbd>Esc</kbd> 放弃并保留原草稿。

[![Deeper, not bigger 预览把草稿改写为三个可验证的步骤：等待 mock、搜索其他固定等待、将用例跑 200 次；底部提供放弃、编辑、保存与替换操作。](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-preview-zh-framed.png)](https://raw.githubusercontent.com/lyl-build/occo/v0.3.1/docs/optimize-preview-zh.png)

## 为什么选择 OCCO

- **Enter 照常发送。** 按 <kbd>↑</kbd>/<kbd>↓</kbd> 之前不会选中任何建议；`boom` 重写结果也必先进入预览弹窗，绝不自动发送。
- **看到哪里，补到哪里。** 匹配当前会话所有历史页中的正文、表格单元格和代码块。
- **零额外配置复用当前模型。** 重写调用 OpenCode 原生 `session.generate`；在尚未进入会话的首页，则使用当前选中模型的文本生成接口。无需额外密钥，也不污染对话历史。
- **保留原生附件标记。** 替换草稿时完整保留 `@file` 与图片等附件绑定，折叠粘贴块也会自动展开并可原生撤销。
- **随时撤销。** 插入只需一步撤销，替换需要两步。
- **数据去向清楚。** 已保存的提示词只存在本地 OpenCode 配置中，无需标题或文件夹；`boom` 会把草稿和会话上下文发送给当前模型，与发送普通消息相同。

## 按键

输入三个英文字母或两个汉字即可查找建议，或在草稿末尾加空格输入 `boom` 触发重写。💬 从命中处补全对话片段；⭐ 插入完整的已保存提示词；✨ / 🔥 / 🚀 打开重写预览弹窗。

| 操作 | 方式 |
| --- | --- |
| 选择并插入 / 执行 | <kbd>↑</kbd>/<kbd>↓</kbd>，然后 <kbd>Enter</kbd> |
| 保存选中的建议 | <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| 关闭建议 | <kbd>Esc</kbd> |
| 手动开关菜单 | <kbd>F12</kbd> |
| 重写意识流草稿 | 末尾输入 `boom`（或命令面板 → **OCCO**），然后 <kbd>↑</kbd>/<kbd>↓</kbd> 与 <kbd>Enter</kbd> |
| 应用 / 重试 / 放弃重写 | <kbd>Enter</kbd> 替换草稿（失败时重试）；<kbd>Esc</kbd> 中止或放弃 |
| 预览中编辑或保存 | <kbd>Ctrl</kbd>+<kbd>E</kbd> 编辑（<kbd>Ctrl</kbd>+<kbd>R</kbd> 替换）；<kbd>Ctrl</kbd>+<kbd>S</kbd> 存库且不关闭弹窗 |
| 保存当前草稿 | 命令面板 → **OCCO** → **Save current prompt**，再按 <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| 插入已保存的提示词 | 命令面板 → **OCCO** → **Open prompt library**，再按 <kbd>Ctrl</kbd>+<kbd>R</kbd> |

候选区最多占八行，每条预览最多三行。对话建议检索当前会话中所有已完成的用户消息和助手回复，历史每加载一页就提供对应结果。

## 兼容性

| | 支持范围 |
| --- | --- |
| OpenCode | 2.3.0 及以上、3 以下（仅 TUI） |
| OpenTUI | 0.8.4 及以上、1 以下 |
| 已测试 | Windows x64（Windows Terminal）与 Ubuntu 24.04 x64（X11） |

macOS 预计可用，但尚未验证。测试覆盖与已知限制见 [VALIDATION.md](VALIDATION.md)。

<details>
<summary><b>升级或卸载</b></summary>

`opencode plugin list` 查看已装插件，`opencode plugin update` 升级，`opencode plugin remove @lyl-build/occo` 卸载。

</details>

<details>
<summary><b>离线或从源码安装</b></summary>

只装 npm 包不会注册插件——OpenCode 不扫描任何 `node_modules`。离线或源码安装时，先在仓库根目录用 Bun 1.4.3 构建：

```sh
bun install --frozen-lockfile
cd packages/occo
bun run build
```

也可以用 `npm pack @lyl-build/occo` 生成 `lyl-build-occo-0.3.1.tgz`，插件内容相同，解压后跳过构建。

在插件目录（`packages/occo`、`node_modules/@lyl-build/occo` 或解压后的 `package`）生成配置：

```sh
bun -e "console.log(JSON.stringify({plugins:[require('node:url').pathToFileURL(process.cwd()).href]},null,2))"
```

将文件 URL 加入当前 OpenCode 配置环境的 `cli.json` 中的 `plugins` 数组，保留已有条目。路径应指向**包目录**，不是 `dist/tui.js`。重启 OpenCode 即可加载，删除该条目即可禁用。

</details>

---

<p align="center">
  <a href="docs/usage.zh-CN.md">使用细节</a> · <a href="CHANGELOG.md">更新日志</a> · <a href="CONTRIBUTING.md">参与贡献</a> · <a href="VALIDATION.md">测试与限制</a><br>
  <a href="https://github.com/lyl-build/occo/blob/v0.3.1/docs/brand/README.md#occo-品牌素材">品牌素材</a> · <a href="LICENSE">MIT 许可证</a> · <a href="THIRD_PARTY_NOTICES.md">第三方声明</a>
</p>
