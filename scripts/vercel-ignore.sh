#!/usr/bin/env bash
# Vercel "Ignored Build Step" (vercel.json ignoreCommand), run from the project's root directory (frontend/ or backend/).
# Exit 0 = skip the build, exit 1 = build (https://vercel.com/docs/project-configuration/project-settings#ignored-build-step).
# Builds only when a file that the deployed output reads changed since the last deployed commit (VERCEL_GIT_PREVIOUS_SHA,
# else HEAD^). README, docs, tests, e2e specs, scripts and evidence files the app does not import never deploy.
# Any git error (shallow clone without the base, first deploy) builds, so a real change is never skipped.
set -u
project="${1:?frontend|backend}"
base="${VERCEL_GIT_PREVIOUS_SHA:-HEAD^}"
changed=$(git diff --name-only --relative "$base" HEAD -- . 2>/dev/null) || { echo "no diff base ($base): build"; exit 1; }
[ -z "$changed" ] && { echo "nothing under $project/ changed since $base: skip"; exit 0; }
relevant=""
while IFS= read -r f; do
  case "$f" in
    *.md|test/*|e2e/*|scripts/*|playwright*.ts|vitest*.ts) continue ;;
  esac
  if [ "$project" = frontend ] && [[ "$f" == evidence/* ]]; then
    # evidence is only part of the build when src/ imports that exact file
    grep -rqF -- "evidence/${f#evidence/}" src || continue
  fi
  relevant+="$f"$'\n'
done <<< "$changed"
if [ -z "$relevant" ]; then echo "only docs/tests/evidence changed under $project/ since $base: skip"; exit 0; fi
printf 'build, changed:\n%s' "$relevant" | head -20
exit 1
