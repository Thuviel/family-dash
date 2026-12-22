import { addDays, getWeekDates, toDateKey } from '../lib/date.js';

const isoAt = (date, hour, minute = 0) => {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, 0, 0);
  return copy.toISOString();
};

const buildInitialData = () => {
  const today = new Date();
  const week = getWeekDates(today);
  const todayKey = toDateKey(today);

  const members = [
    { id: 'm-1', name: 'Sofie', color: '#c2593f', emoji: '🌿', calendarId: 'cal-sofie' },
    { id: 'm-2', name: 'Bram', color: '#3d6889', emoji: '🚴', calendarId: 'cal-bram' },
    { id: 'm-3', name: 'Noor', color: '#4d7c6f', emoji: '🎨', calendarId: 'cal-gezin' },
    { id: 'm-4', name: 'Milo', color: '#c48a28', emoji: '⚽', calendarId: 'cal-gezin' },
  ];

  const calendars = [
    { id: 'cal-gezin', summary: 'Gezinsagenda', color: '#4d7c6f', primary: true },
    { id: 'cal-sofie', summary: 'Sofie', color: '#c2593f', primary: false },
    { id: 'cal-bram', summary: 'Bram', color: '#3d6889', primary: false },
  ];

  const events = [
    {
      id: 'e-1',
      calendarId: 'cal-sofie',
      summary: 'Tandarts Noor',
      start: isoAt(today, 9, 30),
      end: isoAt(today, 10, 15),
      allDay: false,
      location: 'Kerkstraat 14',
    },
    {
      id: 'e-2',
      calendarId: 'cal-gezin',
      summary: 'Voetbaltraining Milo',
      start: isoAt(today, 17, 0),
      end: isoAt(today, 18, 15),
      allDay: false,
      location: 'Sportpark Noord',
    },
    {
      id: 'e-3',
      calendarId: 'cal-bram',
      summary: 'Oudercontact school',
      start: isoAt(today, 19, 30),
      end: isoAt(today, 20, 0),
      allDay: false,
      location: 'Lokaal 2B',
    },
    {
      id: 'e-4',
      calendarId: 'cal-gezin',
      summary: 'Tekenacademie Noor',
      start: isoAt(addDays(today, 1), 14, 0),
      end: isoAt(addDays(today, 1), 16, 0),
      allDay: false,
      location: 'Cultuurhuis',
    },
    {
      id: 'e-5',
      calendarId: 'cal-gezin',
      summary: 'Oma & opa op bezoek',
      start: toDateKey(addDays(today, 2)),
      end: toDateKey(addDays(today, 3)),
      allDay: true,
      location: 'Thuis',
    },
    {
      id: 'e-6',
      calendarId: 'cal-bram',
      summary: 'PMD & papier buitenzetten',
      start: isoAt(addDays(today, 3), 20, 0),
      end: isoAt(addDays(today, 3), 20, 30),
      allDay: false,
      location: '',
    },
    {
      id: 'e-7',
      calendarId: 'cal-gezin',
      summary: 'Zwemles',
      start: isoAt(addDays(today, 4), 10, 0),
      end: isoAt(addDays(today, 4), 11, 0),
      allDay: false,
      location: 'Zwembad De Kouter',
    },
    {
      id: 'e-8',
      calendarId: 'cal-sofie',
      summary: 'Wandeling met vrienden',
      start: isoAt(addDays(today, 5), 14, 30),
      end: isoAt(addDays(today, 5), 16, 30),
      allDay: false,
      location: 'Bourgoyen',
    },
  ];

  const chores = [
    { id: 'c-1', title: 'Vaatwasser uitruimen', assignee: 'Noor', repeat: 'daily', due: '', lastDone: todayKey, points: 5 },
    { id: 'c-2', title: 'Kamer opruimen', assignee: 'Noor', repeat: 'weekly:WE,SA', due: '', lastDone: '', points: 10 },
    { id: 'c-3', title: 'Tafel dekken', assignee: 'Milo', repeat: 'daily', due: '', lastDone: '', points: 5 },
    { id: 'c-4', title: 'Boekentas klaarmaken', assignee: 'Milo', repeat: 'weekly:MO,TU,WE,TH,SU', due: '', lastDone: '', points: 5 },
    { id: 'c-5', title: 'Planten water geven', assignee: 'Sofie', repeat: 'weekly:SU', due: '', lastDone: '', points: 10 },
    { id: 'c-6', title: 'Vuilnis buitenzetten', assignee: 'Bram', repeat: 'weekly:TH', due: '', lastDone: '', points: 10 },
  ];

  const shopping = [
    { id: 's-1', item: 'Appelen', qty: '1 kg', category: 'Groenten & fruit', addedBy: 'Sofie', done: false },
    { id: 's-2', item: 'Wortelen', qty: '500 g', category: 'Groenten & fruit', addedBy: 'Bram', done: false },
    { id: 's-3', item: 'Witloof', qty: '4 stronkjes', category: 'Groenten & fruit', addedBy: 'Sofie', done: true },
    { id: 's-4', item: 'Volkorenbrood', qty: '1', category: 'Bakkerij', addedBy: 'Bram', done: false },
    { id: 's-5', item: 'Halfvolle melk', qty: '2 L', category: 'Zuivel', addedBy: 'Noor', done: false },
    { id: 's-6', item: 'Geraspte kaas', qty: '200 g', category: 'Zuivel', addedBy: 'Sofie', done: false },
    { id: 's-7', item: 'Havermout', qty: '1 pak', category: 'Kruidenierswaren', addedBy: 'Sofie', done: false },
    { id: 's-8', item: 'Vaatwastabletten', qty: '1 doos', category: 'Huishouden', addedBy: 'Bram', done: false },
  ];

  const meals = [
    { id: 'ml-1', date: toDateKey(week[0]), slot: 'dinner', meal: 'Spaghetti bolognese', cook: 'Bram', notes: '' },
    { id: 'ml-2', date: toDateKey(week[1]), slot: 'breakfast', meal: 'Havermout met appel', cook: 'Sofie', notes: '' },
    { id: 'ml-3', date: toDateKey(week[1]), slot: 'lunch', meal: 'Pompoensoep & brood', cook: 'Sofie', notes: '' },
    { id: 'ml-4', date: toDateKey(week[1]), slot: 'dinner', meal: 'Witloof met hesp en kaassaus', cook: 'Sofie', notes: '' },
    { id: 'ml-5', date: toDateKey(week[2]), slot: 'lunch', meal: 'Croque-monsieur', cook: 'Bram', notes: '' },
    { id: 'ml-6', date: toDateKey(week[2]), slot: 'dinner', meal: 'Wok met kip en groenten', cook: 'Bram', notes: '' },
    { id: 'ml-7', date: toDateKey(week[3]), slot: 'dinner', meal: 'Stoemp met wortelen en worst', cook: 'Sofie', notes: '' },
    { id: 'ml-8', date: toDateKey(week[4]), slot: 'dinner', meal: 'Frietjes', cook: '', notes: 'Frituur om de hoek' },
    { id: 'ml-9', date: toDateKey(week[5]), slot: 'breakfast', meal: 'Pistolets & koffiekoeken', cook: 'Bram', notes: '' },
    { id: 'ml-10', date: toDateKey(week[5]), slot: 'dinner', meal: 'Zelfgemaakte pizza', cook: 'Sofie', notes: '' },
    { id: 'ml-11', date: toDateKey(week[6]), slot: 'dinner', meal: 'Ovengeroosterde zalm met puree', cook: 'Bram', notes: '' },
  ];

  const notes = [
    {
      id: 'n-1',
      text: 'Vergeet donderdag de zwemzak van Noor niet in te pakken.',
      author: 'Sofie',
      pinned: true,
      created: todayKey,
      expires: '',
    },
    {
      id: 'n-2',
      text: 'De loodgieter belt vrijdag tussen 9:00 en 11:00 voor de kraan in de keuken.',
      author: 'Bram',
      pinned: false,
      created: todayKey,
      expires: toDateKey(addDays(today, 5)),
    },
    {
      id: 'n-3',
      text: 'Nieuwe kleurpotloden liggen in de bovenste schuif.',
      author: 'Sofie',
      pinned: false,
      created: todayKey,
      expires: '',
    },
  ];

  const bday1 = addDays(today, 11);
  const bday2 = addDays(today, 34);
  const holiday = addDays(today, 19);

  const dates = [
    { id: 'd-1', type: 'birthday', title: 'Noor', date: `${today.getFullYear() - 9}-${toDateKey(bday1).slice(5)}`, member: 'Noor' },
    { id: 'd-2', type: 'countdown', title: 'Weekendje Ardennen', date: toDateKey(holiday), member: '' },
    { id: 'd-3', type: 'birthday', title: 'Oma Lieve', date: `${today.getFullYear() - 68}-${toDateKey(bday2).slice(5)}`, member: '' },
  ];

  return {
    spreadsheetId: '',
    spreadsheetUrl: '',
    calendars,
    events,
    members,
    chores,
    shopping,
    meals,
    notes,
    dates,
  };
};

const TAB_TO_KEY = {
  Members: 'members',
  Chores: 'chores',
  Shopping: 'shopping',
  Meals: 'meals',
  Notes: 'notes',
  Dates: 'dates',
};

export const createDemoBackend = () => {
  const data = buildInitialData();

  return {
    mode: 'demo',

    async load(enabledCalendarIds = null) {
      const events =
        enabledCalendarIds && enabledCalendarIds.length > 0
          ? data.events.filter((ev) => enabledCalendarIds.includes(ev.calendarId))
          : [...data.events];
      return {
        ...data,
        events,
      };
    },

    async addRow(tab, obj) {
      const key = TAB_TO_KEY[tab];
      if (!key) throw new Error(`Unknown tab: ${tab}`);
      data[key] = [...data[key], { ...obj }];
      return obj;
    },

    async updateRow(tab, id, patch) {
      const key = TAB_TO_KEY[tab];
      if (!key) throw new Error(`Unknown tab: ${tab}`);
      data[key] = data[key].map((item) => (item.id === id ? { ...item, ...patch, id } : item));
      return data[key].find((item) => item.id === id);
    },

    async deleteRow(tab, id) {
      const key = TAB_TO_KEY[tab];
      if (!key) throw new Error(`Unknown tab: ${tab}`);
      data[key] = data[key].filter((item) => item.id !== id);
    },

    async addEvent(calendarId, payload) {
      const created = {
        id: `e-${Date.now()}`,
        calendarId,
        summary: payload.summary,
        start: payload.start,
        end: payload.end,
        allDay: Boolean(payload.allDay),
        location: payload.location || '',
      };
      data.events = [...data.events, created].sort((a, b) => a.start.localeCompare(b.start));
      return created;
    },
  };
};
