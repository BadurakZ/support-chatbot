# Чат-бот поддержки VOLT

Итоговый проект по двум дисциплинам: «Frontend-разработка: JavaScript» и «Разработка программных модулей».

Веб-приложение «Чат-бот поддержки» для интернет-магазина электроники **VOLT**: пользователь регистрируется, входит в аккаунт, общается с ботом поддержки в чате, а история сообщений сохраняется на сервере в базе данных. Бот отвечает на вопросы о доставке, оплате, гарантии, возврате, промокодах, статусе заказа и связи с оператором.

Дизайн-направление и обоснование решений описаны в [DESIGN.md](DESIGN.md).

## Стек

- Frontend: HTML5, CSS3, JavaScript ES-модули, `fetch`, `async/await`, `localStorage`.
- Backend: FastAPI, Pydantic v2, SQLAlchemy 2 (async), SQLite + aiosqlite, Alembic.
- Авторизация: bcrypt для паролей, JWT (PyJWT).
- Тесты: pytest, pytest-asyncio, httpx.
- Шрифты лежат локально в `public/fonts/`.

## Структура проекта

```text
support-chatbot/
├── app/
│   ├── main.py              # Создание FastAPI, логирование, статика, Swagger
│   ├── config.py            # Настройки БД и JWT из переменных окружения
│   ├── database.py          # Async engine, сессии, Base, зависимость get_db
│   ├── models.py            # SQLAlchemy-модели User, Session, Message
│   ├── schemas.py           # Pydantic-схемы запросов и ответов
│   ├── security.py          # Хеширование паролей, JWT, get_current_user
│   ├── crud.py              # Запросы к БД: пользователи, сессии, сообщения
│   ├── bot.py               # Логика бота: ключевые слова, статус заказа, fallback
│   └── routers/
│       ├── auth.py          # /auth/register, /auth/login, /auth/me
│       └── chat.py          # /chat/session, /chat/message, /chat/history/{id}
├── alembic/
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
│       └── 0001_initial.py  # Создание таблиц users, sessions, messages
├── tests/
│   ├── conftest.py          # Фикстура AsyncClient с временной БД
│   └── test_api.py          # Автотесты API
├── public/
│   ├── index.html           # Разметка страницы
│   ├── css/styles.css       # Стили, темы, адаптив
│   ├── fonts/               # Локальные шрифты Rubik, Nunito Sans, IBM Plex Mono
│   └── js/
│       ├── main.js          # Запуск контроллера
│       ├── config.js        # Адреса API, ключи localStorage, тексты
│       ├── api.js           # fetch и async/await к FastAPI
│       ├── storage.js       # localStorage: токен, пользователь, сессия, тема, история
│       ├── ui.js            # DOM: чат, авторизация, темы, сообщения
│       ├── chat.js          # Контроллер: вход, сессия, отправка, очистка
│       └── utils.js         # id, время, wait
├── alembic.ini
├── pytest.ini
├── requirements.txt
├── .env.example
├── .gitignore
├── start.sh
├── DESIGN.md
└── README.md
```

## Установка и запуск

Нужен Python 3.11+.

```bash
cd support-chatbot
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

Или одной командой:

```bash
./start.sh
```

После запуска:

- приложение: <http://127.0.0.1:8000>
- Swagger UI: <http://127.0.0.1:8000/docs>
- OpenAPI-схема: <http://127.0.0.1:8000/openapi.json>

Чтобы открыть приложение, зарегистрируйте пользователя на экране входа или войдите в уже созданный аккаунт. После входа создаётся сессия диалога, и сообщения сохраняются в базе `chat.db`.

Переменные окружения (файл `.env`):

```env
DATABASE_URL=sqlite+aiosqlite:///./chat.db
SECRET_KEY=change-me-to-a-long-random-string-at-least-32-chars
ACCESS_TOKEN_EXPIRE_MINUTES=1440
```

## Миграции

```bash
alembic upgrade head        # применить миграции
alembic downgrade base      # откатить все миграции
alembic revision --autogenerate -m "new migration"
```

Миграция `0001_initial` создаёт таблицы `users`, `sessions`, `messages` и индексы.

## Тесты

```bash
pytest -q
```

Сейчас проходят 4 теста:

1. регистрация, повторная регистрация, вход, создание сессии и защита эндпоинта;
2. отправка сообщения, сохранение обоих сообщений в БД, выдача истории, fallback и статус заказа;
3. проверка принадлежности сессии, пустой текст, длинный текст, некорректный ID, отсутствующая сессия, неверный токен;
4. ключевые слова бота для нескольких интентов.

Тесты используют временную SQLite-базу в `tmp_path`, подменяют зависимость `get_db` через `app.dependency_overrides` и убирают переопределение после теста.

## API

Все защищённые эндпоинты принимают заголовок `Authorization: Bearer <token>`.

| Метод | Путь | Авторизация | Назначение |
|---|---|---|---|
| POST | `/auth/register` | нет | Регистрация пользователя |
| POST | `/auth/login` | нет | Вход, выдача JWT |
| GET | `/auth/me` | да | Данные текущего пользователя |
| POST | `/chat/session` | да | Создать новую сессию диалога |
| POST | `/chat/message` | да | Отправить сообщение, получить ответ бота, сохранить пару сообщений |
| GET | `/chat/history/{session_id}` | да | История сообщений сессии владельца |

Примеры запросов:

```bash
curl -X POST http://127.0.0.1:8000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name": "Анна", "email": "anna@example.com", "password": "secret123"}'

curl -X POST http://127.0.0.1:8000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email": "anna@example.com", "password": "secret123"}'

export TOKEN="вставьте access_token из ответа login"

curl -X POST http://127.0.0.1:8000/chat/session \
  -H "Authorization: Bearer $TOKEN"

export SESSION_ID="1"

curl -X POST http://127.0.0.1:8000/chat/message \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"session_id": 1, "text": "Сколько идёт доставка?"}'

curl http://127.0.0.1:8000/chat/history/1 \
  -H "Authorization: Bearer $TOKEN"
```

Пример ответа `POST /chat/message`:

```json
{
  "session_id": 1,
  "user_message": {
    "id": 1,
    "sender": "user",
    "text": "Сколько идёт доставка?",
    "created_at": "2026-12-21T18:00:00+00:00"
  },
  "bot_message": {
    "id": 2,
    "sender": "bot",
    "text": "Доставка по России: ...",
    "created_at": "2026-12-21T18:00:00+00:00"
  },
  "intent": "delivery",
  "suggestions": ["Способы оплаты", "Статус заказа", "Возврат товара"]
}
```

Коды ошибок:

- `401`: нет токена, токен недействителен или просрочен, неверный email или пароль;
- `404`: сессия не найдена или принадлежит другому пользователю;
- `409`: email уже зарегистрирован;
- `422`: ошибка валидации Pydantic (пустое сообщение, длина больше 500, некорректный email, пароль короче 6 символов, нечисловой ID сессии).

## Соответствие ТЗ по backend

- Асинхронные эндпоинты FastAPI с аннотациями типов: `app/routers/auth.py`, `app/routers/chat.py`.
- Модели SQLAlchemy: `User`, `Session`, `Message` в `app/models.py`.
- Alembic-миграция: `alembic/versions/0001_initial.py`.
- Pydantic-схемы с проверкой обязательных полей, длины строк и пустых значений: `app/schemas.py`.
- Обработка ошибок: `HTTPException`, обработчик необработанных исключений и логирование в `app/main.py`.
- Логика бота по ключевым словам и шаблонам с ответом по умолчанию: `app/bot.py`.
- Сохранение пары сообщений в БД: `crud.add_message_pair()` в `app/crud.py`.
- Хеширование паролей bcrypt и JWT: `app/security.py`.
- Проверка владельца сессии: `crud.get_user_session()` с условием по `user_id`.
- Автотесты с временной БД и фикстурой: `tests/conftest.py`, `tests/test_api.py`.
- Логирование запросов и ошибок: middleware и логгер `volt` в `app/main.py`.
- Модульная структура: `app/`, `app/routers/`, `alembic/`, `tests/`, `public/`.
- Документация и Swagger UI: этот README и встроенный `/docs`.

## Соответствие ТЗ по frontend

### Наполнение страницы

- Семантическая HTML5-разметка: `aside`, `nav`, `main`, `header`, `section`, `footer`.
- Окно чата `.chat__messages` с прокруткой.
- Поле ввода `textarea#message-input` с видимой подписью и счётчиком.
- Кнопка отправки `button#send-btn`.
- Кнопка очистки чата `button#clear-chat`.

### Оформление страницы

- Цельный стиль: чёрный сайдбар, светлая рабочая область, оранжевые акценты, без градиентов и размытия.
- Светлая и тёмная темы с сохранением в `localStorage`.
- CSS-переменные в `:root` и `[data-theme="dark"]`.
- Псевдоклассы `:hover`, `:focus-visible`, `:active`, `:disabled`, `:not(:disabled)`, `[hidden]` и псевдоэлементы `::placeholder`, `::after`, `::-webkit-scrollbar-*`.
- Адаптивность: 1024, 768, 390 и 320px, цели нажатия не меньше 44px, `prefers-reduced-motion`.
- Локальные шрифты Rubik, Nunito Sans и IBM Plex Mono.

### Реализация скриптов

- Отправка по кнопке и по Enter, Shift + Enter переносит строку.
- Новое сообщение выводится через `createElement` и `textContent`.
- Индикатор «Вольт печатает» и блокировка ввода и кнопок на время ответа.
- Очистка чата создаёт новую сессию на сервере и возвращает приветствие.
- `fetch` и `async/await` к FastAPI, токен в заголовке `Authorization`.
- `localStorage` хранит токен, пользователя, ID сессии, тему и копию истории.
- Модульность: 7 ES-модулей.
- Ошибки показываются сообщением с кнопкой «Повторить запрос», просроченный токен возвращает экран входа.
- Валидация формы входа и сообщений на клиенте и сервере.

## Возможные вопросы на защите

**Зачем нужен `async` в FastAPI?**
Обработчики объявлены через `async def` и работают с `AsyncSession`: во время запроса к БД сервер не блокирует обработку других запросов.

**Где хранятся сообщения?**
В таблице `messages` базы `chat.db`. Каждая пара «пользователь + бот» сохраняется в `crud.add_message_pair()` за один коммит.

**Как устроена авторизация?**
Пароль хешируется bcrypt в `security.hash_password()`. При входе выдаётся JWT с `sub` (ID пользователя) и сроком действия. Зависимость `get_current_user()` проверяет заголовок `Authorization: Bearer ...`, декодирует токен и достаёт пользователя из БД.

**Как проверяется доступ к чужой сессии?**
`get_user_session()` ищет сессию одновременно по `session_id` и `user_id`. Если сессия чужая или не существует, возвращается 404.

**Как работают миграции?**
Alembic читает `DATABASE_URL`, подключается к базе и применяет миграции из `alembic/versions/`. Таблицы создаются командой `alembic upgrade head`.

**Как устроены тесты?**
Фикстура в `tests/conftest.py` создаёт временную SQLite-базу, поднимает таблицы через `Base.metadata.create_all`, переопределяет `get_db` и выдаёт `AsyncClient` на `httpx.ASGITransport`. После теста движок закрывается, файл базы удаляется вместе с `tmp_path`.

**Почему при очистке чата создаётся новая сессия?**
Так история прошлого диалога остаётся в БД, а пользователь начинает новый диалог с пустой историей. ID новой сессии сохраняется в `localStorage`.

**Где используется `localStorage`?**
В `public/js/storage.js`: токен, данные пользователя, ID сессии, тема и копия истории сообщений. Все обращения обёрнуты в `try/catch`.

Данные магазина и ответы бота являются демонстрационным содержимым учебного проекта.
