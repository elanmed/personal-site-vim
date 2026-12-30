#!/bin/bash

mode="$1"
if [[ $mode != "write" && $mode != "check" ]]; then
  echo "Usage: $0 <write|check>" >&2
  exit 1
fi

targets=(src/ scripts/ e2e/ playwright.config.ts index.html vite.config.ts eslint.config.mjs tsconfig.json)
if [[ $mode == "write" ]]; then
  targets+=(content/)
fi

npx prettier "--$mode" "${targets[@]}" || exit 1
