# @areaform/mcp

## 0.1.2

### Patch Changes

- e528884: A `storage` Space Kind for self-storage: its Preset rents units (`unit`, exclusive, routes go round them) along corridors, with a reception, a loading bay, parking, an office, WCs and service rooms, on a 25 cm grid with 3 m Levels. A new `reception` Zone Category, with its colour and the `concierge-bell` icon, named in English, Polish, Ukrainian and Russian. The Editor's wizard offers "Self-storage", and the MCP server lists the Kind.
- Updated dependencies [a9d7557]
- Updated dependencies [8289ac8]
- Updated dependencies [e528884]
    - @areaform/core@0.3.0
    - @areaform/render-3d@0.3.0

## 0.1.1

### Patch Changes

- Updated dependencies
    - @areaform/render-3d@0.2.0
    - @areaform/core@0.2.0

## 0.1.0

### Minor Changes

- First public release. An MCP server (`npx @areaform/mcp`) through which an agent such as Claude builds a Draft of a plan from a Figma frame or an image for a person to review, and updates a saved plan from the person's own records.
