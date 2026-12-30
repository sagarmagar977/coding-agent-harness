# TypeScript Fluency for Python Devs (for `harness-workshop`)

TypeScript = JavaScript + compile-time type annotations. Types are **erased at runtime** (`tsx` runs the file directly; `tsc --noEmit` checks types without generating `.js` files).

---

## 1. Python → TypeScript Cheat Sheet

| Concept | Python | TypeScript |
| --- | --- | --- |
| Immutable / mutable var | `x = 1` | `const x = 1` (can't reassign) / `let x = 1` (can reassign) |
| Type annotation | `name: str = "Ada"` | `const name: string = "Ada"` |
| List / Array | `msgs: list[str] = []` | `const msgs: string[] = []` |
| Dict / Object | `d: dict[str, int]` | `const d: Record<string, number>` or `{ a: 1 }` |
| Union / Optional | `str \| None` | `string \| null` or `string \| undefined` |
| Function | `def f(x: str) -> int:` | `function f(x: string): number { ... }` |
| Async function | `async def f(x: str) -> str:` | `async function f(x: string): Promise<string> { ... }` |
| Arrow function | `lambda x: x + 1` | `(x: number) => x + 1` |
| F-string | `f"hi {name}"` | `` `hi ${name}` `` (backticks) |
| Equality | `==` / `!=` | `===` / `!==` (strict, no type coercion) |
| Default if None | `x if x is not None else "d"` | `x ?? "d"` (nullish coalescing: only `null`/`undefined`) |
| Safe attr access | `obj.a.b` (with `getattr`/checks) | `obj?.a?.b` (returns `undefined` if `obj` or `a` is nullish) |
| Print | `print("hi")` | `console.log("hi")` |
| Exception | `try: ... except Exception as e:` | `try { ... } catch (error) { ... }` |
| Import | `from openai import OpenAI` | `import OpenAI from "openai";` |
| Export | *(implicit per module)* | `export function runAgent(...) {}` / `export const tools = ...` |

---

## 2. Core Patterns Used in This Repo

### A. ESM Imports & Exports
This project has `"type": "module"` in `package.json` and `"allowImportingTsExtensions": true` in `tsconfig.json`.
```ts
import * as readline from "node:readline/promises"; // Node built-in module
import OpenAI from "openai";                        // Default export from npm package
import { tools, runTool } from "./tools.ts";        // Named exports from local file
```
- `node:` prefix = Node standard library (`node:fs/promises`, `node:readline/promises`, `node:child_process`).
- `export const x = ...` / `export async function f()` makes symbols importable by other files.

### B. `const` vs `let`
- Use `const` by default. Note: `const messages = []` means the *variable binding* cannot be reassigned (`messages = []` fails), **not** that the array is frozen (`messages.push(...)` works).
- Use `let` only when you reassign the variable (like `let input: string;` before a `try/catch`).

### C. Object Types, `type`, and `interface`
In Python you might use `@dataclass` or `TypedDict`. In TS you define shapes inline or with `type` / `interface`:
```ts
// Inline object type (common in function params)
function runTool(name: string, input: { path: string }) { ... }

// Reusable type alias (like TypedDict / Union)
type ToolHandler = (input: Record<string, unknown>) => Promise<string>;
type Role = "user" | "assistant" | "tool"; // Literal union
```
- Optional property: `{ path: string; encoding?: string }` (`encoding` may be `undefined`).
- `Record<string, unknown>` = Python `dict[str, Any]`, except `unknown` forces you to check/narrow the type before using it (safer than `any`).

### D. Type Assertions (`as`) — Read Carefully!
```ts
const input = JSON.parse(raw) as { path: string };
```
- `as` is **compile-time only**. It tells TypeScript "trust me, this is `{ path: string }`." It does **not** validate at runtime like Pydantic. If the model sends bad JSON/fields, runtime code still needs `try/catch` or validation.

### E. `async` / `await` & Top-Level `await`
- Every `async` function returns a `Promise<T>`.
- You must `await` it to get `T`, otherwise you get a pending `Promise` object.
- ESM modules allow **top-level `await`** outside any function (used in `harness.ts` for `await rl.question("> ")` and `await client.chat.completions.create(...)`).

### F. `??` vs `||` and `?.`
- `a ?? b`: falls back to `b` **only** when `a` is `null` or `undefined` (keeps `0`, `""`, `false`).
- `a || b`: falls back to `b` when `a` is *any* falsy value (`""`, `0`, `false`, `null`, `undefined`).
- `res.choices[0]?.message`: safely returns `undefined` if `choices[0]` doesn't exist, instead of throwing `TypeError`.

### G. `try / catch` and `unknown` errors
In strict TS, `catch (error)` types `error` as `unknown`:
```ts
try {
  return await runTool(name, input);
} catch (error) {
  return String(error); // safe conversion without assuming error.message exists
}
```

### H. Array Methods (Replacing Python List Comprehensions)
TS has no `[x for x in items if cond]`; it uses chained array methods:
```ts
// Python: [m.content for m in messages if m.role == "user"]
const userTexts = messages
  .filter((m) => m.role === "user")
  .map((m) => m.content);
```
Common ones: `.map()`, `.filter()`, `.find()`, `.some()`, `.join("\n")`.

---

## 3. How `harness.ts` (Step 0) Works

1. **Client & Config:** Reads `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `MODEL` from `process.env` (loaded via Node's `--env-file-if-exists=.env` flag in `package.json`).
2. **State (`messages`):** Single in-memory array `OpenAI.ChatCompletionMessageParam[]`. The API is stateless—every call sends the entire array.
3. **Loop (`while (true)`):**
   - `await rl.question("> ")` reads one line from stdin (`try/catch` breaks cleanly on EOF/Ctrl+D).
   - Appends `{ role: "user", content: input }` to `messages`.
   - Calls `client.chat.completions.create({ model, max_tokens: 16000, messages })`.
   - Appends the full `res.choices[0].message` back to `messages` (preserving structure, not just raw text—critical once tool calls are added in Step 1).
   - Prints `msg.content` to stdout.

---

## 4. Two Commands You'll Run Every Step
- `corepack pnpm typecheck` → runs `tsc --noEmit` (catches type/schema bugs before running).
- `corepack pnpm start` → runs `node --env-file-if-exists=.env --import tsx harness.ts`.
