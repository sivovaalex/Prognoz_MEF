import { useState, useEffect, useMemo } from 'react';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Check, Columns, Info, Calendar, ChevronRight, ChevronsRight,
  ChevronLeft, ChevronsLeft, X, Lock,
} from 'lucide-react';
import type { WorkspaceColumnConfig, ColumnSource } from '@/lib/types';

const currentYear = new Date().getFullYear();
const currentQuarter = Math.floor(new Date().getMonth() / 3) + 1;

const ALL_ROLES: { id: 'omsu' | 'cio' | 'mef'; label: string }[] = [
  { id: 'omsu', label: 'ОМСУ' },
  { id: 'cio', label: 'ЦИО' },
  { id: 'mef', label: 'МЭФ' },
];

const ALL_SOURCES: { id: ColumnSource; label: string }[] = [
  { id: 'omsu', label: 'ОМСУ' },
  { id: 'cio', label: 'ЦИО' },
  { id: 'mef', label: 'МЭФ' },
];

function formatPeriodLabel(code: string): string {
  if (!code || code === 'none') return 'Нет';
  if (code.startsWith('y')) return `${code.slice(1)} год`;
  if (code.startsWith('q')) {
    const [q, y] = code.slice(1).split('_');
    return `${q} кв. ${y} года`;
  }
  return code;
}

function formatDateRu(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

interface CollectionFormSettingsProps {
  block: string;
  mode?: 'edit' | 'create';
  onClose?: () => void;
}

export function CollectionFormSettings({ block, mode = 'edit', onClose }: CollectionFormSettingsProps) {
  const { state, dispatch } = useStore();
  const isCreate = mode === 'create';
  const isCollecting = state.campaign.status === 'collecting';
  const isReadOnly = !isCreate && isCollecting;

  // Основные сведения сбора
  const [name, setName] = useState(isCreate ? '' : state.campaign.name);
  const [startDate, setStartDate] = useState(isCreate ? '2026-12-01T00:00' : (state.campaign.startDate || '2026-11-19T00:00'));
  const [endDate, setEndDate] = useState(isCreate ? '' : (state.campaign.deadlineMef || '2026-12-20T00:00'));

  // Участники сбора: выбранные (правый список), флажки Ввод/Согласование и Супервайзер
  const [selectedRoles, setSelectedRoles] = useState<('omsu' | 'cio' | 'mef')[]>(['omsu', 'cio', 'mef']);
  const [approvers, setApprovers] = useState<('omsu' | 'cio')[]>(['omsu', 'cio']);
  const [superAdmins, setSuperAdmins] = useState<('omsu' | 'cio' | 'mef')[]>(['mef']);
  const [highlightedAvail, setHighlightedAvail] = useState<('omsu' | 'cio' | 'mef')[]>([]);
  const [highlightedSel, setHighlightedSel] = useState<('omsu' | 'cio' | 'mef')[]>([]);

  // Периоды сбора
  const [periodType, setPeriodType] = useState<'year' | 'quarter'>('year');
  const [reportingPeriods, setReportingPeriods] = useState<string[]>(['y2023', 'y2024', 'y2025']);
  const [estimatedPeriod, setEstimatedPeriod] = useState<string>('y2026');
  const [forecastPeriods, setForecastPeriods] = useState<string[]>(['y2027', 'y2028', 'y2029']);
  const [hasConservative, setHasConservative] = useState<boolean>(true);
  const [hasNote, setHasNote] = useState<boolean>(false);

  // Поштучный выбор колонок для каждого рабочего места
  const [omsuCols, setOmsuCols] = useState<ColumnSource[]>(['omsu']);
  const [cioCols, setCioCols] = useState<ColumnSource[]>(['omsu', 'cio']);
  const [mefCols, setMefCols] = useState<ColumnSource[]>(['cio', 'mef']);

  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    const s = state.blockSettings[block];
    if (!isCreate) {
      setName(state.campaign.name || '');
      setStartDate(state.campaign.startDate || '2026-11-19T00:00');
      setEndDate(state.campaign.deadlineMef || '2026-12-20T00:00');
    } else {
      setName('');
      setStartDate('2026-12-01T00:00');
      setEndDate('');
    }

    const app = s?.approvers || ['omsu', 'cio', 'mef'];
    const sup = s?.columnConfig?.superAdmins || ['mef'];
    const unionRoles = Array.from(new Set([...app, ...sup])) as ('omsu' | 'cio' | 'mef')[];
    setSelectedRoles(unionRoles.length > 0 ? unionRoles : ['omsu', 'cio', 'mef']);
    setApprovers(app.filter((r): r is 'omsu' | 'cio' => r === 'omsu' || r === 'cio'));
    setSuperAdmins(sup);

    setPeriodType(s?.periodType || 'year');
    setReportingPeriods(s?.reportingPeriods?.length ? s.reportingPeriods : ['y2023', 'y2024', 'y2025']);
    setEstimatedPeriod(s?.estimatedPeriods?.[0] || 'y2026');
    setForecastPeriods(s?.forecastPeriods?.length ? s.forecastPeriods : ['y2027', 'y2028', 'y2029']);
    setHasConservative(s?.hasConservativeForecast ?? true);
    setHasNote(s?.hasNote ?? false);

    const cfg = s?.columnConfig;
    setOmsuCols(cfg?.omsuVisibleCols || (block === 'mun' ? ['omsu'] : ['omsu', 'cio', 'mef']));
    setCioCols(cfg?.cioVisibleCols || (block === 'mun' ? ['omsu', 'cio'] : ['omsu', 'cio', 'mef']));
    setMefCols(cfg?.mefVisibleCols || (block === 'mun' ? ['cio', 'mef'] : ['omsu', 'cio', 'mef']));
    setSavedSuccess(false);
  }, [block, mode, state.blockSettings, state.campaign.name, state.campaign.startDate, state.campaign.deadlineMef, isCreate]);

  const repOptions = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    for (let y = currentYear - 10; y <= currentYear; y++) {
      if (periodType === 'year') {
        list.push({ value: `y${y}`, label: `${y} год` });
      } else {
        for (let q = 1; q <= 4; q++) {
          if (y === currentYear && q > currentQuarter) break;
          list.push({ value: `q${q}_${y}`, label: `${q} кв. ${y} года` });
        }
      }
    }
    return list.reverse();
  }, [periodType]);

  const estOptions = useMemo(() => {
    const list: { value: string; label: string }[] = [{ value: 'none', label: 'Нет' }];
    for (let y = currentYear - 1; y <= currentYear + 1; y++) {
      if (periodType === 'year') {
        list.push({ value: `y${y}`, label: `${y} год` });
      } else {
        for (let q = 1; q <= 4; q++) {
          list.push({ value: `q${q}_${y}`, label: `${q} кв. ${y} года` });
        }
      }
    }
    return list;
  }, [periodType]);

  const forOptions = useMemo(() => {
    const list: { value: string; label: string }[] = [];
    for (let y = currentYear; y <= currentYear + 10; y++) {
      if (periodType === 'year') {
        list.push({ value: `y${y}`, label: `${y} год` });
      } else {
        for (let q = 1; q <= 4; q++) {
          list.push({ value: `q${q}_${y}`, label: `${q} кв. ${y} года` });
        }
      }
    }
    return list;
  }, [periodType]);

  const availableRoles = ALL_ROLES.filter((r) => !selectedRoles.includes(r.id));

  const moveRight = () => {
    if (isReadOnly || highlightedAvail.length === 0) return;
    setSelectedRoles([...selectedRoles, ...highlightedAvail]);
    setHighlightedAvail([]);
  };
  const moveAllRight = () => {
    if (isReadOnly) return;
    setSelectedRoles(['omsu', 'cio', 'mef']);
    setHighlightedAvail([]);
  };
  const moveLeft = () => {
    if (isReadOnly || highlightedSel.length === 0) return;
    setSelectedRoles(selectedRoles.filter((r) => !highlightedSel.includes(r)));
    setApprovers(approvers.filter((r) => !highlightedSel.includes(r as any)));
    setSuperAdmins(superAdmins.filter((r) => !highlightedSel.includes(r)));
    setHighlightedSel([]);
  };
  const moveAllLeft = () => {
    if (isReadOnly) return;
    setSelectedRoles([]);
    setApprovers([]);
    setSuperAdmins([]);
    setHighlightedSel([]);
  };

  const toggleCol = (
    current: ColumnSource[],
    setCols: (val: ColumnSource[]) => void,
    id: ColumnSource
  ) => {
    if (isReadOnly) return;
    if (current.includes(id)) {
      if (current.length === 1) return;
      setCols(current.filter((c) => c !== id));
    } else {
      setCols([...current, id]);
    }
  };

  const handleSave = () => {
    if (isReadOnly) return;
    const finalName = name.trim() || 'Новый сбор';
    const finalApprovers = selectedRoles.filter(
      (r) => approvers.includes(r as any) || superAdmins.includes(r)
    );
    const columnConfig: WorkspaceColumnConfig = {
      omsuVisibleCols: omsuCols,
      cioVisibleCols: cioCols,
      mefVisibleCols: mefCols,
      superAdmins,
    };

    if (isCreate) {
      dispatch({
        type: 'CAMPAIGN_CREATE_NEW',
        name: finalName,
        startDate,
        deadlineMef: endDate,
      });
    } else {
      dispatch({
        type: 'CAMPAIGN_UPDATE_CURRENT',
        name: finalName,
        startDate,
        deadlineMef: endDate,
      });
    }

    dispatch({
      type: 'UPDATE_BLOCK_SETTINGS',
      block,
      approvers: finalApprovers.length > 0 ? finalApprovers : ['mef'],
      reportingPeriods,
      estimatedPeriods: [estimatedPeriod],
      forecastPeriods,
      hasNote,
      periodType,
      hasConservativeForecast: hasConservative,
      columnConfig,
    });

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
    if (onClose) onClose();
  };

  const renderColumnSelector = (
    title: string,
    cols: ColumnSource[],
    setCols: (val: ColumnSource[]) => void
  ) => (
    <div className={`space-y-2 p-3 rounded-lg border border-slate-200 ${isReadOnly ? 'bg-slate-100/70' : 'bg-white'}`}>
      <span className="font-semibold text-xs text-slate-800">{title}</span>
      <div className="space-y-1.5 pt-1.5 border-t border-slate-100">
        {ALL_SOURCES.map((src) => {
          const isChecked = cols.includes(src.id);
          return (
            <label
              key={src.id}
              className={`flex items-center gap-2 py-1 px-1.5 rounded select-none ${isReadOnly ? 'cursor-not-allowed opacity-70' : 'hover:bg-slate-50 cursor-pointer'}`}
            >
              <input
                type="checkbox"
                checked={isChecked}
                disabled={isReadOnly}
                onChange={() => toggleCol(cols, setCols, src.id)}
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
              />
              <span className={`text-xs ${isChecked ? 'font-medium text-slate-900' : 'text-slate-600'}`}>
                {src.label}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );

  const statusBadge = isCreate ? (
    <Badge className="bg-blue-100 text-blue-800 border-blue-200 font-medium">Новый сбор</Badge>
  ) : isCollecting ? (
    <Badge className="bg-emerald-600 text-white font-medium">В процессе</Badge>
  ) : state.campaign.status === 'draft' && state.campaign.stoppedBy === 'manual' ? (
    <Badge variant="secondary" className="bg-amber-100 text-amber-800 border-amber-200 font-medium">Остановлен</Badge>
  ) : state.campaign.status === 'scheduled' ? (
    <Badge variant="secondary" className="bg-sky-100 text-sky-800 border-sky-200 font-medium">Запланирован</Badge>
  ) : state.campaign.status === 'completed' ? (
    <Badge variant="secondary" className="bg-slate-200 text-slate-700 font-medium">Завершен</Badge>
  ) : (
    <Badge variant="secondary" className="bg-slate-200 text-slate-700 font-medium">Черновик</Badge>
  );

  return (
    <div className="space-y-4 text-sm">
      {/* Шапка модалки */}
      <div className="flex items-start justify-between border-b pb-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                {isCreate ? 'Создание нового сбора' : (name || 'Текущий сбор')}
              </h3>
              {statusBadge}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Период: {formatDateRu(startDate)} — {formatDateRu(endDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Инфо-плашка о срезе */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs text-blue-900">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-blue-600 shrink-0" />
          <span>Для сбора будет использован</span>
          <Badge variant="outline" className="bg-white text-blue-700 border-blue-300 font-medium">
            {state.campaign.sliceName || 'Срез №5 с 19.11.2026'}
          </Badge>
        </div>
        {isReadOnly && (
          <span className="flex items-center gap-1 text-amber-700 font-medium">
            <Lock className="h-3.5 w-3.5" /> Редактирование заблокировано, пока сбор запущен
          </span>
        )}
      </div>

      {/* Основные сведения */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div>
          <h4 className="font-semibold text-slate-800 text-sm">Основные сведения</h4>
          <p className="text-xs text-muted-foreground">Наименование и сроки проведения кампании сбора</p>
        </div>
        <div className="space-y-1">
          <Label className="text-xs font-medium">
            <span className="text-red-500">*</span> Наименование сбора:
          </Label>
          <Input
            value={name}
            disabled={isReadOnly}
            onChange={(e) => setName(e.target.value)}
            placeholder="Введите наименование сбора..."
            className={isReadOnly ? 'bg-slate-200/70 text-slate-600' : 'bg-white'}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs font-medium">
              <span className="text-red-500">*</span> Дата начала:
            </Label>
            <Input
              type="datetime-local"
              value={startDate}
              disabled={isReadOnly}
              onChange={(e) => setStartDate(e.target.value)}
              className={isReadOnly ? 'bg-slate-200/70 text-slate-600' : 'bg-white'}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-medium">Дата окончания (необязательно):</Label>
            <Input
              type="datetime-local"
              value={endDate}
              disabled={isReadOnly}
              onChange={(e) => setEndDate(e.target.value)}
              className={isReadOnly ? 'bg-slate-200/70 text-slate-600' : 'bg-white'}
            />
          </div>
        </div>
      </div>

      {/* Участники сбора (двухпанельный выбор) */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div>
          <h4 className="font-semibold text-slate-800 text-sm">Участники сбора</h4>
          <p className="text-xs text-muted-foreground">Выбор ролей участников сбора, настройка согласования и супервайзера</p>
        </div>
        <div className="grid grid-cols-[1fr_auto_1.2fr] gap-3 items-center">
          {/* Доступные участники */}
          <div className="border rounded-lg p-2.5 min-h-[145px] bg-slate-50/40">
            <div className="text-xs font-semibold text-slate-700 mb-2">Доступные участники</div>
            <div className="space-y-1">
              {availableRoles.map((r) => {
                const active = highlightedAvail.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={isReadOnly}
                    onClick={() =>
                      setHighlightedAvail((prev) =>
                        prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                      )
                    }
                    className={`w-full text-left px-2 py-1 rounded text-xs transition-colors ${
                      active ? 'bg-blue-100 text-blue-900 font-medium' : 'hover:bg-slate-100 text-slate-700'
                    } ${isReadOnly ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Кнопки переноса */}
          <div className="flex flex-col gap-1.5">
            <Button type="button" variant="outline" size="icon" className="h-7 w-7" disabled={isReadOnly || highlightedAvail.length === 0} onClick={moveRight} title="Добавить выбранных">
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="h-7 w-7" disabled={isReadOnly || availableRoles.length === 0} onClick={moveAllRight} title="Добавить всех">
              <ChevronsRight className="h-3.5 w-3.5" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="h-7 w-7" disabled={isReadOnly || highlightedSel.length === 0} onClick={moveLeft} title="Убрать выбранных">
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button type="button" variant="outline" size="icon" className="h-7 w-7" disabled={isReadOnly || selectedRoles.length === 0} onClick={moveAllLeft} title="Убрать всех">
              <ChevronsLeft className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Выбранные участники */}
          <div className="border rounded-lg p-2.5 min-h-[145px] bg-white">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-600 border-b">
                  <th className="text-left pb-1.5 font-semibold">Выбранные участники</th>
                  <th className="text-center pb-1.5 font-medium text-[11px] leading-tight">Ввод/<br />Согласование</th>
                  <th className="text-center pb-1.5 font-medium text-[11px]">Супервайзер</th>
                </tr>
              </thead>
              <tbody>
                {ALL_ROLES.filter((r) => selectedRoles.includes(r.id)).map((r) => {
                  const isHighlighted = highlightedSel.includes(r.id);
                  const isApp = r.id !== 'mef' && approvers.includes(r.id);
                  const isSup = superAdmins.includes(r.id);
                  return (
                    <tr key={r.id} className={isHighlighted ? 'bg-blue-50/70' : ''}>
                      <td className="py-1.5">
                        <button
                          type="button"
                          disabled={isReadOnly}
                          onClick={() =>
                            setHighlightedSel((prev) =>
                              prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                            )
                          }
                          className={`text-left w-full ${isReadOnly ? 'text-slate-400 cursor-not-allowed' : 'text-slate-800 cursor-pointer font-medium'}`}
                        >
                          {r.label}
                        </button>
                      </td>
                      <td className="py-1.5 text-center">
                        <input
                          type="checkbox"
                          checked={isApp}
                          disabled={isReadOnly || r.id === 'mef'}
                          onChange={(e) => {
                            if (r.id === 'mef') return;
                            if (e.target.checked) setApprovers([...approvers, r.id]);
                            else setApprovers(approvers.filter((x) => x !== r.id));
                          }}
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 disabled:opacity-50"
                        />
                      </td>
                      <td className="py-1.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSup}
                          disabled={isReadOnly}
                          onChange={(e) => {
                            if (e.target.checked) setSuperAdmins([...superAdmins, r.id]);
                            else setSuperAdmins(superAdmins.filter((x) => x !== r.id));
                          }}
                          className="h-4 w-4 rounded border-gray-300 text-blue-600 disabled:opacity-50"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Периоды сбора */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div>
          <h4 className="font-semibold text-slate-800 text-sm">Периоды сбора</h4>
          <p className="text-xs text-muted-foreground">Настройка отчетных, оценочных и прогнозных периодов</p>
        </div>

        {/* Тип периодов */}
        <div className="space-y-1">
          <Label className="text-xs font-medium">
            <span className="text-red-500">*</span> Тип периодов:
          </Label>
          <div className="inline-flex rounded-md border border-slate-200 p-0.5 bg-slate-50">
            <button
              type="button"
              disabled={isReadOnly}
              onClick={() => setPeriodType('year')}
              className={`px-3 py-1 text-xs rounded transition-colors ${
                periodType === 'year'
                  ? 'bg-[#1e3a8a] text-white font-medium'
                  : 'text-slate-600 hover:text-slate-900'
              } ${isReadOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Год.
            </button>
            <button
              type="button"
              disabled={isReadOnly}
              onClick={() => setPeriodType('quarter')}
              className={`px-3 py-1 text-xs rounded transition-colors ${
                periodType === 'quarter'
                  ? 'bg-[#1e3a8a] text-white font-medium'
                  : 'text-slate-600 hover:text-slate-900'
              } ${isReadOnly ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
            >
              Квартал.
            </button>
          </div>
        </div>

        {/* Отчетные периоды */}
        <div className="space-y-1">
          <Label className="text-xs font-medium">Отчетные периоды:</Label>
          <div className={`flex flex-wrap items-center gap-1.5 min-h-[38px] p-1.5 rounded-md border ${isReadOnly ? 'bg-slate-200/60 border-slate-200' : 'bg-white border-slate-200'}`}>
            {reportingPeriods.map((p) => (
              <Badge key={p} variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200 font-normal gap-1">
                {formatPeriodLabel(p)}
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => setReportingPeriods(reportingPeriods.filter((x) => x !== p))}
                    className="hover:text-blue-950 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
            {!isReadOnly && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value && !reportingPeriods.includes(e.target.value)) {
                    setReportingPeriods([...reportingPeriods, e.target.value]);
                  }
                }}
                className="text-xs text-slate-500 bg-transparent outline-none cursor-pointer ml-auto"
              >
                <option value="">+ Добавить</option>
                {repOptions.filter((o) => !reportingPeriods.includes(o.value)).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Оценочный период */}
        <div className="space-y-1">
          <Label className="text-xs font-medium">
            <span className="text-red-500">*</span> Оценочный период:
          </Label>
          <Select value={estimatedPeriod} onValueChange={setEstimatedPeriod} disabled={isReadOnly}>
            <SelectTrigger className={`h-9 text-xs ${isReadOnly ? 'bg-slate-200/60' : 'bg-white'}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {estOptions.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Прогнозные периоды */}
        <div className="space-y-1">
          <Label className="text-xs font-medium">Прогнозные периоды:</Label>
          <div className={`flex flex-wrap items-center gap-1.5 min-h-[38px] p-1.5 rounded-md border ${isReadOnly ? 'bg-slate-200/60 border-slate-200' : 'bg-white border-slate-200'}`}>
            {forecastPeriods.map((p) => (
              <Badge key={p} variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200 font-normal gap-1">
                {formatPeriodLabel(p)}
                {!isReadOnly && (
                  <button
                    type="button"
                    onClick={() => setForecastPeriods(forecastPeriods.filter((x) => x !== p))}
                    className="hover:text-blue-950 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </Badge>
            ))}
            {!isReadOnly && (
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value && !forecastPeriods.includes(e.target.value)) {
                    setForecastPeriods([...forecastPeriods, e.target.value]);
                  }
                }}
                className="text-xs text-slate-500 bg-transparent outline-none cursor-pointer ml-auto"
              >
                <option value="">+ Добавить</option>
                {forOptions.filter((o) => !forecastPeriods.includes(o.value)).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Столбец консервативного прогноза */}
        <label className={`flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 select-none ${isReadOnly ? 'bg-slate-100/70 cursor-not-allowed opacity-70' : 'bg-slate-50/40 cursor-pointer'}`}>
          <input
            type="checkbox"
            checked={hasConservative}
            disabled={isReadOnly}
            onChange={(e) => setHasConservative(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-blue-600"
          />
          <span className="text-xs font-medium text-slate-800">Столбец консервативного прогноза</span>
        </label>
      </div>

      {/* Настройка колонок в рабочих местах (сохранённый блок) */}
      <div className="space-y-2.5 p-4 bg-slate-50/80 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2">
          <Columns className="h-4 w-4 text-blue-700" />
          <Label className="font-semibold text-slate-800 text-xs uppercase tracking-wide">
            Настройка колонок в рабочих местах
          </Label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {renderColumnSelector('1. Рабочее место ОМСУ', omsuCols, setOmsuCols)}
          {renderColumnSelector('2. Рабочее место ЦИО', cioCols, setCioCols)}
          {renderColumnSelector('3. Рабочее место МЭФ', mefCols, setMefCols)}
        </div>
      </div>

      {/* Дополнительные параметры */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div>
          <h4 className="font-semibold text-slate-800 text-sm">Дополнительные параметры</h4>
          <p className="text-xs text-muted-foreground">Настройка отображения колонок в таблице сбора данных</p>
        </div>
        <label className={`flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 select-none ${isReadOnly ? 'bg-slate-100/70 cursor-not-allowed opacity-70' : 'bg-slate-50/40 cursor-pointer'}`}>
          <input
            type="checkbox"
            checked={hasNote}
            disabled={isReadOnly}
            onChange={(e) => setHasNote(e.target.checked)}
            className="h-4 w-4 rounded border-gray-300 text-blue-600"
          />
          <span className="text-xs font-medium text-slate-800">Добавить поле Примечание</span>
        </label>
      </div>

      {/* Футер с кнопками */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t">
        {savedSuccess && (
          <Badge className="bg-green-100 text-green-800 border-green-200 mr-auto">
            <Check className="h-3.5 w-3.5 mr-1" /> Настройки сохранены
          </Badge>
        )}
        <Button
          type="button"
          onClick={handleSave}
          disabled={isReadOnly}
          className="bg-[#1e3a8a] hover:bg-[#1e3a8a]/90 text-white disabled:opacity-40"
        >
          Сохранить
        </Button>
        {onClose && (
          <Button type="button" variant="outline" onClick={onClose}>
            Отмена
          </Button>
        )}
      </div>
    </div>
  );
}
