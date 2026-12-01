import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { VALUE_FIELDS, emptyValueFields, deriveNoteStatus, isNoteCellFilled } from './types';
import type { AppState, Indicator, Direction, RoleId, ValueFieldKey, NoteTemplate, NoteOmsuData, NoteCellStatus, CellValue } from './types';
import { buildInitialState } from './data';
import { isDescendant, isIndActive, renumberAll, subtreeIds } from './indTree';

/** Заполнено ли хотя бы одно поле значения */
function hasAnyValue(v: Record<ValueFieldKey, CellValue>): boolean {
  return VALUE_FIELDS.some((f) => v[f.key] !== null);
}

const r2 = (v: number) => Math.round(v * 100) / 100;
function calcForecasts(v2026: CellValue) {
  if (typeof v2026 !== 'number' || isNaN(v2026)) {
    return {
      cons2027: null,
      base2027: null,
      cons2028: null,
      base2028: null,
      cons2029: null,
      base2029: null,
    };
  }
  return {
    cons2027: r2(v2026 * 1.0),
    base2027: r2(v2026 * 1.02),
    cons2028: r2(v2026 * 1.01),
    base2028: r2(v2026 * 1.04),
    cons2029: r2(v2026 * 1.02),
    base2029: r2(v2026 * 1.06),
  };
}

export type Action =
  | { type: 'OMSU_SET_VALUE'; munId: string; indId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'OMSU_SIGN_SEND'; munId: string; indId: string; actor: string }
  | { type: 'OMSU_RECALL'; munId: string; indId: string; actor: string }
  | { type: 'CIO_APPROVE'; munId: string; indId: string; actor: string }
  | { type: 'CIO_RETURN'; munId: string; indId: string; actor: string; comment: string }
  | { type: 'CIO_SET_OWN'; cioIndId: string; cioId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'CIO_SIGN_OWN'; cioIndId: string; cioId: string; actor: string }
  | { type: 'CIO_RECALL_OWN'; cioIndId: string; cioId: string; actor: string }
  | { type: 'MEF_SET_OWN'; cioIndId: string; cioId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'MEF_SEND_OWN'; cioIndId: string; cioId: string }
  | { type: 'MEF_RECALL_OWN'; cioIndId: string; cioId: string }
  | { type: 'MEF_TERR_SET_VALUE'; cioId: string; indId: string; munId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'MEF_TERR_SEND_OWN'; cioId: string; indId: string; munId: string }
  | { type: 'MEF_TERR_RECALL_OWN'; cioId: string; indId: string; munId: string }
  | { type: 'MEF_APPROVE'; cioIndId: string; cioId: string; actor: string }
  | { type: 'MEF_RETURN'; cioIndId: string; cioId: string; actor: string; comment: string }
  | { type: 'MEF_TERR_APPROVE'; cioId: string; indId: string; munId: string; actor: string }
  | { type: 'MEF_TERR_RETURN'; cioId: string; indId: string; munId: string; actor: string; comment: string }
  | { type: 'MEF_SET_OMSU_VALUE'; munId: string; indId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'MEF_UNLOCK_OMSU_VALUE'; munId: string; indId: string; field?: ValueFieldKey }
  | { type: 'MEF_SET_CIO_TERR_VALUE'; cioId: string; indId: string; munId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'MEF_UNLOCK_CIO_TERR_VALUE'; cioId: string; indId: string; munId: string; field?: ValueFieldKey }
  | { type: 'MEF_SET_CIO_OWN_VALUE'; cioIndId: string; cioId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'MEF_UNLOCK_CIO_OWN_VALUE'; cioIndId: string; cioId: string; field?: ValueFieldKey }
  | { type: 'CAMPAIGN_SCHEDULE'; startDate: string; deadlineOmsu: string; deadlineCio: string; deadlineMef: string; period?: string }
  | {
    type: 'MASS_INDICATOR_LOCK';
    source: 'omsu' | 'cio';
    indId: string;
    fieldKeys: ValueFieldKey[];
    munId?: string;
    cioId?: string;
    action: 'hard_approve' | 'approve' | 'cancel';
    actor: string;
  }
  | { type: 'CAMPAIGN_LAUNCH'; launchedBy?: 'manual' | 'scheduler' }
  | { type: 'CAMPAIGN_STOP'; stoppedBy?: 'manual' | 'scheduler' }
  | { type: 'CAMPAIGN_UPDATE_CURRENT'; name: string; startDate: string | null; deadlineMef: string }
  | { type: 'CAMPAIGN_CREATE_NEW'; name: string; startDate: string | null; deadlineMef: string; sliceName?: string }
  | { type: 'CAMPAIGN_DELETE_CURRENT' }
  | { type: 'SET_RATING_MODE'; mode: 'preview' | 'final' }
  | { type: 'SET_FINAL_RATING_FORMULA'; formula: string }
  | { type: 'SET_FINAL_RATING_FORMULA_ZATO'; formula: string }
  | { type: 'PUBLISH_FINAL' }
  | { type: 'UNPUBLISH_FINAL' }
  | { type: 'ADD_INDICATOR'; indicator: Indicator; afterId?: string }
  | { type: 'UPDATE_INDICATOR'; indicator: Indicator }
  | { type: 'MOVE_INDICATOR'; id: string; newParentId: string | null; index: number }
  | { type: 'ADD_DIRECTION'; direction: Direction }
  | { type: 'UPDATE_DIRECTION'; direction: Direction }
  | { type: 'NOTIFY'; text: string; forRoles: RoleId[] }
  | { type: 'SET_MODULE'; module: string }
  | { type: 'ADD_DICT_ITEM'; dict: 'cios' | 'omsus' | 'units'; item: any }
  | { type: 'UPDATE_DICT_ITEM'; dict: 'cios' | 'omsus' | 'units'; item: any }
  | { type: 'TOGGLE_DICT_ITEM'; dict: 'cios' | 'omsus' | 'units'; id: string }
  | { type: 'UPDATE_BLOCK_SETTINGS'; block: string; approvers: ('omsu' | 'cio' | 'mef')[]; reportingPeriods: string[]; estimatedPeriods: string[]; forecastPeriods: string[]; hasNote: boolean; periodType?: 'year' | 'quarter'; hasConservativeForecast?: boolean; columnConfig?: import('./types').WorkspaceColumnConfig; }
  | { type: 'CIO_TERR_SET_VALUE'; cioId: string; indId: string; munId: string; field: ValueFieldKey; value: CellValue }
  | { type: 'CIO_TERR_SIGN'; cioId: string; indId: string; munId: string; actor: string }
  | { type: 'CIO_TERR_RECALL'; cioId: string; indId: string; munId: string; actor: string }
  | { type: 'SET_INDICATOR_NOTE'; indId: string; munId?: string; cioId?: string; target: 'omsu' | 'cio' | 'mef'; note: string }
  // ── Пояснительная записка (ПЗ) ──────────────────────────────────────
  | { type: 'NOTE_ADD_TEMPLATE'; template: NoteTemplate }
  | { type: 'NOTE_UPDATE_TEMPLATE'; template: NoteTemplate }
  | { type: 'NOTE_TOGGLE_TEMPLATE'; id: string }
  | { type: 'NOTE_SET_CELL'; munId: string; templateId: string; cellKey: string; value: string }
  | { type: 'NOTE_SIGN_SEND'; munId: string; templateId: string; cellKeys: string[]; actor: string }
  | { type: 'NOTE_RECALL'; munId: string; templateId: string; cellKeys: string[]; actor: string }
  | { type: 'NOTE_CIO_AGREE'; templateId: string; munId: string; cellKeys: string[]; actor: string; comment?: string }
  | { type: 'NOTE_CIO_APPROVE'; templateId: string; munId: string; cellKey?: string; cellKeys?: string[]; actor: string; comment?: string }
  | { type: 'NOTE_OMSU_APPROVE'; templateId: string; munId: string; cellKeys: string[]; actor: string }
  | { type: 'NOTE_CIO_APPROVE_FLAGS'; templateId: string; munId: string; cellKeys: string[]; actor: string }
  | { type: 'NOTE_CIO_RETURN'; templateId: string; munId: string; cellKey: string; actor: string; comment: string }
  | { type: 'NOTE_CIO_REVOKE'; templateId: string; munId: string; cellKey?: string; cellKeys?: string[]; actor: string; target?: 'cio' | 'all' }
  | { type: 'NOTE_CIO_UNDO_RETURN'; templateId: string; munId: string; cellKey: string; actor: string }
  | { type: 'NOTE_CAMPAIGN_SCHEDULE'; startDate: string; deadline: string; period?: string }
  | { type: 'NOTE_CAMPAIGN_LAUNCH' }
  | { type: 'NOTE_CAMPAIGN_STOP' };

function now(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

let notifId = 100;

function saveZatoOverrides(indicators: Indicator[]) {
  try {
    if (typeof localStorage !== 'undefined') {
      const zatoMap: Record<string, boolean> = {};
      indicators.forEach((i) => {
        if (i.zato !== undefined) {
          zatoMap[i.id] = !!i.zato;
        }
      });
      localStorage.setItem('prognoz_mef_zato_indicators', JSON.stringify(zatoMap));
    }
  } catch (e) {
    // ignore
  }
}

function saveOmsuZatoOverrides(omsus: any[]) {
  try {
    if (typeof localStorage !== 'undefined') {
      const omsuZatoMap: Record<string, boolean> = {};
      omsus.forEach((m) => {
        if (m.isZato !== undefined) {
          omsuZatoMap[m.id] = !!m.isZato;
        }
      });
      localStorage.setItem('prognoz_mef_omsus_zato', JSON.stringify(omsuZatoMap));
    }
  } catch (e) {
    // ignore
  }
}

function reducer(state: AppState, a: Action): AppState {
  switch (a.type) {
    case 'OMSU_SET_VALUE': {
      const cur = state.omsuValues[a.munId][a.indId];
      if (cur.hardLockedFields?.[a.field] || cur.status === 'approved' || cur.status === 'pending_cio' || cur.lockedFields?.[a.field]) return state;
      const next = { ...cur, [a.field]: a.value, updatedAt: now(), comment: undefined };

      if (a.field === 'v2026') {
        if (typeof a.value === 'number') {
          const calc = calcForecasts(a.value);
          if (cur.lockedFields) {
            Object.keys(calc).forEach((k) => {
              if ((cur.lockedFields as any)?.[k]) delete (calc as any)[k];
            });
          }
          Object.assign(next, calc);
        } else {
          const toClear: any = { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null };
          if (cur.lockedFields) {
            Object.keys(toClear).forEach((k) => {
              if ((cur.lockedFields as any)?.[k]) delete toClear[k];
            });
          }
          Object.assign(next, toClear);
        }
      }

      next.status = hasAnyValue(next) ? 'draft' : 'not_filled';
      return {
        ...state,
        omsuValues: {
          ...state.omsuValues,
          [a.munId]: {
            ...state.omsuValues[a.munId],
            [a.indId]: next,
          },
        },
      };
    }
    case 'OMSU_SIGN_SEND': {
      const cur = state.omsuValues[a.munId][a.indId];
      if (cur.v2026 === null) return state;
      if (cur.status !== 'draft' && cur.status !== 'returned') return state;
      return {
        ...state,
        omsuValues: {
          ...state.omsuValues,
          [a.munId]: {
            ...state.omsuValues[a.munId],
            [a.indId]: { ...cur, status: 'pending_cio', updatedAt: now(), signedBy: a.actor, comment: undefined },
          },
        },
        history: [...state.history, { at: now(), actor: `ОМСУ (${a.actor})`, action: `Показатель подписан ЭЦП и направлен на согласование отраслевому ЦИО` }],
      };
    }
    case 'OMSU_RECALL': {
      const cur = state.omsuValues[a.munId][a.indId];
      if (cur.status !== 'pending_cio') return state;
      return {
        ...state,
        omsuValues: {
          ...state.omsuValues,
          [a.munId]: {
            ...state.omsuValues[a.munId],
            [a.indId]: { ...cur, status: 'draft', updatedAt: now() },
          },
        },
        history: [...state.history, { at: now(), actor: `ОМСУ (${a.actor})`, action: `Показатель отозван с согласования для изменения` }],
      };
    }
    case 'CIO_APPROVE': {
      const cur = state.omsuValues[a.munId][a.indId];
      if (cur.status !== 'pending_cio') return state;
      return {
        ...state,
        omsuValues: {
          ...state.omsuValues,
          [a.munId]: {
            ...state.omsuValues[a.munId],
            [a.indId]: { ...cur, status: 'approved', updatedAt: now() },
          },
        },
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: `Показатель ОМСУ согласован. Изменение заблокировано` }],
      };
    }
    case 'CIO_RETURN': {
      const cur = state.omsuValues[a.munId][a.indId];
      if (cur.status !== 'pending_cio') return state;
      return {
        ...state,
        omsuValues: {
          ...state.omsuValues,
          [a.munId]: {
            ...state.omsuValues[a.munId],
            [a.indId]: { ...cur, status: 'returned', updatedAt: now(), comment: a.comment },
          },
        },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: `Показатель возвращён ЦИО на доработку: ${a.comment}`, forRoles: ['omsu'] }],
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: `Показатель ОМСУ возвращён на доработку` }],
      };
    }
    case 'CIO_SET_OWN': {
      const cur = state.cioValues[a.cioIndId]?.[a.cioId];
      if (cur && (cur.status === 'approved' || cur.status === 'pending_mef' || cur.lockedFields?.[a.field])) return state;
      const base0 = cur ?? { ...emptyValueFields(), status: 'not_filled' as const, updatedAt: null };
      const next = { ...base0, [a.field]: a.value, updatedAt: now(), comment: undefined };

      if (a.field === 'v2026') {
        if (typeof a.value === 'number') {
          const calc = calcForecasts(a.value);
          if (cur?.lockedFields) {
            Object.keys(calc).forEach((k) => {
              if ((cur.lockedFields as any)?.[k]) delete (calc as any)[k];
            });
          }
          Object.assign(next, calc);
        } else {
          const toClear: any = { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null };
          if (cur?.lockedFields) {
            Object.keys(toClear).forEach((k) => {
              if ((cur.lockedFields as any)?.[k]) delete toClear[k];
            });
          }
          Object.assign(next, toClear);
        }
      }

      next.status = hasAnyValue(next) ? 'draft' : 'not_filled';
      return {
        ...state,
        cioValues: {
          ...state.cioValues,
          [a.cioIndId]: {
            ...(state.cioValues[a.cioIndId] ?? {}),
            [a.cioId]: next,
          },
        },
      };
    }
    case 'CIO_SIGN_OWN': {
      const cur = state.cioValues[a.cioIndId]?.[a.cioId];
      if (!cur || cur.v2026 === null) return state;
      if (cur.status !== 'draft' && cur.status !== 'returned') return state;
      return {
        ...state,
        cioValues: {
          ...state.cioValues,
          [a.cioIndId]: { ...state.cioValues[a.cioIndId], [a.cioId]: { ...cur, status: 'pending_mef', updatedAt: now(), signedBy: a.actor } },
        },
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: `Собственный показатель подписан ЭЦП и направлен на согласование в МЭФ` }],
      };
    }
    case 'CIO_RECALL_OWN': {
      const cur = state.cioValues[a.cioIndId]?.[a.cioId];
      if (!cur || cur.status !== 'pending_mef') return state;
      return {
        ...state,
        cioValues: {
          ...state.cioValues,
          [a.cioIndId]: { ...state.cioValues[a.cioIndId], [a.cioId]: { ...cur, status: 'draft', updatedAt: now() } },
        },
      };
    }
    case 'MEF_SET_OWN': {
      const cur = state.mefValues[a.cioIndId]?.[a.cioId] || { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
      const next = { ...cur, [a.field]: a.value, updatedAt: now(), status: 'draft' as const };
      if (a.field === 'v2026') {
        if (typeof a.value === 'number') {
          Object.assign(next, calcForecasts(a.value));
        } else {
          Object.assign(next, { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null });
        }
      }
      return {
        ...state,
        mefValues: {
          ...state.mefValues,
          [a.cioIndId]: { ...(state.mefValues[a.cioIndId] || {}), [a.cioId]: next },
        },
      };
    }
    case 'MEF_TERR_SET_VALUE': {
      const cur = state.mefTerritoryValues[a.cioId]?.[a.indId]?.[a.munId] || { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
      const next = { ...cur, [a.field]: a.value, updatedAt: now(), status: 'draft' as const };
      if (a.field === 'v2026') {
        if (typeof a.value === 'number') {
          Object.assign(next, calcForecasts(a.value));
        } else {
          Object.assign(next, { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null });
        }
      }
      return {
        ...state,
        mefTerritoryValues: {
          ...state.mefTerritoryValues,
          [a.cioId]: {
            ...(state.mefTerritoryValues[a.cioId] || {}),
            [a.indId]: { ...(state.mefTerritoryValues[a.cioId]?.[a.indId] || {}), [a.munId]: next },
          },
        },
      };
    }
    case 'MEF_SEND_OWN': {
      const cur = state.mefValues[a.cioIndId]?.[a.cioId];
      if (!cur) return state;
      return {
        ...state,
        mefValues: {
          ...state.mefValues,
          [a.cioIndId]: { ...(state.mefValues[a.cioIndId] || {}), [a.cioId]: { ...cur, status: 'sent', updatedAt: now() } },
        },
      };
    }
    case 'MEF_RECALL_OWN': {
      const cur = state.mefValues[a.cioIndId]?.[a.cioId];
      if (!cur) return state;
      return {
        ...state,
        mefValues: {
          ...state.mefValues,
          [a.cioIndId]: { ...(state.mefValues[a.cioIndId] || {}), [a.cioId]: { ...cur, status: 'draft', updatedAt: now() } },
        },
      };
    }
    case 'MEF_TERR_SEND_OWN': {
      const cur = state.mefTerritoryValues[a.cioId]?.[a.indId]?.[a.munId];
      if (!cur) return state;
      return {
        ...state,
        mefTerritoryValues: {
          ...state.mefTerritoryValues,
          [a.cioId]: {
            ...(state.mefTerritoryValues[a.cioId] || {}),
            [a.indId]: { ...(state.mefTerritoryValues[a.cioId]?.[a.indId] || {}), [a.munId]: { ...cur, status: 'sent', updatedAt: now() } },
          },
        },
      };
    }
    case 'MEF_TERR_RECALL_OWN': {
      const cur = state.mefTerritoryValues[a.cioId]?.[a.indId]?.[a.munId];
      if (!cur) return state;
      return {
        ...state,
        mefTerritoryValues: {
          ...state.mefTerritoryValues,
          [a.cioId]: {
            ...(state.mefTerritoryValues[a.cioId] || {}),
            [a.indId]: { ...(state.mefTerritoryValues[a.cioId]?.[a.indId] || {}), [a.munId]: { ...cur, status: 'draft', updatedAt: now() } },
          },
        },
      };
    }
    case 'MEF_APPROVE': {
      const cur = state.cioValues[a.cioIndId]?.[a.cioId];
      if (!cur || cur.status !== 'pending_mef') return state;
      const mefCur = state.mefValues[a.cioIndId]?.[a.cioId] || { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
      const nextMef = { ...mefCur, status: 'approved' as const, updatedAt: now() };
      const fields = ['v2023', 'v2024', 'v2025', 'v2026', 'cons2027', 'base2027', 'cons2028', 'base2028', 'cons2029', 'base2029'] as const;
      fields.forEach(f => {
        if (nextMef[f] == null && cur[f] != null) (nextMef as any)[f] = cur[f];
      });
      return {
        ...state,
        cioValues: {
          ...state.cioValues,
          [a.cioIndId]: { ...state.cioValues[a.cioIndId], [a.cioId]: { ...cur, status: 'approved', updatedAt: now() } },
        },
        mefValues: {
          ...state.mefValues,
          [a.cioIndId]: { ...(state.mefValues[a.cioIndId] || {}), [a.cioId]: nextMef },
        },
        history: [...state.history, { at: now(), actor: `МЭФ (${a.actor})`, action: `Данные ЦИО согласованы` }],
      };
    }
    case 'MEF_RETURN': {
      const cur = state.cioValues[a.cioIndId]?.[a.cioId];
      if (!cur || (cur.status !== 'pending_mef' && cur.status !== 'approved')) return state;
      const mefCur = state.mefValues[a.cioIndId]?.[a.cioId] || { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
      return {
        ...state,
        cioValues: {
          ...state.cioValues,
          [a.cioIndId]: { ...state.cioValues[a.cioIndId], [a.cioId]: { ...cur, status: 'returned', updatedAt: now(), comment: a.comment } },
        },
        mefValues: {
          ...state.mefValues,
          [a.cioIndId]: { ...(state.mefValues[a.cioIndId] || {}), [a.cioId]: { ...mefCur, status: 'not_filled', updatedAt: now() } },
        },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: `Показатель ЦИО возвращён МЭФ на доработку: ${a.comment}`, forRoles: ['cio'] }],
      };
    }
    case 'MEF_TERR_APPROVE': {
      const cur = state.cioTerritoryValues[a.cioId]?.[a.indId]?.[a.munId];
      if (!cur || cur.status !== 'pending_mef') return state;
      const mefCur = state.mefTerritoryValues[a.cioId]?.[a.indId]?.[a.munId] || { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
      const nextMef = { ...mefCur, status: 'approved' as const, updatedAt: now() };
      const fields = ['v2023', 'v2024', 'v2025', 'v2026', 'cons2027', 'base2027', 'cons2028', 'base2028', 'cons2029', 'base2029'] as const;
      fields.forEach(f => {
        if (nextMef[f] == null && cur[f] != null) (nextMef as any)[f] = cur[f];
      });
      return {
        ...state,
        cioTerritoryValues: {
          ...state.cioTerritoryValues,
          [a.cioId]: {
            ...state.cioTerritoryValues[a.cioId],
            [a.indId]: { ...state.cioTerritoryValues[a.cioId]?.[a.indId], [a.munId]: { ...cur, status: 'approved', updatedAt: now() } },
          },
        },
        mefTerritoryValues: {
          ...state.mefTerritoryValues,
          [a.cioId]: {
            ...(state.mefTerritoryValues[a.cioId] || {}),
            [a.indId]: { ...(state.mefTerritoryValues[a.cioId]?.[a.indId] || {}), [a.munId]: nextMef },
          },
        },
        history: [...state.history, { at: now(), actor: `МЭФ (${a.actor})`, action: `Данные территории ЦИО согласованы` }],
      };
    }
    case 'MEF_TERR_RETURN': {
      const cur = state.cioTerritoryValues[a.cioId]?.[a.indId]?.[a.munId];
      if (!cur || (cur.status !== 'pending_mef' && cur.status !== 'approved')) return state;
      const mefCur = state.mefTerritoryValues[a.cioId]?.[a.indId]?.[a.munId] || { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
      return {
        ...state,
        cioTerritoryValues: {
          ...state.cioTerritoryValues,
          [a.cioId]: {
            ...state.cioTerritoryValues[a.cioId],
            [a.indId]: { ...state.cioTerritoryValues[a.cioId]?.[a.indId], [a.munId]: { ...cur, status: 'returned', updatedAt: now(), comment: a.comment } },
          },
        },
        mefTerritoryValues: {
          ...state.mefTerritoryValues,
          [a.cioId]: {
            ...(state.mefTerritoryValues[a.cioId] || {}),
            [a.indId]: { ...(state.mefTerritoryValues[a.cioId]?.[a.indId] || {}), [a.munId]: { ...mefCur, status: 'not_filled', updatedAt: now() } },
          },
        },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: `Территория возвращена МЭФ на доработку: ${a.comment}`, forRoles: ['cio'] }],
      };
    }
    case 'MEF_SET_OMSU_VALUE': {
      const cur = state.omsuValues[a.munId]?.[a.indId] || {
        ...emptyValueFields(),
        status: 'not_filled',
        updatedAt: null,
      };
      if (cur.hardLockedFields?.[a.field]) return state;
      const nextLockedFields = { ...(cur.lockedFields || {}) };
      if (a.value === null || a.value === undefined || (typeof a.value === 'number' && isNaN(a.value))) {
        delete nextLockedFields[a.field];
      } else {
        nextLockedFields[a.field] = true;
      }
      const next = {
        ...cur,
        [a.field]: a.value,
        updatedAt: now(),
        comment: undefined,
      };
      if (a.field === 'v2026') {
        if (typeof a.value === 'number' && !isNaN(a.value)) {
          Object.assign(next, calcForecasts(a.value));
          nextLockedFields.v2026 = true;
          nextLockedFields.cons2027 = true;
          nextLockedFields.base2027 = true;
          nextLockedFields.cons2028 = true;
          nextLockedFields.base2028 = true;
          nextLockedFields.cons2029 = true;
          nextLockedFields.base2029 = true;
        } else {
          Object.assign(next, { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null });
          delete nextLockedFields.v2026;
          delete nextLockedFields.cons2027;
          delete nextLockedFields.base2027;
          delete nextLockedFields.cons2028;
          delete nextLockedFields.base2028;
          delete nextLockedFields.cons2029;
          delete nextLockedFields.base2029;
        }
      }
      const hasAnyLocked = Object.values(nextLockedFields).some(Boolean);
      next.lockedByMef = hasAnyLocked;
      next.lockedFields = nextLockedFields;
      next.status = hasAnyLocked ? ('approved' as const) : hasAnyValue(next) ? ('draft' as const) : ('not_filled' as const);
      if (hasAnyLocked) {
        next.signedBy = 'МЭФ (автосогласование)';
      }
      const munName = state.omsus.find(m => m.id === a.munId)?.name || a.munId;
      const indNum = state.indicators.find(i => i.id === a.indId)?.num || a.indId;
      return {
        ...state,
        omsuValues: {
          ...state.omsuValues,
          [a.munId]: {
            ...(state.omsuValues[a.munId] || {}),
            [a.indId]: next,
          },
        },
        history: [
          ...state.history,
          { at: now(), actor: 'Куратор МЭФ', action: `Режим Администратора: установлено значение ОМСУ «${munName}» по пок. ${indNum} (${a.field}: ${a.value}) с автосогласованием и блокировкой` },
        ],
      };
    }
    case 'MEF_UNLOCK_OMSU_VALUE': {
      const cur = state.omsuValues[a.munId]?.[a.indId];
      if (!cur) return state;
      if (a.field ? cur.hardLockedFields?.[a.field] : Object.values(cur.hardLockedFields || {}).some(Boolean)) return state;
      const nextLockedFields = { ...(cur.lockedFields || {}) };
      if (a.field) {
        delete nextLockedFields[a.field];
        if (a.field === 'v2026') {
          delete nextLockedFields.cons2027; delete nextLockedFields.base2027;
          delete nextLockedFields.cons2028; delete nextLockedFields.base2028;
          delete nextLockedFields.cons2029; delete nextLockedFields.base2029;
        }
      } else {
        for (const k in nextLockedFields) delete (nextLockedFields as any)[k];
      }
      const hasAnyLocked = Object.values(nextLockedFields).some(Boolean);
      const next = {
        ...cur,
        lockedByMef: hasAnyLocked,
        lockedFields: nextLockedFields,
        status: hasAnyLocked ? ('approved' as const) : ('draft' as const),
        updatedAt: now(),
      };
      const munName = state.omsus.find(m => m.id === a.munId)?.name || a.munId;
      const indNum = state.indicators.find(i => i.id === a.indId)?.num || a.indId;
      return {
        ...state,
        omsuValues: {
          ...state.omsuValues,
          [a.munId]: {
            ...state.omsuValues[a.munId],
            [a.indId]: next,
          },
        },
        notifications: [
          ...state.notifications,
          {
            id: ++notifId,
            at: now(),
            text: `МЭФ возвратил право изменения значения ОМСУ «${munName}» по показателю ${indNum}`,
            forRoles: ['omsu'],
          },
        ],
        history: [
          ...state.history,
          { at: now(), actor: 'Куратор МЭФ', action: `МЭФ снял блокировку и вернул право изменения значения ОМСУ «${munName}» (пок. ${indNum})` },
        ],
      };
    }
    case 'MEF_SET_CIO_TERR_VALUE': {
      const cur = state.cioTerritoryValues[a.cioId]?.[a.indId]?.[a.munId] || {
        ...emptyValueFields(),
        status: 'not_filled',
        updatedAt: null,
      };
      if (cur.hardLockedFields?.[a.field]) return state;
      const nextLockedFields = { ...(cur.lockedFields || {}) };
      if (a.value === null || a.value === undefined || (typeof a.value === 'number' && isNaN(a.value))) {
        delete nextLockedFields[a.field];
      } else {
        nextLockedFields[a.field] = true;
      }
      const next = {
        ...cur,
        [a.field]: a.value,
        updatedAt: now(),
        comment: undefined,
      };
      if (a.field === 'v2026') {
        if (typeof a.value === 'number' && !isNaN(a.value)) {
          Object.assign(next, calcForecasts(a.value));
          nextLockedFields.v2026 = true;
          nextLockedFields.cons2027 = true;
          nextLockedFields.base2027 = true;
          nextLockedFields.cons2028 = true;
          nextLockedFields.base2028 = true;
          nextLockedFields.cons2029 = true;
          nextLockedFields.base2029 = true;
        } else {
          Object.assign(next, { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null });
          delete nextLockedFields.v2026;
          delete nextLockedFields.cons2027;
          delete nextLockedFields.base2027;
          delete nextLockedFields.cons2028;
          delete nextLockedFields.base2028;
          delete nextLockedFields.cons2029;
          delete nextLockedFields.base2029;
        }
      }
      const hasAnyLocked = Object.values(nextLockedFields).some(Boolean);
      next.lockedByMef = hasAnyLocked;
      next.lockedFields = nextLockedFields;
      next.status = hasAnyLocked ? ('approved' as const) : hasAnyValue(next) ? ('draft' as const) : ('not_filled' as const);
      if (hasAnyLocked) {
        next.signedBy = 'МЭФ (автосогласование)';
      }
      const munName = state.omsus.find(m => m.id === a.munId)?.name || a.munId;
      const indNum = state.indicators.find(i => i.id === a.indId)?.num || a.indId;
      const cioName = state.cios.find(c => c.id === a.cioId)?.short || a.cioId;
      return {
        ...state,
        cioTerritoryValues: {
          ...state.cioTerritoryValues,
          [a.cioId]: {
            ...(state.cioTerritoryValues[a.cioId] || {}),
            [a.indId]: {
              ...(state.cioTerritoryValues[a.cioId]?.[a.indId] || {}),
              [a.munId]: next,
            },
          },
        },
        history: [
          ...state.history,
          { at: now(), actor: 'Куратор МЭФ', action: `Режим Администратора: установлено значение ЦИО «${cioName}» по территории «${munName}» (пок. ${indNum}, ${a.field}: ${a.value}) с автосогласованием и блокировкой` },
        ],
      };
    }
    case 'MEF_UNLOCK_CIO_TERR_VALUE': {
      const cur = state.cioTerritoryValues[a.cioId]?.[a.indId]?.[a.munId];
      if (!cur) return state;
      if (a.field ? cur.hardLockedFields?.[a.field] : Object.values(cur.hardLockedFields || {}).some(Boolean)) return state;
      const nextLockedFields = { ...(cur.lockedFields || {}) };
      if (a.field) {
        delete nextLockedFields[a.field];
        if (a.field === 'v2026') {
          delete nextLockedFields.cons2027; delete nextLockedFields.base2027;
          delete nextLockedFields.cons2028; delete nextLockedFields.base2028;
          delete nextLockedFields.cons2029; delete nextLockedFields.base2029;
        }
      } else {
        for (const k in nextLockedFields) delete (nextLockedFields as any)[k];
      }
      const hasAnyLocked = Object.values(nextLockedFields).some(Boolean);
      const next = {
        ...cur,
        lockedByMef: hasAnyLocked,
        lockedFields: nextLockedFields,
        status: hasAnyLocked ? ('approved' as const) : ('draft' as const),
        updatedAt: now(),
      };
      const munName = state.omsus.find(m => m.id === a.munId)?.name || a.munId;
      const indNum = state.indicators.find(i => i.id === a.indId)?.num || a.indId;
      const cioName = state.cios.find(c => c.id === a.cioId)?.short || a.cioId;
      return {
        ...state,
        cioTerritoryValues: {
          ...state.cioTerritoryValues,
          [a.cioId]: {
            ...state.cioTerritoryValues[a.cioId],
            [a.indId]: {
              ...state.cioTerritoryValues[a.cioId]?.[a.indId],
              [a.munId]: next,
            },
          },
        },
        notifications: [
          ...state.notifications,
          {
            id: ++notifId,
            at: now(),
            text: `МЭФ возвратил право изменения значения ЦИО «${cioName}» по территории «${munName}» (пок. ${indNum})`,
            forRoles: ['cio'],
          },
        ],
        history: [
          ...state.history,
          { at: now(), actor: 'Куратор МЭФ', action: `МЭФ снял блокировку и вернул право изменения значения ЦИО «${cioName}» по территории «${munName}» (пок. ${indNum})` },
        ],
      };
    }
    case 'MEF_SET_CIO_OWN_VALUE': {
      const cur = state.cioValues[a.cioIndId]?.[a.cioId] || {
        ...emptyValueFields(),
        status: 'not_filled',
        updatedAt: null,
      };
      if (cur.hardLockedFields?.[a.field]) return state;
      const next = {
        ...cur,
        [a.field]: a.value,
        updatedAt: now(),
        status: 'approved' as const,
        signedBy: 'МЭФ (автосогласование)',
        lockedByMef: true,
        lockedFields: { ...(cur.lockedFields || {}), [a.field]: true },
        comment: undefined,
      };
      if (a.field === 'v2026') {
        if (typeof a.value === 'number') {
          Object.assign(next, calcForecasts(a.value));
          next.lockedFields = {
            ...next.lockedFields,
            v2026: true,
            cons2027: true, base2027: true,
            cons2028: true, base2028: true,
            cons2029: true, base2029: true,
          };
        } else {
          Object.assign(next, { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null });
        }
      }
      const indNum = state.indicators.find(i => i.id === a.cioIndId)?.num || a.cioIndId;
      const cioName = state.cios.find(c => c.id === a.cioId)?.short || a.cioId;
      return {
        ...state,
        cioValues: {
          ...state.cioValues,
          [a.cioIndId]: {
            ...(state.cioValues[a.cioIndId] || {}),
            [a.cioId]: next,
          },
        },
        history: [
          ...state.history,
          { at: now(), actor: 'Куратор МЭФ', action: `Режим Администратора: установлено значение ЦИО «${cioName}» (пок. ${indNum}, ${a.field}: ${a.value}) с автосогласованием и блокировкой` },
        ],
      };
    }
    case 'MEF_UNLOCK_CIO_OWN_VALUE': {
      const cur = state.cioValues[a.cioIndId]?.[a.cioId];
      if (!cur) return state;
      if (a.field ? cur.hardLockedFields?.[a.field] : Object.values(cur.hardLockedFields || {}).some(Boolean)) return state;
      const nextLockedFields = { ...(cur.lockedFields || {}) };
      if (a.field) {
        delete nextLockedFields[a.field];
        if (a.field === 'v2026') {
          delete nextLockedFields.cons2027; delete nextLockedFields.base2027;
          delete nextLockedFields.cons2028; delete nextLockedFields.base2028;
          delete nextLockedFields.cons2029; delete nextLockedFields.base2029;
        }
      } else {
        for (const k in nextLockedFields) delete (nextLockedFields as any)[k];
      }
      const hasAnyLocked = Object.values(nextLockedFields).some(Boolean);
      const next = {
        ...cur,
        lockedByMef: hasAnyLocked,
        lockedFields: nextLockedFields,
        status: hasAnyLocked ? ('approved' as const) : ('draft' as const),
        updatedAt: now(),
      };
      const indNum = state.indicators.find(i => i.id === a.cioIndId)?.num || a.cioIndId;
      const cioName = state.cios.find(c => c.id === a.cioId)?.short || a.cioId;
      return {
        ...state,
        cioValues: {
          ...state.cioValues,
          [a.cioIndId]: {
            ...state.cioValues[a.cioIndId],
            [a.cioId]: next,
          },
        },
        notifications: [
          ...state.notifications,
          {
            id: ++notifId,
            at: now(),
            text: `МЭФ возвратил право изменения значения ЦИО «${cioName}» по показателю ${indNum}`,
            forRoles: ['cio'],
          },
        ],
        history: [
          ...state.history,
          { at: now(), actor: 'Куратор МЭФ', action: `МЭФ снял блокировку и вернул право изменения значения ЦИО «${cioName}» (пок. ${indNum})` },
        ],
      };
    }
    case 'CAMPAIGN_SCHEDULE':
      return {
        ...state,
        campaign: {
          ...state.campaign,
          status: 'scheduled',
          startDate: a.startDate,
          deadlineOmsu: a.deadlineOmsu,
          deadlineCio: a.deadlineCio,
          deadlineMef: a.deadlineMef,
          period: a.period !== undefined ? a.period : state.campaign.period,
        },
        history: [...state.history, { at: now(), actor: 'Куратор МЭФ', action: `Установлены параметры сбора: период «${a.period ?? state.campaign.period}», запуск ${a.startDate}` }],
      };
    case 'MASS_INDICATOR_LOCK': {
      if (a.action === 'approve' && state.campaign.status === 'completed') return state;
      const ind = state.indicators.find((i) => i.id === a.indId);
      const indNum = ind?.num || a.indId;
      const indName = ind?.name || '';
      const actionText =
        a.action === 'hard_approve'
          ? 'Утверждено (нельзя отклонить из отчёта)'
          : a.action === 'approve'
            ? 'Согласовано'
            : 'Отменено согласование / утверждение';

      if (a.source === 'omsu') {
        const nextOmsuValues = { ...state.omsuValues };
        const targetMunIds =
          !a.munId || a.munId === 'all'
            ? state.omsus.filter((m) => m.isActive !== false).map((m) => m.id)
            : [a.munId];

        targetMunIds.forEach((munId) => {
          const cur = nextOmsuValues[munId]?.[a.indId] || {
            ...emptyValueFields(),
            status: 'not_filled',
            updatedAt: null,
          };
          const nextLockedFields = { ...(cur.lockedFields || {}) };
          const nextHardLockedFields = { ...(cur.hardLockedFields || {}) };

          if (a.action === 'cancel') {
            a.fieldKeys.forEach((f) => {
              delete nextLockedFields[f];
              delete nextHardLockedFields[f];
            });
            const hasAnyLocked = Object.values(nextLockedFields).some(Boolean);
            nextOmsuValues[munId] = {
              ...nextOmsuValues[munId],
              [a.indId]: {
                ...cur,
                lockedByMef: hasAnyLocked,
                lockedFields: nextLockedFields,
                hardLockedFields: nextHardLockedFields,
                status: hasAnyLocked ? 'approved' : hasAnyValue(cur) ? 'draft' : 'not_filled',
                updatedAt: now(),
              },
            };
          } else {
            const isHard = a.action === 'hard_approve';
            a.fieldKeys.forEach((f) => {
              nextLockedFields[f] = true;
              if (isHard) {
                nextHardLockedFields[f] = true;
              }
            });
            nextOmsuValues[munId] = {
              ...nextOmsuValues[munId],
              [a.indId]: {
                ...cur,
                lockedByMef: true,
                lockedFields: nextLockedFields,
                hardLockedFields: nextHardLockedFields,
                status: 'approved',
                signedBy: isHard ? 'МЭФ (утверждено без права отклонения)' : 'МЭФ (утверждено)',
                updatedAt: now(),
              },
            };
          }
        });

        const targetDesc =
          !a.munId || a.munId === 'all'
            ? 'все ОМСУ (массивом)'
            : state.omsus.find((m) => m.id === a.munId)?.name || a.munId;

        return {
          ...state,
          omsuValues: nextOmsuValues,
          notifications: [
            ...state.notifications,
            {
              id: ++notifId,
              at: now(),
              text: `Режим Администратора: ${actionText} по показателю «${indNum}. ${indName}» (${targetDesc})`,
              forRoles: ['omsu', 'cio', 'mef', 'admin'],
            },
          ],
          history: [
            ...state.history,
            {
              at: now(),
              actor: a.actor || 'МЭФ / Администратор',
              action: `Закрытие ввода: ${actionText} показателя «${indNum}» (${targetDesc}, поля: ${a.fieldKeys.join(', ')})`,
            },
          ],
        };
      } else {
        const cioId = a.cioId || (ind ? ind.cioId : state.cios[0]?.id);
        const cioName = state.cios.find((c) => c.id === cioId)?.short || cioId;
        const nextCioTerrValues = { ...state.cioTerritoryValues };
        const nextCioValues = { ...state.cioValues };

        const terrMap = nextCioTerrValues[cioId]?.[a.indId]
          ? { ...nextCioTerrValues[cioId][a.indId] }
          : {};
        const allMunIds = state.omsus.map((m) => m.id);

        allMunIds.forEach((munId) => {
          const cur = terrMap[munId] || {
            ...emptyValueFields(),
            status: 'not_filled',
            updatedAt: null,
          };
          const nextLockedFields = { ...(cur.lockedFields || {}) };
          const nextHardLockedFields = { ...(cur.hardLockedFields || {}) };

          if (a.action === 'cancel') {
            a.fieldKeys.forEach((f) => {
              delete nextLockedFields[f];
              delete nextHardLockedFields[f];
            });
            const hasAnyLocked = Object.values(nextLockedFields).some(Boolean);
            terrMap[munId] = {
              ...cur,
              lockedByMef: hasAnyLocked,
              lockedFields: nextLockedFields,
              hardLockedFields: nextHardLockedFields,
              status: hasAnyLocked ? 'approved' : hasAnyValue(cur) ? 'draft' : 'not_filled',
              updatedAt: now(),
            };
          } else {
            const isHard = a.action === 'hard_approve';
            a.fieldKeys.forEach((f) => {
              nextLockedFields[f] = true;
              if (isHard) {
                nextHardLockedFields[f] = true;
              }
            });
            terrMap[munId] = {
              ...cur,
              lockedByMef: true,
              lockedFields: nextLockedFields,
              hardLockedFields: nextHardLockedFields,
              status: 'approved',
              signedBy: isHard ? 'МЭФ (утверждено без права отклонения)' : 'МЭФ (утверждено)',
              updatedAt: now(),
            };
          }
        });

        nextCioTerrValues[cioId] = {
          ...(nextCioTerrValues[cioId] || {}),
          [a.indId]: terrMap,
        };

        const curOwn = nextCioValues[a.indId]?.[cioId] || {
          ...emptyValueFields(),
          status: 'not_filled',
          updatedAt: null,
        };
        const ownLockedFields = { ...(curOwn.lockedFields || {}) };
        const ownHardLockedFields = { ...(curOwn.hardLockedFields || {}) };

        if (a.action === 'cancel') {
          a.fieldKeys.forEach((f) => {
            delete ownLockedFields[f];
            delete ownHardLockedFields[f];
          });
          const hasAny = Object.values(ownLockedFields).some(Boolean);
          nextCioValues[a.indId] = {
            ...(nextCioValues[a.indId] || {}),
            [cioId]: {
              ...curOwn,
              lockedByMef: hasAny,
              lockedFields: ownLockedFields,
              hardLockedFields: ownHardLockedFields,
              status: hasAny ? 'approved' : hasAnyValue(curOwn) ? 'draft' : 'not_filled',
              updatedAt: now(),
            },
          };
        } else {
          const isHard = a.action === 'hard_approve';
          a.fieldKeys.forEach((f) => {
            ownLockedFields[f] = true;
            if (isHard) ownHardLockedFields[f] = true;
          });
          nextCioValues[a.indId] = {
            ...(nextCioValues[a.indId] || {}),
            [cioId]: {
              ...curOwn,
              lockedByMef: true,
              lockedFields: ownLockedFields,
              hardLockedFields: ownHardLockedFields,
              status: 'approved',
              signedBy: isHard ? 'МЭФ (утверждено без права отклонения)' : 'МЭФ (утверждено)',
              updatedAt: now(),
            },
          };
        }

        return {
          ...state,
          cioTerritoryValues: nextCioTerrValues,
          cioValues: nextCioValues,
          notifications: [
            ...state.notifications,
            {
              id: ++notifId,
              at: now(),
              text: `Режим Администратора: ${actionText} по показателю «${indNum}. ${indName}» (ЦИО «${cioName}»)`,
              forRoles: ['cio', 'mef', 'admin'],
            },
          ],
          history: [
            ...state.history,
            {
              at: now(),
              actor: a.actor || 'МЭФ / Администратор',
              action: `Закрытие ввода: ${actionText} показателя «${indNum}» (ЦИО «${cioName}», поля: ${a.fieldKeys.join(', ')})`,
            },
          ],
        };
      }
    }
    case 'CAMPAIGN_LAUNCH': {
      const starter = a.launchedBy === 'scheduler' ? 'Шедулер' : 'Администратор';
      return {
        ...state,
        finalPublished: false,
        ratingMode: 'preview',
        campaign: { ...state.campaign, status: 'collecting', launchedAt: now(), endedAt: null, stoppedBy: null },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: `Начат сбор данных «${state.campaign.name}» (${starter}). Предварительный отчёт формируется автоматически по мере занесения данных`, forRoles: ['omsu', 'cio', 'mef'] }],
        history: [...state.history, { at: now(), actor: starter, action: 'Запущен сбор данных, разосланы уведомления и формы ОМСУ и ЦИО' }],
      };
    }
    case 'CAMPAIGN_STOP': {
      const stopTime = now();
      const stopper = a.stoppedBy === 'scheduler' ? 'Шедулер' : 'Администратор';
      const deadline = state.campaign.deadlineMef ? new Date(state.campaign.deadlineMef) : null;
      const hasFutureDeadline = !!deadline && !isNaN(deadline.getTime()) && Date.now() < deadline.getTime();
      const isManualPause = a.stoppedBy !== 'scheduler' && hasFutureDeadline;

      if (isManualPause) {
        return {
          ...state,
          campaign: { ...state.campaign, status: 'draft', endedAt: null, stoppedBy: 'manual' },
          notifications: [...state.notifications, { id: ++notifId, at: stopTime, text: `Сбор «${state.campaign.name}» остановлен администратором (до наступления даты окончания). Сбор остаётся текущим`, forRoles: ['omsu', 'cio', 'mef'] }],
          history: [...state.history, { at: stopTime, actor: 'Администратор', action: 'Сбор остановлен вручную до наступления даты окончания (не перенесён в архив)' }],
        };
      }

      const newHistItem = {
        id: `ch_${Date.now()}`,
        name: state.campaign.name || 'Сбор',
        slice: state.campaign.sliceName || 'Срез №5 с 19.11.2026',
        launchedAt: state.campaign.launchedAt || stopTime,
        endedAt: stopTime,
        status: 'Завершен',
        initiator: stopper,
      };
      return {
        ...state,
        campaign: { ...state.campaign, status: 'completed', endedAt: stopTime, stoppedBy: a.stoppedBy || 'manual' },
        finalPublished: true,
        ratingMode: 'final',
        collectionHistory: [newHistItem, ...(state.collectionHistory || [])],
        notifications: [...state.notifications, { id: ++notifId, at: stopTime, text: `Кампания сбора «${state.campaign.name}» завершена (${stopper}). Итоговый отчёт сформирован автоматически`, forRoles: ['omsu', 'cio', 'mef'] }],
        history: [...state.history, { at: stopTime, actor: stopper, action: 'Завершена кампания сбора, автоматически сформирован итоговый отчёт' }],
      };
    }
    case 'CAMPAIGN_UPDATE_CURRENT': {
      if (state.campaign.status === 'collecting') return state;
      const startChanged = a.startDate !== state.campaign.startDate;
      return {
        ...state,
        campaign: {
          ...state.campaign,
          name: a.name,
          startDate: a.startDate,
          deadlineMef: a.deadlineMef,
          status: startChanged && a.startDate ? 'scheduled' : state.campaign.status,
          stoppedBy: startChanged ? null : state.campaign.stoppedBy,
        },
        history: [...state.history, { at: now(), actor: 'Администратор', action: `Обновлены параметры сбора «${a.name}»` }],
      };
    }
    case 'CAMPAIGN_CREATE_NEW': {
      if (state.campaign.status === 'collecting') return state;
      return {
        ...state,
        finalPublished: false,
        ratingMode: 'preview',
        campaign: {
          ...state.campaign,
          name: a.name,
          status: a.startDate ? 'scheduled' : 'draft',
          startDate: a.startDate,
          deadlineMef: a.deadlineMef,
          sliceName: a.sliceName || state.campaign.sliceName || 'Срез №5 с 19.11.2026',
          launchedAt: null,
          endedAt: null,
          stoppedBy: null,
        },
        history: [...state.history, { at: now(), actor: 'Администратор', action: `Создан новый сбор «${a.name}»` }],
      };
    }
    case 'CAMPAIGN_DELETE_CURRENT': {
      if (state.campaign.status === 'collecting') return state;
      return {
        ...state,
        campaign: {
          ...state.campaign,
          name: 'Новый сбор',
          status: 'draft',
          startDate: null,
          deadlineMef: '',
          launchedAt: null,
          endedAt: null,
          stoppedBy: null,
        },
        history: [...state.history, { at: now(), actor: 'Куратор МЭФ', action: 'Текущий сбор удалён' }],
      };
    }
    case 'SET_RATING_MODE':
      return { ...state, ratingMode: a.mode };
    case 'SET_FINAL_RATING_FORMULA':
      return {
        ...state,
        finalRatingFormula: a.formula,
        history: [
          ...state.history,
          { at: now(), actor: 'Администратор / МЭФ', action: `Обновлена формула расчета итогового рейтинга: ${a.formula}` },
        ],
      };
    case 'SET_FINAL_RATING_FORMULA_ZATO':
      return {
        ...state,
        finalRatingFormulaZato: a.formula,
        history: [
          ...state.history,
          { at: now(), actor: 'Администратор / МЭФ', action: `Обновлена формула расчета итогового рейтинга ЗАТО: ${a.formula}` },
        ],
      };
    case 'PUBLISH_FINAL':
      return {
        ...state,
        finalPublished: true,
        campaign: { ...state.campaign, status: 'completed' },
        notifications: [
          ...state.notifications,
          { id: ++notifId, at: now(), text: 'Итоговый сводный рейтинг ОМСУ официально опубликован куратором МЭФ', forRoles: ['omsu', 'cio', 'mef', 'admin'] }
        ],
        history: [...state.history, { at: now(), actor: 'Куратор МЭФ', action: 'Сформирован и опубликован итоговый сводный рейтинг' }],
      };
    case 'UNPUBLISH_FINAL':
      return {
        ...state,
        finalPublished: false,
        campaign: { ...state.campaign, status: 'collecting' },
        notifications: [
          ...state.notifications,
          { id: ++notifId, at: now(), text: 'Публикация итогового рейтинга отозвана куратором МЭФ', forRoles: ['omsu', 'cio', 'mef', 'admin'] }
        ],
        history: [...state.history, { at: now(), actor: 'Куратор МЭФ', action: 'Отозвана публикация итогового сводного рейтинга' }],
      };

    case 'ADD_INDICATOR': {
      const date = new Date().toISOString().split('T')[0];
      let next: Indicator[];
      if (a.afterId) {
        const idx = state.indicators.findIndex((i) => i.id === a.afterId);
        next = idx >= 0
          ? [...state.indicators.slice(0, idx + 1), a.indicator, ...state.indicators.slice(idx + 1)]
          : [...state.indicators, a.indicator];
      } else {
        next = [...state.indicators, a.indicator];
      }
      saveZatoOverrides(next);
      return { ...state, indicators: renumberAll(next, state.directions, date) };
    }
    case 'UPDATE_INDICATOR': {
      const date = new Date().toISOString().split('T')[0];
      const updated = state.indicators.map((i) => (i.id === a.indicator.id ? a.indicator : i));
      saveZatoOverrides(updated);
      return {
        ...state,
        indicators: renumberAll(
          updated,
          state.directions,
          date,
        ),
      };
    }
    case 'MOVE_INDICATOR': {
      const date = new Date().toISOString().split('T')[0];
      const moving = state.indicators.find((i) => i.id === a.id);
      if (!moving || moving.id === a.newParentId) return state;
      // нельзя переместить показатель внутрь своего собственного поддерева
      if (a.newParentId && isDescendant(state.indicators, a.id, a.newParentId)) return state;
      const subtree = subtreeIds(state.indicators, a.id);
      const rest = state.indicators.filter((i) => !subtree.has(i.id));
      const isTop = a.newParentId === null;
      const children = rest.filter((i) =>
        isIndActive(i, date) &&
        (isTop
          ? i.parentId === null && i.directionId === moving.directionId
          : i.parentId === a.newParentId),
      );
      let insertAt: number;
      if (children.length === 0) {
        if (isTop) {
          const tops = rest.filter((i) => i.parentId === null && i.directionId === moving.directionId);
          insertAt = tops.length ? rest.indexOf(tops[tops.length - 1]) + 1 : rest.length;
        } else {
          const p = rest.find((i) => i.id === a.newParentId);
          insertAt = p ? rest.indexOf(p) + 1 : rest.length;
        }
      } else if (a.index >= children.length) {
        insertAt = rest.indexOf(children[children.length - 1]) + 1;
      } else {
        insertAt = rest.indexOf(children[Math.max(0, a.index)]);
      }
      const next = [
        ...rest.slice(0, insertAt),
        ...state.indicators.filter((i) => subtree.has(i.id)),
        ...rest.slice(insertAt),
      ];
      return { ...state, indicators: renumberAll(next, state.directions, date) };
    }
    case 'ADD_DIRECTION':
      return { ...state, directions: [...state.directions, a.direction] };
    case 'UPDATE_DIRECTION':
      return { ...state, directions: state.directions.map((d) => (d.id === a.direction.id ? a.direction : d)) };
    case 'NOTIFY':
      return { ...state, notifications: [...state.notifications, { id: ++notifId, at: now(), text: a.text, forRoles: a.forRoles }] };
    case 'SET_MODULE':
      return buildInitialState(a.module);

    case 'ADD_DICT_ITEM':
      return { ...state, [a.dict]: [...state[a.dict], a.item] };
    case 'UPDATE_DICT_ITEM': {
      const updatedDict = state[a.dict].map((x: any) => (x.id === a.item.id ? a.item : x));
      if (a.dict === 'omsus') {
        saveOmsuZatoOverrides(updatedDict);
      }
      return {
        ...state,
        [a.dict]: updatedDict,
      };
    }
    case 'TOGGLE_DICT_ITEM':
      return {
        ...state,
        [a.dict]: state[a.dict].map((x: any) =>
          x.id === a.id ? { ...x, isActive: !x.isActive } : x
        ),
      };
    case 'UPDATE_BLOCK_SETTINGS':
      if (state.campaign.status === 'collecting') return state;
      return {
        ...state,
        blockSettings: {
          ...state.blockSettings,
          [a.block]: {
            approvers: a.approvers,
            reportingPeriods: a.reportingPeriods,
            estimatedPeriods: a.estimatedPeriods,
            forecastPeriods: a.forecastPeriods,
            hasNote: a.hasNote,
            periodType: a.periodType ?? state.blockSettings[a.block]?.periodType ?? 'year',
            hasConservativeForecast: a.hasConservativeForecast ?? state.blockSettings[a.block]?.hasConservativeForecast ?? true,
            columnConfig: a.columnConfig,
          },
        },
      };
    case 'CIO_TERR_SET_VALUE': {
      const cur = state.cioTerritoryValues[a.cioId]?.[a.indId]?.[a.munId];
      if (cur?.hardLockedFields?.[a.field] || cur?.lockedFields?.[a.field]) return state;
      const base0 = cur ?? { ...emptyValueFields(), status: 'not_filled' as const, updatedAt: null };
      const next = { ...base0, [a.field]: a.value, updatedAt: now(), comment: undefined };
      if (a.field === 'v2026') {
        if (typeof a.value === 'number') {
          const calc = calcForecasts(a.value);
          if (cur?.lockedFields) {
            Object.keys(calc).forEach((k) => {
              if ((cur.lockedFields as any)?.[k]) delete (calc as any)[k];
            });
          }
          Object.assign(next, calc);
        } else {
          const toClear: any = { cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null };
          if (cur?.lockedFields) {
            Object.keys(toClear).forEach((k) => {
              if ((cur.lockedFields as any)?.[k]) delete toClear[k];
            });
          }
          Object.assign(next, toClear);
        }
      }
      next.status = hasAnyValue(next) ? 'draft' : 'not_filled';
      return {
        ...state,
        cioTerritoryValues: {
          ...state.cioTerritoryValues,
          [a.cioId]: {
            ...state.cioTerritoryValues[a.cioId],
            [a.indId]: {
              ...(state.cioTerritoryValues[a.cioId]?.[a.indId] ?? {}),
              [a.munId]: next,
            }
          }
        }
      };
    }
    case 'CIO_TERR_SIGN': {
      const { cioId, indId, munId, actor } = a;
      const cv = state.cioTerritoryValues[cioId]?.[indId]?.[munId];
      if (!cv) return state;
      return {
        ...state,
        cioTerritoryValues: {
          ...state.cioTerritoryValues,
          [cioId]: {
            ...(state.cioTerritoryValues[cioId] || {}),
            [indId]: {
              ...(state.cioTerritoryValues[cioId]?.[indId] || {}),
              [munId]: {
                ...cv,
                status: 'pending_mef',
                signedBy: actor,
                updatedAt: new Date().toISOString(),
              }
            }
          }
        },
        history: [{ at: new Date().toISOString(), actor, action: `ЦИО подписал ЭЦП значение (Территория)` }, ...state.history]
      };
    }
    case 'CIO_TERR_RECALL': {
      const { cioId, indId, munId, actor } = a;
      const cv = state.cioTerritoryValues[cioId]?.[indId]?.[munId];
      if (!cv) return state;
      return {
        ...state,
        cioTerritoryValues: {
          ...state.cioTerritoryValues,
          [cioId]: {
            ...(state.cioTerritoryValues[cioId] || {}),
            [indId]: {
              ...(state.cioTerritoryValues[cioId]?.[indId] || {}),
              [munId]: {
                ...cv,
                status: 'draft',
                updatedAt: new Date().toISOString(),
              }
            }
          }
        },
        history: [{ at: new Date().toISOString(), actor, action: `ЦИО отозвал значение (Территория)` }, ...state.history]
      };
    }
    case 'SET_INDICATOR_NOTE': {
      const { indId, munId, target, note } = a;
      const ind = state.indicators.find((i) => i.id === indId);
      const cioId = a.cioId || ind?.cioId || 'c2';

      if (target === 'omsu' && munId) {
        const cur = state.omsuValues[munId]?.[indId] ?? { ...emptyValueFields(), status: 'draft' as const, updatedAt: now() };
        return {
          ...state,
          omsuValues: {
            ...state.omsuValues,
            [munId]: {
              ...(state.omsuValues[munId] ?? {}),
              [indId]: { ...cur, note, updatedAt: now() },
            },
          },
        };
      } else if (target === 'cio') {
        if (munId) {
          const cur = state.cioTerritoryValues[cioId]?.[indId]?.[munId] ?? { ...emptyValueFields(), status: 'draft' as const, updatedAt: null };
          return {
            ...state,
            cioTerritoryValues: {
              ...state.cioTerritoryValues,
              [cioId]: {
                ...(state.cioTerritoryValues[cioId] ?? {}),
                [indId]: {
                  ...(state.cioTerritoryValues[cioId]?.[indId] ?? {}),
                  [munId]: { ...cur, note, updatedAt: now() },
                },
              },
            },
          };
        } else {
          const cur = state.cioValues[indId]?.[cioId] ?? { ...emptyValueFields(), status: 'draft' as const, updatedAt: null };
          return {
            ...state,
            cioValues: {
              ...state.cioValues,
              [indId]: {
                ...(state.cioValues[indId] ?? {}),
                [cioId]: { ...cur, note, updatedAt: now() },
              },
            },
          };
        }
      } else if (target === 'mef') {
        if (munId) {
          const cur = state.mefTerritoryValues[cioId]?.[indId]?.[munId] ?? { ...emptyValueFields(), status: 'draft' as const, updatedAt: null };
          return {
            ...state,
            mefTerritoryValues: {
              ...state.mefTerritoryValues,
              [cioId]: {
                ...(state.mefTerritoryValues[cioId] ?? {}),
                [indId]: {
                  ...(state.mefTerritoryValues[cioId]?.[indId] ?? {}),
                  [munId]: { ...cur, note, updatedAt: now() },
                },
              },
            },
          };
        } else {
          const cur = state.mefValues[indId]?.[cioId] ?? { ...emptyValueFields(), status: 'draft' as const, updatedAt: null };
          return {
            ...state,
            mefValues: {
              ...state.mefValues,
              [indId]: {
                ...(state.mefValues[indId] ?? {}),
                [cioId]: { ...cur, note, updatedAt: now() },
              },
            },
          };
        }
      }
      return state;
    }
    // ── Пояснительная записка (ПЗ) ─────────────────────────────────────
    case 'NOTE_ADD_TEMPLATE':
      return {
        ...state,
        noteTemplates: [...state.noteTemplates, { ...a.template, isActive: true }],
        history: [...state.history, { at: now(), actor: 'Администратор', action: `Добавлен показатель пояснительной записки` }],
      };
    case 'NOTE_UPDATE_TEMPLATE':
      return {
        ...state,
        noteTemplates: state.noteTemplates.map((t) => (t.id === a.template.id ? { ...a.template, isActive: t.isActive } : t)),
        history: [...state.history, { at: now(), actor: 'Администратор', action: `Изменён показатель пояснительной записки` }],
      };
    case 'NOTE_TOGGLE_TEMPLATE':
      return {
        ...state,
        noteTemplates: state.noteTemplates.map((t) => (t.id === a.id ? { ...t, isActive: !t.isActive } : t)),
      };
    case 'NOTE_SET_CELL': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      const v = a.value;
      const empty = !isNoteCellFilled(v);
      const cellStatus = { ...cur.cellStatus };
      const cellComments = { ...cur.cellComments };
      const omsuApproved = { ...(cur.omsuApproved || {}) };
      const cioApproved = { ...(cur.cioApproved || {}) };
      delete omsuApproved[a.cellKey];
      delete cioApproved[a.cellKey];
      if (empty) {
        delete cellStatus[a.cellKey];
        delete cellComments[a.cellKey];
      } else {
        // новое значение или правка — снова черновик, требует повторного согласования и утверждения
        cellStatus[a.cellKey] = 'draft';
        delete cellComments[a.cellKey];
      }
      const next: NoteOmsuData = {
        ...cur,
        cells: { ...cur.cells, [a.cellKey]: v },
        cellStatus,
        cellComments,
        omsuApproved,
        cioApproved,
        status: deriveNoteStatus(cellStatus, omsuApproved, cioApproved),
        updatedAt: now(),
      };
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: { ...state.noteOmsuValues[a.munId], [a.templateId]: next },
        },
      };
    }
    case 'NOTE_SIGN_SEND': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      // поячеечная отправка: подписываются только заполненные ячейки-черновики
      const cellStatus = { ...cur.cellStatus };
      let sent = 0;
      a.cellKeys.forEach((k) => {
        const st = cellStatus[k];
        const v = cur.cells[k];
        if ((st === 'draft' || st === 'returned' || !st) && isNoteCellFilled(v)) {
          cellStatus[k] = 'pending_cio';
          sent++;
        }
      });
      if (sent === 0) return state;
      const cellComments = { ...cur.cellComments };
      const omsuApproved = { ...(cur.omsuApproved || {}) };
      const cioApproved = { ...(cur.cioApproved || {}) };
      a.cellKeys.forEach((k) => {
        if (cellStatus[k] === 'pending_cio') {
          delete cellComments[k];
          delete omsuApproved[k];
          delete cioApproved[k];
        }
      });
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: {
              ...cur,
              cellStatus,
              cellComments,
              omsuApproved,
              cioApproved,
              status: deriveNoteStatus(cellStatus, omsuApproved, cioApproved),
              updatedAt: now(),
              signedBy: a.actor,
            },
          },
        },
        history: [...state.history, { at: now(), actor: `ОМСУ (${a.actor})`, action: `Пояснительная записка: ${sent} яч. направлено на согласование ЦИО` }],
      };
    }
    case 'NOTE_RECALL': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      const cellStatus = { ...cur.cellStatus };
      let recalled = 0;
      a.cellKeys.forEach((k) => {
        if (cellStatus[k] === 'pending_cio') { cellStatus[k] = 'draft'; recalled++; }
      });
      if (recalled === 0) return state;
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: {
              ...cur,
              cellStatus,
              status: deriveNoteStatus(cellStatus, cur.omsuApproved, cur.cioApproved),
              updatedAt: now(),
              signedBy: undefined,
            },
          },
        },
        history: [...state.history, { at: now(), actor: `ОМСУ (${a.actor})`, action: `Пояснительная записка: ${recalled} яч. отозвано с согласования` }],
      };
    }
    case 'NOTE_CIO_AGREE':
    case 'NOTE_CIO_APPROVE': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      const cellKeys: string[] = 'cellKeys' in a && Array.isArray((a as any).cellKeys)
        ? (a as any).cellKeys
        : (a as any).cellKey ? [(a as any).cellKey] : [];
      const commentText = ('comment' in a && (a as any).comment) ? (a as any).comment : 'Согласовано';
      const cellStatus = { ...cur.cellStatus };
      const cellComments = { ...cur.cellComments };
      let count = 0;
      cellKeys.forEach((k) => {
        if (cellStatus[k] === 'pending_cio' || cellStatus[k] === 'draft' || cellStatus[k] === 'returned') {
          cellStatus[k] = 'agreed';
          cellComments[k] = commentText;
          count++;
        }
      });
      if (count === 0) return state;
      const derived = deriveNoteStatus(cellStatus, cur.omsuApproved, cur.cioApproved);
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: { ...cur, cellStatus, cellComments, status: derived, updatedAt: now() },
          },
        },
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: `Пояснительная записка: ${count} яч. согласовано («${commentText}»)` }],
      };
    }
    case 'NOTE_CIO_RETURN': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      const cellStatus: Record<string, NoteCellStatus> = { ...cur.cellStatus, [a.cellKey]: 'returned' };
      const cellComments = { ...cur.cellComments, [a.cellKey]: a.comment };
      const omsuApproved = { ...(cur.omsuApproved || {}) };
      const cioApproved = { ...(cur.cioApproved || {}) };
      delete omsuApproved[a.cellKey];
      delete cioApproved[a.cellKey];
      const derived = deriveNoteStatus(cellStatus, omsuApproved, cioApproved);
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: { ...cur, cellStatus, cellComments, omsuApproved, cioApproved, status: derived, updatedAt: now(), signedBy: undefined },
          },
        },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: `Пояснительная записка: замечание ЦИО к ячейке: ${a.comment}`, forRoles: ['omsu'] }],
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: `Пояснительная записка: ячейка возвращена с замечаниями: ${a.comment}` }],
      };
    }
    case 'NOTE_OMSU_APPROVE': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      const omsuApproved = { ...(cur.omsuApproved || {}) };
      let approvedCount = 0;
      a.cellKeys.forEach((k) => {
        const v = cur.cells[k];
        const st = cur.cellStatus[k];
        if (isNoteCellFilled(v) && (st === 'agreed' || st === 'approved' || cur.cellComments[k]?.includes('Согласовано'))) {
          omsuApproved[k] = true;
          approvedCount++;
        }
      });
      if (approvedCount === 0) return state;
      const derived = deriveNoteStatus(cur.cellStatus, omsuApproved, cur.cioApproved);
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: {
              ...cur,
              omsuApproved,
              status: derived,
              updatedAt: now(),
              signedBy: a.actor,
            },
          },
        },
        history: [...state.history, { at: now(), actor: `ОМСУ (${a.actor})`, action: `Пояснительная записка: утверждены данные (зелёный флажок 🟢) для ${approvedCount} яч.` }],
      };
    }
    case 'NOTE_CIO_APPROVE_FLAGS': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      const cioApproved = { ...(cur.cioApproved || {}) };
      let approvedCount = 0;
      a.cellKeys.forEach((k) => {
        if (cur.omsuApproved?.[k] === true) {
          cioApproved[k] = true;
          approvedCount++;
        }
      });
      if (approvedCount === 0) return state;
      const derived = deriveNoteStatus(cur.cellStatus, cur.omsuApproved, cioApproved);
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: {
              ...cur,
              cioApproved,
              status: derived,
              updatedAt: now(),
            },
          },
        },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: `Пояснительная записка: утверждены данные ЦИО/МЭФ (синий флажок 🔵) для ${approvedCount} яч. Допущено к выгрузке.`, forRoles: ['omsu', 'mef'] }],
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: `Пояснительная записка: утверждены данные (синий флажок 🔵) для ${approvedCount} яч. Данные допущены к выгрузке.` }],
      };
    }
    case 'NOTE_CIO_REVOKE': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur) return state;
      const cellKeys: string[] = 'cellKeys' in a && Array.isArray((a as any).cellKeys)
        ? (a as any).cellKeys
        : (a as any).cellKey ? [(a as any).cellKey] : [];
      const cioApproved = { ...(cur.cioApproved || {}) };
      const omsuApproved = { ...(cur.omsuApproved || {}) };
      const cellStatus = { ...cur.cellStatus };
      let revokedCount = 0;
      cellKeys.forEach((k) => {
        if (cioApproved[k] || omsuApproved[k]) {
          delete cioApproved[k];
          if (a.target === 'all') {
            delete omsuApproved[k];
            cellStatus[k] = 'draft';
          }
          revokedCount++;
        }
      });
      if (revokedCount === 0) return state;
      const derived = deriveNoteStatus(cellStatus, omsuApproved, cioApproved);
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: { ...cur, cellStatus, omsuApproved, cioApproved, status: derived, updatedAt: now() },
          },
        },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: `Пояснительная записка: снято утверждение ответственным лицом ЦИО/МЭФ для ${revokedCount} яч.`, forRoles: ['omsu'] }],
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: `Пояснительная записка: снято утверждение для ${revokedCount} яч.` }],
      };
    }
    case 'NOTE_CIO_UNDO_RETURN': {
      const cur = state.noteOmsuValues[a.munId]?.[a.templateId];
      if (!cur || cur.cellStatus[a.cellKey] !== 'returned') return state;
      const cellStatus: Record<string, NoteCellStatus> = { ...cur.cellStatus, [a.cellKey]: 'pending_cio' };
      const cellComments = { ...cur.cellComments };
      delete cellComments[a.cellKey];
      const derived = deriveNoteStatus(cellStatus, cur.omsuApproved, cur.cioApproved);
      return {
        ...state,
        noteOmsuValues: {
          ...state.noteOmsuValues,
          [a.munId]: {
            ...state.noteOmsuValues[a.munId],
            [a.templateId]: { ...cur, cellStatus, cellComments, status: derived, updatedAt: now() },
          },
        },
        history: [...state.history, { at: now(), actor: `ЦИО (${a.actor})`, action: 'Пояснительная записка: возврат ячейки отменён' }],
      };
    }
    case 'NOTE_CAMPAIGN_SCHEDULE':
      return {
        ...state,
        noteCampaign: {
          ...state.noteCampaign,
          startDate: a.startDate,
          deadline: a.deadline,
          period: a.period !== undefined ? a.period : state.noteCampaign.period,
        },
        history: [...state.history, { at: now(), actor: 'Куратор МЭФ', action: `Установлены параметры сбора пояснительной записки: период «${a.period ?? state.noteCampaign.period}» (запуск: ${a.startDate}, окончание: ${a.deadline})` }],
      };
    case 'NOTE_CAMPAIGN_LAUNCH':
      return {
        ...state,
        noteCampaign: { ...state.noteCampaign, status: 'collecting', launchedAt: now() },
        notifications: [...state.notifications, { id: ++notifId, at: now(), text: 'Запущен сбор пояснительной записки', forRoles: ['omsu', 'cio'] }],
        history: [...state.history, { at: now(), actor: 'Куратор МЭФ', action: 'Запущен сбор пояснительной записки' }],
      };
    case 'NOTE_CAMPAIGN_STOP':
      return {
        ...state,
        noteCampaign: { ...state.noteCampaign, status: 'draft' },
        history: [...state.history, { at: now(), actor: 'Куратор МЭФ', action: 'Сбор пояснительной записки остановлен' }],
      };
    default:
      return state;
  }
}

const StoreCtx = createContext<{ state: AppState; dispatch: React.Dispatch<Action> }>({
  state: buildInitialState('ser'),
  dispatch: () => undefined,
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, buildInitialState('ser'));

  // Шедулер: автоматический запуск по дате начала и автоматическое завершение по дате окончания
  useEffect(() => {
    const checkSchedule = () => {
      const nowMs = Date.now();
      const start = state.campaign.startDate ? new Date(state.campaign.startDate) : null;
      const deadline = state.campaign.deadlineMef ? new Date(state.campaign.deadlineMef) : null;
      const startValid = !!start && !isNaN(start.getTime());
      const deadlineValid = !!deadline && !isNaN(deadline.getTime());

      // Автозапуск, если сбор запланирован (и не остановлен вручную), наступила дата начала и дата окончания ещё не прошла
      if (
        (state.campaign.status === 'scheduled' || (state.campaign.status === 'draft' && state.campaign.stoppedBy !== 'manual')) &&
        startValid &&
        nowMs >= start!.getTime() &&
        (!deadlineValid || nowMs < deadline!.getTime())
      ) {
        dispatch({ type: 'CAMPAIGN_LAUNCH', launchedBy: 'scheduler' });
        return;
      }

      // Автоостановка, если сбор в процессе и наступила дата окончания
      if (state.campaign.status === 'collecting' && deadlineValid && nowMs >= deadline!.getTime()) {
        dispatch({ type: 'CAMPAIGN_STOP', stoppedBy: 'scheduler' });
      }
    };

    checkSchedule();
    const timer = setInterval(checkSchedule, 10000);
    return () => clearInterval(timer);
  }, [state.campaign.status, state.campaign.startDate, state.campaign.deadlineMef, state.campaign.stoppedBy]);

  return <StoreCtx.Provider value={{ state, dispatch }}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  return useContext(StoreCtx);
}
