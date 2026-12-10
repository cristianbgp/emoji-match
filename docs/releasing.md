# CLI installation and releases

The public packages are `@cristianbgp/emoji-match` (the `emoji-match` command) and `@cristianbgp/emoji-match-core` (the shared library). The CLI requires Bun 1.4+. Published CLI 0.1.0 is direct-only. CLI 0.2.0 is prepared in the repository with API mode by default and automatic direct mode when `OPENAI_API_KEY` is set; it has not been published.

Version `0.1.0` of both packages was published on December 10, 2026: [CLI on npm](https://www.npmjs.com/package/@cristianbgp/emoji-match) and [core on npm](https://www.npmjs.com/package/@cristianbgp/emoji-match-core).

## Install the CLI

```sh
bun add --global @cristianbgp/emoji-match
emoji-match --help
emoji-match match "Somewhere by the sea."
emoji-match match "Somewhere by the sea." --json
```

For the installed 0.1.0 release, set `OPENAI_API_KEY` in the calling shell environment. In the upcoming 0.2.0, omit it for API mode or set it to use your own key directly. A globally installed CLI does not read the repository's `apps/api/.env`. Repository scripts load `apps/cli/.env`. `--api` forces the server, and `--cache-dir` applies only to direct mode. Matches and preparation consume OpenAI credits; `--help` does not.

Before releasing 0.2.0 with its default hosted origin, deploy the API at the chosen public domain and verify it. See [planned domains](domains.md). `EMOJI_MATCH_API_URL` or `--api-url` allows local/self-hosted testing while deployment is pending. The core remains at 0.1.0 and does not need republishing for this CLI-only change.

For local development without publishing:

```sh
bun install
bun run match "Somewhere by the sea."
```

## Publish a release

Use an npm account with write access to the `@cristianbgp` scope. Authenticate interactively with `npm login --registry=https://registry.npmjs.org`; never put registry tokens into committed files. Increment the version of each changed package you intend to release and keep the workspace dependency linked locally. An unchanged core can retain its published version. Bun replaces `workspace:*` with that core version in the packed CLI manifest.

```sh
bun run test
bun run typecheck
bun run build
bun publish --cwd packages/core --dry-run --access public
bun publish --cwd apps/cli --dry-run --access public
```

Inspect the resulting package contents: only `dist`, README, LICENSE and package metadata should ship, with no `.env`, cache or source test files. Verify the core import and `emoji-match --help` from a clean install outside the monorepo. Check the installed command is executable. No paid model call is required for this packaging check.

When releasing both packages, publish the core first and the CLI second. For a CLI-only change, skip the core publish:

```sh
bun publish --cwd packages/core --access public
bun publish --cwd apps/cli --access public
```

Both packages have `prepack` build hooks and explicit public npm registry configuration. Publishing still requires a fresh version and any account-specific npm authentication/2FA step. A successful upload may remain in npm's processing stage briefly; wait for the real version to appear instead of installing a `0.0.0-stage` placeholder or republishing the same version. After processing, verify both registry versions and tarball hashes, install the CLI globally and run `emoji-match --help`.

Version changes, Git commits/tags, GitHub releases and npm publication are separate actions. This guide does not add an automatic release workflow.
