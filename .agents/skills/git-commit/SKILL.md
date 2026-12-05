---
name: git-commit
description: Simple commit message format using type : message.
---

# Git Commit

Use this exact format for commit messages:

type : message

Examples:
- feat : add login flow
- fix : handle missing user id
- docs : update setup steps
- chore : polish button spacing

## Rules

- Use a short type such as feat, fix, docs, chore, refactor, test, perf, build, ci, or revert.
- Use a compact target in parentheses if the change is scoped to a part of the app.
- Keep the message clear and action-oriented.
- Prefer present tense and a concise summary.
- If no clear target exists, keep it simple: fix : handle null state

## Output

When creating a commit message, return only:

type : message
