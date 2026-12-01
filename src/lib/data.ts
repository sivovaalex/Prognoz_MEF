import { emptyValueFields, noteCellKey, noteRowCellCount, deriveNoteStatus, isNoteCellFilled } from './types';
import type {
  AppState, Cio, CioValue, Direction, Indicator,
  Municipality, OmsuValue, Role, MefValue, CellValue,
  NoteTemplate, NoteOmsuData, NoteCioData, NoteCampaign, NoteCellStatus,
} from './types';

// ─────────────────────────────────────────────────────────────
// Демонстрационные данные прототипа (in-memory, без бэкенда)
// Структура показателей Муниципального прогноза — по файлу
// «Показатели Мунпрогноза.xlsx» (разделы 1, 3, 7, 8, 9, 11, 13)
// ─────────────────────────────────────────────────────────────

// Роли прототипа
export const ROLES: Role[] = [
  {
    id: 'admin',
    name: 'Администратор',
    org: 'ГУ МО «ЦИОГВ»',
    description: 'Настройка показателей, справочников и кампаний сбора данных',
  },
  {
    id: 'mef',
    name: 'Министерство экономики и финансов',
    org: 'МЭФ Московской области',
    description: 'Запуск кампании, контроль хода сбора, согласование данных ЦИО, областной прогноз',
  },
  {
    id: 'cio',
    name: 'Пользователь ЦИО',
    org: 'Министерство инвестиций, промышленности и науки Московской области',
    description: 'Согласование форм ОМСУ и внесение собственных значений по закреплённым показателям',
  },
  {
    id: 'omsu',
    name: 'Пользователь ОМСУ',
    org: 'Администрация городского округа Балашиха',
    description: 'Заполнение показателей муниципального прогноза, подписание ЭЦП, отправка на согласование',
  },
];

// Сферы (разделы Муниципального прогноза)
//   1. Демографические показатели
//   3. Промышленное производство
//   7. Малое и среднее предпринимательство
//   8. Инвестиции
//   9. Строительство
//   11. Труд и заработная плата
//   13. Торговля и услуги
export const DIRECTIONS: Direction[] = [
  { id: 'd1', name: '1. Демографические показатели', cioIds: ['c1'], actualFrom: '2024-01-01' },
  { id: 'd2', name: '3. Промышленное производство', cioIds: ['c2'], actualFrom: '2024-01-01' },
  { id: 'd3', name: '7. Малое и среднее предпринимательство', cioIds: ['c2'], actualFrom: '2024-01-01' },
  { id: 'd4', name: '8. Инвестиции', cioIds: ['c2'], actualFrom: '2024-01-01' },
  { id: 'd5', name: '9. Строительство', cioIds: ['c3'], actualFrom: '2024-01-01' },
  { id: 'd6', name: '11. Труд и заработная плата', cioIds: ['c1', 'c2', 'c4'], actualFrom: '2024-01-01' },
  { id: 'd7', name: '13. Торговля и услуги', cioIds: ['c5'], actualFrom: '2024-01-01' },
];

// Ответственные ЦИО (по файлу показателей)
export const CIOS: Cio[] = [
  { id: 'c1', name: 'Министерство экономики и финансов Московской области', short: 'МЭФ' },
  { id: 'c2', name: 'Министерство инвестиций, промышленности и науки Московской области', short: 'Мининвест' },
  { id: 'c3', name: 'Министерство жилищной политики Московской области', short: 'Минжилпол' },
  { id: 'c4', name: 'Министерство социального развития Московской области', short: 'Минсоц' },
  { id: 'c5', name: 'Министерство сельского хозяйства и продовольствия Московской области', short: 'Минсельхоз' },
];

// Дополнительные ЦИО для модуля рейтинга (по референсному отчёту)
export const RATING_EXTRA_CIOS: Cio[] = [
  { id: 'c_mininter', name: 'Министерство информатизации и связи Московской области', short: 'Мининтер' },
  { id: 'c_minsport', name: 'Министерство физической культуры и спорта Московской области', short: 'Минспорт' },
  { id: 'c_mimp', name: 'Министерство имущественных и земельных отношений Московской области', short: 'МИМП' },
  { id: 'c_gurb', name: 'Главное управление региональной безопасности Московской области', short: 'ГУРБ' },
  { id: 'c_mingos', name: 'Министерство государственного управления Московской области', short: 'Мингос' },
];

// Текущий пользователь-ЦИО (для демо)
export const CURRENT_CIO = 'c2'; // Мининвест
// МЭФ как отраслевой ЦИО по закреплённым за ним показателям
export const MEF_CIO = 'c1'; // Министерство экономики и финансов
// Текущий пользователь-ОМСУ (для демо)
export const CURRENT_OMSU = 'm1'; // Балашиха

export const MUNICIPALITIES: Municipality[] = [
  { id: 'm1', name: 'Балашиха' },
  { id: 'm2', name: 'Богородский' },
  { id: 'm3', name: 'Бронницы' },
  { id: 'm4', name: 'Волоколамский' },
  { id: 'm5', name: 'Воскресенск' },
  { id: 'm6', name: 'Выотово' },
  { id: 'm7', name: 'Дмитров' },
  { id: 'm8', name: 'Домодедово' },
  { id: 'm9', name: 'Дрезна' },
  { id: 'm10', name: 'Дубна' },
  { id: 'm11', name: 'Долгопрудный' },
  { id: 'm12', name: 'Электросталь' },
  { id: 'm13', name: 'Звенигород' },
  { id: 'm14', name: 'Истра' },
  { id: 'm15', name: 'Ивановское' },
  { id: 'm16', name: 'Клин' },
  { id: 'm17', name: 'Красногорск' },
  { id: 'm18', name: 'Краснознаменск', isZato: true },
  { id: 'm19', name: 'Кубинка' },
  { id: 'm20', name: 'Королёв' },
  { id: 'm21', name: 'Кимовский' },
  { id: 'm22', name: 'Люберцы' },
  { id: 'm23', name: 'Лотошино' },
  { id: 'm24', name: 'Луховицы' },
  { id: 'm25', name: 'Мытищи' },
  { id: 'm26', name: 'Наро-Фоминск' },
  { id: 'm27', name: 'Ногинск' },
  { id: 'm28', name: 'Одинцовский' },
  { id: 'm29', name: 'Орехово-Зуево' },
  { id: 'm30', name: 'Озёрный' },
  { id: 'm31', name: 'Подольск' },
  { id: 'm32', name: 'Пушкинский' },
  { id: 'm33', name: 'Раменский' },
  { id: 'm34', name: 'Реутов' },
  { id: 'm35', name: 'Рошаль' },
  { id: 'm36', name: 'Серпухов' },
  { id: 'm37', name: 'Сергиево-Посадский' },
  { id: 'm38', name: 'Шатура' },
  { id: 'm39', name: 'Ступино' },
  { id: 'm40', name: 'Талдом' },
  { id: 'm41', name: 'Химки' },
  { id: 'm42', name: 'Чехов' },
  { id: 'm43', name: 'Щёлково' },
  { id: 'm44', name: 'Егорьевск' },
  { id: 'm45', name: 'Солнечногорск' },
  { id: 'm46', name: 'Раменское' },
  { id: 'm47', name: 'Красноармейск' },
  { id: 'm48', name: 'Шаховская' },
  { id: 'm49', name: 'Зарайск' },
  { id: 'm50', name: 'Кашира' },
  { id: 'm51', name: 'Серебряные Пруды' },
  { id: 'm52', name: 'Власиха', isZato: true },
  { id: 'm53', name: 'Восход', isZato: true },
  { id: 'm54', name: 'Звёздный городок', isZato: true },
  { id: 'm55', name: 'Молодёжный', isZato: true },
];

// Показатели Муниципального прогноза — по файлу «Показатели Мунпрогноза.xlsx».
// Иерархия задана отступом в файле: level 1 — верхний уровень, 2+ — вложенные;
// parentId — родительская строка. Строки без единицы измерения — группы (isGroup):
// не заполняются и не участвуют в расчёте рейтинга.
// Нумерация иерархическая: «раздел.номер.подномер…».
// Показатели с префиксом «Справочно:» — справочные.
export const INDICATORS: Indicator[] = [
  { id: 'i1', num: '1.1', name: 'Справочно: Численность постоянного населения (на конец года)', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'i2', num: '1.1.1', name: 'Справочно: Число родившихся', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i3', num: '1.1.2', name: 'Справочно: Общий коэффициент рождаемости', directionId: 'd1', cioId: 'c1', unit: 'число родившихся на 1000 человек населения', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i4', num: '1.1.3', name: 'Справочно: Число умерших', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'min', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i5', num: '1.1.4', name: 'Справочно: Общий коэффициент смертности', directionId: 'd1', cioId: 'c1', unit: 'число умерших на 1000 человек населения', optimum: 'min', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i6', num: '1.1.5', name: 'Справочно: Естественный прирост (убыль) населения', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i7', num: '1.1.6', name: 'Справочно: Коэффициент естественного прироста (убыли) населения', directionId: 'd1', cioId: 'c1', unit: 'на 1000 человек населения', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i8', num: '1.1.7', name: 'Справочно: Миграционный прирост (убыль) населения', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i9', num: '1.1.8', name: 'Справочно: Миграционный прирост (убыль) населения с учетом ввода МКД', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i10', num: '1.1.9', name: 'Справочно: Уровень обеспеченности населения жильем (на конец года) (за 2024 год)', directionId: 'd1', cioId: 'c1', unit: 'кв.метров на человека', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i11', num: '1.1.10', name: 'Справочно: Общий прирост населения', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i12', num: '1.1.11', name: 'Справочно: Численность постоянного населения (среднегодовая)', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i1', actualFrom: '2024-01-01' },
  { id: 'i13', num: '1.1.12', name: 'по численности постоянного населения, в том числе в возрасте:', directionId: 'd1', cioId: 'c1', unit: '—', optimum: 'max', weight: 0, formula: '—', level: 2, parentId: 'i1', isGroup: true, actualFrom: '2024-01-01' },
  { id: 'i14', num: '1.1.12.1', name: 'до 3 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i13', actualFrom: '2024-01-01' },
  { id: 'i15', num: '1.1.12.2', name: 'от 3 до 7 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i13', actualFrom: '2024-01-01' },
  { id: 'i16', num: '1.1.12.3', name: 'от 7 до 17 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i13', actualFrom: '2024-01-01' },
  { id: 'i17', num: '1.1.12.3.1', name: 'Справочно: численность постоянного населения в возрасте 0 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i18', num: '1.1.12.3.2', name: 'Справочно: численность постоянного населения в возрасте 1 года', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i19', num: '1.1.12.3.3', name: 'Справочно: численность постоянного населения в возрасте 2 года', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i20', num: '1.1.12.3.4', name: 'Справочно: численность постоянного населения в возрасте 3 года', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i21', num: '1.1.12.3.5', name: 'Справочно: численность постоянного населения в возрасте 4 года', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i22', num: '1.1.12.3.6', name: 'Справочно: численность постоянного населения в возрасте 5 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i23', num: '1.1.12.3.7', name: 'Справочно: численность постоянного населения в возрасте 6 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i24', num: '1.1.12.3.8', name: 'Справочно: численность постоянного населения в возрасте 7 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i25', num: '1.1.12.3.9', name: 'Справочно: численность постоянного населения в возрасте 8 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i26', num: '1.1.12.3.10', name: 'Справочно: численность постоянного населения в возрасте 9 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i27', num: '1.1.12.3.11', name: 'Справочно: численность постоянного населения в возрасте 10 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i28', num: '1.1.12.3.12', name: 'Справочно: численность постоянного населения в возрасте 11 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i29', num: '1.1.12.3.13', name: 'Справочно: численность постоянного населения в возрасте 12 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i30', num: '1.1.12.3.14', name: 'Справочно: численность постоянного населения в возрасте 13 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i31', num: '1.1.12.3.15', name: 'Справочно: численность постоянного населения в возрасте 14 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i32', num: '1.1.12.3.16', name: 'Справочно: численность постоянного населения в возрасте 15 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i33', num: '1.1.12.3.17', name: 'Справочно: численность постоянного населения в возрасте 16 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i34', num: '1.1.12.3.18', name: 'Справочно: численность постоянного населения в возрасте 17 лет', directionId: 'd1', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 4, parentId: 'i16', actualFrom: '2024-01-01' },
  { id: 'i35', num: '3.1', name: 'Объем отгруженных товаров собственного производства, выполненных работ и услуг собственными силами по промышленным видам деятельности по крупным и средним организациям (без организаций с численностью работающих менее 15 человек)', directionId: 'd2', cioId: 'c2', unit: 'млн.руб.в ценах соответствующих лет', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'i36', num: '3.2', name: 'Справочно: Темп роста объема отгруженных товаров собственного производства, выполненных работ и услуг собственными силами по промышленным видам деятельности по крупным и средним организациям (без организаций с численностью работающих менее 15 человек)', directionId: 'd2', cioId: 'c2', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i37', num: '3.2.1', name: 'Справочно: Индекс промышленного производства по крупным и средним организациям (без организаций с численностью работающих менее 15 человек)', directionId: 'd2', cioId: 'c2', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i36', actualFrom: '2024-01-01' },
  { id: 'i38', num: '3.2.2', name: 'Справочно: индекс-дефлятор цен', directionId: 'd2', cioId: 'c2', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i36', actualFrom: '2024-01-01' },
  { id: 'i39', num: '3.3', name: 'Справочно: Обрабатывающие производства', directionId: 'd2', cioId: 'c2', unit: '—', optimum: 'max', weight: 0, formula: '—', level: 1, parentId: null, isGroup: true, actualFrom: '2024-01-01' },
  { id: 'i40', num: '3.3.1', name: 'Справочно: Объем отгруженных товаров собственного производства, выполненных работ и услуг собственными силами о крупным и средним организациям (без организаций с численностью работающих менее 15 человек) - раздел C', directionId: 'd2', cioId: 'c2', unit: 'млн.руб.в ценах соответствующих лет', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i39', actualFrom: '2024-01-01' },
  { id: 'i41', num: '3.3.2', name: 'Справочно: Темп роста - раздел C', directionId: 'd2', cioId: 'c2', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i39', actualFrom: '2024-01-01' },
  { id: 'i100', num: '3.4', name: 'Причины увеличения/снижения промышленного производства по крупным и средним организациям (без организаций с численностью работающих менее 15 человек)', directionId: 'd2', cioId: 'c2', unit: '—', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i101', num: '3.5', name: 'Промышленные предприятия прекратившие/взл/продолжающие свою деятельность (с указанием вида деятельности)', directionId: 'd2', cioId: 'c2', unit: '—', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i102', num: '3.6', name: 'Предприятия, оказывающие существенное влияние на динамику промышленного производства', directionId: 'd2', cioId: 'c2', unit: '—', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i42', num: '7.1', name: 'Число малых и средних предприятий, включая микропредприятия (на конец года)', directionId: 'd3', cioId: 'c2', unit: 'единица', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'i43', num: '7.2', name: 'Справочно: в том числе, малых предприятий (включая микропредприятия)', directionId: 'd3', cioId: 'c2', unit: 'единица', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i44', num: '8.1', name: 'Инвестиции в основной капитал за счет всех источников финансирования (без субъектов малого предпринимательства и объемов инвестиций, не наблюдаемых прямыми статистическими методами) - всего', directionId: 'd4', cioId: 'c2', unit: 'млн.рублей', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'i45', num: '8.1.1', name: 'Справочно: индекс физического объема', directionId: 'd4', cioId: 'c2', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i44', actualFrom: '2024-01-01' },
  { id: 'i46', num: '8.1.1.1', name: 'Справочно: индекс-дефлятор цен', directionId: 'd4', cioId: 'c2', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i45', actualFrom: '2024-01-01' },
  { id: 'i47', num: '8.2', name: 'Справочно: Инвестиции в основной капитал (без субъектов малого предпринимательства и параметров неформальной деятельности) из местных бюджетов', directionId: 'd4', cioId: 'c2', unit: 'млн. рублей', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i48', num: '9.1', name: 'Объем жилищного строительства', directionId: 'd5', cioId: 'c3', unit: 'тыс. кв. м общей площади', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'i49', num: '9.2', name: 'Справочно: Темп роста объема жилищного строительства', directionId: 'd5', cioId: 'c3', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i50', num: '9.3', name: 'в том числе:', directionId: 'd5', cioId: 'c3', unit: '—', optimum: 'max', weight: 0, formula: '—', level: 1, parentId: null, isGroup: true, actualFrom: '2024-01-01' },
  { id: 'i51', num: '9.3.1', name: 'Справочно: Ввод общей площади жилых домов, построенных населением', directionId: 'd5', cioId: 'c3', unit: 'тыс. кв. м общей площади', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i50', actualFrom: '2024-01-01' },
  { id: 'i52', num: '9.3.2', name: 'Справочно: ввод жилья в многоквартирных жилых домах', directionId: 'd5', cioId: 'c3', unit: 'тыс. кв. м общей площади', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i50', actualFrom: '2024-01-01' },
  { id: 'i53', num: '11.1', name: 'Справочно: Количество созданных рабочих мест всего (на крупных и средних предприятиях, на малых предприятиях (включая микропредприятия) и индивидуальные предприниматели)', directionId: 'd6', cioId: 'c2', unit: 'единица', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i54', num: '11.2', name: 'Количество созданных рабочих мест', directionId: 'd6', cioId: 'c2', unit: 'единица', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i55', num: '11.3', name: 'Справочно: Количество созданных рабочих мест на малых предприятиях (включая микропредприятия) и индивидуальные предприниматели', directionId: 'd6', cioId: 'c2', unit: 'единица', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i56', num: '11.4', name: 'Численность официально зарегистрированных безработных, на конец года', directionId: 'd6', cioId: 'c4', unit: 'человек', optimum: 'min', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i57', num: '11.5', name: 'Фонд начисленной заработной платы', directionId: 'd6', cioId: 'c1', unit: 'млн. рублей', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i58', num: '11.5.1', name: 'Справочно: темп роста фонда заработной платы', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i57', actualFrom: '2024-01-01' },
  { id: 'i59', num: '11.5.2', name: 'Справочно: Фонд заработной платы по крупным и средним организациям (включая организации с численностью до 15 человек)', directionId: 'd6', cioId: 'c1', unit: 'млн. рублей', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i57', actualFrom: '2024-01-01' },
  { id: 'i60', num: '11.5.3', name: 'Справочно: Темп роста фонда заработной платы по крупным и средним организациям (включая организации с численностью до 15 человек)', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i57', actualFrom: '2024-01-01' },
  { id: 'i61', num: '11.5.4', name: 'Справочно: Фонд заработной платы по малым предприятиям (включая микропредприятия)', directionId: 'd6', cioId: 'c1', unit: 'млн. рублей', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i57', actualFrom: '2024-01-01' },
  { id: 'i62', num: '11.5.5', name: 'Справочно: Темп роста фонда заработной платы по малым предприятиям (включая микропредприятия)', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i57', actualFrom: '2024-01-01' },
  { id: 'i63', num: '11.6', name: 'Среднемесячная номинальная начисленная заработная плата работников (по полному кругу организаций)', directionId: 'd6', cioId: 'c1', unit: 'рубль', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i64', num: '11.6.1', name: 'Справочно: темп роста среднемесячной номинальной начисленной заработной платы работников (по полному кругу организаций)', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i63', actualFrom: '2024-01-01' },
  { id: 'i65', num: '11.6.2', name: 'Справочно: Среднемесячная заработная плата работников по крупным и средним организациям (включая организации с численностью до 15 человек)', directionId: 'd6', cioId: 'c1', unit: 'рублей', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i63', actualFrom: '2024-01-01' },
  { id: 'i66', num: '11.6.3', name: 'Справочно: Темп роста среднемесячной заработной платы работников по крупным и средним организациям (включая организации с численностью до 15 человек)', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i63', actualFrom: '2024-01-01' },
  { id: 'i67', num: '11.6.4', name: 'Справочно: Среднемесячная заработная плата работников малых предприятий (включая микропредприятия)', directionId: 'd6', cioId: 'c1', unit: 'рубль', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i63', actualFrom: '2024-01-01' },
  { id: 'i68', num: '11.6.5', name: 'Справочно: Темп роста среднемесячной заработной платы работников малых предприятий (включая микропредприятия)', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i63', actualFrom: '2024-01-01' },
  { id: 'i69', num: '11.6.6', name: 'Справочно: Среднесписочная численность работников (без внешних совместителей) по полному кругу организаций', directionId: 'd6', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 2, parentId: 'i63', actualFrom: '2024-01-01' },
  { id: 'i70', num: '11.6.6.1', name: 'Справочно: Темп роста среднесписочной численности работников (без внешних совместителей) по полному кругу организаций', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i69', actualFrom: '2024-01-01' },
  { id: 'i71', num: '11.6.6.2', name: 'Справочно: Среднесписочная численность работников организаций по крупным и средним организациям (включая организации с численностью до 15 человек)', directionId: 'd6', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i69', actualFrom: '2024-01-01' },
  { id: 'i72', num: '11.6.6.3', name: 'Справочно: Темп роста среднесписочной численности работников организаций по крупным и средним организациям (включая организации с численностью до 15 человек)', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i69', actualFrom: '2024-01-01' },
  { id: 'i73', num: '11.6.6.4', name: 'Справочно: Среднесписочная численность работников малых предприятий (включая микропредприятия)', directionId: 'd6', cioId: 'c1', unit: 'человек', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i69', actualFrom: '2024-01-01' },
  { id: 'i74', num: '11.6.6.5', name: 'Справочно: Темп роста среднесписочной численности работников малых предприятий (включая микропредприятия)', directionId: 'd6', cioId: 'c1', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i69', actualFrom: '2024-01-01' },
  { id: 'i75', num: '13.1', name: 'Справочно: Площадь объектов оптовой торговли (складские помещения, оптово-распределительные центры, оптово-логистические центры, торгово-складские комплексы, логистические комплексы, стационарные оптовые рынки, распределительные холодильники и др.)', directionId: 'd7', cioId: 'c5', unit: 'тыс. кв. м', optimum: 'max', weight: 1, formula: '—', level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'i76', num: '13.1.1', name: 'Оборот розничной торговли по крупным и средним организациям (без организаций с численностью работающих менее 15 человек):', directionId: 'd7', cioId: 'c5', unit: '—', optimum: 'max', weight: 0, formula: '—', level: 2, parentId: 'i75', isGroup: true, actualFrom: '2024-01-01' },
  { id: 'i77', num: '13.1.1.1', name: 'в ценах соответствующих лет', directionId: 'd7', cioId: 'c5', unit: 'млн. рублей', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i76', actualFrom: '2024-01-01' },
  { id: 'i78', num: '13.1.1.2', name: 'Справочно: индекс физического объема', directionId: 'd7', cioId: 'c5', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i76', actualFrom: '2024-01-01' },
  { id: 'i79', num: '13.1.1.3', name: 'Справочно: индекс-дефлятор цен', directionId: 'd7', cioId: 'c5', unit: 'процент к предыдущему году', optimum: 'max', weight: 1, formula: '—', level: 3, parentId: 'i76', actualFrom: '2024-01-01' },
];

// ─────────────────────────────────────────────────────────────
// Генерация демо-значений
// ─────────────────────────────────────────────────────────────

function seedRand(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Диапазоны правдоподобных значений по показателям (для демо)
const RANGES: Record<string, [number, number]> = {
  i1: [80000, 270000],
  i2: [1400, 3600],
  i3: [4, 14],
  i4: [1800, 4200],
  i5: [4, 14],
  i6: [80000, 270000],
  i7: [4, 14],
  i8: [-4000, 9000],
  i9: [-4000, 9000],
  i10: [27, 38],
  i11: [80000, 270000],
  i12: [80000, 270000],
  i14: [1500, 22000],
  i15: [1500, 22000],
  i16: [1500, 22000],
  i17: [1500, 22000],
  i18: [1500, 22000],
  i19: [1500, 22000],
  i20: [1500, 22000],
  i21: [1500, 22000],
  i22: [1500, 22000],
  i23: [1500, 22000],
  i24: [1500, 22000],
  i25: [1500, 22000],
  i26: [1500, 22000],
  i27: [1500, 22000],
  i28: [1500, 22000],
  i29: [1500, 22000],
  i30: [1500, 22000],
  i31: [1500, 22000],
  i32: [1500, 22000],
  i33: [1500, 22000],
  i34: [1500, 22000],
  i35: [6000, 120000],
  i36: [96, 106],
  i37: [96, 106],
  i38: [96, 106],
  i40: [6000, 120000],
  i41: [96, 106],
  i42: [900, 26000],
  i43: [900, 26000],
  i44: [8000, 90000],
  i45: [96, 106],
  i46: [96, 106],
  i47: [8000, 90000],
  i48: [120, 1400],
  i49: [96, 106],
  i51: [120, 1400],
  i52: [120, 1400],
  i53: [900, 26000],
  i54: [900, 26000],
  i55: [900, 26000],
  i56: [400, 2400],
  i57: [1500, 45000],
  i58: [96, 106],
  i59: [1500, 45000],
  i60: [96, 106],
  i61: [1500, 45000],
  i62: [96, 106],
  i63: [52000, 98000],
  i64: [96, 106],
  i65: [52000, 98000],
  i66: [96, 106],
  i67: [52000, 98000],
  i68: [96, 106],
  i69: [15000, 95000],
  i70: [96, 106],
  i71: [15000, 95000],
  i72: [96, 106],
  i73: [15000, 95000],
  i74: [96, 106],
  i75: [120, 1400],
  i77: [1500, 45000],
  i78: [96, 106],
  i79: [96, 106],
  // Рейтинг ОМСУ
  r1: [35, 75],
  r2: [40, 92],
  r3: [400, 4200],
  r4: [55, 95],
  r5: [4200, 26000],
  r6: [250, 3200],
};
const STATUS_POOL: OmsuValue['status'][] = [
  'approved', 'approved', 'approved',
  'pending_cio', 'pending_cio',
  'draft',
  'not_filled',
];

const r2 = (v: number) => Math.round(v * 100) / 100;

// Формирует поля формы 2П от базового значения v2026
const makeFields = (v2026: number): Pick<OmsuValue,
  'v2023' | 'v2024' | 'v2025' | 'v2026' |
  'cons2027' | 'base2027' | 'cons2028' | 'base2028' | 'cons2029' | 'base2029'
> => ({
  v2023: r2(v2026 * 0.94),
  v2024: r2(v2026 * 0.97),
  v2025: r2(v2026 * 0.99),
  v2026: r2(v2026),
  cons2027: r2(v2026 * 1.0),
  base2027: r2(v2026 * 1.02),
  cons2028: r2(v2026 * 1.01),
  base2028: r2(v2026 * 1.04),
  cons2029: r2(v2026 * 1.02),
  base2029: r2(v2026 * 1.06),
});

export const UKAZ_SCREEN_DEMO: Record<string, {
  v2026: number | null;
  cons2027: number | null;
  base2027: number | null;
  cons2028: number | null;
  base2028: number | null;
  noteOmsu: string;
  noteCio: string;
}> = {
  u1: {
    v2026: null,
    cons2027: null,
    base2027: null,
    cons2028: null,
    base2028: null,
    noteOmsu: '',
    noteCio: '',
  },
  u1_1: {
    v2026: 53,
    cons2027: 53,
    base2027: 53,
    cons2028: 53,
    base2028: 53,
    noteOmsu: 'Снижение показателя связано с тем что компания ликвидирована. Компания перешла в средние организации. В плановом периоде планируем сохранение количества малых предприятий.',
    noteCio: 'Снижение показателя связано с тем что компания ликвидирована. Компания перешла в средние организации. В плановом периоде планируем сохранение количества малых предприятий.',
  },
  u1_2: {
    v2026: 2090,
    cons2027: 2092,
    base2027: 2092,
    cons2028: 2094,
    base2028: 2094,
    noteOmsu: 'Увеличение связано с открытием новых ИП и ООО. В дальнейшем ожидаем рост за счет новых налоговых резидентов.',
    noteCio: 'Увеличение связано с открытием новых ИП и ООО. В дальнейшем ожидаем рост за счет новых налоговых резидентов.',
  },
  u1_3: {
    v2026: 8,
    cons2027: 8,
    base2027: 8,
    cons2028: 8,
    base2028: 8,
    noteOmsu: 'Увеличились за счет перехода предприятий из малых в средние организации. В последующие годы планируем сохранение количества средних предприятий.',
    noteCio: 'Увеличились за счет перехода предприятий из малых в средние организации. В последующие годы планируем сохранение количества средних предприятий.',
  },
  u2: {
    v2026: 32.55,
    cons2027: 32.57,
    base2027: 32.57,
    cons2028: 32.61,
    base2028: 32.61,
    noteOmsu: 'Снижение ССЧ связано с оптимизацией сотрудников на предприятиях округа. В дальнейшем планируем не большой прирост за счет привлечения новых налоговых резидентов.',
    noteCio: 'Снижение ССЧ связано с оптимизацией сотрудников на предприятиях округа. В дальнейшем планируем не большой прирост за счет привлечения новых налоговых резидентов.',
  },
};

function buildOmsuValues(indicators: Indicator[]): Record<string, Record<string, OmsuValue>> {
  const fillable = indicators.filter(i => !i.isGroup);
  const out: Record<string, Record<string, OmsuValue>> = {};
  for (let mi = 0; mi < MUNICIPALITIES.length; mi++) {
    const m = MUNICIPALITIES[mi];
    const rand = seedRand(mi * 997 + 13);
    out[m.id] = {};
    for (let ii = 0; ii < fillable.length; ii++) {
      const ind = fillable[ii];
      const [lo, hi] = RANGES[ind.id] ?? [100, 1000];
      const v = r2(lo + rand() * (hi - lo));

      if (m.id === 'm4' && UKAZ_SCREEN_DEMO[ind.id]) {
        const uDemo = UKAZ_SCREEN_DEMO[ind.id];
        out[m.id][ind.id] = {
          ...emptyValueFields(),
          v2026: uDemo.v2026,
          cons2027: uDemo.cons2027,
          base2027: uDemo.base2027,
          cons2028: uDemo.cons2028,
          base2028: uDemo.base2028,
          status: 'approved',
          updatedAt: '24.07.2026 11:20',
          signedBy: 'Сычев М.В. (ОМСУ Волоколамский)',
          note: uDemo.noteOmsu,
        };
      } else if (m.id === CURRENT_OMSU) {
        // Демо-сценарий для Балашихи: показываем разные статусы
        const demo: Record<string, Pick<OmsuValue, 'status' | 'updatedAt' | 'comment' | 'signedBy'>> = {
          i1: { status: 'approved', updatedAt: '24.07.2026 11:20', signedBy: 'Иванова А.П. (ЭЦП)' },
          i2: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          i3: {
            status: 'returned',
            updatedAt: '26.07.2026 14:05',
            comment: 'Уточните значение на 2026 год: расходится с оперативной статотчётностью за 1 полугодие',
          },
          i4: { status: 'draft', updatedAt: '26.07.2026 16:31' },
          u1: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          u2: { status: 'returned', updatedAt: '26.07.2026 14:05' },
          u3: { status: 'draft', updatedAt: '26.07.2026 16:31' },
          r1: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          r2: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          r3: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          r4: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          r5: { status: 'draft', updatedAt: '26.07.2026 16:31' },
          r6: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          i55: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          i56: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          i41: { status: 'returned', updatedAt: '26.07.2026 14:05' },
          i35: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          i36: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          i37: { status: 'draft', updatedAt: '26.07.2026 16:31' },
          i38: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          i39: { status: 'returned', updatedAt: '26.07.2026 14:05' },
          i40: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          i42: { status: 'draft', updatedAt: '26.07.2026 16:31' },
          i43: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          i44: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          i45: { status: 'draft', updatedAt: '26.07.2026 16:31' },
          i46: { status: 'approved', updatedAt: '24.07.2026 11:20' },
          i47: { status: 'returned', updatedAt: '26.07.2026 14:05' },
          i53: { status: 'pending_cio', updatedAt: '25.07.2026 09:42' },
          i54: { status: 'approved', updatedAt: '24.07.2026 11:20' },
        };
        const d = demo[ind.id];
        out[m.id][ind.id] = {
          ...(d ? makeFields(v) : { ...emptyValueFields() }),
          status: d?.status ?? 'not_filled',
          updatedAt: d?.updatedAt ?? null,
          comment: d?.comment,
          signedBy: d?.signedBy,
        };
      } else {
        const status = STATUS_POOL[Math.floor(rand() * STATUS_POOL.length)];
        out[m.id][ind.id] = {
          ...(status === 'not_filled' ? { ...emptyValueFields() } : makeFields(v)),
          status,
          updatedAt: status === 'not_filled' ? null : `${20 + ((mi + ii) % 6)}.07.2026 ${9 + (ii % 8)}:${10 + mi}`,
        };
      }
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────
// Архив выходных таблиц: последние 10 лет оценки («БД»)
// ─────────────────────────────────────────────────────────────

/** Текущий (идущий) год оценки */
export const CURRENT_EVAL_YEAR = 2026;

/** Годы оценки, за которые в «БД» хранятся выходные таблицы (последние 10 лет) */
export const ARCHIVE_YEARS: number[] = Array.from({ length: 10 }, (_, i) => CURRENT_EVAL_YEAR - i);

/** Строка архива: отчёты r1–r3 (Y-3…Y-1), оценка e (Y), прогнозы c1/b1…c3/b3 (Y+1…Y+3, 2 варианта) */
export type ArchiveRow = Record<string, CellValue>;
/** munId -> indId -> слот -> значение */
export type ArchiveOmsuValues = Record<string, Record<string, ArchiveRow>>;

/**
 * «Вытаскивает» из «БД» выходную таблицу за год оценки Y (детерминированные демо-данные).
 * Структура колонок та же, что у текущего года: 3 отчётных года, оценка, 3 года прогноза (2 варианта).
 */
export function buildArchiveOmsuValues(year: number, indicators: Indicator[]): ArchiveOmsuValues {
  const fillable = indicators.filter(i => !i.isGroup);
  const out: ArchiveOmsuValues = {};
  MUNICIPALITIES.forEach((m, mi) => {
    const rand = seedRand(year * 7919 + mi * 997 + 13);
    out[m.id] = {};
    fillable.forEach((ind) => {
      const [lo, hi] = RANGES[ind.id] ?? [100, 1000];
      const v = r2(lo + rand() * (hi - lo));
      // Имитируем небольшой процент показателей, не заполненных за этот год
      const empty = rand() < 0.07;
      const f = makeFields(v);
      out[m.id][ind.id] = empty
        ? {}
        : {
          r1: f.v2023, r2: f.v2024, r3: f.v2025, e: f.v2026,
          c1: f.cons2027, b1: f.base2027,
          c2: f.cons2028, b2: f.base2028,
          c3: f.cons2029, b3: f.base2029,
        };
    });
  });
  return out;
}


function buildCioTerritoryValues(indicators: Indicator[], omsus: Municipality[]): Record<string, Record<string, Record<string, CioValue>>> {
  const out: Record<string, Record<string, Record<string, CioValue>>> = {};
  const rand = seedRand(1234);
  const fillable = indicators.filter(i => !i.isGroup);
  for (const ind of fillable) {
    if (!out[ind.cioId]) out[ind.cioId] = {};
    out[ind.cioId][ind.id] = {};
    for (const m of omsus) {
      let s: CioValue['status'] = rand() > 0.5 ? 'approved' : 'pending_mef';
      const [lo, hi] = RANGES[ind.id] ?? [100, 1000];
      const v = r2((lo + rand() * (hi - lo)));

      const r = rand();
      if (r > 0.8) s = 'not_filled';
      else if (r > 0.7) s = 'draft';

      if (m.id === 'm4' && UKAZ_SCREEN_DEMO[ind.id]) {
        const uDemo = UKAZ_SCREEN_DEMO[ind.id];
        out[ind.cioId][ind.id][m.id] = {
          ...emptyValueFields(),
          v2026: uDemo.v2026,
          cons2027: uDemo.cons2027,
          base2027: uDemo.base2027,
          cons2028: uDemo.cons2028,
          base2028: uDemo.base2028,
          status: 'approved',
          updatedAt: '24.07.2026 12:30',
          signedBy: 'Министерство инвестиций (ЦИО)',
          note: uDemo.noteCio,
        };
      } else {
        out[ind.cioId][ind.id][m.id] = {
          ...(s === 'not_filled' ? emptyValueFields() : makeFields(v)),
          status: s,
          updatedAt: s === 'not_filled' ? null : '23.07.2026 15:30',
        };
      }
    }
  }
  return out;
}

function buildCioValues(indicators: Indicator[]): Record<string, Record<string, CioValue>> {
  const out: Record<string, Record<string, CioValue>> = {};
  const rand = seedRand(4242);
  const fillable = indicators.filter(i => !i.isGroup);
  for (const ind of fillable) {
    const [lo, hi] = RANGES[ind.id] ?? [100, 1000];
    const v = r2((lo + rand() * (hi - lo)) * 8.4); // областной уровень

    const status: CioValue['status'] = rand() > 0.4 ? 'approved' : 'pending_mef';

    // Оставляем несколько пустых для теста работы самого ЦИО
    if (ind.cioId === CURRENT_CIO && rand() > 0.7) {
      out[ind.id] = {
        [ind.cioId]: { ...emptyValueFields(), status: 'not_filled', updatedAt: null },
      };
    } else {
      out[ind.id] = {
        [ind.cioId]: { ...makeFields(v), status, updatedAt: '23.07.2026 15:30' },
      };
    }
  }
  return out;
}

function buildMefValues(indicators: Indicator[], cioValues: Record<string, Record<string, CioValue>>): Record<string, Record<string, MefValue>> {
  const out: Record<string, Record<string, MefValue>> = {};
  const fillable = indicators.filter(i => !i.isGroup);
  let c = 0;
  for (const ind of fillable) {
    const cv = cioValues[ind.id]?.[ind.cioId];
    if (cv && cv.status === 'approved') {
      const mefV = { ...cv, status: 'approved' as const, updatedAt: '24.07.2026 12:00' };
      if (c < 2 && typeof mefV.v2026 === 'number') {
        mefV.v2026 = Number((mefV.v2026 * 1.1).toFixed(2));
        Object.assign(mefV, makeFields(mefV.v2026));
      }
      out[ind.id] = { [ind.cioId]: mefV };
      c++;
    } else {
      out[ind.id] = { [ind.cioId]: { ...emptyValueFields(), status: 'not_filled', updatedAt: null } };
    }
  }
  return out;
}

function buildMefTerritoryValues(indicators: Indicator[], omsus: Municipality[], cioTerritoryValues: Record<string, Record<string, Record<string, CioValue>>>): Record<string, Record<string, Record<string, MefValue>>> {
  const out: Record<string, Record<string, Record<string, MefValue>>> = {};
  const fillable = indicators.filter(i => !i.isGroup);
  let c = 0;
  for (const ind of fillable) {
    if (!out[ind.cioId]) out[ind.cioId] = {};
    out[ind.cioId][ind.id] = {};
    for (const m of omsus) {
      const cv = cioTerritoryValues[ind.cioId]?.[ind.id]?.[m.id];
      if (cv && cv.status === 'approved') {
        const mefV = { ...cv, status: 'approved' as const, updatedAt: '24.07.2026 12:00' };
        if (c < 2 && typeof mefV.v2026 === 'number') {
          mefV.v2026 = Number((mefV.v2026 * 1.1).toFixed(2));
          Object.assign(mefV, makeFields(mefV.v2026));
        }
        out[ind.cioId][ind.id][m.id] = mefV;
        c++;
      } else {
        out[ind.cioId][ind.id][m.id] = { ...emptyValueFields(), status: 'not_filled', updatedAt: null };
      }
    }
  }
  return out;
}

// ─────────────────────────────────────────────────────────────
// Пояснительная записка (ПЗ): шаблоны показателей по разделам
// ─────────────────────────────────────────────────────────────

const noteCols = (names: string[]): { id: string; name: string }[] =>
  names.map((name, i) => ({ id: `c${i + 1}`, name }));

const STD_COLS = () => noteCols(['Отчёт', 'Оценка', 'Прогноз']);

export const NOTE_TEMPLATES: NoteTemplate[] = [
  // Раздел 1. Демографические показатели
  {
    id: 'nt1', indicatorId: 'i1', sectionId: 'd1', columns: STD_COLS(),
    label: 'Численность постоянного населения (на конец года)',
    rows: [
      { id: 'r1t', name: 'Основные демографические тенденции на территории муниципального образования' },
    ],
  },
  {
    id: 'nt2', indicatorId: 'i2', sectionId: 'd1', columns: STD_COLS(),
    label: 'Рождаемость населения',
    rows: [
      { id: 'r2t', name: 'Причины снижения/роста рождаемости' },
    ],
  },
  {
    id: 'nt3', indicatorId: 'i4', sectionId: 'd1', columns: STD_COLS(),
    label: 'Смертность населения',
    rows: [
      { id: 'r3t', name: 'Причины снижения/роста смертности' },
    ],
  },
  {
    id: 'nt4', indicatorId: 'i8', sectionId: 'd1', columns: STD_COLS(),
    rows: [
      { id: 'r4t', name: 'Причины снижения/роста миграционного потока' },
    ],
  },
  // Раздел 3. Промышленное производство
  {
    id: 'nt5', indicatorId: 'i35', sectionId: 'd2', columns: STD_COLS(),
    rows: [
      { id: 'r5t1', name: 'Причины увеличения/снижения промышленного производства по крупным и средним организациям (без организаций с численностью работающих менее 15 человек)' },
      { id: 'r5t2', name: 'Промышленные предприятия прекратившие и/или приостановившие свою деятельность (с указанием вида деятельности)' },
    ],
  },
  {
    id: 'nt6', indicatorId: 'i100', sectionId: 'd2', columns: STD_COLS(),
    label: '«Обрабатывающие производства»',
    rows: [
      { id: 'r6t', name: 'Причины увеличения/снижения промышленного производства в данной отрасли' },
    ],
  },
  {
    id: 'nt7', indicatorId: 'i102', sectionId: 'd2',
    columns: noteCols([
      'Наименование предприятия',
      'Основной вид производимой продукции',
      'Планы развития предприятия (модернизация, ввод новых линий производства, заключение соглашений/контрактов, сокращение производства, ликвидация)',
    ]),
    rows: [
      { id: 'r10', name: '10 Производство пищевых продуктов' },
      { id: 'r11', name: '11 Производство напитков' },
      { id: 'r13', name: '13 Производство текстильных изделий' },
      { id: 'r14', name: '14 Производство одежды' },
      { id: 'r15', name: '15 Производство кожи и изделий из кожи' },
      { id: 'r16', name: '16 Производство деревянных изделий' },
      { id: 'r17', name: '17 Производство бумажных изделий' },
    ],
  },
];

// Демонстрационные тексты для ПЗ (ключ — id строки шаблона;
// для строк «Причины…» по столбцам — три текста: Отчёт / Оценка / Прогноз)
const NOTE_TEXT: Record<string, string | [string, string, string]> = {
  r1t: 'Основной демографической тенденцией на территории муниципального образования является снижение численности постоянного населения, обусловленное естественной убылью и оттоком молодого населения в крупные города региона. В прогнозируемом периоде ожидается сохранение тенденции с постепенным замедлением темпов снижения за счёт ввода нового жилья и развития социальной инфраструктуры.',
  r2t: 'Снижение рождаемости обусловлено оттоком молодого населения в возрасте 20–35 лет, ограниченной обеспеченностью жилым жильём и местами в дошкольных образовательных организациях. Рост рождаемости может быть обеспечен реализацией мер государственной поддержки семей с детьми.',
  r3t: 'Снижение смертности достигнуто за счёт улучшения доступности и качества медицинской помощи, проведения профилактических осмотров и диспансеризации населения, снижения доли смертности от болезней системы кровообращения.',
  r4t: 'Снижение миграционного притока связано с ограничением предложения жилья на первичном рынке и снижением числа вакансий в строительных отраслях. Рост миграционного потока ожидается за счёт ввода нового жилья и создания рабочих мест в обрабатывающих производствах.',
  r5t2: 'Прекратили деятельность 2 предприятия (производство строительных материалов), приостановили — 1 предприятие (производство мебели). Продолжают деятельность все остальные предприятия, оказывающие существенное влияние на динамику промышленного производства.',
  r5t1: [
    'В отчетном периоде индекс промышленного производства сохранится на уровне 2024 г. за счет увеличения объёмов производства предприятий, выполняющих госзаказы (АО «НИТИ» им. П.И. Снегирёва, АО «НИМИ», ПАО «АК «Рубин»), а также в связи с ростом объёма заказов ПАО «АК «Рубин» в сфере гражданского авиастроения.',
    'Снижение индекса промышленного производства обусловлено падением рынка строительных материалов (ООО «Роквул», ООО «Фрязинский керамический завод», ОП Кучино), падением спроса в отрасли производства оборудования разделения воздуха (АО «Криогенмаш») и снижением объёмов отгрузки в связи со нестабильной макроэкономической ситуацией.',
    'В 2027–2029 годы прогнозируются более высокие темпы роста индекса промышленного производства по сравнению с оценочным периодом за счёт выхода на проектную мощность завода ООО «Фабрика вентиляции «Агент», ввода в эксплуатацию механического цеха по изготовлению гидравлических насосов ПАО «АК «Рубин» и обновления производственных мощностей.',
  ],
  r6t: [
    'В 2025 г. увеличились объёмы производства ПАО «АК «Рубин» за счет технического перевооружения производства, разработки и внедрения новых видов изделий, а также за счет увеличения портфеля заказов, изменения курса валют и пересмотра цен в сторону увеличения.',
    'По оценке 2026 г. ожидается снижение объёмов отгрузки АО «Криогенмаш» (невыполнение плана контрактов 2025 г. в связи с нестабильной макроэкономической ситуацией) и ООО «Фабрика вентиляции «Агент» (сокращение спроса). Умеренный рост объёмов производства планируется ПАО «АК «Рубин» за счет роста портфеля заказов.',
    'В 2027–2029 годы прогнозируется рост промышленного производства за счет модернизации производства и расширения производственных площадок (ПАО «АК «Рубин»), выхода на проектную мощность завода ООО «Фабрика вентиляции «Агент» и выпуска новой инновационной продукции.',
  ],
};

/** Сид-значения ПЗ для ОМСУ: munId -> templateId -> NoteOmsuData */
export function buildNoteOmsuValues(templates: NoteTemplate[], muns: Municipality[]): Record<string, Record<string, NoteOmsuData>> {
  const out: Record<string, Record<string, NoteOmsuData>> = {};

  const rowText = (rowId: string, colIdx: number): string => {
    const v = NOTE_TEXT[rowId];
    if (!v) return '';
    return Array.isArray(v) ? (v[colIdx] ?? '') : (colIdx === 0 ? v : '');
  };

  // Демо-распределение статусов: munId -> templateId -> статус
  const DEMO_STATUS: Record<string, Partial<Record<string, NoteOmsuData['status']>>> = {
    m1: { nt1: 'approved', nt2: 'omsu_approved', nt3: 'agreed', nt4: 'pending_cio', nt5: 'returned', nt6: 'draft', nt7: 'draft' },
    m2: { nt1: 'pending_cio', nt2: 'pending_cio', nt3: 'agreed', nt4: 'draft', nt5: 'draft', nt6: 'draft', nt7: 'draft' },
    m3: { nt1: 'draft', nt2: 'draft' },
    m4: { nt1: 'draft' },
  };

  muns.forEach((m, mi) => {
    out[m.id] = {};
    templates.forEach((t, ti) => {
      const status: NoteOmsuData['status'] = DEMO_STATUS[m.id]?.[t.id] ?? 'not_filled';

      const cells: Record<string, string> = {};
      if (status !== 'not_filled') {
        // Дополнительные строки блока: у каждой строки N ячеек (поля ввода ОМСУ)
        t.rows.forEach((r) => {
          const n = noteRowCellCount(t, r);
          for (let i = 0; i < n; i++) {
            cells[noteCellKey(r.id, 0, i)] = rowText(r.id, i);
          }
        });
      }

      // Поячеечные статусы, комментарии и флажки утверждения
      const cellStatus: Record<string, NoteCellStatus> = {};
      const cellComments: Record<string, string> = {};
      const omsuApproved: Record<string, boolean> = {};
      const cioApproved: Record<string, boolean> = {};

      if (status !== 'not_filled') {
        const filled = Object.entries(cells).filter(([, v]) => isNoteCellFilled(v));
        filled.forEach(([k], i) => {
          if (status === 'returned') {
            cellStatus[k] = i === 0 ? 'returned' : 'draft';
            if (i === 0) cellComments[k] = 'Замечание ЦИО: Уточните причины изменения показателей за отчётный период';
          } else if (status === 'approved') {
            cellStatus[k] = 'approved';
            cellComments[k] = 'Согласовано';
            omsuApproved[k] = true;
            cioApproved[k] = true;
          } else if (status === 'omsu_approved') {
            cellStatus[k] = 'agreed';
            cellComments[k] = 'Согласовано';
            omsuApproved[k] = true;
          } else if (status === 'agreed') {
            cellStatus[k] = 'agreed';
            cellComments[k] = 'Согласовано';
          } else if (status === 'pending_cio') {
            cellStatus[k] = 'pending_cio';
          } else {
            cellStatus[k] = 'draft';
          }
        });
      }

      out[m.id]![t.id] = {
        cells,
        cellStatus,
        cellComments,
        omsuApproved,
        cioApproved,
        status: deriveNoteStatus(cellStatus, omsuApproved, cioApproved),
        updatedAt: status === 'not_filled' ? null : `2026-0${(mi % 6) + 1}-${String(10 + ti).padStart(2, '0')} 12:00`,
        signedBy: (omsuApproved && Object.values(omsuApproved).some(Boolean)) ? 'Иванов И.И., главный бухгалтер' : undefined,
      };
    });
  });
  return out;
}

/** Сид-значения ПЗ для ЦИО: templateId -> munId -> NoteCioData */
export function buildNoteCioValues(
  templates: NoteTemplate[],
  omsuValues: Record<string, Record<string, NoteOmsuData>>,
): Record<string, Record<string, NoteCioData>> {
  const out: Record<string, Record<string, NoteCioData>> = {};
  templates.forEach((t) => {
    out[t.id] = {};
    Object.entries(omsuValues).forEach(([munId, byTpl]) => {
      const st = byTpl[t.id]?.status;
      if (st === 'approved') {
        out[t.id]![munId] = { status: 'approved', updatedAt: '2026-02-15 14:30' };
      } else if (st === 'returned') {
        out[t.id]![munId] = { status: 'returned', updatedAt: '2026-02-20 11:00' };
      }
    });
  });
  return out;
}

export const NOTE_STATUS_META: Record<NoteOmsuData['status'], { label: string; color: string; bg: string }> = {
  not_filled: { label: 'Не заполнена', color: '#64748b', bg: '#f1f5f9' },
  draft: { label: 'Черновик (открыто для ввода)', color: '#0369a1', bg: '#e0f2fe' },
  pending_cio: { label: 'На согласовании у ЦИО', color: '#b45309', bg: '#fef3c7' },
  agreed: { label: 'Согласовано ЦИО (ожидает утверждения ОМСУ)', color: '#0d9488', bg: '#ccfbf1' },
  omsu_approved: { label: 'Утверждено ОМСУ (зелёный флажок)', color: '#15803d', bg: '#dcfce7' },
  approved: { label: 'Утверждено ЦИО/МЭФ (синий флажок)', color: '#1d4ed8', bg: '#dbeafe' },
  returned: { label: 'Возвращена с замечаниями', color: '#be123c', bg: '#ffe4e6' },
};

export const NOTE_CAMPAIGN: NoteCampaign = {
  status: 'collecting',
  period: 'Пояснительная записка за 2026 год',
  startDate: '2026-02-01T09:00',
  deadline: '2026-03-31T18:00',
  deadlineOmsu: '2026-03-15',
  deadlineCio: '2026-03-31',
  launchedAt: '2026-02-01',
};

// ─────────────────────────────────────────────────────────────
// Периоды сбора по умолчанию для модулей
// ─────────────────────────────────────────────────────────────

export const SER_DEFAULT_PERIODS: { id: string; name: string; year: number; isCurrent?: boolean }[] = [
  { id: 'cur', name: 'Прогноз СЭР на 2027–2029 годы (оценка 2026)', year: 2026, isCurrent: true },
  { id: '2025', name: 'Прогноз СЭР на 2026–2028 годы (оценка 2025)', year: 2025 },
  { id: '2024', name: 'Прогноз СЭР на 2025–2027 годы (оценка 2024)', year: 2024 },
  { id: '2023', name: 'Прогноз СЭР на 2024–2026 годы (оценка 2023)', year: 2023 },
  { id: '2022', name: 'Прогноз СЭР на 2023–2025 годы (оценка 2022)', year: 2022 },
  { id: '2021', name: 'Прогноз СЭР на 2022–2024 годы (оценка 2021)', year: 2021 },
  { id: '2020', name: 'Прогноз СЭР на 2021–2023 годы (оценка 2020)', year: 2020 },
  { id: '2019', name: 'Прогноз СЭР на 2020–2022 годы (оценка 2019)', year: 2019 },
  { id: '2018', name: 'Прогноз СЭР на 2019–2021 годы (оценка 2018)', year: 2018 },
  { id: '2017', name: 'Прогноз СЭР на 2018–2020 годы (оценка 2017)', year: 2017 },
];

export const RATING_DEFAULT_PERIODS: { id: string; name: string; year: number; quarter?: number; isCurrent?: boolean }[] = [
  { id: 'cur_q1', name: '1 квартал 2026 года', year: 2026, quarter: 1, isCurrent: true },
  { id: '2025_q4', name: '4 квартал 2025 года', year: 2025, quarter: 4 },
  { id: '2025_q3', name: '3 квартал 2025 года', year: 2025, quarter: 3 },
  { id: '2025_q2', name: '2 квартал 2025 года', year: 2025, quarter: 2 },
  { id: '2025_q1', name: '1 квартал 2025 года', year: 2025, quarter: 1 },
  { id: '2025_year', name: 'Итоговый рейтинг за 2025 год', year: 2025, quarter: 4 },
  { id: '2024_q4', name: '4 квартал 2024 года', year: 2024, quarter: 4 },
  { id: '2024_q3', name: '3 квартал 2024 года', year: 2024, quarter: 3 },
  { id: '2024_year', name: 'Итоговый рейтинг за 2024 год', year: 2024, quarter: 4 },
  { id: '2023_year', name: 'Итоговый рейтинг за 2023 год', year: 2023, quarter: 4 },
];

export const UKAZ_DEFAULT_PERIODS: { id: string; name: string; year: number; isCurrent?: boolean }[] = [
  { id: 'cur', name: 'Мониторинг исполнения Указа №607 за 2025 год', year: 2026, isCurrent: true },
  { id: '2024', name: 'Мониторинг исполнения Указа №607 за 2024 год', year: 2025 },
  { id: '2023', name: 'Мониторинг исполнения Указа №607 за 2023 год', year: 2024 },
  { id: '2022', name: 'Мониторинг исполнения Указа №607 за 2022 год', year: 2023 },
  { id: '2021', name: 'Мониторинг исполнения Указа №607 за 2021 год', year: 2022 },
];

export const NOTE_DEFAULT_PERIODS: { id: string; name: string; year: number; isCurrent?: boolean }[] = [
  { id: 'cur', name: 'Пояснительная записка за 2026 год', year: 2026, isCurrent: true },
  { id: '2025', name: 'Пояснительная записка за 2025 год', year: 2025 },
  { id: '2024', name: 'Пояснительная записка за 2024 год', year: 2024 },
  { id: '2023', name: 'Пояснительная записка за 2023 год', year: 2023 },
  { id: '2022', name: 'Пояснительная записка за 2022 год', year: 2022 },
  { id: '2021', name: 'Пояснительная записка за 2021 год', year: 2021 },
];

// ─────────────────────────────────────────────────────────────
// ПЗ: отчётный год и архив пояснительных записок
// ─────────────────────────────────────────────────────────────

/** ПЗ: отчётный год текущей кампании пояснительной записки */
export const NOTE_REPORTING_YEAR = 2026;

/** ПЗ: годы архива пояснительной записки (последние 15 лет, без текущего года): 2025…2011 */
export const NOTE_ARCHIVE_YEARS: number[] = Array.from(
  { length: 15 },
  (_, i) => NOTE_REPORTING_YEAR - 1 - i,
);

/** ПЗ: архивные (завершённые) значения ОМСУ за отчётный год —
 *  для просмотра выходных таблиц за прошлые годы (детерминированные демо-данные) */
export function buildNoteArchiveOmsuValues(
  year: number,
  templates: NoteTemplate[],
  muns: Municipality[],
): Record<string, Record<string, NoteOmsuData>> {
  const out: Record<string, Record<string, NoteOmsuData>> = {};

  // Детерминированный псевдослучайный генератор: данные стабильны при повторных рендерах
  let seed = (year * 2654435761) % 2147483647;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];

  // Сдвигаем годы в демонстрационных текстах под выбранный отчётный год
  const shiftYear = (text: string): string =>
    text
      .replace(/2027–2029/g, `${year + 1}–${year + 3}`)
      .replace(/2026/g, `${year}`)
      .replace(/2025/g, `${year - 1}`)
      .replace(/2024/g, `${year - 2}`);

  const ARCHIVE_ENTERPRISES = [
    'ПАО «АК «Рубин»', 'АО «Криогенмаш»', 'ООО «Фабрика вентиляции «Агент»',
    'ООО «Роквул»', 'АО «НИТИ» им. П.И. Снегирёва', 'АО «НИМИ»',
  ];
  const ARCHIVE_PRODUCTS = [
    'Производство готовых металлических изделий',
    'Производство строительных материалов',
    'Производство пищевых продуктов',
    'Производство оборудования разделения воздуха',
  ];
  const ARCHIVE_PLANS = [
    `Модернизация производства и ввод новых линий в ${year + 1} г.`,
    `Расширение производственных площадок в ${year}–${year + 1} гг.`,
    `Обновление производственных мощностей, увеличение объёмов выпуска в ${year + 1} г.`,
  ];

  // Текст для строк без демо-текста (напр., перечень предприятий) — по названию столбца
  const genericText = (colName: string): string => {
    if (colName.includes('Наименование')) return pick(ARCHIVE_ENTERPRISES);
    if (colName.toLowerCase().includes('продукци')) return pick(ARCHIVE_PRODUCTS);
    if (colName.includes('Планы')) return pick(ARCHIVE_PLANS);
    return `Данные за ${year} год представлены в соответствии с отчётностью за отчётный период.`;
  };

  muns.forEach((m, mi) => {
    out[m.id] = {};
    templates.forEach((t) => {
      const cells: Record<string, string> = {};
      const cellStatus: Record<string, NoteCellStatus> = {};
      const cellComments: Record<string, string> = {};
      const omsuApproved: Record<string, boolean> = {};
      const cioApproved: Record<string, boolean> = {};
      t.rows.forEach((r) => {
        const n = noteRowCellCount(t, r);
        for (let i = 0; i < n; i++) {
          const key = noteCellKey(r.id, 0, i);
          const v = NOTE_TEXT[r.id];
          let text = '';
          if (Array.isArray(v)) text = shiftYear(v[i] ?? '');
          else if (typeof v === 'string') text = i === 0 ? shiftYear(v) : '';
          // Строки без демо-текста заполнены не всегда (как в реальной отчётности)
          if (!text.trim() && rnd() < 0.75) text = genericText(t.columns[i]?.name ?? '');
          if (text.trim() === '') continue;
          cells[key] = text;
          cellStatus[key] = 'approved';
          cellComments[key] = 'Согласовано';
          omsuApproved[key] = true;
          cioApproved[key] = true;
        }
      });
      out[m.id]![t.id] = {
        cells,
        cellStatus,
        cellComments,
        omsuApproved,
        cioApproved,
        status: deriveNoteStatus(cellStatus, omsuApproved, cioApproved),
        updatedAt: `${year}-03-${String(10 + (mi % 18)).padStart(2, '0')} 14:30`,
        signedBy: 'Иванов И.И., главный бухгалтер',
      };
    });
  });
  return out;
}

// ─────────────────────────────────────────────────────────────
// Начальное состояние хранилища
// ─────────────────────────────────────────────────────────────

export function buildInitialState(moduleId: string): AppState {
  let indicators = INDICATORS;
  let directions = DIRECTIONS;
  let cios = CIOS;
  if (moduleId === 'ukaz') {
    indicators = UKAZ_INDICATORS;
    directions = UKAZ_DIRECTIONS;
  } else if (moduleId === 'rating') {
    indicators = RATING_INDICATORS;
    directions = RATING_DIRECTIONS;
    cios = [...CIOS, ...RATING_EXTRA_CIOS];
  }

  let omsus = MUNICIPALITIES.map(m => ({ ...m, isActive: true }));
  try {
    if (typeof localStorage !== 'undefined') {
      const savedZato = localStorage.getItem('prognoz_mef_zato_indicators');
      if (savedZato) {
        const zatoMap: Record<string, boolean> = JSON.parse(savedZato);
        indicators = indicators.map(ind => ind.id in zatoMap ? { ...ind, zato: zatoMap[ind.id] } : ind);
      }
      const savedOmsusZato = localStorage.getItem('prognoz_mef_omsus_zato');
      if (savedOmsusZato) {
        const omsuZatoMap: Record<string, boolean> = JSON.parse(savedOmsusZato);
        omsus = omsus.map(m => m.id in omsuZatoMap ? { ...m, isZato: omsuZatoMap[m.id] } : m);
      }
    }
  } catch (e) {
    // ignore
  }

  const units = Array.from(new Set(indicators.map(i => i.unit).filter(Boolean)));

  const cioValues = buildCioValues(indicators);
  const cioTerritoryValues = buildCioTerritoryValues(indicators, MUNICIPALITIES);
  const omsuValues = buildOmsuValues(indicators);
  const mefValues = buildMefValues(indicators, cioValues);
  const mefTerritoryValues = buildMefTerritoryValues(indicators, MUNICIPALITIES, cioTerritoryValues);

  const state: AppState = {
    indicators,
    directions,
    cios: cios.map(c => ({ ...c, isActive: true })),
    omsus,
    units: units.map((u, i) => ({ id: `u${i + 1}`, name: u, isActive: true })),
    blockSettings: {
      mun: {
        approvers: ['omsu', 'cio', 'mef'],
        reportingPeriods: ['y2023', 'y2024', 'y2025'],
        estimatedPeriods: ['y2026'],
        forecastPeriods: ['y2027', 'y2028', 'y2029'],
        hasNote: false,
        periodType: 'year',
        hasConservativeForecast: true,
        columnConfig: {
          omsuVisibleCols: ['omsu'],
          cioVisibleCols: ['omsu', 'cio'],
          mefVisibleCols: ['cio', 'mef'],
          superAdmins: ['mef'],
        }
      },
      obl: { approvers: ['cio', 'mef'], reportingPeriods: ['y2023', 'y2024', 'y2025'], estimatedPeriods: ['y2026'], forecastPeriods: ['y2027', 'y2028', 'y2029'], hasNote: false, periodType: 'year', hasConservativeForecast: true },
      params: { approvers: ['omsu', 'cio', 'mef'], reportingPeriods: ['y2023', 'y2024', 'y2025'], estimatedPeriods: ['y2026'], forecastPeriods: ['y2027', 'y2028', 'y2029'], hasNote: false, periodType: 'year', hasConservativeForecast: true },
      rating_main: { approvers: ['omsu', 'cio', 'mef'], reportingPeriods: ['y2023', 'y2024', 'y2025'], estimatedPeriods: ['y2026'], forecastPeriods: ['y2027', 'y2028', 'y2029'], hasNote: false, periodType: 'year', hasConservativeForecast: true },
      ukaz_main: { approvers: ['omsu', 'cio', 'mef'], reportingPeriods: ['y2023', 'y2024', 'y2025'], estimatedPeriods: ['y2026'], forecastPeriods: ['y2026', 'y2027', 'y2028'], hasNote: true, periodType: 'year', hasConservativeForecast: false },
      form2p: { approvers: ['cio', 'mef'], reportingPeriods: ['y2023', 'y2024', 'y2025'], estimatedPeriods: ['y2026'], forecastPeriods: ['y2027', 'y2028', 'y2029'], hasNote: false, periodType: 'year', hasConservativeForecast: true },
      long_term: { approvers: ['cio', 'mef'], reportingPeriods: ['y2023', 'y2024', 'y2025'], estimatedPeriods: ['y2026'], forecastPeriods: ['y2027', 'y2028', 'y2029'], hasNote: false, periodType: 'year', hasConservativeForecast: true },
      note: { approvers: ['omsu', 'cio', 'mef'], reportingPeriods: ['y2023', 'y2024', 'y2025'], estimatedPeriods: ['y2026'], forecastPeriods: ['y2027', 'y2028', 'y2029'], hasNote: false, periodType: 'year', hasConservativeForecast: false },
    },
    omsuValues,
    cioValues,
    mefValues,
    cioTerritoryValues,
    mefTerritoryValues,
    campaign: {
      module: moduleId,
      name: moduleId === 'ukaz' ? 'Указ Президента РФ №607' : moduleId === 'rating' ? 'Рейтинг ОМСУ' : 'сбор 19.11',
      period: moduleId === 'rating' ? '1 квартал 2026 года' : moduleId === 'ukaz' ? 'Мониторинг исполнения Указа №607 за 2025 год' : 'Прогноз СЭР на 2027–2029 годы (оценка 2026)',
      status: 'collecting',
      startDate: '2026-11-19T00:00',
      deadlineOmsu: '2026-12-10T00:00',
      deadlineCio: '2026-12-15T00:00',
      deadlineMef: '2026-12-20T00:00',
      launchedAt: '30.11.2026 15:13',
      endedAt: null,
      sliceName: 'Срез №5 с 19.11.2026',
      stoppedBy: null,
    },
    collectionHistory: [
      { id: 'ch1', name: 'мит', slice: 'Срез №3 с 29.10.2026', launchedAt: '19.11.2026 14:48', endedAt: '19.11.2026 14:59', status: 'Завершен', initiator: 'Государев Государь Государевич' },
      { id: 'ch2', name: 'ука', slice: 'Срез №3 с 29.10.2026', launchedAt: '09.11.2026 15:25', endedAt: '09.11.2026 16:08', status: 'Завершен', initiator: 'Государев Государь Государевич' },
      { id: 'ch3', name: 'тест 13', slice: 'Срез №3 с 29.10.2026', launchedAt: '09.11.2026 15:23', endedAt: '09.11.2026 15:23', status: 'Завершен', initiator: 'Государев Государь Государевич' },
      { id: 'ch4', name: 'тест', slice: 'Срез №3 с 29.10.2026', launchedAt: '09.11.2026 15:19', endedAt: '09.11.2026 15:20', status: 'Завершен', initiator: 'NevzorovMA' },
      { id: 'ch5', name: 'Сбор 2', slice: 'Срез №1 с 21.10.2026', launchedAt: '', endedAt: '', status: 'Завершен', initiator: 'ShatravinDV' },
      { id: 'ch6', name: '12', slice: 'Срез №2 с 24.10.2026', launchedAt: '', endedAt: '', status: 'Завершен', initiator: 'NevzorovMA' },
    ],
    history: [
      { at: '20.07.2026 09:00', actor: 'МЭФ', action: `Запущена кампания «${moduleId === 'ukaz' ? 'Указ Президента РФ №607' : moduleId === 'rating' ? 'Рейтинг ОМСУ' : 'Муниципальный прогноз СЭР МО'}»: уведомления направлены 51 ОМСУ и 10 ЦИО` },
      { at: '22.07.2026 14:12', actor: 'г.о. Балашиха', action: 'Заполнена форма по показателю «Численность постоянного населения»: направлена на согласование ЦИО' },
      { at: '23.07.2026 10:45', actor: 'Мининвест', action: 'Форма ЦИО подписана ЭЦП и передана в МЭФ' },
      { at: '24.07.2026 16:03', actor: 'МЭФ', action: 'Сформирован проект прогноза. Полнота данных: 71%' },
    ],
    notifications: [
      { id: 1, at: '26.07.2026 14:05', text: 'Форма по показателю возвращена на доработку: уточните значение на 2026 год', forRoles: ['omsu'] },
      { id: 2, at: '25.07.2026 09:00', text: 'Напоминание: срок представления форм ОМСУ — 31.07.2026', forRoles: ['omsu', 'cio'] },
    ],
    ratingMode: 'preview',
    finalPublished: false,
    finalRatingFormula: 'СУММ(Ранг_показателя * Вес)',
    finalRatingFormulaZato: 'СУММ(Ранг_показателя * Вес)',
    // Пояснительная записка (ПЗ)
    noteTemplates: NOTE_TEMPLATES.map(t => ({ ...t, isActive: true, columns: t.columns.map(c => ({ ...c })), rows: t.rows.map(r => ({ ...r })) })),
    noteOmsuValues: buildNoteOmsuValues(NOTE_TEMPLATES, MUNICIPALITIES),
    noteCioValues: buildNoteCioValues(NOTE_TEMPLATES, buildNoteOmsuValues(NOTE_TEMPLATES, MUNICIPALITIES)),
    noteCampaign: { ...NOTE_CAMPAIGN },
  };

  // Синхронизируем исторические данные (2023, 2024), чтобы они совпадали у ЦИО и ОМСУ
  for (const indId in state.cioValues) {
    for (const cioId in state.cioValues[indId]) {
      const cv = state.cioValues[indId][cioId];
      if (cv.status === 'not_filled') continue;
      for (const munId in state.omsuValues) {
        if (state.omsuValues[munId][indId] && state.omsuValues[munId][indId].status !== 'not_filled') {
          state.omsuValues[munId][indId].v2023 = cv.v2023;
          state.omsuValues[munId][indId].v2024 = cv.v2024;
        }
      }
    }
  }

  return state;
}

export const OMSU_STATUS_META: Record<OmsuValue['status'], { label: string; color: string; bg: string }> = {
  not_filled: { label: 'Не заполнена', color: '#64748b', bg: '#f1f5f9' },
  draft: { label: 'Черновик', color: '#0369a1', bg: '#e0f2fe' },
  pending_cio: { label: 'На согласовании у ЦИО', color: '#b45309', bg: '#fef3c7' },
  returned: { label: 'Возвращена на доработку', color: '#be123c', bg: '#ffe4e6' },
  approved: { label: 'Согласовано ЦИО', color: '#047857', bg: '#d1fae5' },
};

export const CIO_STATUS_META: Record<CioValue['status'], { label: string; color: string; bg: string }> = {
  not_filled: { label: 'Не заполнена', color: '#64748b', bg: '#f1f5f9' },
  draft: { label: 'Черновик', color: '#0369a1', bg: '#e0f2fe' },
  pending_mef: { label: 'Передана в МЭФ', color: '#b45309', bg: '#fef3c7' },
  returned: { label: 'Возвращена МЭФ', color: '#be123c', bg: '#ffe4e6' },
  approved: { label: 'Согласована МЭФ', color: '#047857', bg: '#d1fae5' },
};

import type { SysUser } from './types';

export const MOCK_USERS: SysUser[] = [
  {
    id: 'u1',
    login: 'exception',
    lastName: 'Иванов',
    firstName: 'Иван',
    email: 'AleksandrovAA@mosreg.ru',
    position: 'Администратор',
    isLocked: false,
    roleId: 'admin'
  },
  {
    id: 'u0',
    login: 'mef',
    lastName: 'Петров',
    firstName: 'Петр',
    email: 'mef@mosreg.ru',
    position: 'Сотрудник МЭФ',
    isLocked: false,
    roleId: 'mef'
  },
  {
    id: 'u2',
    login: 'test1',
    lastName: 'Петров',
    firstName: 'Петр',
    email: 'test555@mail.ru',
    position: 'Сотрудник ЦИО',
    isLocked: false,
    roleId: 'cio'
  },
  {
    id: 'u3',
    login: 'autotest',
    lastName: 'Сидоров',
    firstName: 'Сидор',
    email: 'SidorovAZ@mosreg.ru',
    position: 'Тестировщик',
    isLocked: true,
    roleId: 'mef'
  },
  {
    id: 'u4',
    login: 'kkp_user',
    lastName: 'Михайлов',
    firstName: 'Михаил',
    email: 'kkpuser1@mosreg.ru',
    position: 'Сотрудник ОМСУ',
    isLocked: false,
    roleId: 'omsu'
  }
];

export const UKAZ_DIRECTIONS: Direction[] = [
  { id: 'd_ukaz', name: '1. Указ Президента РФ №607', cioIds: [], actualFrom: '2024-01-01' },
];

export const UKAZ_INDICATORS: Indicator[] = [
  {
    id: 'u1',
    num: '1.',
    name: 'Число субъектов малого и среднего предпринимательства в расчете на 10 тыс. человек населения',
    unit: 'единиц',
    directionId: 'd_ukaz',
    cioId: 'c2',
    formula: 'X / Y * 10000',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null,
    actualFrom: '2024-01-01',
  },
  {
    id: 'u1_1',
    num: '1.1-спр.',
    name: 'Количество малых предприятий, зарегистрированных на территории муниципального образования (фактически осуществляющих деятельность)',
    unit: 'единиц',
    directionId: 'd_ukaz',
    cioId: 'c2',
    optimum: 'max',
    weight: 1,
    level: 2,
    parentId: 'u1',
    isReference: true,
    actualFrom: '2024-01-01',
  },
  {
    id: 'u1_2',
    num: '1.2-спр.',
    name: 'Количество микропредприятий, зарегистрированных на территории муниципального образования (фактически осуществляющих деятельность)',
    unit: 'единиц',
    directionId: 'd_ukaz',
    cioId: 'c2',
    optimum: 'max',
    weight: 1,
    level: 2,
    parentId: 'u1',
    isReference: true,
    actualFrom: '2024-01-01',
  },
  {
    id: 'u1_3',
    num: '1.3-спр.',
    name: 'Количество средних предприятий, зарегистрированных на территории муниципального образования (фактически осуществляющих деятельность)',
    unit: 'единиц',
    directionId: 'd_ukaz',
    cioId: 'c2',
    optimum: 'max',
    weight: 1,
    level: 2,
    parentId: 'u1',
    isReference: true,
    actualFrom: '2024-01-01',
  },
  {
    id: 'u2',
    num: '2.',
    name: 'Доля среднесписочной численности работников (без внешних совместителей) малых и средних предприятий в среднесписочной численности работников (без внешних совместителей) всех предприятий и организаций',
    unit: 'процентов',
    directionId: 'd_ukaz',
    cioId: 'c2',
    formula: 'X / Y * 100',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null,
    actualFrom: '2024-01-01',
  },
  {
    id: 'u3',
    num: '3',
    name: 'Доля протяженности автомобильных дорог общего пользования местного значения, не отвечающих нормативным требованиям.',
    unit: '%',
    directionId: 'd_ukaz',
    cioId: 'c1',
    formula: 'X / Y * 100',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u4',
    num: '4',
    name: 'Доля населения, проживающего в населенных пунктах, не имеющих регулярного автобусного и (или) железнодорожного сообщения с административным центром.',
    unit: '%',
    directionId: 'd_ukaz',
    cioId: 'c1',
    formula: 'X / Y * 100',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u5',
    num: '5',
    name: 'Доля площади земельных участков, являющихся объектами налогообложения земельным налогом, в общей площади территории.',
    unit: '%',
    directionId: 'd_ukaz',
    cioId: 'cio3',
    formula: 'X / Y * 100',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u6',
    num: '6',
    name: 'Доля детей в возрасте от одного года до шести лет, состоящих на учете для определения в ДОУ.',
    unit: '%',
    directionId: 'd_ukaz',
    cioId: 'cio4',
    formula: 'X / Y * 100',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u8',
    num: '8',
    name: 'Общая площадь жилых помещений, приходящаяся в среднем на одного жителя, - всего, в том числе введенная в действие за один год.',
    unit: 'кв. м',
    directionId: 'd_ukaz',
    cioId: 'cio3',
    formula: 'X / Y',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u9',
    num: '9',
    name: 'Доля организаций коммунального комплекса, использующих объекты коммунальной инфраструктуры на праве частной собственности, по договору аренды или концессии.',
    unit: '%',
    directionId: 'd_ukaz',
    cioId: 'cio3',
    formula: 'X / Y * 100',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u10',
    num: '10',
    name: 'Доля многоквартирных домов, расположенных на земельных участках, в отношении которых осуществлен государственный кадастровый учет.',
    unit: '%',
    directionId: 'd_ukaz',
    cioId: 'cio3',
    formula: 'X / Y * 100',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u11',
    num: '11',
    name: 'Удельная величина потребления энергетических ресурсов в многоквартирных домах.',
    unit: 'ед.',
    directionId: 'd_ukaz',
    cioId: 'cio3',
    formula: 'X / Y',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u12',
    num: '12',
    name: 'Удельная величина потребления энергетических ресурсов муниципальными бюджетными учреждениями.',
    unit: 'ед.',
    directionId: 'd_ukaz',
    cioId: 'cio3',
    formula: 'X / Y',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u13',
    num: '13',
    name: 'Удовлетворенность населения деятельностью органов местного самоуправления (процент от числа опрошенных).',
    unit: '%',
    directionId: 'd_ukaz',
    cioId: 'c2',
    formula: 'X',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
  {
    id: 'u14',
    num: '14',
    name: 'Результаты независимой оценки качества условий оказания услуг муниципальными организациями.',
    unit: 'балл',
    directionId: 'd_ukaz',
    cioId: 'cio4',
    formula: 'X',
    optimum: 'max',
    weight: 1,
    level: 1,
    parentId: null, actualFrom: '2024-01-01'
  },
];

// Направления рейтинга ОМСУ: «Итоговый рейтинг» раскрывается на три направления
export const RATING_DIRECTIONS: Direction[] = [
  { id: 'd_rating_1', name: 'Доверие к власти коммуникации и политика', cioIds: [], actualFrom: '2024-01-01' },
  { id: 'd_rating_2', name: 'Жизненное пространство', cioIds: [], actualFrom: '2024-01-01' },
  { id: 'd_rating_3', name: 'Экономика и финансы', cioIds: [], actualFrom: '2024-01-01' },
];

export const RATING_INDICATORS: Indicator[] = [
  // Направление «Доверие к власти коммуникации и политика» (по референсному отчёту)
  { id: 'rt1', num: '1', name: 'Уровень доверия населения органам власти, %', directionId: 'd_rating_1', cioId: 'c_mininter', unit: '%', optimum: 'max', weight: 3, level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'rt2', num: '2', name: 'Реализация государственных задач, %', directionId: 'd_rating_1', cioId: 'c_mininter', unit: '%', optimum: 'max', weight: 2, level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'rt3', num: '3', name: 'Коммуникация и политика, балл/место', directionId: 'd_rating_1', cioId: 'c_minsport', unit: 'балл', optimum: 'max', weight: 2, level: 1, parentId: null, actualFrom: '2024-01-01' },
  { id: 'rt31', num: '3.1', name: 'Итоговая оценка критерия «Инфоугрозы», место', directionId: 'd_rating_1', cioId: 'c_mimp', unit: 'место', optimum: 'min', weight: 1, level: 2, parentId: 'rt3', actualFrom: '2024-01-01', zato: true },
  { id: 'rt32', num: '3.2', name: 'Итоговая оценка критерия «Качественная отработка Повторных касаний», место', directionId: 'd_rating_1', cioId: 'c_mininter', unit: 'место', optimum: 'min', weight: 1, level: 2, parentId: 'rt3', actualFrom: '2024-01-01' },
  { id: 'rt33', num: '3.3', name: 'Итоговая оценка критерия «Безопасный регион», место', directionId: 'd_rating_1', cioId: 'c_gurb', unit: 'место', optimum: 'min', weight: 1, level: 2, parentId: 'rt3', actualFrom: '2024-01-01' },
  { id: 'rt331', num: '3.3.1', name: 'Оценка подкритерия Система видеонаблюдения «Безопасный регион», балл/место', directionId: 'd_rating_1', cioId: 'c_gurb', unit: 'балл', optimum: 'max', weight: 1, level: 3, parentId: 'rt33', actualFrom: '2024-01-01' },
  { id: 'rt332', num: '3.3.2', name: 'Оценка подкритерия «Выявление нарушений с помощью камер в/н», балл/место', directionId: 'd_rating_1', cioId: 'c_mingos', unit: 'балл', optimum: 'max', weight: 1, level: 3, parentId: 'rt33', actualFrom: '2024-01-01' },
  { id: 'rt34', num: '3.4', name: 'Внедрение единого стандарта зон воинских захоронений, место', directionId: 'd_rating_1', cioId: 'c_mimp', unit: 'место', optimum: 'min', weight: 1, level: 2, parentId: 'rt3', actualFrom: '2024-01-01' },
  // Направление «Жизненное пространство»
  { id: 'r2', num: '1', name: 'Качество дорог', directionId: 'd_rating_2', cioId: 'c1', unit: '%', optimum: 'max', weight: 2, level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'r4', num: '2', name: 'Благоустройство общественных территорий', directionId: 'd_rating_2', cioId: 'c3', unit: '%', optimum: 'max', weight: 1, level: 1, parentId: null, actualFrom: '2024-01-01' },
  // Направление «Экономика и финансы»
  { id: 'r5', num: '1', name: 'Доходы бюджета ОМСУ', directionId: 'd_rating_3', cioId: 'c1', unit: 'млн руб.', optimum: 'max', weight: 2, level: 1, parentId: null, actualFrom: '2024-01-01', zato: true },
  { id: 'r6', num: '2', name: 'Инвестиции в основной капитал', directionId: 'd_rating_3', cioId: 'c2', unit: 'млн руб.', optimum: 'max', weight: 1, level: 1, parentId: null, actualFrom: '2024-01-01' },
];
