---
name: commit-changes
description: Write a meaningful commit message from the actual changes and commit them for Up Skills Hub, following the repo's convention (`type(scope): summary (FR-ID)`), splitting unrelated changes into focused commits and refusing to commit on main, secrets or build output. Use this whenever the user asks to commit, save, check in or "commit my changes", asks for a commit message, or when work is finished and the user has asked for it to be committed. Prefer it over generic commit-message skills in this repo.
---

# Commit changes

CLAUDE.md: "Small, focused commits written as `feat(api/tasks): enforce status transitions (FR-HIR-03)`." A good message lets someone reading `git log` six months from now understand what changed and why without opening the diff.

Commit only when the user has asked for it. Never push from this skill; `open-pr` does that.

## 1. Look before you write

```bash
.claude/skills/commit-changes/scripts/preflight.sh
```

It prints the branch, every changed file, warnings for secrets, env files, build output and large files, and recent commits for style. Then read the diff itself (`git diff HEAD`, and `cat` new files). The message must come from what the code does, not from file names or from what you remember intending.

- **On `main`?** Stop and use the `new-branch` skill first. Never commit to main.
- **Warnings?** Never commit `.env` files, keys, `settings.local.json`, `node_modules`, `.next`, `dist`, test reports or logs. If one is not ignored, leave it unstaged and tell the user (offer to add it to `.gitignore`). Ask before committing any file over 1 MB.
- **Changes you did not make** (the user's own edits, generated files you did not expect): ask whether they belong in this commit.

## 2. Checks

Run the `check-project` skill (`--quick` at least) before committing code. If a check fails, fix it or tell the user and let them decide; do not commit failing work silently. Docs-only or skill-only changes can skip the build.

## 3. Group into focused commits

One commit = one reason to change. Signs you need more than one: the summary needs "and", or the files serve unrelated purposes (a new skill plus a page fix). Stage by path, never `git add -A` blindly:

```bash
git add <paths for commit 1> && git commit -F - <<'EOF'
...
EOF
```

Keep a feature and its tests, messages and generated API client in the same commit (CLAUDE.md: an API contract change updates `packages/shared` and regenerates the web client in the same commit). Each commit should build on its own when practical.

## 4. Write the message

```
<type>(<scope>): <summary> (<requirement IDs, if any>)

<body: what changed and why, wrapped at ~72 characters>

Co-Authored-By: <the attribution line from the session's instructions>
```

**Type**: `feat` (new capability), `fix` (bug fix; branches named `bug-…` use `fix` commits), `chore` (tooling, config, deps, skills), `docs`, `refactor` (no behaviour change), `test` (tests only), `style` (formatting only), `perf`, `ci`, `build`.

**Scope**: the app and area, as in existing history: `api/tasks`, `api/auth`, `web/courses`, `web/stories`, `shared`, `skills`, `deploy`. Use the narrowest one that fits; `web` or `api` alone for broad changes.

**Summary**: imperative mood ("add", "fix", "show", not "added" or "adds"), lowercase start, no full stop, at most about 72 characters with the IDs. Say the outcome, not the activity: `fix(web/contact): accept +250 numbers with spaces (FR-CON-02)`, not `fix: update validation`.

**Requirement IDs**: add the SRD IDs the change implements or fixes (`FR-PST-02`, `NFR-07`). Find them in code comments, the screen map (`.claude/skills/stitch-to-page/references/screen-map.md`) or `docs/SRD.md`. Leave them out rather than guess.

**Body** (skip it only for trivial one-line changes): a short paragraph or a few `-` bullets covering what changed and **why**: the rule, bug or decision behind it, and anything a reviewer would not guess (a deviation from the design, an open question it rests on, a known limitation). Do not list every file; the diff does that.

**Trailer**: end with the `Co-Authored-By` line given in the session's attribution instructions, after a blank line.

Example:

```
fix(web/stories): show initials instead of an empty photo box (FR-STR-02)

Featured stories without a photo rendered a grey image placeholder.
They now show a green panel with the person's initials, matching the
avatars on the other cards. Stock faces are deliberately not used next
to real names.

Co-Authored-By: ...
```

## 5. Report

After committing, show `git log --oneline` for the new commits and say what was left uncommitted, if anything, and why.
