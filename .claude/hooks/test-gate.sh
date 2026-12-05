#!/usr/bin/env bash
# Stop hook: block Claude from finishing while the type check or tests fail.
# Exit 0 = allow stop. Exit 2 = block stop; stderr is shown to Claude.
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 2

if [ ! -d node_modules ]; then
  echo "node_modules missing. Run: npm ci" >&2
  exit 2
fi

output=$( { npm run --silent typecheck && npm test --silent; } 2>&1 )
code=$?
if [ "$code" -eq 0 ]; then
  exit 0
fi
echo "typecheck or tests failed (exit $code). Fix them before finishing:" >&2
echo "$output" | tail -n 40 >&2
exit 2
