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
    'M250,757 L250,450 C250,264 418.3,108 760,108 L1503,108 L1503,117 L760,117 C380,117 288,248.7 288,480 L288,668 C288,722 298,748 345,750 L600,758 L855,763 L955,799 L952,826 L815,779 L640,768 L440,760 L250,757 Z',
    { p: [1474, 162, 1503, 162, 1503, 176, 1474, 176], r: 4 },
    // top-left: four islands under the hatched area
    { p: [567, 233, 648, 233, 648, 262, 567, 262], r: 12 },
    { p: [664, 233, 692, 233, 692, 261, 664, 261], r: 3 },
    { p: [709, 232, 737, 232, 737, 261, 709, 261], r: 3 },
    { p: [753, 231, 793, 231, 793, 260, 753, 260], r: 4 },
    // S-bend block (two S roads carved below)
    'M434,307 L798,303 Q814,304 814,320 L814,358 Q814,372 798,372 L398,374 Q388,374 388,364 L388,360 L413,327 Z',
    // top-right: hedge bar with tabs
    { p: [898, 203, 1005, 203, 1005, 216, 898, 216], r: 4 },   // top at 203: the westbound lane above it is 2.1 m wide (owner's request)
    { p: [1046, 203, 1390, 203, 1403, 212, 1403, 224, 1357, 224, 1357, 212, 1320, 212, 1320, 223, 1278, 223, 1278, 212, 1241, 212, 1241, 222, 1205, 222, 1205, 212, 1164, 211, 1164, 220, 1125, 220, 1125, 209, 1085, 209, 1085, 219, 1049, 219, 1046, 210], r: 3 },   // top at 203 like the bar; the body between the tabs moved down with it
    // zig-zag parking block: L, Y, T, Y, L. Its five parking bays are the same square-cornered 2.2 m x 3.2 m rectangles as the car park by the slopes (owner's request)
    { p: [898, 260, 955, 260, 955, 333, 1028, 333, 1028, 367, 898, 367], r: 8 },
    'M975,269 Q975,263 981,263 L1005,263 L1005,295 L1027,295 L1027,263 L1052,263 Q1058,263 1058,269 L1058,327 Q1058,333 1064,333 L1122,333 Q1128,333 1128,339 L1128,362 Q1128,368 1122,368 L1055,368 Q1049,368 1049,362 L1049,319 Q1049,313 1043,313 L981,313 Q975,313 975,307 Z',
    'M1078,271 Q1078,265 1084,265 L1105,265 L1105,297 L1127,297 L1127,265 L1149.5,265 L1149.5,297 L1171.5,297 L1171.5,265 L1194.5,265 L1194.5,297 L1216.5,297 L1216.5,265 L1238,265 Q1244,265 1244,271 L1244,308 Q1244,314 1238,314 L1181,314 Q1175,314 1175,320 L1175,362 Q1175,368 1169,368 L1155,368 Q1149,368 1149,362 L1149,320 Q1149,314 1143,314 L1084,314 Q1078,314 1078,308 Z',
    'M1264,272 Q1264,266 1270,266 L1293,266 L1293,298 L1315,298 L1315,266 L1336,266 Q1342,266 1342,272 L1342,309 Q1342,315 1336,315 L1280,315 Q1274,315 1274,321 L1274,362 Q1274,368 1268,368 L1203,368 Q1197,368 1197,362 L1197,339 Q1197,333 1203,333 L1258,333 Q1264,333 1264,327 Z',
    { p: [1363, 266, 1407, 266, 1407, 369, 1295, 369, 1295, 334, 1363, 334], r: 10 },
    // Car park either side of the slopes (owner's request): every grass block is 4.5 m tall, and each parking bay is the same
    // square-cornered 2.2 m x 3.2 m rectangle with white bay lines (`solids`). Black barriers (`walls`) close both sides of the ramps. The zig-zag block's five bays (top right) are the same rectangles.
    // west of the slopes: bar and three blocks, bays open to the north
    { p: [378, 460, 487, 460, 487, 472, 378, 472], r: 4 },
    'M384,490 L430,490 L430,522 L452,522 L452,490 L481,490 Q487,490 487,496 L487,529 Q487,535 481,535 L384,535 Q378,535 378,529 L378,496 Q378,490 384,490 Z',
    'M384,569 L430,569 L430,601 L452,601 L452,569 L481,569 Q487,569 487,575 L487,608 Q487,614 481,614 L384,614 Q378,614 378,608 L378,575 Q378,569 384,569 Z',
    'M384,648 L430,648 L430,680 L452,680 L452,648 L481,648 Q487,648 487,654 L487,687 Q487,693 481,693 L384,693 Q378,693 378,687 L378,654 Q378,648 384,648 Z',
    // hedge strip between the two slopes
    { p: [591, 458, 642, 458, 642, 693, 591, 693], r: 5 },   // grass between the car ramps and the motorcycle ramps (owner's request)
    // east of the slopes: four blocks, bays open to the south (the bottom block faces the main road, so it has no bay)
    'M708,453 L814,453 Q820,453 820,459 L820,492 Q820,498 814,498 L778,498 L778,466 L756,466 L756,498 L708,498 Q702,498 702,492 L702,459 Q702,453 708,453 Z',
    'M708,518 L814,518 Q820,518 820,524 L820,557 Q820,563 814,563 L778,563 L778,531 L756,531 L756,563 L708,563 Q702,563 702,557 L702,524 Q702,518 708,518 Z',
    'M708,583 L814,583 Q820,583 820,589 L820,622 Q820,628 814,628 L778,628 L778,596 L756,596 L756,628 L708,628 Q702,628 702,622 L702,589 Q702,583 708,583 Z',
    'M708,648 L814,648 Q820,648 820,654 L820,687 Q820,693 814,693 L708,693 Q702,693 702,687 L702,654 Q702,648 708,648 Z',
    // big pad (START): its frame, open to the diagonal road on the east
    // (the frame's top bar joins the Figure 8 block below, as one shape)
    { p: [904, 546, 911, 546, 911, 605, 904, 605], r: 3 },
    'M1347,117 L1503,117 L1503,165 L1492,165 L1489,140 L1395,140 Z',   // top-right corner: grass wedge along the wall (owner's sketch)
    // grass patch the zebra crossing leads to, between START and the diagonal road, joined to the strip under START as one shape (owner's request):
    // the strip's bottom is flush with the block west of the road (y 693) and its east end sweeps up into the patch's diagonal edge in one smooth curve
    'M904,628 L911,628 L911,671 Q911,685 925,685 L1010,685 L1010,566 Q1010,560 1016,560 L1179,560 Q1185,560 1181,564 L1067,678 Q1052,693 1030,693 L925,693 Q904,693 904,673 Z',
    // figure-8 frame + the crank block (rings carved below)
    // START frame (west edge at x 904 like the strips below; ends at 523 so both exits are 2.3 m wide) and the figure-8 block, joined
    // into one shape so no seam shows where the frame's top bar meets the block (owner's request); solid bottom: grass below the rings
    'M904,523 L904,477 Q904,449 932,449 L1214,449 Q1219,449 1219,454 L1219,478 Q1219,483 1214,483 L1179,483 Q1174,483 1174,488 L1174,525 Q1174,530 1169,530 L1041,530 Q1036,530 1036,525 L1036,457 L938,457 Q911,457 911,484 L911,523 Z',
    { p: [1232, 448, 1276, 448, 1290, 455, 1218, 527, 1186, 529, 1186, 494, 1232, 494], r: 6 },   // corner trimmed to the diagonal road's edge, so its lane keeps its width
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

  // roads cut back into the islands: { d, w } = stroked centre line of width w, { d } = filled shape;
  // optional edge = a shorter centre line for the green border, so it stops at the grass edge instead of running onto the road
  carve: [
    { d: 'M448,382 L448,348 Q448,330 466,329 Q484,328 500,342 Q520,355 545,354 Q568,353 574,336 L576,296', w: 22 },
    { d: 'M626,382 L626,348 Q626,329 644,328 Q662,327 678,338 Q700,353 725,351 Q747,350 750,332 L750,296', w: 22 },
    { d: 'M1109,489 A31,31 0 1 1 1109,488.99 Z M1161,491 A31,31 0 1 1 1161,490.99 Z' },
    { d: 'M1078,446 L1078,468', w: 13, edge: 'M1078,449 L1078,458.7' },   // Figure 8 entry lane from the road above into the left ring (as in the game); border from the grass edge to the ring's outer edge
    { d: 'M1130,514 L1130,534', w: 13, edge: 'M1130,521.3 L1130,530' },   // Figure 8 exit lane down from the right ring (as in the game); border from the ring's outer edge to the grass edge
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
  // training shed (owner's request, from their sketch): a covered roof on the grass patch east of START, filling it from just
  // below the instructor down to the bottom, its long side along the diagonal road's edge. Not drivable (it is on the grass anyway)
  sheds: [{ p: [1087, 576, 1163, 576, 1060, 679, 1047, 686, 1013, 687, 1013, 640], r: 4 }],
  // solar panels on the main building's roof (owner's request): the building they sit on, by index in `buildings`
  solar: [0],
  // closed off by cones (owner's request): cone lines [x1, y1, x2, y2], and the area behind them that riders can't enter
  cones: [[1402.3, 459.4, 1500.3, 386.4], [916, 785.4, 1075, 785.4]],   // nudged 0.4 px into the closed side when the cones grew 10%
  closed: [1398, 462, 1402, 459, 1505, 382, 1505, 1005, 1466, 1002, 916, 813, 916, 785, 1075, 785, 1095, 753, 1105, 748],
  // The way to ride from one course to the next, as the owner drew it in the route editor (`?routeedit`): one polyline per
  // leg in map px, keyed 'from>to' with course ids, 'start' and 'end'. A leg with no entry shows only the arrow, never a
  // guessed line: a wrong route would teach the wrong thing.
  // When a marker or exit moves, the leg's end point here must move with it (2026-12-24: ends matched to the moved Crank, Plank, Slalom,
  // E-brake and Bumpy points; the Slalom leg runs back down the outer lane, along its curve, to the new exit).
  routes: {   // Class 2B legs, drawn by the owner (2026-12-09); 'figure8>crank' and 'plank>slalom' were left undrawn (arrow only)
    'start>figure8': [[975,590],[975.1,532.6],[889.6,529.7],[889,706.1],[1052.9,704.3],[1195.5,565.9],[1308.9,448.3],[1289.9,439.4],[1106.4,437],[1110,441]],
    'crank>slope': [[1210,441],[671.6,444.7],[673,520]],
    'slope>plank': [[668,672],[665.7,727.4],[367.5,742.3],[334.8,743.5],[309.9,735.8],[300.4,705.5],[300,670]],
    'slalom>ebrake': [[305,365],[311.6,340.1],[320.4,316.2],[331.6,293.3],[348,270],[371.1,232.1],[403.1,208.3],[440.5,184],[478,165.6],[518.4,150.7],[561.1,141.8],[595.6,134.1],[622.3,130.5],[685,129]],
    // Class 2A legs, drawn by the owner (2026-12-09); 'figure8>crank', 'plank>slalom' and 'ebrake>bumpy' left undrawn
    'start>slope': [[975,590],[930,534.4],[891.4,533.2],[890.8,573],[864,675.2],[854.5,728],[779.7,726.8],[520.1,748.2],[404.9,742.9],[350.3,738.7],[326.5,701.9],[322.9,643.7],[325.3,466.7],[326.5,390.1],[339,342.6],[354.4,298.6],[396.6,245.7],[464.3,198.8],[530.2,172.1],[616.4,156.1],[698.9,150.1],[758.9,156.7],[861.7,175.1],[862.3,349.7],[856.3,382.4],[837.3,416.8],[805.8,422.1],[788.6,423.3],[742.9,442.9],[700.1,444.7],[672.2,448.3],[673,520]],
    'slope>figure8': [[668,672],[681.7,704.9],[829.6,706.1],[1020.2,703.7],[1060.6,696],[1089.7,672.2],[1269.7,492.2],[1307.1,444.7],[1257.8,440],[1110,441]],
    'crank>plank': [[1210,441],[914.5,440.6],[891.9,456],[892.5,508.9],[891.4,559.9],[865.8,672.8],[862.8,682.9],[854.5,727.4],[742.3,728.6],[495.2,746.4],[350.9,744.1],[320.6,741.1],[304.5,719.1],[301,688.2],[300,670]],
    'bumpy>end': [[1310,129],[1368.9,144.8],[1425.9,153.1],[1465.1,215.5],[1467.5,277.2],[1465.7,366.9],[1383.7,456],[1224,608.1],[1139,700.1],[1082.6,750],[1000.6,751.8],[916.9,726.8],[843.8,727.4],[849.2,618.2],[925.8,615.8],[977.5,616.4],[975,590]],
    'ebrake>end': [[1175,129],[1340.4,128.1],[1389.7,150.1],[1447.9,179.8],[1468.7,242.8],[1463.9,381.2],[1225.2,611],[1084.4,752.4],[1007.2,750],[917.5,729.2],[843.8,728],[844.4,618.2],[975.1,618.7],[975,590]],
  },
  // Where the testers stand on the map (map px), per class, placed by the owner in the editor's tester mode (2026-12-09).
  // Each watches the nearest course (its marker or its exit) or START; one beside a course the class doesn't have stays away
  // (so 2A drops the Bike Handling tester of the list it shares with Class 2). A class with no list gets the automatic placement.
  testers: {
    '2B': [[1169.3,466.1],[1223.4,512.4],[627,527.9],[271.3,634.8],[273.1,430.5],[1120.6,114.5],[790,670]],
    '2A': [[1101,571.8],[630.6,521.9],[1164.6,467.3],[1214.5,510.6],[265.9,631.8],[267.1,460.2],[1101,113.9],[1247.1,110.9],[798.1,677]],
    '2': [[1101,571.8],[630.6,521.9],[1164.6,467.3],[1214.5,510.6],[265.9,631.8],[267.1,460.2],[1101,113.9],[1247.1,110.9],[798.1,677]],
  },
  // black barriers [x, y, w, h] either side of the slope ramps (owner's request): a hard stop that counts like the grass (+2 in the test, a crash when fast), like the cones
  walls: [[487, 460, 4, 233], [698, 453, 4, 240]],
  // slopes: herringbone ramp areas [x, y, w, h] (rideable), with the dashed line between the left pair
  ramps: [[491, 475, 100, 70], [491, 570, 100, 75], [643, 487, 55, 66], [643, 580, 55, 72]],   // each pair shares x and width
  rampLine: 'M541,476 L541,645',

  // ---- markings (copied from the plan) ----
  // thin dashed lane lines
  dashes: [
    'M1075,740 L390,736 Q335,736 335,690 L335,430 C335,271.7 457,160 740,160 L1400,160',   // outer loop, between its two lanes
    'M505,283 L800,283', 'M950,239 L1356,244',                                          // inner roads
    'M412,393 L808,393', 'M904,393 L1405,393', 'M385,436 L808,436', 'M904,433 L1310,433', // middle east-west road, 2 lanes each way
    'M833,205 L833,362', 'M876,205 L876,362', 'M835,458 L835,693', 'M878,458 L878,686', // middle north-south road, 2 lanes each way
    'M1385,432 L1219,598', 'M1171,646 L1092,725',   // diagonal road (gap at the zebra)
    'M1456,215 L1456,588', 'M1456,622 L1456,700',   // right road: divider between its two southbound lanes
  ],
  // bold dashed line along the outside lane of the loop
  bold: ['M357,744 Q312,740 312,690 L312,430 C312,262 435.7,141 720,141 L1320,141'],
  // thin solid lines: inner edge of the loop (service road beyond it), centre lines of the middle roads
  solids: [
    'M1030,718 L380,718 Q357,716 357,690 L357,440 C357,294.7 446.3,182 760,182 L1405,182 Q1432,182 1432,210 L1432,372',
    'M382,458 L382,418 L808,413', 'M904,413 L1405,413',
    'M1370,412 L1190,592', 'M1100,682 Q1064,718 1030,718', 'M1165,617 L1100,682',   // diagonal road: solid line between the north-east lane and the two south-west lanes, curving into the bottom road
    'M920,237 L901,237 L901,259', 'M1378,244 L1398,244 L1398,226',   // L-shaped end lines by the zig-zag block
    'M854,205 L854,362', 'M856,458 L856,693',
    'M431.5,490 L431.5,520.5 L450.5,520.5 L450.5,490', 'M431.5,569 L431.5,599.5 L450.5,599.5 L450.5,569', 'M431.5,648 L431.5,678.5 L450.5,678.5 L450.5,648', 'M757.5,498 L757.5,467.5 L776.5,467.5 L776.5,498', 'M757.5,563 L757.5,532.5 L776.5,532.5 L776.5,563', 'M757.5,628 L757.5,597.5 L776.5,597.5 L776.5,628',   // car park bay lines
    'M1006.5,263 L1006.5,293.5 L1025.5,293.5 L1025.5,263', 'M1106.5,265 L1106.5,295.5 L1125.5,295.5 L1125.5,265', 'M1151,265 L1151,295.5 L1170,295.5 L1170,265', 'M1196,265 L1196,295.5 L1215,295.5 L1215,265', 'M1294.5,266 L1294.5,296.5 L1313.5,296.5 L1313.5,266',   // zig-zag block bay lines
  ],
  // stop lines at the yellow box (keep left: each covers the approach lane only)
  stops: ['M491,689 L589,689', 'M644,689 L693,689',   // slope exits onto the bottom road
    'M1406,372 L1406,412',   // east end of the middle road
    'M1190,592 L1225,627', 'M1146,599 L1165,617',   // diagonal road, either side of the zebra
    'M808,374 L808,413', 'M904,413 L904,452', 'M822,456 L856,456', 'M856,363 L898,363', 'M857,691 L903,691',
    'M907.5,523 L907.5,546', 'M907.5,605 L907.5,628',   // across the START area's two openings onto the north-south road (owner's request)
    'M907.5,534.5 L918,534.5', 'M907.5,616.5 L918,616.5',   // short ticks into the START area from the middle of each opening's stop line, splitting it into in and out (owner's sketch)
    'M808,205 L854,205'],   // northbound lanes beside the hatched island, where they meet the top road (owner's request)
  box: [812, 367, 900, 452],
  // more yellow boxes, paint only (no light, no rule): one lane wide, in the westbound outer lane in front of the Crank Course's exit gap (owner's request)
  boxes: [[1214, 433, 1237, 449]],
  // floor arrows [x, y, heading in degrees (0 = east, 90 = south), type]; all one size (ARROW in js/circuit.js), sized to fit the narrowest lane
  // type: S straight, L / R turn, SL / SR straight + turn, LR fork (left or right), SLR all three
  arrows: [
    // top road: two lanes east, service road west beyond the solid line
    [745, 152, 0, 'S'], [745, 170, 0, 'SR'], [748, 198, 180, 'S'], [940, 192.5, 180, 'SL'], [1380, 192.5, 180, 'S'],   // westbound arrows sit mid-lane: 3.2 m wide west of the junction, 2.1 m east of it
    // the sweeping curve
    [532, 199, -20, 'S'], [518, 226, 160, 'SL'], [375, 307, -55, 'S'], [399, 321, 125, 'SL'],
    // inner road and the S bends
    [480, 291, 180, 'SL'], [448, 363, 90, 'L'], [626, 351, 90, 'L'],
    // zig-zag block: lane above it and the gaps between the pieces
    [933, 248, 180, 'SLR'], [1372, 231, 0, 'R'],
    [965, 290, -90, 'LR'], [1068, 290, 90, 'S'], [1254, 290, -90, 'LR'], [1352, 290, 90, 'S'],
    [1138, 347, 90, 'LR'], [1284, 347, 90, 'LR'],
    [1420, 307, -90, 'SL'], [1444, 305, 90, 'S'],
    // the yellow-box junction: on every approach, straight + left in the left lane, straight + right in the right lane
    [760, 383, 0, 'SL'], [760, 403, 0, 'SR'], [952, 423, 180, 'SR'], [951, 438, 180, 'SL'],
    [828, 500, -90, 'SL'], [846, 500, -90, 'SR'], [887, 322, 90, 'SL'], [866, 322, 90, 'SR'],
    [430, 426, 180, 'SR'], [430, 447, 180, 'L'],   // west leg, westbound lanes at their far end (owner's first map)
    [1298, 465, -45, 'LR'],   // diagonal road, north-east lane beside the Crank block
    [1110, 690, 135, 'S'], [1146, 690, 135, 'S'],   // diagonal road, south-west lanes before the bottom road
    [1390, 384, 0, 'L'], [1390, 401, 0, 'R'],   // east end of the middle road: left lane left only, right lane right only
    [820, 226, -90, 'L'], [843.5, 226, -90, 'R'],   // northbound lanes before the top road's stop line: left lane left only, right lane right only (owner's request)
    [888, 662, 90, 'L'], [867, 662, 90, 'R'],   // southbound road after the START area's openings: left lane left only, right lane right only (owner's request)
    // bottom road between the north-south road and the diagonal (owner's first map): eastbound above the solid line, westbound below it
    [760, 706, 0, 'SLR'], [960, 706, 0, 'SL'], [1035, 706, 0, 'S'],
    [760, 729, 180, 'S'], [960, 729, 180, 'SR'], [1035, 729, 180, 'SR'],
    // slope exits onto the bottom road
    [514, 668, 90, 'R'], [566, 668, 90, 'L'], [668, 668, 90, 'LR'],
    // road under Figure 8 and Crank, eastbound towards the diagonal road
    [1045, 545, 0, 'S'],
    // left road
    [346, 508, -90, 'SR'],
    [363, 668, 90, 'L'],   // southbound inner lane near Narrow Plank: left turn at the bottom-left corner (owner's request)
    // bottom right
    [1440, 763, 90, 'SL'], [1462, 760, 90, 'L'], [1400, 858, 135, 'S'], [1419, 866, 135, 'S'], [1338, 890, 180, 'R'],
  ],
  // zebra crossings [x, y, road heading in degrees, half road width]
  zebras: [[1452, 605, 90, 26], [1184.5, 611.5, 135, 37]],   // right road; across the diagonal road to the buildings
  // hatched (no-entry paint) area over the top-left islands
  hatch: ['M535,258 C545,236 590,216 640,214 L792,214 C805,214 809,220 805,226 L800,230 L580,232 Q558,236 552,258 Z',
    'M1020,768 L1080,762 L1074,789 Z'],   // top-left area; chevron by the building's south-west corner
  // parking bays: right-hand strip (horizontal lines) and the band along the slanted bottom wall
  bays: { x0: 1480, x1: 1502, y0: 205, y1: 700, step: 13 },
  band: { a: [958, 823], b: [1455, 991], depth: 27, step: 15 },   // along the inside of the bottom wall
};
