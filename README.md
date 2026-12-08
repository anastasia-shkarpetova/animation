# Анимации

Коллекция веб-анимаций и интерактивных блоков. Каждая папка — самостоятельная
страница: без сборки, без зависимостей, открывается двойным кликом по `index.html`.

## Список

| Папка | Что это | Открыть |
| --- | --- | --- |
| `carousel-perspective/` | Герой с изогнутой дрейфующей галереей (Custom Spaces) | [index.html](carousel-perspective/index.html) |

Корневой `index.html` — витрина со ссылками на все анимации.

## Как добавить новую анимацию

1. Создайте папку с осмысленным латинским названием, например `magnetic-cursor/`.
2. Положите внутрь `index.html` и её ресурсы (`styles.css`, `assets/` и т.д.).
3. Добавьте карточку в корневой `index.html` и строку в таблицу выше.

## Публикация на GitHub Pages

Settings → Pages → Source: `Deploy from a branch` → Branch: `main`, папка `/ (root)`.

Корень станет витриной: `https://anastasia-shkarpetova.github.io/animation/`,
а каждая анимация — `.../animation/<папка>/`.
