import {
  ClassItem,
  ConstraintItem,
  PrevalidationIssue,
  SeatCoord,
  SeatingPlanItem,
  SolverResult,
  SolverViolation,
  StudentItem,
} from '../types';

export interface SeatGridModel {
  allSeats: SeatCoord[];
  activeSeats: SeatCoord[];
  seatByKey: Map<string, SeatCoord>;
  adjacentKeys: Map<string, string[]>;
  seatsByRowBlock: Map<string, SeatCoord[]>; // `${row}_${block}` -> ordered SeatCoord[]
  maxContiguousSpan: number;
  totalCols: number;
}

export function makeSeatKey(row: number, block: number, seat: number): string {
  return `r${row}_b${block}_s${seat}`;
}

export function formatSeatLabel(key: string): string {
  const m = /^r(\d+)_b(\d+)_s(\d+)$/.exec(key);
  if (!m) return key;
  return `R${Number(m[1]) + 1} · B${Number(m[2]) + 1} · S${Number(m[3]) + 1}`;
}

export function buildSeatGrid(
  rows: number,
  benchBlocks: number[],
  disabledSeats: string[]
): SeatGridModel {
  const disabledSet = new Set(disabledSeats);
  const allSeats: SeatCoord[] = [];
  const activeSeats: SeatCoord[] = [];
  const seatByKey = new Map<string, SeatCoord>();
  const seatsByRowBlock = new Map<string, SeatCoord[]>();

  const totalCols = benchBlocks.reduce((acc, n) => acc + n, 0);

  for (let row = 0; row < rows; row++) {
    let col = 0;
    for (let block = 0; block < benchBlocks.length; block++) {
      const count = benchBlocks[block];
      const rbKey = `${row}_${block}`;
      const rbList: SeatCoord[] = [];
      for (let seat = 0; seat < count; seat++) {
        const key = makeSeatKey(row, block, seat);
        const disabled = disabledSet.has(key);
        const coord: SeatCoord = { key, row, block, seat, col, disabled };
        allSeats.push(coord);
        seatByKey.set(key, coord);
        rbList.push(coord);
        if (!disabled) {
          activeSeats.push(coord);
        }
        col++;
      }
      seatsByRowBlock.set(rbKey, rbList);
    }
  }

  // Build orthogonal adjacency map for active seats
  // A and B adjacent iff:
  //   (A.row === B.row && A.block === B.block && Math.abs(A.seat - B.seat) === 1)
  //   OR (A.col === B.col && Math.abs(A.row - B.row) === 1)
  const activeByRowCol = new Map<string, SeatCoord>();
  for (const s of activeSeats) {
    activeByRowCol.set(`${s.row}_${s.col}`, s);
  }

  const adjacentKeys = new Map<string, string[]>();
  for (const s of activeSeats) {
    const neighbors: string[] = [];
    // Left / right on same row & same block
    const leftKey = makeSeatKey(s.row, s.block, s.seat - 1);
    const rightKey = makeSeatKey(s.row, s.block, s.seat + 1);
    const leftSeat = seatByKey.get(leftKey);
    if (leftSeat && !leftSeat.disabled) neighbors.push(leftKey);
    const rightSeat = seatByKey.get(rightKey);
    if (rightSeat && !rightSeat.disabled) neighbors.push(rightKey);

    // Front / back across rows at same flat col
    const frontSeat = activeByRowCol.get(`${s.row - 1}_${s.col}`);
    if (frontSeat) neighbors.push(frontSeat.key);
    const backSeat = activeByRowCol.get(`${s.row + 1}_${s.col}`);
    if (backSeat) neighbors.push(backSeat.key);

    adjacentKeys.set(s.key, neighbors);
  }

  // Compute largest contiguous active seat run on any single bench block
  let maxContiguousSpan = 0;
  for (const rbList of seatsByRowBlock.values()) {
    let run = 0;
    for (const s of rbList) {
      if (!s.disabled) {
        run++;
        if (run > maxContiguousSpan) maxContiguousSpan = run;
      } else {
        run = 0;
      }
    }
  }

  return {
    allSeats,
    activeSeats,
    seatByKey,
    adjacentKeys,
    seatsByRowBlock,
    maxContiguousSpan,
    totalCols,
  };
}

class UnionFind {
  private parent = new Map<string, string>();

  add(x: string) {
    if (!this.parent.has(x)) this.parent.set(x, x);
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) {
      this.parent.set(rb, ra);
    }
  }
}

export function buildClusterGroups(
  students: StudentItem[],
  constraints: ConstraintItem[]
): {
  uf: UnionFind;
  clusters: string[][]; // all components (size >= 1)
  togetherClusters: string[][]; // components size >= 2
  clusterMap: Record<string, number>; // student_id -> 1-based group index
} {
  const validStudentIds = new Set(students.map((s) => s.student_id));
  const uf = new UnionFind();
  for (const s of students) {
    uf.add(s.student_id);
  }

  for (const c of constraints) {
    if (c.rule_type !== 'TOGETHER') continue;
    const ids = c.student_ids.filter((id) => validStudentIds.has(id));
    for (let i = 1; i < ids.length; i++) {
      uf.union(ids[0], ids[i]);
    }
  }

  const groups = new Map<string, string[]>();
  for (const s of students) {
    const root = uf.find(s.student_id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(s.student_id);
  }

  const clusters = Array.from(groups.values());
  const togetherClusters = clusters.filter((g) => g.length >= 2);
  const clusterMap: Record<string, number> = {};
  togetherClusters.forEach((group, idx) => {
    for (const id of group) {
      clusterMap[id] = idx + 1;
    }
  });

  return { uf, clusters, togetherClusters, clusterMap };
}

function getContiguousRunsForBlock(rbList: SeatCoord[]): SeatCoord[][] {
  const runs: SeatCoord[][] = [];
  let current: SeatCoord[] = [];
  for (const s of rbList) {
    if (!s.disabled) {
      current.push(s);
    } else if (current.length > 0) {
      runs.push(current);
      current = [];
    }
  }
  if (current.length > 0) runs.push(current);
  return runs;
}

export function prevalidateSeating(
  classItem: ClassItem,
  students: StudentItem[],
  constraints: ConstraintItem[],
  options: { checkCapacity?: boolean } = { checkCapacity: true }
): PrevalidationIssue[] {
  const issues: PrevalidationIssue[] = [];
  const grid = buildSeatGrid(
    classItem.rows,
    classItem.bench_blocks,
    classItem.disabled_seats
  );
  const studentById = new Map(students.map((s) => [s.student_id, s]));
  const studentName = (id: string) => studentById.get(id)?.student_name || 'Unknown Student';

  // 1. Capacity Check
  if (options.checkCapacity && grid.activeSeats.length < students.length) {
    const deficit = students.length - grid.activeSeats.length;
    issues.push({
      code: 'CAPACITY_SHORTAGE',
      message: `Not enough active seats (${grid.activeSeats.length} active seats for ${students.length} students, short by ${deficit}). Add rows, expand bench blocks, or enable disabled seats.`,
      constraintIds: [],
      studentIds: [],
    });
  }

  // 2. Pin validity & duplicate pin checks
  const pinToStudents = new Map<string, StudentItem[]>();
  for (const s of students) {
    if (!s.pinned_seat) continue;
    const seat = grid.seatByKey.get(s.pinned_seat);
    if (!seat || seat.disabled) {
      issues.push({
        code: 'INVALID_PIN_SEAT',
        message: `${s.student_name} is pinned to ${formatSeatLabel(s.pinned_seat)}, which is currently disabled or outside the room layout.`,
        constraintIds: [],
        studentIds: [s.student_id],
      });
    } else {
      if (!pinToStudents.has(s.pinned_seat)) pinToStudents.set(s.pinned_seat, []);
      pinToStudents.get(s.pinned_seat)!.push(s);
    }
  }

  for (const [seatKey, list] of pinToStudents.entries()) {
    if (list.length > 1) {
      issues.push({
        code: 'DUPLICATE_PIN_SEAT',
        message: `${list.map((s) => s.student_name).join(' and ')} are both pinned to ${formatSeatLabel(seatKey)}.`,
        constraintIds: [],
        studentIds: list.map((s) => s.student_id),
      });
    }
  }

  // 3. Direct or transitive contradiction via Union-Find across TOGETHER + SEPARATE
  const { uf, togetherClusters } = buildClusterGroups(students, constraints);
  const togetherRules = constraints.filter((c) => c.rule_type === 'TOGETHER');
  const separateRules = constraints.filter((c) => c.rule_type === 'SEPARATE');

  const seenContradictionPairs = new Set<string>();
  for (const sep of separateRules) {
    const ids = sep.student_ids.filter((id) => studentById.has(id));
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i];
        const b = ids[j];
        if (uf.find(a) === uf.find(b)) {
          const pairKey = [a, b].sort().join('|');
          if (!seenContradictionPairs.has(pairKey)) {
            seenContradictionPairs.add(pairKey);
            const relatedTogetherIds = togetherRules
              .filter((t) => t.student_ids.some((id) => uf.find(id) === uf.find(a)))
              .map((t) => t.constraint_id);
            issues.push({
              code: 'DIRECT_CONTRADICTION',
              message: `Rule conflict: ${studentName(a)} and ${studentName(b)} are connected in a Keep Together group (directly or transitively) while also marked Keep Separate.`,
              constraintIds: [sep.constraint_id, ...relatedTogetherIds],
              studentIds: [a, b],
            });
          }
        }
      }
    }
  }

  // 4. Contiguous bench capacity overflow for Keep Together clusters
  for (const cluster of togetherClusters) {
    if (cluster.length > grid.maxContiguousSpan) {
      const relatedIds = togetherRules
        .filter((t) => t.student_ids.some((id) => cluster.includes(id)))
        .map((t) => t.constraint_id);
      issues.push({
        code: 'CLUSTER_OVERFLOW',
        message: `Keep Together group (${cluster.map(studentName).join(', ')}) requires ${cluster.length} contiguous seats on a single bench block, but the largest uninterrupted bench span in this room is ${grid.maxContiguousSpan} seats.`,
        constraintIds: relatedIds,
        studentIds: cluster,
      });
    }
  }

  // 5. Anchor Pin contradictions
  // 5a. Two Keep Separate students already pinned orthogonally adjacent
  const seenSepPinPairs = new Set<string>();
  for (const sep of separateRules) {
    const ids = sep.student_ids.filter((id) => studentById.has(id));
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const sA = studentById.get(ids[i])!;
        const sB = studentById.get(ids[j])!;
        if (!sA.pinned_seat || !sB.pinned_seat) continue;
        const neighbors = grid.adjacentKeys.get(sA.pinned_seat) || [];
        if (neighbors.includes(sB.pinned_seat)) {
          const pairKey = [sA.student_id, sB.student_id].sort().join('|');
          if (!seenSepPinPairs.has(pairKey)) {
            seenSepPinPairs.add(pairKey);
            issues.push({
              code: 'PIN_SEPARATE_ADJACENT',
              message: `Anchor pin conflict: ${sA.student_name} (${formatSeatLabel(sA.pinned_seat)}) and ${sB.student_name} (${formatSeatLabel(sB.pinned_seat)}) are Keep Separate, yet their pinned seats are orthogonally adjacent.`,
              constraintIds: [sep.constraint_id],
              studentIds: [sA.student_id, sB.student_id],
            });
          }
        }
      }
    }
  }

  // 5b. Keep Together cluster pinned students must fit contiguously alongside their pinned seats
  const externalPinsBySeat = new Map<string, string>();
  for (const s of students) {
    if (s.pinned_seat) externalPinsBySeat.set(s.pinned_seat, s.student_id);
  }

  for (const cluster of togetherClusters) {
    const clusterSet = new Set(cluster);
    const pinnedMembers = cluster
      .map((id) => studentById.get(id)!)
      .filter((s) => s.pinned_seat && grid.seatByKey.has(s.pinned_seat) && !grid.seatByKey.get(s.pinned_seat)!.disabled);

    if (pinnedMembers.length === 0) continue;

    const relatedIds = togetherRules
      .filter((t) => t.student_ids.some((id) => clusterSet.has(id)))
      .map((t) => t.constraint_id);

    // All pinned members in a cluster must share the same row & bench block
    const firstCoord = grid.seatByKey.get(pinnedMembers[0].pinned_seat)!;
    const sameRowBlock = pinnedMembers.every((pm) => {
      const c = grid.seatByKey.get(pm.pinned_seat)!;
      return c.row === firstCoord.row && c.block === firstCoord.block;
    });

    if (!sameRowBlock) {
      issues.push({
        code: 'PIN_CLUSTER_CONFLICT',
        message: `Anchor pin conflict: ${pinnedMembers.map((p) => `${p.student_name} (${formatSeatLabel(p.pinned_seat)})`).join(' and ')} belong to the same Keep Together group, so they cannot be pinned to different rows or bench blocks.`,
        constraintIds: relatedIds,
        studentIds: cluster,
      });
      continue;
    }

    // Check if there exists at least one contiguous window of size cluster.length on that row & block
    // that contains all pinnedMembers' seats and zero external pinned students.
    const rbList = grid.seatsByRowBlock.get(`${firstCoord.row}_${firstCoord.block}`) || [];
    const runs = getContiguousRunsForBlock(rbList);
    const pinnedSeatKeys = pinnedMembers.map((pm) => pm.pinned_seat);

    let hasValidWindow = false;
    for (const run of runs) {
      if (run.length < cluster.length) continue;
      for (let start = 0; start <= run.length - cluster.length; start++) {
        const windowSeats = run.slice(start, start + cluster.length);
        const windowKeySet = new Set(windowSeats.map((ws) => ws.key));
        const containsAllPinned = pinnedSeatKeys.every((pk) => windowKeySet.has(pk));
        if (!containsAllPinned) continue;
        const blockedByExternalPin = windowSeats.some((ws) => {
          const occupier = externalPinsBySeat.get(ws.key);
          return occupier !== undefined && !clusterSet.has(occupier);
        });
        if (!blockedByExternalPin) {
          hasValidWindow = true;
          break;
        }
      }
      if (hasValidWindow) break;
    }

    if (!hasValidWindow && cluster.length <= grid.maxContiguousSpan) {
      issues.push({
        code: 'PIN_CLUSTER_CONFLICT',
        message: `Anchor pin conflict: Keep Together group (${cluster.map(studentName).join(', ')}) cannot fit in ${cluster.length} uninterrupted seats alongside ${pinnedMembers.map((p) => `${p.student_name} at ${formatSeatLabel(p.pinned_seat)}`).join(', ')} (blocked by aisle, disabled seat, or another pinned student).`,
        constraintIds: relatedIds,
        studentIds: cluster,
      });
    }
  }

  return issues;
}

export function validatePinPlacement(
  studentId: string,
  targetSeatKey: string,
  students: StudentItem[],
  constraints: ConstraintItem[],
  classItem: ClassItem
): PrevalidationIssue | null {
  if (!targetSeatKey) return null;
  const grid = buildSeatGrid(classItem.rows, classItem.bench_blocks, classItem.disabled_seats);
  const coord = grid.seatByKey.get(targetSeatKey);
  if (!coord || coord.disabled) {
    return {
      code: 'INVALID_PIN_SEAT',
      message: 'Cannot pin a student to a disabled seat.',
      constraintIds: [],
      studentIds: [studentId],
    };
  }

  const occupant = students.find((s) => s.student_id !== studentId && s.pinned_seat === targetSeatKey);
  if (occupant) {
    return {
      code: 'DUPLICATE_PIN_SEAT',
      message: `Seat ${formatSeatLabel(targetSeatKey)} is already pinned to ${occupant.student_name}.`,
      constraintIds: [],
      studentIds: [studentId, occupant.student_id],
    };
  }

  const hypotheticalStudents = students.map((s) =>
    s.student_id === studentId ? { ...s, pinned_seat: targetSeatKey } : s
  );
  const issues = prevalidateSeating(classItem, hypotheticalStudents, constraints, {
    checkCapacity: false,
  });
  const relevant = issues.find(
    (iss) =>
      iss.code === 'PIN_SEPARATE_ADJACENT' ||
      iss.code === 'PIN_CLUSTER_CONFLICT' ||
      iss.code === 'INVALID_PIN_SEAT' ||
      iss.code === 'DUPLICATE_PIN_SEAT'
  );
  return relevant || null;
}

export function evaluatePlanViolations(
  assignments: Record<string, string>,
  classItem: ClassItem,
  students: StudentItem[],
  constraints: ConstraintItem[]
): SolverViolation[] {
  const violations: SolverViolation[] = [];
  const grid = buildSeatGrid(classItem.rows, classItem.bench_blocks, classItem.disabled_seats);
  const studentById = new Map(students.map((s) => [s.student_id, s]));
  const studentToSeat = new Map<string, string>();
  for (const [seatKey, studentId] of Object.entries(assignments)) {
    if (studentId && studentById.has(studentId)) {
      studentToSeat.set(studentId, seatKey);
    }
  }

  // Check SEPARATE rules
  for (const rule of constraints) {
    if (rule.rule_type !== 'SEPARATE') continue;
    const ids = rule.student_ids.filter((id) => studentToSeat.has(id));
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const seatA = studentToSeat.get(ids[i])!;
        const seatB = studentToSeat.get(ids[j])!;
        const neighbors = grid.adjacentKeys.get(seatA) || [];
        if (neighbors.includes(seatB)) {
          const nameA = studentById.get(ids[i])?.student_name || 'Student';
          const nameB = studentById.get(ids[j])?.student_name || 'Student';
          violations.push({
            constraintId: rule.constraint_id,
            ruleType: 'SEPARATE',
            studentIds: [ids[i], ids[j]],
            message: `Keep Separate broken: ${nameA} and ${nameB} are seated orthogonally adjacent.`,
          });
        }
      }
    }
  }

  // Check TOGETHER rules (must be on same row, same block, and form a contiguous span when including transitive group or direct rule)
  // Specifically check every TOGETHER constraint's students are contiguous on same row & block,
  // AND check merged TOGETHER components if multiple rules chain.
  const { togetherClusters } = buildClusterGroups(students, constraints);
  for (const cluster of togetherClusters) {
    const coords = cluster
      .map((id) => ({ id, seatKey: studentToSeat.get(id) }))
      .filter((x) => x.seatKey && grid.seatByKey.has(x.seatKey))
      .map((x) => ({ id: x.id, coord: grid.seatByKey.get(x.seatKey!)! }));

    if (coords.length < cluster.length) continue;

    const first = coords[0].coord;
    const sameRowBlock = coords.every(
      (c) => c.coord.row === first.row && c.coord.block === first.block
    );
    let contiguous = false;
    if (sameRowBlock) {
      const sortedSeats = coords.map((c) => c.coord.seat).sort((a, b) => a - b);
      contiguous = sortedSeats.every((s, idx) => idx === 0 || s === sortedSeats[idx - 1] + 1);
      // Also ensure no disabled seat is inside (they wouldn't have a student anyway, and consecutive seat numbers on same row+block means contiguous).
    }

    if (!sameRowBlock || !contiguous) {
      const names = cluster.map((id) => studentById.get(id)?.student_name || 'Student').join(', ');
      const matchingRule = constraints.find(
        (c) => c.rule_type === 'TOGETHER' && c.student_ids.some((id) => cluster.includes(id))
      );
      violations.push({
        constraintId: matchingRule?.constraint_id || 'together-cluster',
        ruleType: 'TOGETHER',
        studentIds: cluster,
        message: `Keep Together broken: ${names} are no longer seated contiguously on the same bench.`,
      });
    }
  }

  return violations;
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface FairnessHistoryStats {
  neighborPenalty: Map<string, Map<string, number>>;
  rowCounts: Map<string, Map<number, number>>;
  avgRowRatio: Map<string, number>; // 0 = front, 1 = back
}

function buildFairnessStats(
  history: SeatingPlanItem[],
  grid: SeatGridModel
): FairnessHistoryStats {
  const neighborPenalty = new Map<string, Map<string, number>>();
  const rowCounts = new Map<string, Map<number, number>>();
  const rowSum = new Map<string, { sum: number; count: number }>();

  // Take up to last 3 saved plans (sort newest first if created_at exists, fallback to array tail)
  const sorted = [...history].sort((a, b) => {
    const ta = Date.parse(a.created_at || '');
    const tb = Date.parse(b.created_at || '');
    if (!Number.isNaN(ta) && !Number.isNaN(tb)) return tb - ta;
    return 0;
  });
  const recent = sorted.slice(0, 3);

  const addNeighbor = (u: string, v: string, weight: number) => {
    if (!neighborPenalty.has(u)) neighborPenalty.set(u, new Map());
    const inner = neighborPenalty.get(u)!;
    inner.set(v, (inner.get(v) || 0) + weight);
  };

  recent.forEach((plan, idx) => {
    const weight = 3 - idx; // most recent = 3, older = 2, oldest = 1
    const entries = Object.entries(plan.assignments || {});
    for (const [seatKey, studentId] of entries) {
      if (!studentId) continue;
      const coord = grid.seatByKey.get(seatKey);
      if (!coord) continue;

      if (!rowCounts.has(studentId)) rowCounts.set(studentId, new Map());
      const rc = rowCounts.get(studentId)!;
      rc.set(coord.row, (rc.get(coord.row) || 0) + weight);

      const prev = rowSum.get(studentId) || { sum: 0, count: 0 };
      const maxRow = Math.max(1, grid.allSeats[grid.allSeats.length - 1]?.row || 1);
      rowSum.set(studentId, { sum: prev.sum + coord.row / maxRow, count: prev.count + 1 });

      const neighbors = grid.adjacentKeys.get(seatKey) || [];
      for (const nKey of neighbors) {
        const otherId = plan.assignments[nKey];
        if (otherId && otherId !== studentId) {
          addNeighbor(studentId, otherId, weight);
        }
      }
    }
  });

  const avgRowRatio = new Map<string, number>();
  for (const [id, data] of rowSum.entries()) {
    avgRowRatio.set(id, data.sum / data.count);
  }

  return { neighborPenalty, rowCounts, avgRowRatio };
}

function scoreFairnessCandidate(
  assignments: Record<string, string>,
  grid: SeatGridModel,
  stats: FairnessHistoryStats,
  totalRows: number
): number {
  let penalty = 0;
  const maxRow = Math.max(1, totalRows - 1);

  for (const [seatKey, studentId] of Object.entries(assignments)) {
    const coord = grid.seatByKey.get(seatKey);
    if (!coord) continue;

    // Row repetition penalty
    const rCount = stats.rowCounts.get(studentId)?.get(coord.row) || 0;
    penalty += rCount * 3.5;

    // Front/back rotation incentive
    const avgRatio = stats.avgRowRatio.get(studentId);
    if (avgRatio !== undefined) {
      const currRatio = coord.row / maxRow;
      // If student historically sat in front (avgRatio < 0.4) and stays in front, penalize
      if (avgRatio < 0.4 && currRatio < 0.4) penalty += 2.0;
      if (avgRatio > 0.6 && currRatio > 0.6) penalty += 2.0;
    }

    // Repeat seatmate penalty (counted once per undirected pair)
    const nMap = stats.neighborPenalty.get(studentId);
    if (nMap) {
      const neighbors = grid.adjacentKeys.get(seatKey) || [];
      for (const nKey of neighbors) {
        const otherId = assignments[nKey];
        if (otherId && studentId < otherId) {
          const w = nMap.get(otherId) || 0;
          if (w > 0) penalty += w * 12;
        }
      }
    }
  }

  // Small jitter so Reshuffle keeps producing fresh variations on tied scores
  penalty += Math.random() * 1.5;
  return penalty;
}

export function solveSeatingPlan(params: {
  classItem: ClassItem;
  students: StudentItem[];
  constraints: ConstraintItem[];
  history: SeatingPlanItem[];
  fairnessMemory: boolean;
}): SolverResult {
  const startTime = performance.now();
  const { classItem, students, constraints, history, fairnessMemory } = params;

  const { togetherClusters, clusterMap } = buildClusterGroups(students, constraints);

  if (students.length === 0) {
    return {
      ok: true,
      assignments: {},
      clusterMap,
      elapsedMs: performance.now() - startTime,
    };
  }

  // 1. Prevalidation
  const issues = prevalidateSeating(classItem, students, constraints, {
    checkCapacity: true,
  });
  if (issues.length > 0) {
    return {
      ok: false,
      assignments: {},
      error: issues[0].message,
      issues,
      clusterMap,
      elapsedMs: performance.now() - startTime,
    };
  }

  const grid = buildSeatGrid(classItem.rows, classItem.bench_blocks, classItem.disabled_seats);
  const studentById = new Map(students.map((s) => [s.student_id, s]));

  // Build SEPARATE adjacency graph among students
  const separateAdj = new Map<string, Set<string>>();
  for (const s of students) separateAdj.set(s.student_id, new Set());
  for (const c of constraints) {
    if (c.rule_type !== 'SEPARATE') continue;
    const ids = c.student_ids.filter((id) => studentById.has(id));
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        separateAdj.get(ids[i])!.add(ids[j]);
        separateAdj.get(ids[j])!.add(ids[i]);
      }
    }
  }

  // Build placement units:
  // - Locked singletons are placed immediately before backtracking
  // - Together clusters (size >= 2) are placed as contiguous bench units
  // - Unpinned singletons are placed as single units
  interface PlacementUnit {
    kind: 'cluster' | 'singleton';
    studentIds: string[];
    pinnedCount: number;
    separateDegree: number;
  }

  const pinnedSeatByStudent = new Map<string, string>();
  const pinnedStudentBySeat = new Map<string, string>();
  for (const s of students) {
    if (s.pinned_seat) {
      pinnedSeatByStudent.set(s.student_id, s.pinned_seat);
      pinnedStudentBySeat.set(s.pinned_seat, s.student_id);
    }
  }

  const inTogetherCluster = new Set<string>();
  const units: PlacementUnit[] = [];

  for (const cluster of togetherClusters) {
    for (const id of cluster) inTogetherCluster.add(id);
    const pinnedCount = cluster.filter((id) => pinnedSeatByStudent.has(id)).length;
    const separateDegree = cluster.reduce(
      (sum, id) => sum + (separateAdj.get(id)?.size || 0),
      0
    );
    units.push({
      kind: 'cluster',
      studentIds: cluster,
      pinnedCount,
      separateDegree,
    });
  }

  const lockedSingletons: string[] = [];
  for (const s of students) {
    if (inTogetherCluster.has(s.student_id)) continue;
    if (s.pinned_seat) {
      lockedSingletons.push(s.student_id);
    } else {
      units.push({
        kind: 'singleton',
        studentIds: [s.student_id],
        pinnedCount: 0,
        separateDegree: separateAdj.get(s.student_id)?.size || 0,
      });
    }
  }

  // Precompute contiguous runs by row/block for cluster window lookups
  const allRuns: SeatCoord[][] = [];
  for (const rbList of grid.seatsByRowBlock.values()) {
    allRuns.push(...getContiguousRunsForBlock(rbList));
  }

  // Helper to run one randomized backtracking attempt with deadline
  const runBacktrackAttempt = (deadlineMs: number): { assignments: Record<string, string> | null; timedOut: boolean } => {
    const seatToStudent = new Map<string, string>();
    const studentToSeat = new Map<string, string>();

    // Lock all pinned singletons immediately
    for (const sid of lockedSingletons) {
      const seatKey = pinnedSeatByStudent.get(sid)!;
      seatToStudent.set(seatKey, sid);
      studentToSeat.set(sid, seatKey);
    }

    // Order units by Minimum Remaining Values:
    // 1. Pinned clusters first
    // 2. Larger clusters first
    // 3. Higher SEPARATE edge count
    // 4. Randomized tie-break
    const orderedUnits = [...units]
      .map((u) => ({ u, rand: Math.random() }))
      .sort((a, b) => {
        const aPinned = a.u.pinnedCount > 0 ? 1 : 0;
        const bPinned = b.u.pinnedCount > 0 ? 1 : 0;
        if (aPinned !== bPinned) return bPinned - aPinned;
        if (a.u.studentIds.length !== b.u.studentIds.length) {
          return b.u.studentIds.length - a.u.studentIds.length;
        }
        if (a.u.separateDegree !== b.u.separateDegree) {
          return b.u.separateDegree - a.u.separateDegree;
        }
        return a.rand - b.rand;
      })
      .map((x) => x.u);

    const canPlaceStudentAt = (studentId: string, seatKey: string): boolean => {
      const forbidden = separateAdj.get(studentId);
      if (!forbidden || forbidden.size === 0) return true;
      const neighbors = grid.adjacentKeys.get(seatKey) || [];
      for (const nKey of neighbors) {
        const occupant = seatToStudent.get(nKey);
        if (occupant && forbidden.has(occupant)) {
          return false;
        }
      }
      return true;
    };

    const activeSeatKeys = shuffleInPlace(grid.activeSeats.map((s) => s.key));
    let timedOut = false;
    let stepCounter = 0;

    const backtrack = (unitIdx: number): boolean => {
      if ((++stepCounter & 127) === 0) {
        if (performance.now() > deadlineMs) {
          timedOut = true;
          return false;
        }
      }
      if (timedOut) return false;
      if (unitIdx >= orderedUnits.length) return true;

      const unit = orderedUnits[unitIdx];

      if (unit.kind === 'singleton') {
        const sid = unit.studentIds[0];
        for (let i = 0; i < activeSeatKeys.length; i++) {
          const seatKey = activeSeatKeys[i];
          if (seatToStudent.has(seatKey)) continue;
          if (!canPlaceStudentAt(sid, seatKey)) continue;

          seatToStudent.set(seatKey, sid);
          studentToSeat.set(sid, seatKey);
          if (backtrack(unitIdx + 1)) return true;
          seatToStudent.delete(seatKey);
          studentToSeat.delete(sid);
          if (timedOut) return false;
        }
        return false;
      }

      // Cluster of size k >= 2
      const k = unit.studentIds.length;
      const clusterSet = new Set(unit.studentIds);
      const pinnedMembers = unit.studentIds.filter((id) => pinnedSeatByStudent.has(id));
      const pinnedSeatsRequired = pinnedMembers.map((id) => pinnedSeatByStudent.get(id)!);
      const unpinnedMembers = shuffleInPlace(
        unit.studentIds.filter((id) => !pinnedSeatByStudent.has(id))
      );

      // Collect valid candidate windows
      const windows: SeatCoord[][] = [];
      for (const run of allRuns) {
        if (run.length < k) continue;
        for (let start = 0; start <= run.length - k; start++) {
          const win = run.slice(start, start + k);
          // Must be completely unoccupied and have no external pinned student reserved on it
          let valid = true;
          for (const ws of win) {
            if (seatToStudent.has(ws.key)) {
              valid = false;
              break;
            }
            const reservedPin = pinnedStudentBySeat.get(ws.key);
            if (reservedPin && !clusterSet.has(reservedPin)) {
              valid = false;
              break;
            }
          }
          if (!valid) continue;

          if (pinnedSeatsRequired.length > 0) {
            const winKeys = new Set(win.map((ws) => ws.key));
            if (!pinnedSeatsRequired.every((pk) => winKeys.has(pk))) continue;
          }
          windows.push(win);
        }
      }

      shuffleInPlace(windows);

      for (const win of windows) {
        // Place pinned members of cluster first at their fixed positions
        let pinnedConflict = false;
        const placedInWin: Array<{ seatKey: string; studentId: string }> = [];

        for (const pmId of pinnedMembers) {
          const fixedSeat = pinnedSeatByStudent.get(pmId)!;
          if (!canPlaceStudentAt(pmId, fixedSeat)) {
            pinnedConflict = true;
            break;
          }
          seatToStudent.set(fixedSeat, pmId);
          studentToSeat.set(pmId, fixedSeat);
          placedInWin.push({ seatKey: fixedSeat, studentId: pmId });
        }

        if (pinnedConflict) {
          for (const p of placedInWin) {
            seatToStudent.delete(p.seatKey);
            studentToSeat.delete(p.studentId);
          }
          continue;
        }

        // Now permute unpinnedMembers across remaining seats in win
        const openWinSeats = win
          .map((w) => w.key)
          .filter((sk) => !seatToStudent.has(sk));

        const usedMember = new Array(unpinnedMembers.length).fill(false);

        const placeClusterMember = (posIdx: number): boolean => {
          if (timedOut) return false;
          if (posIdx >= openWinSeats.length) {
            return backtrack(unitIdx + 1);
          }
          const targetSeat = openWinSeats[posIdx];
          for (let m = 0; m < unpinnedMembers.length; m++) {
            if (usedMember[m]) continue;
            const sid = unpinnedMembers[m];
            if (!canPlaceStudentAt(sid, targetSeat)) continue;

            usedMember[m] = true;
            seatToStudent.set(targetSeat, sid);
            studentToSeat.set(sid, targetSeat);

            if (placeClusterMember(posIdx + 1)) return true;

            usedMember[m] = false;
            seatToStudent.delete(targetSeat);
            studentToSeat.delete(sid);
            if (timedOut) return false;
          }
          return false;
        };

        if (placeClusterMember(0)) return true;

        for (const p of placedInWin) {
          seatToStudent.delete(p.seatKey);
          studentToSeat.delete(p.studentId);
        }
        if (timedOut) return false;
      }

      return false;
    };

    const solved = backtrack(0);
    if (!solved) return { assignments: null, timedOut };

    const assignments: Record<string, string> = {};
    for (const [seatKey, sid] of seatToStudent.entries()) {
      assignments[seatKey] = sid;
    }
    return { assignments, timedOut: false };
  };

  const totalDeadline = startTime + 1500;
  const firstAttempt = runBacktrackAttempt(totalDeadline);

  if (!firstAttempt.assignments) {
    const denseSepCount = constraints.filter((c) => c.rule_type === 'SEPARATE').length;
    const pinnedCount = students.filter((s) => s.pinned_seat).length;
    const reason = firstAttempt.timedOut
      ? `Solver timed out after 1500ms while searching for a valid arrangement (${denseSepCount} Keep Separate rules, ${togetherClusters.length} Keep Together groups, ${pinnedCount} pinned seats). Try relaxing one or two Keep Separate constraints or unpinning a student.`
      : `No valid seating arrangement satisfies all ${denseSepCount} Keep Separate rules, ${togetherClusters.length} Keep Together groups, and ${pinnedCount} anchor pins simultaneously. Relax a Keep Separate rule, split a Keep Together group, or add more active seats.`;

    return {
      ok: false,
      assignments: {},
      error: reason,
      clusterMap,
      elapsedMs: performance.now() - startTime,
    };
  }

  let bestAssignments = firstAttempt.assignments;
  let candidatesEvaluated = 1;

  // When Fairness Memory is ON and history exists, sample multiple valid candidate placements within strict 350ms budget
  if (fairnessMemory && history.length > 0) {
    const stats = buildFairnessStats(history, grid);
    let bestScore = scoreFairnessCandidate(bestAssignments, grid, stats, classItem.rows);
    const fairnessDeadline = Math.min(totalDeadline, startTime + 350);
    const maxSamples = 35;

    while (candidatesEvaluated < maxSamples && performance.now() < fairnessDeadline) {
      const attempt = runBacktrackAttempt(fairnessDeadline);
      if (!attempt.assignments) break;
      candidatesEvaluated++;
      const score = scoreFairnessCandidate(attempt.assignments, grid, stats, classItem.rows);
      if (score < bestScore) {
        bestScore = score;
        bestAssignments = attempt.assignments;
      }
    }
  }

  return {
    ok: true,
    assignments: bestAssignments,
    clusterMap,
    elapsedMs: performance.now() - startTime,
    candidatesEvaluated,
  };
}
