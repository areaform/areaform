# @areaform/wayfinding

## 0.5.0

### Patch Changes

- Updated dependencies [13e1694]
    - @areaform/core@0.5.0

## 0.4.0

### Minor Changes

- d3552f5: Windows (ADR-0037): a new Opening kind, `window`, on a Wall, with optional `sill` and `top` heights (0.9 m and 2.1 m when absent). The 3D view keeps the Wall below and above it with glass between, the 2D plan draws the architect's symbol, Wayfinding never routes through one, and the Editor places windows with a kind picker beside the Door tool. Readers up to 0.3.0 refuse a plan with a window; from this version on, `fromJSON` skips an Opening of a kind it does not know instead of refusing the plan.

### Patch Changes

- Updated dependencies [ae3c7fd]
- Updated dependencies [c8bbd1d]
- Updated dependencies [6e4ac7a]
- Updated dependencies [1c24f7a]
- Updated dependencies [6e4ac7a]
- Updated dependencies [ae3c7fd]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [c17f294]
- Updated dependencies [6e4ac7a]
- Updated dependencies [d3552f5]
- Updated dependencies [d3552f5]
    - @areaform/core@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [a9d7557]
- Updated dependencies [8289ac8]
- Updated dependencies [e528884]
    - @areaform/core@0.3.0

## 0.2.0

### Patch Changes

- @areaform/core@0.2.0

## 0.1.0

### Minor Changes

- First public release. The walkable area of a Level and the shortest walking route between two points, across Levels by stairs, lifts and ramps, step-free when asked; in the browser, no server.
