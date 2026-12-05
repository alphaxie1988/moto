/* Circuit Map geometry, hand-built to follow the owner's second reference diagram of the test circuit.
   Units are diagram pixels (640 x 404, 0.35 m each). Shapes are SVG path strings (Path2D), so edges stay straight
   and curves stay true arcs. Traffic keeps left (Singapore), which sets the lane arrows and stop lines.
   Layers, in paint order: outer grass, asphalt inside `bounds`, `grass` islands, `carve` (roads cut back into
   islands), `islands` (islands inside carved roads), `buildings`, then markings. js/circuit.js paints the same
   layers into the drivable mask, so what looks like grass is grass. */
LR.circuitMap = {
  w: 640, h: 404,
  // outer kerb: rounded top-left and bottom-left corners
  bounds: 'M66,6 L638,6 L638,402 L46,402 A40,40 0 0 1 6,362 L6,66 A60,60 0 0 1 66,6 Z',

  grass: [
    // top-left: tapered island with three reversing bays (open to the south)
    'M80,82 C84,64 120,56 170,56 L286,56 Q291,56 291,61 L291,82 L267,82 L267,70 L243,70 L243,82 L232,82 L232,70 L209,70 L209,82 L197,82 L197,70 L173,70 L173,82 Z',
    // S-curve block (the S roads are carved below)
    'M57,108 L291,108 Q299,108 299,116 L299,148 Q299,156 291,156 L65,156 Q49,156 49,140 L49,116 Q49,108 57,108 Z',
    // top-right: thin hedge bar, then the zig-zag parking block
    'M359,47 L554,47 L554,62 L534,62 L534,55 L383,55 L383,62 L359,62 Z',
    'M349,96 L362,96 L362,130 L393,130 L393,155 L349,155 Z',
    'M378,96 L387,96 L387,108 L400,108 L400,96 L409,96 L409,130 L433,130 L433,155 L405,155 L405,120 L378,120 Z',
    'M421,96 L426,96 L426,108 L439,108 L439,96 L445,96 L445,108 L457,108 L457,96 L463,96 L463,108 L477,108 L477,96 L482,96 L482,120 L459,120 L459,150 L445,150 L445,120 L421,120 Z',
    'M526,96 L517,96 L517,108 L504,108 L504,96 L495,96 L495,130 L471,130 L471,155 L499,155 L499,120 L526,120 Z',
    'M555,96 L542,96 L542,130 L511,130 L511,155 L555,155 Z',
    // right: verge with parking-bay stubs, and the corner blocks at the bottom
    'M594,18 L602,18 L602,312 L594,312 Z',
    'M592,20 L616,20 L616,36 L592,36 Z', 'M602,47 L616,47 L616,60 L602,60 Z',
    'M602,108 L615,108 L615,113 L602,113 Z', 'M602,154 L615,154 L615,159 L602,159 Z', 'M602,198 L615,198 L615,203 L602,203 Z',
    'M602,242 L615,242 L615,247 L602,247 Z', 'M602,286 L615,286 L615,291 L602,291 Z',
    'M595,331 L638,331 L638,379 L595,379 Z', 'M582,388 L607,388 L607,402 L578,402 Z',
    // wedge between the diagonal road and the right road (Administration Office)
    'M566,210 L570,210 L570,365 L545,404 L470,404 Z',
    // bottom-left: hedge blocks west of the slopes
    'M53,205 L99,205 Q102,205 102,208 L102,218 Q102,221 99,221 L53,221 Q50,221 50,218 L50,208 Q50,205 53,205 Z',
    'M50,231 L71,231 L71,246 L83,246 L83,231 L102,231 L102,271 L62,271 L62,260 L50,260 Z',
    'M50,290 L71,290 L71,305 L83,305 L83,290 L102,290 L102,323 L61,323 L61,312 L50,312 Z',
    'M50,334 L71,334 L71,349 L83,349 L83,334 L102,334 L102,371 L58,371 Q50,371 50,363 Z',
    // hedge strip between the two slopes
    'M170,207 L185,207 L185,226 L176,226 L176,252 L185,252 L185,282 L176,282 L176,312 L185,312 L185,337 L176,337 L176,364 L170,364 Z',
    // hedge blocks east of the slopes
    'M247,205 L299,205 L299,228 L288,228 L288,238 L280,238 L280,222 L268,222 L268,238 L247,238 Z',
    'M247,249 L299,249 L299,272 L288,272 L288,282 L280,282 L280,266 L268,266 L268,282 L247,282 Z',
    'M247,292 L299,292 L299,315 L288,315 L288,325 L280,325 L280,309 L268,309 L268,325 L247,325 Z',
    'M247,337 L299,337 L299,359 L288,359 L288,367 L280,367 L280,353 L268,353 L268,367 L247,367 Z',
    // big pad (START): hedges round its edge
    'M351,205 L393,205 L393,214 L361,214 L361,301 L351,301 Z',
    'M351,311 L361,311 L361,356 L384,356 L384,366 L351,366 Z',
    'M397,356 L448,356 L448,284 L493,284 L457,366 L397,366 Z',
    // figure-8 pad (rings carved below) and the crank block beside it
    'M393,205 L472,205 L472,258 L393,258 Z',
    'M480,205 L521,205 L521,259 L480,259 Z',
  ],

  // roads cut back into the islands: { d, w } = stroked centre line of width w, { d } = filled shape
  carve: [
    { d: 'M98,160 L98,138 C98,124 108,120 116,121 C126,122 130,140 142,141 C154,142 165,134 165,122 L165,104', w: 17 },
    { d: 'M183,160 L183,138 C183,124 193,120 201,121 C211,122 215,140 227,141 C239,142 250,134 250,122 L250,104', w: 17 },
    { d: 'M438,232 A19,19 0 1 1 438,231.99 Z M467,232 A19,19 0 1 1 467,231.99 Z' },
    { d: 'M413,244 L423,244 L423,262 L413,262 Z M444,244 L453,244 L453,262 L444,262 Z' },
    { d: 'M507,200 L507,239 L476,239', w: 9 },
  ],
  islands: [
    'M430.5,232 A11.5,11.5 0 1 1 430.5,231.99 Z',
    'M459.5,232 A11.5,11.5 0 1 1 459.5,231.99 Z',
  ],
  buildings: [
    'M545,296 L567,304 L566,370 L549,380 L511,360 Z',
    'M498,382 L541,393 L537,404 L486,404 Z',
  ],
  // slopes: raised dividers (solid) and ramp tops (drawn lighter, rideable); [x, y, w, h]
  dividers: [[135, 224, 5, 125], [209, 224, 5, 124], [228, 211, 3, 150]],
  ramps: [[103, 232, 31, 27], [141, 232, 29, 27], [103, 314, 31, 25], [141, 314, 29, 25],
    [214, 230, 14, 30], [232, 230, 15, 30], [214, 314, 14, 27], [232, 314, 15, 27]],

  // ---- markings ----
  // dashed lane lines
  dashes: [
    'M470,386 L66,386 A39,39 0 0 1 27,347 L27,66 A39,39 0 0 1 66,27 L548,27 A27,27 0 0 1 575,54 L575,396',
    'M62,95 L288,95', 'M366,79 L548,79',
    'M52,182 L296,182', 'M353,182 L553,182',
    'M324,51 L324,148', 'M324,209 L324,384',
    'M541,214 L472,370',
  ],
  // stop lines at the yellow box (left-hand traffic: each covers the approach lane only)
  stops: ['M299,157 L299,182', 'M350,182 L350,207', 'M299,207 L324,207', 'M324,150 L349,150'],
  // yellow box junction [x0, y0, x1, y1]
  box: [302, 152, 347, 204],
  // lane arrows [x, y, heading in degrees, 0 = east]
  arrows: [
    [140, 16, 0], [140, 38, 180], [260, 16, 0], [260, 38, 180], [540, 16, 0], [540, 38, 180],
    [16, 120, -90], [38, 120, 90], [16, 300, -90], [38, 300, 90],
    [150, 377, 0], [150, 395, 180], [400, 377, 0], [400, 395, 180],
    [80, 170, 0], [80, 195, 180], [250, 170, 0], [250, 195, 180], [400, 170, 0], [400, 195, 180], [520, 170, 0], [520, 195, 180],
    [311, 80, -90], [337, 80, 90], [311, 250, -90], [337, 250, 90], [311, 340, -90], [337, 340, 90],
    [565, 120, -90], [585, 120, 90], [565, 260, -90], [585, 260, 90],
    [512, 258, -66], [528, 266, 114],
    [140, 89, 180], [220, 101, 0], [420, 72, 0], [500, 86, 180],
  ],
  // zebra crossings [x, y, road heading in degrees, half road width]
  zebras: [[503, 300, 114, 17], [575, 318, 90, 19]],
  // hatched (no-entry paint) area round the top-left island's tip
  hatch: 'M66,84 C66,58 100,47 170,47 L290,47 L290,56 L170,56 C120,56 84,64 80,82 Z',
  // parking bay lines on the right
  bays: { x0: 604, x1: 636, y0: 40, y1: 324, step: 11 },
};
