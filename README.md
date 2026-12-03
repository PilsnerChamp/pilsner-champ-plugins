# pilsner-champ-plugins

Claude Code plugins by PilsnerChamp. There's one so far, which makes this the smallest marketplace you'll add all week.

<p align="center">
  <img src="assets/unslop.gif" width="800" alt="A short cartoon. A man at a desk asks: can you check if that's deployed yet? The helper on his left buries herself under a stack of printouts. The helper on his right holds up a note that says: No, not yet.">
</p>

## bro: unslop for Claude Code

bro is a Claude Code plugin that turns on unslop mode, which gets Claude to talk to you like a colleague would, in plain sentences with the technical detail left in. No em dashes, no "Great question!", and nobody delves into anything.

It also gives you one-word shortcuts. Put one first in the prompt:

```text
bro: why is the build red?
scr ascii: how does the deploy work?
```

`bro` gets you two or three plain sentences, and the plugin takes its name from it. `scr ascii` gets you a compressed answer with an ASCII diagram.

The whole voice is one markdown file, so you can fork it and change it to suit you.

The details are in the [bro README](plugins/bro/README.md): how the rules load, the `/unslop` command, every shortcut, and the settings.

## Install

Inside Claude Code, add the marketplace once:

```text
/plugin marketplace add PilsnerChamp/pilsner-champ-plugins
```

Then install `bro` from it:

```text
/plugin install bro@pilsner-champ-plugins
```

Start a new session after installing, because the rules load at session start.

To try it for one session without installing it, clone the repo and run this from its root:

```bash
claude --plugin-dir plugins/bro
```

Each folder under `plugins/` is one plugin, and its README says what else it needs and how to use it.

## Tested setups

Linux and WSL2. Each plugin's README names the Claude Code version it was tested with. I haven't tried macOS or native Windows. If you do, open an issue and tell me how it went, good or bad.

## Sending a change

Found a bug, or caught Claude saying "delve" with unslop mode on? Read [CONTRIBUTING.md](CONTRIBUTING.md) first, because pull requests work a little differently here.
