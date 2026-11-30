import type { AppState, Indicator, CellValue } from './types';
import { MUNICIPALITIES } from './data';

/** Тип расчёта рейтинга */
export type RatingCalcType = 'base' | 'individual';

/** Параметры расчёта рейтинга (фильтры вкладки «Рейтинг ОМСУ») */
export interface RatingOptions {
  /** 'base' — исходный алгоритм (равные веса показателей); 'individual' — индивидуальный вес из «Настройки рейтинга» */
  calcType?: RatingCalcType;
  /** Квартал рейтингового года (1–4): данные «на конец квартала» */
  period?: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Детерминированный коэффициент «данные на конец квартала» (демо):
 * значения каждого ОМСУ по каждому показателю незначительно различаются
 * от квартала к кварталу, поэтому рейтинг меняется по периодам.
 */
function quarterFactor(munId: string, indId: string, period: number): number {
  if (!period) return 1;
  let h = 0;
  const key = `${munId}|${indId}|${period}`;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) % 100000;
  return 1 + ((h % 100) / 100 - 0.5) * 0.06; // −3%…+3%
}

export interface CellData {
  value: number | null;
  approved: boolean;   // согласовано ли значение
  rank: number | null; // место по значению среди ОМСУ
}

export interface MunRating {
  munId: string;
  name: string;
  cells: Record<string, CellData>;   // indId -> cell
  score: number | null;              // сумма мест
  place: number | null;              // итоговое место
  complete: boolean;                 // все значения согласованы
  missing: number;                   // кол-во показателей без согласованного значения
}

export interface DirectionRating {
  directionId: string;
  name: string;
  score: number | null;
  place: number | null;
}

/** Выбор значения в зависимости от режима рейтинга и квартала (оценка 2026 — рейтинговый год) */
function pickValue(state: AppState, munId: string, indId: string, mode: 'preview' | 'final', period: number) {
  const v = state.omsuValues[munId]?.[indId];
  if (!v || v.v2026 === null || typeof v.v2026 !== 'number') return { value: null, approved: false };
  const approved = v.status === 'approved';
  if (mode === 'final' && !approved) return { value: null, approved: false };
  return { value: r2(v.v2026 * quarterFactor(munId, indId, period)), approved };
}

/** Вес показателя в зависимости от типа расчёта */
const weightOf = (ind: Indicator, calcType: RatingCalcType): number =>
  calcType === 'individual' ? ind.weight || 1 : 1;

/** Вес показателя в рейтинге ЗАТО */
const weightOfZato = (ind: Indicator, calcType: RatingCalcType): number =>
  calcType === 'individual' ? (ind.weightZato ?? ind.weight ?? 1) : 1;

/** Ранжирование: лучшее значение = место 1 (олимпийский ранг RANK) */
export function rankValues(values: { id: string; value: number }[], optimum: 'max' | 'min'): Record<string, number> {
  const sorted = [...values].sort((x, y) => (optimum === 'max' ? y.value - x.value : x.value - y.value));
  const ranks: Record<string, number> = {};
  let prev: number | null = null;
  let prevRank = 0;
  sorted.forEach((item, idx) => {
    if (prev !== null && item.value === prev) {
      ranks[item.id] = prevRank;
    } else {
      ranks[item.id] = idx + 1;
      prevRank = idx + 1;
    }
    prev = item.value;
  });
  return ranks;
}

/** Ранжирование: строгий порядковый номер строки ROW_NUMBER (1, 2, 3, 4, 5...) */
export function rowNumberValues(values: { id: string; value: number }[], optimum: 'max' | 'min'): Record<string, number> {
  const sorted = [...values].sort((x, y) => {
    const diff = optimum === 'max' ? y.value - x.value : x.value - y.value;
    if (diff !== 0) return diff;
    return x.id.localeCompare(y.id);
  });
  const ranks: Record<string, number> = {};
  sorted.forEach((item, idx) => {
    ranks[item.id] = idx + 1;
  });
  return ranks;
}

/** Ранжирование: плотный ранг DENSE_RANK (1, 2, 2, 3, 4...) */
export function denseRankValues(values: { id: string; value: number }[], optimum: 'max' | 'min'): Record<string, number> {
  const sorted = [...values].sort((x, y) => (optimum === 'max' ? y.value - x.value : x.value - y.value));
  const ranks: Record<string, number> = {};
  let prev: number | null = null;
  let currentDenseRank = 0;
  sorted.forEach((item) => {
    if (prev === null || item.value !== prev) {
      currentDenseRank += 1;
    }
    ranks[item.id] = currentDenseRank;
    prev = item.value;
  });
  return ranks;
}

/** Ранжирование: разбиение на N корзин/групп NTILE(n) */
export function ntileValues(values: { id: string; value: number }[], numBuckets: number, optimum: 'max' | 'min'): Record<string, number> {
  if (numBuckets <= 0) numBuckets = 1;
  const sorted = [...values].sort((x, y) => {
    const diff = optimum === 'max' ? y.value - x.value : x.value - y.value;
    if (diff !== 0) return diff;
    return x.id.localeCompare(y.id);
  });
  const total = sorted.length;
  const ranks: Record<string, number> = {};
  if (total === 0) return ranks;

  const baseSize = Math.floor(total / numBuckets);
  const remainder = total % numBuckets;

  let currentIndex = 0;
  for (let bucket = 1; bucket <= numBuckets; bucket++) {
    const size = bucket <= remainder ? baseSize + 1 : baseSize;
    for (let i = 0; i < size && currentIndex < total; i++) {
      ranks[sorted[currentIndex].id] = bucket;
      currentIndex++;
    }
  }
  return ranks;
}

/** Определение функции ранжирования на основе формулы показателя */
export function resolveRankingByFormula(
  formula: string | undefined,
  values: { id: string; value: number }[],
  optimum: 'max' | 'min' = 'max'
): Record<string, number> {
  if (!formula || !formula.trim()) {
    return rankValues(values, optimum);
  }
  const f = formula.trim().toUpperCase();

  // NTILE(n)
  const ntileMatch = f.match(/NTILE\s*\(\s*(\d+)/i);
  if (ntileMatch) {
    const n = parseInt(ntileMatch[1], 10) || 4;
    return ntileValues(values, n, optimum);
  }

  // DENSE_RANK
  if (f.includes('DENSE_RANK')) {
    return denseRankValues(values, optimum);
  }

  // ROW_NUMBER
  if (f.includes('ROW_NUMBER')) {
    return rowNumberValues(values, optimum);
  }

  // Стандартный RANK (олимпийский)
  return rankValues(values, optimum);
}

/** Полный расчёт рейтинга: только ОМСУ без признака ЗАТО */
export function computeRating(state: AppState, mode: 'preview' | 'final', opts: RatingOptions = {}): MunRating[] {
  const { calcType = 'base', period = 0 } = opts;
  const muns = (state.omsus && state.omsus.length > 0 ? state.omsus : MUNICIPALITIES).filter((m) => !m.isZato);
  const inds = state.indicators.filter((i) => !i.isGroup);
  const ranksByInd: Record<string, Record<string, number>> = {};
  inds.forEach((ind) => {
    const vals: { id: string; value: number }[] = [];
    muns.forEach((m) => {
      const { value } = pickValue(state, m.id, ind.id, mode, period);
      if (value !== null) vals.push({ id: m.id, value });
    });
    ranksByInd[ind.id] = resolveRankingByFormula(ind.ratingFormula, vals, ind.optimum);
  });

  const rows: MunRating[] = muns.map((m) => {
    const cells: Record<string, CellData> = {};
    let score = 0;
    let missing = 0;
    inds.forEach((ind) => {
      const { value, approved } = pickValue(state, m.id, ind.id, mode, period);
      const rank = value !== null ? ranksByInd[ind.id][m.id] ?? null : null;
      if (rank !== null) score += rank * weightOf(ind, calcType);
      else missing += 1;
      cells[ind.id] = { value, approved, rank };
    });
    return {
      munId: m.id,
      name: m.name,
      cells,
      score: missing === inds.length ? null : score,
      place: null,
      complete: missing === 0,
      missing,
    };
  });

  // итоговое место
  const withScore = rows.filter((r) => r.score !== null).map((r) => ({ id: r.munId, value: r.score as number }));
  const placeRanks = resolveRankingByFormula(state.finalRatingFormula, withScore, 'min');
  rows.forEach((r) => { r.place = r.score !== null ? placeRanks[r.munId] ?? null : null; });
  return rows;
}

/** Расчёт рейтинга ОМСУ ЗАТО:
 *  - только ОМСУ с isZato = true
 *  - только показатели с zato = true
 *  - формула ratingFormulaZato (из настроек показателя)
 */
export function computeZatoRating(state: AppState, mode: 'preview' | 'final', opts: RatingOptions = {}): MunRating[] {
  const { calcType = 'base', period = 0 } = opts;
  const zatoMuns = (state.omsus && state.omsus.length > 0 ? state.omsus : MUNICIPALITIES).filter((m) => m.isZato);
  const inds = state.indicators.filter((i) => !i.isGroup && i.zato);

  const ranksByInd: Record<string, Record<string, number>> = {};
  inds.forEach((ind) => {
    const vals: { id: string; value: number }[] = [];
    zatoMuns.forEach((m) => {
      const { value } = pickValue(state, m.id, ind.id, mode, period);
      if (value !== null) vals.push({ id: m.id, value });
    });
    ranksByInd[ind.id] = resolveRankingByFormula(ind.ratingFormulaZato || ind.ratingFormula, vals, ind.optimum);
  });

  const rows: MunRating[] = zatoMuns.map((m) => {
    const cells: Record<string, CellData> = {};
    let score = 0;
    let missing = 0;
    inds.forEach((ind) => {
      const { value, approved } = pickValue(state, m.id, ind.id, mode, period);
      const rank = value !== null ? ranksByInd[ind.id][m.id] ?? null : null;
      if (rank !== null) score += rank * weightOfZato(ind, calcType);
      else missing += 1;
      cells[ind.id] = { value, approved, rank };
    });
    return {
      munId: m.id,
      name: m.name,
      cells,
      score: inds.length === 0 ? null : (missing === inds.length ? null : score),
      place: null,
      complete: missing === 0,
      missing,
    };
  });

  const withScore = rows.filter((r) => r.score !== null).map((r) => ({ id: r.munId, value: r.score as number }));
  const placeRanks = resolveRankingByFormula(state.finalRatingFormulaZato, withScore, 'min');
  rows.forEach((r) => { r.place = r.score !== null ? placeRanks[r.munId] ?? null : null; });
  return rows;
}

/** Рейтинг по направлению */
export function computeDirectionRatings(state: AppState, rows: MunRating[], opts: RatingOptions = {}): Record<string, Record<string, DirectionRating>> {
  const { calcType = 'base' } = opts;
  const result: Record<string, Record<string, DirectionRating>> = {};
  state.directions.forEach((d) => {
    const inds = state.indicators.filter((i) => i.directionId === d.id && !i.isGroup);
    const scores = rows.map((r) => {
      let sum = 0;
      let cnt = 0;
      inds.forEach((ind) => {
        const cell = r.cells[ind.id];
        if (cell?.rank !== null && cell?.rank !== undefined) { sum += cell.rank * weightOf(ind, calcType); cnt += 1; }
      });
      return { munId: r.munId, score: cnt > 0 ? sum : null };
    });
    const placeRanks = rankValues(
      scores.filter((s) => s.score !== null).map((s) => ({ id: s.munId, value: s.score as number })),
      'min',
    );
    result[d.id] = {};
    scores.forEach((s) => {
      result[d.id][s.munId] = {
        directionId: d.id,
        name: d.name,
        score: s.score,
        place: s.score !== null ? placeRanks[s.munId] ?? null : null,
      };
    });
  });
  return result;
}

export interface ColorZones {
  green?: string;
  yellow?: string;
  red?: string;
}

/** Цвет ячейки по месту: зелёный (лучший) -> жёлтый -> красный (худший) с учётом ручной настройки зон показателя */
export function rankColor(rank: number | null, maxRank: number, zones?: ColorZones): string {
  if (rank === null || maxRank <= 1) return '#f3f4f6';

  if (zones && (zones.green || zones.yellow || zones.red)) {
    const inRange = (val: number, expr?: string): boolean => {
      if (!expr || !expr.trim()) return false;
      const t = expr.trim();
      const rangeMatch = t.match(/^(\d+(?:\.\d+)?)\s*(?:-|–|—|\.\.)\s*(\d+(?:\.\d+)?)$/);
      if (rangeMatch) {
        const min = parseFloat(rangeMatch[1]);
        const max = parseFloat(rangeMatch[2]);
        return val >= min && val <= max;
      }
      const lteMatch = t.match(/^<=\s*(\d+(?:\.\d+)?)$/);
      if (lteMatch) return val <= parseFloat(lteMatch[1]);
      const ltMatch = t.match(/^<\s*(\d+(?:\.\d+)?)$/);
      if (ltMatch) return val < parseFloat(ltMatch[1]);
      const gteMatch = t.match(/^>=\s*(\d+(?:\.\d+)?)$/);
      if (gteMatch) return val >= parseFloat(gteMatch[1]);
      const gtMatch = t.match(/^>\s*(\d+(?:\.\d+)?)$/);
      if (gtMatch) return val > parseFloat(gtMatch[1]);
      const num = parseFloat(t);
      if (!isNaN(num)) return val <= num;
      return false;
    };

    if (inRange(rank, zones.green)) return '#b7e4a8';
    if (inRange(rank, zones.yellow)) return '#fff2a0';
    if (inRange(rank, zones.red)) return '#ffb3a7';
  }

  const t = (rank - 1) / (maxRank - 1); // 0 = лучший
  if (t < 0.34) return '#b7e4a8';
  if (t < 0.67) return '#fff2a0';
  return '#ffb3a7';
}

/** Статистика согласования для дашборда */
export function approvalStats(state: AppState) {
  let total = 0, approved = 0, pending = 0, returned = 0, draft = 0, empty = 0;
  Object.values(state.omsuValues).forEach((perMun) => {
    state.indicators.filter((i) => !i.isGroup).forEach((ind) => {
      const v = perMun[ind.id];
      total += 1;
      if (!v || v.status === 'not_filled') empty += 1;
      else if (v.status === 'approved') approved += 1;
      else if (v.status === 'pending_cio') pending += 1;
      else if (v.status === 'returned') returned += 1;
      else draft += 1;
    });
  });
  return { total, approved, pending, returned, draft, empty };
}

export function allApproved(state: AppState): boolean {
  const s = approvalStats(state);
  return s.approved === s.total;
}

export function fmt(v: CellValue | undefined, digits = 2): string {
  if (v === null || v === undefined) return '—';
  if (v === '-' || v === '—') return '—';
  if (v === '...') return '...';
  if (typeof v === 'number') {
    return v.toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: digits });
  }
  return String(v);
}
