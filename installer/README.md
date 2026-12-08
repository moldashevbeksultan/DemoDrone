# DRONE LAB для Windows x64

[Скачать установщик](https://github.com/moldashevbeksultan/DemoDrone/releases/latest/download/Install-DroneLab.exe) · [Контрольная сумма](https://github.com/moldashevbeksultan/DemoDrone/releases/latest/download/Install-DroneLab.exe.sha256)

Запустите EXE в обычной учётной записи Windows 10 или 11 x64. Нужны встроенные Windows PowerShell 5.1, .NET Framework 4.8 и свободные порты 8080 и 55432. Оставьте около 2 ГБ свободного места. Если Windows запросит подтверждение для Microsoft Visual C++, проверьте издателя. Сам установщик DRONE LAB не подписан. Для проверки скачанного файла выполните в его папке `Get-FileHash .\Install-DroneLab.exe -Algorithm SHA256` и сравните результат с файлом контрольной суммы из того же выпуска.

Приложение, Java 17 и PostgreSQL 18 распаковываются в `%LOCALAPPDATA%\Programs\DroneLab\versions`. Установка не требует системной службы PostgreSQL. Приложение открывает страницу администратора и создаёт ярлыки. При отсутствии сети доступен локальный режим. Для показа в классе после подключения к Wi-Fi снова запустите DRONE LAB и обновите правило через ярлык доступа по Wi-Fi. Разрешайте подключение только в доверенной сети. Возможен запрос прав администратора Windows.

## Данные и обновления

- База, ключи, файл входа и резервные копии хранятся отдельно в `%LOCALAPPDATA%\DroneLabClassroom`. У каждого нового пользователя Windows своя база. Не передавайте эту папку студентам.
- Перед обновлением завершите занятие, создайте копию и остановите сервер. Повторная установка использует существующую базу PostgreSQL 18 и делает дополнительную копию перед миграциями. Данные другого ноутбука автоматически не переносятся.
- При ошибке откройте `%LOCALAPPDATA%\Programs\DroneLab\install.log`, а также server.log, server.err и postgres.log в папке данных. Если на ноутбуке отключены короткие имена Windows и в пути есть кириллица, при ошибке кодировки PostgreSQL используйте профиль с латинским именем.
- Для удаления сначала остановите сервер через меню «Пуск». Если включали доступ по Wi-Fi, выполните `infra\class-wifi.ps1 -Remove` в папке установленной версии через PowerShell. Удалите папку программы и ярлыки. Сохраните папку данных и её резервную копию. Предыдущие версии можно удалить вручную после проверки обновления. Путь активной версии записан в current.txt.

## Сборка из исходников

На Windows x64 с JDK 17, Maven, Node.js и npm выполните из корня проекта:

```powershell
Push-Location web
npm ci
Pop-Location
powershell.exe -NoProfile -ExecutionPolicy Bypass -File installer/build.ps1 -Output "$env:TEMP\DroneLabPackage"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/windows-installer.ps1 -Installer "$env:TEMP\DroneLabPackage\Install-DroneLab.exe"
```

Сборщик проверяет SHA-256 архивов, собирает интерфейс и сервер, затем встраивает файлы в EXE. Список распространяемых компонентов приведён в NOTICE.txt. Параметр `-UseBuiltJar` предназначен для локальной пересборки с уже проверенным JAR. Для публикации используйте полную сборку. Тест работает в отдельной папке и проверяет повторную установку. Тег вида `windows-v1.0.0` запускает сборку, проверку и публикацию в GitHub Releases. Ручной запуск workflow без тега только проверяет пакет.
