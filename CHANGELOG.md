# Changelog

## [Unreleased]

- Replace binding snapshot/comparison helpers with Objwalk clone/equally, supporting nested Date values and detecting structurally equal root replacements. Object symbol/non-enumerable keys now participate; array holes equal undefined, and invalid dates compare unequal.

## [0.10.0]

- Add `App.bind` with snapshot, identity, and custom comparisons, shared RAF or latency-based polling, and lifecycle cleanup.

## [0.9.0]

- Add the read-only `App.parent` getter for the current HTML/SVG parent wrapper, or `null`.
