"use strict";

(() => {
  const form = document.getElementById("verse-form");
  const paste = document.getElementById("verse-paste");
  const summary = document.getElementById("verse-summary");
  const overview = document.getElementById("verse-overview");
  const lines = document.getElementById("verse-lines");
  const empty = document.getElementById("verse-empty");
  const hint = document.getElementById("verse-playback-hint");
  const feedback = document.getElementById("verse-feedback");
  const teacherStatus = document.getElementById("verse-teacher-status");
  const share = document.getElementById("verse-share");
  const player = new Audio();
  const storageKey = "healing-chinese-verse-v1";
  const maxLinkData = 8000;
  const defaultSummary = overview.textContent.trim();
  let active = null;

  function validModelUrl(value) {
    if (!value) return "";
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || value.length > 400) {
      throw new Error("모범 발음 음원의 https 주소를 확인해 주세요.");
    }
    return url.href;
  }

  function validate(value) {
    if (!Array.isArray(value) || value.length !== 2 ||
        typeof value[0] !== "string" || value[0].length > 500 ||
        !Array.isArray(value[1]) || value[1].length < 1 || value[1].length > 20) {
      throw new Error("1절은 1~20줄로 입력해 주세요.");
    }
    const rows = value[1].map((row, index) => {
      if (!Array.isArray(row) || row.length < 3 || row.length > 4 ||
          row.some(field => typeof field !== "string")) {
        throw new Error((index + 1) + "번째 줄을 병음 | 간화자 | 한국어 뜻 순서로 입력해 주세요.");
      }
      const [pinyin, hanzi, meaning, model = ""] = row.map(field => field.trim());
      if (!pinyin || !hanzi || !meaning || [pinyin, hanzi, meaning].some(field => field.length > 240)) {
        throw new Error((index + 1) + "번째 줄에 병음, 간화자, 한국어 뜻을 채워 주세요.");
      }
      let modelUrl = "";
      try {
        modelUrl = validModelUrl(model);
      } catch {
        throw new Error((index + 1) + "번째 줄의 모범 발음 음원 주소를 확인해 주세요.");
      }
      return modelUrl ? [pinyin, hanzi, meaning, modelUrl] : [pinyin, hanzi, meaning];
    });
    return [value[0].trim(), rows];
  }

  function encode(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  }

  function decode(value) {
    if (value.length > maxLinkData || !/^[a-zA-Z0-9_-]+$/.test(value)) {
      throw new Error("1절 자료 링크를 확인해 주세요.");
    }
    const bytes = Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/")), character => character.charCodeAt(0));
    return validate(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  }

  function textElement(tag, text, className, language) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    if (language) element.lang = language;
    return element;
  }

  function stop() {
    if (!active) return;
    const previous = active;
    active = null;
    player.pause();
    if (previous.speech) window.speechSynthesis?.cancel();
    previous.button.textContent = previous.label;
    previous.button.setAttribute("aria-pressed", "false");
  }

  function playbackError() {
    stop();
    feedback.textContent = "발음을 재생하지 못했어요. 휴대폰 소리 설정이나 음원 주소를 확인해 주세요.";
  }

  function say(hanzi, model, button) {
    if (active?.button === button) {
      stop();
      return;
    }
    const request = new Event("healing:verse-play", { cancelable: true });
    if (!window.dispatchEvent(request)) {
      feedback.textContent = "녹음을 끝낸 뒤 모범 발음을 들을 수 있어요.";
      return;
    }
    stop();
    feedback.textContent = "";
    const label = button.textContent;
    if (model) {
      const playback = { button, label };
      active = playback;
      player.src = model;
      player.play().catch(() => {
        if (active === playback) playbackError();
      });
    } else {
      const synth = window.speechSynthesis;
      const voice = synth?.getVoices().find(item => /^zh-(cn|hans)(-|$)/i.test(item.lang) || /^cmn(-|$)/i.test(item.lang));
      if (!voice || !window.SpeechSynthesisUtterance) {
        feedback.textContent = "이 기기에서 중국어 낭독 음성을 찾지 못했어요. 아래 수업용 모범 발음은 계속 들을 수 있어요.";
        return;
      }
      const speech = new SpeechSynthesisUtterance(hanzi);
      speech.lang = voice.lang;
      speech.voice = voice;
      speech.rate = 0.88;
      active = { button, label, speech };
      speech.onend = () => { if (active?.speech === speech) stop(); };
      speech.onerror = () => { if (active?.speech === speech) playbackError(); };
      synth.speak(speech);
    }
    button.textContent = "듣기 정지";
    button.setAttribute("aria-pressed", "true");
  }

  function render(value) {
    stop();
    const [message, rows] = value;
    overview.textContent = message || defaultSummary;
    lines.replaceChildren();
    rows.forEach(([pinyin, hanzi, meaning, model], index) => {
      const row = document.createElement("li");
      const text = document.createElement("div");
      text.append(
        textElement("p", pinyin, "pinyin", "zh-Latn-pinyin"),
        textElement("p", hanzi, "hanzi", "zh-Hans"),
        textElement("p", meaning, "meaning"),
      );
      const button = textElement("button", model ? "모범 발음" : "기기 낭독", "action line-play");
      button.type = "button";
      button.setAttribute("aria-label", (index + 1) + "번째 줄 " + button.textContent + " 듣기");
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => say(hanzi, model, button));
      row.append(text, button);
      lines.append(row);
    });
    empty.hidden = true;
    lines.hidden = false;
    hint.hidden = false;
    const url = new URL(location.href);
    const encoded = encode(value);
    share.value = "";
    if (encoded.length <= maxLinkData) {
      url.search = "";
      url.hash = "verse=" + encoded;
      share.value = url.href;
    }
    document.getElementById("verse-share-tools").hidden = !share.value;
    if (!share.value) {
      teacherStatus.textContent = "자료를 표시했어요. 학생용 링크를 만들려면 입력한 내용의 길이를 줄여 주세요.";
    }
  }

  function fillForm(value) {
    summary.value = value[0];
    paste.value = value[1].map(row => row.join("\t")).join("\n");
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    teacherStatus.textContent = "";
    try {
      const rows = paste.value.split(/\r?\n/).filter(line => line.trim()).map(line =>
        line.includes("\t") ? line.split("\t") : line.trim().split(/\s*\|\s*/)
      );
      const data = validate([summary.value, rows]);
      render(data);
      try {
        localStorage.setItem(storageKey, JSON.stringify(data));
      } catch {
        if (share.value) teacherStatus.textContent = "이 브라우저에 저장할 수 없어요. 만든 링크를 복사해 두세요.";
        return;
      }
      if (share.value) teacherStatus.textContent = "1절 자료를 적용했어요. 학생용 링크를 공유해 주세요.";
    } catch (error) {
      teacherStatus.textContent = error.message;
    }
  });

  document.getElementById("verse-copy").addEventListener("click", async () => {
    if (!share.value) return;
    try {
      await navigator.clipboard.writeText(share.value);
      teacherStatus.textContent = "학생용 링크를 복사했어요.";
    } catch {
      share.focus();
      share.select();
      teacherStatus.textContent = "선택한 링크를 복사해 주세요.";
    }
  });

  player.addEventListener("ended", stop);
  window.addEventListener("healing:verse-stop", stop);
  window.addEventListener("pagehide", stop);
  try {
    const fragment = new URLSearchParams(location.hash.slice(1)).get("verse");
    const saved = fragment ? null : localStorage.getItem(storageKey);
    if (fragment || saved) {
      const data = fragment ? decode(fragment) : validate(JSON.parse(saved));
      render(data);
      fillForm(data);
      if (fragment) document.getElementById("verse-editor").hidden = true;
    }
  } catch {
    feedback.textContent = "1절 자료를 열지 못했어요. 링크 전체를 다시 확인해 주세요.";
  }
})();
