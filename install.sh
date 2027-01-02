#!/usr/bin/env bash
# commits.exe installer: puts the card at the top of your GitHub profile README
# and adds a daily GitHub Action that redraws it.
#
#   curl -fsSL https://raw.githubusercontent.com/collasanta/commits-exe/main/install.sh | bash
#
# Needs: git, python3, curl and the GitHub CLI (gh), logged in.
# Options (env): COMMITS_EXE_LOGIN=<user>   install for this account instead of the gh one
#                COMMITS_EXE_DRY=1          do everything but push (and print where the result is)
#                COMMITS_EXE_NO_VIEWS=1     no views counter: the README shows card.svg directly
set -euo pipefail

SRC_REPO="collasanta/commits-exe"
VIEWS_URL="https://commits-exe.33web-dev.workers.dev"
REF="${COMMITS_EXE_REF:-main}"

say() { printf '\033[32m›\033[0m %s\n' "$*"; }
die() { printf '\033[31m✗\033[0m %s\n' "$*" >&2; exit 1; }

for c in git gh python3 curl tar; do command -v "$c" >/dev/null || die "missing: $c"; done
gh auth status >/dev/null 2>&1 || die "log in to the GitHub CLI first:  gh auth login"
if [ -z "${COMMITS_EXE_DRY:-}" ] && ! gh auth status 2>&1 | grep -q "'workflow'"; then
  die "your gh login can't add GitHub Actions yet. Run:  gh auth refresh -h github.com -s workflow   then run this again."
fi

LOGIN="${COMMITS_EXE_LOGIN:-$(gh api user -q .login)}"
PROFILE="$LOGIN/$LOGIN"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
GIT=(git -c credential.helper= -c 'credential.helper=!gh auth git-credential')

if ! gh repo view "$PROFILE" >/dev/null 2>&1; then
  [ -n "${COMMITS_EXE_DRY:-}" ] && die "$PROFILE does not exist (dry run, not creating it)"
  say "creating your profile repo $PROFILE"
  gh repo create "$PROFILE" --public --add-readme -d "My GitHub profile" >/dev/null
fi

say "cloning $PROFILE"
"${GIT[@]}" clone -q "https://github.com/$PROFILE.git" "$WORK/profile"

say "downloading commits.exe"
if [ -n "${COMMITS_EXE_LOCAL:-}" ]; then
  SRC="$COMMITS_EXE_LOCAL"
else
  curl -fsSL "https://github.com/$SRC_REPO/archive/refs/heads/$REF.tar.gz" | tar -xz -C "$WORK"
  SRC="$(ls -d "$WORK"/commits-exe-*)"
fi

cd "$WORK/profile"
mkdir -p commits-exe .github/workflows
cp "$SRC"/commits-exe/fetch.py "$SRC"/commits-exe/card.py "$SRC"/commits-exe/sprite.py commits-exe/
cp "$SRC"/commits-exe/workflow.yml .github/workflows/commits-exe.yml
printf 'stats.json\n__pycache__/\n' > commits-exe/.gitignore

say "drawing your card"
GH_TOKEN="$(gh auth token)" COMMITS_EXE_LOGIN="$LOGIN" python3 commits-exe/fetch.py >/dev/null
python3 commits-exe/card.py >/dev/null

# put the card at the top of the README (or refresh it if it is already there).
# The image comes through the views counter, which serves this repo's card.svg with the
# page views next to the eye in its corner. COMMITS_EXE_NO_VIEWS=1 links the file directly.
CARD_SRC="$VIEWS_URL/$LOGIN.svg"
[ -n "${COMMITS_EXE_NO_VIEWS:-}" ] && CARD_SRC="./commits-exe/card.svg"
CARD_SRC="$CARD_SRC" python3 - <<'PY'
import os, re
block = ('<!-- commits-exe:start -->\n'
         f'<a href="https://github.com/collasanta/commits-exe"><img src="{os.environ["CARD_SRC"]}" width="840" '
         'alt="commits.exe: my commits per month, updated daily" /></a>\n'
         '<!-- commits-exe:end -->')
old = open("README.md").read() if os.path.exists("README.md") else ""
if "<!-- commits-exe:start -->" in old:
    new = re.sub(r"<!-- commits-exe:start -->.*?<!-- commits-exe:end -->", lambda m: block, old, flags=re.S)
else:
    new = block + "\n\n" + old
open("README.md", "w").write(new)
PY

git add README.md commits-exe .github/workflows/commits-exe.yml
ID=()
git config user.email >/dev/null || ID=(-c "user.name=$LOGIN" -c "user.email=$LOGIN@users.noreply.github.com")
git ${ID[@]+"${ID[@]}"} commit -qm "Add commits.exe card (github.com/$SRC_REPO)" || say "nothing new to commit"

if [ -n "${COMMITS_EXE_DRY:-}" ]; then
  trap - EXIT
  say "dry run: not pushed. Result is in $WORK/profile"
  exit 0
fi
"${GIT[@]}" push -q
say "done → https://github.com/$LOGIN"
say "it redraws itself every day. For private-repo commits to count, turn on"
say "Settings → Public profile → \"Include private contributions on my profile\"."
