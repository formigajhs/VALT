"use strict";

// ============================================================
// CONFIGURAÇÃO: substitua pelos dados em Supabase > Settings > API
// Nunca use a service_role key no navegador. Use apenas a anon/public key.
// ============================================================
const SUPABASE_URL = "https://emzpuvnauhxpaevummkk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_rTMWf9iQgTRv1x6Rd2rYqw_2prYRmSt";

const configured = !SUPABASE_URL.includes("COLE_") && !SUPABASE_ANON_KEY.includes("COLE_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (selector) => document.querySelector(selector);
const elements = {
  authView: $("#authView"), appView: $("#appView"), authForm: $("#authForm"),
  signUpBtn: $("#signUpBtn"), email: $("#email"), password: $("#password"),
  logoutBtn: $("#logoutBtn"), userEmail: $("#userEmail"), search: $("#searchInput"),
  sectorNav: $("#sectorNav"), sectorLinks: $("#sectorLinks"), sectorCards: $("#sectorCards"), sectorOptions: $("#sectorOptions"), newSectorBtn: $("#newSectorBtn"), grid: $("#snippetsGrid"),
  count: $("#snippetCount"), resultCount: $("#resultCount"), listTitle: $("#listTitle"),
  loading: $("#loadingState"), empty: $("#emptyState"), modal: $("#snippetModal"),
  form: $("#snippetForm"), modalTitle: $("#modalTitle"), saveBtn: $("#saveBtn"),
  sidebar: $("#sidebar"), sidebarBackdrop: $("#sidebarBackdrop"), toasts: $("#toastContainer")
};

const fields = ["snippetId", "titulo", "setor", "categoria", "linguagem", "tipo", "nivel", "descricao", "onde_colocar", "combina_com", "tags", "codigo"]
  .reduce((map, id) => ({ ...map, [id]: document.getElementById(id) }), {});

const defaultSectors = ["Frontend", "Backend", "Banco de Dados", "DevOps", "Segurança", "Ferramentas"];
const palette = ["#32c5ff", "#ff6686", "#bd6cff", "#27f5a5", "#ffd451", "#667dff", "#ff8d62", "#63e6e2"];
let currentUser = null;
let snippets = [];
let customSectors = [];
let activeFilter = "all";
let searchTerm = "";

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  elements.toasts.append(toast);
  setTimeout(() => toast.remove(), 3500);
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.textContent = busy ? label : button.dataset.label;
}

function checkConfiguration() {
  if (configured) return true;
  showToast("Configure SUPABASE_URL e SUPABASE_ANON_KEY no início do script.js.", "error");
  return false;
}

async function signIn(event) {
  event.preventDefault();
  if (!checkConfiguration() || !validateAuth()) return;
  const button = elements.authForm.querySelector('[type="submit"]');
  setBusy(button, true, "Autenticando...");
  const { error } = await db.auth.signInWithPassword({ email: elements.email.value.trim(), password: elements.password.value });
  setBusy(button, false);
  if (error) showToast(authError(error.message), "error");
}

async function signUp() {
  if (!checkConfiguration() || !validateAuth()) return;
  setBusy(elements.signUpBtn, true, "Criando conta...");
  const { data, error } = await db.auth.signUp({ email: elements.email.value.trim(), password: elements.password.value });
  setBusy(elements.signUpBtn, false);
  if (error) return showToast(authError(error.message), "error");
  showToast(data.session ? "Conta criada e acesso liberado." : "Conta criada! Confirme o link enviado ao seu e-mail.");
}

function validateAuth() {
  if (!elements.email.validity.valid) return showToast("Informe um e-mail válido.", "error"), false;
  if (elements.password.value.length < 6) return showToast("A senha deve ter pelo menos 6 caracteres.", "error"), false;
  return true;
}

function authError(message) {
  const known = { "Invalid login credentials": "E-mail ou senha incorretos.", "Email not confirmed": "Confirme seu e-mail antes de entrar.", "User already registered": "Este e-mail já possui uma conta." };
  return known[message] || message;
}

async function signOut() {
  if (!db) return;
  const { error } = await db.auth.signOut();
  if (error) showToast(error.message, "error");
}

async function handleSession(session) {
  currentUser = session?.user || null;
  elements.authView.classList.toggle("hidden", Boolean(currentUser));
  elements.appView.classList.toggle("hidden", !currentUser);
  if (currentUser) {
    elements.userEmail.textContent = currentUser.email;
    await Promise.all([loadSnippets(), loadCustomSectors()]);
    renderAll();
  } else {
    snippets = [];
    renderAll();
  }
}

async function loadSnippets() {
  elements.loading.classList.remove("hidden");
  elements.grid.innerHTML = "";
  const { data, error } = await db.from("snippets").select("*").order("created_at", { ascending: false });
  elements.loading.classList.add("hidden");
  if (error) return showToast(`Não foi possível carregar: ${error.message}`, "error");
  snippets = data || [];
}

async function loadCustomSectors() {
  const { data, error } = await db.from("setores").select("nome").order("nome");
  if (error) return showToast(`Não foi possível carregar os temas: ${error.message}`, "error");
  customSectors = (data || []).map((item) => item.nome);
}

async function createSector() {
  const typedName = prompt("Digite o nome do novo tema:\nExemplo: Python, React, Mobile ou Inteligência Artificial");
  const name = typedName?.trim();
  if (!name) return;
  const allNames = [...defaultSectors, ...customSectors];
  if (allNames.some((item) => item.toLocaleLowerCase("pt-BR") === name.toLocaleLowerCase("pt-BR"))) {
    return showToast("Esse tema já existe.", "error");
  }
  elements.newSectorBtn.disabled = true;
  const { error } = await db.from("setores").insert({ user_id: currentUser.id, nome: name });
  elements.newSectorBtn.disabled = false;
  if (error) return showToast(`Erro ao criar tema: ${error.message}`, "error");
  customSectors.push(name);
  renderAll();
  setFilter(name);
  showToast(`Tema “${name}” criado.`);
}

function getVisibleSnippets() {
  const query = searchTerm.toLocaleLowerCase("pt-BR");
  return snippets.filter((item) => {
    const matchesFilter = activeFilter === "all" || (activeFilter === "favorites" ? item.favorito : item.setor === activeFilter);
    const haystack = [item.titulo, item.descricao, item.onde_colocar, item.combina_com, item.categoria, item.codigo, item.setor, item.linguagem, item.tipo, ...(item.tags || [])].join(" ").toLocaleLowerCase("pt-BR");
    return matchesFilter && (!query || haystack.includes(query));
  });
}

function renderAll() {
  renderSectorCards();
  renderSnippets();
  elements.count.textContent = snippets.length;
}

function renderSectorCards() {
  elements.sectorCards.innerHTML = "";
  elements.sectorLinks.innerHTML = "";
  const savedSectors = snippets.map((item) => item.setor).filter(Boolean);
  const sectorNames = [...new Set([...defaultSectors, ...customSectors, ...savedSectors])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  elements.sectorOptions.innerHTML = "";
  sectorNames.forEach((name) => {
    const option = document.createElement("option");
    option.value = name;
    elements.sectorOptions.append(option);
  });
  sectorNames.forEach((name, index) => {
    const color = palette[index % palette.length];
    const button = document.createElement("button");
    button.className = "sector-card";
    button.dataset.filter = name;
    button.style.setProperty("--accent", color);
    const amount = snippets.filter((item) => item.setor === name).length;
    button.innerHTML = `<span></span><strong></strong><small></small>`;
    button.querySelector("strong").textContent = name;
    button.querySelector("small").textContent = `${amount} ${amount === 1 ? "snippet" : "snippets"}`;
    elements.sectorCards.append(button);

    const navButton = document.createElement("button");
    navButton.className = "nav-item";
    navButton.dataset.filter = name;
    navButton.innerHTML = `<span class="dot"></span><b></b>`;
    navButton.querySelector(".dot").style.background = color;
    navButton.querySelector("b").textContent = name;
    elements.sectorLinks.append(navButton);
  });
}

function renderSnippets() {
  const visible = getVisibleSnippets();
  elements.grid.innerHTML = "";
  elements.resultCount.textContent = `${visible.length} ${visible.length === 1 ? "resultado" : "resultados"}`;
  elements.listTitle.textContent = activeFilter === "all" ? "Todos os snippets" : activeFilter === "favorites" ? "Snippets favoritos" : activeFilter;
  elements.empty.classList.toggle("hidden", visible.length > 0 || !elements.loading.classList.contains("hidden"));
  visible.forEach((snippet) => elements.grid.append(createSnippetCard(snippet)));
}

function createSnippetCard(snippet) {
  const card = document.createElement("article");
  card.className = "snippet-card";
  card.dataset.id = snippet.id;
  const allSectors = [...new Set([...defaultSectors, ...customSectors, ...snippets.map((item) => item.setor).filter(Boolean)])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const color = palette[Math.max(0, allSectors.indexOf(snippet.setor)) % palette.length];
  card.style.setProperty("--card-color", color);
  card.innerHTML = `
    <div class="card-top"><div><span class="sector-badge"></span><h3></h3><span class="category"></span></div><button class="favorite-btn" data-action="favorite" aria-label="Favoritar">☆</button></div>
    <div class="description formatted-text"></div><div class="study-details"></div><div class="meta-row"><span class="pill language"></span><span class="pill content-type"></span><span class="pill level"></span></div>
    <div class="code-block"><header>CODE PREVIEW</header><pre><code></code></pre></div><div class="tags-row"></div>
    <div class="card-actions"><button class="action-btn" data-action="copy">▣ Copiar</button><button class="action-btn" data-action="edit">✎ Editar</button><button class="action-btn danger" data-action="delete">⌫ Excluir</button></div>`;
  card.querySelector(".sector-badge").textContent = snippet.setor.toUpperCase();
  card.querySelector("h3").textContent = snippet.titulo;
  card.querySelector(".category").textContent = snippet.categoria;
  appendFormattedText(card.querySelector(".description"), snippet.descricao || "Sem explicação.");
  const details = card.querySelector(".study-details");
  if (snippet.onde_colocar) details.append(createStudyTopic("Onde colocar", snippet.onde_colocar));
  if (snippet.combina_com) details.append(createStudyTopic("O que combina com ele", snippet.combina_com));
  card.querySelector(".language").textContent = snippet.linguagem;
  card.querySelector(".content-type").textContent = snippet.tipo || "Código";
  card.querySelector(".level").textContent = snippet.nivel;
  card.querySelector("code").textContent = snippet.codigo;
  card.querySelector(".code-block").classList.toggle("hidden", !snippet.codigo?.trim());
  const favorite = card.querySelector(".favorite-btn");
  favorite.textContent = snippet.favorito ? "★" : "☆";
  favorite.classList.toggle("active", snippet.favorito);
  (snippet.tags || []).forEach((tag) => {
    const el = document.createElement("span"); el.className = "tag"; el.textContent = `#${tag}`; card.querySelector(".tags-row").append(el);
  });
  return card;
}

function createStudyTopic(label, text) {
  const topic = document.createElement("div");
  topic.className = "study-topic";
  const title = document.createElement("strong");
  title.textContent = `${label}:`;
  const content = document.createElement("div");
  content.className = "formatted-text";
  appendFormattedText(content, text);
  topic.append(title, content);
  return topic;
}

function appendFormattedText(container, text) {
  const parts = String(text).split(/(\*\*.*?\*\*|==.*?==|\n)/g);
  parts.forEach((part) => {
    if (part === "\n") return container.append(document.createElement("br"));
    if (part.startsWith("**") && part.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = part.slice(2, -2);
      return container.append(strong);
    }
    if (part.startsWith("==") && part.endsWith("==")) {
      const mark = document.createElement("mark");
      mark.textContent = part.slice(2, -2);
      return container.append(mark);
    }
    container.append(document.createTextNode(part));
  });
}

function applyTextFormat(targetId, format) {
  const textarea = fields[targetId];
  if (!textarea) return;
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const selected = textarea.value.slice(start, end) || "texto importante";
  const marker = format === "bold" ? "**" : "==";
  textarea.setRangeText(`${marker}${selected}${marker}`, start, end, "select");
  textarea.focus();
}

function setFilter(filter) {
  activeFilter = filter;
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.filter === filter));
  closeSidebar();
  renderSnippets();
}

function openModal(snippet = null) {
  elements.form.reset();
  fields.snippetId.value = snippet?.id || "";
  elements.modalTitle.textContent = snippet ? "Editar snippet" : "Novo snippet";
  if (snippet) {
    ["titulo", "setor", "categoria", "linguagem", "nivel", "descricao", "onde_colocar", "combina_com", "codigo"].forEach((key) => fields[key].value = snippet[key] || "");
    fields.tipo.value = snippet.tipo || "Código";
    fields.tags.value = (snippet.tags || []).join(", ");
  }
  elements.modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  setTimeout(() => fields.titulo.focus(), 50);
}

function closeModal() {
  elements.modal.classList.add("hidden");
  document.body.style.overflow = "";
}

async function saveSnippet(event) {
  event.preventDefault();
  const required = ["titulo", "setor", "categoria", "linguagem", "tipo", "nivel"];
  const missing = required.find((key) => !fields[key].value.trim());
  if (missing) return fields[missing].focus(), showToast("Preencha todos os campos obrigatórios.", "error");
  const payload = {
    titulo: fields.titulo.value.trim(), setor: fields.setor.value, categoria: fields.categoria.value.trim(),
    linguagem: fields.linguagem.value.trim(), tipo: fields.tipo.value.trim(), nivel: fields.nivel.value, descricao: fields.descricao.value.trim(),
    onde_colocar: fields.onde_colocar.value.trim(), combina_com: fields.combina_com.value.trim(),
    codigo: fields.codigo.value, tags: [...new Set(fields.tags.value.split(",").map((tag) => tag.trim()).filter(Boolean))]
  };
  setBusy(elements.saveBtn, true, "Salvando...");
  const id = fields.snippetId.value;
  const query = id ? db.from("snippets").update(payload).eq("id", id).select().single() : db.from("snippets").insert({ ...payload, user_id: currentUser.id }).select().single();
  const { data, error } = await query;
  setBusy(elements.saveBtn, false);
  if (error) return showToast(`Erro ao salvar: ${error.message}`, "error");
  snippets = id ? snippets.map((item) => item.id === id ? data : item) : [data, ...snippets];
  closeModal(); renderAll(); showToast(id ? "Snippet atualizado." : "Snippet salvo no cofre.");
}

async function toggleFavorite(id) {
  const snippet = snippets.find((item) => item.id === id);
  if (!snippet) return;
  const { data, error } = await db.from("snippets").update({ favorito: !snippet.favorito }).eq("id", id).select().single();
  if (error) return showToast(error.message, "error");
  snippets = snippets.map((item) => item.id === id ? data : item); renderAll();
}

async function deleteSnippet(id) {
  const snippet = snippets.find((item) => item.id === id);
  if (!snippet || !confirm(`Excluir definitivamente "${snippet.titulo}"?`)) return;
  const { error } = await db.from("snippets").delete().eq("id", id);
  if (error) return showToast(error.message, "error");
  snippets = snippets.filter((item) => item.id !== id); renderAll(); showToast("Snippet excluído.");
}

async function copySnippet(id) {
  const snippet = snippets.find((item) => item.id === id);
  if (!snippet) return;
  try { await navigator.clipboard.writeText(snippet.codigo); showToast("Código copiado."); }
  catch { showToast("O navegador bloqueou a área de transferência.", "error"); }
}

function closeSidebar() { elements.sidebar.classList.remove("open"); elements.sidebarBackdrop.classList.remove("show"); }

elements.authForm.addEventListener("submit", signIn);
elements.signUpBtn.addEventListener("click", signUp);
elements.logoutBtn.addEventListener("click", signOut);
elements.newSectorBtn.addEventListener("click", createSector);
$("#newSnippetBtn").addEventListener("click", () => openModal());
$("#menuBtn").addEventListener("click", () => { elements.sidebar.classList.add("open"); elements.sidebarBackdrop.classList.add("show"); });
elements.sidebarBackdrop.addEventListener("click", closeSidebar);
elements.form.addEventListener("submit", saveSnippet);
elements.search.addEventListener("input", (event) => { searchTerm = event.target.value.trim(); renderSnippets(); });
elements.sectorNav.addEventListener("click", (event) => { const target = event.target.closest("[data-filter]"); if (target) setFilter(target.dataset.filter); });
elements.sectorCards.addEventListener("click", (event) => { const target = event.target.closest("[data-filter]"); if (target) setFilter(target.dataset.filter); });
document.addEventListener("click", (event) => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "close-modal") closeModal();
  if (action === "new") openModal();
  const formatButton = event.target.closest("[data-format]");
  if (formatButton) applyTextFormat(formatButton.dataset.target, formatButton.dataset.format);
  const card = event.target.closest(".snippet-card");
  if (!card) return;
  if (action === "favorite") toggleFavorite(card.dataset.id);
  if (action === "copy") copySnippet(card.dataset.id);
  if (action === "edit") openModal(snippets.find((item) => item.id === card.dataset.id));
  if (action === "delete") deleteSnippet(card.dataset.id);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.modal.classList.contains("hidden")) closeModal();
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); elements.search.focus(); }
});

if (configured) {
  db.auth.onAuthStateChange((_event, session) => setTimeout(() => handleSession(session), 0));
  db.auth.getSession().then(({ data }) => handleSession(data.session));
} else {
  setTimeout(() => showToast("Antes de entrar, configure o Supabase no script.js.", "error"), 400);
}
