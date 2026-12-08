"use strict";
function day(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, "0")).join("-");
}

function shortDate(date) {
  const [year, month, number] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric", weekday: "short" })
    .format(new Date(year, month - 1, number));
}

function escapeText(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function showNotice(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 4000);
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    storageAvailable = true;
    return true;
  } catch {
    storageAvailable = false;
    return false;
  }
}

function latestAttempts() {
  return new Map(data.attempts.map(attempt => [attempt.id, attempt]));
}

function dueQuestions(today) {
  return Array.from(latestAttempts().values())
    .filter(attempt => !attempt.correct && attempt.due <= today && byId.has(attempt.id))
    .sort((a, b) => a.due.localeCompare(b.due)).map(attempt => attempt.id);
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function streak(today) {
  const days = new Set(data.attempts.map(attempt => attempt.day));
  let offset = days.has(today) ? 0 : -1;
  let count = 0;
  while (days.has(day(offset))) {
    count++;
    offset--;
  }
  return count;
}

function meter(value, max, label) {
  return `<progress class="progress" value="${value}" max="${max}" aria-label="${label}"></progress>`;
}
function percent(part, total) {
  return total ? Math.round(100 * part / total) + "%" : "—";
}

function noteForm(question, label) {
  return `<details><summary>${label}</summary><form data-note="${question.id}">
    <label for="memo-${question.id}">どこが分からなかった？</label>
    <textarea id="memo-${question.id}" name="memo" maxlength="3000" placeholder="例：どうしてこの選択肢は違う？">${escapeText(data.notes[question.id]?.text)}</textarea>
    <div class="row"><button type="submit">メモを保存</button>
    <button type="button" data-copy="${question.id}">問題と疑問をコピー</button>
    <a class="button" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPTを開く</a></div>
    <p class="meta">質問文は使いたいAIチャットにも貼り付けられます。メモはこのブラウザに保存します。</p>
    </form></details>`;
}

function renderNotes() {
  const notes = Object.entries(data.notes).sort((a, b) => b[1].at - a[1].at)
    .map(([id, note]) => [byId.get(Number(id)), note]).filter(([question]) => question);
  return `<h1>質問メモ</h1><p class="muted">演習中に保存した疑問を見返せます。</p>
    ${notes.length ? notes.map(([question, note]) => `<article class="panel">
      <p class="meta">${question.topic}</p><h2>${question.term}</h2>
      <p>${question.prompt}</p><p class="note-text">${escapeText(note.text)}</p>
      ${noteForm(question, "メモを編集・質問する")}</article>`).join("")
      : '<section class="panel">まだメモはありません。解説画面の「質問する・メモを残す」から保存できます。</section>'}`;
}

