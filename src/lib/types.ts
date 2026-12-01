// ===== Доменные типы прототипа КФ «Рейтинг ОМСУ» =====

export type RoleId = 'admin' | 'mef' | 'cio' | 'omsu';

export interface Role {
  id: RoleId;
  name: string;
  org: string;
  description: string;
}

/** Статус значения показателя ОМСУ */
export type OmsuStatus =
  | 'not_filled'   // не заполнен
  | 'draft'        // черновик (заполнен, не подписан)
  | 'pending_cio'  // подписан ЭЦП, на согласовании у ЦИО
  | 'approved'     // согласован ЦИО (изменение заблокировано)
  | 'returned';    // возвращён ЦИО на доработку

/** Статус собственного показателя ЦИО */
export type CioStatus =
  | 'not_filled'
  | 'draft'
  | 'pending_mef'  // подписан ЭЦП, на согласовании у МЭФ
  | 'approved'     // согласован МЭФ
  | 'returned';

/** Статус значения МЭФ */
export type MefStatus =
  | 'not_filled'
  | 'draft'
  | 'sent'
  | 'approved';

export interface Direction {
  id: string;
  name: string;
  cioIds: string[];
  actualFrom: string;
  actualTo?: string | null;
}

export interface Cio {
  id: string;
  name: string;
  short: string;
  isActive?: boolean;
}

export interface Municipality {
  id: string;
  name: string;
  isActive?: boolean;
  isZato?: boolean; // ЗАТО (закрытое административно-территориальное образование)
}

export interface Unit {
  id: string;
  name: string;
  isActive?: boolean;
}

export interface Indicator {
  id: string;
  num: string;           // иерархический номер, напр. "1.1.12.3"
  name: string;
  directionId: string;
  cioId: string;         // отраслевой ЦИО, к которому привязан показатель
  unit: string;
  optimum: 'max' | 'min'; // что лучше: больше или меньше
  weight: number;
  weightZato?: number;   // вес в рейтинге ЗАТО
  order?: number;        // порядковый номер внутри группы
  formula?: string;        // формула базового прогноза
  consCoeff?: string;     // коэффициент консервативного прогноза
  formulaReport?: string;
  formulaEstimate?: string;
  level: number;          // уровень в иерархии: 1 — верхний, 2+ — вложенные (по отступу в файле показателей)
  parentId: string | null;
  isGroup?: boolean;      // строка-группа (без единицы измерения): не заполняется и не участвует в рейтинге
  actualFrom: string;
  actualTo?: string | null;
  // ── Параметры рейтинга ─────────────────────────────────────────────
  closed?: boolean;            // закрыт от ввода и согласования
  zato?: boolean;              // показатель для ОМСУ-ЗАТО (виден только ОМСУ с ЗАТО=1)
  closedForOmsuIds?: string[]; // ОМСУ, которым закрыт ввод показателя (ячейки заблокированы)
  calcException?: string;      // исключения расчёта: доп. правило присвоения баллов или мест
  isReference?: boolean;       // Справочно
  hasRatingParams?: boolean;   // Параметры рейтинга включены
  ratingValueFormula?: string; // Формула значения рейтинга
  ratingFormula?: string;      // Формула места по значению рейтинга (ранее Формула рейтинга)
  ratingFormulaZato?: string;  // Формула места по значению рейтинга ЗАТО (ранее Формула рейтинга ЗАТО)
  // Цветовая настройка показателей рейтинга по зонам (единая для всех рейтингов):
  colorZoneGreen?: string;     // Зеленая зона (ручной ввод)
  colorZoneYellow?: string;    // Желтая зона (ручной ввод)
  colorZoneRed?: string;       // Красная зона (ручной ввод)
}

/** Заполняемый показатель (не группа) */
export const isFillable = (i: Indicator): boolean => !i.isGroup;
/** Проверка, является ли строка формулы действующей расчетной формулой */
export function isCalculationFormula(formula?: string | null): boolean {
  if (!formula) return false;
  const f = formula.trim();
  if (f === '' || f === '—' || f === '-' || f === 'X') return false;
  return true;
}

/** Получение действующей формулы для конкретного поля показателя */
export function getFormulaForField(ind: Indicator | undefined | null, fieldKey: string): string | null {
  if (!ind) return null;
  // Отчётные годы (2023, 2024, 2025)
  if (fieldKey === 'v2023' || fieldKey === 'v2024' || fieldKey === 'v2025') {
    if (isCalculationFormula(ind.formulaReport)) return ind.formulaReport!.trim();
    return null;
  }
  // Оценочный год (2026)
  if (fieldKey === 'v2026') {
    if (isCalculationFormula(ind.formulaEstimate)) return ind.formulaEstimate!.trim();
    if (isCalculationFormula(ind.formula) && (ind.formula!.includes('/') || ind.formula!.includes('*') || ind.formula!.includes('+') || ind.formula!.includes('-'))) {
      return ind.formula!.trim();
    }
    return null;
  }
  // Прогнозные годы (2027, 2028, 2029)
  if (fieldKey.startsWith('cons') || fieldKey.startsWith('base')) {
    if (isCalculationFormula(ind.formula)) return ind.formula!.trim();
    return null;
  }
  return null;
}


/** Набор заполняемых полей показателя: отчёт 2023–2025, оценка 2026, прогнозы 2027–2029 (2 варианта) */
export const VALUE_FIELDS = [
  { key: 'v2023', group: 'y2023', label: 'Отчёт', _bg: 'report' },
  { key: 'v2024', group: 'y2024', label: 'Отчёт', _bg: 'report' },
  { key: 'v2025', group: 'y2025', label: 'Отчёт', _bg: 'report' },
  { key: 'v2026', group: 'y2026', label: 'Оценка', _bg: 'estimate' },
  { key: 'cons2027', group: 'y2027', label: 'Прогноз вариант 1 (консервативный)', _bg: 'y2027' },
  { key: 'base2027', group: 'y2027', label: 'Прогноз вариант 2 (базовый)', _bg: 'y2027' },
  { key: 'cons2028', group: 'y2028', label: 'Прогноз вариант 1 (консервативный)', _bg: 'y2028' },
  { key: 'base2028', group: 'y2028', label: 'Прогноз вариант 2 (базовый)', _bg: 'y2028' },
  { key: 'cons2029', group: 'y2029', label: 'Прогноз вариант 1 (консервативный)', _bg: 'y2029' },
  { key: 'base2029', group: 'y2029', label: 'Прогноз вариант 2 (базовый)', _bg: 'y2029' },
] as const;

export type ValueFieldKey = (typeof VALUE_FIELDS)[number]['key'];

/** Группы верхнего уровня шапки таблицы значений */
export const VALUE_GROUPS = [
  { key: 'y2023', label: '2023', span: 1, _bg: 'report' },
  { key: 'y2024', label: '2024', span: 1, _bg: 'report' },
  { key: 'y2025', label: '2025', span: 1, _bg: 'report' },
  { key: 'y2026', label: '2026', span: 1, _bg: 'estimate' },
  { key: 'y2027', label: '2027', span: 2, _bg: 'y2027' },
  { key: 'y2028', label: '2028', span: 2, _bg: 'y2028' },
  { key: 'y2029', label: '2029', span: 2, _bg: 'y2029' },
] as const;

/** Пустой набор значений показателя */
export function emptyValueFields(): Record<ValueFieldKey, null> {
  return {
    v2023: null, v2024: null, v2025: null, v2026: null,
    cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null,
  };
}

/**
 * Специальные строковые значения ячеек:
 * '-' или '—' — Прочерк: явление отсутствует (нет значения)
 * '...' или '…' — Троеточие: сведения отсутствуют (нет статистики для показателя)
 * В формулах оба значения учитываются как пустые (null).
 */
export type CellSpecialValue = '-' | '—' | '...';
export type CellValue = number | CellSpecialValue | null;

/** Является ли значение числовым */
export function isNumericValue(v: any): v is number {
  return typeof v === 'number' && !isNaN(v);
}

/** Является ли значение специальным (прочерк или троеточие) */
export function isSpecialCellValue(v: any): v is CellSpecialValue {
  return v === '-' || v === '—' || v === '...' || v === '…';
}

/** Проверка, считается ли значение пустым для формул и расчетов */
export function isCellEmptyForFormula(v: any): boolean {
  return v === null || v === undefined || v === '' || v === '-' || v === '—' || v === '...' || v === '…';
}

/** Парсинг пользовательского ввода в ячейку */
export function parseCellValue(input: string): CellValue {
  let trimmed = input.trim();
  if (trimmed === '') return null;
  // Прочерк: явление отсутствует (нет значения)
  if (trimmed === '-' || trimmed === '—' || trimmed === '–' || trimmed.toLowerCase() === 'прочерк') {
    return '-';
  }
  // Троеточие: сведения отсутствуют (нет статистики для показателя)
  if (trimmed === '...' || trimmed === '…' || trimmed === '..' || trimmed.toLowerCase() === 'троеточие') {
    return '...';
  }
  // Поддержка дефиса/минуса для отрицательных чисел
  trimmed = trimmed.replace(/[—–]/g, '-');
  // Поддержка запятой в качестве десятичного разделителя
  const normalized = trimmed.replace(',', '.');
  const num = Number(normalized);
  if (!isNaN(num)) {
    return num;
  }
  if (trimmed === '-') return '-';
  if (trimmed === '.') return '...';
  return null;
}

/** Форматирование значения для отображения в поле ввода */
export function formatCellValueForInput(v: CellValue | undefined): string {
  if (v === null || v === undefined) return '';
  if (v === '-' || v === '—') return '—';
  if (v === '...') return '...';
  return String(v);
}

/** Описание значения ячейки для подсказок (тултипов) */
export function getCellValueDescription(v: CellValue | undefined): string | null {
  if (v === '-' || v === '—') return 'Прочерк (нет значения)';
  if (v === '...') return 'Троеточие (нет статистики для показателя)';
  return null;
}

/** Значения показателя по годам/вариантам */
export interface IndicatorValues {
  v2023: CellValue;    // отчёт 2023
  v2024: CellValue;    // отчёт 2024
  v2025: CellValue;    // отчёт 2025
  v2026: CellValue;    // оценка 2026 (рейтинговый год)
  cons2027: CellValue; // 2027, вариант 1 (консервативный)
  base2027: CellValue; // 2027, вариант 2 (базовый)
  cons2028: CellValue; // 2028, вариант 1 (консервативный)
  base2028: CellValue; // 2028, вариант 2 (базовый)
  cons2029: CellValue; // 2029, вариант 1 (консервативный)
  base2029: CellValue; // 2029, вариант 2 (базовый)
}

export interface OmsuValue extends IndicatorValues {
  status: OmsuStatus;
  updatedAt: string | null;
  comment?: string;      // комментарий при возврате
  signedBy?: string;
  note?: string;         // Примечание ОМСУ
  lockedByMef?: boolean; // заблокировано МЭФ при предсборе
  lockedFields?: Partial<Record<ValueFieldKey, boolean>>; // заблокированные МЭФ поля
  hardLockedFields?: Partial<Record<ValueFieldKey, boolean>>; // утверждено МЭФ (нельзя отклонить из отчёта)
}

export interface SysUser {
  id: string;
  login: string;
  lastName: string;
  firstName: string;
  middleName?: string;
  email: string;
  position: string;
  phone?: string;
  telegram?: string;
  birthDate?: string;
  city?: string;
  organization?: string;
  department?: string;
  isLocked: boolean;
  roleId?: RoleId;
  perms?: {
    isCio: boolean;
    isOmsu: boolean;
    isMef: boolean;
    isAdmin: boolean;
    cioIds: string[];
    cioBlocks: string[];
    omsuId: string;
    modules?: string[];
  };
}

export interface CioValue extends IndicatorValues {
  status: CioStatus;
  updatedAt: string | null;
  comment?: string;
  signedBy?: string;
  note?: string;         // Примечание ЦИО (Ведомственные данные)
  lockedByMef?: boolean; // заблокировано МЭФ
  lockedFields?: Partial<Record<ValueFieldKey, boolean>>; // заблокированные МЭФ поля
  hardLockedFields?: Partial<Record<ValueFieldKey, boolean>>; // утверждено МЭФ (нельзя отклонить из отчёта)
}

export interface MefValue extends IndicatorValues {
  status: MefStatus;
  updatedAt: string | null;
  signedBy?: string;
  note?: string;         // Примечание МЭФ
}

export type CampaignStatus = 'draft' | 'scheduled' | 'collecting' | 'completed';

export type ColumnSource = 'omsu' | 'cio' | 'mef';

/** Конфигурация поштучной видимости колонок в рабочих местах и суперадминов */
export interface WorkspaceColumnConfig {
  /** Выбранные колонки для Рабочего места ОМСУ (например, ['omsu']) */
  omsuVisibleCols?: ColumnSource[];
  /** Выбранные колонки для Рабочего места ЦИО (например, ['omsu', 'cio']) */
  cioVisibleCols?: ColumnSource[];
  /** Выбранные колонки для Рабочего места МЭФ (например, ['cio', 'mef']) */
  mefVisibleCols?: ColumnSource[];
  /** Роли с признаком суперадмина / супервайзера (право вписывать и согласовывать/утверждать за всех) */
  superAdmins?: ('omsu' | 'cio' | 'mef')[];
}

export interface BlockSettings {
  approvers: ('omsu' | 'cio' | 'mef')[];
  reportingPeriods: string[];
  estimatedPeriods: string[];
  forecastPeriods: string[];
  hasNote: boolean;
  periodType?: 'year' | 'quarter';
  hasConservativeForecast?: boolean;
  columnConfig?: WorkspaceColumnConfig;
}

// ===== Пояснительная записка (ПЗ) — подраздел «Муниципальный прогноз» =====

/** ПЗ: столбец данных, заполняемых ОМСУ (напр. «Отчёт», «Оценка», «Прогноз») */
export interface NoteColumn {
  id: string;
  name: string;
}

/** ПЗ: строка шаблона показателя: наименование + ячейки для ввода ОМСУ (по умолчанию 1) */
export interface NoteRow {
  id: string;
  name: string;
  cellCount?: number; // кол-во ячеек строки (по умолчанию 1); ячейки равномерно занимают данные столбцы
}

/** ПЗ: шаблон показателя пояснительной записки (привязан к показателю общего дерева) */
export interface NoteTemplate {
  id: string;
  indicatorId: string;   // показатель из общего дерева «Настройка показателей»
  sectionId: string;     // раздел (direction)
  columns: NoteColumn[]; // столбцы данных (подшапка со столбцами всегда видна в документе)
  rows: NoteRow[];       // строки блока под строкой показателя
  label?: string;        // отображаемое наименование в документе (перекрывает имя показателя)
  isActive?: boolean;
}

/** ПЗ: статус данных ОМСУ по шаблону (выводится из статусов ячеек и флажков утверждения) */
export type NoteStatus =
  | 'not_filled'   // не заполнен
  | 'draft'        // черновик (есть ячейки, не отправленные на согласование)
  | 'pending_cio'  // есть ячейки на согласовании у ЦИО
  | 'agreed'       // согласовано ЦИО («Согласовано» в комментарии)
  | 'omsu_approved'// утверждено ОМСУ (зелёные флажки)
  | 'approved'     // утверждено ЦИО/МЭФ (синие флажки)
  | 'returned';    // есть ячейки с замечаниями ЦИО

/** ПЗ: статус отдельной ячейки шаблона (поячеечная отправка и согласование) */
export type NoteCellStatus =
  | 'draft'        // заполнена, не отправлена на согласование
  | 'pending_cio'  // на согласовании у ЦИО
  | 'agreed'       // согласована ЦИО (в комментарии «Согласовано»)
  | 'approved'     // для совместимости / утверждено
  | 'returned';    // замечания ЦИО

/** ПЗ: данные ОМСУ по шаблону (значения, статусы ячеек, флажки утверждения ОМСУ и ЦИО) */
export interface NoteOmsuData {
  cells: Record<string, string>;               // key: `${rowId}:${subIdx}:${colIdx}`
  cellStatus: Record<string, NoteCellStatus>;  // key -> статус ячейки (отсутствует = не заполнена)
  cellComments: Record<string, string>;        // key -> комментарий ЦИО («Согласовано» или замечания)
  omsuApproved?: Record<string, boolean>;      // key -> Зелёный флажок (утверждение ОМСУ)
  cioApproved?: Record<string, boolean>;       // key -> Синий флажок (утверждение ЦИО/МЭФ)
  status: NoteStatus;
  updatedAt: string | null;
  signedBy?: string;
}

/** ПЗ: данные ЦИО по шаблону и территории (статус согласования) */
export interface NoteCioData {
  status: 'none' | 'approved' | 'returned';
  updatedAt: string | null;
}

/** ПЗ: кампания сбора пояснительной записки */
export interface NoteCampaign {
  status: 'draft' | 'collecting' | 'completed';
  period: string;         // период сбора
  startDate: string;      // дата запуска сбора (datetime)
  deadline: string;       // дата окончания сбора (datetime)
  deadlineOmsu: string;   // срок заполнения ОМСУ
  deadlineCio: string;    // срок согласования ЦИО
  launchedAt: string | null;
}

export interface CollectionPeriodOption {
  id: string;
  name: string;
  year: number;
  quarter?: number;
  isCurrent?: boolean;
}

/** ПЗ: ключ ячейки шаблона */
export const noteCellKey = (rowId: string, subIdx: number, colIdx: number) =>
  `${rowId}:${subIdx}:${colIdx}`;

/** ПЗ: проверка заполненности ячейки */
export const isNoteCellFilled = (v: string | undefined): boolean =>
  !!v && v.trim() !== '' && v.trim() !== '—';

/** ПЗ: вывод статуса шаблона из статусов ячеек и флажков утверждения */
export function deriveNoteStatus(
  cellStatus: Record<string, NoteCellStatus>,
  omsuApproved: Record<string, boolean> = {},
  cioApproved: Record<string, boolean> = {},
): NoteStatus {
  const sts = Object.values(cellStatus);
  if (sts.length === 0) return 'not_filled';
  if (sts.includes('returned')) return 'returned';
  const keys = Object.keys(cellStatus);
  if (keys.length > 0 && keys.every((k) => cioApproved[k])) return 'approved';
  if (keys.length > 0 && keys.every((k) => omsuApproved[k])) return 'omsu_approved';
  if (sts.every((s) => s === 'agreed' || s === 'approved')) return 'agreed';
  if (sts.includes('pending_cio')) return 'pending_cio';
  return 'draft';
}

/** ПЗ: отображаемое наименование шаблона в документе (label или имя показателя без префикса «Справочно:») */
export function noteTemplateName(t: NoteTemplate, indById: Map<string, Indicator>): string {
  if (t.label && t.label.trim()) return t.label;
  const ind = indById.get(t.indicatorId);
  if (!ind) return t.id;
  return ind.name.replace(/^Справочно:\s*/, '');
}

/** ПЗ: эффективное кол-во ячеек строки (по умолчанию — по одной на каждый столбец; не более числа столбцов) */
export function noteRowCellCount(t: NoteTemplate, r: NoteRow): number {
  const m = t.columns.length;
  return Math.max(1, Math.min(r.cellCount ?? m, Math.max(1, m)));
}

/** ПЗ: colSpan каждой ячейки строки (ячейки равномерно занимают все данные столбцы) */
export function noteRowCellSpans(t: NoteTemplate, r: NoteRow): number[] {
  const m = t.columns.length;
  if (m === 0) return [];
  const n = noteRowCellCount(t, r);
  const base = Math.floor(m / n);
  const rem = m % n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

/** ПЗ: список всех ключей ячеек шаблона (строка показателя — только подшапка столбцов, ячеек нет) */
export function noteTemplateCellKeys(t: NoteTemplate): string[] {
  const keys: string[] = [];
  t.rows.forEach((r) => {
    const n = noteRowCellCount(t, r);
    for (let i = 0; i < n; i++) keys.push(noteCellKey(r.id, 0, i));
  });
  return keys;
}



export interface Campaign {
  module: string;
  name: string;
  period: string;
  status: CampaignStatus;
  startDate: string | null;   // дата запуска сбора
  deadlineOmsu: string;       // срок заполнения ОМСУ
  deadlineCio: string;        // срок согласования ЦИО
  deadlineMef: string;        // срок согласования МЭФ
  launchedAt: string | null;
  endedAt?: string | null;
  sliceName?: string;         // наименование среза, напр. "Срез №5 с 19.11.2026"
  stoppedBy?: 'manual' | 'scheduler' | null;
  precollectLaunchedAt?: string | null;
}

export interface CollectionHistoryItem {
  id: string;
  name: string;
  slice: string;
  launchedAt: string;
  endedAt: string;
  status: string;
  initiator: string;
}

export interface NotificationItem {
  id: number;
  at: string;
  text: string;
  forRoles: RoleId[];
}

export interface HistoryItem {
  at: string;
  actor: string;
  action: string;
}

export interface AppState {
  campaign: Campaign;
  indicators: Indicator[];
  directions: Direction[];
  cios: Cio[];
  omsus: Municipality[];
  units: Unit[];
  blockSettings: Record<string, BlockSettings>; // module_block -> BlockSettings
  omsuValues: Record<string, Record<string, OmsuValue>>;  // данные ЦИО (инд -> цио)
  cioValues: Record<string, Record<string, CioValue>>;
  // данные МЭФ (инд -> цио)
  mefValues: Record<string, Record<string, MefValue>>;
  // данные ЦИО в разрезе ОМСУ (цио -> инд -> омсу)
  cioTerritoryValues: Record<string, Record<string, Record<string, CioValue>>>;
  // данные МЭФ в разрезе ОМСУ (цио -> инд -> омсу)
  mefTerritoryValues: Record<string, Record<string, Record<string, MefValue>>>; // cioId -> indId -> omsuId -> value
  history: HistoryItem[];
  collectionHistory: CollectionHistoryItem[];
  notifications: NotificationItem[];
  ratingMode: 'preview' | 'final';
  finalPublished: boolean;
  finalRatingFormula?: string;
  finalRatingFormulaZato?: string;
  // ── Пояснительная записка (ПЗ) ──────────────────────────────────────
  noteTemplates: NoteTemplate[];
  noteOmsuValues: Record<string, Record<string, NoteOmsuData>>; // munId -> templateId -> data
  noteCioValues: Record<string, Record<string, NoteCioData>>;   // templateId -> munId -> data
  noteCampaign: NoteCampaign;
}
