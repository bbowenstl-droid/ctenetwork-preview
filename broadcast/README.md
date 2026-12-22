# Matchup open (preview)

Preview only. `sample.js` and `?sample=live` must never be copied to the live site.

- `matchup.html` page; borrows the shared shell and data files from `../channel67/` through `<base>`.
- `crests.js` franchise crests. `model.js` facts, pure and tested. `stage.js` drawing and clock. `page.js` Sleeper loading.
- Links: `matchup.html?week=16&owners=jacob-carter`. Add `&open=1` to force the open, `&open=0` for the settled board.
- Test: `node --test broadcast/tests/model.test.cjs`
