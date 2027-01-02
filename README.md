# commits.exe

**Is your GitHub on an exponential?** A live card for your profile README: your commits
per month since day one, this week / last week / this month, the jump from one year to
the next, and two little agents typing away. It redraws itself every day.

<a href="https://github.com/collasanta"><img src="./docs/example.svg" width="840" alt="commits.exe card for @collasanta, updated daily" /></a>

## Put it on your profile

**One line** (needs the [GitHub CLI](https://cli.github.com), logged in):

```bash
curl -fsSL https://raw.githubusercontent.com/collasanta/commits-exe/main/install.sh | bash
```

**Or ask your AI agent** (Claude Code, Codex, Cursor…):

> Install github.com/collasanta/commits-exe on my GitHub profile.

It reads [AGENTS.md](AGENTS.md) and does the rest.

That's it. The installer adds the card to the top of your `<you>/<you>` README and a
GitHub Action that refreshes it daily. No tokens, no secrets, no server of your own.

## What's on the card

| | |
|---|---|
| `status: exponential` | your growth per year, fitted over the last 5 years. Below ×1.3/yr it says `linear-ish`, below ×1 `compiling...`. |
| Commits per month | 3-month moving average since your account was created, with each past year's peak marked. |
| This week · last week · this month | live counters, with this month compared to the same days of last month. |
| Commits per year | the last 5 years, with the % jump between each. The current year pulses: it's still going. |
| RSI factor | `ON` when every year grew faster than the one before. Recursive self-improvement, obviously. |

Not financial advice.

## Good to know

- **Private repos**: turn on *Settings → Public profile → Include private contributions on my
  profile*, or the daily refresh only counts public contributions.
- **Images are cached** by GitHub, so a new card can take a few minutes to show up.
- **Move it** by moving the `<!-- commits-exe:start -->…<!-- commits-exe:end -->` block in your README.
- **Remove it** by deleting that block, the `commits-exe/` folder and `.github/workflows/commits-exe.yml`.
- **Preview first**: `COMMITS_EXE_DRY=1` in front of `bash` does everything except push.
- **Views** are counted each time GitHub loads the card, so reloads and bots count too.
  Days are UTC. Don't want them? Install with `COMMITS_EXE_NO_VIEWS=1` and the card shows the
  eye alone.

## How it works

`commits-exe/fetch.py` reads your contribution calendar from the GitHub GraphQL API,
`commits-exe/card.py` draws an SVG with CSS animations (GitHub renders those, no JavaScript),
and `commits-exe/sprite.py` is the pixel agent. Plain Python 3, no dependencies.

Your README loads the card through `commits-exe.33web-dev.workers.dev/<you>.svg`, a small
Cloudflare Worker (`worker/`) that adds one view, reads the `card.svg` your Action committed,
writes the view counts next to the eye and serves it uncached, so GitHub asks again on every
visit.

MIT licensed. Made by [@collasanta](https://github.com/collasanta).
