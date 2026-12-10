# Pi workspace

[English](README.md) | [Simplified Chinese](README.zh-CN.md)

A Bun + TypeScript monorepo with four packages:

| Package                                                               | Purpose                                                                         | Status                                                                                     |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [`@wangjq4214/pi-delegate`](packages/pi-delegate/README.md)           | Pi extension for RPC subagent delegation                                        | Existing extension; npm name and behavior preserved                                        |
| [`@wangjq4214/pi-open-tui`](packages/pi-open-tui/README.md)           | Configurable Pi terminal UI extension imported from OldSuns/pi-open-tui         | Public npm package; based on upstream v0.3.11                                              |
| [`@wangjq4214/pi-dollar-skills`](packages/pi-dollar-skills/README.md) | Dollar skill autocomplete and full instruction injection                        | Public Pi extension tested with Pi 1.9.0                                                   |
| [`@wangjq4214/pi-goal`](packages/pi-goal/README.md)                   | Bounded goals with global persistence and independent review, built on delegate | Public Pi extension; install alongside the matching delegate release; tested with Pi 1.9.0 |

`pi-open-tui` is not a delegate UI extraction. Goal depends on delegate's public consumer API; the other packages remain independent. No shared runtime package or Turbo/Nx layer is introduced.

## Development

Use Git, Bun 1.4.1 or later, and Node.js 22.19 or later for the Pi host, delegate’s children, and the UI extension’s upstream tests.

From the repository root:

```sh
bun install --frozen-lockfile
bun run hooks:install
bun run build
bun run typecheck
bun run check
bun run test
```

`build`, `typecheck`, and `test` run workspace scripts sequentially. `test` also runs repository-level tests. Use **`bun run test`**, not a bare root `bun test`: delegate fixtures resolve paths relative to their package directory. Biome and Git hooks are configured at the repository root.

### Run a single package

```sh
bun run --filter @wangjq4214/pi-delegate test
bun run --filter @wangjq4214/pi-open-tui dev
bun run --filter @wangjq4214/pi-open-tui build
bun run --filter @wangjq4214/pi-open-tui start
```

All packages use Rolldown to emit `dist/index.js`, a source map, and a copy of the root license at `dist/LICENSE`. `dev` loads TypeScript source; `start` loads the bundle and requires a prior build. Use `/reload` in Pi after source changes, or after a `build:watch` rebuild. These scripts run Pi in the package directory.

### Load or install delegate

```sh
bun run --cwd packages/pi-delegate pi --extension ./src/index.ts
# With Pi CLI installed, after building:
pi install /absolute/path/to/checkout/packages/pi-delegate
# Existing npm installation is unchanged:
pi install npm:@wangjq4214/pi-delegate
```
Install without an exact `@X.Y.Z` suffix so Pi detects new `latest` npm releases automatically on startup; update installed packages with `pi update --extensions` (keeping `pi-goal` and `pi-delegate` on matching versions).

The root is private and is not a Pi package. Build/pack/publish each package from its directory under `packages/`; delegate retains its extension entry and bundled worktree skill.

## Releases

Push a stable `vX.Y.Z` tag after aligning all four package versions. GitHub Actions validates, builds and packs the tagged revision, publishes through npm Trusted Publishing, then completes the GitHub Release with all four tarballs. New packages require one-time npm setup. See the [release guide](docs/releasing.md) for setup, version preparation and partial-failure recovery.

## Layout

```text
packages/
  pi-delegate/       Extension source, tests, skills, docs and build config
  pi-open-tui/       Imported UI extension, tests and docs
  pi-dollar-skills/  Independent dollar skill extension, tests and docs
  pi-goal/          Goal coordination, global JSONL storage, tests and docs
tests/               Repository-level Git-hook and workspace tests
.grimoire/           Project requirements and architectural records
package.json         Private workspace root and shared development tools
tsconfig.base.json   Shared TypeScript compiler options
tsconfig.json        Repository-level test type checking
biome.json           Repository-wide formatting/lint configuration
lefthook.yml         Repository-wide pre-commit hook
bun.lock             One workspace lockfile
```

See the [delegate development guide](packages/pi-delegate/docs/development.md) for runtime verification and Git-hook limitations. Consult relevant `.grimoire/` records before changing contracts.

## License

[MIT](LICENSE). The root license covers this repository and retains the upstream pi-open-tui copyright notice.
