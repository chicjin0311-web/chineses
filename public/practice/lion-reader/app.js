"use strict";

const pages = [
  {
    key: "door",
    pinyin: "Mén wài yǒu shénme?",
    hanzi: "门外有什么？",
    meaning: "문 밖에 뭐가 있어요?",
    alt: "교실 한쪽에 닫힌 초록색 문이 있어요.",
  },
  {
    key: "lion",
    pinyin: "Mén wài yǒu shīzi.",
    hanzi: "门外有狮子。",
    meaning: "문 밖에 사자가 있어요.",
    alt: "열린 문 밖에 갈기가 있는 사자가 서 있어요.",
  },
  {
    key: "bag",
    pinyin: "Mén wài yǒu shūbāo.",
    hanzi: "门外有书包。",
    meaning: "문 밖에 책가방이 있어요.",
    alt: "열린 교실 문 밖 복도에 책가방이 놓여 있어요.",
  },
  {
    key: "tree",
    pinyin: "Mén wài yǒu shù.",
    hanzi: "门外有树。",
    meaning: "문 밖에 나무가 있어요.",
    alt: "열린 문 너머 마당에 잎이 무성한 나무가 보여요.",
  },
  {
    key: "still",
    illustration: "lion",
    heading: "이어 읽기 · 《문 밖에 여전히 사자가 있다》",
    pinyin: "Jíshǐ bù chūmén,\nmén wài háishi yǒu shīzi.",
    hanzi: "即使不出门，\n门外还是有狮子。",
    meaning: "문 밖으로 나가지 않더라도, 문 밖에는 여전히 사자가 있어요.",
    alt: "교실 안에서 열린 문 너머로 사자가 보여요.",
  },
];

const find = id => document.getElementById(id);
const illustration = find("illustration");
const pinyin = find("pinyin");
const hanzi = find("hanzi");
const meaning = find("meaning");
const heading = find("page-heading");
const leaf = find("leaf");
const previous = find("previous");
const next = find("next");
const position = find("position");
const play = find("play");
const playLabel = find("play-label");
const feedback = find("feedback");
const player = new Audio();

let index = 0;
let rate = 1;
let playbackRequest = 0;
player.preload = "none";
player.preservesPitch = true;

function setPlaying(playing) {
  play.setAttribute("aria-pressed", String(playing));
  playLabel.textContent = playing ? "발음 듣기 정지" : "모범 발음 듣기";
}

function stopPlayback() {
  playbackRequest += 1;
  player.pause();
  setPlaying(false);
}

function showPage(newIndex) {
  if (newIndex < 0 || newIndex >= pages.length) return;
  stopPlayback();
  index = newIndex;
  feedback.textContent = "";

  const page = pages[index];
  illustration.src = "illustrations/" + (page.illustration ?? page.key) + ".webp";
  illustration.alt = page.alt;
  heading.textContent = page.heading ?? "";
  heading.hidden = !page.heading;
  leaf.classList.toggle("long-read", Boolean(page.heading));
  pinyin.textContent = page.pinyin;
  hanzi.textContent = page.hanzi;
  meaning.textContent = page.meaning;
  previous.disabled = index === 0;
  next.disabled = index === pages.length - 1;
  position.textContent = pages.length + "쪽 중 " + (index + 1) + "쪽";
  player.src = "audio/" + page.key + ".mp3";
}

async function togglePlayback() {
  if (!player.paused) {
    stopPlayback();
    return;
  }
  feedback.textContent = "";
  const request = ++playbackRequest;
  player.currentTime = 0;
  player.defaultPlaybackRate = rate;
  player.playbackRate = rate;
  try {
    await player.play();
    if (request === playbackRequest) setPlaying(!player.paused);
  } catch {
    if (request !== playbackRequest) return;
    setPlaying(false);
    feedback.textContent = "발음을 재생하지 못했어요. 소리와 연결 상태를 확인하고 다시 눌러 주세요.";
  }
}

play.addEventListener("click", togglePlayback);
player.addEventListener("ended", () => setPlaying(false));
previous.addEventListener("click", () => showPage(index - 1));
next.addEventListener("click", () => showPage(index + 1));
document.querySelectorAll('input[name="pace"]').forEach(input => {
  input.addEventListener("change", () => {
    rate = Number(input.value);
    player.defaultPlaybackRate = rate;
    player.playbackRate = rate;
  });
});
window.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target?.tagName === "INPUT") return;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    showPage(index - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    showPage(index + 1);
  }
});
window.addEventListener("pagehide", stopPlayback);
showPage(0);
