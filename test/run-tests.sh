#!/bin/sh
set -eu
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
ln -s "$PWD/node_modules" "$out/node_modules"
./node_modules/.bin/tsc shared/flow.ts client/ActivityPanel.tsx shared/board.ts --jsx react-jsx --skipLibCheck --module nodenext --target ES2020 --outDir "$out"
cp test/flow.cjs test/panel.cjs "$out/"
node --test "$out/panel.cjs" test/board.cjs "$out/flow.cjs" test/sessions.cjs
