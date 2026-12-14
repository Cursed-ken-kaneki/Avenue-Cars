# Avenue Cars — быстрый запуск для проверки

## Windows · русский

1. Установите [Node.js 22.13+](https://nodejs.org/) (рекомендуется 24 LTS). Интернет нужен один раз для установки пакетов.
2. Распакуйте архив целиком. Дважды нажмите `ЗАПУСТИТЬ-ДЛЯ-ПРОВЕРКИ.cmd` в папке проекта. При первом запуске дождитесь окончания `npm ci`.
3. Сайт откроется в браузере по адресу **http://localhost:3000**. Если браузер не открылся, перейдите по адресу вручную. Оставьте окно командной строки открытым. Для остановки нажмите Ctrl+C.

Режим проверки читает сохранённые снимки **реальных** объявлений из пяти источников. В архиве их 165. Дата последнего наблюдения показана в каталоге; снимки могут устареть. Для актуализации объявлений при наличии интернета запустите в папке проекта `npm start` вместо файла проверки. Локальная SQLite создаётся автоматически. MySQL, Docker, Stripe и аккаунт администратора для просмотра сайта не нужны.

### Что проверить

1. Каталог: поиск, марка и модель, цена, год, топливо, коробка, кузов, комплектация.
2. Карточка: фотографии (загружаются с сайтов источников), комплектация с уровнем подтверждения, калькулятор кредита, оценка рынка и наблюдавшаяся история цены.
3. Избранное, сравнение до четырёх автомобилей и переключение светлой/тёмной темы.
4. Переключатель **RU / ET** в шапке; описания из сохранённого кэша переводов отображаются автоматически.
5. Зарегистрируйте новый тестовый аккаунт через страницу «Кабинет». Проверьте избранное, историю просмотров и сохранённые поиски, затем выйдите и снова войдите.
6. Откройте автомобиль с указанной ценой и нажмите «Подтвердить тестовую оплату». Подтвердите действие. Объявление пропадёт из каталога Avenue Cars, а файл `data/demo-payments/<ID>.txt` сохранит машину, цену, пользователя и время. Повторная попытка вернёт ошибку 409. Чтобы повторить демонстрацию с начального состояния, распакуйте свежую копию архива в другую папку.
7. При желании запустите `npm test` в командной строке для автоматической проверки.

Оплата Stripe выключена, пока нет ключей Stripe и поставщика VIN-отчётов. Подтверждение автомобиля — только учебная симуляция: деньги не списываются, исходное объявление остаётся на площадке продавца. Файлы чеков и локальная база содержат личные данные тестовых аккаунтов, их не нужно отправлять в GitHub.

Если порт 3000 занят, закройте другую программу на этом порту. При запуске через терминал можно задать другой порт через переменную окружения `PORT`.

## Windows · eesti keeles

1. Paigalda [Node.js 22.13+](https://nodejs.org/) (soovitatavalt 24 LTS). Pakettide esmakordseks paigaldamiseks on vaja internetti.
2. Paki kogu ZIP lahti ja käivita projektikaustas `ЗАПУСТИТЬ-ДЛЯ-ПРОВЕРКИ.cmd`. Esimesel käivitamisel oota, kuni `npm ci` on lõpetanud.
3. Ava **http://localhost:3000**. Hoia käsuviiba aken avatuna; peatamiseks vajuta Ctrl+C.

Kontrollrežiim kasutab viie allika 165 salvestatud **päris kuulutust**. Kuulutused võivad olla aegunud. Reaalajas uuendamiseks käivita internetiühendusega `npm start`. SQLite andmebaas luuakse automaatselt. MySQLi, Dockerit ja Stripe'i pole kontrollimiseks vaja.

Proovi kataloogifiltreid, auto pilte ja varustust, laenukalkulaatorit, hinnavõrdlust, lemmikuid ning kuni nelja auto võrdlust. Vaheta päises RU / ET keelt ja heledat / tumedat kujundust. Loo testkonto, salvesta mõni auto ning kontrolli pärast uut sisselogimist, et andmed on alles. Ava hinnaga auto ja vajuta „Kinnita testmakse”: auto kaob Avenue Carsi kataloogist ning `data/demo-payments/<ID>.txt` sisaldab tekstikviitungit. Tegelikku makset ei toimu ja müüja algne kuulutus jääb alles. Automaattestide käivitamiseks kasuta `npm test`. Stripe on kontrollrežiimis välja lülitatud.
