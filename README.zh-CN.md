# Pi workspace

[English](README.md) | [简体中文](README.zh-CN.md)

这是一个使用 Bun + TypeScript 的 monorepo，包含四个包：

| 包                                                                          | 用途                                                | 状态                                                             |
| --------------------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------- |
| [`@wangjq4214/pi-delegate`](packages/pi-delegate/README.zh-CN.md)           | 通过 RPC 委派子代理的 Pi 扩展                       | 保留现有扩展、npm 包名和行为                                     |
| [`@wangjq4214/pi-open-tui`](packages/pi-open-tui/README.zh-CN.md)           | 从 OldSuns/pi-open-tui 导入的可配置 Pi 终端 UI 扩展 | 公开 npm 包，基于上游 v0.3.11                                    |
| [`@wangjq4214/pi-dollar-skills`](packages/pi-dollar-skills/README.zh-CN.md) | `$` skill 补全与完整指令注入                        | 公开 Pi 扩展，已在 Pi 1.9.0 上测试                               |
| [`@wangjq4214/pi-goal`](packages/pi-goal/README.md)                         | 基于 delegate 的有限目标推进、全局持久化与独立审查  | 公开 Pi 扩展，须与同版本 delegate 一起安装；已在 Pi 1.9.0 上测试 |

`pi-open-tui` 不是 delegate UI 的抽取。goal 依赖 delegate 的公开消费接口，其余包仍保持独立；不引入共享运行时包或 Turbo/Nx。

## 开发

使用 Git、Bun 1.4.1 或更高版本；Pi 宿主、delegate 子进程和 UI 扩展的上游测试需要 Node.js 22.19 或更高版本。

在仓库根目录执行：

```sh
bun install --frozen-lockfile
bun run hooks:install
bun run build
bun run typecheck
bun run check
bun run test
```

`build`、`typecheck` 和 `test` 顺序执行各 workspace 的脚本，`test` 还会运行仓库级测试。请使用 **`bun run test`**，而不是在根目录直接执行 `bun test`：delegate 的 fixture 路径基于包目录。Biome 和 Git hooks 统一配置在根目录。

### 单独运行一个包

```sh
bun run --filter @wangjq4214/pi-delegate test
bun run --filter @wangjq4214/pi-open-tui dev
bun run --filter @wangjq4214/pi-open-tui build
bun run --filter @wangjq4214/pi-open-tui start
```

各包都使用 Rolldown 生成 `dist/index.js`、source map 和根目录许可证的副本 `dist/LICENSE`。`dev` 加载 TypeScript 源码；`start` 加载构建产物，运行前需要先构建。修改源码或 `build:watch` 完成重新构建后，在 Pi 中执行 `/reload`。这些脚本在包目录启动 Pi。

### 加载或安装 delegate

```sh
bun run --cwd packages/pi-delegate pi --extension ./src/index.ts
# 安装了 Pi CLI 时，先构建，再执行：
pi install /absolute/path/to/checkout/packages/pi-delegate
# 原有 npm 安装方式不变：
pi install npm:@wangjq4214/pi-delegate
```
安装时不锁定 `@X.Y.Z` 精确版本号，Pi 即可在启动时自动检测 npm `latest` 新版本；执行 `pi update --extensions` 即可升级（请保持 `pi-goal` 与 `pi-delegate` 版本一致）。

根目录是 private workspace，不是 Pi package。各包的构建、打包和发布分别在 `packages/` 下各自目录中进行；delegate 的 manifest 保留扩展入口和随包提供的 worktree skill。

## 发布

四个包统一版本后，推送正式版 `vX.Y.Z` tag。GitHub Actions 检查、构建并打包该 tag 对应的代码，通过 npm Trusted Publishing 发布，再创建带四个 tarball 的 GitHub Release。新包需要维护者在 npm 完成一次性设置。配置、版本准备和失败恢复见 [发布指南](docs/releasing.md)。

## 目录结构

```text
packages/
  pi-delegate/       扩展源码、测试、skills、文档和构建配置
  pi-open-tui/       导入的 UI 扩展、测试和文档
  pi-dollar-skills/  独立的 $ skill 扩展、测试和文档
  pi-goal/          目标协调、全局 JSONL 存储、测试和文档
tests/               仓库级 Git-hook 和 workspace 测试
.grimoire/           项目需求和架构记录
package.json         Private workspace 根配置和共享开发工具
tsconfig.base.json   共享 TypeScript 编译选项
tsconfig.json        仓库级测试的类型检查
biome.json           仓库级格式化和 lint 配置
lefthook.yml         仓库级 pre-commit hook
bun.lock             统一的 workspace 锁文件
```

运行时验证与 Git-hook 限制见 [delegate 开发指南](packages/pi-delegate/docs/development.md)。修改契约前请查阅相关 `.grimoire/` 记录。

## 许可证

本仓库采用 [MIT 许可证](LICENSE)。根目录许可证覆盖整个仓库，并保留上游 pi-open-tui 的版权声明。
