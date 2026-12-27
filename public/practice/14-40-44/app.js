"use strict";

const byId = id => document.getElementById(id);
const listenButton = byId("listen");
const modelButton = byId("model-play");
const lineButtons = [...document.querySelectorAll("[data-line]")];
const paceInputs = [...document.querySelectorAll('input[name="practice-pace"]')];
const answers = [...document.querySelectorAll("[data-answer]")];
const wave = document.querySelector(".wave");
const feedback = byId("quiz-feedback");
const next = byId("next");
const reset = byId("reset-quiz");
const status = byId("record-status");
const reflection = byId("reflection");
const records = [1, 2].map(n => ({
  button: byId("record-" + n),
  player: byId("take-" + n),
  url: null,
}));
const assets = {
  "14": "audio/14-native-v4.mp3",
  "40": "audio/40-native-v4.mp3",
  "44": "audio/44-native-v4.mp3",
  "line-14": "audio/line-14-v5.mp3",
  "line-40": "audio/line-40-v5.mp3",
  "line-44": "audio/line-44-v5.mp3",
  model: "audio/all-lines-v5.mp3",
};
const words = {
  "14": { pinyin: "shísì", hanzi: "十四", clue: "shí(제2성)가 먼저 나와 올라간 뒤, sì(제4성)로 떨어져요." },
  "40": { pinyin: "sìshí", hanzi: "四十", clue: "sì(제4성)가 먼저 나와 떨어진 뒤, shí(제2성)로 올라가요." },
  "44": { pinyin: "sìshísì", hanzi: "四十四", clue: "sì, shí, sì 순서의 세 음절이에요. 마지막 sì에서 다시 떨어져요." },
};
const sample = new Audio();
let sampleKind = null;
let practicePace = 1;
let sampleRequest = 0;
const heardLines = new Set();
const allLinesHeard = () => heardLines.size === lineButtons.length;
let capture = null;
let quiz;

function shuffled(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function questions() {
  const options = ["14", "40", "44"];
  const first = shuffled(options);
  const second = shuffled(options);
  if (second[0] === first.at(-1)) second.push(second.shift());
  return [...first, ...second].map(answer => ({ options, answer }));
}

function updateControls() {
  const busy = capture !== null;
  const finished = quiz.index === quiz.order.length;
  listenButton.disabled = busy || finished;
  modelButton.disabled = busy;
  reset.disabled = busy;
  next.disabled = busy;
  answers.forEach(button => {
    button.disabled = button.hidden || busy || !quiz.heard || quiz.answered || finished;
  });
  records.forEach((item, i) => {
    const active = capture?.index === i;
    const priorReady = i === 0 || Boolean(records[0].url);
    item.button.disabled = active ? capture.phase !== "recording" : (busy || !allLinesHeard() || !priorReady);
    item.button.toggleAttribute("data-recording", active && capture.phase === "recording");
    const ordinal = i === 0 ? "첫 번째" : "두 번째";
    item.button.textContent = active
      ? ({ pending: "마이크 연결 중", recording: "녹음 끝내기", finalizing: "녹음 확인 중" }[capture.phase])
      : ordinal + (item.url ? " 다시 녹음" : " 녹음 시작");
  });
  reflection.disabled = !records.every(item => item.url);
  byId("listen-label").textContent = sampleKind === "quiz" ? "숫자 정지" : quiz.heard ? "숫자 다시 듣기" : "숫자 듣기";
  byId("model-label").textContent = sampleKind === "model" ? "전체 정지" : "전체 듣기";
  for (const button of lineButtons) {
    const kind = "line-" + button.dataset.line;
    const active = sampleKind === kind;
    const heard = heardLines.has(kind);
    const label = active ? "듣기 정지" : heard ? "다시 듣기" : "한 줄 듣기";
    button.disabled = busy;
    button.toggleAttribute("data-heard", heard);
    button.setAttribute("aria-label", button.dataset.line + " 문장 " + label);
    button.lastElementChild.textContent = label;
  }
  wave.classList.toggle("is-playing", sampleKind === "quiz");
}

function setStatus(message, error = false) {
  status.textContent = message;
  status.toggleAttribute("data-error", error);
}

function stopSample() {
  sampleRequest++;
  sampleKind = null;
  sample.pause();
  updateControls();
}

function stopTakes(except) {
  for (const { player } of records) {
    if (player !== except) player.pause();
  }
}

async function playSample(kind) {
  if (capture) return;
  if (sampleKind === kind) {
    stopSample();
    return;
  }
  stopSample();
  stopTakes();
  const request = sampleRequest;
  const round = quiz.index;
  const wasHeard = quiz.heard;
  sample.src = assets[kind === "quiz" ? quiz.order[round].answer : kind];
  const rate = kind === "quiz" ? 1 : practicePace;
  sample.defaultPlaybackRate = rate;
  sample.playbackRate = rate;
  sample.preservesPitch = true;
  sampleKind = kind;
  updateControls();
  try {
    await sample.play();
    if (request !== sampleRequest) return;
    if (kind === "quiz" && quiz.index === round && !quiz.answered) {
      quiz.heard = true;
      if (!wasHeard || feedback.dataset.kind === "error") {
        feedback.removeAttribute("data-kind");
        feedback.textContent = "들은 숫자를 고르세요.";
      }
    }
  } catch (error) {
    if (request !== sampleRequest) return;
    stopSample();
    if (kind === "quiz") {
      feedback.dataset.kind = "error";
      feedback.textContent = "소리를 재생하지 못했어요. 스피커를 확인하고 다시 눌러 주세요.";
    } else {
      setStatus("모범 발음을 재생하지 못했어요. 스피커를 확인하고 다시 눌러 주세요.", true);
    }
  }
  updateControls();
}

sample.addEventListener("ended", () => {
  if (sampleKind?.startsWith("line-")) {
    const before = heardLines.size;
    heardLines.add(sampleKind);
    if (heardLines.size !== before) {
      setStatus(allLinesHeard()
        ? "세 줄을 다 들었어요. 한 줄씩 따라 한 다음, 세 줄을 이어 녹음하세요."
        : "들은 문장 " + heardLines.size + " / 3. 방금 들은 줄을 따라 읽고, 다른 줄도 들어요.");
    }
  }
  stopSample();
});

function showQuestion() {
  quiz.answered = false;
  quiz.heard = false;
  byId("quiz-count").textContent = (quiz.index + 1) + " / " + quiz.order.length;
  const question = quiz.order[quiz.index];
  byId("question-type").textContent = "14·40·44 중에서 골라요";
  byId("choices").dataset.count = question.options.length;
  answers.forEach((button, i) => {
    const choice = question.options[i] ?? "";
    button.hidden = !choice;
    button.dataset.answer = choice;
    button.textContent = choice;
    delete button.dataset.result;
  });
  feedback.removeAttribute("data-kind");
  feedback.textContent = "재생 버튼을 누르고, 들린 숫자를 고르세요.";
  next.hidden = true;
  updateControls();
}

function newQuiz() {
  quiz = { order: questions(), index: 0, correct: 0, heard: false, answered: false };
  byId("progress").max = quiz.order.length;
  stopSample();
  byId("progress").value = 0;
  showQuestion();
}

function selected(answer) {
  if (!quiz.heard || quiz.answered || capture) return;
  const expected = quiz.order[quiz.index].answer;
  const word = words[expected];
  const correct = answer === expected;
  quiz.answered = true;
  if (correct) quiz.correct++;
  byId("progress").value = quiz.index + 1;
  answers.forEach(button => {
    if (button.dataset.answer === expected) button.dataset.result = "right";
    else if (button.dataset.answer === answer) button.dataset.result = "wrong";
  });
  const title = document.createElement("strong");
  title.textContent = (correct ? "맞았어요." : "다시 들어 보세요.") + " 들린 숫자는 " + expected + "예요.";
  const spelling = document.createElement("span");
  spelling.className = "word";
  const pinyin = document.createElement("span");
  pinyin.lang = "zh-Latn";
  pinyin.textContent = word.pinyin;
  const hanzi = document.createElement("span");
  hanzi.lang = "zh-CN";
  hanzi.textContent = word.hanzi;
  spelling.append(pinyin, hanzi);
  feedback.dataset.kind = correct ? "correct" : "error";
  feedback.replaceChildren(title, spelling, document.createTextNode(word.clue));
  next.textContent = quiz.index === quiz.order.length - 1 ? "결과 보기" : "다음 문제";
  next.hidden = false;
  updateControls();
}

listenButton.addEventListener("click", () => playSample("quiz"));
modelButton.addEventListener("click", () => playSample("model"));
lineButtons.forEach(button => button.addEventListener("click", () => playSample("line-" + button.dataset.line)));
paceInputs.forEach(input => input.addEventListener("change", () => {
  if (!input.checked) return;
  practicePace = Number(input.value);
  if (sampleKind && sampleKind !== "quiz") {
    sample.defaultPlaybackRate = practicePace;
    sample.playbackRate = practicePace;
  }
}));
reset.addEventListener("click", () => {
  newQuiz();
  listenButton.focus();
});
answers.forEach(button => button.addEventListener("click", () => selected(button.dataset.answer)));
next.addEventListener("click", () => {
  if (!quiz.answered || capture) return;
  stopSample();
  quiz.index++;
  if (quiz.index < quiz.order.length) {
    showQuestion();
    listenButton.focus();
    return;
  }
  byId("quiz-count").textContent = "완료";
  byId("question-type").textContent = "듣기 연습 완료";
  feedback.removeAttribute("data-kind");
  feedback.textContent = quiz.order.length + "문제 중 " + quiz.correct + "개를 맞혔어요. 모범을 듣고 두 번 녹음해 보세요.";
  next.hidden = true;
  updateControls();
  reset.focus();
});

function closeStream(state) {
  clearTimeout(state.timer);
  if (state.stream) state.stream.getTracks().forEach(track => track.stop());
}

function finishRecording(state) {
  closeStream(state);
  if (capture !== state) return;
  capture = null;
  const chunk = new Blob(state.chunks, { type: state.media.mimeType || state.chunks[0]?.type || "audio/webm" });
  if (chunk.size > 0) {
    const item = records[state.index];
    if (item.url) URL.revokeObjectURL(item.url);
    item.url = URL.createObjectURL(chunk);
    item.player.src = item.url;
    item.player.hidden = false;
    for (const input of reflection.querySelectorAll("input")) input.checked = false;
    setStatus(state.index === 0
      ? "첫 녹음을 들어 보고 고칠 점 하나를 정하세요. 그런 다음 두 번째로 녹음해요."
      : "두 녹음을 번갈아 듣고, 아래에서 내가 비교한 점을 고르세요.");
  } else {
    setStatus("녹음이 비어 있어요. 마이크를 확인하고 조금 더 길게 읽어 보세요.", true);
  }
  updateControls();
}

function stopRecording(state) {
  if (capture !== state || state.phase !== "recording") return;
  clearTimeout(state.timer);
  state.phase = "finalizing";
  updateControls();
  if (state.media.state !== "inactive") state.media.stop();
}

async function startRecording(index) {
  if (capture?.index === index) {
    stopRecording(capture);
    return;
  }
  if (capture || !allLinesHeard() || (index === 1 && !records[0].url)) return;
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) {
    setStatus("이 브라우저에서는 녹음할 수 없어요. Chrome 또는 Edge에서 페이지를 열어 보세요.", true);
    return;
  }
  stopSample();
  stopTakes();
  const state = { index, phase: "pending", chunks: [] };
  capture = state;
  setStatus("마이크 사용을 허용해 주세요.");
  updateControls();
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (capture !== state) {
      closeStream(state);
      return;
    }
    state.media = new MediaRecorder(state.stream);
    state.media.addEventListener("dataavailable", event => {
      if (event.data.size) state.chunks.push(event.data);
    });
    state.media.addEventListener("stop", () => finishRecording(state), { once: true });
    state.media.addEventListener("error", () => {
      if (capture !== state) return;
      closeStream(state);
      capture = null;
      setStatus("녹음 중 마이크 연결이 끊겼어요. 마이크를 확인하고 다시 시도해 주세요.", true);
      updateControls();
    }, { once: true });
    state.media.start();
    state.phase = "recording";
    state.timer = setTimeout(() => stopRecording(state), 35000);
    setStatus("녹음 중이에요. 세 줄을 이어 읽고 ‘녹음 끝내기’를 누르세요. 최대 35초예요.");
  } catch (error) {
    closeStream(state);
    if (capture === state) {
      capture = null;
      setStatus(error.name === "NotAllowedError"
        ? "마이크가 차단됐어요. 주소창의 사이트 권한에서 마이크를 허용하고 다시 눌러 주세요."
        : "마이크를 열 수 없어요. PC에 마이크가 연결되어 있는지 확인해 주세요.", true);
    }
  }
  updateControls();
}

records.forEach(({ button, player }, index) => {
  button.addEventListener("click", () => startRecording(index));
  player.addEventListener("play", () => {
    if (capture) {
      player.pause();
      return;
    }
    stopSample();
    stopTakes(player);
  });
});
window.addEventListener("pagehide", () => {
  if (capture) {
    const state = capture;
    capture = null;
    closeStream(state);
  }
  stopSample();
  stopTakes();
  if (records.some(item => item.url)) {
    for (const item of records) {
      if (item.url) URL.revokeObjectURL(item.url);
      item.url = null;
      item.player.removeAttribute("src");
      item.player.hidden = true;
    }
    setStatus("이 페이지로 돌아왔어요. 새로 녹음할 수 있어요.");
    updateControls();
  }
});

newQuiz();
