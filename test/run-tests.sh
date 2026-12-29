#!/bin/sh
set -eu
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
ln -s "$PWD/node_modules" "$out/node_modules"
./node_modules/.bin/tsc shared/review.ts shared/plan.ts shared/flow.ts client/ActivityPanel.tsx client/TaskMap.tsx shared/board.ts --jsx react-jsx --skipLibCheck --module nodenext --target ES2020 --outDir "$out"
cp test/graph.cjs test/review.cjs test/plan.cjs test/flow.cjs test/panel.cjs test/map.cjs "$out/"
node --test "$out/graph.cjs" "$out/review.cjs" "$out/plan.cjs" "$out/panel.cjs" test/board.cjs "$out/flow.cjs" "$out/map.cjs" test/sessions.cjs
