#!/bin/sh
# Publish local main to the public repo (github.com/soheilprojects/streetbite) as one new commit
# on top of the last published one. The hackathon repo (origin) and its history stay private.
set -e
msg="${1:?usage: ./publish.sh \"what changed\"}"
export GIT_AUTHOR_NAME=Soheil GIT_COMMITTER_NAME=Soheil
export GIT_AUTHOR_EMAIL=317229965+soheilprojects@users.noreply.github.com GIT_COMMITTER_EMAIL="$GIT_AUTHOR_EMAIL"
git fetch -q streetbite main
parent=$(git rev-parse streetbite/main)
snap=$(git commit-tree "main^{tree}" -p "$parent" -m "$msg")
git push streetbite "${snap}:refs/heads/main"
