export const CONFIG = {
  API: {
    REGISTER: '/auth/register',
    LOGIN: '/auth/login',
    ME: '/auth/me',
    SESSION: '/chat/session',
    MESSAGE: '/chat/message',
    HISTORY: '/chat/history',
    API_TIMEOUT_MS: 10000,
    CHAT_TIMEOUT_MS: 15000,
  },
  STORAGE_KEYS: {
    HISTORY: 'volt-chat:history:v3',
    THEME: 'volt-chat:theme',
    TOKEN: 'volt-chat:token',
    USER: 'volt-chat:user',
    SESSION: 'volt-chat:session',
  },
  MAX_MESSAGE_LENGTH: 500,
  MAX_HISTORY_LENGTH: 100,
  MIN_TYPING_MS: 650,
  TOAST_MS: 2600,
  MAX_SUGGESTIONS: 6,
};

export const WELCOME_TEXT =
  'Здравствуйте. Я Вольт, бот поддержки магазина электроники VOLT. ' +
  'Расскажу о доставке, оплате, гарантии и возврате. С чего начнём?';

export const WELCOME_SUGGESTIONS = [
  'Сроки доставки',
  'Способы оплаты',
  'Гарантия',
  'Возврат товара',
  'Статус заказа',
  'Связаться с оператором',
];

export const FALLBACK_TOPICS = [
  { id: 'delivery', label: 'Сроки доставки', question: 'Сколько идёт доставка?' },
  { id: 'payment', label: 'Способы оплаты', question: 'Какие способы оплаты доступны?' },
  { id: 'warranty', label: 'Гарантия', question: 'Какая гарантия на товары?' },
  { id: 'returns', label: 'Возврат товара', question: 'Как вернуть товар?' },
  { id: 'order', label: 'Статус заказа', question: 'Где мой заказ?' },
  { id: 'operator', label: 'Связаться с оператором', question: 'Как связаться с оператором?' },
];
