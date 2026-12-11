# Start here

1. Open this folder in VS Code.
2. Open the Claude Code panel.
3. Paste this prompt:

```
Read CLAUDE.md, docs/PLAN.md and docs/SOURCES.md.
Then do Step 0 and Step 1 of docs/PLAN.md.
Run the checks listed under "Done when", tick the boxes in PLAN.md, and commit.
Stop after Step 1 and tell me what you did and what's next.
```

4. After each step, continue with:

```
Next step in docs/PLAN.md. Same rules: build, run the checks, tick the boxes, commit, then stop and report.
```

For Step 5 (Sampath), Claude will ask you to open DevTools in Chrome and copy the request headers of
the `card-promotions` call — that part needs your browser.
