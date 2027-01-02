# Installing commits.exe (instructions for AI coding agents)

The user wants the commits.exe card on their own GitHub profile. Your job: install it,
check it works, and tell them where to look. It takes one command.

## 1. Check what you need

- `gh auth status` must say they are logged in. If not, ask them to run `gh auth login`
  (it is interactive, they do it, not you).
- The token needs the `workflow` scope, because the install adds a GitHub Action.
  If `gh auth status` does not list `'workflow'`, ask them to run
  `gh auth refresh -h github.com -s workflow`.
- `git`, `python3` and `curl` must exist.

## 2. Run the installer

```bash
curl -fsSL https://raw.githubusercontent.com/collasanta/commits-exe/main/install.sh | bash
```

What it does, so you can explain it:
- clones their profile repo `<login>/<login>` (creates it, public, if it does not exist:
  ask before letting that happen if you are unsure they want a profile README);
- copies `commits-exe/` (fetch.py, card.py, sprite.py) and `.github/workflows/commits-exe.yml`;
- draws the card once with their data;
- puts the card at the top of their README between `<!-- commits-exe:start -->` and
  `<!-- commits-exe:end -->` (running it again only refreshes that block). The image
  loads through `https://commits-exe.33web-dev.workers.dev/<login>.svg`, which counts the
  profile views and writes them next to the eye in the card's top-left corner
  (`d · w · m · y · t` = today, last 7 days, this month, this year, lifetime).
  `COMMITS_EXE_NO_VIEWS=1` links `./commits-exe/card.svg` directly instead;
- commits and pushes.

To preview without pushing, run it with `COMMITS_EXE_DRY=1` and look at the
`commits-exe/card.svg` it reports.

## 3. Check it worked

- `gh run list -R <login>/<login> -w commits-exe.yml` after triggering
  `gh workflow run commits-exe.yml -R <login>/<login>`: the run should succeed.
- Open `https://github.com/<login>`. GitHub caches images, so a fresh card can take a
  few minutes to show.

## 4. Tell the user

- The card refreshes itself every day at 03:17 UTC.
- The small eye in the top-left corner shows their profile views. It counts every load
  of the card, reloads included.
- If they have private repos, they should turn on **Settings → Public profile →
  "Include private contributions on my profile"**, otherwise the daily refresh only
  counts public contributions.
- To move the card under something else in their README, move the whole
  `commits-exe:start … end` block. To remove it, delete that block, the
  `commits-exe/` folder and `.github/workflows/commits-exe.yml`.

Do not change the card's code unless the user asks. Do not add tokens or secrets: the
Action's built-in token is enough.
