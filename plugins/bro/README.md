# bro: unslop for Claude Code

bro is a Claude Code plugin that turns on unslop mode. Unslop mode makes
Claude sound like a person explaining something to a colleague, not like a
system producing a report.
Answers come out plain, clear and no-bs, with the technical detail left in.

## What it sounds like

You ask: "can you check if that's deployed yet?"

Without unslop:

> Only part of it so far. Every scheduled job pulls the code fresh from main
> at start, so pushing to main is the deploy. This morning's sync job started
> at 06:30 UTC and ran commit `a3f9c07`. That commit has the parser change
> and nothing else. The other two commits landed at 14:10 UTC, after that job
> had already run.

With unslop:

> No, not yet. The latest code is on main, but the only thing running is this
> morning's sync job, and it has just the first of the three changes.
> Tomorrow's 06:30 UTC run picks up the rest on its own.

Both answers are true. Only one of them answers the question.

The rules behind it, in short:

- The answer comes first, and a yes-or-no question gets yes or no first.
- Short is the default. A status question gets one to three sentences.
- No em dashes, no "Great question!", and no words like "delve", "robust",
  or "seamless".
- Each point is said once, and nothing ends with a summary.

The full set is in `ai-docs/voice.md`.

## What it does

The mode is on by default, and each project toggles it on its own. The plugin
is hooks and one command, with no custom skills or sub-agents.

- At session start it injects the rules in `ai-docs/voice.md`, then a second
  block with the do-and-do-not exchanges in `ai-docs/voice-examples.md`. The
  model has both from the first turn and never has to read a file.
- On every prompt, while the mode is on, it repeats the short "Every turn"
  section of `ai-docs/voice.md`, so the voice holds up in a long session. The
  same hook handles `/unslop`, the typed toggles, and the prompt aliases.
- While the mode is on, after Claude edits a `.md` or `.mdx` file, it reports
  em and en dashes, curly quotes, arrows, and title-case headings in the
  prose. The report is informational only.
- When the mode is on and a final reply has an em or en dash outside code, it
  sends the reply back once for a rewrite. In an interactive session you see
  the dashed draft, then the rewrite.

## Needs

- Node 22 or newer on `PATH`. The hooks run on `node`, and there's nothing
  else to install. To check, run `tools/doctor.sh` from the plugin folder. It
  prints one `pass:` or `fail:` line and exits non-zero on a failure.
- Tested on Linux and WSL2 with Claude Code 2.1.321.

## Install

From the marketplace, inside Claude Code:

```text
/plugin marketplace add PilsnerChamp/pilsner-champ-plugins
/plugin install bro@pilsner-champ-plugins
```

Or from a clone of the repo, for one session:

```bash
claude --plugin-dir plugins/bro
```

Start a new session after installing, because the rules load at session start.

## Use

### Commands

- `/unslop` prints the current mode, the commands, and the aliases.
- `/unslop on` turns the mode on.
- `/unslop off`, `/unslop stop`, or `/unslop disable` turns it off.
- `/unslop refresh` turns the mode on and injects `ai-docs/voice.md` again.
  Use it when a long session has drifted, and in place of `/unslop on` after
  a `/clear` or a compaction that happened while the mode was off, because
  the rules are no longer in the context then. It doesn't resend the examples.

If another command of yours is already called `/unslop`, type
`/bro:unslop` instead. Both forms work the same.

Typing it works too. "activate unslop" and "unslop mode on" turn it on.
"stop unslop" and "unslop off" turn it off, and so does "normal mode" when
those two words are the whole prompt. Claude confirms the new mode either
way. For the other phrases the prompt has to be eight words or fewer and
can't start with `<`. That way a longer prompt, or a pasted report that
happens to quote one of them, toggles nothing.

### Aliases and modifiers

Every alias goes first in the prompt, followed by any modifiers, then a colon
and your prompt:

```text
<alias> [modifiers]: <your prompt>
```

```text
bro: why is the build red?
scr eli ascii: how does the hook read the file?
scr
```

The first line asks for the answer in two or three plain sentences. The
second asks for a compressed answer in everyday words, with an ASCII diagram.
The third has no prompt, so it compresses the previous answer.

An alias is a short word for a request you make all the time. The prompt hook
expands it, so nothing depends on the model remembering a table. A leading
slash is fine, and an alias works whether the mode is on or off.

| Alias | Asks for |
|---|---|
| `scr` | the previous answer, compressed |
| `foc` | only the single most important point |
| `bro` | two or three plain sentences |
| `ref` | short reference codes on every item |
| `kiss` | simple code and design, no overengineering |
| `grill` | the strongest case against its own recommendation, then the recommendation |

| Modifier | Adds |
|---|---|
| `eli` | an explanation for an 18-year-old |
| `ascii` | an ASCII diagram |

Modifiers work with every alias and go in either order.

An alias anywhere else in the prompt does nothing, so `focus on tests` and
`refactor scr.js` don't fire. A comma, question mark, or period can end the
alias in place of the colon, as in `bro, what now`. With no prompt, an alias
applies to the previous answer.

The colon is optional, so `bro why is the build red` works too. That also
means any prompt whose first word is an alias fires it: `grill me on this
plan` runs `grill`, and `ref the spec` runs `ref`. Start such a prompt with
another word when you don't want the alias. The full expansions are in
`hooks/unslop-aliases.js`, and `/unslop` prints them.

### The mode flag

The mode lives in a small flag file per project, named by a hash of the
project path, inside the data folder Claude Code gives the plugin. That keeps
it out of your repo, and `/plugin uninstall bro` removes it. If Claude Code
sets no data folder, the flag goes to `~/.claude/unslop/`.

Every session that starts or resumes turns the mode on, so `off` lasts until
then. It holds through `/clear` and through a compaction. Sessions in the
same project share the flag: `off` in one turns the others off from their
next prompt, and a new session in that project turns them all back on.

### Settings and the markdown lint

- Set `UNSLOP_REMINDER=off` in the environment to silence the per-turn
  reminder. The commands and aliases keep working.
- The markdown lint runs only while the mode is on. It skips this plugin's
  own `ai-docs/`, since that folder lists every tell on purpose. To silence
  it for one file, put `<!-- unslop-lint: off -->` anywhere in that file.

### Changing the voice

Change the voice in a clone or a fork of the repo, and load it with
`claude --plugin-dir plugins/bro` or install it from your fork. An
installed copy is replaced on every update, so edits made there are lost.

Put a new rule in `ai-docs/voice.md`, not in a hook string. Every hook output
has to stay under 10000 characters, because Claude Code shows the model only
a 2000-character preview of anything longer. The rules sit close to that cap,
so a new rule usually means cutting something else, and the tests fail once
the file goes over. Add a pair to `ai-docs/voice-examples.md` when a real
exchange shows a failure the rules alone didn't prevent.

## Tests

Run from the plugin folder:

```bash
node --test "tests/test-*.js"
```
