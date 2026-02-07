# Review: Tehes/vanillaTemplates

**Repository:** https://github.com/Tehes/vanillaTemplates
**Version reviewed:** 0.17.0 (51 commits, as of 2026-02-07)

---

## What It Is

A lightweight, zero-dependency JavaScript template engine that uses standard HTML elements (`<var>`, `<template>`) and `data-*` attributes as its directive syntax. It supports both browser-side rendering and Deno-based static site generation (SSG) from a shared core module.

---

## What It Does Well

### 1. Clever Use of Native HTML Semantics

The decision to use `<var>` as the placeholder element is genuinely inventive. The HTML spec defines `<var>` as representing "a variable" — repurposing it for template variables is semantically defensible, produces valid HTML, and requires no custom parser or syntax. Templates are readable in a browser even before rendering, and editors provide syntax highlighting for free.

### 2. Clean Single-Pass Recursive Architecture

The core engine (`core/renderTemplate.js`, ~230 lines) uses a single recursive `walk()` function that traverses the DOM once. This is a sound design:

- Nested loops are handled naturally by recursion rather than requiring multiple passes.
- Data context is scoped per recursion level, preventing accidental leakage between loop iterations.
- The `processItem` helper inside the loop handler clones, recurses, and unwraps in a tight, predictable sequence.

There is no virtual DOM, no diffing, no compilation step. The simplicity is a feature.

### 3. XSS-Safe by Default

Variable interpolation uses `el.replaceWith(document.createTextNode(value))`, which means user-supplied data cannot inject HTML or script. This is a meaningful security posture that many template engines get wrong (e.g., defaulting to `innerHTML` and requiring explicit escaping). The `agents.md` file also codifies this as policy.

### 4. Zero Footprint After Rendering

All directive attributes (`data-loop`, `data-if`, `data-attr`, `data-style`, `data-event`) are removed from the DOM after processing. `<var>` elements are replaced with text nodes. The rendered output contains no trace of the template engine — it's just clean HTML. This avoids the common problem of template artifacts polluting the live DOM.

### 5. Strict Event Binding Validation

The `data-event` system requires an explicit handler map passed at render time, validates event and handler names against strict regexes, and confirms all referenced handlers exist *before* mutating the DOM. This is a deliberate and well-implemented security boundary — no `eval()`, no string-to-function coercion, no inline script risk.

### 6. Shared Core Between Browser and SSR

The same `renderTemplate` function runs in both browser and Deno environments. The SSR layer (`SSR/ssg.js`) is a thin wrapper that parses HTML with `deno_dom`, calls the shared core, and serializes the result. The browser loader (`browser/loader.js`) is similarly minimal. This avoids the divergence problem that plagues many dual-environment template systems.

### 7. Progressive Example Suite

The 11 examples form a well-structured curriculum: basic interpolation → arrays → attribute binding → conditionals → object loops → object maps → nested loops → nested object maps → SSG → includes → events. Each example is self-contained with its own `index.html`, `template.html`, `data.json`, and `demo.js`. This is effective documentation-by-example.

### 8. Disciplined `agents.md` Contract

The `agents.md` file is unusually thorough and opinionated. It functions as an enforceable style guide for AI-assisted development. The rules are practical (vanilla-only, no build tools, minimal diffs, 4-space indent, `const` by default) and internally consistent. This shows careful thought about maintaining project integrity.

---

## What Could Be Improved

### 1. Error Handling in `data-include` Is Missing

The `data-include` handler performs a `fetch()` with no error checking:

```js
const response = await fetch(src);
const html = await response.text();
```

If the partial file is missing or the server returns a 404, this silently injects the error page HTML into the template. This should at minimum check `response.ok`, consistent with how `loader.js` already handles fetch responses:

```js
const response = await fetch(src);
if (!response.ok) throw new Error(`Include failed: ${src} (${response.status})`);
```

### 2. No Error Handling for Missing Data Paths

`chainProps` returns `undefined` for missing paths, and the engine silently renders empty strings for unresolved `<var>` tags (`value ?? ""`). While this avoids crashes, it makes typos in data paths invisible. A development mode that warns on unresolved variables would catch a common class of bugs:

```js
// In development, this typo silently renders nothing:
<var>user.nmae</var>  // should be user.name
```

Even a `console.warn` behind a debug flag would help.

### 3. `data-attr` and `data-style` Parsing Is Fragile

The pipe-and-colon parsing (`"src:avatar|alt:name"`) breaks if attribute values or style values themselves contain colons or pipes. For example:

```html
<!-- This will break: the URL contains colons -->
<a data-attr="href:linkUrl">...</a>
<!-- Works only if linkUrl resolves to a value, not if a literal URL is used -->
```

While the current design only resolves *data paths* (not literal values), the `split(":")` call would still fail if a data path contained a colon (unlikely but worth documenting). More critically, `data-style` shares this limitation:

```html
<!-- prop:path format means you can't embed literal CSS values -->
<div data-style="color:themeColor">
```

This is fine for the current design (data paths only), but it should be documented explicitly as a constraint.

### 4. The `async` Walk Creates Unnecessary Overhead in Non-Include Cases

The entire `walk()` function is `async` and uses `await walk(el, ctx, eventBindings)` at every recursion. This means every element in the tree creates a microtask, even when no `data-include` is present (the only actually async operation). For large templates, this adds measurable overhead.

A potential optimization: make `walk` synchronous by default and only go async when `data-include` is encountered, or process includes in a separate pre-pass.

### 5. No Way to Render Raw HTML Intentionally

The XSS-safe `textContent` approach is the right default, but there is no escape hatch for cases where the data legitimately contains trusted HTML (e.g., a CMS returning pre-sanitized rich text). Many engines offer a "raw" directive for this. The absence should at least be documented as a deliberate constraint, or a `data-html` directive could be added for opt-in unsafe interpolation.

### 6. `data-if` Only Supports Simple Truthiness

Conditional rendering is limited to checking whether a single data path is truthy or falsy (with `!` negation). There is no support for comparisons (`data-if="count > 0"`), equality checks, or compound expressions. This is a reasonable simplicity trade-off, but it means the data layer must pre-compute all boolean flags. Documenting this limitation and the recommended pattern (compute flags in data) would help users.

### 7. Inconsistent Folder Naming in Examples

Some example folders use consistent kebab-case (`01-basic-hello`, `07-nested-loops`), while others use spaces and special characters:
- `06 object-map` (space, no dash after number)
- `08 – Nested Object-Map Loops` (en-dash, mixed case, spaces)

This creates issues with URL encoding and command-line usage. Normalizing to a consistent pattern like `06-object-map` and `08-nested-object-map-loops` would be cleaner.

### 8. SSR Relies on `globalThis` Mutation

The SSG module sets `globalThis.Node` and `globalThis.document` to make the shared core work:

```js
globalThis.Node = Node;
// ...
globalThis.document = doc;
```

This is a pragmatic workaround, but it makes the SSR module unsafe for concurrent rendering (two simultaneous renders would clobber each other's `globalThis.document`). For a single-file SSG script this is fine, but it becomes a problem if the module is imported into a server handling multiple requests.

### 9. No Package Distribution Story

There is no `package.json`, no npm package, no JSR module, no CDN-ready build. Users must clone the repo or copy files manually. For a library at this maturity level, publishing to at least one package registry (JSR for Deno, npm for Node/bundler users) would significantly improve adoption. Even a simple `deno.json` with an exports map would help.

### 10. Loop Helper Variables Aren't Documented for Object Iteration

The README documents `_index`, `_first`, and `_last` for array loops, but the code also provides `_key` and `_value` for object iteration, as well as `_index` for object entries. The object iteration helpers could use more prominent documentation and examples.

### 11. `data-if` on `<var>` Has Implicit Unwrap Behavior

When `data-if` is placed on a `<var>` element, the engine unwraps the children and removes the `<var>` wrapper. This is a useful feature (conditional blocks without extra DOM wrappers), but the behavior is non-obvious and undocumented. A user encountering `<var data-if="cond">...</var>` might not expect the `<var>` to disappear while its children remain.

---

## Summary

vanillaTemplates is a well-crafted, intentionally minimal template engine. Its core strengths — valid HTML syntax, single-pass recursive rendering, XSS safety by default, and zero post-render footprint — reflect careful design decisions rather than accidental simplicity. The shared core between browser and Deno SSR is clean, and the example suite is effective as documentation.

The main areas for improvement are around developer experience (error messages for missing data paths, documentation of edge cases) and robustness (error handling in `data-include`, async overhead). The architecture is sound for its intended scope — small-to-medium vanilla JS projects that want declarative templating without a framework.

| Aspect | Rating |
|---|---|
| Code quality | Strong — clean, well-commented, consistent style |
| Architecture | Strong — single recursive walk, good separation of concerns |
| Security | Strong — XSS-safe by default, strict event validation |
| Documentation | Good — README is thorough, examples are progressive, but some gaps |
| Error handling | Needs work — silent failures on missing paths, no fetch validation in includes |
| Distribution | Needs work — no package registry presence |
| Performance | Good for intended scope — async overhead is the main concern |
