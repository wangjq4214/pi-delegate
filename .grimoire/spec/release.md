# Stable tag-triggered workspace releases

**Updated:** 2026-10-26
**Sources:** Automated GitHub Actions release pipeline for `wangjq4214/pi-delegate` publishing unified stable workspace package versions to npm via Trusted Publishing (OIDC) and creating GitHub Releases with tarballs.
**ADRs:** [ADR 0010](../adr/0010-independent-workspace-packages.md), [ADR 0030](../adr/0030-public-workspace-trusted-publishing.md)

## Requirements

1. **Stable tag trigger only:** Pushing a stable release tag `vX.Y.Z` to GitHub triggers publication from that tagged revision. Local-only tags, prerelease tags (e.g., `v1.2.3-beta.1`), unrelated tags, and ordinary branch pushes must not publish through this flow.
2. **Unified public package scope:** Publish three independent packages publicly to npm under one shared version:
   - `@wangjq4214/pi-delegate` (`packages/pi-delegate/`)
   - `@wangjq4214/pi-open-tui` (`packages/pi-open-tui/`)
   - `@wangjq4214/pi-dollar-skills` (`packages/pi-dollar-skills/`)
     Keep the workspace root private and unpublished, and preserve package independence.
3. **Strict version alignment:** Before publication, all three package manifest versions must equal the tag version without the leading `v`. A mismatch or invalid stable version blocks both npm publication and GitHub Release creation. The workflow must not automatically bump versions, commit changes, or create replacement tags.
4. **Full pre-publish quality gate:** Before any package is published, pass frozen-lockfile dependency installation, lint/format checks, type checking, workspace tests (`bun run test`, not bare root `bun test`, so package-relative fixtures keep their working directories), builds, and tarball checks.
5. **Tarball content validation:** Verify each `.tgz` artifact's package identity, version, built `dist/index.js` Pi entry, bundled license, declared documentation, and delegate's bundled skills. Tarballs must match each package's `files` contract without workspace-root or unrelated artifacts. Publish and attach these checked tarballs.
6. **npm Trusted Publishing (OIDC):** Authenticate npm publication via OIDC Trusted Publishing rather than a stored long-lived npm token. External npm-side trust configuration is maintainer-managed; missing authorization or publication errors must fail visibly without silent fallback.
7. **Ordered GitHub Release creation:** Only after all three package versions are available on npm, create a non-prerelease GitHub Release for the triggering tag with automatically generated release notes and all three `.tgz` assets.
8. **Idempotent rerun recovery:** Rerunning a failed workflow for the same tag skips package versions already published on npm, publishes missing ones, and completes the GitHub Release and its three assets without duplicates or attempting to overwrite immutable npm versions. Treat npm lookup/authentication/network failures as failures, never as proof that a version is published.
9. **Maintainer documentation:** Document npm Trusted Publishing setup per package (including initial-publication prerequisites for newly published packages), version preparation, tag pushing, and partial-failure recovery in `docs/releasing.md`.

## Solution

A `vX.Y.Z` tag identifies a single repository revision and release version. `.github/workflows/release.yml` and `scripts/release.ts` validate tag/manifest alignment, run workspace checks and builds, pack and inspect tarballs, publish missing package versions via npm OIDC Trusted Publishing, and finally create or complete the GitHub Release with generated notes and the three `.tgz` artifacts.

### Seams

| Seam                      | Connects                                | Expects                                                                  | Provides                                                                    |
| ------------------------- | --------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Release trigger           | Maintainer / GitHub tag push → Actions  | Stable `vX.Y.Z` tag and exact revision                                   | Release attempt bound to that version; non-release inputs ignored           |
| Version and quality gate  | Tagged workspace → release artifacts    | Aligned manifests, frozen lockfile, workspace scripts, `files` contracts | Validated tarballs, or failure before external publication                  |
| Publication identity      | GitHub Actions OIDC ↔ npm package trust | Configured npm trust for repo/workflow and each package                  | Authorized public publication without long-lived tokens, or visible failure |
| npm publication and retry | Validated tarballs ↔ npm registry       | Package identities, versions, tarballs, reliable version lookup          | Three published versions; already-published versions skipped on retry       |
| Release completion        | Workflow → GitHub Releases              | All three npm versions published, tag, tarballs, generated notes         | One stable Release with three assets, idempotent across reruns              |

## End-to-End Tests

### Stable release succeeds

- **Given:** Three aligned manifests, configured npm trust, and passing checks.
- **When:** Push the matching `vX.Y.Z` tag.
- **Then:** Validation passes, all three packages publish at `X.Y.Z`, and one stable GitHub Release is created with generated notes and the three checked tarballs; the private root is unpublished and no version-bump commit is made.

### Non-release inputs and version mismatches are blocked

- **Given:** A branch push, prerelease tag (`v1.2.3-beta.1`), or a stable tag mismatching any manifest version.
- **When:** Processed by GitHub Actions.
- **Then:** No npm publication or GitHub Release occurs; mismatches fail with an identifiable error.

### Quality, artifact, or OIDC failure blocks release

- **Given:** Failing check/test/build/tarball validation (e.g., missing `dist/index.js` or license) or missing npm trust.
- **When:** The stable-tag workflow runs.
- **Then:** Fails visibly with no successful Release and no silent token fallback.

### Retry completes partial npm or Release delivery

- **Given:** A prior run published 1–2 packages before failing, or published all 3 but failed during Release creation/asset upload.
- **When:** Rerun the workflow for the same tag.
- **Then:** Already-published npm versions are skipped (while registry lookup errors still fail), remaining packages publish, and one Release finishes with all three assets and no duplicates.

## Decisions

- **Choice:** Unified `vX.Y.Z` stable-only releases for three public packages using npm Trusted Publishing (OIDC).
- **Reason/source:** Eliminates long-lived npm secrets and keeps workspace releases synchronized; [ADR 0030](../adr/0030-public-workspace-trusted-publishing.md).
- **Choice:** Publish to npm before creating the GitHub Release, with rerun recovery rather than atomic cross-service transactions.
- **Reason/source:** npm versions are immutable; idempotent retry handles partial failures safely.

## Out of Scope

- Prerelease channels, independently versioned package releases, automatic version bumping/committing/tagging by the workflow, or publishing the private workspace root.
