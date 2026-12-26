# Factotum Example Fcommands

These examples are importable bundles intended for authors to study and users to run.

Each `*.json` file can be imported from the Manager Utilities tab. Examples are working fcommands, not smoke-test fixtures.

## `bookmarks-url-find-delete.json`

Command: `bookmarks-url`

Alias: `bmurl`

Finds bookmarks whose URLs contain any supplied substring, using `ctx.chrome.bookmarks` from the `USER_SCRIPT` runtime. Matching is case-insensitive.

Usage:

```text
f bookmarks-url [--delete | -d] <word...>
```

Run without `--delete` first to preview the matched bookmark titles and URLs. Rerun with `--delete` or `-d` to remove the same matching set.

What authors should understand:

- Keep privileged Chrome API work in the normal `USER_SCRIPT` runtime.
- Use `ctx.chrome.*` as Promise-based APIs; do not pass Chrome callback arguments.
- Declare option aliases in `optionsSpec`, then read the canonical value from `argv.options`.
- Use `argv.positionals` for already-tokenized and parsed positional input.
- Prefer preview-before-delete flows for destructive commands.

## `bookmarks-url-dialog-delete.json`

Command: `bookmarks-dialog`

Alias: `bmdel`

Finds bookmarks whose URLs contain any supplied substring, then opens a plain DOM modal in the current page with one checkbox per matched bookmark. The modal UI is isolated in a shadow root so page CSS cannot hide or restyle its controls. The command queries and deletes bookmarks from `USER_SCRIPT` through `ctx.chrome.bookmarks`.

The modal is created and handled entirely in `USER_SCRIPT`, so this example does not need the MAIN bridge and avoids page CSP restrictions related to dynamic code evaluation.

Usage:

```text
f bookmarks-dialog <word...>
```

Matches are unchecked by default. Use the modal's All or None buttons to adjust selection, then Delete selected to remove only checked bookmarks or Cancel to make no changes.

What authors should understand:

- Keep both the modal UI and privileged bookmark calls in `USER_SCRIPT`.
- Use a Shadow DOM for custom page UI to reduce interference from page CSS.
- Keep the UI self-cleaning so a canceled command leaves the page usable.

## `window-functions-panel.json`

Command: `windowfuncs`

Alias: `wfuncs`

Runs page-context work in `MAIN` through `ctx.main.define()` and `ctx.main.call()`. It inspects enumerable properties on the page's `window` object, finds values whose type is `function`, and appends a dismissible panel to the page listing those function names. MAIN is required here because the command needs page-owned `window` values, not because it needs DOM access.

Usage:

```text
f windowfuncs
```

Use this as the minimal pattern for fcommands that need page globals but do not need privileged `chrome.*` APIs. If a command only needs page DOM side effects, keep that work in `USER_SCRIPT` instead.

What authors should understand:

- Command records still use `world: "user_script"`; page-context behavior is reached through the explicit MAIN bridge.
- Use MAIN when the command needs page-owned JavaScript values such as `window` functions. DOM mutation alone does not require MAIN.
- Keep the USER_SCRIPT side thin when no privileged APIs are needed: define the MAIN entrypoint, call it, and report the result.
- Inspecting page objects can throw for some properties, so page-context code should tolerate per-property failures.
