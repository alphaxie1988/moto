/* Circuit Map geometry, hand-built to follow the owner's high-resolution plan of the test circuit (their third
   reference image, 1685 x 1192 px). Units are that image's pixels at M = 0.1 m each, so the circuit is about
   126 m x 90 m (the owner found the first map, 224 m wide, too big).
   Shapes: a string is an SVG path; { p: [x1, y1, x2, y2, ...], r } is a polygon whose corners are rounded by r.
   Traffic keeps left (Singapore), which sets the lane arrows and stop lines.
   Layers, in paint order: outer grass, asphalt inside `bounds`, `grass` islands, `carve` (roads cut back into
   islands), `islands` (islands inside carved roads), `buildings`, then markings. js/circuit.js paints the same
   layers into the drivable mask, so what looks like grass is grass. The owner chose to leave out the plan's
   coloured routes and symbols. */
LR.circuitMap = {
  M: 0.1,
  w: 1520, h: 1015,
  view: [200, 60, 1515, 1010],     // area the minimap shows
  // outer wall: sweeping curve top-left, straight left side, slanted bottom edge
  bounds: 'M760,108 L1503,108 L1503,1000 L1466,1000 L815,779 L640,768 L440,760 L250,757 L250,450 C250,264 418.3,108 760,108 Z',

  grass: [
    // verge inside the wall: top-left curve, left side, bottom-left corner and bottom
    'M250,757 L250,450 C250,264 418.3,108 760,108 L988,108 L988,125 L780,125 C378.3,125 288,248.7 288,480 L288,668 C288,722 298,748 345,750 L600,758 L855,763 L955,799 L952,826 L815,779 L640,768 L440,760 L250,757 Z',
    { p: [1094, 108, 1151, 108, 1151, 125, 1094, 125], r: 4 },
    { p: [1251, 108, 1496, 108, 1496, 131, 1468, 135, 1435, 135, 1412, 128, 1251, 128], r: 4 },
    { p: [1474, 162, 1503, 162, 1503, 176, 1474, 176], r: 4 },
    // top-left: four islands under the hatched area
    { p: [567, 233, 648, 233, 648, 262, 567, 262], r: 12 },
    { p: [664, 233, 692, 233, 692, 261, 664, 261], r: 3 },
    { p: [709, 232, 737, 232, 737, 261, 709, 261], r: 3 },
    { p: [753, 231, 793, 231, 793, 260, 753, 260], r: 4 },
    // S-bend block (two S roads carved below)
    'M434,307 L798,303 Q814,304 814,320 L814,358 Q814,372 798,372 L398,374 Q388,374 388,364 L388,360 L413,327 Z',
    // top-right: hedge bar with tabs
    { p: [898, 201, 1005, 201, 1005, 216, 898, 216], r: 4 },
    { p: [1046, 200, 1390, 201, 1403, 212, 1403, 224, 1357, 224, 1357, 209, 1320, 209, 1320, 223, 1278, 223, 1278, 209, 1241, 209, 1241, 222, 1205, 222, 1205, 209, 1164, 208, 1164, 220, 1125, 220, 1125, 206, 1085, 206, 1085, 219, 1049, 219, 1046, 210], r: 3 },
    // zig-zag parking block: L, Y, T, Y, L
    { p: [898, 260, 955, 260, 955, 333, 1028, 333, 1028, 367, 898, 367], r: 8 },
    { p: [975, 262, 1008, 262, 1008, 295, 1024, 295, 1024, 264, 1058, 264, 1058, 333, 1128, 333, 1128, 368, 1049, 368, 1049, 313, 975, 313], r: 6 },
    { p: [1078, 265, 1109, 265, 1109, 295, 1123, 295, 1123, 265, 1153, 265, 1153, 295, 1168, 295, 1168, 265, 1198, 265, 1198, 295, 1213, 295, 1213, 265, 1244, 265, 1244, 314, 1175, 314, 1175, 368, 1149, 368, 1149, 314, 1078, 314], r: 6 },
    { p: [1264, 266, 1296, 266, 1296, 297, 1312, 297, 1312, 266, 1342, 266, 1342, 315, 1274, 315, 1274, 368, 1197, 368, 1197, 333, 1264, 333], r: 6 },
    { p: [1363, 266, 1407, 266, 1407, 369, 1295, 369, 1295, 334, 1363, 334], r: 10 },
    // bottom-left: bar and three blocks west of the slopes (notches open to the north)
    { p: [378, 460, 488, 460, 497, 472, 378, 472], r: 4 },
    { p: [378, 490, 430, 490, 430, 521, 449, 521, 449, 493, 494, 493, 494, 534, 378, 534], r: 6 },
    { p: [376, 553, 429, 553, 429, 586, 447, 586, 447, 558, 491, 558, 491, 598, 376, 598], r: 6 },
    { p: [374, 619, 424, 619, 424, 649, 440, 649, 440, 624, 486, 624, 486, 680, 374, 680], r: 8 },
    // hedge strip between the two slopes
    { p: [592, 458, 607, 461, 604, 666, 594, 669, 587, 666, 587, 552, 592, 534], r: 5 },
    // blocks east of the slopes (notches open to the south)
    { p: [702, 453, 819, 453, 819, 507, 773, 507, 773, 481, 756, 481, 756, 507, 702, 507], r: 10 },
    { p: [700, 530, 820, 530, 820, 570, 776, 570, 776, 543, 760, 543, 760, 570, 700, 570], r: 8 },
    { p: [697, 589, 821, 589, 821, 632, 777, 632, 777, 602, 760, 602, 760, 632, 697, 632], r: 8 },
    { p: [694, 649, 821, 649, 821, 693, 694, 693], r: 8 },
    // big pad (START): its frame, open to the diagonal road on the east
    'M901,532 L901,477 Q901,449 929,449 L1036,449 L1036,457 L938,457 Q911,457 911,484 L911,532 Z',
    { p: [902, 546, 911, 546, 911, 605, 902, 605], r: 3 },
    'M904,628 L911,628 L911,680 Q911,694 925,694 L1053,694 L1064,690 L1081,672 L1088,675 L1071,694 L1055,702 L925,702 Q904,702 904,682 Z',
    // figure-8 frame + the crank block (rings carved below)
    { p: [1036, 449, 1219, 449, 1219, 483, 1174, 483, 1174, 530, 1141, 530, 1141, 508, 1075, 508, 1075, 530, 1036, 530], r: 5 },
    { p: [1232, 448, 1276, 448, 1292, 463, 1292, 478, 1244, 527, 1186, 529, 1186, 494, 1232, 494], r: 6 },
    // right side: little triangles by the right road, verge and blocks at the bottom right
    { p: [1422, 439, 1427, 443, 1427, 495, 1397, 466], r: 3 },
    { p: [1422, 530, 1427, 533, 1427, 570, 1402, 551], r: 3 },
    { p: [1426, 629, 1426, 659, 1369, 716, 1351, 699], r: 3 },
    { p: [1476, 718, 1486, 725, 1486, 761, 1506, 761, 1506, 795, 1484, 788, 1476, 777], r: 4 },
    { p: [1106, 749, 1170, 807, 1162, 819, 1125, 805, 1077, 791, 1073, 776, 1095, 753], r: 6 },
    { p: [1268, 781, 1285, 791, 1285, 797, 1237, 842, 1216, 831], r: 4 },
    { p: [1415, 759, 1432, 769, 1432, 804, 1354, 882, 1318, 870, 1316, 851], r: 14 },
    { p: [1471, 837, 1506, 847, 1506, 926, 1434, 901, 1423, 885, 1427, 875, 1456, 843], r: 12 },
    { p: [1476, 964, 1501, 978, 1501, 988, 1493, 1004, 1464, 994], r: 6 },
  ],

  // roads cut back into the islands: { d, w } = stroked centre line of width w, { d } = filled shape
  carve: [
    { d: 'M448,382 L448,348 Q448,330 466,329 Q484,328 500,342 Q520,355 545,354 Q568,353 574,336 L576,296', w: 22 },
    { d: 'M626,382 L626,348 Q626,329 644,328 Q662,327 678,338 Q700,353 725,351 Q747,350 750,332 L750,296', w: 22 },
    { d: 'M1109,489 A31,31 0 1 1 1109,488.99 Z M1161,491 A31,31 0 1 1 1161,490.99 Z' },
    { d: 'M1078,446 L1078,468', w: 13 },   // Figure 8 entry lane from the road above into the left ring (as in the game); the exit is the open gap at the bottom
  ],
  islands: [
    'M1096.5,489 A18.5,18.5 0 1 1 1096.5,488.99 Z',
    'M1149,491 A19,19 0 1 1 1149,490.99 Z',
  ],
  buildings: [
    // block of buildings between the diagonal road and the right road
    { p: [1105, 748, 1398, 462, 1425, 489, 1425, 590, 1330, 685, 1375, 725, 1355, 745, 1308, 703, 1260, 758, 1272, 768, 1207, 837], r: 0 },
    // covered walkway beside it
    { p: [1249, 838, 1325, 759, 1334, 766, 1257, 845], r: 0 },
  ],
  // closed off by cones (owner's request): cone lines [x1, y1, x2, y2], and the area behind them that riders can't enter
  cones: [[1402, 459, 1500, 386], [916, 785, 1075, 785]],
  closed: [1398, 462, 1402, 459, 1505, 382, 1505, 1005, 1466, 1002, 916, 813, 916, 785, 1075, 785, 1095, 753, 1105, 748],
  // slopes: herringbone ramp areas [x, y, w, h] (rideable), with the dashed line between the left pair
  ramps: [[491, 475, 100, 70], [491, 570, 100, 75], [643, 487, 55, 66], [643, 580, 55, 72]],   // each pair shares x and width
  rampLine: 'M541,476 L541,645',

  // ---- markings (copied from the plan) ----
  // thin dashed lane lines
  dashes: [
    'M1075,740 L390,736 Q340,736 338,690 L338,430 C338,271.7 457,160 740,160 L1400,160',   // outer loop, between its two lanes
    'M505,283 L800,283', 'M950,239 L1356,244',                                          // inner roads
    'M412,393 L808,393', 'M904,393 L1405,393', 'M385,433 L808,433', 'M904,433 L1310,433', // middle east-west road, 2 lanes each way
    'M833,205 L833,362', 'M876,205 L876,362', 'M835,458 L835,700', 'M878,458 L878,700', // middle north-south road, 2 lanes each way
    'M1385,432 L1219,598', 'M1171,646 L1092,725',                                       // diagonal road (gap at the zebra)
  ],
  // bold dashed line along the outside lane of the loop
  bold: ['M362,744 Q322,740 322,690 L322,430 C322,262 435.7,141 720,141 L1320,141'],
  // thin solid lines: inner edge of the loop (service road beyond it), centre lines of the middle roads
  solids: [
    'M1075,718 L380,718 Q357,716 357,690 L357,440 C357,294.7 446.3,182 760,182 L1405,182 Q1432,182 1432,210 L1432,372',
    'M382,458 L382,418 L808,413', 'M904,413 L1405,413', 'M920,237 L901,237 L901,259', 'M1378,244 L1398,244 L1398,226',   // L-shaped end lines by the zig-zag block
    'M854,205 L854,362', 'M856,458 L856,700',
  ],
  // stop lines at the yellow box (keep left: each covers the approach lane only)
  stops: ['M808,374 L808,413', 'M904,413 L904,452', 'M822,456 L856,456', 'M856,363 L898,363'],
  box: [812, 367, 900, 452],
  // floor arrows [x, y, heading in degrees (0 = east, 90 = south), type]; all one size (ARROW in js/circuit.js), sized to fit the narrowest lane
  // type: S straight, L / R turn, SL / SR straight + turn, LR fork (left or right), SLR all three
  arrows: [
    // top road: two lanes east, service road west beyond the solid line
    [745, 152, 0, 'S'], [745, 170, 0, 'SR'], [748, 190, 180, 'S'], [940, 190, 180, 'SL'], [1380, 190, 180, 'S'],
    // the sweeping curve
    [532, 199, -20, 'S'], [518, 226, 160, 'SL'], [375, 307, -55, 'S'], [399, 321, 125, 'SL'],
    // inner road and the S bends
    [480, 291, 180, 'SL'], [448, 363, 90, 'L'], [626, 351, 90, 'L'],
    // zig-zag block: lane above it and the gaps between the pieces
    [933, 248, 180, 'SLR'], [1372, 231, 0, 'R'],
    [965, 290, -90, 'LR'], [1068, 290, 90, 'S'], [1254, 290, -90, 'LR'], [1352, 290, 90, 'S'],
    [1138, 347, 90, 'LR'], [1284, 347, 90, 'LR'],
    [1420, 307, -90, 'SL'], [1438, 305, 90, 'S'],
    // the yellow-box junction: on every approach, straight + left in the left lane, straight + right in the right lane
    [760, 383, 0, 'SL'], [760, 403, 0, 'SR'], [952, 423, 180, 'SR'], [951, 438, 180, 'SL'],
    [828, 500, -90, 'SL'], [846, 500, -90, 'SR'], [887, 322, 90, 'SL'], [866, 322, 90, 'SR'],
    [1318, 398, 0, 'SR'], [888, 662, 90, 'L'], [867, 662, 90, 'R'],
    // left road
    [346, 508, -90, 'SR'],
    // bottom right
    [1440, 763, 90, 'SL'], [1462, 760, 90, 'L'], [1400, 858, 135, 'S'], [1419, 866, 135, 'S'], [1338, 890, 180, 'R'],
  ],
  // zebra crossings [x, y, road heading in degrees, half road width]
  zebras: [[1452, 605, 90, 26], [1184.5, 611.5, 135, 37]],   // right road; across the diagonal road to the buildings
  // hatched (no-entry paint) area over the top-left islands
  hatch: ['M535,258 C545,228 590,205 640,203 L792,203 C805,203 809,214 805,225 L800,230 L580,232 Q558,236 552,258 Z',
    'M1020,768 L1080,762 L1074,789 Z'],   // top-left area; chevron by the building's south-west corner
  // parking bays: right-hand strip (horizontal lines) and the band along the slanted bottom wall
  bays: { x0: 1480, x1: 1502, y0: 205, y1: 700, step: 13 },
  band: { a: [958, 823], b: [1455, 991], depth: 27, step: 15 },   // along the inside of the bottom wall
};
