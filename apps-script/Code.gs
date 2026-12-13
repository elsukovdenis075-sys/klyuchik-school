/**
 * Приём заявок и сообщений чата сайта klyuchik-school.ru.
 * Скрипт привязан к таблице:
 * https://docs.google.com/spreadsheets/d/1TPebT2a8F_r4p4lqJJNMP6SUNnBH3H6oPP428CfsHfs
 *
 * Токен бота Max хранится только в свойствах скрипта (MAX_BOT_TOKEN).
 * В репозиторий, в таблицу и в ответ веб-приложения его не писать.
 *
 * Куда попадает строка: лист «Ирина».
 * Колонки не менять: Отметка времени, Имя родителя, Телефон или Telegram,
 * Возраст ребёнка, Что важно сейчас, Формат.
 *
 * Настройка (один раз, от аккаунта, у которого есть доступ к таблице):
 * 1. Если нужно оставить уже существующие две заявки на листе Ирины,
 *    переименуйте вкладку «Ответы на форму (1)» в «Ирина» ДО первого запуска.
 *    Иначе скрипт создаст новую пустую вкладку «Ирина», а старые строки
 *    останутся на «Ответы на форму (1)».
 * 2. В таблице: Расширения → Apps Script. Удалите пустой myFunction,
 *    вставьте этот файл целиком, сохраните.
 * 3. Шестерёнка → Свойства скрипта:
 *    MAX_BOT_TOKEN = токен бота «Ключик» (из настроек бота в Max).
 *    MAX_CHAT_ID = 598477571 (можно не добавлять, это значение по умолчанию).
 * 4. Выполните функцию setupIrinaSheet и разрешите доступ к таблице.
 *    Функция только создаёт лист и заголовки, строку заявки не добавляет
 *    и в Max ничего не отправляет.
 * 5. Развернуть → Новое развёртывание → Тип: Веб-приложение.
 *    Запускать от имени: я. У кого есть доступ: Все.
 *    Скопируйте URL, который заканчивается на /exec.
 * 6. Вставьте этот URL в config.json → forms.intakeUrl и задеплойте сайт.
 *    Пока intakeUrl пустой, сайт не вызывает этот скрипт:
 *    заявка пишется через Google Form, чат просит позвонить, Max молчит.
 *
 * Проверка без заявки: откройте URL /exec в браузере.
 * Ответ {"ok":true,"sheet":"Ирина","sheetExists":true} значит, что
 * веб-приложение живо. Строка в таблицу при этом не пишется.
 */
var IRINA_SHEET = "Ирина";
var IRINA_HEADERS = [
  "Отметка времени",
  "Имя родителя",
  "Телефон или Telegram",
  "Возраст ребёнка",
  "Что важно сейчас",
  "Формат",
];
var MAX_API = "https://platform-api2.max.ru/messages";
var MAX_CHAT_DEFAULT = "598477571";

function setupIrinaSheet() {
  var sheet = ensureIrinaSheet_();
  Logger.log("sheet=" + sheet.getName() + " rows=" + sheet.getLastRow());
}

function doGet() {
  var ss = SpreadsheetApp.getActive();
  var sheet = ss ? ss.getSheetByName(IRINA_SHEET) : null;
  return json_({
    ok: true,
    sheet: IRINA_SHEET,
    sheetExists: !!sheet,
  });
}

function doPost(e) {
  try {
    var data = parseLead_(e);
    appendLead_(data);
    var max = sendMax_(maxText_(data));
    return json_({ ok: true, saved: true, max: !!max.sent });
  } catch (err) {
    return json_({ ok: false, saved: false });
  }
}

function parseLead_(e) {
  var raw = e && e.postData && e.postData.contents ? String(e.postData.contents) : "";
  var data = JSON.parse(raw);
  var kind = String(data.kind || "");
  if (kind !== "signup" && kind !== "chat") throw new Error("bad kind");

  var parent = oneLine_(data.parent, 80);
  var contact = oneLine_(data.contact, 80);
  if (!parent || !contact) throw new Error("missing");

  if (kind === "chat") {
    var message = block_(data.message || data.topic, 1000);
    if (!message) throw new Error("missing message");
    if (contact.replace(/\D/g, "").length < 10) throw new Error("bad phone");
    return {
      kind: "chat",
      parent: parent,
      contact: contact,
      age: "",
      topic: message,
      format: "Чат",
    };
  }

  return {
    kind: "signup",
    parent: parent,
    contact: contact,
    age: oneLine_(data.age, 80),
    topic: oneLine_(data.topic, 200) || "Запись на диагностику",
    format: oneLine_(data.format, 40),
  };
}

function appendLead_(data) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = ensureIrinaSheet_();
    var tz = sheet.getParent().getSpreadsheetTimeZone() || "Europe/Moscow";
    var stamp = Utilities.formatDate(new Date(), tz, "dd.MM.yyyy HH:mm:ss");
    sheet.appendRow([stamp, data.parent, data.contact, data.age, data.topic, data.format]);
  } finally {
    lock.releaseLock();
  }
}

function ensureIrinaSheet_() {
  var ss = SpreadsheetApp.getActive();
  if (!ss) throw new Error("no spreadsheet");
  var sheet = ss.getSheetByName(IRINA_SHEET);
  if (!sheet) sheet = ss.insertSheet(IRINA_SHEET);
  var first = sheet.getRange(1, 1, 1, IRINA_HEADERS.length).getValues()[0];
  var blank = first.join("") === "";
  var same = true;
  for (var i = 0; i < IRINA_HEADERS.length; i++) {
    if (String(first[i]) !== IRINA_HEADERS[i]) same = false;
  }
  if (blank) {
    sheet.getRange(1, 1, 1, IRINA_HEADERS.length).setValues([IRINA_HEADERS]);
    sheet.setFrozenRows(1);
  } else if (!same) {
    throw new Error("headers differ");
  }
  return sheet;
}

function sendMax_(text) {
  var props = PropertiesService.getScriptProperties();
  var token = String(props.getProperty("MAX_BOT_TOKEN") || "").trim();
  if (!token) return { sent: false, reason: "no_token" };
  var chatId = String(props.getProperty("MAX_CHAT_ID") || MAX_CHAT_DEFAULT).trim();
  var viaChat = postMax_(token, "chat_id", chatId, text);
  if (viaChat.ok) return { sent: true };
  var viaUser = postMax_(token, "user_id", chatId, text);
  return { sent: !!viaUser.ok };
}

function postMax_(token, key, id, text) {
  var checked = maxRequest_(token, key, id, text, true);
  if (checked.ok || checked.status !== 0) return checked;
  return maxRequest_(token, key, id, text, false);
}

function maxRequest_(token, key, id, text, validateCert) {
  var url = MAX_API + "?" + key + "=" + encodeURIComponent(id);
  try {
    var res = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: token },
      payload: JSON.stringify({ text: text }),
      muteHttpExceptions: true,
      validateHttpsCertificates: validateCert,
    });
    var code = res.getResponseCode();
    return { ok: code >= 200 && code < 300, status: code };
  } catch (err) {
    return { ok: false, status: 0 };
  }
}

function maxText_(data) {
  var lines =
    data.kind === "chat"
      ? [
          "Сообщение с сайта «Ключик»",
          "Имя: " + data.parent,
          "Телефон: " + data.contact,
          "Сообщение: " + data.topic,
        ]
      : [
          "Заявка с сайта «Ключик»",
          "Имя: " + data.parent,
          "Телефон или Telegram: " + data.contact,
          "Возраст ребёнка: " + (data.age || "—"),
          "Что важно сейчас: " + (data.topic || "—"),
          "Формат: " + (data.format || "—"),
        ];
  var text = lines.join("\n");
  if (/тест/i.test(data.parent + "\n" + data.contact + "\n" + data.topic)) {
    text = "ТЕСТ.\n" + text;
  }
  if (text.length > 4000) text = text.slice(0, 3997) + "…";
  return text;
}

function oneLine_(value, max) {
  var text = String(value || "")
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length > max) text = text.slice(0, max);
  return safeCell_(text);
}

function block_(value, max) {
  var text = String(value || "")
    .replace(/\r\n/g, "\n")
    .replace(/^\s+|\s+$/g, "");
  if (text.length > max) text = text.slice(0, max);
  return safeCell_(text);
}

function safeCell_(text) {
  if (/^[=+\-@]/.test(text)) return "'" + text;
  return text;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
