# YourSteamHelper

Скидки Steam в нужной валюте, сравнение цен по регионам, сохранённые игры и библиотека аккаунта.

## Запуск

1. `npm install`
2. Скопируй `.env.example` в `.env.local` и заполни `APP_URL`, `STEAM_API_KEY`, `SESSION_SECRET`.
3. `npm run dev` → http://localhost:3000

Ключи никогда не кладём в `NEXT_PUBLIC_*` и не коммитим `.env.local`.

## Что умеет

- **Регион магазина** (UA, US, EU, PL, GB, KZ, BR, CA, AU): цены берутся из Steam Store для выбранной страны.
- **Конвертация «≈»**: любая цена показывается дополнительно в выбранной валюте по рыночному курсу.
- **Сравнение регионов** (кнопка с графиком в строке игры): где игра дешевле всего, в % к твоему региону.
- **Фильтры**: минимальная скидка, платформа, «скрыть игры из моей библиотеки» (после входа через Steam).
- **Сохранённые игры** (`/saved`): текущие цены даже если скидки сейчас нет; «on sale now».
- **Профиль** (`/profile`): библиотека, общее время, «никогда не запускал».

## Структура

```
app/
  api/
    auth/steam, auth/steam/callback, auth/logout   Steam OpenID вход/выход
    me, me/games                                   профиль и библиотека (кэш 1–2 мин)
    deals?cc=ua                                    лента скидок (кэш 10 мин)
    prices?cc=ua&ids=1,2,3                         цены для сохранённых игр
    compare?appid=1091500                          цены по всем регионам
    rates                                          курсы валют (кэш 1 час)
  components/   Providers, SiteHeader, PageShell, GameRow, CompareModal, RegionBar, Icon, SteamAccount
  page.tsx      скидки        saved/page.tsx   сохранённые        profile/page.tsx   профиль
  ui.css        стили обновления (подключается после globals.css)
lib/
  regions.ts  money.ts  types.ts  utils.ts  seed-games.ts
  steam-store.ts  cache.ts  errors.ts  steam-session.ts
```

## Заметки

- Кэш — в памяти процесса (`lib/cache.ts`). При нескольких серверах/serverless заменить на Redis/KV.
- Цены Steam приходят в минорных единицах (копейки/центы) — делим на 100 в `lib/money.ts`.
- Курсы: open.er-api.com (бесплатно, нужна ссылка на ExchangeRate-API — она в футере).
- Steam может ограничивать покупку регионом аккаунта: сравнение цен — справочное.
