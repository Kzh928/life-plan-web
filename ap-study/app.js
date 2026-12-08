"use strict";

const storageKey = "ap-daily-study-v1";
const main = document.getElementById("main");
const notice = document.getElementById("notice");
const byId = new Map(bank.map(question => [question.id, question]));
const letters = ["ア", "イ", "ウ", "エ"];
const passTarget = 0.8;
const examDuration = 150 * 60 * 1000;
const examDefaults = { a: "2027-02-13", b: "2027-03-13" };
const examWindows = { a: ["2027-02-06", "2027-02-19"], b: ["2027-03-03", "2027-03-15"] };
const byCase = new Map(cases.map(item => [item.id, item]));
const byUnit = new Map(course.map(unit => [unit.id, unit]));
const unitQuestions = Object.groupBy(bank.filter(item => !item.applied), item => item.unit);

let storageAvailable = true;
let data = {
  attempts: [], notes: {}, lessons: {}, caseWork: {}, results: [],
  official: {}, dates: { ...examDefaults }, training: null, mock: null
};
try {
  const previous = JSON.parse(localStorage.getItem(storageKey));
  if (previous && typeof previous === "object") {
    const { plans: oldDailyPlans, ...saved } = previous;
    data = { ...data, ...saved };
  }
} catch {
  storageAvailable = false;
}

let page = "home";
let detail = null;
let result = null;
let noticeTimer;

function mastered(unit) {
  const best = data.lessons[unit.id]?.best ?? 0;
  return best >= Math.ceil(unitQuestions[unit.id].length * passTarget);
}

function reviewedCase(id) {
  const work = data.caseWork[id];
  return work?.graded && byCase.get(id).parts.every((_, index) => work.marks[index]);
}

function nextLesson() {
  return course.find(unit => !mastered(unit));
}

function nextCase() {
  return cases.find(item => !reviewedCase(item.id));
}

function remainingDays(value) {
  return (Date.parse(value) - Date.parse(day())) / 86400000;
}

function navigate(nextPage, nextDetail = null) {
  if (nextPage === "quiz" && !data.training) nextPage = "course";
  if (nextPage === "exam" && !data.mock) nextPage = "mock";
  page = nextPage;
  detail = nextDetail;
  result = null;
  render();
}

function render(keepScroll = false) {
  const route = (page === "unit" || page === "quiz") ? "course" : page === "case" ? "cases" : (page === "exam" ? "mock" : page === "notes" ? "review" : page);
  for (const button of document.querySelectorAll("nav button")) {
    if (button.dataset.page === route) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  const due = dueQuestions(day());
  document.getElementById("due-badge").textContent = due.length || "";
  const pages = {
    home: renderHome, course: renderCourse, unit: () => renderUnit(byUnit.get(detail)),
    quiz: renderQuiz, cases: renderCases, case: () => renderCase(byCase.get(detail)),
    mock: renderMock, exam: renderExam, review: () => renderReview(due), notes: renderNotes
  };
  main.innerHTML = (result ? renderResult(result) : pages[page]()) +
    (storageAvailable ? "" : '<p class="panel meta" role="status">ブラウザに学習記録を保存できません。</p>');
  if (!keepScroll) window.scrollTo(0, 0);
  updateClock();
}

function recordAttempt(id, correct) {
  data.attempts.push({ id, correct, day: day(), at: Date.now(), due: correct ? null : day(1) });
}

function startTraining(unitId, dueOnly = false, applied = false) {
  const ids = applied ? bank.filter(item => item.applied).map(item => item.id)
    : unitId ? unitQuestions[unitId].map(item => item.id) : dueOnly ? dueQuestions(day())
    : Array.from(latestAttempts().values()).filter(item => !item.correct && byId.has(item.id)).map(item => item.id);
  if (!ids.length) return;
  data.training = { unitId, applied, ids, cursor: 0, selected: null, checked: false, answers: {}, choices: shuffledOptions(ids) };
  save();
  navigate("quiz");
}

function shuffledOptions(ids) {
  return Object.fromEntries(ids.map(id => [id, shuffle(byId.get(id).choices)]));
}

function finishTraining() {
  const session = data.training;
  const score = Object.values(session.answers).filter(Boolean).length;
  if (session.unitId) {
    const prior = data.lessons[session.unitId]?.best ?? 0;
    data.lessons[session.unitId] = { best: Math.max(score, prior), last: score, total: session.ids.length };
  }
  const questions = session.ids.filter(id => !session.answers[id]).map(id => ({
    question: byId.get(id), options: session.choices[id], answer: session.picks?.[id]
  }));
  data.training = null;
  save();
  result = { kind: "training", title: session.unitId ? byUnit.get(session.unitId).title : session.applied ? "科目A 応用演習の結果" : "復習の結果", unitId: session.unitId, applied: session.applied, score, total: session.ids.length, questions };
  render();
}

function startExam(kind, round = 0) {
  if (data.mock) return navigate("exam");
  if (kind === "a") {
    const quotas = { T: 50, M: 10, S: 20 };
    const ids = Object.entries(quotas).flatMap(([area, count]) =>
      shuffle(bank.filter(item => item.area === area)).slice(0, count).map(item => item.id));
    data.mock = { kind, ids, choices: shuffledOptions(ids), answers: {}, cursor: 0, end: Date.now() + examDuration };
  } else {
    const ids = Object.keys(caseUnits).map(track => cases.filter(item => item.track === track)[round].id);
    data.mock = { kind, ids, drafts: {}, marks: {}, end: Date.now() + examDuration };
  }
  save();
  navigate("exam");
}

function updateClock() {
  const timer = document.getElementById("exam-clock");
  if (!timer || !data.mock?.end || data.mock.revealed) return;
  const seconds = Math.max(0, Math.ceil((data.mock.end - Date.now()) / 1000));
  timer.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  if (!seconds) finishExam();
}

function finishExam() {
  const run = data.mock;
  if (!run || run.revealed) return;
  if (run.kind === "b") {
    run.revealed = true;
    save();
    render();
    return;
  }

  const questions = run.ids.map(id => {
    const question = byId.get(id);
    const answer = run.answers[id];
    return { question, answer, options: run.choices[id], correct: answer === question.correct };
  });
  for (const item of questions) recordAttempt(item.question.id, item.correct);
  const score = questions.filter(item => item.correct).length;
  const summary = { kind: "a", score, total: questions.length, day: day() };
  data.results.push(summary);
  data.mock = null;
  save();
  result = { ...summary, title: "科目A 模試結果", questions: questions.filter(item => !item.correct) };
  render();
}

function finishWrittenExam() {
  const run = data.mock;
  if (!run?.revealed) return;
  const total = run.ids.reduce((sum, id) => sum + byCase.get(id).parts.length, 0);
  const score = Object.values(run.marks).flat().filter(Boolean).length;
  const summary = { kind: "b", score, total, day: day() };
  data.results.push(summary);
  data.mock = null;
  save();
  result = { ...summary, title: "科目B 模試結果" };
  render();
}

function caseWork(id) {
  return data.caseWork[id] ??= { drafts: [], marks: [], revealed: false, graded: false };
}

async function copyQuestion(button) {
  const question = byId.get(Number(button.dataset.copy));
  const form = button.closest("form");
  const memo = form.elements.memo.value.trim();
  const { options, answer } = displayedQuestion(question);
  const optionText = options.map((option, index) => `${letters[index]}　${option}`).join("\n");
  const prompt = `応用情報技術者の勉強中です。初学者向けの具体例と、各選択肢の理由付きで解説してください。\n\n問題：${question.prompt}\n選択肢：\n${optionText}\n正解：${question.correct}${answer ? "\n自分が選んだ答え：" + answer : ""}${memo ? "\n疑問：" + memo : ""}`;
  try {
    await navigator.clipboard.writeText(prompt);
    showNotice("質問文をコピーしました。使いたいチャットに貼り付けられます。");
  } catch {
    let copy = form.querySelector(".manual-copy");
    if (!copy) {
      copy = document.createElement("textarea");
      copy.className = "manual-copy";
      copy.readOnly = true;
      copy.setAttribute("aria-label", "手動コピー用の質問文");
      form.append(copy);
    }
    copy.value = prompt;
    copy.focus();
    copy.select();
    showNotice("表示した質問文をコピーしてください。");
  }
}

document.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;
  const action = button.dataset;
  if (action.page) return navigate(action.page);
  if (action.unit) return navigate("unit", action.unit);
  if (action.case) return navigate("case", Number(action.case));
  if (action.copy) return copyQuestion(button);
  if (action.train !== undefined) return startTraining(action.train || null, action.due === "yes", action.applied === "yes");
  if (action.resumeTraining !== undefined) return navigate("quiz");
  if (action.startExam) return startExam(action.startExam, Number(action.round ?? 0));
  if (action.resumeExam !== undefined) return navigate("exam");
  if (action.finishExam !== undefined) return finishExam();
  if (action.gradeExam !== undefined) return finishWrittenExam();

  const session = data.training;
  const run = data.mock;
  if (page === "quiz" && session && !result) {
    if (action.choice !== undefined && !session.checked) session.selected = Number(action.choice);
    else if (action.check !== undefined && session.selected !== null && !session.checked) {
      const id = session.ids[session.cursor];
      const correct = session.choices[id][session.selected] === byId.get(id).correct;
      session.answers[id] = correct;
      (session.picks ??= {})[id] = session.choices[id][session.selected];
      session.checked = true;
      recordAttempt(id, correct);
    } else if (action.next !== undefined && session.checked) {
      if (session.cursor + 1 === session.ids.length) return finishTraining();
      session.cursor++;
      session.selected = null;
      session.checked = false;
    } else return;
    save();
    render(action.next === undefined);
    if (action.choice !== undefined) main.querySelector(`[data-choice="${action.choice}"]`)?.focus();
    if (action.check !== undefined) main.querySelector(".answer")?.scrollIntoView({ block: "nearest" });
  } else if (page === "exam" && run?.kind === "a" && !result) {
    if (Date.now() >= run.end) return finishExam();
    if (action.choice !== undefined) {
      const id = run.ids[run.cursor];
      run.answers[id] = run.choices[id][Number(action.choice)];
    } else if (action.jump !== undefined) run.cursor = Number(action.jump);
    else return;
    save();
    render(true);
    if (action.choice !== undefined) main.querySelector(`[data-choice="${action.choice}"]`)?.focus();
  } else if (page === "case") {
    const work = caseWork(detail);
    if (action.reveal !== undefined) work.revealed = true;
    else if (action.gradeCase !== undefined) work.graded = true;
    else if (action.retryCase !== undefined) delete data.caseWork[detail];
    else return;
    save();
    render(true);
    if (action.gradeCase !== undefined) main.querySelector("#case-result")?.scrollIntoView({ block: "nearest" });
  }
});

function saveDraft(event) {
  const field = event.target;
  if (!field.matches("[data-written]")) return;
  const id = Number(field.dataset.written);
  const index = Number(field.dataset.part);
  if (page === "case") caseWork(id).drafts[index] = field.value;
  else if (data.mock?.kind === "b" && !data.mock.revealed) (data.mock.drafts[id] ??= [])[index] = field.value;
  else return;
  if (!save()) showNotice("学習記録を保存できませんでした。");
}
document.addEventListener("input", saveDraft);

document.addEventListener("change", event => {
  const field = event.target;
  if (!field.matches("[data-rubric]")) return;
  const id = Number(field.dataset.rubric);
  const index = Number(field.dataset.part);
  if (page === "case") {
    caseWork(id).marks[index] = field.checked;
    caseWork(id).graded = false;
  } else if (data.mock?.kind === "b" && data.mock.revealed) (data.mock.marks[id] ??= [])[index] = field.checked;
  save();
});

document.addEventListener("submit", event => {
  const form = event.target;
  if (!form.matches("form[data-note], form[data-dates], form[data-official]")) return;
  event.preventDefault();
  if (form.matches("[data-dates]")) {
    for (const kind of ["a", "b"]) {
      const value = form.elements[kind].value;
      if (value >= examWindows[kind][0] && value <= examWindows[kind][1]) data.dates[kind] = value;
    }
  } else if (form.matches("[data-official]")) {
    const key = form.elements.edition.value + "-" + form.elements.kind.value;
    const score = form.elements.score.valueAsNumber;
    if (!Number.isInteger(score) || score < 0 || score > 100) return;
    const prior = data.official[key];
    if (prior && Number.isFinite(prior.firstScore)) {
      data.official[key] = { ...prior, score, day: day() };
    } else {
      data.official[key] = { score, firstScore: form.elements.first.checked ? score : null, day: day() };
    }
  } else {
    const message = form.elements.memo.value.trim();
    const id = Number(form.dataset.note);
    if (message) data.notes[id] = { text: message, at: Date.now() };
    else delete data.notes[id];
  }
  const persisted = save();
  if (!form.matches("[data-note]") || page === "notes") render(true);
  showNotice(persisted ? "保存しました。" : "学習記録を保存できませんでした。");
});

// Keep answered items in active sessions as shown when they were answered.
function refreshPendingChoices() {
  const session = data.training;
  const run = data.mock?.kind === "a" ? data.mock : null;
  let changed = false;
  for (const work of [session, run]) {
    if (!work) continue;
    for (const id of work.ids) {
      if (Object.hasOwn(work.answers, id)) continue;
      const latest = byId.get(id).choices;
      const prior = work.choices[id];
      if (prior.every(option => latest.includes(option))) continue;
      work.choices[id] = shuffle(latest);
      if (work === session && work.ids[work.cursor] === id) work.selected = null;
      changed = true;
    }
  }
  if (changed) save();
}

function displayedQuestion(question) {
  const work = data.training;
  if (page === "quiz" && work?.ids[work.cursor] === question.id) {
    const options = work.choices[question.id];
    return { options, answer: options[work.selected] };
  }
  return result?.questions?.find(item => item.question.id === question.id) ?? { options: question.choices };
}

refreshPendingChoices();
let renderedDay = day();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  if (renderedDay !== day()) {
    renderedDay = day();
    render(true);
  } else updateClock();
});
setInterval(updateClock, 1000);
render();
