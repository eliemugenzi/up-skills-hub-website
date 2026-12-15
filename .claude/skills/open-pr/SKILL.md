---
name: open-pr
description: Push the current feat-/chore-/bug- branch and open a GitHub pull request against main for Up Skills Hub, with a title and description written from the branch's real commits and diff (summary, changes, requirement IDs, how to test, checks run, screenshots for UI, follow-ups). Use this whenever the user asks to open, create, raise or submit a PR or pull request, "push this for review", "send it for review", or to update the description of the branch's existing PR. Prefer it over generic PR skills in this repo.
---

# Open a pull request

A PR description is for the reviewer: it should let them understand what changed, why, and how to check it, without reading every commit first. Write it from the commits and the diff, not from memory.

Pushing and opening a PR publish the work to GitHub, so do this only when the user has asked for a PR. Never merge the PR, and never push to `main`.

## 1. Gather the facts

```bash
.claude/skills/open-pr/scripts/pr-context.sh        # base defaults to main
```

It shows the commits on the branch, files changed, SRD requirement IDs mentioned, push state, uncommitted changes and any existing PR.

- **On `main`?** Stop: use `new-branch`, then `commit-changes`.
- **Uncommitted changes?** Ask whether they belong in this PR; if so, commit them with `commit-changes` first.
- **Branch name not `feat-`/`chore-`/`bug-`?** Mention it; do not rename a pushed branch without asking.
- **A PR already exists?** Update it (`gh pr edit <n> --title … --body-file …`) instead of creating a second one.
- **Behind `main`?** If `main` moved on, say so; offer to rebase or merge `main` in, but do not rewrite pushed history without asking.

Read the full diff (`git diff origin/main...HEAD`) for anything the commit messages do not explain.

## 2. Verify

Run the `check-project` skill (the full run when code changed; `--quick` is fine for docs or skills only). Report the real results in the PR. If something fails, tell the user before opening the PR; open it as a draft (`--draft`) if they still want it up.

For UI changes, take screenshots of the affected pages at 1280px and 360px (the `run-project` skill starts the site). GitHub's CLI cannot upload images, so save them to the scratchpad and tell the user they can drag them into the PR; describe what they show in the description.

## 3. Title

Same convention as commits: `<type>(<scope>): <summary> (<IDs>)`. One commit: usually its subject. Several: the overall outcome, typed by the branch (`feat-` → `feat`, `bug-` → `fix`, `chore-` → `chore`). At most about 72 characters.

## 4. Description

Write the body to a file in the scratchpad and use this structure. Leave out a section only when it truly does not apply (say "None" for follow-ups rather than dropping the heading).

```markdown
## Summary
Two to four sentences: what this PR does and why, in plain words a non-developer on the team could follow. Name the screens or endpoints affected.

## Changes
- Grouped by area (web, api, shared, tooling), one bullet per meaningful change, saying what and why.
- Call out deviations from the design or docs, and the doc rule behind them.

## Requirements
FR-…, NFR-… with a few words each (or "None: tooling only").

## How to test
1. Numbered steps a reviewer can follow: commands, URLs (http://localhost:3000/...), what to click, what they should see.

## Checks
| Check | Result |
|---|---|
| Format / lint / typecheck | pass |
| Unit tests | pass (N web, N shared, N api) |
| Build | pass, or not run (why) |
| E2E | pass (N), or not run (why) |

## Screenshots
For UI changes: what each screenshot shows (the user adds the images). Otherwise omit.

## Notes and follow-ups
Known limitations, sample data or placeholders still in use, dependencies on open questions (SRD Q1–Q10), anything not verified, and the next steps.

🤖 <the PR attribution line from the session's instructions>
```

Be specific and honest: real test counts, real URLs, and what was not verified. No filler such as "various improvements" or "updated files".

## 5. Push and create

```bash
git push -u origin HEAD
gh pr create --base main --head "$(git branch --show-current)" --title "<title>" --body-file <scratchpad>/pr-body.md
```

Add `--draft` when checks fail or the user says it is not ready. Do not add reviewers, labels or assignees unless asked.

## 6. Report

Give the PR URL, its title, and anything the user should do (add the screenshots, request a review). Do not merge it.
