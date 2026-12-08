<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/header-dark.svg">
    <img src="docs/brand/header-light.svg" width="560" alt="OCCO — Empower OpenCode with autocomplete.">
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@lyl-build/occo"><img src="https://img.shields.io/npm/v/@lyl-build/occo?color=0F766E&label=npm" alt="npm 版本"></a>
  <a href="https://github.com/lyl-build/occo/actions/workflows/check.yml"><img src="https://github.com/lyl-build/occo/actions/workflows/check.yml/badge.svg" alt="Check"></a>
  <img src="https://img.shields.io/badge/OpenCode-%E2%89%A5%202.3-18181B" alt="OpenCode 2.3 或更高版本">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-57575E" alt="MIT 许可证"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>简体中文</b></p>

<p align="center">
  厌倦了为了复制一段回复而来回翻找？厌倦了一遍遍输入同样的提示词？<br>
  <b>OCCO 为 OpenCode 提供自动补全，建议来自当前对话和已保存的提示词。</b>
</p>

## 快速开始

```sh
opencode plugin add @lyl-build/occo
```

重启 OpenCode，输入几个字，按 <kbd>↓</kbd> 选中建议，再按 <kbd>Enter</kbd> 插入。

## 💬 复用对话

输入之前回复中的几个字，即可从命中处补全到当前句子或表格单元格片段的末尾，不必回头翻找复制。代码从命中字符补全到代码块末尾。

[![输入“先做这个：补一个”，列出对话表格中的三条回归测试建议。](docs/conversation-zh-framed.png)](docs/conversation-zh.png)

## ⭐ 复用提示词

将经常复用的提示词保存起来，下次只需输入前两字，就能自动补全完整提示词。

[![输入“审查”，列出三条已保存提示词，展示单行、多行和折叠预览。](docs/library-zh-framed.png)](docs/library-zh.png)

## 为什么选择 OCCO

- **Enter 照常发送。** 按 <kbd>↑</kbd>/<kbd>↓</kbd> 之前不会选中任何建议，原有习惯不受影响。
- **看到哪里，补到哪里。** 匹配当前会话所有历史页中的正文、表格单元格和代码块。
- **随时撤销。** 插入只需一步撤销，替换需要两步。
- **只存本地。** 已保存的提示词不离开你的 OpenCode 配置，无需标题或文件夹。

## 按键

输入三个英文字母或两个汉字即可查找建议。💬 从命中处补全对话片段；⭐ 插入完整的已保存提示词。

| 操作 | 方式 |
| --- | --- |
| 选择并插入 | <kbd>↑</kbd>/<kbd>↓</kbd>，然后 <kbd>Enter</kbd> |
| 保存选中的建议 | <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| 关闭建议 | <kbd>Esc</kbd> |
| 手动开关菜单 | <kbd>F12</kbd> |
| 保存当前草稿 | 命令面板 → **OCCO** → **Save current prompt**，再按 <kbd>Ctrl</kbd>+<kbd>S</kbd> |
| 插入已保存的提示词 | 命令面板 → **OCCO** → **Open prompt library**，再按 <kbd>Ctrl</kbd>+<kbd>R</kbd> |

候选区最多占八行，每条预览最多三行。对话建议检索当前会话中所有已完成的用户消息和助手回复，历史每加载一页就提供对应结果。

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

也可以用 `npm pack @lyl-build/occo` 生成 `lyl-build-occo-0.2.1.tgz`，内容相同，解压后跳过构建。

在插件目录（`packages/occo`、`node_modules/@lyl-build/occo` 或解压后的 `package`）生成配置：

```sh
bun -e "console.log(JSON.stringify({plugins:[require('node:url').pathToFileURL(process.cwd()).href]},null,2))"
```

将文件 URL 加入当前 OpenCode 配置环境的 `cli.json` 中的 `plugins` 数组，保留已有条目。路径应指向**包目录**，不是 `dist/tui.js`。重启 OpenCode 即可加载，删除该条目即可禁用。

</details>

---

<p align="center">
  <a href="docs/usage.zh-CN.md">使用细节</a> · <a href="CONTRIBUTING.md">参与贡献</a> · <a href="VALIDATION.md">测试与限制</a><br>
  <a href="LICENSE">MIT 许可证</a> · <a href="THIRD_PARTY_NOTICES.md">第三方声明</a>
</p>
