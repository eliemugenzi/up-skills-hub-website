---
name: new-branch
description: Create a correctly named Git branch for Up Skills Hub work (feat-<name>, chore-<name>, bug-<name>) from an up-to-date main. Use this whenever you are about to change files, or to commit, while the current branch is main (work never lands on main directly), and whenever the user asks to start, create, open or "cut" a branch, start a new feature, fix or task, or asks what a branch should be called. Also use it before the commit-changes and open-pr skills if the work is still on main.
---

# Create a work branch

Rule for this repo: **when on `main`, any new change goes on a new branch.** Nothing is committed to `main` directly; it changes only through merged pull requests.

## Name

`<type>-<short-kebab-name>`, lowercase, hyphens only, at most about 48 characters after the prefix.

| Type | When | Examples |
|---|---|---|
| `feat-` | A new capability a user can see or use: a page, an endpoint, a form, a dashboard view | `feat-employer-registration`, `feat-courses-api` |
| `bug-` | Something that worked wrongly and now works as the docs say | `bug-contact-form-phone-validation`, `bug-courses-404` |
| `chore-` | Everything that changes no user-facing behaviour: tooling, config, CI, deploy, dependencies, docs, skills, refactors, tests only, sample data and placeholder assets | `chore-railway-deployment`, `chore-stock-photos` |

Pick the type from what the change does for a user, not from the files touched. If a change mixes types, name it after the main purpose (a feature with its tests is `feat-`). If it really is two pieces of work, suggest two branches.

Make the name describe the outcome in 2 to 5 words, so a reader of the branch list knows what it holds: `feat-trainee-login`, not `feat-update` or `feat-phase1-stuff`. Leave out ticket numbers and requirement IDs (those go in commits and the PR).

## Create it

```bash
.claude/skills/new-branch/scripts/new-branch.sh <feat|chore|bug> "<short description>"
```

The script turns the description into the slug, refuses if you are not on `main` or the branch already exists locally or on `origin`, fast-forwards `main` from `origin` when it can, and switches to the new branch. Uncommitted changes come along, so it is fine to create the branch after the edits are made.

If you are on another branch already:
- If the new work belongs to that branch's purpose, stay on it; no new branch is needed.
- If it is unrelated, tell the user and ask whether to commit or set aside the current work first. Do not stash, reset or discard their changes on your own.

## After

Say the branch name in one line. Do not push yet; `open-pr` pushes when the work is ready. Commit with the `commit-changes` skill.
