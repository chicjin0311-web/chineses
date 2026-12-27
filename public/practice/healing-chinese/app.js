"use strict";

const find = selector => document.querySelector(selector);
const quizOptions = [...document.querySelectorAll("#choices button")];
const clipButtons = [...document.querySelectorAll("[data-clip]")];
const clips = new Audio();
const heard = new Set();
const modelKeys = ["line-music", "line-question"];

const listen = find("#listen");
const quizFeedback = find("#quiz-feedback");
const next = find("#next");
const reset = find("#reset-quiz");
const count = find("#quiz-count");
const progress = find("#progress");
const questionType = find("#question-type");
const songInput = find("#song-file");
const songPlayer = find("#song-player");
const modelStatus = find("#model-status");
const recordStatus = find("#record-status");
const transferStatus = find("#transfer-status");
const transferReady = find("#transfer-ready");
const reflection = find("#reflection");
const takes = [1, 2].map(number => ({
  button: find("#record-" + number),
  audio: find("#take-" + number),
  label: number === 1 ? "첫 녹음" : "두 번째 녹음",
  url: "",
}));

const sounds = {
  "xi-level": {
    pinyin: "xī", hanzi: "西",
    feedback: "x는 혀 앞쪽을 입천장 가까이에 두고 내는 소리예요.",
  },
  "zhi-level": {
    pinyin: "zhī", hanzi: "知",
    feedback: "zh는 혀끝을 살짝 들어 뒤쪽으로 향하게 해서 내는 소리예요.",
  },
  "xi-rising": { pinyin: "xí", hanzi: "习", feedback: "2성은 중간 높이에서 위로 올라가요." },
  "xi-falling": { pinyin: "xì", hanzi: "细", feedback: "4성은 높은 곳에서 아래로 떨어져요." },
};

let questions = [];
let quizIndex = 0;
let quizScore = 0;
let quizHeard = false;
let answered = false;
let clip = null;
let songUrl = "";
let capture = null;

function shuffle(items) {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function setRecordStatus(message, error = false) {
  recordStatus.textContent = message;
  recordStatus.toggleAttribute("data-error", error);
}

function updateControls() {
  const busy = Boolean(capture);
  const finished = quizIndex === questions.length;
  listen.disabled = busy || finished;
  listen.querySelector("[data-label]").textContent = clip?.kind === "quiz"
    ? "듣기 정지"
    : quizHeard ? "소리 다시 듣기" : "소리 듣기";
  quizOptions.forEach(button => {
    button.disabled = busy || finished || !quizHeard || answered;
  });
  reset.disabled = busy;
  next.disabled = busy;
  transferReady.disabled = busy;
  for (const button of clipButtons) {
    button.disabled = busy;
    const playing = clip?.button === button;
    const label = button.querySelector("[data-label]");
    label.textContent = playing ? "듣기 정지" : button.dataset.originalLabel;
    if (button.dataset.originalAria) {
      button.setAttribute("aria-label", playing ? "듣기 정지" : button.dataset.originalAria);
    }
    button.toggleAttribute("data-heard", heard.has(button.dataset.clip));
  }

  takes.forEach((take, index) => {
    const isActive = capture?.index === index;
    const label = isActive
      ? { opening: "마이크 연결 중", recording: "녹음 끝내기", finishing: "녹음 확인 중" }[capture.phase]
      : take.label + (take.url ? " 다시 하기" : " 시작");
    take.button.textContent = label;
    take.button.toggleAttribute("data-recording", isActive && capture.phase === "recording");
    take.button.disabled = isActive
      ? capture.phase !== "recording"
      : busy || heard.size < modelKeys.length || (index > 0 && !takes[0].url);
  });
  reflection.disabled = !takes[0].url;
}

function showQuestion() {
  const item = questions[quizIndex];
  quizHeard = false;
  answered = false;
  progress.value = quizIndex;
  next.hidden = true;
  delete quizFeedback.dataset.kind;
  if (!item) {
    count.textContent = "완료";
    questionType.textContent = "듣기 연습 완료";
    quizFeedback.textContent = "4문제 중 " + quizScore + "개를 맞혔어요. 모범 발음을 들으며 다음 단계로 가요.";
    updateControls();
    reset.focus();
    return;
  }
  count.textContent = (quizIndex + 1) + " / " + questions.length;
  questionType.textContent = item.prompt;
  quizFeedback.textContent = "소리를 들은 뒤 병음을 골라 보세요.";
  quizOptions.forEach((button, index) => {
    const key = item.options[index];
    button.dataset.answer = key;
    delete button.dataset.result;
    button.querySelector(".pinyin").textContent = sounds[key].pinyin;
    button.querySelector(".hanzi").textContent = sounds[key].hanzi;
  });
  updateControls();
}

function startQuiz() {
  stopClip();
  const pairs = [
    { keys: ["xi-level", "zhi-level"], prompt: "첫소리 듣기 · x / zh" },
    { keys: ["xi-rising", "xi-falling"], prompt: "성조 듣기 · 2성 / 4성" },
  ];
  questions = pairs.flatMap(({ keys, prompt }) =>
    shuffle(keys).map(answer => ({ answer, prompt, options: shuffle(keys) }))
  );
  quizIndex = 0;
  quizScore = 0;
  showQuestion();
}

function chooseAnswer(button) {
  if (!quizHeard || answered || capture) return;
  answered = true;
  const expected = questions[quizIndex].answer;
  const correct = button.dataset.answer === expected;
  const sound = sounds[expected];
  if (correct) quizScore += 1;
  for (const option of quizOptions) {
    if (option.dataset.answer === expected) option.dataset.result = "right";
    else if (option === button) option.dataset.result = "wrong";
  }
  quizFeedback.dataset.kind = correct ? "correct" : "error";
  const title = document.createElement("strong");
  title.textContent = (correct ? "맞았어요. " : "다시 들어 보세요. ") + sound.pinyin + " (" + sound.hanzi + ")";
  quizFeedback.replaceChildren(title, document.createTextNode(sound.feedback));
  progress.value = quizIndex + 1;
  next.hidden = false;
  next.textContent = quizIndex === questions.length - 1 ? "결과 보기" : "다음 문제";
  updateControls();
  next.focus();
}

function stopClip() {
  clip = null;
  clips.pause();
  updateControls();
}

function pauseOtherAudio(except) {
  window.dispatchEvent(new Event("healing:verse-stop"));
  if (songPlayer !== except) songPlayer.pause();
  for (const take of takes) {
    if (take.audio !== except) take.audio.pause();
  }
}

window.addEventListener("healing:verse-play", event => {
  if (capture) {
    event.preventDefault();
    return;
  }
  stopClip();
  pauseOtherAudio();
});

async function playClip(key, kind, button) {
  if (capture) return;
  if (clip?.button === button) {
    stopClip();
    return;
  }
  stopClip();
  pauseOtherAudio();
  const request = { key, kind, button, round: quizIndex };
  clip = request;
  const speed = kind === "quiz" ? 1 : Number(find('input[name="pace"]:checked')?.value || 1);
  clips.src = "audio/" + key + ".mp3";
  clips.defaultPlaybackRate = speed;
  clips.playbackRate = speed;
  clips.preservesPitch = true;
  if (kind === "model") modelStatus.textContent = "";
  if (kind === "transfer") transferStatus.textContent = "";
  updateControls();
  try {
    await clips.play();
  } catch {
    if (clip !== request) return;
    const message = "소리를 재생하지 못했어요. 스피커를 확인하고 다시 눌러 보세요.";
    if (kind === "quiz") quizFeedback.textContent = message;
    else if (kind === "transfer") transferStatus.textContent = message;
    else modelStatus.textContent = message;
    stopClip();
  }
}

clips.addEventListener("ended", () => {
  if (clip?.kind === "quiz" && clip.round === quizIndex && !answered) {
    quizHeard = true;
    quizFeedback.textContent = "방금 들은 소리를 골라 보세요.";
  } else if (clip?.kind === "model") {
    const alreadyReady = heard.size === modelKeys.length;
    const keys = clip.key === "model" ? modelKeys : [clip.key];
    keys.forEach(key => heard.add(key));
    if (!alreadyReady && heard.size === modelKeys.length) {
      setRecordStatus("두 문장을 모두 들었어요. 첫 녹음을 시작해 보세요.");
    }
  }
  stopClip();
});

function closeStream(state) {
  clearTimeout(state.timer);
  state.stream?.getTracks().forEach(track => track.stop());
}

function finishRecording(state) {
  closeStream(state);
  if (capture !== state) return;
  capture = null;
  const sample = new Blob(state.chunks, { type: state.recorder.mimeType || state.chunks[0]?.type || "audio/webm" });
  const take = takes[state.index];
  if (sample.size > 0) {
    if (take.url) URL.revokeObjectURL(take.url);
    take.url = URL.createObjectURL(sample);
    take.audio.src = take.url;
    take.audio.hidden = false;
    setRecordStatus(state.index === 0
      ? "첫 녹음을 듣고 고칠 부분을 하나 골라 보세요."
      : "두 녹음을 번갈아 듣고 달라진 부분을 확인해요.");
  } else {
    setRecordStatus("녹음이 비어 있어요. 마이크를 확인하고 다시 읽어 주세요.", true);
  }
  updateControls();
}

function stopRecording(state) {
  if (capture !== state || state.phase !== "recording") return;
  clearTimeout(state.timer);
  state.phase = "finishing";
  updateControls();
  if (state.recorder.state !== "inactive") state.recorder.stop();
}

async function recordTake(index) {
  if (capture) {
    if (capture.index === index) stopRecording(capture);
    return;
  }
  if (heard.size < modelKeys.length || (index > 0 && !takes[0].url)) return;
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder) {
    setRecordStatus("Chrome 또는 Edge에서 열고 마이크를 연결해 보세요.", true);
    return;
  }
  stopClip();
  pauseOtherAudio();
  const state = { index, phase: "opening", chunks: [] };
  capture = state;
  setRecordStatus("마이크 사용을 허용해 주세요.");
  updateControls();
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (capture !== state) {
      closeStream(state);
      return;
    }
    state.recorder = new MediaRecorder(state.stream);
    state.recorder.addEventListener("dataavailable", event => {
      if (event.data.size > 0) state.chunks.push(event.data);
    });
    state.recorder.addEventListener("stop", () => finishRecording(state), { once: true });
    state.recorder.addEventListener("error", () => {
      closeStream(state);
      if (capture !== state) return;
      capture = null;
      updateControls();
      setRecordStatus("마이크가 끊겼어요. 다시 연결한 뒤 녹음해 주세요.", true);
    }, { once: true });
    state.recorder.start();
    state.phase = "recording";
    state.timer = setTimeout(() => stopRecording(state), 35000);
    setRecordStatus("녹음 중이에요. 두 문장을 읽고 ‘녹음 끝내기’를 누르세요.");
  } catch (error) {
    closeStream(state);
    if (capture !== state) return;
    capture = null;
    setRecordStatus(error.name === "NotAllowedError"
      ? "주소창의 사이트 권한에서 마이크를 허용해 주세요."
      : "마이크를 열 수 없어요. PC에 마이크가 연결됐는지 확인해 주세요.", true);
  }
  updateControls();
}

function managePlayback(audio) {
  audio.addEventListener("play", () => {
    if (capture) {
      audio.pause();
      return;
    }
    stopClip();
    pauseOtherAudio(audio);
  });
}

clipButtons.forEach(button => {
  button.dataset.originalLabel = button.querySelector("[data-label]").textContent;
  button.dataset.originalAria = button.getAttribute("aria-label") || "";
  button.addEventListener("click", () => {
    const key = button.dataset.clip;
    playClip(key, key === "transfer" ? "transfer" : "model", button);
  });
});
listen.addEventListener("click", () => {
  if (questions[quizIndex]) playClip(questions[quizIndex].answer, "quiz", listen);
});
document.querySelectorAll('input[name="pace"]').forEach(input => {
  input.addEventListener("change", () => {
    if (clip && clip.kind !== "quiz") {
      clips.playbackRate = Number(input.value);
      clips.defaultPlaybackRate = Number(input.value);
    }
  });
});
quizOptions.forEach(button => button.addEventListener("click", () => chooseAnswer(button)));
next.addEventListener("click", () => {
  stopClip();
  quizIndex += 1;
  showQuestion();
  if (quizIndex < questions.length) listen.focus();
});
reset.addEventListener("click", () => {
  startQuiz();
  listen.focus();
});
takes.forEach((take, index) => {
  take.button.addEventListener("click", () => recordTake(index));
  managePlayback(take.audio);
});
transferReady.addEventListener("click", () => {
  const review = find("#transfer-review");
  transferReady.hidden = true;
  review.hidden = false;
  review.querySelector("button").focus();
});
songInput.addEventListener("change", () => {
  songPlayer.pause();
  if (songUrl) URL.revokeObjectURL(songUrl);
  const file = songInput.files[0];
  songUrl = file ? URL.createObjectURL(file) : "";
  if (songUrl) songPlayer.src = songUrl;
  else songPlayer.removeAttribute("src");
  songPlayer.hidden = !songUrl;
});
managePlayback(songPlayer);
window.addEventListener("pagehide", () => {
  stopClip();
  pauseOtherAudio();
  if (capture) {
    const state = capture;
    capture = null;
    if (state.recorder?.state === "recording") state.recorder.stop();
    closeStream(state);
  }
  if (songUrl) {
    URL.revokeObjectURL(songUrl);
    songUrl = "";
    songInput.value = "";
    songPlayer.removeAttribute("src");
    songPlayer.hidden = true;
  }
  const hadRecordings = takes.some(take => take.url);
  for (const take of takes) {
    if (!take.url) continue;
    URL.revokeObjectURL(take.url);
    take.url = "";
    take.audio.removeAttribute("src");
    take.audio.hidden = true;
  }
  if (hadRecordings) setRecordStatus("이 탭에 돌아왔어요. 필요하면 다시 녹음해 보세요.");
  updateControls();
});
startQuiz();
