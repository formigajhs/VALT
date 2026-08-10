Exit code: 0
Wall time: 0.2 seconds
Output:
"use strict";

const PUBLIC_SUBJECT = {
  id: "logica-matematica",
  title: "Lógica Matemática e Teoria dos Conjuntos",
  purpose: "Entender conjuntos, proposições, conectivos lógicos e tabelas-verdade, desenvolvendo o raciocínio usado em matemática, programação, banco de dados e resolução de problemas.",
  content: ""
};

const questions = [
  "Com suas palavras, o que é um conjunto?",
  "Qual é a diferença entre pertence (∈) e não pertence (∉)?",
  "Qual é a diferença entre união (∪) e interseção (∩)?",
  "O que torna uma frase uma proposição lógica?",
  "Explique os conectivos E (∧), OU (∨) e NÃO (¬).",
  "Como descobrir quantas linhas uma tabela-verdade precisa ter?",
  "Como você resolveria a expressão (p ∨ q) ∧ (q ∧ ¬r)?"
];

let subjects = [];
let activeId = PUBLIC_SUBJECT.id;
let questionIndex = 0;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"})[char]);
}

async function init() {
  try {
    const response = await fetch("materia-logica.txt");
    PUBLIC_SUBJECT.content = await response.text();
  } catch {
    PUBLIC_SUBJECT.content = "Não foi possível carregar a matéria. Atualize a página.";
  }
  const saved = JSON.parse(localStorage.getItem("vault-subjects") || "[]");
  subjects = [PUBLIC_SUBJECT, ...saved.filter(item => item.id !== PUBLIC_SUBJECT.id)];
  $("#loading").classList.add("hidden");
  renderSubjects();
  openSubject(PUBLIC_SUBJECT.id);
}

function activeSubject() { return subjects.find(item => item.id === activeId) || subjects[0]; }

function renderSubjects() {
  $("#subjectList").innerHTML = subjects.map((subject, index) => `<button class="subject-btn ${subject.id === activeId ? "active" : ""}" data-subject="${escapeHtml(subject.id)}"><span>${String(index + 1).padStart(2,"0")}</span><div><b>${escapeHtml(subject.title)}</b><small>Disponível para estudar</small></div></button>`).join("");
  $("#reviewList").innerHTML = subjects.map(subject => `<article><span>PARA REVISAR</span><h2>${escapeHtml(subject.title)}</h2><p>${escapeHtml(subject.purpose)}</p><button data-subject-exercise="${escapeHtml(subject.id)}">Fazer exercícios →</button></article>`).join("");
}

function openSubject(id) {
  activeId = id;
  const subject = activeSubject();
  $("#matterTitle").textContent = subject.title;
  $("#matterPurpose").textContent = subject.purpose;
  renderContent(subject.content);
  renderSubjects();
  showView("materia");
}

function renderContent(content) {
  const html = content.replace(/\r/g, "").split("\n").map(raw => {
    const line = raw.trim();
    if (!line) return '<div class="space"></div>';
    if (/^PARTE\s+\d+/i.test(line)) return `<h2>${escapeHtml(line)}</h2>`;
    if (/^\d+\.\s/.test(line)) return `<h3>${escapeHtml(line)}</h3>`;
    if (/^RESUMO|^A TABELA COMPLETA|^EXPRESSÃO COMPLETA/i.test(line)) return `<h3 class="summary">${escapeHtml(line)}</h3>`;
    if (/^Exemplo:?$/i.test(line)) return '<p class="example">EXEMPLO</p>';
    if (/^(∈|∉|∪|∩|∅|¬|∧|∨)|\s=\s/.test(line)) return `<pre>${escapeHtml(line)}</pre>`;
    return `<p>${escapeHtml(line)}</p>`;
  }).join("");
  $("#matterContent").innerHTML = html;
}

function showView(name) {
  $$(".view").forEach(view => view.classList.add("hidden"));
  $$(".nav-btn").forEach(button => button.classList.toggle("active", button.dataset.view === name));
  const views = { materia: "#matterView", exercicios: "#exerciseView", revisao: "#reviewView", adicionar: "#addView" };
  $(views[name]).classList.remove("hidden");
  if (name === "exercicios") renderQuestion();
  window.scrollTo({top:0,behavior:"smooth"});
}

function renderQuestion() {
  const questionSet = activeId === PUBLIC_SUBJECT.id ? questions : [
    `Com suas palavras, o que é ${activeSubject().title}?`,
    `Para que ${activeSubject().title} serve?`,
    `Dê um exemplo prático de ${activeSubject().title}.`
  ];
  if (questionIndex >= questionSet.length) questionIndex = 0;
  $("#questionCount").textContent = `QUESTÃO ${questionIndex + 1} DE ${questionSet.length}`;
  $("#questionText").textContent = questionSet[questionIndex];
  $("#progressBar").style.width = `${((questionIndex + 1) / questionSet.length) * 100}%`;
  $("#answer").value = "";
  $("#consultMaterial").classList.add("hidden");
  $("#consultBtn").textContent = "Consultar matéria";
}

document.addEventListener("click", event => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) showView(viewButton.dataset.view);
  const subjectButton = event.target.closest("[data-subject]");
  if (subjectButton) openSubject(subjectButton.dataset.subject);
  const exerciseButton = event.target.closest("[data-subject-exercise]");
  if (exerciseButton) { activeId = exerciseButton.dataset.subjectExercise; questionIndex = 0; renderSubjects(); showView("exercicios"); }
});

$("#addBtn").addEventListener("click", () => showView("adicionar"));
$("#nextBtn").addEventListener("click", () => { questionIndex++; renderQuestion(); });
$("#consultBtn").addEventListener("click", () => {
  const panel = $("#consultMaterial");
  const opening = panel.classList.contains("hidden");
  panel.classList.toggle("hidden");
  $("#consultBtn").textContent = opening ? "Fechar matéria" : "Consultar matéria";
  panel.textContent = activeSubject().content;
});

$("#subjectForm").addEventListener("submit", event => {
  event.preventDefault();
  const subject = { id: `local-${Date.now()}`, title: $("#newTitle").value.trim(), purpose: $("#newPurpose").value.trim(), content: $("#newContent").value.trim() };
  const saved = JSON.parse(localStorage.getItem("vault-subjects") || "[]");
  saved.unshift(subject);
  localStorage.setItem("vault-subjects", JSON.stringify(saved));
  subjects = [PUBLIC_SUBJECT, ...saved];
  event.target.reset();
  openSubject(subject.id);
});

init();

