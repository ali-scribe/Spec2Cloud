---
inclusion: always
---
# Vibe rules

- Make small changes. Before touching more than 3 files in one step, show a short plan and wait. Exception: tasks in an approved spec (`.kiro/specs/spec2cloud-mvp/tasks.md`) need no extra plan. Reason: easy review without slowing the spec.
- Never add a dependency, copied third-party source or bundled asset without the maintainer's approval:
  - In `frontend/`, it must first pass the adoption gate in `tech-stack.md` ("Dependency adoption gate (frontend)").
  - Everywhere else (Python in `requirements*.txt`, tools), ask first and say why.

  Suggest only real, widely used packages, with measured evidence. Reason: unknown packages break installs and are a supply-chain risk.
- Never delete or rename files, or change a public API, without asking. Reason: it is hard to undo.
- The app must still run after every change. Reason: a broken app cannot be demoed.
- Add or update a test for any logic you write. Reason: pricing mistakes are silent.
- Never say "done" or "should work" without verifying. State exactly what you checked. Reason: a false "done" costs more time later.
- Never invent data, API responses or library functions. If unsure something exists, say so. Reason: invented prices and APIs are the main risk here.
- If the same problem fails twice, stop, summarise what you tried, give two different options and wait. Reason: stops time-wasting loops.
- When something is ambiguous, ask one short question instead of guessing. Reason: guessing wrongly wastes more time.
