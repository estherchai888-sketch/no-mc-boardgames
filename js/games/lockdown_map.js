// 禁闭逃杀地图：从规则截图里的地图还原。坐标单位约等于截图宽度的 1/160，行号 0=2楼 1=1楼 2=B1 … 8=B7。
// 同一行、左右边相贴的房间互相连通（1步）；上下楼只能走楼梯；两栋楼之间走廊桥或直升机；B6 层两栋楼地下相通。
(function (root) {
  const NMC = root.NMC;
  const FLOORS = ['2F', '1F', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'];
  // [编号, 名称, 行, x0, x1, 占几行]
  const RAW = [
    ['201', '基因室', 0, 38, 73.5], ['202', '停机坪', 0, 113, 153],
    ['101', '水塔', 1, 18, 31], ['102', '激光室', 1, 38, 73.5], ['103', '', 1, 113, 126], ['104', '', 1, 126, 153],
    ['B101', '控制室', 2, 5, 17.5], ['B102', '', 2, 17.5, 28], ['B103', '', 2, 28, 38.5], ['B104', '', 2, 38.5, 73.5], ['B105', '回收站', 2, 73.5, 93.5],
    ['B106', '', 2, 120, 133], ['B107', '武器库', 2, 133, 153],
    ['B201', '', 3, 5, 24], ['B202', '手术室', 3, 24, 38.5], ['B203', '', 3, 38.5, 58.5], ['B204', '餐厅', 3, 58.5, 72.5], ['B205', '', 3, 72.5, 86],
    ['B206', '金库', 3, 113, 153],
    ['B301', '药房', 4, 5, 18.5], ['B302', '', 4, 18.5, 32], ['B303', '', 4, 32, 45], ['B304', '操作室', 4, 45, 58.5], ['B305', '', 4, 58.5, 86],
    ['B306', '', 4, 113, 125], ['B307', '', 4, 125, 140], ['B308', '', 4, 140, 153],
    ['B501', '大仓库', 5, 5, 45.5, 2], ['B401', '', 5, 45.5, 72.5], ['B402', '', 5, 72.5, 86],
    ['B403', '传送室', 5, 113, 126], ['B404', '', 5, 126, 139.5], ['B405', '', 5, 139.5, 153],
    ['B502', '', 6, 45.5, 66], ['B503', '垃圾场', 6, 66, 86], ['B504', '', 6, 113, 134], ['B505', '粮仓', 6, 134, 153],
    ['B601', '酒窖', 7, 39, 72.5], ['B602', '', 7, 72.5, 93], ['B603', '', 7, 93, 113], ['B604', '', 7, 113, 133],
    ['B701', '停尸间', 8, 72.5, 93],
  ];
  const ROOMS = {};
  RAW.forEach(([id, name, row, x0, x1, span]) => { ROOMS[id] = { id, name, row, rows: span || 1, x0, x1, floor: id === 'B501' ? 'B5' : FLOORS[row] }; });
  const LADDERS = [['201', '102'], ['101', 'B102'], ['B102', 'B201'], ['102', 'B104'], ['B105', 'B205'], ['B204', 'B305'], ['B304', 'B401'], ['B402', 'B503'], ['B501', 'B601'], ['B602', 'B701'],
    ['202', '104'], ['103', 'B106'], ['B106', 'B206'], ['B206', 'B308'], ['B307', 'B404'], ['B405', 'B505'], ['B504', 'B604']];
  const BRIDGES = [['B105', 'B106'], ['B305', 'B306']];
  const ids = Object.keys(ROOMS);
  const rowsOf = r => [...Array(r.rows).keys()].map(i => r.row + i);
  // 同层相邻：有共同的行，左右边相贴
  const SIDE = {}; ids.forEach(a => { SIDE[a] = []; });
  for (const a of ids) for (const b of ids) {
    if (a >= b) continue;
    const A = ROOMS[a], B = ROOMS[b];
    if (!rowsOf(A).some(r => rowsOf(B).includes(r))) continue;
    if (Math.abs(A.x1 - B.x0) < 0.6 || Math.abs(B.x1 - A.x0) < 0.6) { SIDE[a].push(b); SIDE[b].push(a); }
  }
  // 上下重叠（绳索、暗影用）：相邻两行，横向重叠超过 1 格
  const VERT = {}; ids.forEach(a => { VERT[a] = []; });
  for (const a of ids) for (const b of ids) {
    if (a === b) continue;
    const A = ROOMS[a], B = ROOMS[b];
    const below = A.row + A.rows === B.row;
    if (!below) continue;
    if (Math.min(A.x1, B.x1) - Math.max(A.x0, B.x0) > 1) { VERT[a].push(b); VERT[b].push(a); }
  }
  const LAD = {}; ids.forEach(a => { LAD[a] = []; }); LADDERS.forEach(([a, b]) => { LAD[a].push(b); LAD[b].push(a); });
  const BRI = {}; ids.forEach(a => { BRI[a] = []; }); BRIDGES.forEach(([a, b]) => { BRI[a].push(b); BRI[b].push(a); });
  const HELI = ['B101', '101', 'B103', '201', 'B105'];
  const PLAIN = ids.filter(i => !ROOMS[i].name);
  NMC.lockMap = { FLOORS, ROOMS, LADDERS, BRIDGES, SIDE, VERT, LAD, BRI, HELI, PLAIN, ids };
  if (typeof module !== 'undefined') module.exports = NMC.lockMap;
})(typeof window !== 'undefined' ? window : globalThis);
