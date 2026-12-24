# rattle-lang.org

Community field guide and ecosystem index for the **Rattle** programming language research preview — [rattle-lang.org](https://rattle-lang.org).

> **Non-affiliation:** This repository and website are maintained by [`rattle-community`](https://github.com/rattle-community) and are not affiliated with, sponsored by, endorsed by, or maintained by Anthropic PBC. For upstream source code, install steps, and security advisories, visit [`anthropics/rattle`](https://github.com/anthropics/rattle).

## What’s on the site

Built with static **Astro**:

| Route | Contents |
| --- | --- |
| `/` | Overview, `vec/src/lib.rt` example, `TRUST_BOUNDARY.txt` diagram, and repo summary table |
| `/guide/` | Repo layout (`rattle/`, `antt/`, `x86-model/`), crate structure, hardware/bootstrap requirements, missing features, and Agent Skills |
| `/walkthroughs/` | Pre-computed interactive `.rt`/`.antt` walkthroughs (`Vec::at`, `zlib` `Blocks::repeat` + AVX-512, and `modulovalue`’s three parser bugs) |
| `/threat-model/` | Plain-English digest of `THREAT_MODEL.md` / `THREAT_MODEL_DETAILS.md`, stack-overflow caveats, known holes, and community findings |
| `/compare/` | Comparison against Rust, Verus/Kani, Lean 4, and CompCert/CakeML, plus common questions |
| `/ecosystem/` | PR-open directory of tools, audits, discussions, and upstream docs, plus a weekly timeline |
| `/about/` | Creator credits, contributing notes, license/notice attributions, and coordination contact |

## Local development

Requires Node.js and npm.

```sh
npm install
npm run dev      # local dev server with live reload
npm run build    # static production build into dist/
npm run preview  # preview the production build locally
```

## Contributing

Contributions are welcome via pull request:

- **Add a project, write-up, or audit** — append an entry to [`src/data/ecosystem.json`](src/data/ecosystem.json) using one of these `category` values: `tools`, `audits`, `discussions`, or `official`. Entries are sorted automatically by category and `date` (newest-first) at build time, so you can append anywhere in the array.
- **Set `status` for `tools` entries** — use `"has-proofs"`, `"unproved"`, `"tooling"`, or `"untrusted-binary"`.
- **Update technical docs or threat-model notes** — edit the relevant page under `src/pages/` or walkthrough in [`src/data/walkthroughs.ts`](src/data/walkthroughs.ts), linking directly to reproducible upstream sources or public write-ups.
- **Keep claims accurate** — include caveats for preliminary benchmarks, non-peer-reviewed proofs, and frontend/TCB assumptions.

Example `src/data/ecosystem.json` entry:

```json
{
  "title": "owner/repo",
  "url": "https://github.com/owner/repo",
  "category": "tools",
  "author": "Author Name (@handle)",
  "date": "2026-12-23",
  "tag": "Tool",
  "status": "has-proofs",
  "description": "Concise, factual summary of what it does (and proof-scope caveats)."
}
```

## Automation

- **Daily upstream sync:** [`.github/workflows/sync-status.yml`](.github/workflows/sync-status.yml) runs daily at `06:00 UTC` (and on manual `workflow_dispatch`) to poll `https://api.github.com/repos/anthropics/rattle` and update [`src/data/repo-status.json`](src/data/repo-status.json) when stars, forks, open issues, or push dates change.
  - Ensure **Settings → Actions → General → Workflow permissions** allows *Read and write permissions* so the workflow can commit updates back to `main`.

## License & upstream notices

Referenced Rattle code snippets and documentation summaries derive from [`anthropics/rattle`](https://github.com/anthropics/rattle) (*Copyright 2026 Anthropic PBC*, [Apache License 2.0](https://github.com/anthropics/rattle/blob/main/LICENSE)). Per Apache 2.0 Section 6, no trademark rights are granted.

Upstream `NOTICE` credits third-party components including **Intel XED**, **Lean 4**, **Cephes**, **Linux**, **SplitMix64**, and **`lean-zip`**.
