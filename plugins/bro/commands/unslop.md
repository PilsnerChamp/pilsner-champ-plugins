---
description: Turns unslop's plain voice on or off, or lists its commands and prompt aliases.
argument-hint: "[on|off|refresh]"
disable-model-invocation: true
---

The bro plugin already attached the response to your context as a
block bracketed by `UNSLOP_RENDER_BEGIN` and `UNSLOP_RENDER_END`.

Print the exact content between those two sentinels verbatim. Strip the
sentinel lines themselves. Preserve every character inside the fenced
code block, including spacing. Do not add commentary, follow-up
questions, or tool calls.

If no `UNSLOP_RENDER_BEGIN` block was injected, the hook did not run.
Print:

```
unslop hook did not run. Check that node is on PATH and start a new session.
```

Then stop.
