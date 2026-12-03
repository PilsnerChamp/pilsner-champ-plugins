#!/usr/bin/env bash
# bro doctor: checks the one thing bro needs outside itself, Node 22 or
# newer on PATH. Prints one pass or fail line, and exits 0 on pass, 1 on fail.

if ! command -v node >/dev/null 2>&1; then
  echo "fail: node is not on PATH; bro needs Node 22 or newer"
  exit 1
fi

version=$(node --version 2>/dev/null)
major=${version#v}
major=${major%%.*}
if [[ $major =~ ^[0-9]+$ ]] && (( major >= 22 )); then
  echo "pass: node $version"
  exit 0
fi

echo "fail: node ${version:-with no version} is too old; bro needs Node 22 or newer"
exit 1
