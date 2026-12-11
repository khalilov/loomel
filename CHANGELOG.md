# Changelog

## [0.11.1]

- Fix `App.bind` recursively copying an entire collection when a bound item has a hidden reference to its owner. Snapshots and deep comparisons now traverse only own enumerable string keys. Array holes are distinct from explicit `undefined`.

## [0.11.0]

- Share HTML/SVG configuration initialization through an internal helper, preserving props, event, and children ordering.

- Use Objwalk shallow traversal without path metadata for HTML/SVG props, styles, dataset updates, and configured event handlers.

- Replace binding snapshot/comparison helpers with Objwalk clone/equally, supporting nested Date values and detecting structurally equal root replacements. Object symbol/non-enumerable keys now participate; array holes equal undefined, and invalid dates compare unequal.

## [0.10.0]

- Add `App.bind` with snapshot, identity, and custom comparisons, shared RAF or latency-based polling, and lifecycle cleanup.

## [0.9.0]

- Add the read-only `App.parent` getter for the current HTML/SVG parent wrapper, or `null`.
