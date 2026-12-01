import { useState, useMemo } from 'react';
import { useStore } from '@/lib/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  PlayCircle, StopCircle, MoreHorizontal, Plus, Pencil, Trash2,
  Check, ShieldAlert, ArrowUpDown, Filter,
} from 'lucide-react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CollectionFormSettings } from '@/components/CollectionFormSettings';

function formatPeriodTag(code: string): string {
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

type SortKey = 'name' | 'launchedAt' | 'endedAt' | 'status' | 'initiator';

/** Вкладка «Управление»: карточка активного сбора, меню действий, модалка настроек и таблица истории */
export function MefManage({ block }: { block?: string; goRating?: () => void; goReport?: () => void }) {
  const { state, dispatch } = useStore();

  const isRating = state.campaign.module === 'rating';
  const isUkaz = state.campaign.module === 'ukaz';
  const activeBlock = block || (isUkaz ? 'ukaz_main' : isRating ? 'rating_main' : 'mun');
  const settings = state.blockSettings[activeBlock];

  const isCollecting = state.campaign.status === 'collecting';

  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'edit' | 'create'>('edit');

  // Фильтры и сортировка таблицы «История»
  const [filters, setFilters] = useState({
    name: '',
    launchedAt: '',
    endedAt: '',
    status: '',
    initiator: '',
  });
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortAsc, setSortAsc] = useState(true);

  const openModal = (mode: 'edit' | 'create') => {
    setMenuOpen(false);
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleDeleteCurrent = () => {
    setMenuOpen(false);
    if (isCollecting) return;
    dispatch({ type: 'CAMPAIGN_DELETE_CURRENT' });
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const filteredHistory = useMemo(() => {
    const rows = (state.collectionHistory || []).filter((item) => {
      if (filters.name && !item.name.toLowerCase().includes(filters.name.toLowerCase())) return false;
      if (filters.launchedAt && !item.launchedAt.toLowerCase().includes(filters.launchedAt.toLowerCase())) return false;
      if (filters.endedAt && !item.endedAt.toLowerCase().includes(filters.endedAt.toLowerCase())) return false;
      if (filters.status && !item.status.toLowerCase().includes(filters.status.toLowerCase())) return false;
      if (filters.initiator && !item.initiator.toLowerCase().includes(filters.initiator.toLowerCase())) return false;
      return true;
    });
    if (!sortKey) return rows;
    return [...rows].sort((a, b) => {
      const av = (a[sortKey] || '').toLowerCase();
      const bv = (b[sortKey] || '').toLowerCase();
      if (av < bv) return sortAsc ? -1 : 1;
      if (av > bv) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [state.collectionHistory, filters, sortKey, sortAsc]);

  const approvers = settings?.approvers || ['omsu', 'cio', 'mef'];
  const superAdmins = settings?.columnConfig?.superAdmins || ['mef'];
  const repPeriods = settings?.reportingPeriods?.length ? settings.reportingPeriods : ['y2023', 'y2024', 'y2025'];
  const estPeriod = settings?.estimatedPeriods?.[0] || 'y2026';
  const forPeriods = settings?.forecastPeriods?.length ? settings.forecastPeriods : ['y2027', 'y2028', 'y2029'];

  return (
    <div className="space-y-6">
      {/* Карточка текущего сбора */}
      <div
        className={`rounded-xl border bg-white p-5 shadow-2xs transition-colors ${isCollecting ? 'border-emerald-400' : 'border-slate-300'
          }`}
      >
        {/* Верхняя строка: название, даты, срез и элементы управления */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-lg font-bold text-slate-900">{state.campaign.name}</h2>
              <span className="text-xs text-slate-500">
                с {formatDateRu(state.campaign.startDate)} по {formatDateRu(state.campaign.deadlineMef)}
              </span>
            </div>
            <div className="text-xs font-medium text-slate-700 mt-1">
              {state.campaign.sliceName || 'Срез №5 с 19.11.2026'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isCollecting ? (
              <button
                type="button"
                onClick={() => dispatch({ type: 'CAMPAIGN_STOP', stoppedBy: 'manual' })}
                title="Остановить сбор"
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <StopCircle className="h-4 w-4 text-rose-500 shrink-0" />
                <span>Сбор запущен {state.campaign.launchedAt}</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                {state.campaign.status === 'draft' && state.campaign.stoppedBy === 'manual' && (
                  <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                    Остановлен
                  </span>
                )}
                {state.campaign.status === 'scheduled' && (
                  <span className="inline-flex items-center rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800">
                    Запланирован
                  </span>
                )}
                {state.campaign.status === 'completed' && (
                  <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    Завершен
                  </span>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={() => dispatch({ type: 'CAMPAIGN_LAUNCH', launchedBy: 'manual' })}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 cursor-pointer"
                >
                  <PlayCircle className="h-4 w-4 mr-1.5" />
                  Запустить сбор
                </Button>
              </div>
            )}

            {/* Меню "..." */}
            <Popover open={menuOpen} onOpenChange={setMenuOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-60 p-1.5">
                <button
                  type="button"
                  disabled={isCollecting}
                  onClick={() => openModal('create')}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-md text-left transition-colors ${isCollecting
                      ? 'text-slate-400 cursor-not-allowed'
                      : 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                    }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Создать новый сбор</span>
                </button>
                <button
                  type="button"
                  onClick={() => openModal('edit')}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-md text-left text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Редактировать текущий сбор</span>
                </button>
                <button
                  type="button"
                  disabled={isCollecting}
                  onClick={handleDeleteCurrent}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs rounded-md text-left transition-colors ${isCollecting
                      ? 'text-slate-400 cursor-not-allowed'
                      : 'text-rose-600 hover:bg-rose-50 cursor-pointer'
                    }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Удалить текущий сбор</span>
                </button>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* 4 сводных блока */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          {/* Участники сбора */}
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col items-center justify-center gap-2.5 min-h-[82px]">
            <span className="text-xs font-medium text-slate-700">Участники сбора</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {(['omsu', 'cio', 'mef'] as const).map((role) => {
                const isApp = approvers.includes(role);
                const isSup = superAdmins.includes(role);
                if (!isApp && !isSup) return null;
                const label = role === 'omsu' ? 'ОМСУ' : role === 'cio' ? 'ЦИО' : 'МЭФ';
                if (isSup && !isApp) {
                  return (
                    <span
                      key={role}
                      title="Супервайзер (Суперадмин)"
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200"
                    >
                      {label}
                      <ShieldAlert className="h-3 w-3" />
                    </span>
                  );
                }
                return (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200"
                  >
                    {label}
                    <Check className="h-3 w-3" />
                  </span>
                );
              })}
            </div>
          </div>

          {/* Отчетные периоды */}
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col items-center justify-center gap-2.5 min-h-[82px]">
            <span className="text-xs font-medium text-slate-700">Отчетные периоды</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {repPeriods.map((p) => (
                <span
                  key={p}
                  className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200"
                >
                  {formatPeriodTag(p)}
                </span>
              ))}
            </div>
          </div>

          {/* Оценочный период */}
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col items-center justify-center gap-2.5 min-h-[82px]">
            <span className="text-xs font-medium text-slate-700">Оценочный период</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <span className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
                {formatPeriodTag(estPeriod)}
              </span>
            </div>
          </div>

          {/* Прогнозные периоды */}
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-3 flex flex-col items-center justify-center gap-2.5 min-h-[82px]">
            <span className="text-xs font-medium text-slate-700">Прогнозные периоды</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {forPeriods.map((p) => (
                <span
                  key={p}
                  className="px-2.5 py-0.5 rounded-md text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200"
                >
                  {formatPeriodTag(p)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Таблица «История» */}
      <div className="space-y-2.5">
        <h3 className="text-base font-bold text-slate-900">История</h3>
        <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b bg-slate-50/70 text-slate-700">
                <th className="p-2.5 text-center font-semibold w-10 border-r">№</th>
                <th className="p-2.5 text-center font-semibold border-r">
                  <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-950">
                    Наименование <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="p-2.5 text-center font-semibold border-r">Срез</th>
                <th className="p-2.5 text-center font-semibold border-r">
                  <button type="button" onClick={() => toggleSort('launchedAt')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-950">
                    Дата запуска <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="p-2.5 text-center font-semibold border-r">
                  <button type="button" onClick={() => toggleSort('endedAt')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-950">
                    Дата окончания <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="p-2.5 text-center font-semibold border-r">
                  <button type="button" onClick={() => toggleSort('status')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-950">
                    Статус <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
                <th className="p-2.5 text-center font-semibold">
                  <button type="button" onClick={() => toggleSort('initiator')} className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-950">
                    Инициатор <ArrowUpDown className="h-3 w-3 text-slate-400" />
                  </button>
                </th>
              </tr>
              {/* Строка поиска по колонкам */}
              <tr className="border-b bg-white">
                <th className="p-1.5 border-r" />
                <th className="p-1.5 border-r">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Filter className="h-3 w-3 shrink-0" />
                    <Input
                      value={filters.name}
                      onChange={(e) => setFilters({ ...filters, name: e.target.value })}
                      placeholder="Введите текст для поиска..."
                      className="h-6 text-[11px] border-0 shadow-none px-1 focus-visible:ring-0"
                    />
                  </div>
                </th>
                <th className="p-1.5 border-r" />
                <th className="p-1.5 border-r">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Filter className="h-3 w-3 shrink-0" />
                    <Input
                      value={filters.launchedAt}
                      onChange={(e) => setFilters({ ...filters, launchedAt: e.target.value })}
                      placeholder="Введите текст для поиска..."
                      className="h-6 text-[11px] border-0 shadow-none px-1 focus-visible:ring-0"
                    />
                  </div>
                </th>
                <th className="p-1.5 border-r">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Filter className="h-3 w-3 shrink-0" />
                    <Input
                      value={filters.endedAt}
                      onChange={(e) => setFilters({ ...filters, endedAt: e.target.value })}
                      placeholder="Введите текст для поиска..."
                      className="h-6 text-[11px] border-0 shadow-none px-1 focus-visible:ring-0"
                    />
                  </div>
                </th>
                <th className="p-1.5 border-r">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Filter className="h-3 w-3 shrink-0" />
                    <Input
                      value={filters.status}
                      onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                      placeholder="Введите текст для поиска..."
                      className="h-6 text-[11px] border-0 shadow-none px-1 focus-visible:ring-0"
                    />
                  </div>
                </th>
                <th className="p-1.5">
                  <div className="flex items-center gap-1 text-slate-400">
                    <Filter className="h-3 w-3 shrink-0" />
                    <Input
                      value={filters.initiator}
                      onChange={(e) => setFilters({ ...filters, initiator: e.target.value })}
                      placeholder="Введите текст для поиска..."
                      className="h-6 text-[11px] border-0 shadow-none px-1 focus-visible:ring-0"
                    />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredHistory.map((item, idx) => (
                <tr key={item.id} className="border-b last:border-b-0 hover:bg-slate-50/70">
                  <td className="p-2.5 text-center text-slate-500 border-r">{idx + 1}</td>
                  <td className="p-2.5 text-center text-slate-800 border-r">{item.name}</td>
                  <td className="p-2.5 text-center font-semibold text-slate-800 border-r">{item.slice}</td>
                  <td className="p-2.5 text-center text-slate-700 border-r">{item.launchedAt}</td>
                  <td className="p-2.5 text-center text-slate-700 border-r">{item.endedAt}</td>
                  <td className="p-2.5 text-center text-slate-700 border-r">{item.status}</td>
                  <td className="p-2.5 text-center text-slate-700">{item.initiator}</td>
                </tr>
              ))}
              {filteredHistory.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    Записи не найдены
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Модальное окно создания/редактирования сбора */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto p-6">
          <CollectionFormSettings
            block={activeBlock}
            mode={modalMode}
            onClose={() => setModalOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
