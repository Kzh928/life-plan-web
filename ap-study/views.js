"use strict";

const officialEditions = {
  "25f": { title: "2025年度 秋期", url: "https://www.ipa.go.jp/shiken/mondai-kaiotu/2025r07.html" },
  "25s": { title: "2025年度 春期", url: "https://www.ipa.go.jp/shiken/mondai-kaiotu/2025r07.html" },
  "24f": { title: "2024年度 秋期", url: "https://www.ipa.go.jp/shiken/mondai-kaiotu/2024r06.html" }
};

function dateStatus(value) {
  const remaining = remainingDays(value);
  return `${shortDate(value)}・${remaining > 0 ? `あと${remaining}日` : remaining === 0 ? "今日" : "受験日経過"}`;
}

function officialPassed(kind) {
  return Object.keys(officialEditions).filter(id => (data.official[`${id}-${kind}`]?.firstScore ?? -1) >= (kind === "a" ? 80 : 75)).length;
}

function renderHome() {
  const lesson = nextLesson();
  const written = nextCase();
  const due = dueQuestions(day());
  const doneA = course.length - course.filter(unit => !mastered(unit)).length;
  const doneB = cases.length - cases.filter(item => !reviewedCase(item.id)).length;
  const focusB = remainingDays(data.dates.a) < 0 || !lesson;
  const text = focusB
    ? written ? "状況を読んで、自分で答案を書きます。" : "通し演習で得点と時間配分を確認します。"
    : "仕組みを読み、例題を見てから確認問題に進みます。";
  const recommended = focusB
    ? written ? `<button class="primary wide" data-case="${written.id}">科目Bの記述を練習</button>` : '<button class="primary wide" data-page="mock">模試・本番準備へ</button>'
    : `<button class="primary wide" data-unit="${lesson.id}">${doneA ? "次の単元を学ぶ" : "この単元から始める"}</button>`;
  return `<section class="hero">
    <p class="date">次にやること</p>
    <h1>${focusB ? written?.title ?? "本番形式で確認" : lesson.title}</h1>
    <p>${text}</p>
    <div class="hero-action">${data.training ? '<button class="primary wide" data-resume-training>中断した演習の続きから</button>' : recommended}</div>
    </section>
    <div class="dashboard">
      <section class="panel"><div class="row between"><h2>科目Aの基礎</h2><strong>${doneA}/${course.length}単元</strong></div>
      ${meter(doneA, course.length, "科目Aの習得単元")}
      <p class="muted">単元ごとの確認問題で8割以上を目指します。</p><button data-page="course">単元一覧</button></section>
      <section class="panel"><div class="row between"><h2>科目Bの記述</h2><strong>${doneB}/${cases.length}題</strong></div>
      ${meter(doneB, cases.length, "科目Bの確認済み演習")}
      <p class="muted">初期から必須の情報セキュリティを練習します。</p><button data-page="cases">記述の練習</button></section>
    </div>
    ${due.length ? `<section class="panel row between"><div><h2>復習待ち ${due.length} 問</h2><p class="meta">前日までに間違えた問題</p></div><button data-train="" data-due="yes">復習する</button></section>` : ""}
    <section class="panel"><h2>本番までの道筋</h2>
      <ol class="roadmap">
      <li><b>基礎を固める</b><span>科目Aを単元順に進めつつ、科目Bは短い記述の例から。</span></li>
      <li><b>科目Aの受験前</b><span>応用演習で計算・条件判断を練習し、80問で通し練習。初見のIPA過去問で8割以上を3回が目標。</span></li>
      <li><b>科目Bの受験前</b><span>必須1題＋選択4題を時間内に。初見のIPA過去問で自己採点75点以上を3回が目標。</span></li></ol>
      <div class="row"><button data-page="course">科目Aの応用演習</button><button data-page="mock">模試と過去問の記録</button><button data-page="notes">質問メモ</button></div>
    </section>
    <section class="panel"><h2>受験予定</h2><p>申込開始 <strong>1月27日（水）</strong></p>
      <p>科目A <strong>${dateStatus(data.dates.a)}</strong><br>科目B <strong>${dateStatus(data.dates.b)}</strong></p>
      <details><summary>受験予定日を変更</summary><form class="form-grid" data-dates>
      <label>科目A<input type="date" required name="a" value="${data.dates.a}" min="${examWindows.a[0]}" max="${examWindows.a[1]}"></label>
      <label>科目B<input type="date" required name="b" value="${data.dates.b}" min="${examWindows.b[0]}" max="${examWindows.b[1]}"></label>
      <button type="submit">予定日を保存</button></form></details>
      <a href="https://www.ipa.go.jp/shiken/2026/ap_koudo_sc_kikan.html" target="_blank" rel="noopener noreferrer">IPAの試験日程</a>
    </section>`;
}

function renderCourse() {
  const applied = bank.filter(question => question.applied);
  const latest = latestAttempts();
  const correct = applied.filter(question => latest.get(question.id)?.correct).length;
  return `<h1>科目Aの学習</h1>
    <p class="muted">16単元。解説と具体例を読み、確認問題で理解を確かめます。</p>
    ${data.training?.unitId ? '<section class="panel"><button class="primary" data-resume-training>中断した確認問題を再開</button></section>' : ""}
    <section class="panel"><div class="row between"><h2>応用演習</h2><span class="meta">直近の正解 ${correct}/${applied.length}問</span></div>
      <p>短い事例から、計算や条件の違いを見て判断する練習。</p>
      ${data.training?.applied ? '<button class="primary" data-resume-training>応用演習を再開</button>' : '<button class="primary" data-train="" data-applied="yes">応用問題を解く</button>'}
      <p class="meta">本番の得点目安は「模試」の初見IPA過去問で確かめます。</p></section>
    <div class="listing">${course.map(unit => {
      const status = data.lessons[unit.id];
      return `<button class="list-item" data-unit="${unit.id}"><span><span class="meta">${areas[unit.area]}</span><strong>${unit.title}</strong></span>
        <span class="chip ${mastered(unit) ? "success" : ""}">${mastered(unit) ? "習得" : status ? `${status.best}/${status.total}問` : "未着手"}</span></button>`;
    }).join("")}</div>`;
}

function renderUnit(unit) {
  const count = unitQuestions[unit.id].length;
  const hasSession = data.training?.unitId === unit.id;
  return `<button data-page="course">単元一覧に戻る</button>
    <article class="panel lesson"><p class="meta">${areas[unit.area]} ・ 科目A</p><h1>${unit.title}</h1>
      <section><h2>仕組みをつかむ</h2><p>${unit.basic}</p></section>
      <section><h2>試験で使う考え方</h2><p>${unit.terms}</p></section>
      <section class="example"><h2>具体例</h2><p>${unit.example}</p></section>
      <p class="meta">確認問題 ${count}問・習得の目安 ${Math.ceil(count * passTarget)}問正解</p>
      ${hasSession ? '<button class="primary wide" data-resume-training>確認問題を再開</button>' : `<button class="primary wide" data-train="${unit.id}">確認問題を解く</button>`}
    </article>`;
}

function choicesHtml(options, selected, correct = null) {
  return `<div class="choices" role="group" aria-label="選択肢">${options.map((option, index) => {
    const picked = index === selected;
    const color = correct !== null ? option === correct ? "good" : picked ? "bad" : "" : picked ? "selected" : "";
    return `<button type="button" class="choice ${color}" data-choice="${index}" aria-pressed="${picked}" ${correct === null ? "" : "disabled"}><span class="letter">${letters[index]}</span>${option}</button>`;
  }).join("")}</div>`;
}

function choiceExplanation(question, options, answer) {
  const sameOptions = options.every(option => Object.hasOwn(question.choiceReasons, option));
  const ordered = sameOptions ? options : question.choices;
  return `<section class="choice-explanations" aria-label="選択肢ごとの解説">
    <h3>選択肢ごとの解説</h3>
    ${sameOptions ? "" : '<p class="meta">更新後の選択肢と解説を表示しています。</p>'}
    <ul>${ordered.map((option, index) => `<li class="${option === question.correct ? "correct-reason" : ""}">
      <b>${sameOptions ? letters[index] + "　" : ""}${escapeText(option)}</b>
      <div class="meta">${option === question.correct ? "正解" : "不正解"}${option === answer ? " ・ あなたの回答" : ""}</div>
      <p>${escapeText(question.choiceReasons[option])}</p>
    </li>`).join("")}</ul></section>`;
}

function renderQuiz() {
  const work = data.training;
  const id = work.ids[work.cursor];
  const question = byId.get(id);
  const parent = work.unitId ? `data-unit="${work.unitId}"` : `data-page="${work.applied ? "course" : "review"}"`;
  const options = work.choices[id];
  const label = work.unitId ? byUnit.get(work.unitId).title : work.applied ? "科目A 応用演習" : "復習";
  return `<button ${parent}>いったん戻る</button><article class="panel">
    <p class="meta">${label} ・ ${work.cursor + 1}/${work.ids.length}問</p>
    <h1 class="quiz-title">${question.prompt}</h1>
    ${choicesHtml(work.choices[id], work.selected, work.checked ? question.correct : null)}
    ${work.checked ? `<div class="answer"><h2>${work.answers[id] ? "正解" : "不正解"} ・ ${question.correct}</h2>
    ${work.answers[id] ? "" : '<p class="meta">翌日の復習に追加しました。</p>'}</div>
    ${choiceExplanation(question, options, options[work.selected])}
    <button class="primary wide" data-next>${work.cursor + 1 === work.ids.length ? "結果を見る" : "次の問題"}</button>
    ${noteForm(question, "質問する・メモを残す")}` : `<button class="primary wide" data-check ${work.selected === null ? "disabled" : ""}>答え合わせ</button>`}</article>`;
}

function renderCases() {
  return `<h1>科目Bの学習</h1><section class="panel"><h2>答案の作り方</h2><ol class="roadmap">
    <li><b>設問が聞いているものを確認</b><span>原因・対策・数値など、答えに必要な要素を拾います。</span></li>
    <li><b>状況文の事実を根拠にする</b><span>誰が、何を、どうするかまで具体的に書きます。</span></li>
    <li><b>模範解答と照らして採点</b><span>語句の一致より、必要な内容が入っているかを見ます。</span></li></ol></section>
    ${Object.entries(caseUnits).map(([track, label]) => `<section class="panel"><h2>${label}${track === "sec" ? "（必須）" : ""}</h2>
      <div class="listing">${cases.filter(item => item.track === track).map(item => `<button class="list-item" data-case="${item.id}"><strong>${item.title}</strong>
      <span class="chip ${reviewedCase(item.id) ? "success" : ""}">${reviewedCase(item.id) ? "確認済み" : data.caseWork[item.id] ? "練習中" : "未着手"}</span></button>`).join("")}</div></section>`).join("")}`;
}

function writtenParts(item, drafts, marks, revealed) {
  return item.parts.map((part, index) => `<div class="written-part">
    <label for="case-${item.id}-${index}"><strong>設問${index + 1}</strong> ${part.question}</label>
    ${revealed ? `<p class="written-own"><b>自分の答案</b><br>${escapeText(drafts[index]?.trim() || "未回答")}</p>
      <div class="answer"><b>模範解答</b><p>${part.model}</p><p class="meta">採点の観点　${part.rubric}</p></div>
      <label class="checkbox"><input type="checkbox" data-rubric="${item.id}" data-part="${index}" ${marks[index] ? "checked" : ""} ${drafts[index]?.trim() ? "" : "disabled"}> 答案に必要な要素がそろっている</label>`
      : `<textarea id="case-${item.id}-${index}" data-written="${item.id}" data-part="${index}" maxlength="2000" placeholder="ここに自分の答案を書く">${escapeText(drafts[index])}</textarea>`}
    </div>`).join("");
}

function renderCase(item) {
  const value = data.caseWork[item.id] ?? { drafts: [], marks: [], revealed: false, graded: false };
  const score = value.marks.filter(Boolean).length;
  const next = cases.find(other => other.id > item.id && !reviewedCase(other.id));
  return `<button data-page="cases">記述の一覧に戻る</button><article class="panel lesson">
    <p class="meta">科目B ・ ${caseUnits[item.track]}</p><h1>${item.title}</h1>
    <section class="example"><h2>状況</h2><p>${item.context}</p></section>
    ${writtenParts(item, value.drafts, value.marks, value.revealed)}
    ${value.revealed ? `<div class="row"><button class="primary" data-grade-case>自己採点を保存</button>
      <button data-retry-case>答案をやり直す</button></div>
      ${value.graded ? `<p id="case-result" class="answer">採点結果　${score}/${item.parts.length}設問</p>
      ${score === item.parts.length && next ? `<button data-case="${next.id}">次の記述ケース</button>` : ""}` : ""}`
      : '<button class="primary" data-reveal>模範解答を見て採点する</button>'}
    </article>`;
}

function renderReview(due) {
  const wrong = Array.from(latestAttempts().values()).filter(item => !item.correct).length;
  return `<h1>復習</h1>
    <section class="panel"><h2>復習待ち ${due.length}問</h2><p class="muted">間違えた4択は翌日から出題。正解すると復習待ちから外れます。</p>
    <div class="row"><button class="primary" data-train="" data-due="yes" ${due.length ? "" : "disabled"}>翌日分を復習</button>
    <button data-train="" ${wrong ? "" : "disabled"}>誤答を今すぐ解き直す</button></div>${data.training && !data.training.unitId && !data.training.applied ? '<button data-resume-training>中断した復習を再開</button>' : ""}</section>
    <section class="panel"><h2>学習記録</h2><p>累計 ${data.attempts.length}回答 ／ 連続 ${streak(day())}日</p>
    <button data-page="notes">質問メモを開く</button></section>`;
}

function renderMock() {
  const latest = data.results.slice(-6).reverse();
  const records = Object.entries(data.official);
  return `<h1>模試・過去問</h1>
    ${data.mock ? `<section class="panel"><h2>実施中の科目${data.mock.kind.toUpperCase()}模試</h2><button class="primary" data-resume-exam>${data.mock.revealed ? "採点を続ける" : "模試を再開"}</button></section>` : ""}
    <section class="panel"><h2>科目Aの模試</h2><p>収録問題から80問を選び、150分で実施。まとめて採点し、誤答の解説を確認できます。</p>
    <button class="primary" data-start-exam="a" ${data.mock ? "disabled" : ""}>80問の模試を開始</button></section>
    <section class="panel"><h2>科目Bの通し演習</h2><p>オリジナルの記述5題を150分で解き、採点観点に沿って自己採点します。</p>
    <div class="row">${[0, 1, 2].map(round => `<button data-start-exam="b" data-round="${round}" ${data.mock ? "disabled" : ""}>第${round + 1}セット</button>`).join("")}</div></section>
    <section class="panel"><h2>IPA過去問で本番準備</h2><p>収録の模試で練習したら、初見の公式問題を使って仕上がりを確かめます。</p>
      <div class="metrics two"><div class="metric"><b>${officialPassed("a")} / 3 回</b><span class="meta">A・初見80点以上</span></div>
      <div class="metric"><b>${officialPassed("b")} / 3 回</b><span class="meta">B・初見75点以上</span></div></div>
      <div class="row"><a class="button" href="${officialEditions["25f"].url}" target="_blank" rel="noopener noreferrer">IPA 2025年度</a>
      <a class="button" href="${officialEditions["24f"].url}" target="_blank" rel="noopener noreferrer">IPA 2024年度</a></div>
      <form class="form-grid" data-official>
        <label>試験回<select name="edition">${Object.entries(officialEditions).map(([id, item]) => `<option value="${id}">${item.title}</option>`).join("")}</select></label>
        <label>科目<select name="kind"><option value="a">A（旧 午前）</option><option value="b">B（旧 午後）</option></select></label>
        <label>得点・100点換算<input name="score" type="number" inputmode="numeric" min="0" max="100" required></label>
        <label class="checkbox"><input name="first" type="checkbox" checked> 初めて解いた回</label>
        <button type="submit">過去問の得点を保存</button>
      </form>
      ${records.length ? `<ul class="record-list">${records.map(([key, value]) => {
        const [edition, kind] = key.split("-");
        return `<li>${officialEditions[edition].title} 科目${kind.toUpperCase()}　${value.score}点
          ${value.firstScore === null ? "" : `（初見 ${value.firstScore}点）`}</li>`;
      }).join("")}</ul>` : ""}</section>
    ${latest.length ? `<section class="panel"><h2>アプリ内の模試結果</h2><ul class="record-list">${latest.map(item => `<li>${shortDate(item.day)}　科目${item.kind.toUpperCase()}　${item.score}/${item.total}（${percent(item.score, item.total)}）</li>`).join("")}</ul></section>` : ""}`;
}

function renderExam() {
  const run = data.mock;
  const timer = run.revealed ? "" : '<span class="chip clock">残り <span id="exam-clock">150:00</span></span>';
  if (run.kind === "a") {
    const id = run.ids[run.cursor];
    const question = byId.get(id);
    return `<div class="row between"><button data-page="mock">模試メニューに戻る</button>${timer}</div>
      <section class="panel"><p class="meta">科目A 模試 ・ 回答済み ${Object.keys(run.answers).length}/${run.ids.length}問</p>
      <h1>問${run.cursor + 1}　${question.prompt}</h1>${choicesHtml(run.choices[id], run.choices[id].indexOf(run.answers[id]))}
      <div class="row between"><button data-jump="${run.cursor - 1}" ${run.cursor === 0 ? "disabled" : ""}>前の問題</button>
      <button data-jump="${run.cursor + 1}" ${run.cursor === run.ids.length - 1 ? "disabled" : ""}>次の問題</button></div>
      <details><summary>問題番号から選ぶ</summary><div class="question-grid">${run.ids.map((number, index) => `<button data-jump="${index}" class="${run.answers[number] ? "answered" : ""}" aria-label="問${index + 1} ${run.answers[number] ? "回答済み" : "未回答"}">${index + 1}</button>`).join("")}</div></details>
      <details><summary>提出・採点</summary><p class="meta">未回答は不正解として集計します。</p><button class="primary" data-finish-exam>模試を提出する</button></details></section>`;
  }
  return `<div class="row between"><button data-page="mock">模試メニューに戻る</button>${timer}</div>
    <h1 class="quiz-title">${run.revealed ? "科目B 自己採点" : "科目B 通し演習"}</h1>
    ${run.ids.map((id, index) => {
      const item = byCase.get(id);
      return `<article class="panel"><p class="meta">大問${index + 1} ・ ${caseUnits[item.track]}</p><h2>${item.title}</h2>
        <p>${item.context}</p>${writtenParts(item, run.drafts[id] ?? [], run.marks[id] ?? [], run.revealed)}</article>`;
    }).join("")}
    <section class="panel">${run.revealed ? '<button class="primary wide" data-grade-exam>自己採点の結果を保存</button>'
      : '<details><summary>提出・採点</summary><p>提出すると解答例が表示されます。</p><button class="primary" data-finish-exam>提出して自己採点</button></details>'}</section>`;
}

function renderResult(item) {
  const unit = byUnit.get(item.unitId);
  const next = unit && nextLesson();
  return `<section class="hero"><p class="date">結果</p><h1>${item.title}</h1>
    <div class="count"><strong>${item.score} / ${item.total}</strong><span>${percent(item.score, item.total)}</span></div>
    ${unit ? `<p>${mastered(unit) ? "この単元の習得目安に到達しました。" : "解説を見直し、この単元の確認問題に再挑戦しましょう。"}</p>` : ""}
    ${item.kind === "b" ? '<p>オリジナル問題の自己採点です。仕上がりは公式過去問でも確認しましょう。</p>' : ""}
    </section><section class="panel row">
    ${item.kind === "training" ? unit ? `<button data-unit="${unit.id}">単元を見直す</button>${mastered(unit) && next ? `<button class="primary" data-unit="${next.id}">次に学ぶ単元</button>` : ""}` : item.applied ? '<button data-page="course">科目Aに戻る</button>' : '<button data-page="review">復習に戻る</button>'
      : '<button data-page="mock">模試メニューに戻る</button>'}
    <button data-page="home">ホームへ</button></section>
    ${item.questions?.length ? `<section class="panel"><h2>間違えた問題の見直し</h2>${item.questions.map(({ question, answer, options }) => `<details>
      <summary>${question.prompt}</summary>${answer ? `<p>選んだ答え　${escapeText(answer)}</p>` : ""}
      ${choiceExplanation(question, options, answer)}${noteForm(question, "質問メモを残す")}</details>`).join("")}</section>` : ""}`;
}
