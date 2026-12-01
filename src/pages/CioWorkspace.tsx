import { Fragment, useState } from 'react';
import { useStore } from '@/lib/store';
import { CURRENT_CIO } from '@/lib/data';
import { VALUE_FIELDS, VALUE_GROUPS, emptyValueFields, getFormulaForField } from '@/lib/types';
import { EMPTY_TREE_FILTER, chevronParents, visibleTree, type TreeFilter } from '@/lib/indTree';
import { IndToolbar, TreeToggle } from '@/components/IndToolbar';
import { OmsuStatusBadge, CioStatusBadge } from '@/components/StatusBadge';
import { ValueGroupHeader, fieldTint } from '@/components/ValueColumns';
import { ValueTip, WithValueTip } from '@/components/ValueTip';
import { SignDialog } from '@/components/SignDialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CellInput } from '@/components/CellInput';
import { fmt } from '@/lib/rating';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { CheckCircle2, Undo2, Send, Lock, Info, ChevronDown, ChevronRight, Calculator, Flag } from 'lucide-react';

const GROUP_HEAD: Record<string, string> = {
  report: 'bg-green-50/70',
  estimate: 'bg-amber-50/70',
  y2027: 'bg-blue-50/70',
  y2028: 'bg-blue-50/70',
  y2029: 'bg-blue-50/70',
};

function CioWorkspaceNew({ block = 'mun', cioId: propCioId, onCioChange }: { block?: string; cioId?: string; onCioChange?: (id: string) => void }) {
  const { state, dispatch } = useStore();
  const activeCioId = propCioId || CURRENT_CIO;
  const cio = state.cios.find((c) => c.id === activeCioId) || state.cios[0];
  const [returnTarget, setReturnTarget] = useState<{ munId: string; indId: string } | null>(null);
  const [comment, setComment] = useState('');
  const [signTarget, setSignTarget] = useState<{ type: 'own' | 'terr'; indId: string; munId?: string } | null>(null);

  const myIndicators = state.indicators.filter((i) => i.cioId === activeCioId);
  const myFillable = myIndicators.filter((i) => !i.isGroup);

  // дерево показателей: сворачивание дочерних и фильтры (общие для обеих вкладок)
  const [treeFilter, setTreeFilter] = useState<TreeFilter>(EMPTY_TREE_FILTER);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  // фильтр по ОМСУ на вкладке согласования
  const [munFilter, setMunFilter] = useState<string>('all');

  const myOwnVisible = visibleTree(myFillable, collapsed, treeFilter);
  const parents = chevronParents(state.indicators);
  const toggleNode = (id: string) => setCollapsed((p) => ({ ...p, [id]: !p[id] }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold">Рабочее место отраслевого ЦИО — {cio.short}</h2>
            {onCioChange && (
              <Select value={activeCioId} onValueChange={onCioChange}>
                <SelectTrigger className="h-8 w-[220px] bg-white text-xs border-slate-300">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {state.cios.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.short} — {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">{cio.name} · {state.campaign.period}</p>
        </div>
      </div>



      <div className="flex items-center justify-between">
        <h3 className="font-medium text-slate-800">Согласование показателей ОМСУ</h3>
      </div>
      <CioTerritoryIndicators
        block={block}
        cioId={activeCioId}
        myOwnVisible={myOwnVisible}
        myFillable={myFillable}
        collapsed={collapsed}
        toggleNode={toggleNode}
        parents={parents}
        treeFilter={treeFilter}
        setTreeFilter={setTreeFilter}
        munFilter={munFilter}
        setMunFilter={setMunFilter}
        cio={cio}
        setSignTarget={setSignTarget}
        setReturnTarget={setReturnTarget}
      />

      {/* Возврат ОМСУ на доработку */}
      <Dialog open={!!returnTarget} onOpenChange={(v) => !v && setReturnTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Возврат показателя на доработку</DialogTitle>
          </DialogHeader>
          <Textarea
            placeholder="Комментарий для ОМСУ (обязательно)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnTarget(null)}>Отмена</Button>
            <Button
              variant="destructive"
              disabled={!comment.trim()}
              onClick={() => {
                if (returnTarget)
                  dispatch({ type: 'CIO_RETURN', ...returnTarget, actor: cio.short, comment: comment.trim() });
                setReturnTarget(null);
              }}
            >
              Вернуть на доработку
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SignDialog
        open={!!signTarget}
        onOpenChange={(v) => !v && setSignTarget(null)}
        title="Направление на согласование в МЭФ"
        onSigned={() => {
          if (signTarget?.type === 'own') dispatch({ type: 'CIO_SIGN_OWN', cioIndId: signTarget.indId, cioId: activeCioId, actor: 'Петров С.И.' });
          if (signTarget?.type === 'terr') dispatch({ type: 'CIO_TERR_SIGN', indId: signTarget.indId, munId: signTarget.munId!, cioId: activeCioId, actor: 'Петров С.И.' });
          setSignTarget(null);
        }}
      />
    </div>
  );
}

function CioTerritoryIndicators({ block = 'mun', cioId, myOwnVisible, myFillable, collapsed, toggleNode, parents, treeFilter, setTreeFilter, munFilter, setMunFilter, cio, setSignTarget, setReturnTarget }: any) {
  const { state, dispatch } = useStore();
  let activeOmsus = state.omsus.filter(o => o.isActive);
  if (munFilter && munFilter !== 'all') {
    activeOmsus = activeOmsus.filter(o => o.id === munFilter);
  }

  const approvers = state.blockSettings[block]?.approvers || ['omsu', 'cio', 'mef'];
  const hasNote = state.blockSettings[block]?.hasNote || false;

  const colConfig = state.blockSettings[block]?.columnConfig;
  const configuredCols = colConfig?.cioVisibleCols;
  const isColOmsu = configuredCols ? configuredCols.includes('omsu') : true;
  const isColCio = configuredCols ? configuredCols.includes('cio') : true;
  const isColMef = configuredCols ? configuredCols.includes('mef') : false;
  const colSpanPerField = Math.max((isColOmsu ? 1 : 0) + (isColCio ? 1 : 0) + (isColMef ? 1 : 0), 1);
  const noteColsCount = (isColOmsu && approvers.includes('omsu') ? 1 : 0) + (isColCio && approvers.includes('cio') ? 1 : 0) + (isColMef && approvers.includes('mef') ? 1 : 0);
  const isCioSuper = colConfig?.superAdmins?.includes('cio');

  return (
    <>
      <IndToolbar
        filter={treeFilter}
        onChange={setTreeFilter}
        shown={myOwnVisible.length}
        total={myFillable.length}
        munId={munFilter}
        onMunChange={setMunFilter}
      />
      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm flex gap-2">
        <Info className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
        <span>ЦИО вносит данные в разрезе ОМСУ.</span>
      </div>
      <Card>
        <CardContent className="pt-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th rowSpan={3} className="text-left p-2 align-middle min-w-[220px]">Показатель</th>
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
                    {isColOmsu && (
                      <th className={`text-center p-1.5 font-medium border-l ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`} title="Данные муниципальных образований (прогноз)">Данные ОМСУ</th>
                    )}
                    {isColCio && (
                      <th className={`text-center p-1.5 font-medium ${!isColOmsu ? 'border-l' : ''} ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`} title="Ведомственные данные (прогноз)">Ведомственные (ЦИО)</th>
                    )}
                    {isColMef && (
                      <th className={`text-center p-1.5 font-medium ${!isColOmsu && !isColCio ? 'border-l' : ''} ${f.key === 'v2026' || f.key === 'v2025' ? 'bg-amber-50/70' : fieldTint(f.key)}`} title="Данные министерства экономики (прогноз)">Минэкономики (МЭФ)</th>
                    )}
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
              {myOwnVisible.map((ind: any) => (
                <Fragment key={ind.id}>
                  <tr className="border-b bg-slate-100">
                    <td colSpan={1 + VALUE_FIELDS.length * colSpanPerField + (hasNote ? noteColsCount : 0)} className="p-2 font-medium">
                      <div className="flex items-center gap-1" style={{ paddingLeft: `${(ind.level - 1) * 16}px` }}>
                        <TreeToggle
                          hasChildren={parents.has(ind.id)}
                          collapsed={!!collapsed[ind.id]}
                          onToggle={() => toggleNode(ind.id)}
                        />
                        <span>{ind.num} {ind.name} <span className="font-normal text-muted-foreground text-xs ml-2">({ind.unit})</span></span>
                        {ind.closed && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded border border-red-200 bg-red-50 text-red-700 inline-flex items-center gap-1 font-normal">
                            <Lock className="w-3 h-3" /> Закрыт от ввода
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                  {!collapsed[ind.id] && activeOmsus.map((omsu: any) => {
                    const activeCio = cioId || CURRENT_CIO;
                    const v = state.cioTerritoryValues[activeCio]?.[ind.id]?.[omsu.id] ?? { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
                    const omsuV = state.omsuValues[omsu.id]?.[ind.id];
                    const mefV = state.mefTerritoryValues?.[activeCio]?.[ind.id]?.[omsu.id];

                    return (
                      <tr key={omsu.id} className="border-b hover:bg-slate-50">
                        <td className="p-2 font-medium pl-6">{omsu.name}</td>
                        {VALUE_FIELDS.map((f) => {
                          const isForecastField = f.key.startsWith('cons') || f.key.startsWith('base');
                          const isInputField = f.key === 'v2026' || f.key === 'v2025' || isForecastField;
                          const isIndClosed = !!ind.closed || (Array.isArray(ind.closedForOmsuIds) && ind.closedForOmsuIds.includes(omsu.id));
                          const cellFormula = getFormulaForField(ind, f.key);
                          const isFormulaLocked = !!cellFormula;
                          const isOmsuHardLocked = !!omsuV?.hardLockedFields?.[f.key];
                          const isOmsuLocked = isOmsuHardLocked || !!omsuV?.lockedFields?.[f.key] || (!!omsuV?.lockedByMef && isInputField);
                          const isCioHardLocked = !!v?.hardLockedFields?.[f.key];
                          const isCioLocked = isCioHardLocked || !!v?.lockedFields?.[f.key] || (!!v?.lockedByMef && isInputField);

                          return (
                            <Fragment key={f.key}>
                              {/* Столбец ОМСУ */}
                              {isColOmsu && (
                                <td className={`p-1.5 text-center border-l ${(f.key === 'v2026' || f.key === 'v2025') ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                  <div className="flex flex-col items-center justify-center gap-1">
                                    {isOmsuLocked ? (
                                      <div className="flex flex-col items-center justify-center gap-0.5">
                                        <div
                                          className={`flex items-center gap-1 font-semibold px-2 py-1 rounded border shadow-xs ${isOmsuHardLocked
                                              ? 'text-blue-950 bg-blue-50/90 border-blue-300'
                                              : 'text-emerald-950 bg-emerald-50/90 border-emerald-300'
                                            }`}
                                          title={
                                            isOmsuHardLocked
                                              ? 'Конечное утверждение МЭФ (нельзя отклонить из отчёта и изменять)'
                                              : 'Первый этап утверждения (согласовано МЭФ)'
                                          }
                                        >
                                          <Flag
                                            className={`w-3.5 h-3.5 shrink-0 ${isOmsuHardLocked
                                                ? 'text-blue-600 fill-blue-600'
                                                : 'text-emerald-600 fill-emerald-600'
                                              }`}
                                          />
                                          <span>{fmt(omsuV?.[f.key])}</span>
                                        </div>
                                        <span className={`text-[9px] font-medium ${isOmsuHardLocked ? 'text-blue-800' : 'text-emerald-800'}`}>
                                          {isOmsuHardLocked ? 'Утверждено (нельзя отклонить)' : 'Согласовано'}
                                        </span>
                                      </div>
                                    ) : (
                                      <>
                                        <div className={omsuV?.[f.key] != null && v[f.key] != null && omsuV[f.key] !== v[f.key] ? 'text-red-600 font-bold' : ''}>
                                          <ValueTip value={omsuV?.[f.key] ?? null} updatedAt={omsuV?.updatedAt ?? null} author={omsuV?.signedBy ?? 'ОМСУ'} />
                                        </div>
                                        {(f.key === 'v2026' || f.key === 'v2025') && omsuV && <OmsuStatusBadge status={omsuV.status} />}
                                        {(f.key === 'v2026' || f.key === 'v2025') && omsuV?.status === 'pending_cio' && (
                                          <div className="flex gap-1 mt-1">
                                            <Button size="icon-sm" variant="outline" className="h-6 w-6 text-green-600 hover:text-green-700" onClick={() => dispatch({ type: 'CIO_APPROVE', munId: omsu.id, indId: ind.id, actor: cio.short })} title="Согласовать">
                                              <CheckCircle2 className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button size="icon-sm" variant="outline" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => setReturnTarget({ munId: omsu.id, indId: ind.id })} title="Вернуть">
                                              <Undo2 className="h-3.5 w-3.5" />
                                            </Button>
                                          </div>
                                        )}
                                        {(f.key === 'v2026' || f.key === 'v2025') && omsuV?.status === 'approved' && (
                                          <div className="flex gap-1 mt-1">
                                            <Button size="icon-sm" variant="outline" className="h-6 w-6 text-red-500 hover:text-red-600" onClick={() => setReturnTarget({ munId: omsu.id, indId: ind.id })} title="Вернуть">
                                              <Undo2 className="h-3.5 w-3.5" />
                                            </Button>
                                          </div>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </td>
                              )}
                              {/* Столбец ЦИО */}
                              {isColCio && (
                                <td className={`p-1.5 text-center ${!isColOmsu ? 'border-l' : ''} ${(f.key === 'v2026' || f.key === 'v2025') ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                  <div className="flex flex-col items-center justify-center gap-1">
                                    {isIndClosed ? (
                                      <div className="flex flex-col items-center justify-center gap-0.5">
                                        <div
                                          className="flex items-center gap-1 text-xs text-slate-400 bg-slate-100 px-2 py-1 rounded border border-slate-200"
                                          title="Показатель закрыт от ввода и согласования"
                                        >
                                          <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                                          <span>{fmt(v[f.key])}</span>
                                        </div>
                                        <span className="text-[9px] text-slate-400 font-medium">Закрыт</span>
                                      </div>
                                    ) : isFormulaLocked ? (
                                      <div className="flex flex-col items-center justify-center gap-0.5">
                                        <div
                                          className="flex items-center gap-1 font-mono text-xs text-slate-700 bg-slate-100 px-1.5 py-1 rounded border border-slate-300 shadow-xs"
                                          title={`Значение рассчитывается по формуле: ${cellFormula}`}
                                        >
                                          <Calculator className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                          <span>{v[f.key] ?? '—'}</span>
                                        </div>
                                        <span className="text-[9px] text-blue-800 font-medium">Формула</span>
                                      </div>
                                    ) : isCioLocked ? (
                                      <div className="flex flex-col items-center justify-center gap-0.5">
                                        <div
                                          className={`flex items-center gap-1 font-semibold px-2 py-1 rounded border shadow-xs ${isCioHardLocked
                                              ? 'text-blue-950 bg-blue-50/90 border-blue-300'
                                              : 'text-emerald-950 bg-emerald-50/90 border-emerald-300'
                                            }`}
                                          title={
                                            isCioHardLocked
                                              ? 'Конечное утверждение МЭФ (нельзя отклонить из отчёта и изменять)'
                                              : 'Первый этап утверждения (согласовано МЭФ)'
                                          }
                                        >
                                          <Flag
                                            className={`w-3.5 h-3.5 shrink-0 ${isCioHardLocked
                                                ? 'text-blue-600 fill-blue-600'
                                                : 'text-emerald-600 fill-emerald-600'
                                              }`}
                                          />
                                          <span>{v[f.key] ?? '—'}</span>
                                        </div>
                                        <span className={`text-[9px] font-medium ${isCioHardLocked ? 'text-blue-800' : 'text-emerald-800'}`}>
                                          {isCioHardLocked ? 'Утверждено (нельзя отклонить)' : 'Согласовано'}
                                        </span>
                                      </div>
                                    ) : isInputField ? (
                                      <>
                                        <CellInput
                                          className="h-8 w-[76px] bg-white font-medium border-amber-300"
                                          placeholder="—"
                                          value={v[f.key] ?? null}
                                          disabled={!isCioSuper && (v.status === 'pending_mef' || v.status === 'approved')}
                                          onChange={(val) =>
                                            dispatch({
                                              type: 'CIO_TERR_SET_VALUE',
                                              cioId: activeCio,
                                              indId: ind.id,
                                              munId: omsu.id,
                                              field: f.key,
                                              value: val,
                                            })
                                          }
                                        />
                                        {(v.status === 'not_filled' || v.status === 'draft' || v.status === 'returned') && v[f.key] !== null && (
                                          <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 mt-1 border-blue-200 hover:bg-blue-50" onClick={() => setSignTarget({ type: 'terr', indId: ind.id, munId: omsu.id })} title="Отправить в МЭФ">
                                            <Send className="w-3 h-3 mr-1" /> Отправить
                                          </Button>
                                        )}
                                        {v.status === 'pending_mef' && v[f.key] !== null && (
                                          <div className="flex flex-col items-center gap-1 mt-1">
                                            <span className="text-[10px] text-amber-600 leading-tight">На согласовании</span>
                                            <Button size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={() => dispatch({ type: 'CIO_TERR_RECALL', cioId: activeCio, indId: ind.id, munId: omsu.id, actor: cio.short })}>
                                              <Undo2 className="w-3 h-3 mr-1" /> Отозвать
                                            </Button>
                                          </div>
                                        )}
                                        {v.status === 'approved' && v[f.key] !== null && (
                                          <span className="text-[10px] text-green-600 flex items-center gap-0.5 mt-1"><Lock className="w-3 h-3" /> Согласовано МЭФ</span>
                                        )}
                                      </>
                                    ) : (
                                      <ValueTip value={v[f.key] ?? null} updatedAt={v.updatedAt} author="ЦИО" />
                                    )}
                                  </div>
                                </td>
                              )}
                              {/* Столбец МЭФ */}
                              {isColMef && (
                                <td className={`p-1.5 text-center ${!isColOmsu && !isColCio ? 'border-l' : ''} ${(f.key === 'v2026' || f.key === 'v2025') ? 'bg-amber-50/30' : fieldTint(f.key)}`}>
                                  <ValueTip value={mefV?.[f.key] ?? null} updatedAt={mefV?.updatedAt ?? null} author="МЭФ" />
                                </td>
                              )}
                            </Fragment>
                          );
                        })}
                        {hasNote && noteColsCount > 0 && (
                          <>
                            {isColOmsu && approvers.includes('omsu') && (
                              <td className="p-1.5 text-xs border-l text-slate-700 bg-amber-50/10 align-middle">
                                {omsuV?.note || <span className="text-muted-foreground">—</span>}
                              </td>
                            )}
                            {isColCio && approvers.includes('cio') && (
                              <td className={`p-1.5 text-xs ${!isColOmsu || !approvers.includes('omsu') ? 'border-l' : ''} text-slate-700 bg-amber-50/10 align-middle`}>
                                <Input
                                  type="text"
                                  placeholder="Примечание ЦИО..."
                                  className="h-8 text-xs bg-white min-w-[150px]"
                                  value={v.note || ''}
                                  disabled={!isCioSuper && v.status === 'approved'}
                                  onChange={(e) =>
                                    dispatch({
                                      type: 'SET_INDICATOR_NOTE',
                                      indId: ind.id,
                                      munId: omsu.id,
                                      target: 'cio',
                                      note: e.target.value,
                                    })
                                  }
                                />
                              </td>
                            )}
                            {isColMef && approvers.includes('mef') && (
                              <td className="p-1.5 text-xs border-l text-slate-700 bg-amber-50/10 align-middle">
                                {mefV?.note || <span className="text-muted-foreground">—</span>}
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
    </>
  );
}


function CioWorkspaceOld({ block = 'obl', hideOmsuApprove = false }: { block?: string; hideOmsuApprove?: boolean }) {
  const { state, dispatch } = useStore();
  const cio = state.cios.find((c) => c.id === CURRENT_CIO)!;
  const [returnTarget, setReturnTarget] = useState<{ munId: string; indId: string } | null>(null);
  const [comment, setComment] = useState('');
  const [signTarget, setSignTarget] = useState<string | null>(null);

  // Сворачивание согласования: сферы (по умолчанию развёрнуты)
  const [openDirs, setOpenDirs] = useState<Record<string, boolean>>({});
  const dirOpen = (id: string) => openDirs[id] ?? true;

  const myIndicators = state.indicators.filter((i) => i.cioId === CURRENT_CIO);
  const myFillable = myIndicators.filter((i) => !i.isGroup);

  // дерево показателей: сворачивание дочерних и фильтры (общие для обеих вкладок)
  const [treeFilter, setTreeFilter] = useState<TreeFilter>(EMPTY_TREE_FILTER);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  // фильтр по ОМСУ на вкладке согласования
  const [munFilter, setMunFilter] = useState<string>('all');
  const scopeMuns = munFilter === 'all' ? state.omsus : state.omsus.filter((m) => m.id === munFilter);
  const myVisible = visibleTree(myIndicators, collapsed, treeFilter);
  const myOwnVisible = visibleTree(myFillable, collapsed, treeFilter);
  const parents = chevronParents(state.indicators);
  const toggleNode = (id: string) => setCollapsed((p) => ({ ...p, [id]: !p[id] }));
  const pendingCount = state.omsus.reduce(
    (acc, m) => acc + myFillable.filter((i) => state.omsuValues[m.id]?.[i.id]?.status === 'pending_cio').length,
    0,
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Рабочее место отраслевого ЦИО — {cio.short}</h2>
        <p className="text-sm text-muted-foreground">{cio.name} · {state.campaign.period}</p>
      </div>

      <Tabs defaultValue={hideOmsuApprove ? 'own' : 'approve'}>
        <TabsList>
          {!hideOmsuApprove && (
            <TabsTrigger value="approve">
              Согласование показателей ОМСУ
              {pendingCount > 0 && <Badge className="ml-2 bg-amber-500">{pendingCount}</Badge>}
            </TabsTrigger>
          )}
          <TabsTrigger value="own">Собственные показатели ЦИО</TabsTrigger>
        </TabsList>

        {!hideOmsuApprove && (
          <TabsContent value="approve" className="space-y-4 mt-4">
            <IndToolbar
              filter={treeFilter}
              onChange={setTreeFilter}
              shown={myVisible.length}
              total={myIndicators.length}
              hideCioFilter
              munId={munFilter}
              onMunChange={setMunFilter}
            />
            <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm flex gap-2">
              <Info className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
              <span>
                Согласуйте подписанные ЭЦП значения ОМСУ по показателям вашей отрасли или верните на доработку с комментарием.
                После согласования изменение показателя ОМСУ блокируется. Наведите курсор на значение, чтобы увидеть дату
                внесения и ФИО внёсшего данные. Сферы и показатели можно сворачивать.
              </span>
            </div>

            {state.directions.map((d) => {
              const inds = myVisible.filter((i) => i.directionId === d.id);
              if (!inds.length) return null;
              const dOpen = dirOpen(d.id);
              const fillCount = inds.filter((i) => !i.isGroup).length;
              const dirPend = inds.reduce(
                (acc, i) => acc + (i.isGroup ? 0 : scopeMuns.filter((m) => state.omsuValues[m.id]?.[i.id]?.status === 'pending_cio').length),
                0,
              );
              return (
                <Card key={d.id}>
                  <CardHeader className="py-3">
                    <button
                      onClick={() => setOpenDirs((p) => ({ ...p, [d.id]: !dOpen }))}
                      className="flex w-full items-center gap-2 text-left"
                    >
                      {dOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />}
                      <CardTitle className="text-base flex-1">{d.name}</CardTitle>
                      <span className="text-xs font-normal text-muted-foreground">
                        Показателей: {fillCount}
                        {dirPend > 0 && <span className="text-amber-700"> · На согласовании: {dirPend}</span>}
                      </span>
                    </button>
                  </CardHeader>
                  {dOpen && (
                    <CardContent className="pt-0 overflow-x-auto">
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <ValueGroupHeader
                            leading={(
                              <>
                                <th rowSpan={2} className="text-left p-2 w-12 align-middle">№</th>
                                <th rowSpan={2} className="text-left p-2 align-middle min-w-[220px]">Показатель</th>
                                <th rowSpan={2} className="text-left p-2 align-middle min-w-[130px]">ОМСУ</th>
                              </>
                            )}
                            trailing={(
                              <>
                                <th rowSpan={2} className="text-left p-2 align-middle border-l">Статус</th>
                                <th rowSpan={2} className="text-right p-2 w-64 align-middle">Действия</th>
                              </>
                            )}
                          />
                        </thead>
                        <tbody>
                          {inds.map((ind) => {
                            if (ind.isGroup) {
                              return (
                                <tr key={ind.id} className="border-b bg-slate-50/80">
                                  <td colSpan={3 + VALUE_FIELDS.length + 2} className="p-2 align-middle">
                                    <span
                                      className="flex items-center gap-1 font-semibold text-slate-700"
                                      style={{ paddingLeft: `${(ind.level - 1) * 18}px` }}
                                    >
                                      <TreeToggle
                                        hasChildren={parents.has(ind.id)}
                                        collapsed={!!collapsed[ind.id]}
                                        onToggle={() => toggleNode(ind.id)}
                                      />
                                      <span>
                                        <span className="mr-1 text-slate-400">▸</span>
                                        {ind.num}. {ind.name}
                                      </span>
                                    </span>
                                  </td>
                                </tr>
                              );
                            }
                            const rows = scopeMuns
                              .map((m) => ({ m, v: state.omsuValues[m.id]?.[ind.id] }))
                              .filter((r) => r.v);
                            const appr = rows.filter((r) => r.v!.status === 'approved').length;
                            const pend = rows.filter((r) => r.v!.status === 'pending_cio').length;
                            return (
                              <Fragment key={ind.id}>
                                {rows.map(({ m, v }, ri) => (
                                  <tr key={m.id} className={`border-b ${v!.status === 'pending_cio' ? 'bg-amber-50/60' : 'hover:bg-slate-50'}`}>
                                    {ri === 0 && (
                                      <td rowSpan={rows.length} className="p-2 text-muted-foreground whitespace-nowrap align-top">{ind.num}</td>
                                    )}
                                    {ri === 0 && (
                                      <td rowSpan={rows.length} className="p-2 align-top">
                                        <div className="flex items-start gap-1" style={{ paddingLeft: `${(ind.level - 1) * 18}px` }}>
                                          <span className="mt-0.5 inline-flex shrink-0">
                                            <TreeToggle
                                              hasChildren={parents.has(ind.id)}
                                              collapsed={!!collapsed[ind.id]}
                                              onToggle={() => toggleNode(ind.id)}
                                            />
                                          </span>
                                          <div>
                                            <span className="font-medium">{ind.name} <span className="font-normal text-muted-foreground">({ind.unit})</span></span>
                                            <div className="mt-0.5 text-xs text-muted-foreground">
                                              Согласовано: {appr} из {rows.length}
                                              {pend > 0 && <span className="text-amber-700"> · На согласовании: {pend}</span>}
                                            </div>
                                          </div>
                                        </div>
                                      </td>
                                    )}
                                    <td className="p-2 font-medium">{m.name}</td>
                                    {VALUE_FIELDS.map((f) => (
                                      <td key={f.key} className={`p-1.5 text-center ${f.key === 'v2026' ? 'font-medium' : ''} ${fieldTint(f.key)}`}>
                                        <ValueTip value={v![f.key]} updatedAt={v!.updatedAt} author={v!.signedBy ?? 'Иванова А.П.'} />
                                      </td>
                                    ))}
                                    <td className="p-2"><OmsuStatusBadge status={v!.status} /></td>
                                    <td className="p-2 text-right whitespace-nowrap">
                                      {v!.status === 'pending_cio' && (
                                        <div className="flex gap-1 justify-end">
                                          <Button
                                            size="sm"
                                            onClick={() => dispatch({ type: 'CIO_APPROVE', munId: m.id, indId: ind.id, actor: cio.short })}
                                          >
                                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Согласовать
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => { setReturnTarget({ munId: m.id, indId: ind.id }); setComment(''); }}
                                          >
                                            <Undo2 className="h-3.5 w-3.5 mr-1" /> Вернуть
                                          </Button>
                                        </div>
                                      )}
                                      {v!.status === 'approved' && (
                                        <span className="inline-flex items-center gap-1 text-xs text-green-700">
                                          <Lock className="h-3.5 w-3.5" /> заблокировано
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </TabsContent>
        )}

        <TabsContent value="own" className="space-y-4 mt-4">
          {!hideOmsuApprove ? (
            <CioTerritoryIndicators
              myOwnVisible={myOwnVisible}
              myFillable={myFillable}
              collapsed={collapsed}
              toggleNode={toggleNode}
              parents={parents}
              treeFilter={treeFilter}
              setTreeFilter={setTreeFilter}
              munFilter={munFilter}
              setMunFilter={setMunFilter}
            />
          ) : (
            <div className="space-y-4">
              <CioOwnIndicatorsOld
                block={block}
                myOwnVisible={myOwnVisible}
                myFillable={myFillable}
                collapsed={collapsed}
                toggleNode={toggleNode}
                parents={parents}
                treeFilter={treeFilter}
                setTreeFilter={setTreeFilter}
                cio={cio}
                setSignTarget={setSignTarget}
                setReturnTarget={setReturnTarget}
              />
            </div>
          )}
        </TabsContent>

      </Tabs>

      {/* Возврат ОМСУ на доработку */}
      <Dialog open={!!returnTarget} onOpenChange={(v) => !v && setReturnTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Возврат показателя на доработку</DialogTitle>
          </DialogHeader>
          <Textarea
            placeholder="Комментарий для ОМСУ (обязательно)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setReturnTarget(null)}>Отмена</Button>
            <Button
              variant="destructive"
              disabled={!comment.trim()}
              onClick={() => {
                if (returnTarget)
                  dispatch({ type: 'CIO_RETURN', ...returnTarget, actor: cio.short, comment: comment.trim() });
                setReturnTarget(null);
              }}
            >
              Вернуть на доработку
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SignDialog
        open={!!signTarget}
        onOpenChange={(v) => !v && setSignTarget(null)}
        title="Собственный показатель ЦИО — направление на согласование в МЭФ"
        onSigned={() => {
          if (signTarget) dispatch({ type: 'CIO_SIGN_OWN', cioIndId: signTarget, cioId: CURRENT_CIO, actor: 'Петров С.И.' });
          setSignTarget(null);
        }}
      />
    </div>
  );
}


function CioOwnIndicatorsOld({ block = 'obl', myOwnVisible, myFillable, collapsed, toggleNode, parents, treeFilter, setTreeFilter, cio, setSignTarget }: any) {
  const { state, dispatch } = useStore();
  const approvers = state.blockSettings[block]?.approvers || ['cio', 'mef'];
  const hasNote = (state.blockSettings[block]?.hasNote || false) && approvers.includes('cio');

  return (
    <>
      <IndToolbar
        filter={treeFilter}
        onChange={setTreeFilter}
        shown={myOwnVisible.length}
        total={myFillable.length}
      />
      <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-sm flex gap-2">
        <Info className="h-4 w-4 text-blue-700 mt-0.5 shrink-0" />
        <span>
          ЦИО вносит собственные значения по тем же показателям, что заполняют ОМСУ его отрасли: отчётные данные за 2023–2025 гг.,
          оценку 2026 г. и прогнозы на 2027–2029 гг. по консервативному и базовому вариантам. Подпишите ЭЦП и отправьте на
          согласование в МЭФ.
        </span>
      </div>
      <Card>
        <CardContent className="pt-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <ValueGroupHeader
                leading={<th rowSpan={2} className="text-left p-2 align-middle min-w-[220px]">Показатель</th>}
                trailing={(
                  <>
                    {hasNote && (
                      <th rowSpan={2} className="text-center p-2 border-l border-b bg-amber-50/70 font-semibold text-slate-800 min-w-[180px]">
                        Примечание ЦИО
                      </th>
                    )}
                    <th rowSpan={2} className="text-left p-2 align-middle border-l">Статус</th>
                    <th rowSpan={2} className="text-left p-2 align-middle">Комментарий МЭФ</th>
                  </>
                )}
              />
            </thead>
            <tbody>
              {myOwnVisible.map((ind: any) => {
                const v = state.cioValues[ind.id]?.[CURRENT_CIO] ?? { ...emptyValueFields(), status: 'not_filled' as const, updatedAt: null };
                const editable = v.status === 'not_filled' || v.status === 'draft' || v.status === 'returned';
                return (
                  <tr key={ind.id} className="border-b hover:bg-slate-50 align-top">
                    <td className="p-2">
                      <div className="font-medium flex items-center gap-1" style={{ paddingLeft: `${(ind.level - 1) * 16}px` }}>
                        <TreeToggle
                          hasChildren={parents.has(ind.id)}
                          collapsed={!!collapsed[ind.id]}
                          onToggle={() => toggleNode(ind.id)}
                        />
                        <span>{ind.num} {ind.name}</span>
                      </div>
                      <div className="text-xs text-muted-foreground" style={{ paddingLeft: `${(ind.level - 1) * 16 + 20}px` }}>ед. изм.: {ind.unit} · формула: {ind.formula}</div>
                    </td>
                    {VALUE_FIELDS.map((f) => {
                      const isForecastField = f.key.startsWith('cons') || f.key.startsWith('base');
                      const isInputField = f.key === 'v2026' || f.key === 'v2025' || isForecastField;

                      return (
                        <td key={f.key} className={`p-1.5 text-center ${fieldTint(f.key)}`}>
                          {isInputField && (v.hardLockedFields?.[f.key] || v.lockedByMef || v.lockedFields?.[f.key]) ? (
                            <div className="flex flex-col items-center justify-center gap-0.5">
                              <div
                                className={`flex items-center gap-1 font-semibold px-2 py-1 rounded border shadow-xs ${v.hardLockedFields?.[f.key]
                                    ? 'text-blue-950 bg-blue-50/90 border-blue-300'
                                    : 'text-emerald-950 bg-emerald-50/90 border-emerald-300'
                                  }`}
                                title={
                                  v.hardLockedFields?.[f.key]
                                    ? 'Конечное утверждение МЭФ (нельзя отклонить из отчёта и изменять)'
                                    : 'Первый этап утверждения (согласовано МЭФ)'
                                }
                              >
                                <Flag
                                  className={`w-3.5 h-3.5 shrink-0 ${v.hardLockedFields?.[f.key]
                                      ? 'text-blue-600 fill-blue-600'
                                      : 'text-emerald-600 fill-emerald-600'
                                    }`}
                                />
                                <span>{v[f.key] ?? '—'}</span>
                              </div>
                              <span className={`text-[9px] font-medium ${v.hardLockedFields?.[f.key] ? 'text-blue-800' : 'text-emerald-800'}`}>
                                {v.hardLockedFields?.[f.key] ? 'Утверждено (нельзя отклонить)' : 'Согласовано'}
                              </span>
                            </div>
                          ) : editable && isInputField ? (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <WithValueTip show={v[f.key] !== null} updatedAt={v.updatedAt} author={v.signedBy ?? 'Петров С.И.'}>
                                <CellInput
                                  className="h-8 w-[76px] bg-white font-medium"
                                  placeholder="—"
                                  value={v[f.key] ?? null}
                                  onChange={(val) =>
                                    dispatch({
                                      type: 'CIO_SET_OWN',
                                      cioIndId: ind.id,
                                      cioId: CURRENT_CIO,
                                      field: f.key,
                                      value: val,
                                    })
                                  }
                                />
                              </WithValueTip>
                              {(f.key === 'v2026' || f.key === 'v2025') && v[f.key] !== null && (
                                <Button size="sm" variant="outline" className="h-6 text-[10px] px-2 mt-1 border-blue-200 hover:bg-blue-50" onClick={() => setSignTarget(ind.id)} title="Отправить в МЭФ">
                                  <Send className="w-3 h-3 mr-1" /> Отправить
                                </Button>
                              )}
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center gap-1">
                              <span className={f.key === 'v2026' ? 'font-medium' : ''}>
                                <ValueTip value={v[f.key]} updatedAt={v.updatedAt} author={v.signedBy ?? 'Петров С.И.'} />
                              </span>
                              {(f.key === 'v2026' || f.key === 'v2025') && v.status === 'pending_mef' && v[f.key] !== null && (
                                <div className="flex flex-col items-center gap-1 mt-1">
                                  <span className="text-[10px] text-amber-600 leading-tight">На согласовании</span>
                                  <Button size="sm" variant="outline" className="h-6 text-[10px] px-2" onClick={() => dispatch({ type: 'CIO_RECALL_OWN', cioIndId: ind.id, cioId: CURRENT_CIO, actor: cio.short })}>
                                    <Undo2 className="w-3 h-3 mr-1" /> Отозвать
                                  </Button>
                                </div>
                              )}
                              {(f.key === 'v2026' || f.key === 'v2025') && v.status === 'approved' && v[f.key] !== null && (
                                <span className="text-[10px] text-green-600 flex items-center gap-0.5 mt-1"><Lock className="w-3 h-3" /> Согласовано</span>
                              )}
                            </div>
                          )}

                        </td>
                      );
                    })}
                    {hasNote && (
                      <td className="p-1.5 text-xs border-l bg-amber-50/10 align-middle min-w-[160px]">
                        {editable ? (
                          <Input
                            type="text"
                            placeholder="Примечание ЦИО..."
                            className="h-8 text-xs bg-white"
                            value={v.note || ''}
                            onChange={(e) =>
                              dispatch({
                                type: 'SET_INDICATOR_NOTE',
                                indId: ind.id,
                                cioId: CURRENT_CIO,
                                target: 'cio',
                                note: e.target.value,
                              })
                            }
                          />
                        ) : (
                          <span>{v.note || <span className="text-muted-foreground">—</span>}</span>
                        )}
                      </td>
                    )}
                    <td className="p-2"><CioStatusBadge status={v.status} /></td>
                    <td className="p-2 text-xs text-red-700">{v.comment ?? ''}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </>
  );
}


export function CioWorkspace({ block, cioId, onCioChange, hideOmsuApprove = false }: { block: string; cioId?: string; onCioChange?: (id: string) => void; hideOmsuApprove?: boolean }) {
  const isNewLogic = ['mun', 'rating_main', 'ukaz_main'].includes(block);
  return isNewLogic ? (
    <CioWorkspaceNew block={block} cioId={cioId} onCioChange={onCioChange} />
  ) : (
    <CioWorkspaceOld block={block} hideOmsuApprove={hideOmsuApprove} />
  );
}
