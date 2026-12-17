(function () {
  var MENU_SECTION_IDS = [
    "hero",
    "for-parents",
    "teacher",
    "reviews",
    "directions",
    "signup",
    "contacts",
  ];

  var STICKY_THRESHOLD = 100;

  function getHeaderEl() {
    return (
      document.querySelector(".main-header.klyuch-header-v206") ||
      document.querySelector(".main-header.stricky") ||
      document.querySelector(".main-header")
    );
  }

  function getScrollOffset() {
    var header = getHeaderEl();
    var measured = 0;
    if (header) {
      measured = header.getBoundingClientRect().height;
      if (measured > 0) measured = Math.ceil(measured);
    }
    if (!measured) {
      measured = window.matchMedia("(min-width: 992px)").matches ? 140 : 90;
    }
    if (window.matchMedia("(max-width: 767px)").matches) {
      measured += 8;
    }
    return measured;
  }

  /** Nashville stricky: при прыжке с #hero шапка уходит из потока на ~100px — пересчёт после pin */
  function pinHeaderBeforeAnchorScroll(done) {
    var header = getHeaderEl();
    if (!header) {
      done();
      return;
    }
    var needsPin =
      window.pageYOffset <= STICKY_THRESHOLD &&
      !header.classList.contains("stricky-fixed");
    if (!needsPin) {
      done();
      return;
    }
    header.classList.add("stricky-fixed", "fadeInDown", "animated");
    header.classList.remove("slideIn", "animated", "fadeIn");
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(done);
    });
  }

  function sectionDocTop(el) {
    return el.getBoundingClientRect().top + window.pageYOffset;
  }

  function updateScrollOffsetCss() {
    document.documentElement.style.setProperty(
      "--klyuch-scroll-margin",
      getScrollOffset() + "px"
    );
  }

  function scrollToSectionId(id, behavior) {
    var el = document.getElementById(id);
    if (!el) return;
    if (id === "hero") {
      window.scrollTo({ top: 0, behavior: behavior || "smooth" });
      return;
    }
    pinHeaderBeforeAnchorScroll(function () {
      var top = sectionDocTop(el) - getScrollOffset();
      window.scrollTo({
        top: Math.max(0, Math.round(top)),
        behavior: behavior || "smooth",
      });
    });
  }

  updateScrollOffsetCss();
  window.addEventListener("resize", updateScrollOffsetCss);
  window.addEventListener(
    "scroll",
    function () {
      updateScrollOffsetCss();
    },
    { passive: true }
  );
  window.addEventListener("load", updateScrollOffsetCss);

  function isMobileNavViewport() {
    return window.matchMedia("(max-width: 991px)").matches;
  }

  var chatOverlapSubmit = false;

  function updateChatOverlapSubmit() {
    var submit = document.querySelector("section#signup .klyuch-signup-form__submit");
    if (!submit) {
      chatOverlapSubmit = false;
      return;
    }
    var submitRect = submit.getBoundingClientRect();
    if (submitRect.bottom < 0 || submitRect.top > window.innerHeight) {
      chatOverlapSubmit = false;
      return;
    }
    var chatEl = document.querySelector("#klyuch-chat");
    if (!chatEl) {
      chatOverlapSubmit = false;
      return;
    }
    var chatRect = chatEl.getBoundingClientRect();
    chatOverlapSubmit =
      submitRect.top < chatRect.bottom &&
      submitRect.bottom > chatRect.top &&
      submitRect.left < chatRect.right &&
      submitRect.right > chatRect.left;
  }

  function updateMobileHeaderHeightVar() {
    var toolbar = document.querySelector(".klyuch-header-v206 .klyuch-header-toolbar");
    if (!toolbar) return;
    document.documentElement.style.setProperty(
      "--klyuch-mobile-header-h",
      Math.ceil(toolbar.getBoundingClientRect().height) + "px"
    );
  }

  function syncPultlyChatVisibility() {
    updateChatOverlapSubmit();
    var hide =
      document.body.classList.contains("klyuch-gallery-lightbox-open") ||
      document.body.classList.contains("klyuch-legal-modal-open") ||
      document.body.classList.contains("klyuch-nav-menu-open") ||
      chatOverlapSubmit;
    document.body.classList.toggle("klyuch-hide-pultly-chat", hide);
  }

  window.addEventListener("resize", function () {
    updateMobileHeaderHeightVar();
    if (typeof fixNavDrawerDisplay === "function") fixNavDrawerDisplay();
    syncPultlyChatVisibility();
  });
  window.addEventListener(
    "scroll",
    function () {
      syncPultlyChatVisibility();
    },
    { passive: true }
  );
  window.addEventListener("load", function () {
    updateMobileHeaderHeightVar();
    if (typeof fixNavDrawerDisplay === "function") fixNavDrawerDisplay();
    syncPultlyChatVisibility();
    var signupSubmit = document.querySelector("section#signup .klyuch-signup-form__submit");
    if (signupSubmit && "IntersectionObserver" in window) {
      new IntersectionObserver(
        function () {
          syncPultlyChatVisibility();
        },
        { threshold: [0, 0.15, 0.5, 1] }
      ).observe(signupSubmit);
    }
  });

  var navList =
    document.querySelector("#klyuch-nav-drawer > ul") ||
    document.querySelector(".klyuch-nav-drawer-panel > ul") ||
    document.querySelector(".mainmenu-area .navbar-collapse > ul");
  if (!navList) return;

  var links = Array.prototype.slice.call(navList.querySelectorAll("a[href^='#']"));
  var sections = MENU_SECTION_IDS.map(function (id) {
    return document.getElementById(id);
  }).filter(Boolean);

  var navScrollLockId = null;
  var navScrollLockUntil = 0;
  var navScrollEndTimer;
  var navScrollStableY = null;
  var navScrollStableCount = 0;

  function setCurrent(id) {
    if (!navList || !id) return;
    Array.prototype.forEach.call(navList.children, function (li) {
      li.classList.remove("current", "active");
    });
    links.forEach(function (a) {
      var li = a.parentElement;
      if (!li) return;
      if (a.getAttribute("href") === "#" + id) {
        li.classList.add("current");
      }
    });
  }

  function releaseNavLockAndSync() {
    navScrollLockId = null;
    navScrollLockUntil = 0;
    navScrollStableY = null;
    navScrollStableCount = 0;
    pickSection();
  }

  function watchScrollEnd() {
    var y = window.pageYOffset;
    if (navScrollStableY === y) {
      navScrollStableCount += 1;
    } else {
      navScrollStableY = y;
      navScrollStableCount = 0;
    }
    if (navScrollStableCount >= 2) {
      releaseNavLockAndSync();
      return;
    }
    if (Date.now() > navScrollLockUntil) {
      releaseNavLockAndSync();
      return;
    }
    navScrollEndTimer = window.setTimeout(watchScrollEnd, 80);
  }

  function lockNavForScroll(id) {
    navScrollLockId = id;
    navScrollLockUntil = Date.now() + 2500;
    navScrollStableY = null;
    navScrollStableCount = 0;
    setCurrent(id);
    window.clearTimeout(navScrollEndTimer);
    navScrollEndTimer = window.setTimeout(watchScrollEnd, 120);
  }

  function pickSection() {
    if (navScrollLockId && Date.now() < navScrollLockUntil) {
      setCurrent(navScrollLockId);
      return;
    }
    if (!sections.length) return;
    var probe = window.pageYOffset + getScrollOffset() + 6;
    var chosen = sections[0];
    for (var i = sections.length - 1; i >= 0; i--) {
      var sec = sections[i];
      if (sectionDocTop(sec) <= probe) {
        chosen = sec;
        break;
      }
    }
    if (chosen && chosen.id) setCurrent(chosen.id);
  }

  var ticking = false;
  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        window.requestAnimationFrame(function () {
          pickSection();
          ticking = false;
        });
        ticking = true;
      }
    },
    { passive: true }
  );

  links.forEach(function (a) {
    a.addEventListener("click", function () {
      var id = a.getAttribute("href").slice(1);
      lockNavForScroll(id);
    });
  });

  document.addEventListener("click", function (e) {
    var anchor = e.target.closest && e.target.closest("a[href^='#']");
    if (!anchor) return;
    if (!navList.contains(anchor)) return;
    var raw = anchor.getAttribute("href");
    if (!raw || raw.length < 2) return;
    var id = raw.slice(1);
    if (MENU_SECTION_IDS.indexOf(id) === -1) return;
    if (!document.getElementById(id)) return;
    e.preventDefault();
    if (isMobileNavViewport()) {
      closeMobileNavMenu();
    }
    lockNavForScroll(id);
    scrollToSectionId(id, "smooth");
  });

  document.addEventListener("click", function (e) {
    var anchor = e.target.closest && e.target.closest("a[href^='#']");
    if (!anchor) return;
    if (navList.contains(anchor)) return;
    var raw = anchor.getAttribute("href");
    if (!raw || raw.length < 2) return;
    var id = raw.slice(1);
    if (MENU_SECTION_IDS.indexOf(id) === -1) return;
    if (!document.getElementById(id)) return;
    e.preventDefault();
    lockNavForScroll(id);
    scrollToSectionId(id, "smooth");
  });

  pickSection();

  // Плавное появление блоков («с чем приходят»)
  var revealRoots = document.querySelectorAll(".klyuch-reveal-root");
  if (!("IntersectionObserver" in window)) {
    revealRoots.forEach(function (root) {
      root.classList.add("is-visible");
    });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );

    revealRoots.forEach(function (root) {
      io.observe(root);
    });
  }

  // Контакты: высота карты = высота FAQ (accordion закрыт)
  var faqRoot = document.querySelector(".klyuch-contacts-faq-col .klyuch-faq");
  var mapSquare = document.querySelector(".klyuch-contacts-side-col .klyuch-map-square");
  var mapIframe = mapSquare && mapSquare.querySelector("iframe");

  function syncContactsMapHeight() {
    if (!faqRoot || !mapSquare) return;
    if (window.innerWidth < 992) {
      mapSquare.style.removeProperty("min-height");
      mapSquare.style.removeProperty("height");
      if (mapIframe) mapIframe.style.removeProperty("height");
      return;
    }
    var opened = faqRoot.querySelectorAll("details[open]");
    opened.forEach(function (d) {
      d.removeAttribute("open");
    });
    var h = faqRoot.offsetHeight;
    opened.forEach(function (d) {
      d.setAttribute("open", "");
    });
    mapSquare.style.marginTop = "0";
    mapSquare.style.minHeight = h + "px";
    mapSquare.style.height = h + "px";
    if (mapIframe) {
      mapIframe.style.height = "100%";
      mapIframe.style.minHeight = h + "px";
    }
  }

  var mapSyncTimer;
  function scheduleMapSync() {
    if (!faqRoot || !mapSquare) return;
    window.clearTimeout(mapSyncTimer);
    mapSyncTimer = window.setTimeout(function () {
      window.requestAnimationFrame(syncContactsMapHeight);
    }, 50);
  }

  if (faqRoot) {
    var faqItems = faqRoot.querySelectorAll("details");
    faqItems.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        faqItems.forEach(function (other) {
          if (other !== item && other.open) {
            other.removeAttribute("open");
          }
        });
        scheduleMapSync();
      });
    });
  }

  if (faqRoot && mapSquare) {
    scheduleMapSync();
    window.setTimeout(scheduleMapSync, 200);
    window.setTimeout(scheduleMapSync, 800);
    window.setTimeout(scheduleMapSync, 1600);
    window.addEventListener("resize", scheduleMapSync);
    window.addEventListener("load", scheduleMapSync);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleMapSync);
    }
    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(scheduleMapSync);
      ro.observe(faqRoot);
    }
  }

  // t192u: юридические документы в подвале — один модальный попап
  var legalModal = document.getElementById("klyuch-legal-modal");
  var legalTitleEl = document.getElementById("klyuch-legal-modal-title");
  var legalBodyEl = legalModal && legalModal.querySelector(".klyuch-legal-modal__body");
  var legalOpeners = document.querySelectorAll("[data-legal-id]");

  function closeLegalModal() {
    if (!legalModal) return;
    legalModal.setAttribute("hidden", "");
    legalModal.setAttribute("aria-hidden", "true");
    legalModal.classList.remove("is-open");
    document.body.classList.remove("klyuch-legal-modal-open");
    if (legalBodyEl) legalBodyEl.innerHTML = "";
    syncPultlyChatVisibility();
  }

  function openLegalModal(articleId) {
    if (!legalModal || !legalBodyEl || !legalTitleEl) return;
    var article = document.getElementById("legal-" + articleId);
    if (!article) return;
    legalTitleEl.textContent = article.getAttribute("data-title") || "";
    legalBodyEl.innerHTML = article.innerHTML;
    legalModal.removeAttribute("hidden");
    legalModal.setAttribute("aria-hidden", "false");
    legalModal.classList.add("is-open");
    document.body.classList.add("klyuch-legal-modal-open");
    syncPultlyChatVisibility();
    var closeBtn = legalModal.querySelector(".klyuch-legal-modal__close");
    if (closeBtn) closeBtn.focus();
  }

  if (legalModal && legalOpeners.length) {
    legalOpeners.forEach(function (btn) {
      btn.addEventListener("click", function () {
        openLegalModal(btn.getAttribute("data-legal-id"));
      });
    });
    legalModal.querySelectorAll("[data-legal-close]").forEach(function (el) {
      el.addEventListener("click", closeLegalModal);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && legalModal.classList.contains("is-open")) {
        closeLegalModal();
      }
    });
  }

  // t344u: заявка пишется в таблицу и, когда задан intakeUrl, уходит Ирине в Max.
  var GOOGLE_FORM_TOPICS = [
    "Подготовка к школе",
    "Чтение",
    "Почерк",
    "Дисграфия",
    "Репетитор 1–4 класс",
    "Другое",
  ];
  var GOOGLE_FORM_FORMATS = ["Онлайн", "Очно (Н. Новгород)", "Пока не знаю"];
  var DIRECTION_TOPICS = {
    "Подготовка к школе": "Подготовка к школе",
    "Осознанное чтение": "Чтение",
    "Дисграфия и почерк": "Дисграфия",
    "Репетитор 1–4 класс": "Репетитор 1–4 класс",
  };
  var leadCfg = {
    intakeUrl: "",
    googleFormAction:
      "https://docs.google.com/forms/d/e/1FAIpQLSdFcivciNocJPUNmV6JgTJr3MwJUaqzUr5k4gkdvYgyHMwUNA/formResponse",
    entry: {
      parent: "entry.261816972",
      contact: "entry.623631849",
      age: "entry.965604640",
      topic: "entry.1313191487",
      format: "entry.1785799249",
    },
  };

  var leadConfigReady = Promise.resolve();

  function loadLeadConfig() {
    if (!window.fetch) return Promise.resolve();
    return fetch("config.json", { cache: "no-store" })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (cfg) {
        var forms = cfg && cfg.forms;
        if (!forms) return;
        if (forms.intakeUrl) leadCfg.intakeUrl = String(forms.intakeUrl).trim();
        if (forms.googleFormAction) {
          leadCfg.googleFormAction = String(forms.googleFormAction).trim();
        }
        var ids = forms.googleEntryIds;
        if (!ids) return;
        ["parent", "contact", "age", "topic", "format"].forEach(function (key) {
          if (ids[key]) leadCfg.entry[key] = String(ids[key]).trim();
        });
      })
      .catch(function () {});
  }

  leadConfigReady = loadLeadConfig();

  function mapSignupFormat(value) {
    if (value === "Очно в НН") return "Очно (Н. Новгород)";
    return value || "";
  }

  function postGoogleForm(payload) {
    var action = leadCfg.googleFormAction;
    if (!action) return false;
    var frame = document.getElementById("klyuch-lead-frame");
    if (!frame) {
      frame = document.createElement("iframe");
      frame.id = "klyuch-lead-frame";
      frame.name = "klyuch-lead-frame";
      frame.title = "";
      frame.setAttribute("aria-hidden", "true");
      frame.tabIndex = -1;
      frame.style.cssText = "position:absolute;width:1px;height:1px;left:-9999px;border:0;";
      document.body.appendChild(frame);
    }
    var form = document.createElement("form");
    form.method = "POST";
    form.action = action;
    form.target = "klyuch-lead-frame";
    form.acceptCharset = "UTF-8";
    form.style.display = "none";
    var direction = payload.direction || "";
    var mappedTopic = DIRECTION_TOPICS[direction] || "";
    var topic = mappedTopic && GOOGLE_FORM_TOPICS.indexOf(mappedTopic) !== -1
      ? mappedTopic
      : (direction ? "" : (GOOGLE_FORM_TOPICS.indexOf(payload.topic) === -1 ? "Другое" : payload.topic));
    var format = mapSignupFormat(payload.format);
    if (GOOGLE_FORM_FORMATS.indexOf(format) === -1) format = "Пока не знаю";
    var age = payload.age || "";
    if (direction) {
      var note = "Запись на диагностику · " + direction;
      age = age ? age + " · " + note : note;
    }
    var fields = {};
    fields[leadCfg.entry.parent] = payload.parent;
    fields[leadCfg.entry.contact] = payload.contact;
    fields[leadCfg.entry.age] = age;
    if (topic) fields[leadCfg.entry.topic] = topic;
    fields[leadCfg.entry.format] = format;
    Object.keys(fields).forEach(function (name) {
      var input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = fields[name];
      form.appendChild(input);
    });
    document.body.appendChild(form);
    form.submit();
    setTimeout(function () {
      form.remove();
    }, 4000);
    return true;
  }

  function deliverLead(payload) {
    return leadConfigReady.then(function () {
      return deliverLeadNow(payload);
    });
  }

  function deliverLeadNow(payload) {
    var url = String(leadCfg.intakeUrl || "").trim();
    if (url.indexOf("http") === 0 && window.fetch) {
      return fetch(url, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify(payload),
      }).then(function () {
        return "intake";
      });
    }
    if (payload.kind === "signup" && postGoogleForm(payload)) {
      return Promise.resolve("form");
    }
    return Promise.reject(new Error("unavailable"));
  }

  // t231u: форма записи на диагностику (#signup)
  var signupForm = document.getElementById("klyuch-signup-form");
  var signupConfirm = document.getElementById("klyuch-signup-confirm");
  var signupConfirmTg = document.getElementById("klyuch-signup-confirm-tg");
  var signupConfirmBack = document.getElementById("klyuch-signup-confirm-back");
  var signupContactError = document.getElementById("klyuch-signup-contact-error");
  var signupConsentError = document.getElementById("klyuch-signup-consent-error");
  var irinaTelegram = "https://t.me/irina_elsukova_0";
  var TELEGRAM_HELLO = "Здравствуйте! Хочу узнать подробнее о занятиях в школе «Ключик».";
  var signupInterestError = document.getElementById("klyuch-signup-interest-error");
  var signupConfirmTitle = document.getElementById("klyuch-signup-confirm-title");
  var signupConfirmText = document.getElementById("klyuch-signup-confirm-text");

  function telegramHref(text) {
    return irinaTelegram + "?text=" + encodeURIComponent(text || TELEGRAM_HELLO);
  }

  function signupTrim(s) {
    return (s || "").replace(/\s+/g, " ").trim();
  }

  function parseSignupContact(raw) {
    var value = signupTrim(raw);
    if (!value) return null;
    if (/^https?:\/\/t\.me\//i.test(value) || /^t\.me\//i.test(value)) {
      return { kind: "telegram", display: value };
    }
    if (value.charAt(0) === "@" || (/^[a-zA-Z][\w]{4,31}$/).test(value.replace(/^@/, ""))) {
      var nick = value.charAt(0) === "@" ? value : "@" + value;
      return { kind: "telegram", display: nick };
    }
    var digits = value.replace(/\D/g, "");
    if (digits.length >= 10) {
      if (digits.charAt(0) === "8" && digits.length === 11) {
        digits = "7" + digits.slice(1);
      }
      if (digits.length === 10) {
        digits = "7" + digits;
      }
      return { kind: "phone", display: value, digits: digits };
    }
    return null;
  }

  function signupRadioValue(form, name) {
    var checked = form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  }

  function buildSignupTelegramMessage(form, contact) {
    var name = signupTrim(form.parent_name.value);
    var age = signupRadioValue(form, "child_age");
    var format = signupRadioValue(form, "format");
    var lines = [
      "Здравствуйте! Хочу записать ребёнка на диагностику.",
      "Имя: " + name,
      "Контакт: " + contact.display,
      "Возраст: " + age,
      "Формат: " + format,
      "Направление: " + signupRadioValue(form, "interest"),
    ];
    return lines.join("\n");
  }

  function showSignupInterestError(msg) {
    if (!signupInterestError) return;
    if (msg) {
      signupInterestError.textContent = msg;
      signupInterestError.removeAttribute("hidden");
    } else {
      signupInterestError.textContent = "";
      signupInterestError.setAttribute("hidden", "");
    }
  }

  function selectSignupInterest(value) {
    if (!signupForm || !value) return;
    hideSignupConfirm();
    var radios = signupForm.querySelectorAll('input[name="interest"]');
    for (var i = 0; i < radios.length; i++) {
      radios[i].checked = radios[i].value === value;
    }
    showSignupInterestError("");
  }

  function showSignupContactError(msg) {
    if (!signupContactError) return;
    var contactInput = signupForm && signupForm.contact;
    if (msg) {
      signupContactError.textContent = msg;
      signupContactError.removeAttribute("hidden");
      if (contactInput) contactInput.classList.add("klyuch-signup-field__input--invalid");
    } else {
      signupContactError.textContent = "";
      signupContactError.setAttribute("hidden", "");
      if (contactInput) contactInput.classList.remove("klyuch-signup-field__input--invalid");
    }
  }

  function showSignupConsentError(msg) {
    if (!signupConsentError) return;
    var box = signupForm && signupForm.pd_consent;
    if (msg) {
      signupConsentError.textContent = msg;
      signupConsentError.removeAttribute("hidden");
      if (box) box.classList.add("klyuch-consent__input--invalid");
    } else {
      signupConsentError.textContent = "";
      signupConsentError.setAttribute("hidden", "");
      if (box) box.classList.remove("klyuch-consent__input--invalid");
    }
  }

  function showSignupConfirm(tgHref, sent) {
    if (!signupForm || !signupConfirm || !signupConfirmTg) return;
    signupConfirmTg.setAttribute("href", tgHref);
    if (sent) {
      if (signupConfirmTitle) signupConfirmTitle.textContent = "Заявка отправлена!";
      if (signupConfirmText) signupConfirmText.textContent = "Мы скоро свяжемся с вами.";
      signupConfirmTg.textContent = "Или напишите нам сразу в Telegram";
      signupConfirm.classList.remove("is-fallback");
    } else {
      if (signupConfirmTitle) signupConfirmTitle.textContent = "Заявка пока не ушла";
      if (signupConfirmText) signupConfirmText.textContent = "Напишите нам в Telegram — текст уже подготовлен — или позвоните +7 (903) 043-67-63.";
      signupConfirmTg.textContent = "Написать в Telegram";
      signupConfirm.classList.add("is-fallback");
    }
    signupForm.hidden = true;
    signupConfirm.hidden = false;
  }

  function hideSignupConfirm() {
    if (!signupForm || !signupConfirm) return;
    signupConfirm.hidden = true;
    signupForm.hidden = false;
  }

  if (signupForm) {
    signupForm.addEventListener("submit", function (e) {
      e.preventDefault();
      showSignupContactError("");
      showSignupConsentError("");
      var name = signupTrim(signupForm.parent_name.value);
      if (!name || name.length < 2) {
        signupForm.parent_name.focus();
        return;
      }
      var contact = parseSignupContact(signupForm.contact.value);
      if (!contact) {
        showSignupContactError("Укажите телефон (от 10 цифр) или ник в Telegram, например @имя");
        signupForm.contact.focus();
        return;
      }
      var direction = signupRadioValue(signupForm, "interest");
      if (!direction) {
        showSignupInterestError("Выберите, какое направление интересует");
        var firstInterest = signupForm.querySelector('input[name="interest"]');
        if (firstInterest) firstInterest.focus();
        return;
      }
      showSignupInterestError("");
      if (!signupForm.pd_consent || !signupForm.pd_consent.checked) {
        showSignupConsentError("Подтвердите согласие на обработку персональных данных");
        if (signupForm.pd_consent) signupForm.pd_consent.focus();
        return;
      }
      var text = buildSignupTelegramMessage(signupForm, contact);
      var tgHref = telegramHref(text);
      var payload = {
        kind: "signup",
        parent: name,
        contact: contact.display,
        age: signupRadioValue(signupForm, "child_age"),
        topic: direction,
        format: signupRadioValue(signupForm, "format"),
        interest: direction,
      };
      var submitBtn = signupForm.querySelector(".klyuch-signup-form__submit");
      if (submitBtn) submitBtn.disabled = true;
      deliverLead(payload).then(function () {
        showSignupConfirm(tgHref, true);
      }).catch(function () {
        showSignupConfirm(tgHref, false);
      }).then(function () {
        if (submitBtn) submitBtn.disabled = false;
      });
    });

    signupForm.contact.addEventListener("input", function () {
      if (parseSignupContact(signupForm.contact.value)) {
        showSignupContactError("");
      }
    });
    if (signupForm.pd_consent) {
      signupForm.pd_consent.addEventListener("change", function () {
        if (signupForm.pd_consent.checked) showSignupConsentError("");
      });
    }
  }

  document.addEventListener("click", function (e) {
    var choice = e.target.closest && e.target.closest("[data-interest]");
    if (!choice) return;
    selectSignupInterest(choice.getAttribute("data-interest"));
    if (e.target.closest && e.target.closest("a[href^='#']")) return;
    var card = choice.classList && choice.classList.contains("klyuch-direction")
      ? choice
      : choice.closest && choice.closest(".klyuch-direction");
    if (!card) return;
    lockNavForScroll("signup");
    scrollToSectionId("signup", "smooth");
  });

  if (signupConfirmBack) {
    signupConfirmBack.addEventListener("click", function () {
      if (signupForm) signupForm.reset();
      showSignupContactError("");
      showSignupInterestError("");
      showSignupConsentError("");
      hideSignupConfirm();
    });
  }

  // Чат «Ключик»: сообщение уходит в таблицу и в Max. Telegram — только запасной путь.
  var chatRoot = document.getElementById("klyuch-chat");
  var chatPanel = document.getElementById("klyuch-chat-panel");
  var chatForm = document.getElementById("klyuch-chat-form");
  var chatOpenBtn = document.getElementById("klyuch-chat-open");
  var chatCloseBtn = document.getElementById("klyuch-chat-close");
  var chatError = document.getElementById("klyuch-chat-error");
  var chatDone = document.getElementById("klyuch-chat-done");

  function setChatError(msg) {
    if (!chatError) return;
    if (msg) {
      chatError.textContent = msg;
      chatError.hidden = false;
    } else {
      chatError.textContent = "";
      chatError.hidden = true;
    }
  }

  function setChatOpen(open) {
    if (!chatPanel || !chatOpenBtn) return;
    chatPanel.hidden = !open;
    chatOpenBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open && chatForm && chatForm.visitor_name && !chatForm.hidden) {
      chatForm.visitor_name.focus();
    }
  }

  if (chatRoot && chatForm && chatOpenBtn) {
    chatOpenBtn.addEventListener("click", function () {
      setChatOpen(chatPanel.hidden);
    });
    if (chatCloseBtn) {
      chatCloseBtn.addEventListener("click", function () {
        setChatOpen(false);
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && chatPanel && !chatPanel.hidden) setChatOpen(false);
    });

    var chatAgain = document.getElementById("klyuch-chat-again");
    if (chatAgain) {
      chatAgain.addEventListener("click", function () {
        chatForm.hidden = false;
        if (chatDone) chatDone.hidden = true;
        setChatError("");
        if (chatForm.visitor_name) chatForm.visitor_name.focus();
      });
    }

    function showChatResult(sent, tgHref) {
      var doneText = document.getElementById("klyuch-chat-done-text");
      var chatTg = document.getElementById("klyuch-chat-tg");
      var chatPhone = document.getElementById("klyuch-chat-phone");
      if (doneText) {
        doneText.textContent = sent
          ? "Сообщение отправлено. Мы скоро ответим."
          : "Сейчас сообщение не ушло с сайта. Напишите в Telegram или позвоните.";
      }
      if (chatTg) {
        chatTg.setAttribute("href", tgHref);
        chatTg.hidden = !!sent;
      }
      if (chatPhone) chatPhone.hidden = !!sent;
      chatForm.hidden = true;
      if (chatDone) chatDone.hidden = false;
    }

    chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      setChatError("");
      var name = signupTrim(chatForm.visitor_name.value);
      var phoneRaw = signupTrim(chatForm.phone.value);
      var phoneDigits = phoneRaw.replace(/\D/g, "");
      var message = String(chatForm.message.value || "").replace(/^\s+|\s+$/g, "");
      if (!name || name.length < 2) {
        setChatError("Напишите, как к вам обращаться.");
        chatForm.visitor_name.focus();
        return;
      }
      if (phoneDigits.length < 10) {
        setChatError("Укажите телефон: не меньше 10 цифр.");
        chatForm.phone.focus();
        return;
      }
      if (!message) {
        setChatError("Напишите сообщение.");
        chatForm.message.focus();
        return;
      }
      if (!chatForm.pd_consent || !chatForm.pd_consent.checked) {
        setChatError("Подтвердите согласие на обработку персональных данных");
        if (chatForm.pd_consent) chatForm.pd_consent.focus();
        return;
      }
      var text = [
        "Здравствуйте!",
        "Имя: " + name,
        "Телефон: " + phoneRaw,
        "Сообщение: " + message,
      ].join("\n");
      var tgHref = telegramHref(text);
      var payload = {
        kind: "chat",
        parent: name,
        contact: phoneRaw,
        message: message,
      };
      var sendBtn = chatForm.querySelector(".klyuch-chat__send");
      if (sendBtn) sendBtn.disabled = true;
      deliverLead(payload).then(function () {
        showChatResult(true, tgHref);
        chatForm.reset();
      }).catch(function () {
        showChatResult(false, tgHref);
      }).then(function () {
        if (sendBtn) sendBtn.disabled = false;
      });
    });
  }

  // t241u: лайтбокс фото занятий (лены в #for-parents и #teacher)
  var galleryRoot = document.getElementById("klyuch-gallery-lightbox");

  /** Фото из бывшего блока «Занятия и праздники» (images/gallery/). */
  var KLYUCH_LESSONS_PHOTOS = [
    {
      src: "images/full/photos/lesson-boy-whiteboard.jpg",
      thumb: "images/gallery/1.jpg",
      title: "Примеры и счёт у доски",
    },
    {
      src: "images/full/photos/lesson-girl-math.jpg",
      thumb: "images/gallery/2.jpg",
      title: "Математика в игровой форме",
    },
    {
      src: "images/full/photos/play-rainbow-blocks.jpg",
      thumb: "images/gallery/3.jpg",
      title: "Развивающие игры",
    },
    {
      src: "images/full/photos/kids-autumn-whiteboard.jpg",
      thumb: "images/gallery/4.jpg",
      title: "Осенние задания с детьми",
    },
    {
      src: "images/full/photos/graduation-diplomas.jpg",
      thumb: "images/gallery/5.jpg",
      title: "Праздник и дипломы",
    },
    {
      src: "images/full/photos/zanyatie-01.jpg",
      thumb: "images/gallery/6.jpg",
      title: "Дети на занятии",
    },
    {
      src: "images/full/photos/kids-porch.jpg",
      thumb: "images/gallery/7.jpg",
      title: "Дети на веранде",
    },
    {
      src: "images/full/photos/holiday-event.jpg",
      thumb: "images/gallery/8.jpg",
      title: "Праздник с детьми",
    },
  ];

  /** t312u: галерея #teacher — портрет + документы из images/teacher/ */
  var KLYUCH_TEACHER_THUMB_STRIP_MAX = 8;

  var KLYUCH_TEACHER_PORTRAIT = {
    src: "images/full/photos/irina-portrait-orange.jpg",
    thumb: "images/teacher/thumbs/irina-portrait-orange.jpg",
    title: "Елсукова Ирина Васильевна",
    kind: "portrait",
  };

  var KLYUCH_TEACHER_CREDENTIALS = [
    {
      src: "images/full/credentials/diploma-ngpu-filologiya-1999.jpg",
      thumb: "images/teacher/credentials/diploma-ngpu-filologiya-1999.jpg",
      title: "Диплом НГПУ, филология, 1999",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-povyshenie-kvalifikacii-2026.jpg",
      thumb: "images/teacher/credentials/cert-povyshenie-kvalifikacii-2026.jpg",
      title: "Повышение квалификации, 2026",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-kineziomyachi-72h-2025.jpg",
      thumb: "images/teacher/credentials/cert-kineziomyachi-72h-2025.jpg",
      title: "Кинезиомячи, 72 ч, 2025",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-neuro-school-2025.jpg",
      thumb: "images/teacher/credentials/cert-neuro-school-2025.jpg",
      title: "Нейрошкола, 2025",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-bulakh-mozgovaya-revolyuciya-2024.jpg",
      thumb: "images/teacher/credentials/cert-bulakh-mozgovaya-revolyuciya-2024.jpg",
      title: "«Мозговая революция», 2024",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-eco-preschool-2022.jpg",
      thumb: "images/teacher/credentials/cert-eco-preschool-2022.jpg",
      title: "Экология для дошкольников, 2022",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-zaitsev-pyatibratova-2019.jpg",
      thumb: "images/teacher/credentials/cert-zaitsev-pyatibratova-2019.jpg",
      title: "Методика Зайцева, 2019",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-first-aid-2026.jpg",
      thumb: "images/teacher/credentials/cert-first-aid-2026.jpg",
      title: "Первая помощь, 2026",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-gratitude-gosduma-kavinov-2026.jpg",
      thumb: "images/teacher/credentials/cert-gratitude-gosduma-kavinov-2026.jpg",
      title: "Благодарность Госдумы, 2026",
      kind: "document",
    },
    {
      src: "images/full/credentials/cert-gratitude-crtdiyu-2025.jpg",
      thumb: "images/teacher/credentials/cert-gratitude-crtdiyu-2025.jpg",
      title: "Благодарность ЦРТДиЮ, 2025",
      kind: "document",
    },
  ];

  function klyuchMapGalleryPhoto(item) {
    return {
      src: item.src,
      thumb: item.thumb || item.src,
      title: item.title,
      kind: item.kind || "photo",
    };
  }

  function klyuchTeacherGalleryAllItems() {
    return [KLYUCH_TEACHER_PORTRAIT]
      .concat(KLYUCH_TEACHER_CREDENTIALS)
      .map(klyuchMapGalleryPhoto);
  }

  function klyuchWhenImageMetricsReady(img, cb) {
    if (!img) return;
    function run() {
      if (typeof img.decode === "function") {
        img.decode().then(cb).catch(cb);
      } else {
        cb();
      }
    }
    if (img.complete && img.naturalWidth > 0) {
      run();
    } else {
      img.addEventListener("load", run, { once: true });
    }
  }

  function klyuchRefreshBlurFrameLayout(frameEl) {
    if (!frameEl) return;
    var fg = frameEl.querySelector(".blur-frame__img");
    if (!fg) return;

    frameEl.classList.remove("is-portrait", "is-landscape");

    var w = fg.naturalWidth;
    var h = fg.naturalHeight;
    if (!w || !h) return;

    if (w > h) {
      frameEl.classList.add("is-landscape");
    } else {
      frameEl.classList.add("is-portrait");
    }
  }

  function klyuchSyncBlurFrameImages(frameEl, src) {
    if (!frameEl) return;
    var fg =
      frameEl.querySelector(".blur-frame__img") ||
      frameEl.querySelector("img:not(.blur-frame__bg)");
    var bg = frameEl.querySelector(".blur-frame__bg");

    function onFgReady() {
      klyuchRefreshBlurFrameLayout(frameEl);
    }

    if (!src) {
      klyuchWhenImageMetricsReady(fg, onFgReady);
      return;
    }

    if (bg && bg.getAttribute("src") !== src) bg.setAttribute("src", src);

    if (!fg) return;

    if (fg.getAttribute("src") !== src) {
      fg.setAttribute("src", src);
      klyuchWhenImageMetricsReady(fg, onFgReady);
    } else {
      klyuchWhenImageMetricsReady(fg, onFgReady);
    }
  }

  function klyuchAppendBlurThumb(parentEl, src) {
    var frame = document.createElement("span");
    frame.className = "blur-frame blur-frame--thumb";
    frame.setAttribute("data-blur-frame-mode", "auto");
    var bg = document.createElement("img");
    bg.className = "blur-frame__bg";
    bg.src = src;
    bg.alt = "";
    bg.setAttribute("aria-hidden", "true");
    bg.loading = "lazy";
    bg.decoding = "async";
    var fg = document.createElement("img");
    fg.className = "blur-frame__img";
    fg.src = src;
    fg.alt = "";
    fg.loading = "lazy";
    fg.decoding = "async";
    frame.appendChild(bg);
    frame.appendChild(fg);
    parentEl.appendChild(frame);
    klyuchSyncBlurFrameImages(frame, src);
    return fg;
  }

  function klyuchUpdateInlineGalleryNav(prevBtn, nextBtn, index, total) {
    if (prevBtn) {
      var hidePrev = index <= 0;
      prevBtn.hidden = hidePrev;
      prevBtn.style.visibility = hidePrev ? "hidden" : "visible";
      prevBtn.style.pointerEvents = hidePrev ? "none" : "auto";
    }
    if (nextBtn) {
      var hideNext = index >= total - 1;
      nextBtn.hidden = hideNext;
      nextBtn.style.visibility = hideNext ? "hidden" : "visible";
      nextBtn.style.pointerEvents = hideNext ? "none" : "auto";
    }
  }

  if (galleryRoot) {
    var galleryTitleEl = galleryRoot.querySelector(".klyuch-gallery-lightbox__title");
    var galleryCounterEl = galleryRoot.querySelector(".klyuch-gallery-lightbox__counter");
    var galleryMainImg = galleryRoot.querySelector(".klyuch-gallery-lightbox__img");
    var galleryBgImg = galleryRoot.querySelector(".klyuch-gallery-lightbox__bg");
    var galleryCaptionPill = galleryRoot.querySelector("[data-klyuch-gallery-caption-pill]");
    var galleryLightboxFrame = galleryRoot.querySelector(".klyuch-gallery-lightbox__frame");
    var galleryThumbsEl = galleryRoot.querySelector(".klyuch-gallery-lightbox__thumbs");
    var galleryPrevBtn = galleryRoot.querySelector("[data-klyuch-gallery-prev]");
    var galleryNextBtn = galleryRoot.querySelector("[data-klyuch-gallery-next]");
    var galleryItems = [];
    var galleryIndex = 0;
    var galleryTouchStartX = null;
    var galleryTouchStartY = null;

    function galleryReadItems() {
      galleryItems = galleryReadPhotosItems();
    }

    function galleryReadPhotosItems() {
      return KLYUCH_LESSONS_PHOTOS.map(function (item) {
        return {
          src: item.src,
          thumb: item.thumb || item.src,
          title: item.title,
          kind: "photo",
        };
      });
    }

    function galleryItemsForLightbox(items) {
      return items.map(function (item) {
        return {
          src: item.src,
          thumb: item.thumb || item.src,
          title: item.title,
          kind: item.kind || "photo",
        };
      });
    }

    function initPhotosInlineGallery(galleryRootEl) {
      if (!galleryRootEl) return;
      var isTeacherAlbum =
        galleryRootEl.getAttribute("data-klyuch-photos-gallery-album") === "teacher" ||
        galleryRootEl.classList.contains("klyuch-teacher-gallery");
      var mainBtn = galleryRootEl.querySelector("[data-klyuch-photos-gallery-open]");
      var mainFrame = galleryRootEl.querySelector(".blur-frame");
      var mainImg =
        galleryRootEl.querySelector(".blur-frame__img") ||
        galleryRootEl.querySelector(".klyuch-teacher-gallery__main-img") ||
        galleryRootEl.querySelector(".klyuch-for-parents-gallery__main-img");
      var thumbsEl = galleryRootEl.querySelector(".klyuch-photos-gallery__thumbs");
      var labelEl = galleryRootEl.querySelector("[data-klyuch-photos-gallery-label]");
      var inlinePrev = galleryRootEl.querySelector("[data-klyuch-photos-gallery-prev]");
      var inlineNext = galleryRootEl.querySelector("[data-klyuch-photos-gallery-next]");
      var allItems = isTeacherAlbum
        ? klyuchTeacherGalleryAllItems()
        : galleryReadPhotosItems();
      var stripItems = isTeacherAlbum
        ? KLYUCH_TEACHER_CREDENTIALS.slice(0, KLYUCH_TEACHER_THUMB_STRIP_MAX).map(
            klyuchMapGalleryPhoto
          )
        : allItems;
      var currentAllIndex = 0;
      var thumbBtns = [];

      if (!allItems.length || !thumbsEl) return;

      thumbsEl.innerHTML = "";
      stripItems.forEach(function (item, idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        var thumbClass = galleryRootEl.classList.contains("klyuch-for-parents-gallery")
          ? "klyuch-for-parents-gallery__thumb"
          : "klyuch-teacher-gallery__thumb";
        var initialActive = !isTeacherAlbum && idx === 0;
        btn.className = thumbClass + (initialActive ? " is-active" : "");
        btn.classList.add("klyuch-photos-gallery__thumb");
        btn.setAttribute("role", "tab");
        btn.setAttribute("data-index", String(idx));
        btn.setAttribute("aria-selected", initialActive ? "true" : "false");
        btn.setAttribute("aria-label", item.title);
        klyuchAppendBlurThumb(btn, item.thumb || item.src);
        btn.addEventListener("click", function () {
          galleryApplyAllIndex(isTeacherAlbum ? idx + 1 : idx, idx);
        });
        thumbsEl.appendChild(btn);
        thumbBtns.push(btn);
      });

      function galleryApplyAllIndex(allIdx, activeThumbIdx) {
        currentAllIndex = Math.max(0, Math.min(allIdx, allItems.length - 1));
        var item = allItems[currentAllIndex];
        if (!mainImg && !mainFrame) return;
        if (mainImg) {
          mainImg.style.opacity = "0.35";
          var done = function () {
            mainImg.style.opacity = "1";
          };
          if (mainFrame) {
            var fgMain = mainFrame.querySelector(".blur-frame__img");
            if (fgMain) {
              if (fgMain.getAttribute("src") !== item.src) {
                fgMain.addEventListener("load", done, { once: true });
              } else {
                done();
              }
              fgMain.alt = item.title;
            } else {
              done();
            }
            klyuchSyncBlurFrameImages(mainFrame, item.src);
          } else if (mainImg.getAttribute("src") === item.src) {
            done();
          } else {
            mainImg.onload = done;
            mainImg.src = item.src;
          }
          if (!mainFrame) mainImg.alt = item.title;
        } else if (mainFrame) {
          klyuchSyncBlurFrameImages(mainFrame, item.src);
          var fgOnly = mainFrame.querySelector(".blur-frame__img");
          if (fgOnly) fgOnly.alt = item.title;
        }
        if (labelEl) labelEl.textContent = item.title;
        klyuchUpdateInlineGalleryNav(
          inlinePrev,
          inlineNext,
          currentAllIndex,
          allItems.length
        );

        Array.prototype.forEach.call(thumbBtns, function (thumb, thumbIdx) {
          var on;
          if (isTeacherAlbum) {
            on =
              typeof activeThumbIdx === "number"
                ? thumbIdx === activeThumbIdx
                : currentAllIndex > 0 && thumbIdx === currentAllIndex - 1;
          } else {
            on =
              typeof activeThumbIdx === "number"
                ? thumbIdx === activeThumbIdx
                : thumbIdx === currentAllIndex;
          }
          thumb.classList.toggle("is-active", on);
          thumb.setAttribute("aria-selected", on ? "true" : "false");
        });
      }

      if (isTeacherAlbum) {
        galleryApplyAllIndex(0);
      } else {
        var initialIndex = parseInt(
          galleryRootEl.getAttribute("data-klyuch-photos-gallery-initial") || "0",
          10
        );
        if (isNaN(initialIndex)) initialIndex = 0;
        galleryApplyAllIndex(initialIndex, initialIndex);
      }

      if (mainBtn) {
        mainBtn.addEventListener("click", function () {
          galleryOpen(currentAllIndex, galleryItemsForLightbox(allItems));
        });
      }

      if (inlinePrev) {
        inlinePrev.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (currentAllIndex <= 0) return;
          var nextIdx = currentAllIndex - 1;
          var thumbIdx = isTeacherAlbum
            ? nextIdx > 0
              ? nextIdx - 1
              : undefined
            : nextIdx;
          galleryApplyAllIndex(nextIdx, thumbIdx);
        });
      }
      if (inlineNext) {
        inlineNext.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (currentAllIndex >= allItems.length - 1) return;
          var nextIdx = currentAllIndex + 1;
          var thumbIdx = isTeacherAlbum
            ? nextIdx > 0
              ? nextIdx - 1
              : undefined
            : nextIdx;
          galleryApplyAllIndex(nextIdx, thumbIdx);
        });
      }
    }

    function galleryBuildThumbs() {
      if (!galleryThumbsEl) return;
      galleryThumbsEl.innerHTML = "";
      galleryItems.forEach(function (item, idx) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "klyuch-gallery-lightbox__thumb";
        btn.setAttribute("role", "tab");
        btn.setAttribute("data-klyuch-gallery-thumb", String(idx));
        btn.setAttribute("aria-label", item.title + ", фото " + (idx + 1));
        klyuchAppendBlurThumb(btn, item.src || item.thumb);
        btn.addEventListener("click", function () {
          galleryGoTo(idx);
        });
        galleryThumbsEl.appendChild(btn);
      });
    }

    function galleryUpdateView() {
      if (!galleryItems.length) return;
      var item = galleryItems[galleryIndex];
      if (galleryTitleEl) galleryTitleEl.textContent = item.title;
      if (galleryCounterEl) {
        galleryCounterEl.textContent = galleryIndex + 1 + " / " + galleryItems.length;
      }
      if (galleryLightboxFrame) {
        klyuchSyncBlurFrameImages(galleryLightboxFrame, item.src);
        if (galleryMainImg) galleryMainImg.alt = item.title;
      } else if (galleryMainImg) {
        galleryMainImg.src = item.src;
        galleryMainImg.alt = item.title;
      }
      if (galleryCaptionPill) {
        galleryCaptionPill.textContent = item.title;
      }
      klyuchUpdateInlineGalleryNav(
        galleryPrevBtn,
        galleryNextBtn,
        galleryIndex,
        galleryItems.length
      );
      if (galleryThumbsEl) {
        var thumbs = galleryThumbsEl.querySelectorAll(".klyuch-gallery-lightbox__thumb");
        Array.prototype.forEach.call(thumbs, function (thumb, idx) {
          var active = idx === galleryIndex;
          thumb.classList.toggle("is-active", active);
          thumb.setAttribute("aria-selected", active ? "true" : "false");
          if (active) {
            thumb.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
          }
        });
      }
    }

    function galleryClose() {
      galleryRoot.setAttribute("hidden", "");
      galleryRoot.setAttribute("aria-hidden", "true");
      galleryRoot.classList.remove("is-open");
      document.body.classList.remove("klyuch-gallery-lightbox-open");
      syncPultlyChatVisibility();
      galleryTouchStartX = null;
      galleryTouchStartY = null;
    }

    function galleryUseItems(items) {
      galleryItems = items || [];
      galleryBuildThumbs();
    }

    function galleryOpen(startIndex, items) {
      if (items && items.length) {
        galleryUseItems(items);
      }
      if (!galleryItems.length) return;
      galleryIndex = Math.max(0, Math.min(startIndex, galleryItems.length - 1));
      galleryUpdateView();
      galleryRoot.removeAttribute("hidden");
      galleryRoot.setAttribute("aria-hidden", "false");
      galleryRoot.classList.add("is-open");
      document.body.classList.add("klyuch-gallery-lightbox-open");
      syncPultlyChatVisibility();
      var closeBtn = galleryRoot.querySelector(".klyuch-gallery-lightbox__close");
      if (closeBtn) closeBtn.focus();
    }

    function galleryGoTo(index) {
      if (!galleryItems.length) return;
      galleryIndex = (index + galleryItems.length) % galleryItems.length;
      galleryUpdateView();
    }

    function galleryStep(delta) {
      galleryGoTo(galleryIndex + delta);
    }

    Array.prototype.forEach.call(
      document.querySelectorAll("[data-klyuch-photos-gallery]"),
      initPhotosInlineGallery
    );

    galleryRoot.querySelectorAll("[data-klyuch-gallery-close]").forEach(function (el) {
      el.addEventListener("click", galleryClose);
    });

    if (galleryPrevBtn) {
      galleryPrevBtn.addEventListener("click", function () {
        galleryStep(-1);
      });
    }
    if (galleryNextBtn) {
      galleryNextBtn.addEventListener("click", function () {
        galleryStep(1);
      });
    }

    var galleryFrame = galleryRoot.querySelector(".klyuch-gallery-lightbox__frame");
    if (galleryFrame) {
      galleryFrame.addEventListener(
        "touchstart",
        function (e) {
          if (!e.touches || !e.touches.length) return;
          galleryTouchStartX = e.touches[0].clientX;
          galleryTouchStartY = e.touches[0].clientY;
        },
        { passive: true }
      );
      galleryFrame.addEventListener(
        "touchend",
        function (e) {
          if (galleryTouchStartX === null || !e.changedTouches || !e.changedTouches.length) return;
          var dx = e.changedTouches[0].clientX - galleryTouchStartX;
          var dy = e.changedTouches[0].clientY - galleryTouchStartY;
          galleryTouchStartX = null;
          galleryTouchStartY = null;
          if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
          if (dx < 0) galleryStep(1);
          else galleryStep(-1);
        },
        { passive: true }
      );
    }

    document.addEventListener("keydown", function (e) {
      if (!galleryRoot.classList.contains("is-open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        galleryClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        galleryStep(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        galleryStep(1);
      }
    });
  }

  // t246u: мобильное меню ≤767 — закрытие после якоря
  var headerNavCollapse = document.querySelector(
    ".klyuch-header-v206 .klyuch-nav-bar.navbar-collapse"
  );

  // t342u: ≤767 — панель и backdrop прямые потомки body (stacking поверх шапки)
  (function initNavDrawerPortal() {
    var drawerMq = window.matchMedia("(max-width: 767px)");
    var collapseEl = headerNavCollapse;
    var backdropEl = document.querySelector(".klyuch-nav-drawer-backdrop");
    if (!collapseEl || !backdropEl) return;

    var collapseAnchor = document.createComment("klyuch-nav-drawer-anchor");
    var backdropAnchor = document.createComment("klyuch-nav-backdrop-anchor");
    if (collapseEl.parentNode) {
      collapseEl.parentNode.insertBefore(collapseAnchor, collapseEl);
    }
    if (backdropEl.parentNode) {
      backdropEl.parentNode.insertBefore(backdropAnchor, backdropEl);
    }
    collapseEl.classList.add("klyuch-nav-drawer-panel");

    function restoreNode(el, anchor) {
      if (!anchor.parentNode || el.parentNode === anchor.parentNode) return;
      anchor.parentNode.insertBefore(el, anchor.nextSibling);
    }

    function syncNavDrawerPortal() {
      if (!drawerMq.matches) {
        restoreNode(backdropEl, backdropAnchor);
        restoreNode(collapseEl, collapseAnchor);
        document.documentElement.classList.remove("klyuch-nav-drawer-portaled");
        return;
      }
      if (backdropEl.parentNode !== document.body) {
        document.body.appendChild(backdropEl);
      }
      if (collapseEl.parentNode !== document.body) {
        document.body.appendChild(collapseEl);
      }
      document.documentElement.classList.add("klyuch-nav-drawer-portaled");
    }

    syncNavDrawerPortal();
    if (drawerMq.addEventListener) {
      drawerMq.addEventListener("change", syncNavDrawerPortal);
    } else if (drawerMq.addListener) {
      drawerMq.addListener(syncNavDrawerPortal);
    }
    window.addEventListener("load", syncNavDrawerPortal);
  })();

  function setNavMenuOpen(isOpen) {
    document.body.classList.toggle("klyuch-nav-menu-open", !!isOpen);
    document.documentElement.classList.toggle("klyuch-nav-menu-open", !!isOpen);
    document.body.style.overflow = isOpen ? "hidden" : "";
    var backdrop = document.querySelector(".klyuch-nav-drawer-backdrop");
    if (backdrop) {
      backdrop.classList.toggle("is-visible", !!isOpen);
      backdrop.setAttribute("aria-hidden", isOpen ? "false" : "true");
    }
    syncPultlyChatVisibility();
  }

  function fixNavDrawerDisplay() {
    var collapseEl = headerNavCollapse;
    if (!collapseEl) return;
    if (!isMobileNavViewport()) {
      collapseEl.style.removeProperty("display");
      collapseEl.style.removeProperty("height");
      return;
    }
    collapseEl.style.setProperty("display", "block", "important");
    collapseEl.style.setProperty("height", "auto", "important");
  }

  function closeMobileNavMenu() {
    if (!isMobileNavViewport()) return;
    if (!headerNavCollapse || !window.jQuery) return;
    window.jQuery(headerNavCollapse).collapse("hide");
  }

  document.querySelectorAll("[data-klyuch-nav-close]").forEach(function (el) {
    el.addEventListener("click", function () {
      closeMobileNavMenu();
    });
  });

  if (headerNavCollapse && window.jQuery) {
    window
      .jQuery(headerNavCollapse)
      .on("shown.bs.collapse", function () {
        fixNavDrawerDisplay();
        setNavMenuOpen(true);
        updateMobileHeaderHeightVar();
      })
      .on("hidden.bs.collapse", function () {
        fixNavDrawerDisplay();
        setNavMenuOpen(false);
      })
      .on("show.bs.collapse hide.bs.collapse", function () {
        fixNavDrawerDisplay();
      });
    fixNavDrawerDisplay();
  }

  if (headerNavCollapse && navList) {
    navList.querySelectorAll("a[href^='#']").forEach(function (a) {
      a.addEventListener("click", function () {
        window.setTimeout(closeMobileNavMenu, 120);
      });
    });
    var mobileActionLinks = headerNavCollapse.querySelectorAll(
      ".klyuch-nav-mobile-actions a[href^='#']"
    );
    mobileActionLinks.forEach(function (a) {
      a.addEventListener("click", function () {
        window.setTimeout(closeMobileNavMenu, 120);
      });
    });
  }

  // t310u: #pains — линии иконка → круг (координаты из layout)
  (function initPainsHubConnectors() {
    var hub = document.querySelector("#pains .klyuch-pains-hub");
    if (!hub) return;

    var svg = hub.querySelector(".klyuch-pains-hub__connectors");
    var layer = hub.querySelector(".klyuch-pains-hub__connectors-layer");
    var ring = hub.querySelector(".klyuch-pains-hub__photo-ring");
    if (!svg || !layer || !ring) return;

  var points = Array.prototype.slice.call(
      hub.querySelectorAll(
        ".klyuch-pains-hub__col--left .klyuch-pains-point, .klyuch-pains-hub__col--right .klyuch-pains-point"
      )
    );

    var SVG_NS = "http://www.w3.org/2000/svg";
    var drawTimer;

    function iconStrokeColor(iconEl) {
      var bg = window.getComputedStyle(iconEl).backgroundColor;
      if (bg && bg !== "rgba(0, 0, 0, 0)") return bg;
      return window.getComputedStyle(iconEl).borderColor || "#77cabd";
    }

    function drawConnectors() {
      if (window.innerWidth <= 768) {
        svg.style.display = "none";
        while (layer.firstChild) layer.removeChild(layer.firstChild);
        return;
      }

      svg.style.display = "block";
      var hubRect = hub.getBoundingClientRect();
      var w = hubRect.width;
      var h = hubRect.height;
      if (w < 8 || h < 8) return;

      svg.setAttribute("viewBox", "0 0 " + w + " " + h);
      svg.setAttribute("width", String(w));
      svg.setAttribute("height", String(h));

      var ringRect = ring.getBoundingClientRect();
      var cx = ringRect.left + ringRect.width / 2 - hubRect.left;
      var cy = ringRect.top + ringRect.height / 2 - hubRect.top;
      var r = Math.min(ringRect.width, ringRect.height) / 2;

      while (layer.firstChild) layer.removeChild(layer.firstChild);

      points.forEach(function (point) {
        var icon = point.querySelector(".icon");
        if (!icon) return;

        var isLeft = point.classList.contains("klyuch-pains-point--left");
        var iRect = icon.getBoundingClientRect();
        var startX = (isLeft ? iRect.right : iRect.left) - hubRect.left;
        var startY = iRect.top + iRect.height / 2 - hubRect.top;
        var iconCx = iRect.left + iRect.width / 2 - hubRect.left;
        var iconCy = startY;
        var angle = Math.atan2(iconCy - cy, iconCx - cx);
        var endX = cx + r * Math.cos(angle);
        var endY = cy + r * Math.sin(angle);

        var color = iconStrokeColor(icon);
        var midX = (startX + endX) / 2;
        var midY = (startY + endY) / 2;
        var chordX = endX - startX;
        var chordY = endY - startY;
        var nx = -chordY;
        var ny = chordX;
        var nlen = Math.hypot(nx, ny) || 1;
        var bulge = 36;
        var sideSign = isLeft ? 1 : -1;
        var qx = midX + (nx / nlen) * bulge * sideSign;
        var qy = midY + (ny / nlen) * bulge * sideSign;

        var path = document.createElementNS(SVG_NS, "path");
        path.setAttribute(
          "d",
          "M " +
            startX.toFixed(2) +
            " " +
            startY.toFixed(2) +
            " Q " +
            qx.toFixed(2) +
            " " +
            qy.toFixed(2) +
            " " +
            endX.toFixed(2) +
            " " +
            endY.toFixed(2)
        );
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", color);
        path.setAttribute("stroke-width", "2");
        path.setAttribute("stroke-dasharray", "2 4");
        path.setAttribute("vector-effect", "non-scaling-stroke");

        var dot = document.createElementNS(SVG_NS, "circle");
        dot.setAttribute("cx", startX.toFixed(2));
        dot.setAttribute("cy", startY.toFixed(2));
        dot.setAttribute("r", "3");
        dot.setAttribute("fill", color);

        layer.appendChild(path);
        layer.appendChild(dot);
      });
    }

    function scheduleDraw() {
      window.clearTimeout(drawTimer);
      drawTimer = window.setTimeout(drawConnectors, 50);
    }

    function bindObservers() {
      if (typeof ResizeObserver !== "undefined") {
        var ro = new ResizeObserver(scheduleDraw);
        ro.observe(hub);
        ro.observe(ring);
        hub.querySelectorAll(".klyuch-pains-hub__col").forEach(function (col) {
          ro.observe(col);
        });
      }
      window.addEventListener("resize", scheduleDraw);
      window.addEventListener("load", scheduleDraw);
    }

    bindObservers();

    var photo = hub.querySelector(".klyuch-pains-hub__photo");
    if (photo) {
      if (photo.complete) scheduleDraw();
      else photo.addEventListener("load", scheduleDraw);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(scheduleDraw).catch(scheduleDraw);
    } else {
      scheduleDraw();
    }
  })();

  // t341u: длинные отзывы — clamp только на телефоне (≤767)
  (function initReviewReadMore() {
    var mobileMq = window.matchMedia("(max-width: 767px)");

    function run() {
      var texts = document.querySelectorAll("#reviews .klyuch-review-text");
      if (!texts.length) return;

      if (!mobileMq.matches) {
        texts.forEach(function (p) {
          p.classList.remove("klyuch-review-text--clampable", "is-expanded");
          var next = p.nextElementSibling;
          if (next && next.classList.contains("klyuch-review-read-more")) {
            next.remove();
          }
        });
        return;
      }

      function attachIfOverflow(p) {
        if (p.nextElementSibling && p.nextElementSibling.classList.contains("klyuch-review-read-more")) {
          return;
        }
        if (p.classList.contains("is-expanded")) return;
        if (p.scrollHeight <= p.clientHeight + 2) return;
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "klyuch-review-read-more";
        btn.textContent = "Читать полностью";
        btn.addEventListener("click", function () {
          var expanded = p.classList.toggle("is-expanded");
          btn.textContent = expanded ? "Свернуть" : "Читать полностью";
        });
        p.insertAdjacentElement("afterend", btn);
      }

      texts.forEach(function (p) {
        p.classList.add("klyuch-review-text--clampable");
      });

      texts.forEach(attachIfOverflow);
    }

    function schedule() {
      window.requestAnimationFrame(run);
    }

    schedule();
    window.addEventListener("load", schedule);
    window.addEventListener("resize", schedule);
    if (mobileMq.addEventListener) {
      mobileMq.addEventListener("change", schedule);
    } else if (mobileMq.addListener) {
      mobileMq.addListener(schedule);
    }
  })();

})();