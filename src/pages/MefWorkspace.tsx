import { useState, useEffect, Fragment, useMemo } from 'react';
import { useStore } from '@/lib/store';
import { VALUE_FIELDS, VALUE_GROUPS, getFormulaForField } from '@/lib/types';
import { EMPTY_TREE_FILTER, chevronParents, visibleTree, type TreeFilter } from '@/lib/indTree';
import { IndToolbar, TreeToggle } from '@/components/IndToolbar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Undo2, CheckCircle2, Info, Lock, Send, CheckSquare, ShieldCheck, Calculator, RotateCcw, Flag } from 'lucide-react';
import { CloseIndicatorsModal } from '@/components/CloseIndicatorsModal';
import { fieldTint } from '@/components/ValueColumns';
import { CioStatusBadge } from '@/components/StatusBadge';
import { ValueTip } from '@/components/ValueTip';
import { Input } from '@/components/ui/input';
import { CellInput } from '@/components/CellInput';

const GROUP_HEAD: Record<string, string> = {
  report: 'bg-green-50/70',
  estimate: 'bg-amber-50/70',
  y2027: 'bg-blue-50/70',
  y2028: 'bg-blue-50/70',
  y2029: 'bg-blue-50/70',
};

export function MefWorkspace({ block = 'mun' }: { block?: string }) {
  const isNewLogic = block === 'mun' || block === 'rating_main' || block === 'ukaz_main';
  return isNewLogic ? <MefWorkspaceNew block={block} /> : <MefWorkspaceOld block={block} />;
}

function MefWorkspaceNew({ block = 'mun' }: { block?: string }) {
  const { state } = useStore();
  const [treeFilter, setTreeFilter] = useState<TreeFilter>(EMPTY_TREE_FILTER);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const initialHideOmsu = state.blockSettings[block]?.columnConfig?.mefVisibleCols
    ? !state.blockSettings[block]?.columnConfig?.mefVisibleCols?.includes('omsu')
    : false;
  const [showOmsu, setShowOmsu] = useState(!initialHideOmsu);
  const [closeModalOpen, setCloseModalOpen] = useState(false);

  useEffect(() => {
    const cols = state.blockSettings[block]?.columnConfig?.mefVisibleCols;
    if (cols) {
      setShowOmsu(cols.includes('omsu'));
    }
  }, [block, state.blockSettings[block]?.columnConfig?.mefVisibleCols]);

  const parents = chevronParents(state.indicators);
  const toggleNode = (id: string) => setCollapsed((p) => ({ ...p, [id]: !p[id] }));

  const visible = visibleTree(state.indicators, collapsed, treeFilter);
  const fillable = state.indicators.filter((i) => !i.isGroup);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-lg border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">Рабочее место МЭФ — Согласование прогноза</h2>
            <Badge className="bg-blue-100 text-blue-800 border-blue-300 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-700" /> Режим Администратора
            </Badge>
            {state.campaign.status === 'collecting' ? (
              <Badge className="bg-amber-100 text-amber-800 border-amber-300">Сбор данных запущен</Badge>
            ) : state.campaign.status === 'completed' ? (
              <Badge variant="outline" className="text-slate-600 border-slate-300">Сбор завершён (доступен ввод МЭФ)</Badge>
            ) : (
              <Badge variant="outline" className="text-slate-600 border-slate-300">Сбор не запущен (доступен ввод МЭФ)</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Куратор МЭФ / Администратор: ввод и корректировка значений в любые ячейки (ОМСУ, ЦИО, МЭФ) в любой сбор (в том числе завершённые).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            className="bg-[#1e5c8f] hover:bg-[#1e5c8f]/90 text-white font-medium flex items-center gap-1.5 shadow-xs cursor-pointer"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setCloseModalOpen(true);
            }}
            title="Массовое закрытие ввода и утверждение показателей по ОМСУ и ЦИО"
          >
            <CheckSquare className="h-4 w-4" /> Массовое утверждение
          </Button>
        </div>
      </div>

      <CloseIndicatorsModal
        open={closeModalOpen}
        onOpenChange={setCloseModalOpen}
      />

      <MefTerritoryIndicators
        block={block}
        visible={visible}
        fillable={fillable}
        collapsed={collapsed}
        toggleNode={toggleNode}
        parents={parents}
        treeFilter={treeFilter}
        setTreeFilter={setTreeFilter}
        showOmsu={showOmsu}
        setShowOmsu={setShowOmsu}
      />
    </div>
  );
}

function MefTerritoryIndicators({
  block = 'mun',
  visible,
  fillable,
  collapsed,
  toggleNode,
  parents,
  treeFilter,
  setTreeFilter,
  showOmsu,
  setShowOmsu,
}: any) {
  const { state, dispatch } = useStore();
  const [returnTarget, setReturnTarget] = useState<{ cioId: string; indId: string; munId: string } | null>(null);
  const [comment, setComment] = useState('');

  const [munFilter, setMunFilter] = useState<string>('all');
  const [selectedMuns, setSelectedMuns] = useState<Record<string, boolean>>({});
  const [bulkMsg, setBulkMsg] = useState<string | null>(null);

  let activeOmsus = state.omsus.filter((m) => m.isActive);
  if (munFilter !== 'all') {
    activeOmsus = activeOmsus.filter(o => o.id === munFilter);
  }

  const selectedMunIds = useMemo(() => {
    return Object.keys(selectedMuns).filter((id) => selectedMuns[id]);
  }, [selectedMuns]);

  const isAllSelected = activeOmsus.length > 0 && selectedMunIds.length === activeOmsus.length;

  const toggleSelectAll = (checked: boolean) => {
    if (!checked) {
      setSelectedMuns({});
    } else {
      const next: Record<string, boolean> = {};
      activeOmsus.forEach((m) => { next[m.id] = true; });
      setSelectedMuns(next);
    }
  };

  /** Функционал «Отменить утверждение отмеченных данных» — снимает отметки утверждения (флажки) с отмеченных (выбранных ячеек) */
  const handleRevokeSelected = () => {
    if (selectedMunIds.length === 0) return;
    selectedMunIds.forEach((munId) => {
      visible.forEach((ind: any) => {
        VALUE_FIELDS.forEach((f) => {
          dispatch({ type: 'MEF_UNLOCK_OMSU_VALUE', munId, indId: ind.id, field: f.key });
          dispatch({ type: 'MEF_UNLOCK_CIO_TERR_VALUE', cioId: ind.cioId, indId: ind.id, munId, field: f.key });
        });
      });
    });
    setBulkMsg(`Отметки утверждения (флажки) успешно сняты с отмеченных данных (${selectedMunIds.length} ОМСУ)`);
    setTimeout(() => setBulkMsg(null), 3500);
  };

  /** Функционал «Утвердить отмеченные данные» — проставляет утверждение для отмеченных данных */
  const handleApproveSelected = () => {
    if (selectedMunIds.length === 0) return;
    selectedMunIds.forEach((munId) => {
      visible.forEach((ind: any) => {
        VALUE_FIELDS.forEach((f) => {
          const omsuVal = state.omsuValues[munId]?.[ind.id];
          if (omsuVal && omsuVal[f.key] != null) {
            dispatch({ type: 'MEF_SET_OMSU_VALUE', munId, indId: ind.id, field: f.key, value: omsuVal[f.key] });
          }
          const safeV = state.cioTerritoryValues[ind.cioId]?.[ind.id]?.[munId];
          if (safeV && safeV[f.key] != null) {
            dispatch({ type: 'MEF_SET_CIO_TERR_VALUE', cioId: ind.cioId, indId: ind.id, munId, field: f.key, value: safeV[f.key] });
          }
        });
      });
    });
    setBulkMsg(`Утверждение успешно проставлено для отмеченных данных (${selectedMunIds.length} ОМСУ)`);
    setTimeout(() => setBulkMsg(null), 3500);
  };

  const approvers = state.blockSettings[block]?.approvers || ['omsu', 'cio', 'mef'];
  const hasNote = state.blockSettings[block]?.hasNote || false;

  const configuredCols = state.blockSettings[block]?.columnConfig?.mefVisibleCols;
  const isColOmsu = configuredCols ? configuredCols.includes('omsu') : showOmsu;
  const isColCio = configuredCols ? configuredCols.includes('cio') : true;
  const isColMef = configuredCols ? configuredCols.includes('mef') : true;
  const colSpanPerField = Math.max((isColOmsu ? 1 : 0) + (isColCio ? 1 : 0) + (isColMef ? 1 : 0), 1);
  const noteColsCount = (isColOmsu && approvers.includes('omsu') ? 1 : 0) + (isColCio && approvers.includes('cio') ? 1 : 0) + (isColMef && approvers.includes('mef') ? 1 : 0);

  return (
    <>
      <IndToolbar filter={treeFilter} onChange={setTreeFilter} shown={visible.length} total={fillable.length} hideCioFilter munId={munFilter} onMunChange={setMunFilter} />

      {/* Панель групповых действий с отмеченными данными */}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer select-none font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isAllSelected}
              onChange={(e) => toggleSelectAll(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-0 cursor-pointer"
            />
            <span>Выбрать все ОМСУ</span>
          </label>
          {selectedMunIds.length > 0 && (
            <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-300 font-medium">
              Отмечено: {selectedMunIds.length} из {activeOmsus.length} ОМСУ
            </Badge>
          )}
          <label className="flex items-center gap-2 cursor-pointer select-none text-slate-600 ml-2">
            <input type="checkbox" checked={showOmsu} onChange={(e) => setShowOmsu(e.target.checked)} />
            Показать данные ОМСУ
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedMunIds.length > 0 ? (
            <>
              <Button
                type="button"
                size="sm"
                className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-medium flex items-center gap-1 shadow-xs"
                onClick={handleApproveSelected}
                title="Утвердить отмеченные данные"
              >
                <CheckSquare className="h-3.5 w-3.5" /> Утвердить отмеченные данные
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs bg-white text-rose-700 border-rose-300 hover:bg-rose-50 font-medium flex items-center gap-1 shadow-xs"
                onClick={handleRevokeSelected}
                title="Снимает отметки утверждения (флажки) с отмеченных (выбранных ячеек)"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Отменить утверждение отмеченных данных
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-slate-600 hover:text-slate-900"
                onClick={() => setSelectedMuns({})}
              >
                Снять отметки
              </Button>
            </>
          ) : (
            <span className="text-slate-500 text-[11px] italic">
              Отметьте ОМСУ для применения групповых операций «Утвердить отмеченные данные» и «Отменить утверждение отмеченных данных»
            </span>
          )}
        </div>
      </div>

      {bulkMsg && (
        <div className="mt-2 p-2 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs rounded flex items-center gap-2 animate-in fade-in duration-150">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{bulkMsg}</span>
        </div>
      )}

      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm flex gap-2 mt-3">
        <Info className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
        <span>МЭФ проверяет значения территорий, внесённые ЦИО. Вы можете согласовать данные или внести собственные.</span>
      </div>

      <Card className="mt-4">
        <CardContent className="pt-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th rowSpan={3} className="text-left p-2 align-middle min-w-[220px]">Территория / Показатель</th>
                {VALUE_GROUPS.map((g) => (
                  <th key={g.key} colSpan={g.span * colSpanPerField} className={`text-center p-1.5 border-l border-b ${GROUP_HEAD[g._bg]}`}>
                    {g.label}
                  </th>
                ))}
                {hasNote && noteColsCount > 0 && (
                  <th rowSpan={2} colSpan={noteColsCount} className="text-center p-1.5 border-l border-b bg-amber-50/70 font-semibold text-slate-800">
                    Примечание
                  </th>
                )}
              </tr>
              <tr className="border-b text-xs text-muted-foreground">
                {VALUE_FIELDS.map((f) => (
                  <th key={f.key} colSpan={colSpanPerField} className={`text-center p-1.5 border-l border-b ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`}>
                    {f.label}
                  </th>
                ))}
              </tr>
              <tr className="border-b text-xs text-muted-foreground">
                {VALUE_FIELDS.map((f) => (
                  <Fragment key={f.key}>
                    {isColOmsu && <th className={`text-center p-1.5 font-medium border-l ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`} title="Данные муниципальных образований (прогноз)">ОМСУ</th>}
                    {isColCio && <th className={`text-center p-1.5 font-medium ${!isColOmsu ? 'border-l' : ''} ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`} title="Ведомственные данные (прогноз)">Ведомственные (ЦИО)</th>}
                    {isColMef && <th className={`text-center p-1.5 font-medium ${!isColOmsu && !isColCio ? 'border-l' : ''} ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`} title="Данные министерства экономики (прогноз)">Минэкономики (МЭФ)</th>}
                  </Fragment>
                ))}
                {hasNote && noteColsCount > 0 && (
                  <>
                    {isColOmsu && approvers.includes('omsu') && <th className="text-center p-1.5 font-medium border-l bg-amber-50/50 min-w-[180px]">ОМСУ</th>}
                    {isColCio && approvers.includes('cio') && <th className={`text-center p-1.5 font-medium ${!isColOmsu || !approvers.includes('omsu') ? 'border-l' : ''} bg-amber-50/50 min-w-[180px]`}>ЦИО</th>}
                    {isColMef && approvers.includes('mef') && <th className="text-center p-1.5 font-medium border-l bg-amber-50/50 min-w-[180px]">МЭФ</th>}
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((ind: any) => (
                <Fragment key={ind.id}>
                  <tr className="border-b bg-slate-100">
                    <td colSpan={1 + VALUE_FIELDS.length * colSpanPerField + (hasNote ? noteColsCount : 0)} className="p-2 font-medium">
                      <div className="flex items-center gap-1" style={{ paddingLeft: `${(ind.level - 1) * 16}px` }}>
                        <TreeToggle hasChildren={parents.has(ind.id)} collapsed={!!collapsed[ind.id]} onToggle={() => toggleNode(ind.id)} />
                        <span>{ind.num} {ind.name} <span className="font-normal text-muted-foreground text-xs ml-2">({ind.unit})</span></span>
                        {ind.closed && (
                          <Badge variant="outline" className="ml-2 text-red-700 bg-red-50 border-red-200 text-xs inline-flex items-center gap-1 font-normal">
                            <Lock className="w-3 h-3" /> Закрыт от ввода
                          </Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                  {!collapsed[ind.id] && activeOmsus.map((omsu) => {
                    const cioId = ind.cioId;
                    const isIndClosed = !!ind.closed || (Array.isArray(ind.closedForOmsuIds) && ind.closedForOmsuIds.includes(omsu.id));
                    const v = state.cioTerritoryValues[cioId]?.[ind.id]?.[omsu.id];
                    if (!v && !showOmsu) return null;
                    const safeV = v || { v2023: null, v2024: null, v2025: null, v2026: null, cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null, status: 'not_filled', updatedAt: null };

                    const mefV = state.mefTerritoryValues[cioId]?.[ind.id]?.[omsu.id] || { v2023: null, v2024: null, v2025: null, v2026: null, cons2027: null, base2027: null, cons2028: null, base2028: null, cons2029: null, base2029: null, status: 'not_filled', updatedAt: null };
                    const omsuVal = state.omsuValues[omsu.id]?.[ind.id];
                    return (
                      <tr key={omsu.id} className={`border-b ${safeV.status === 'pending_mef' ? 'bg-amber-50/60' : 'hover:bg-slate-50'}`}>
                        <td className="p-2 font-medium pl-6">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={!!selectedMuns[omsu.id]}
                              onChange={(e) => setSelectedMuns((prev) => ({ ...prev, [omsu.id]: e.target.checked }))}
                              className="rounded border-slate-300 text-blue-600 focus:ring-0 cursor-pointer h-3.5 w-3.5"
                              title={`Отметить ${omsu.name}`}
                            />
                            <span>{omsu.name}</span>
                            {isIndClosed && (
                              <span className="text-[10px] px-1 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">Закрыт</span>
                            )}
                          </div>
                        </td>
                        {VALUE_FIELDS.map((f) => {
                          const cellFormula = getFormulaForField(ind, f.key);
                          const isFormulaLocked = !!cellFormula;
                          const isOmsuHardLocked = !!omsuVal?.hardLockedFields?.[f.key];
                          const isOmsuLocked = isOmsuHardLocked || !!omsuVal?.lockedFields?.[f.key] || (!!omsuVal?.lockedByMef && (f.key === 'v2026' || f.key === 'v2025' || f.key.startsWith('cons') || f.key.startsWith('base')));
                          const isCioHardLocked = !!safeV?.hardLockedFields?.[f.key];
                          const isCioLocked = isCioHardLocked || !!safeV?.lockedFields?.[f.key] || (!!safeV?.lockedByMef && (f.key === 'v2026' || f.key === 'v2025' || f.key.startsWith('cons') || f.key.startsWith('base')));

                          return (
                            <Fragment key={f.key}>
                              {isColOmsu && (
                                <td className={`p-1.5 text-center border-l ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                  <div className="flex flex-col items-center gap-1">
                                    <CellInput
                                      disabled={isIndClosed || isFormulaLocked || isOmsuHardLocked}
                                      className={`h-8 w-[76px] px-1 font-medium ${isIndClosed
                                          ? 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                                          : isFormulaLocked
                                            ? 'bg-slate-100 text-slate-600 border-slate-300 cursor-not-allowed font-mono'
                                            : isOmsuHardLocked
                                              ? 'bg-blue-50/70 text-blue-950 font-bold border-blue-500 ring-1 ring-blue-400 cursor-not-allowed'
                                              : isOmsuLocked
                                                ? 'bg-emerald-50/60 text-emerald-950 font-bold border-emerald-500 ring-1 ring-emerald-400'
                                                : 'bg-white border-amber-300'
                                        }`}
                                      placeholder="—"
                                      value={omsuVal?.[f.key] ?? null}
                                      onChange={(val) => {
                                        dispatch({
                                          type: 'MEF_SET_OMSU_VALUE',
                                          munId: omsu.id,
                                          indId: ind.id,
                                          field: f.key,
                                          value: val,
                                        });
                                      }}
                                      title={
                                        isIndClosed
                                          ? 'Показатель закрыт от ввода и согласования'
                                          : isFormulaLocked
                                            ? `Значение рассчитывается по формуле: ${cellFormula}`
                                            : isOmsuLocked
                                              ? 'Значение введено МЭФ (заблокировано для ОМСУ)'
                                              : 'Ввод значения ОМСУ куратором МЭФ с автосогласованием'
                                      }
                                    />
                                    {isIndClosed ? (
                                      <span className="text-[10px] text-red-600 font-medium flex items-center gap-0.5">
                                        <Lock className="w-2.5 h-2.5" /> Закрыт
                                      </span>
                                    ) : isFormulaLocked ? (
                                      <span className="text-[10px] text-blue-700 font-medium flex items-center gap-0.5 bg-blue-50 px-1 rounded border border-blue-200" title={`Формула: ${cellFormula}`}>
                                        <Calculator className="w-2.5 h-2.5" /> Формула
                                      </span>
                                    ) : isOmsuLocked ? (
                                      <div className="flex flex-col items-center gap-0.5 mt-0.5">
                                        <span className={`text-[10px] font-semibold flex items-center gap-0.5 px-1 rounded whitespace-nowrap ${isOmsuHardLocked
                                            ? 'text-blue-800 bg-blue-100/70'
                                            : 'text-emerald-800 bg-emerald-100/70'
                                          }`}>
                                          <Flag className={`w-3 h-3 ${isOmsuHardLocked ? 'text-blue-600 fill-blue-600' : 'text-emerald-600 fill-emerald-600'}`} />
                                          {isOmsuHardLocked ? 'Утверждено (нельзя отклонить)' : 'Согласовано'}
                                        </span>
                                        {!isOmsuHardLocked && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-5 text-[9px] px-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                            onClick={() => dispatch({ type: 'MEF_UNLOCK_OMSU_VALUE', munId: omsu.id, indId: ind.id, field: f.key })}
                                            title="Снять блокировку МЭФ и вернуть право редактирования ОМСУ"
                                          >
                                            <Undo2 className="h-3 w-3 mr-0.5" /> Вернуть ОМСУ
                                          </Button>
                                        )}
                                      </div>
                                    ) : (
                                      omsuVal && omsuVal[f.key] != null && (
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-5 text-[9px] px-1.5 mt-0.5 text-purple-700 border-purple-200 hover:bg-purple-50"
                                          onClick={() => dispatch({ type: 'MEF_SET_OMSU_VALUE', munId: omsu.id, indId: ind.id, field: f.key, value: omsuVal[f.key] })}
                                          title="Автосогласовать и заблокировать для ОМСУ"
                                        >
                                          <Lock className="h-3 w-3 mr-0.5" /> Заблокировать
                                        </Button>
                                      )
                                    )}
                                  </div>
                                </td>
                              )}
                              {isColCio && (
                                <td className={`p-1.5 text-center ${!isColOmsu ? 'border-l' : ''} ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                  <div className="flex flex-col items-center gap-1">
                                    <CellInput
                                      disabled={isIndClosed || isFormulaLocked || isCioHardLocked}
                                      className={`h-8 w-[76px] px-1 font-medium ${isIndClosed
                                          ? 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                                          : isFormulaLocked
                                            ? 'bg-slate-100 text-slate-600 border-slate-300 cursor-not-allowed font-mono'
                                            : isCioHardLocked
                                              ? 'bg-blue-50/70 text-blue-950 font-bold border-blue-500 ring-1 ring-blue-400 cursor-not-allowed'
                                              : isCioLocked
                                                ? 'bg-emerald-50/60 text-emerald-950 font-bold border-emerald-500 ring-1 ring-emerald-400'
                                                : 'bg-white border-blue-300'
                                        }`}
                                      placeholder="—"
                                      value={safeV[f.key] ?? null}
                                      onChange={(val) => {
                                        dispatch({
                                          type: 'MEF_SET_CIO_TERR_VALUE',
                                          cioId,
                                          indId: ind.id,
                                          munId: omsu.id,
                                          field: f.key,
                                          value: val,
                                        });
                                      }}
                                      title={
                                        isIndClosed
                                          ? 'Показатель закрыт от ввода и согласования'
                                          : isFormulaLocked
                                            ? `Значение рассчитывается по формуле: ${cellFormula}`
                                            : isCioLocked
                                              ? 'Значение введено МЭФ (заблокировано для ЦИО)'
                                              : 'Ввод значения ЦИО куратором МЭФ с автосогласованием'
                                      }
                                    />
                                    {isIndClosed ? (
                                      <span className="text-[10px] text-red-600 font-medium flex items-center gap-0.5">
                                        <Lock className="w-2.5 h-2.5" /> Закрыт
                                      </span>
                                    ) : isFormulaLocked ? (
                                      <span className="text-[10px] text-blue-700 font-medium flex items-center gap-0.5 bg-blue-50 px-1 rounded border border-blue-200" title={`Формула: ${cellFormula}`}>
                                        <Calculator className="w-2.5 h-2.5" /> Формула
                                      </span>
                                    ) : isCioLocked ? (
                                      <div className="flex flex-col items-center gap-0.5 mt-0.5">
                                        <span className={`text-[10px] font-semibold flex items-center gap-0.5 px-1 rounded whitespace-nowrap ${isCioHardLocked
                                            ? 'text-blue-800 bg-blue-100/70'
                                            : 'text-emerald-800 bg-emerald-100/70'
                                          }`}>
                                          <Flag className={`w-3 h-3 ${isCioHardLocked ? 'text-blue-600 fill-blue-600' : 'text-emerald-600 fill-emerald-600'}`} />
                                          {isCioHardLocked ? 'Утверждено (нельзя отклонить)' : 'Согласовано'}
                                        </span>
                                        {!isCioHardLocked && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-5 text-[9px] px-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                            onClick={() => dispatch({ type: 'MEF_UNLOCK_CIO_TERR_VALUE', cioId, indId: ind.id, munId: omsu.id, field: f.key })}
                                            title="Снять блокировку МЭФ и вернуть право редактирования ЦИО"
                                          >
                                            <Undo2 className="h-3 w-3 mr-0.5" /> Вернуть ЦИО
                                          </Button>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex flex-col items-center gap-1">
                                        <CioStatusBadge status={safeV.status} />
                                        {safeV.status === 'pending_mef' && (
                                          <div className="flex gap-1 mt-0.5">
                                            <Button size="icon-sm" variant="outline" className="h-6 w-6 text-green-600 hover:text-green-700" onClick={() => dispatch({ type: 'MEF_TERR_APPROVE', indId: ind.id, cioId, munId: omsu.id, actor: 'МЭФ' })} title="Согласовать">
                                              <CheckCircle2 className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button size="icon-sm" variant="outline" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => { setReturnTarget({ cioId, indId: ind.id, munId: omsu.id }); setComment(''); }} title="Вернуть">
                                              <Undo2 className="h-3.5 w-3.5" />
                                            </Button>
                                          </div>
                                        )}
                                        {safeV.status === 'approved' && (
                                          <div className="flex gap-1 mt-0.5">
                                            <Button size="icon-sm" variant="outline" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => { setReturnTarget({ cioId, indId: ind.id, munId: omsu.id }); setComment(''); }} title="Вернуть">
                                              <Undo2 className="h-3.5 w-3.5" />
                                            </Button>
                                          </div>
                                        )}
                                        {safeV.status !== 'approved' && safeV[f.key] != null && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-5 text-[9px] px-1.5 mt-0.5 text-purple-700 border-purple-200 hover:bg-purple-50"
                                            onClick={() => dispatch({ type: 'MEF_SET_CIO_TERR_VALUE', cioId, indId: ind.id, munId: omsu.id, field: f.key, value: safeV[f.key] })}
                                            title="Автосогласовать и заблокировать для ЦИО"
                                          >
                                            <Lock className="h-3 w-3 mr-0.5" /> Заблокировать
                                          </Button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              )}
                              {isColMef && (
                                <td className={`p-1.5 text-center ${!isColOmsu && !isColCio ? 'border-l' : ''} ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                  <div className="flex flex-col items-center gap-1">
                                    {(() => {
                                      const hasCioDiff = safeV[f.key] != null && mefV[f.key] != null && String(safeV[f.key]) !== String(mefV[f.key]);
                                      return (
                                        <div className="relative flex items-center justify-center">
                                          <CellInput
                                            disabled={isIndClosed || isFormulaLocked}
                                            className={`h-8 w-[76px] px-1 font-medium ${isIndClosed
                                                ? 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                                                : isFormulaLocked
                                                  ? 'bg-slate-100 text-slate-600 border-slate-300 cursor-not-allowed font-mono'
                                                  : hasCioDiff
                                                    ? 'bg-amber-50/50 border-amber-400 text-amber-950 font-semibold'
                                                    : 'bg-white border-amber-300'
                                              }`}
                                            placeholder="—"
                                            value={mefV[f.key] ?? null}
                                            onChange={(val) => dispatch({ type: 'MEF_TERR_SET_VALUE', indId: ind.id, cioId, munId: omsu.id, field: f.key, value: val })}
                                            title={
                                              isIndClosed
                                                ? 'Показатель закрыт от ввода и согласования'
                                                : isFormulaLocked
                                                  ? `Значение рассчитывается по формуле: ${cellFormula}`
                                                  : hasCioDiff
                                                    ? `Расхождение с ведомственными данными ЦИО (${safeV[f.key]})`
                                                    : 'Значение МЭФ (доступно для редактирования МЭФ и Администратором)'
                                            }
                                          />
                                          {hasCioDiff && (
                                            <span
                                              className="absolute -right-3 top-1 text-amber-600 font-bold text-xs"
                                              title={`Расхождение с данными ЦИО: у ЦИО [${safeV[f.key]}], у МЭФ [${mefV[f.key]}]`}
                                            >
                                              ⚠
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })()}
                                    {isIndClosed ? (
                                      <span className="text-[10px] text-red-600 font-medium flex items-center gap-0.5">
                                        <Lock className="w-2.5 h-2.5" /> Закрыт
                                      </span>
                                    ) : isFormulaLocked ? (
                                      <span className="text-[10px] text-blue-700 font-medium flex items-center gap-0.5 bg-blue-50 px-1 rounded border border-blue-200" title={`Формула: ${cellFormula}`}>
                                        <Calculator className="w-2.5 h-2.5" /> Формула
                                      </span>
                                    ) : (
                                      <>
                                        {mefV[f.key] !== null && mefV.status === 'draft' && (
                                          <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 mt-1 text-blue-600 hover:text-blue-700" onClick={() => dispatch({ type: 'MEF_TERR_SEND_OWN', indId: ind.id, cioId, munId: omsu.id })} title="Сохранить значение МЭФ">
                                            <Send className="h-3 w-3 mr-1" /> Сохранить
                                          </Button>
                                        )}
                                        {mefV.status === 'sent' && (
                                          <div className="flex flex-col items-center gap-1 mt-1">
                                            <span className="text-[10px] text-amber-600 leading-tight">Отправлено</span>
                                            <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 text-red-500 hover:text-red-600" onClick={() => dispatch({ type: 'MEF_TERR_RECALL_OWN', indId: ind.id, cioId, munId: omsu.id })} title="Отозвать">
                                              <Undo2 className="h-3 w-3 mr-1" /> Отозвать
                                            </Button>
                                          </div>
                                        )}
                                        {mefV.status === 'approved' && (
                                          <div className="flex flex-col items-center gap-1 mt-1">
                                            <span className="text-[10px] text-green-600 flex items-center gap-0.5"><Lock className="w-3 h-3" /> Сохранено</span>
                                            <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 text-red-500 hover:text-red-600" onClick={() => dispatch({ type: 'MEF_TERR_RECALL_OWN', indId: ind.id, cioId, munId: omsu.id })} title="Отозвать">
                                              <Undo2 className="h-3 w-3 mr-1" /> Отозвать
                                            </Button>
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </td>
                              )}
                            </Fragment>
                          );
                        })}
                        {/* Примечание (последний столбец) */}
                        {hasNote && noteColsCount > 0 && (
                          <>
                            {isColOmsu && approvers.includes('omsu') && (
                              <td className="p-1.5 text-xs border-l text-slate-700 bg-amber-50/10 align-middle">
                                {omsuVal?.note || <span className="text-muted-foreground">—</span>}
                              </td>
                            )}
                            {isColCio && approvers.includes('cio') && (
                              <td className={`p-1.5 text-xs ${!isColOmsu || !approvers.includes('omsu') ? 'border-l' : ''} text-slate-700 bg-amber-50/10 align-middle`}>
                                {safeV.note || <span className="text-muted-foreground">—</span>}
                              </td>
                            )}
                            {isColMef && approvers.includes('mef') && (
                              <td className="p-1.5 text-xs border-l text-slate-700 bg-amber-50/10 align-middle min-w-[160px]">
                                <Input
                                  type="text"
                                  placeholder="Примечание МЭФ..."
                                  className="h-8 text-xs bg-white min-w-[140px]"
                                  value={mefV.note || ''}
                                  onChange={(e) =>
                                    dispatch({
                                      type: 'SET_INDICATOR_NOTE',
                                      indId: ind.id,
                                      cioId,
                                      munId: omsu.id,
                                      target: 'mef',
                                      note: e.target.value,
                                    })
                                  }
                                />
                              </td>
                            )}
                          </>
                        )}
                      </tr>
                    );
                  })}
                </Fragment>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={!!returnTarget} onOpenChange={(v) => !v && setReturnTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Возврат территории на доработку ЦИО</DialogTitle></DialogHeader>
          <Textarea placeholder="Комментарий для ЦИО (обязательно)" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnTarget(null)}>Отмена</Button>
            <Button variant="destructive" disabled={!comment.trim()} onClick={() => { if (returnTarget) dispatch({ type: 'MEF_TERR_RETURN', cioId: returnTarget.cioId, indId: returnTarget.indId, munId: returnTarget.munId, actor: 'МЭФ', comment: comment.trim() }); setReturnTarget(null); }}>Вернуть на доработку</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function MefWorkspaceOld({ block = 'mun' }: { block?: string }) {
  const { state, dispatch } = useStore();
  const [treeFilter, setTreeFilter] = useState<TreeFilter>(EMPTY_TREE_FILTER);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [returnTarget, setReturnTarget] = useState<{ cioId: string; indId: string } | null>(null);
  const [comment, setComment] = useState('');
  const [closeModalOpen, setCloseModalOpen] = useState(false);

  const approvers = state.blockSettings[block]?.approvers || ['cio', 'mef'];
  const hasNote = state.blockSettings[block]?.hasNote || false;
  const noteColsCount = (approvers.includes('cio') ? 1 : 0) + (approvers.includes('mef') ? 1 : 0);

  const visible = visibleTree(state.indicators, collapsed, treeFilter);
  const parents = chevronParents(state.indicators);
  const toggleNode = (id: string) => setCollapsed((p) => ({ ...p, [id]: !p[id] }));
  const fillable = state.indicators.filter((i) => !i.isGroup);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">Согласование показателей ЦИО</h2>
            <Badge className="bg-blue-100 text-blue-800 border-blue-300 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-blue-700" /> Режим Администратора
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">Проверка и утверждение данных ЦИО.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            className="bg-[#1e5c8f] hover:bg-[#1e5c8f]/90 text-white font-medium flex items-center gap-1.5 shadow-xs cursor-pointer"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setCloseModalOpen(true);
            }}
            title="Массовое закрытие ввода и утверждение показателей по ОМСУ и ЦИО"
          >
            <CheckSquare className="h-4 w-4" /> Массовое утверждение
          </Button>
        </div>
      </div>

      <CloseIndicatorsModal
        open={closeModalOpen}
        onOpenChange={setCloseModalOpen}
      />
      <IndToolbar filter={treeFilter} onChange={setTreeFilter} shown={visible.length} total={fillable.length} />
      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm flex gap-2">
        <Info className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
        <span>МЭФ проверяет значения, внесённые ЦИО. Вы можете согласовать данные или внести собственные.</span>
      </div>

      <Card>
        <CardContent className="pt-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th rowSpan={3} className="text-left p-2 align-middle min-w-[220px]">Показатель / ЦИО</th>
                {VALUE_GROUPS.map((g) => (
                  <th key={g.key} colSpan={g.span * 2} className={`text-center p-1.5 border-l border-b ${GROUP_HEAD[g._bg]}`}>
                    {g.label}
                  </th>
                ))}
                {hasNote && noteColsCount > 0 && (
                  <th rowSpan={2} colSpan={noteColsCount} className="text-center p-1.5 border-l border-b bg-amber-50/70 font-semibold text-slate-800">
                    Примечание
                  </th>
                )}
              </tr>
              <tr className="border-b text-xs text-muted-foreground">
                {VALUE_FIELDS.map((f) => (
                  <th key={f.key} colSpan={2} className={`text-center p-1.5 border-l border-b ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`}>
                    {f.label}
                  </th>
                ))}
              </tr>
              <tr className="border-b text-xs text-muted-foreground">
                {VALUE_FIELDS.map((f) => (
                  <Fragment key={f.key}>
                    <th className={`text-center p-1.5 font-medium border-l ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`}>ЦИО</th>
                    <th className={`text-center p-1.5 font-medium ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`}>МЭФ</th>
                  </Fragment>
                ))}
                {hasNote && noteColsCount > 0 && (
                  <>
                    {approvers.includes('cio') && <th className="text-center p-1.5 font-medium border-l bg-amber-50/50 min-w-[180px]">ЦИО</th>}
                    {approvers.includes('mef') && <th className="text-center p-1.5 font-medium border-l bg-amber-50/50 min-w-[180px]">МЭФ</th>}
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {visible.map((ind: any) => {
                if (ind.isGroup) {
                  return (
                    <tr key={ind.id} className="border-b bg-slate-50/80">
                      <td colSpan={1 + VALUE_FIELDS.length * 2 + (hasNote ? noteColsCount : 0)} className="p-2 align-middle">
                        <span className="flex items-center gap-1 font-semibold text-slate-700" style={{ paddingLeft: `${(ind.level - 1) * 18}px` }}>
                          <TreeToggle hasChildren={parents.has(ind.id)} collapsed={!!collapsed[ind.id]} onToggle={() => toggleNode(ind.id)} />
                          <span><span className="mr-1 text-slate-400">▸</span>{ind.num}. {ind.name}</span>
                        </span>
                      </td>
                    </tr>
                  );
                }

                const cioVals = state.cioValues[ind.id] || {};
                const ciosWithData = Object.entries(cioVals).filter(([_, v]) => v.v2026 !== null || v.status !== 'not_filled');

                return (
                  <Fragment key={ind.id}>
                    {ciosWithData.length === 0 ? (
                      <tr className="border-b hover:bg-slate-50">
                        <td className="p-2" colSpan={1 + VALUE_FIELDS.length * 2 + (hasNote ? noteColsCount : 0)}>
                          <div className="flex items-start gap-1" style={{ paddingLeft: `${(ind.level - 1) * 18}px` }}>
                            <TreeToggle hasChildren={parents.has(ind.id)} collapsed={!!collapsed[ind.id]} onToggle={() => toggleNode(ind.id)} />
                            <div>
                              <span className="font-medium text-slate-500">{ind.num} {ind.name} <span className="font-normal">({ind.unit})</span></span>
                              <div className="text-xs text-slate-400">Нет данных от ЦИО</div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      ciosWithData.map(([cioId, v], ri) => {
                        const cioObj = state.cios.find((c) => c.id === cioId);
                        const mefV = state.mefValues[ind.id]?.[cioId] || { ...v, status: 'not_filled', updatedAt: null };
                        return (
                          <tr key={cioId} className={`border-b ${v.status === 'pending_mef' ? 'bg-amber-50/60' : 'hover:bg-slate-50'}`}>
                            <td className="p-2 align-top">
                              <div className="flex items-start gap-1" style={{ paddingLeft: `${(ind.level - 1) * 18}px` }}>
                                {ri === 0 && (
                                  <span className="mt-0.5 inline-flex shrink-0">
                                    <TreeToggle hasChildren={parents.has(ind.id)} collapsed={!!collapsed[ind.id]} onToggle={() => toggleNode(ind.id)} />
                                  </span>
                                )}
                                <div>
                                  {ri === 0 && (
                                    <span className="font-medium">
                                      {ind.num} {ind.name} <span className="font-normal text-muted-foreground">({ind.unit})</span>
                                      {ind.closed && (
                                        <Badge variant="outline" className="ml-2 text-red-700 bg-red-50 border-red-200 text-xs inline-flex items-center gap-1 font-normal">
                                          <Lock className="w-3 h-3" /> Закрыт от ввода
                                        </Badge>
                                      )}
                                      <br />
                                    </span>
                                  )}
                                  <span className="text-sm font-semibold text-slate-700">ЦИО: {cioObj?.short || cioId}</span>
                                </div>
                              </div>
                            </td>
                            {VALUE_FIELDS.map((f) => {
                              const isForecastField = f.key.startsWith('cons') || f.key.startsWith('base');
                              const isTargetField = f.key === 'v2026' || f.key === 'v2025' || isForecastField;
                              const isIndClosed = !!ind.closed;
                              const cellFormula = getFormulaForField(ind, f.key);
                              const isFormulaLocked = !!cellFormula;
                              const isCioHardLocked = !!v?.hardLockedFields?.[f.key];
                              const isCioLocked = isCioHardLocked || !!v.lockedByMef || !!v.lockedFields?.[f.key];
                              return (
                                <Fragment key={f.key}>
                                  <td className={`p-1.5 text-center border-l ${isTargetField ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                    {isTargetField ? (
                                      <div className="flex flex-col items-center gap-1">
                                        <CellInput
                                          disabled={isIndClosed || isFormulaLocked || isCioHardLocked}
                                          className={`h-8 w-[76px] px-1 font-medium ${isIndClosed
                                              ? 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                                              : isFormulaLocked
                                                ? 'bg-slate-100 text-slate-600 border-slate-300 cursor-not-allowed font-mono'
                                                : isCioHardLocked
                                                  ? 'bg-blue-50/70 text-blue-950 font-bold border-blue-500 ring-1 ring-blue-400 cursor-not-allowed'
                                                  : isCioLocked
                                                    ? 'bg-emerald-50/60 text-emerald-950 font-bold border-emerald-500 ring-1 ring-emerald-400'
                                                    : 'bg-white border-blue-300'
                                            }`}
                                          placeholder="—"
                                          value={v[f.key] ?? null}
                                          onChange={(val) => {
                                            dispatch({
                                              type: 'MEF_SET_CIO_OWN_VALUE',
                                              cioIndId: ind.id,
                                              cioId,
                                              field: f.key,
                                              value: val,
                                            });
                                          }}
                                          title={
                                            isIndClosed
                                              ? 'Показатель закрыт от ввода и согласования'
                                              : isFormulaLocked
                                                ? `Значение рассчитывается по формуле: ${cellFormula}`
                                                : isCioLocked
                                                  ? 'Значение введено МЭФ (заблокировано для ЦИО)'
                                                  : 'Ввод значения ЦИО куратором МЭФ с автосогласованием'
                                          }
                                        />
                                        {isIndClosed ? (
                                          <span className="text-[10px] text-red-600 font-medium flex items-center gap-0.5">
                                            <Lock className="w-2.5 h-2.5" /> Закрыт
                                          </span>
                                        ) : isFormulaLocked ? (
                                          <span className="text-[10px] text-blue-700 font-medium flex items-center gap-0.5 bg-blue-50 px-1 rounded border border-blue-200" title={`Формула: ${cellFormula}`}>
                                            <Calculator className="w-2.5 h-2.5" /> Формула
                                          </span>
                                        ) : isCioLocked ? (
                                          <div className="flex flex-col items-center gap-0.5 mt-0.5">
                                            <span className={`text-[10px] font-semibold flex items-center gap-0.5 px-1 rounded ${isCioHardLocked
                                                ? 'text-blue-800 bg-blue-100/70'
                                                : 'text-emerald-800 bg-emerald-100/70'
                                              }`}>
                                              <Flag className={`w-3 h-3 ${isCioHardLocked ? 'text-blue-600 fill-blue-600' : 'text-emerald-600 fill-emerald-600'}`} />
                                              {isCioHardLocked ? 'Утверждено (нельзя отклонить)' : 'Согласовано'}
                                            </span>
                                            {!isCioHardLocked && (
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-5 text-[9px] px-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                                                onClick={() => dispatch({ type: 'MEF_UNLOCK_CIO_OWN_VALUE', cioIndId: ind.id, cioId, field: f.key })}
                                                title="Снять блокировку МЭФ и вернуть ЦИО право редактирования"
                                              >
                                                <Undo2 className="h-3 w-3 mr-0.5" /> Вернуть ЦИО
                                              </Button>
                                            )}
                                          </div>
                                        ) : (
                                          <div className="flex flex-col items-center gap-1">
                                            <CioStatusBadge status={v.status} />
                                            {v.status === 'pending_mef' && (
                                              <div className="flex gap-1 mt-0.5">
                                                <Button size="icon-sm" variant="outline" className="h-6 w-6 text-green-600 hover:text-green-700" onClick={() => dispatch({ type: 'MEF_APPROVE', cioIndId: ind.id, cioId, actor: 'МЭФ' })} title="Согласовать">
                                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                                </Button>
                                                <Button size="icon-sm" variant="outline" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => { setReturnTarget({ cioId, indId: ind.id }); setComment(''); }} title="Вернуть">
                                                  <Undo2 className="h-3.5 w-3.5" />
                                                </Button>
                                              </div>
                                            )}
                                            {v.status === 'approved' && (
                                              <div className="flex gap-1 mt-0.5">
                                                <Button size="icon-sm" variant="outline" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => { setReturnTarget({ cioId, indId: ind.id }); setComment(''); }} title="Вернуть">
                                                  <Undo2 className="h-3.5 w-3.5" />
                                                </Button>
                                              </div>
                                            )}
                                            {v.status !== 'approved' && v[f.key] != null && (
                                              <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-5 text-[9px] px-1.5 mt-0.5 text-purple-700 border-purple-200 hover:bg-purple-50"
                                                onClick={() => dispatch({ type: 'MEF_SET_CIO_OWN_VALUE', cioIndId: ind.id, cioId, field: f.key, value: v[f.key] })}
                                                title="Автосогласовать и заблокировать для ЦИО"
                                              >
                                                <Lock className="h-3 w-3 mr-0.5" /> Заблокировать
                                              </Button>
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className={mefV[f.key] !== null && v[f.key] !== null && mefV[f.key] !== v[f.key] ? 'text-red-600 font-bold' : ''}>
                                        <ValueTip value={v[f.key]} updatedAt={v.updatedAt} author={v.signedBy ?? 'Ответственный'} />
                                      </div>
                                    )}
                                  </td>
                                  <td className={`p-1.5 text-center ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                    <div className="flex flex-col items-center gap-1">
                                      <CellInput
                                        disabled={isIndClosed || isFormulaLocked}
                                        className={`h-8 w-[76px] px-1 font-medium ${isIndClosed
                                            ? 'bg-slate-100 text-slate-400 border-slate-300 cursor-not-allowed'
                                            : isFormulaLocked
                                              ? 'bg-slate-100 text-slate-600 border-slate-300 cursor-not-allowed font-mono'
                                              : 'bg-white border-amber-300'
                                          }`}
                                        placeholder="—"
                                        value={mefV[f.key] ?? null}
                                        onChange={(val) => dispatch({ type: 'MEF_SET_OWN', cioIndId: ind.id, cioId, field: f.key, value: val })}
                                        title={
                                          isIndClosed
                                            ? 'Показатель закрыт от ввода и согласования'
                                            : isFormulaLocked
                                              ? `Значение рассчитывается по формуле: ${cellFormula}`
                                              : 'Значение МЭФ (доступно для редактирования МЭФ и Администратором)'
                                        }
                                      />
                                      {isIndClosed ? (
                                        <span className="text-[10px] text-red-600 font-medium flex items-center gap-0.5">
                                          <Lock className="w-2.5 h-2.5" /> Закрыт
                                        </span>
                                      ) : isFormulaLocked ? (
                                        <span className="text-[10px] text-blue-700 font-medium flex items-center gap-0.5 bg-blue-50 px-1 rounded border border-blue-200" title={`Формула: ${cellFormula}`}>
                                          <Calculator className="w-2.5 h-2.5" /> Формула
                                        </span>
                                      ) : (
                                        <>
                                          {mefV[f.key] !== null && mefV.status === 'draft' && (
                                            <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 mt-1 text-blue-600 hover:text-blue-700" onClick={() => dispatch({ type: 'MEF_SEND_OWN', cioIndId: ind.id, cioId })} title="Сохранить значение МЭФ">
                                              <Send className="h-3 w-3 mr-1" /> Сохранить
                                            </Button>
                                          )}
                                          {mefV.status === 'sent' && (
                                            <div className="flex flex-col items-center gap-1 mt-1">
                                              <span className="text-[10px] text-amber-600 leading-tight">Отправлено</span>
                                              <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 text-red-500 hover:text-red-600" onClick={() => dispatch({ type: 'MEF_RECALL_OWN', cioIndId: ind.id, cioId })} title="Отозвать">
                                                <Undo2 className="h-3 w-3 mr-1" /> Отозвать
                                              </Button>
                                            </div>
                                          )}
                                          {mefV.status === 'approved' && (
                                            <div className="flex flex-col items-center gap-1 mt-1">
                                              <span className="text-[10px] text-green-600 flex items-center gap-0.5"><Lock className="w-3 h-3" /> Сохранено</span>
                                              <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 text-red-500 hover:text-red-600" onClick={() => dispatch({ type: 'MEF_RECALL_OWN', cioIndId: ind.id, cioId })} title="Отозвать">
                                                <Undo2 className="h-3 w-3 mr-1" /> Отозвать
                                              </Button>
                                            </div>
                                          )}
                                        </>
                                      )}
                                    </div>
                                  </td>
                                </Fragment>
                              );
                            })}
                            {hasNote && noteColsCount > 0 && (
                              <>
                                {approvers.includes('cio') && (
                                  <td className="p-1.5 text-xs border-l text-slate-700 bg-amber-50/10 align-middle">
                                    {v.note || <span className="text-muted-foreground">—</span>}
                                  </td>
                                )}
                                {approvers.includes('mef') && (
                                  <td className="p-1.5 text-xs border-l text-slate-700 bg-amber-50/10 align-middle min-w-[160px]">
                                    <Input
                                      type="text"
                                      placeholder="Примечание МЭФ..."
                                      className="h-8 text-xs bg-white min-w-[140px]"
                                      value={mefV.note || ''}
                                      onChange={(e) =>
                                        dispatch({
                                          type: 'SET_INDICATOR_NOTE',
                                          indId: ind.id,
                                          cioId,
                                          target: 'mef',
                                          note: e.target.value,
                                        })
                                      }
                                    />
                                  </td>
                                )}
                              </>
                            )}
                          </tr>
                        );
                      })
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={!!returnTarget} onOpenChange={(v) => !v && setReturnTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Возврат показателя на доработку ЦИО</DialogTitle></DialogHeader>
          <Textarea placeholder="Комментарий для ЦИО (обязательно)" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnTarget(null)}>Отмена</Button>
            <Button variant="destructive" disabled={!comment.trim()} onClick={() => { if (returnTarget) dispatch({ type: 'MEF_RETURN', cioId: returnTarget.cioId, cioIndId: returnTarget.indId, actor: 'МЭФ', comment: comment.trim() }); setReturnTarget(null); }}>Вернуть на доработку</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
