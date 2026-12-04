# Запуск и обслуживание

## Развёртывание

Нужны Docker и доступ в интернет для первого скачивания образа.

```text
git clone -b lab7 https://github.com/pollinaff/mispisit-lab1
cd mispisit-lab1
docker compose up -d
```

Сайт: http://localhost:8080. Имя проекта compose — `mispisit-feofanova`, том базы — `dbdata`.

## Обновление версии

В `docker-compose.yml` у сервиса `app` меняется только тег образа, например с `0.0.6` на `0.0.7`. Затем:

```text
docker compose up -d
```

Приложение само применяет новые миграции. Старые миграции не правят. Теги уже выпущенных образов не перезаписывают.

## Резервная копия

```text
docker compose run --rm backup
```

Файл появляется в папке `backup/app.sql`. Эту папку в репозиторий не кладут.

## Восстановление

```text
docker compose down -v
docker compose up -d db
docker compose run --rm restore
docker compose up -d
```

Команда `down -v` удаляет том. Без файла `backup/app.sql` восстановить нечего.

## План восстановления после сбоя

| Сбой | Как заметить | Что делать | Время | Потеря данных |
|---|---|---|---|---|
| Упало приложение | http://localhost:8080 не открывается, контейнер app не в состоянии Up | `docker compose up -d` | 2 минуты | Нет, база в томе dbdata |
| Повреждена база | Страница открывается с «Внутренняя ошибка сервера», в журнале app ошибка SQL | `docker compose down -v`, `docker compose up -d db`, `docker compose run --rm restore`, `docker compose up -d` | 10 минут | Всё, что появилось после последней копии |
| Неудачное обновление | После `docker compose up -d` страница не открывается или миграция падает | В compose вернуть тег `pollinaff00/mispisit-lab1:0.0.6`, восстановить базу командами выше, снова `docker compose up -d` | 10 минут | С момента последней копии |
| Потерян сервер | Компьютер или том недоступны | Поднять Docker на другой машине, склонировать ветку lab7, положить сохранённый `app.sql` в `backup`, выполнить восстановление | Около часа | С момента копии, которая хранилась не на этом сервере |
