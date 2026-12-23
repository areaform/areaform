# Areaform

An embeddable engine for modelling any physical place (exhibition hall, office, store, warehouse, flat, cinema, open-air field) with an open data model. One model serves many products.

## Language

### The place

**Space**:
The whole physical place a client models — an exhibition centre, a flat, an office, a store, a warehouse. One Document describes exactly one Space.
_Avoid_: Venue, Object, Site (a Site holds Spaces), Building, Project

**Site**:
A set of Spaces placed together on a map — two exhibition centres across a city, a campus, the fields of one farm. Routes between Spaces belong to the Site. One building with several wings stays one Space with Level Groups.
_Avoid_: Map (the base map under it), Campus, Atlas, Portfolio

**Inner Space**:
A Space shown inside a Zone of another Space — a shop's own plan inside a shopping centre's unit, a container inside a storage site, a room inside a flat — named by the Zone's `innerSpace` and optionally fitted into it. Inner Spaces nest to any depth. It stays a Space of its own with its own Document and Publish; only the outer Space's owner names it.
_Avoid_: Nested Space, Sub-space, Child Space, Tenant plan, Link

**Place**:
In the hosted product, a Space that is embedded on its own: the top Space of a tree of Inner Spaces, or one turned into a place. Pro is priced per place; Inner Spaces are counted apart ([ADR-0034](docs/adr/0034-inner-spaces-in-any-zone-at-any-depth.md)).
_Avoid_: Location, Venue, Seat

**Unit**:
A Zone a tenant occupies in a shopping centre, to let or let, with its number in `data.unit`: a unit to let has the Zone Category `unit`, a let one its shop's category (`books`, `fashion`…). In a centre, the Zone an Inner Space is shown inside.
_Avoid_: Shop (the business, not its Zone), Lot, Store

**Through route**:
One route from Here in a Space, through a fitted Inner Space's entrance, to a place inside it: the shop's ground floor merged into its unit for routing, with the step "Enter Volt", and so on through every fitted level deeper. Without a Fit there is none; the route ends at the Zone.
_Avoid_: Nested route, Cross-space route, Site route (between the Spaces of a Site)

**Fit**:
Where an Inner Space's plan lies in its Zone: turned by `rotation`, then moved by `x` and `y`. Both plans are in metres, so a Fit never scales. Without one, the Inner Space is shown on its own.
_Avoid_: Transform, Placement, Alignment

**Space Kind**:
What sort of place a Space is (exhibition, office, store, warehouse, cafe, mall, storage, flat, or client-defined). It only selects a Preset; it never changes how the core behaves.
_Avoid_: Type, Category, Template

**Preset**:
A named bundle of defaults for a Space Kind — the grid step and level height applied when a Space is created, and the Zone Categories the editor suggests, each marked Exclusive or Restricted. It is looked up from the Space Kind, never stored. It names categories but does not colour them (the renderer's Theme does), and does not choose editor tools (the host does).
_Avoid_: Template, Profile, Theme

**Document**:
The serialised (JSON) form of one Space, including its schema version.
_Avoid_: File, Plan, Map

**Level**:
One horizontal storey of a Space, with its own elevation, ceiling height and Outline. All Levels share one coordinate system.
_Avoid_: Floor, Storey, Layer

**Ordinal**:
A Level's place in the vertical stack: 0 is the ground Level, higher numbers are above it, negative ones below ground. Levels in different Level Groups may share an ordinal. Moving a Level up or down changes its ordinal and re-stacks elevations.
_Avoid_: Index, Floor number

**Level Group**:
An optional display label that groups Levels in the level switcher (e.g. "Pavilion A") when a Space has several buildings. Not an entity of its own; several Levels may share an ordinal.
_Avoid_: Building, Wing, Section

**Outline**:
The footprint of a Level — the boundary of its floor area, possibly with holes (e.g. an atrium). Independent of Walls.
_Avoid_: Contour, Boundary, Perimeter

**Footprint**:
The optional outer contour of the whole Space as seen on a map: a building's walls from outside or a field's boundary. It need not match any Level's Outline; parts of the Footprint outside a Level's Outline are simply not in use.
_Avoid_: Outline (that is one Level's floor), Contour, Silhouette

**Content Language**:
A language the Space's own text (Zone labels; Level, Connection and Space names) is written in. A Space has one default Content Language (`languages.default`) and may offer others (`languages.others`); translations sit beside each text (`labels` beside `label`, `names` beside `name`), and the author picks which language they are filling in. Unrelated to the language of the Editor's interface ([ADR-0011](docs/adr/0011-content-languages-in-the-document.md)).
_Avoid_: Locale (that is the interface language), Translation (a translation is the text in one Content Language)

### Structure

**Wall**:
A straight wall edge between two Wall Nodes, with a thickness. Walls form a graph; they are a separate layer from the Outline.
_Avoid_: Segment, Partition (as a separate entity), Exterior wall (as a separate entity)

**Wall Node**:
A point shared by one or more Walls; moving it moves every Wall attached to it.
_Avoid_: Vertex, Joint, Corner

**Opening**:
A gap in a Wall or the Outline — a door, entrance, passage or emergency exit people pass through, or a window, for looks only, that they never do ([ADR-0037](docs/adr/0037-windows-for-looks-on-walls.md)). Either **hosted** (placed at an offset along a Wall, moving with it) or **free** (placed by position and angle, typically on the Outline where no Wall is modelled); a window is always hosted.
_Avoid_: Door (as the general term), Gate, Portal

**Door clear area**:
What is kept clear of Objects at a door, entrance, passage or exit (never a window): its width and 0.2 m past each end, a metre deep on both sides of its Wall. Furnish keeps it clear, and an Object in it is a Diagnostic, so the two always agree ([ADR-0040](docs/adr/0040-objects-from-a-built-in-catalogue.md#update-2026-12-13-furniture-problems-at-doors-and-in-walkways)).
_Avoid_: Door swing, Clearance zone

**Hinge**:
The jamb a door's leaf hangs from: the **start** or **end** of the Opening, looking along its Wall from the Wall's first Wall Node.
_Avoid_: Handing, Pivot

**Swing**:
The side of the Wall a door opens to, **left** or **right** looking from the Opening's start to its end.
_Avoid_: Opening direction (an Opening is the gap, not the motion)

**Connection**:
A means of moving between Levels — stairs, elevator, escalator or ramp — as one entity that stops on two or more Levels.
_Avoid_: Transition, Link, Portal, Vertical

**Stop**:
The part of a Connection on one particular Level: its footprint there and its entry point. A one-way Connection (an escalator) runs from its first Stop to its last.
_Avoid_: Landing, Station

### Areas

**Zone**:
A named, styled area on a Level that carries client data (a booth, a department, a bookable desk area).
_Avoid_: Area, Region, Room, Space

**Stand**:
An exhibition stand on a Zone, usually a booth: walls, posts and a fascia with the exhibitor's name, built from the Zone's outline when drawn, so it fits a booth of any size ([ADR-0043](docs/adr/0043-stands-as-a-style-of-the-booth-zone.md)). The Document keeps only its settings (`Zone.stand`): its style, the sides switched open or closed by hand, the fascia's text and its height. Its other sides are open or closed by what lies beyond them: a Wall or another booth closes a side, an aisle opens it. The **fascia** is the board over each open side that carries the name.
_Avoid_: Booth (the Zone itself), Shell (one style of stand)

**Zone Category**:
A client-defined classification of a Zone (booth, aisle, room…), suggested by the Preset or defined in the Document with a name, colour and an icon from the collection ([ADR-0018](docs/adr/0018-zone-categories-in-the-document.md)), and used for default styling. The core attaches no meaning to it.
_Avoid_: Zone type, Kind, Tag

**Walkway Zone**:
A Zone whose Category people walk through: aisle, corridor, mall, walkway, road, entrance or hall. A Zone's side facing one is open to it, and nothing but plants and small pieces that may stand where people pass (a pile of gifts) stands in one; any other Object that does, and in no smaller Zone inside it, is a Diagnostic.
_Avoid_: Passage, Circulation

**Exclusive Category**:
A Zone Category whose Zones must not overlap one another (e.g. booths at an exhibition), declared by the Preset. An overlap is a Diagnostic, not an Invariant.
_Avoid_: Unique category, Non-overlapping zone

**Restricted Zone**:
A Zone that is walkable but where nothing may be placed — aisles, fire lanes, the space in front of emergency exits.
_Avoid_: Dead zone, No-go zone, Forbidden area

**Walk-around Zone**:
A Zone that visitors' routes go around, not through — a booth, a stall, a bay (`walkAround`). Defaulted from its category by the Preset and changeable per Zone. It can still be a destination: the route ends at its edge ([ADR-0017](docs/adr/0017-wayfinding-inside-one-space.md)).
_Avoid_: Blocking zone, Solid zone, Obstacle (an Obstacle is a physical thing, not an area)

**Obstacle**:
A physical element on a Level that blocks movement — a column, a non-connection shaft (ventilation, utilities), a void. Elevator and stair footprints are Stops, not Obstacles.
_Avoid_: Blocker, Dead zone

### Furnishing

**Object**:
A physical thing placed on a Level's floor, inside its Outline — a shelf, desk, counter, pot plant — as an instance of an Object Type, at a position with a rotation in degrees (any angle, so it can stand along a slanted Wall), and for a Type that stretches a **length** of its own: its whole extent along its width, overhangs included, as it stands on the plan. For looks only: it never changes routes ([ADR-0040](docs/adr/0040-objects-from-a-built-in-catalogue.md)). Distinct from a Zone: a Zone is an area, an Object is a thing that may stand inside one; and from an Obstacle, which blocks movement.
_Avoid_: Item, Furniture, Asset, Prop, Decor
In the interface and in notes for people, "furniture" is fine where it reads more naturally ("Replace the furniture?"); in code, docs of the model and the ADRs, the thing is an Object.

**Object Type**:
A model in the built-in catalogue (`shelf-1.2m`, `plant-tall`) with its footprint, its **group** (what it is: tables, seating, storage, shop, plants or seasonal) and the Space Kinds it suits. Most long things come in fixed lengths, each a Type of its own (shelves, as shops build them from modules); a few **stretch**: a counter, a bar counter, a meeting table and a desk take any length within their Type's range, their middle stretched and their ends kept; a long one gets more of its **repeated part** (a table's pedestal, a desk's pair of legs) along its middle ([ADR-0044](docs/adr/0044-objects-of-adaptive-length.md)).
_Avoid_: Model, Template, Kind, Category

**Goods**:
What stands for sale on an Object — plain blocks on a shelf or a display table, part of its model — in three shades of one colour: the Zone's own in every Space Kind, made deeper to be seen on a light shelf. Distinct from the Object's accent, which in an office or a store is the brand's colour ([ADR-0040](docs/adr/0040-objects-from-a-built-in-catalogue.md#update-2026-12-22-shop-rows)).
_Avoid_: Products, Stock, Merchandise

**Furnish**:
Filling one Zone with Objects in a single step, from fixed rules per Zone Category, shown first as a proposal to Shuffle, Apply or Cancel. The rows run along a direction: the Zone's longest side, in a shop in from its front (the side shoppers enter by), or along a side the owner picks. Not AI and not saved: after Apply only the Objects remain ([ADR-0040](docs/adr/0040-objects-from-a-built-in-catalogue.md#update-2026-12-09-furnish)).
_Avoid_: Auto-layout, Populate, Generate, Decorate

### Authoring

**Element**:
Anything on a Level that can be selected and clicked: Wall, Wall Node, Opening, Zone, Obstacle, Stop, Object, Underlay. The Outline is not an Element.
_Avoid_: Item, Object, Entity, Shape

**Grid Step**:
The spacing of the snapping grid, in metres. A drawing aid only — geometry is not confined to grid cells.
_Avoid_: Square size, Cell size, Tile

**Underlay**:
A reference image (e.g. a scanned drawing) placed beneath a Level and calibrated to real-world scale by two points and a known distance, used as a tracing aid. A Level may have several. Not part of the plan's geometry.
_Avoid_: Background, Backdrop, Blueprint, Overlay

**Command**:
A single, serialisable, undoable change to a Document. The only way a Document changes.
_Avoid_: Action, Operation, Mutation

**Invariant**:
A rule a Document must always satisfy; a Command that would break one is rejected.
_Avoid_: Constraint, Error

**Diagnostic**:
A non-blocking problem found in a Document (e.g. a Zone outside the Outline), reported to the user as a warning. In the interface, and in text for people and AI assistants, it is a **Problem** (the Editor's Problems list).
_Avoid_: Warning, Lint, Issue

**Tool**:
The Editor's current mode of pointer input — Select, Wall, Zone or Door. Exactly one is active.
_Avoid_: Mode (except for a tool's own variants, e.g. rectangle/polygon Zone drawing), Brush

**Overlay**:
Transient Editor graphics drawn above the plan — previews, snap markers, selection boxes. Never part of the Document.
_Avoid_: Preview layer, Ghost, Guides

**Snap**:
Moving a pointer position to the nearest meaningful point — a Wall Node, a vertex, an edge, the grid, or a 15° direction — unless Alt is held.
_Avoid_: Magnet, Align

### Import

**Source**:
The design a Draft is made from — a Figma frame or an image. Read by the agent; never stored in the Document except as an Underlay.
_Avoid_: Mock-up (as the general term), Input, Original

**Draft**:
A Document produced by an import and not yet reviewed by a person. It is an ordinary Document; only its Import Flags mark it as a Draft.
_Avoid_: Proposal, Generated plan, Sketch

**Import Flag**:
A note left by the import on one Element, or on a Level's Outline, that a person should check (a guessed category, an unclear door), kept in the Document's `meta` until the reviewer marks it done. The Editor lists them under **To check**; **Done** clears one, and so can the assistant that made it.
_Avoid_: Warning, Diagnostic (a Diagnostic is computed, an Import Flag is recorded), Todo

### Embedding

**Editor**:
The embeddable component for authoring a Space; it changes the Document through Commands.
_Avoid_: Builder (as a component name), Designer

**View**:
The embeddable read-only component for showing a Space to end users (pan, zoom, click, highlight). It never changes the Document.
_Avoid_: Viewer (reserved for the separate 2.5D product), Player, Preview

**Viewpoint**:
A camera saved on a Level: the floor point it looks at, the bearing it looks towards, its tilt and distance, and how long a tour flies to it and stays. A Level's Viewpoints, in order, are its tour.
_Avoid_: View (the component), Shot, Camera view, Bookmark

**Motion**:
How a View's camera moves on its own in 3D: still, turning slowly (orbit), or flying through the Viewpoints (tour). It stops on the first interaction inside the plan, when the host page moves the camera, and on **Pause**; **Play** moves it on from where it is. Unless auto-resume is on, nothing else starts it again but choosing another Level or 3D.
_Avoid_: Animation, Autoplay

**Camera from the page**:
The host page moving a View's camera itself (ADR-0030): a flight to a Viewpoint or a camera, a turn to a Zone or a point, or progress along a Level's Viewpoints as the page scrolls, by ids only. The visitor's touch always wins over it. A **flight** is one such move, ending on arrival or interrupted.
_Avoid_: Scroll animation, Camera script, Scripted tour (a tour is the Motion's)

**Auto-resume**:
Motion stopped by a touch of the plan starting again after some seconds of nobody touching it, while the plan is seen and no Plugin holds it (a route or a place card being read). Off unless the snippet asks for it; never after **Pause**. For a plan nobody reads for long, such as a Kiosk.
_Avoid_: Autoplay, Idle mode, Attract mode (an **Idle reset** is a separate thing: the whole View back to its start)

**Cooperative gestures**:
A View on a scrolling page lets a plain wheel and a one-finger swipe scroll the page, and moves the plan only with ⌘/Ctrl + wheel, a pinch or two fingers. The opposite is greedy, where the plan takes every gesture.
_Avoid_: Scroll lock, Click to activate

**Brand colour**:
The owner's own colour for a Space, stored in the Document as `accent` and set in **This Space** ([ADR-0033](docs/adr/0033-brand-colours-through-the-af-variables.md)). Visitors see it on pressed buttons, the route and the furniture's accent parts; a host page's `--af-accent` beats it. The Editor's own buttons keep Areaform's blue.
_Avoid_: Theme colour, primary colour

**Style Override**:
A host-supplied look for an Element at runtime (e.g. booth status colours), layered over the Document's own style. Never saved, never undoable.
_Avoid_: Theme, Runtime style, Highlight (highlight is one kind of override)

### Products

**Connected app**:
An AI assistant (Claude, Cursor…) a person allowed to work on one Organisation's Spaces through the hosted MCP server: their consent for that assistant in that Organisation. Listed in **Connected apps**, where **Disconnect** stops it at once ([ADR-0042](docs/adr/0042-the-hosted-mcp-server.md)). Not a Connection, which is stairs or a lift.
_Avoid_: Connection, Integration, Client (in the interface)

**App**:
A product built on top of a Space that keeps its own data outside the Document: booth booking, desk booking, online meetings. Many Apps can use one Space.
_Avoid_: Module, Extension, Product (as the term for this layer)

**Plugin**:
An extension of the View that adds behaviour without data of its own — a tooltip card, a link on click, a search box. Loaded only when a host asks for it.
_Avoid_: Extension, Add-on, Widget

**Wayfinding**:
The Plugin that shows the walking route from Here to a Zone or a point, through Openings and Connections, inside one Space or across a Site. On by default in `embed.js` ([ADR-0017](docs/adr/0017-wayfinding-inside-one-space.md)).
_Avoid_: Navigation (as the Plugin's name), Routing, Directions (that is the button's label)

**Here**:
The visitor's start point for Wayfinding, shown as "You are here": set by a tap, a Zone picked from a list, or `?here=` (a Zone id or a point on a Level, e.g. from a printed QR code).
_Avoid_: Location, Current position, Origin

**Kiosk**:
A Space shown on a touch screen in a public place (a shopping centre's "find a shop"), as a hosted Business feature: a Welcome Screen, then the map with big category buttons, back to the start when idle.
_Avoid_: Terminal, Totem, Signage (a signage player is one way to run a Kiosk)

**Kiosk Screen**:
One physical Kiosk set up in a Space's settings: its name, its Here and the way it faces, and its own link. Statistics are kept per Kiosk Screen.
_Avoid_: Device, Display, Station

**Welcome Screen**:
What a Kiosk shows while nobody touches it: the owner's slideshow or page; a touch opens the map.
_Avoid_: Splash screen, Screensaver, Attract loop

**Idle reset**:
A View put back as it opened after some seconds of nobody using the page (`idleAfter`, `idle`, `reset()`): its first Level and view, no route, Here where it started, the camera's motion from the start. The host may ask "Still here?" first. For the next visitor at a Kiosk ([ADR-0032](docs/adr/0032-a-kiosks-building-blocks-idle-reset-and-large-controls.md)).
_Avoid_: Timeout, Session end, Auto-resume (which only moves the camera again)

### Publishing

**Revision**:
A kept copy of a Space's whole Document, made by **Save version** or by **Publish**, named by the hash of its content and never changed. Visitors only ever get its stripped file, written when it is published; the full copy stays private so it can be opened in the Editor again. The web app calls a Revision a "version".
_Avoid_: Version in code and docs (that is the schema or library version), Snapshot, Release, Draft (a Draft is an unreviewed import)

**Save version**:
Keeping the saved Document as a Revision without showing it to visitors, with an optional name. A plan unchanged since a Revision adds nothing.
_Avoid_: Save (saving happens on its own, a second after each change), Checkpoint

**Invited editor**:
Someone invited by e-mail to edit one Space without Publish, such as a shop's person on the plan a centre made for its unit. They edit it and Save version; the Space's owner publishes. The Space is "Shared with you" for them.
_Avoid_: Guest, Collaborator, Member (a member belongs to the Organisation and may publish)

**Waiting to publish**:
A version an Invited editor saved, newer than what visitors see: the owner publishes it to approve it.
_Avoid_: Pending, Draft (a Draft is the MCP's), Review

**Plan in force**:
The plan an Organisation's limits follow: the higher of the plan it pays for and its Grants that have not ended.
_Avoid_: Effective plan, Current plan

**Grant**:
A plan the owner gives an address free of charge, until a last day or with no end date: a friend, a demo, a pilot or a trial. Given to an address with no account yet, it waits and is claimed at that address's first sign-in.
_Avoid_: Comp, Override, Trial (a trial is one reason for a Grant; Pro's card trial is Paddle's)

**Change at renewal**:
A change to a paid plan that takes something away (a lower plan, fewer places, monthly instead of yearly), asked for now and made at the renewal; until then nothing changes, and **Keep** takes it back. Paddle schedules no such change, so Areaform keeps it and sends it shortly before the renewal. One at a time: while one waits, or a cancellation does, no other change is taken.
_Avoid_: Pending change (Pending is avoided), Scheduled change (that is Paddle's cancellation or pause), Downgrade (fewer places on the same plan is one too)

**Checkout step**:
What the web app tells the server as someone goes through Paddle's checkout: opened, closed (without paying), completed (paid, or a trial started) or failed. Kept with the Organisation for 2 years, with Paddle's webhooks.
_Avoid_: Checkout event (an event is Paddle's webhook), Purchase

**Completed the checkout**:
An Organisation that opened the checkout and then completed it: the one meaning of "paid" on /admin and in the daily summary, trials included. A subscription linked by hand or found by Sync is not one.
_Avoid_: Paid (a trial pays nothing yet), Converted

**Buying funnel**:
The steps on /admin from a plan's button to a checkout completed: clicked a plan's button (anonymous totals, per button), signed up, opened the checkout, completed it. Only the last is a share of the one above.
_Avoid_: Sales funnel, Conversion

**Sync from Paddle**:
Reading an Organisation's subscriptions from Paddle's API again and keeping them as webhooks would: those it has, and those its own checkout made for its members' Paddle customers. For a webhook that was missed or failed; it copies only what Paddle says, so it needs no authenticator code.
_Avoid_: Refresh, Import

**Failed renewal**:
A renewal Paddle could not charge: the subscription is past due, Paddle retries, and the plan stays. The owner is mailed then and 3 days before day 14; on day 14 the account moves to Free.
_Avoid_: Dunning, Overdue, Unpaid subscription

**Time over**:
The days an Organisation has more published places than its plan shows: 30 days with every place still shown, for the owner to choose the places that stay. It ends once the plan has room or places are unpublished down to it.
_Avoid_: Grace period, Over limit

**Place that stays**:
A published place chosen to stay shown after the time over, or, without a choice, one of the most recently published.
_Avoid_: Kept place, Primary place

**Hidden place**:
A published place not shown after the time over: visitors see it as unpublished; it stays in the account, can be downloaded, and shows again by itself once the plan has room.
_Avoid_: Unpublished (it keeps its published version), Suspended, Disabled

**Sync all from Paddle**:
The same for every subscription Paddle has, by the button on /admin's Paddle page or the nightly check at 03:00 in Warsaw. What it writes is what a webhook missed, so the nightly check tells Discord only when it repaired one, or found a running subscription no Organisation is linked to. Each run is kept as a Paddle event; the newest is the "last sync" next to the button.
_Avoid_: Reconciliation, Cron job

**Linking a subscription**:
Naming the Organisation of a subscription made in Paddle's dashboard, such as a Business invoice, which names none. The owner does it on /admin with the authenticator code and a reason. The Organisation pays for it from then on; one it is moved away from pays for what it has left, Free when nothing.
_Avoid_: Assigning, Attaching

**Publish**:
Making the current Document the one visitors see, kept as a Revision unless one already has its content. Showing an earlier Revision again is also a Publish.
_Avoid_: Deploy, Save (saving keeps the Document; it does not change what visitors see)
