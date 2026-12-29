# ADR 0002: Deploy with Cloudflare Pages' GitHub integration; commit prebuilt WASM

- Status: accepted
- Date: 2026-12-29

## Context

The app is static. It needs `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy`
headers for `SharedArrayBuffer`. Later milestones add Rust and C++ compiled to WebAssembly.

## Decision

- Cloudflare Pages builds and deploys straight from GitHub: the production branch goes live on
  push and every pull request gets a preview URL. There is no Wrangler and no deploy step in CI.
- GitHub Actions only gates quality: format, lint, types, tests with coverage, build, end to end.
- WASM binaries are built by developers, committed to the repository, and CI checks they match
  their sources. The Pages build therefore needs only Node and pnpm.
- Headers live in `apps/web/public/_headers`, which Pages applies. Vite mirrors them for local
  dev and preview.

## Pages project settings

| Setting                | Value                        |
| ---------------------- | ---------------------------- |
| Production branch      | `main`                       |
| Build command          | `pnpm install && pnpm build` |
| Build output directory | `apps/web/dist`              |
| Root directory         | `/`                          |
| Environment variable   | `NODE_VERSION=22`            |

## Consequences

- A change to WASM sources without rebuilding the binary fails CI.
- That `_headers` applies to worklet and WASM files is checked on the first preview deploy.
