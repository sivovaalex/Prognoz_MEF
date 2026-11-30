import { useState, useEffect } from 'react';
import { useStore } from '@/lib/store';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Save, Check, ShieldCheck, Columns, Wand2, RotateCcw } from 'lucide-react';
import type { WorkspaceColumnConfig, ColumnSource } from '@/lib/types';

const currentYear = new Date().getFullYear();
const currentQuarter = Math.floor(new Date().getMonth() / 3) + 1;

const repOptions: { value: string; label: string }[] = [];
for (let y = currentYear - 10; y <= currentYear; y++) {
  const prefix = y === currentYear ? '[Текущий год]' : `[Текущий год - ${currentYear - y} год]`;
  repOptions.push({ value: `y${y}`, label: `${prefix} (${y} год)` });
  for (let q = 1; q <= 4; q++) {
    if (y === currentYear && q > currentQuarter) break;
    repOptions.push({ value: `q${q}_${y}`, label: `${prefix} ${q} квартал (${q} квартал ${y} года)` });
  }
}
repOptions.reverse(); // Показываем свежие сверху

const estOptions: { value: string; label: string }[] = [{ value: 'none', label: 'Нет' }];
for (let y = currentYear - 1; y <= currentYear + 1; y++) {
  const prefix = y === currentYear ? '[Текущий год]' : y < currentYear ? '[Прошлый год]' : '[Следующий год]';
  estOptions.push({ value: `y${y}`, label: `${prefix} (${y} год)` });
  for (let q = 1; q <= 4; q++) {
    estOptions.push({ value: `q${q}_${y}`, label: `${prefix} ${q} квартал (${q} квартал ${y} года)` });
  }
}

const forOptions: { value: string; label: string }[] = [];
for (let y = currentYear; y <= currentYear + 15; y++) {
  const prefix = y === currentYear ? '[Текущий год]' : `[Текущий год + ${y - currentYear} год]`;
  forOptions.push({ value: `y${y}`, label: `${prefix} (${y} год)` });
  for (let q = 1; q <= 4; q++) {
    forOptions.push({ value: `q${q}_${y}`, label: `${prefix} ${q} квартал (${q} квартал ${y} года)` });
  }
}

const ALL_SOURCES: { id: ColumnSource; label: string }[] = [
  { id: 'omsu', label: 'ОМСУ' },
  { id: 'cio', label: 'ЦИО' },
  { id: 'mef', label: 'МЭФ' },
];

interface CollectionFormSettingsProps {
  block: string;
}

export function CollectionFormSettings({ block }: CollectionFormSettingsProps) {
  const { state, dispatch } = useStore();

  const [settingsForm, setSettingsForm] = useState<('omsu' | 'cio' | 'mef')[]>(['omsu', 'cio', 'mef']);
  const [settingsRep, setSettingsRep] = useState<string[]>([]);
  const [settingsEst, setSettingsEst] = useState<string>('none');
  const [settingsFor, setSettingsFor] = useState<string[]>([]);
  const [settingsNote, setSettingsNote] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  // Поштучный выбор колонок для каждого рабочего места
  const [omsuCols, setOmsuCols] = useState<ColumnSource[]>(['omsu']);
  const [cioCols, setCioCols] = useState<ColumnSource[]>(['omsu', 'cio']);
  const [mefCols, setMefCols] = useState<ColumnSource[]>(['cio', 'mef']);
  const [superAdmins, setSuperAdmins] = useState<('omsu' | 'cio' | 'mef')[]>(['mef']);

  useEffect(() => {
    const s = state.blockSettings[block];
    setSettingsForm(s?.approvers || ['omsu', 'cio', 'mef']);
    setSettingsRep(s?.reportingPeriods || []);
    setSettingsEst(s?.estimatedPeriods?.[0] || 'none');
    setSettingsFor(s?.forecastPeriods || []);
    setSettingsNote(s?.hasNote || false);

    // Колонки и суперадмины
    const cfg = s?.columnConfig;
    if (cfg?.omsuVisibleCols) setOmsuCols(cfg.omsuVisibleCols);
    else setOmsuCols(block === 'mun' ? ['omsu'] : ['omsu', 'cio', 'mef']);

    if (cfg?.cioVisibleCols) setCioCols(cfg.cioVisibleCols);
    else setCioCols(block === 'mun' ? ['omsu', 'cio'] : ['omsu', 'cio', 'mef']);

    if (cfg?.mefVisibleCols) setMefCols(cfg.mefVisibleCols);
    else setMefCols(block === 'mun' ? ['cio', 'mef'] : ['omsu', 'cio', 'mef']);

    setSuperAdmins(cfg?.superAdmins || ['mef']);
    setSavedSuccess(false);
  }, [block, state.blockSettings]);

  // Применить шаблон «Муниципальный прогноз»
  const applyMunPreset = () => {
    setSettingsForm(['omsu', 'cio', 'mef']);
    setOmsuCols(['omsu']);
    setCioCols(['omsu', 'cio']);
    setMefCols(['cio', 'mef']);
    setSuperAdmins(['mef']);
  };

  // Сбросить к дефолту «все видят всё»
  const applyDefaultPreset = () => {
    setSettingsForm(['omsu', 'cio', 'mef']);
    setOmsuCols(['omsu', 'cio', 'mef']);
    setCioCols(['omsu', 'cio', 'mef']);
    setMefCols(['omsu', 'cio', 'mef']);
    setSuperAdmins(['mef']);
  };

  const toggleCol = (
    current: ColumnSource[],
    setCols: (val: ColumnSource[]) => void,
    id: ColumnSource
  ) => {
    if (current.includes(id)) {
      if (current.length === 1) return; // Минимум 1 колонка должна оставаться
      setCols(current.filter((c) => c !== id));
    } else {
      setCols([...current, id]);
    }
  };

  const saveSettings = () => {
    const columnConfig: WorkspaceColumnConfig = {
      omsuVisibleCols: omsuCols,
      cioVisibleCols: cioCols,
      mefVisibleCols: mefCols,
      superAdmins,
    };

    dispatch({
      type: 'UPDATE_BLOCK_SETTINGS',
      block,
      approvers: settingsForm,
      reportingPeriods: settingsRep,
      estimatedPeriods: [settingsEst],
      forecastPeriods: settingsFor,
      hasNote: settingsNote,
      columnConfig,
    });
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
    }, 3500);
  };

  // Компонент блока мультиселекта колонок
  const renderColumnSelector = (
    title: string,
    cols: ColumnSource[],
    setCols: (val: ColumnSource[]) => void
  ) => {
    return (
      <div className="space-y-2 p-3 bg-white rounded-lg border border-slate-200 shadow-2xs">
        <span className="font-semibold text-xs text-slate-800">{title}</span>
        <div className="space-y-1.5 pt-1.5 border-t border-slate-100">
          {ALL_SOURCES.map((src) => {
            const isChecked = cols.includes(src.id);
            return (
              <label
                key={src.id}
                className="flex items-center gap-2 py-1 px-1.5 rounded hover:bg-slate-50 cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => toggleCol(cols, setCols, src.id)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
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
  };

  return (
    <Card>
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base">Настройки формы сбора и видимости колонок</CardTitle>
          <p className="text-xs text-muted-foreground mt-0.5">
            Настройка участников, ролей супервайзера и поштучный выбор колонок в рабочих местах
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={applyMunPreset}
            className="h-8 text-xs font-medium text-blue-700 bg-blue-50/70 border-blue-200 hover:bg-blue-100 cursor-pointer shadow-2xs"
            title="Применить схему: ОМСУ [1] -> ЦИО [2: ОМСУ+ЦИО] -> МЭФ [2: ЦИО+МЭФ]"
          >
            <Wand2 className="h-3.5 w-3.5 mr-1" /> Шаблон: Муниципальный прогноз
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={applyDefaultPreset}
            className="h-8 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
            title="Все участники видят все 3 колонки"
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Все видят всё
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 text-sm">
        
        {/* Участники процесса и режим супервайзера */}
        <div className="space-y-2 p-3 bg-slate-50/80 rounded-xl border border-slate-200/80">
          <div className="flex items-center justify-between">
            <Label className="font-semibold text-slate-800 text-xs uppercase tracking-wide">
              Участники сбора и права Супервайзера (Суперадмина)
            </Label>
            <span className="text-[11px] text-muted-foreground">
              Супервайзер имеет постоянное право вписывать и согласовывать за всех
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="text-left py-1.5 px-2 font-semibold">Роль участника</th>
                  <th className="text-center py-1.5 px-2 font-semibold">Ввод / Согласование</th>
                  <th className="text-center py-1.5 px-2 font-semibold">
                    <span className="inline-flex items-center gap-1 text-blue-700">
                      <ShieldCheck className="h-3.5 w-3.5" /> Супервайзер (Суперадмин)
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60">
                {(['omsu', 'cio', 'mef'] as const).map((role) => {
                  const roleTitle = role === 'omsu' ? 'ОМСУ (Муниципалитеты)' : role === 'cio' ? 'ЦИО (Отраслевые ведомства)' : 'МЭФ (Министерство экономики)';
                  const isParticipant = settingsForm.includes(role);
                  const isSuper = superAdmins.includes(role);

                  return (
                    <tr key={role} className="hover:bg-white/60 transition-colors">
                      <td className="py-2 px-2 font-medium text-slate-800">
                        {roleTitle}
                      </td>
                      <td className="py-2 px-2 text-center">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isParticipant}
                            onChange={(e) => {
                              if (e.target.checked) setSettingsForm([...settingsForm, role]);
                              else setSettingsForm(settingsForm.filter((r) => r !== role));
                            }}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                          <span className="text-[11px] text-slate-600">
                            {isParticipant ? 'Участвует' : 'Исключён'}
                          </span>
                        </label>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSuper}
                            onChange={(e) => {
                              if (e.target.checked) setSuperAdmins([...superAdmins, role]);
                              else setSuperAdmins(superAdmins.filter((r) => r !== role));
                            }}
                            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                          />
                          <span className={isSuper ? "text-[11px] font-semibold text-indigo-700" : "text-[11px] text-slate-500"}>
                            {isSuper ? 'Да (может всё)' : 'Нет'}
                          </span>
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Конфигурация видимости колонок в рабочих местах через мультиселект */}
        <div className="space-y-2.5 p-3 bg-slate-50/80 rounded-xl border border-slate-200/80">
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

        {/* Отчётные периоды */}
        <div className="space-y-1.5">
          <Label className="font-medium text-slate-700">Отчётные периоды</Label>
          <select
            multiple
            className="w-full h-24 p-2 text-xs border rounded-md focus:ring-1 focus:ring-blue-500 bg-white"
            value={settingsRep}
            onChange={(e) => setSettingsRep(Array.from(e.target.selectedOptions).map((o) => o.value))}
          >
            {repOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-muted-foreground">Зажмите Ctrl (или Cmd) для выбора нескольких элементов</p>
        </div>

        {/* Оценочные периоды */}
        <div className="space-y-1.5">
          <Label className="font-medium text-slate-700">Оценочные периоды</Label>
          <Select value={settingsEst} onValueChange={setSettingsEst}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-60">
              {estOptions.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Прогнозные периоды */}
        <div className="space-y-1.5">
          <Label className="font-medium text-slate-700">Прогнозные периоды</Label>
          <select
            multiple
            className="w-full h-24 p-2 text-xs border rounded-md focus:ring-1 focus:ring-blue-500 bg-white"
            value={settingsFor}
            onChange={(e) => setSettingsFor(Array.from(e.target.selectedOptions).map((o) => o.value))}
          >
            {forOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-muted-foreground">Зажмите Ctrl (или Cmd) для выбора нескольких элементов</p>
        </div>

        {/* Примечание */}
        <div className="space-y-1 pt-2 border-t">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              id={`setting-note-${block}`}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              checked={settingsNote}
              onChange={(e) => setSettingsNote(e.target.checked)}
            />
            <span className="text-sm font-medium leading-none">Добавить поле Примечание</span>
            <span className="text-xs text-muted-foreground font-normal">(необязательно)</span>
          </label>
          <p className="text-[11px] text-muted-foreground ml-6">
            Добавляет поле «Примечание» для показателя в таблицу
          </p>
        </div>

        {/* Кнопка сохранения */}
        <div className="flex items-center gap-3 pt-2">
          <Button onClick={saveSettings} className="bg-[#1e5c8f] hover:bg-[#1e5c8f]/90 text-white cursor-pointer shadow-xs">
            <Save className="h-4 w-4 mr-1.5" /> Сохранить настройки
          </Button>
          {savedSuccess && (
            <Badge className="bg-green-100 text-green-800 border-green-200">
              <Check className="h-3.5 w-3.5 mr-1" /> Настройки сохранены
            </Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
