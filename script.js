"use strict";

const SUPABASE_URL = "https://emzpuvnauhxpaevummkk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_rTMWf9iQgTRv1x6Rd2rYqw_2prYRmSt";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const defaultSectors = ["Frontend", "Backend", "Banco de Dados", "Ferramentas", "Git e GitHub", "Projetos"];
const fields = ["contentId", "titulo", "tipo", "setor", "categoria", "linguagem", "tags", "objetivo", "descricao", "codigo", "onde_colocar", "combina_com", "anotacoes", "fonte_url", "nivel", "status", "prioridade", "tempo_minutos", "progresso", "revisar_em"]
  .reduce((map, id) => ({ ...map, [id]: document.getElementById(id) }), {});

let currentUser = null;
let materials = [];
let customSectors = [];
let activeFilter = "all";
let searchTerm = "";
let sortMode = "recent";
let viewMode = "grid";
let recoveryMode = false;

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[char]);
}

function safeUrl(value = "") {
  try {
    const parsed = new URL(value);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : "";
  } catch {
    return "";
  }
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  $("#toastContainer").append(toast);
  setTimeout(() => toast.remove(), 3600);
}

function setBusy(button, busy, busyLabel) {
  if (!button.dataset.label) button.dataset.label = button.textContent;
  button.disabled = busy;
  button.textContent = busy ? busyLabel : button.dataset.label;
}

function validateAuth() {
  if (!$("#email").validity.valid) return showToast("Informe um e-mail válido.", "error"), false;
  if ($("#password").value.length < 6) return showToast("A senha precisa ter pelo menos 6 caracteres.", "error"), false;
  return true;
}

function authError(message) {
  const known = {
    "Invalid login credentials": "E-mail ou senha incorretos.",
    "Email not confirmed": "Confirme seu e-mail antes de entrar.",
    "User already registered": "Este e-mail já possui uma conta."
  };
  return known[message] || message;
}

async function signIn(event) {
  event.preventDefault();
  if (!validateAuth()) return;
  const button = $("#authForm [type='submit']");
  setBusy(button, true, "Entrando...");
  const { error } = await db.auth.signInWithPassword({ email: $("#email").value.trim(), password: $("#password").value });
  setBusy(button, false);
  if (error) showToast(authError(error.message), "error");
}

async function signUp() {
  if (!validateAuth()) return;
  const button = $("#signUpBtn");
  setBusy(button, true, "Criando conta...");
  const { data, error } = await db.auth.signUp({ email: $("#email").value.trim(), password: $("#password").value });
  setBusy(button, false);
  if (error) return showToast(authError(error.message), "error");
  showToast(data.session ? "Conta criada. Bem-vindo ao VALT!" : "Conta criada. Confira seu e-mail.");
}

async function resetPassword() {
  const email = $("#email").value.trim();
  if (!email || !$("#email").validity.valid) return showToast("Digite seu e-mail primeiro.", "error");
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
  if (error) return showToast(error.message, "error");
  showToast("Enviamos um link de recuperação para seu e-mail.");
}

async function saveNewPassword(event) {
  event.preventDefault();
  const password = $("#newPassword").value;
  if (password.length < 6) return showToast("A nova senha precisa ter pelo menos 6 caracteres.", "error");
  if (password !== $("#confirmPassword").value) return showToast("As senhas não são iguais.", "error");
  const button = $("#recoveryForm [type='submit']");
  setBusy(button, true, "Salvando...");
  const { error } = await db.auth.updateUser({ password });
  setBusy(button, false);
  if (error) return showToast(error.message, "error");
  recoveryMode = false;
  $("#recoveryForm").classList.add("hidden");
  $("#authForm").classList.remove("hidden");
  showToast("Senha alterada com sucesso.");
  const { data: { session } } = await db.auth.getSession();
  await handleSession(session);
}

async function signOut() {
  const { error } = await db.auth.signOut();
  if (error) showToast(error.message, "error");
}

async function handleSession(session) {
  currentUser = session?.user || null;
  $("#authView").classList.toggle("hidden", Boolean(currentUser) && !recoveryMode);
  $("#appView").classList.toggle("hidden", !currentUser || recoveryMode);
  if (!currentUser) {
    materials = [];
    return;
  }
  const email = currentUser.email || "Usuário";
  const name = email.split("@")[0];
  $("#userEmail").textContent = email;
  $("#userAvatar").textContent = name.charAt(0).toUpperCase();
  $("#welcomeName").textContent = name;
  await Promise.all([loadMaterials(), loadCustomSectors()]);
  renderAll();
}

async function loadMaterials() {
  $("#loadingState").classList.remove("hidden");
  const { data, error } = await db.from("snippets").select("*").order("updated_at", { ascending: false });
  $("#loadingState").classList.add("hidden");
  if (error) return showToast(`Não foi possível carregar: ${error.message}`, "error");
  materials = data || [];
}

async function loadCustomSectors() {
  const { data, error } = await db.from("setores").select("*").order("nome");
  if (error) return showToast(`Erro ao carregar temas: ${error.message}`, "error");
  customSectors = data || [];
}

async function createSector() {
  const name = window.prompt("Nome do novo tema:");
  if (!name?.trim()) return;
  const normalized = name.trim();
  if (allSectors().some((sector) => sector.toLowerCase() === normalized.toLowerCase())) return showToast("Esse tema já existe.", "error");
  const { data, error } = await db.from("setores").insert({ user_id: currentUser.id, nome: normalized }).select().single();
  if (error) return showToast(error.message, "error");
  customSectors.push(data);
  renderSectors();
  showToast("Tema criado.");
}

function allSectors() {
  return [...new Set([...defaultSectors, ...customSectors.map((item) => item.nome), ...materials.map((item) => item.setor).filter(Boolean)])].sort((a, b) => a.localeCompare(b));
}

function isDue(item) {
  if (!item.revisar_em || item.status === "Dominado" || item.arquivado) return false;
  return new Date(`${item.revisar_em}T23:59:59`) <= new Date();
}

function filteredMaterials() {
  let list = materials.filter((item) => {
    if (activeFilter === "all" && item.arquivado) return false;
    if (activeFilter === "reviews" && !isDue(item)) return false;
    if (activeFilter === "favorites" && (!item.favorito || item.arquivado)) return false;
    if (activeFilter === "completed" && (item.status !== "Dominado" || item.arquivado)) return false;
    if (activeFilter === "archived" && !item.arquivado) return false;
    if (activeFilter.startsWith("sector:") && (item.setor !== activeFilter.slice(7) || item.arquivado)) return false;
    if (searchTerm) {
      const haystack = [item.titulo, item.setor, item.categoria, item.linguagem, item.tipo, item.descricao, item.objetivo, ...(item.tags || [])].join(" ").toLowerCase();
      if (!haystack.includes(searchTerm.toLowerCase())) return false;
    }
    return true;
  });

  return list.sort((a, b) => {
    if (sortMode === "title") return a.titulo.localeCompare(b.titulo);
    if (sortMode === "progress") return (a.progresso || 0) - (b.progresso || 0);
    if (sortMode === "review") return (a.revisar_em || "9999-12-31").localeCompare(b.revisar_em || "9999-12-31");
    return new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at);
  });
}

function renderAll() {
  renderStats();
  renderSectors();
  renderProgress();
  renderMaterials();
}

function renderStats() {
  const active = materials.filter((item) => !item.arquivado);
  const studying = active.filter((item) => ["Estudando", "Revisando"].includes(item.status));
  const due = active.filter(isDue);
  const mastered = active.filter((item) => item.status === "Dominado");
  $("#totalCount").textContent = active.length;
  $("#studyingCount").textContent = studying.length;
  $("#reviewCount").textContent = due.length;
  $("#masteredCount").textContent = mastered.length;
  $("#navAllCount").textContent = active.length;
  $("#navReviewCount").textContent = due.length;
  $("#heroMessage").textContent = due.length ? `Você tem ${due.length} ${due.length === 1 ? "material esperando" : "materiais esperando"} revisão.` : "Seus estudos estão em dia. Escolha um assunto para continuar.";
}

function renderSectors() {
  const sectors = allSectors();
  $("#sectorOptions").innerHTML = sectors.map((sector) => `<option value="${escapeHtml(sector)}"></option>`).join("");
  $("#sectorLinks").innerHTML = sectors.map((sector) => {
    const count = materials.filter((item) => item.setor === sector && !item.arquivado).length;
    return `<button class="nav-item ${activeFilter === `sector:${sector}` ? "active" : ""}" data-filter="sector:${escapeHtml(sector)}"><span>•</span>${escapeHtml(sector)}<b>${count}</b></button>`;
  }).join("");
  syncActiveNav();
}

function renderProgress() {
  const active = materials.filter((item) => !item.arquivado);
  const average = active.length ? Math.round(active.reduce((sum, item) => sum + Number(item.progresso || 0), 0) / active.length) : 0;
  $("#averageProgress").textContent = `${average}%`;
  $("#progressRing").style.setProperty("--progress", `${average * 3.6}deg`);
  $("#progressText").textContent = active.length ? `${average}% de progresso médio` : "Comece adicionando um material";
  $("#progressSubtext").textContent = active.length ? `${active.filter((item) => item.status === "Dominado").length} conteúdos já foram dominados.` : "O progresso médio aparecerá aqui.";

  const grouped = allSectors().map((sector) => {
    const items = active.filter((item) => item.setor === sector);
    const progress = items.length ? Math.round(items.reduce((sum, item) => sum + Number(item.progresso || 0), 0) / items.length) : 0;
    return { sector, progress, count: items.length };
  }).filter((item) => item.count).sort((a, b) => b.count - a.count).slice(0, 4);

  $("#topicProgress").innerHTML = grouped.length ? grouped.map((item) => `<div class="topic-row"><span>${escapeHtml(item.sector)}</span><span class="mini-track"><i style="width:${item.progress}%"></i></span><b>${item.progress}%</b></div>`).join("") : "<span class='review-date'>Os temas aparecerão conforme você adicionar materiais.</span>";
}

function listTitle() {
  if (activeFilter === "reviews") return "Materiais para revisar";
  if (activeFilter === "favorites") return "Seus favoritos";
  if (activeFilter === "completed") return "Conteúdos dominados";
  if (activeFilter === "archived") return "Materiais arquivados";
  if (activeFilter.startsWith("sector:")) return activeFilter.slice(7);
  return "Todos os materiais";
}

function renderMaterials() {
  const list = filteredMaterials();
  $("#listTitle").textContent = listTitle();
  $("#resultCount").textContent = `${list.length} ${list.length === 1 ? "resultado" : "resultados"}`;
  $("#emptyState").classList.toggle("hidden", list.length > 0);
  $("#contentGrid").className = `content-grid ${viewMode === "list" ? "list-view" : ""}`;
  $("#contentGrid").innerHTML = list.map(materialCard).join("");
  $("#activeFilters").innerHTML = [
    activeFilter !== "all" ? `<span class="filter-chip">${escapeHtml(listTitle())}</span>` : "",
    searchTerm ? `<span class="filter-chip">Busca: ${escapeHtml(searchTerm)}</span>` : ""
  ].join("");
}

function formatDate(date) {
  if (!date) return "Sem revisão marcada";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function materialCard(item) {
  const progress = Number(item.progresso || 0);
  const tags = (item.tags || []).slice(0, 4).map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("");
  return `<article class="material-card ${item.prioridade === "Alta" ? "priority-high" : ""}" data-id="${item.id}">
    <div>
      <div class="card-top">
        <div><span class="type-badge">${escapeHtml(item.tipo || "Anotação")}</span> <span class="level-badge">${escapeHtml(item.nivel || "Básico")}</span></div>
        <button class="favorite-btn ${item.favorito ? "active" : ""}" data-action="favorite" title="Favorito">${item.favorito ? "★" : "☆"}</button>
      </div>
      <h3>${escapeHtml(item.titulo)}</h3>
      <p class="card-description">${escapeHtml(item.objetivo || item.descricao || "Material sem descrição.")}</p>
      <div class="card-meta"><span>◫ ${escapeHtml(item.setor)}</span><span>⌁ ${escapeHtml(item.linguagem || item.categoria || "Geral")}</span>${item.tempo_minutos ? `<span>◷ ${item.tempo_minutos} min</span>` : ""}</div>
      <div class="tags">${tags}</div>
    </div>
    <div class="card-progress">
      <div class="progress-label"><span>${escapeHtml(item.status || "Estudando")}</span><b>${progress}%</b></div>
      <div class="progress-track"><i style="width:${progress}%"></i></div>
    </div>
    <div class="card-footer">
      <span class="review-date ${isDue(item) ? "due" : ""}">${isDue(item) ? "● Revisar agora" : `↻ ${formatDate(item.revisar_em)}`}</span>
      <div class="card-actions">
        <button data-action="open">Abrir</button>
        <button data-action="edit" title="Editar">✎</button>
        <button data-action="archive" title="${item.arquivado ? "Restaurar" : "Arquivar"}">${item.arquivado ? "↥" : "□"}</button>
      </div>
    </div>
  </article>`;
}

function syncActiveNav() {
  $$("[data-filter]").forEach((button) => button.classList.toggle("active", button.dataset.filter === activeFilter));
}

function setFilter(filter) {
  activeFilter = filter;
  syncActiveNav();
  renderMaterials();
  closeSidebar();
}

function openEditor(item = null) {
  $("#contentForm").reset();
  fields.progresso.value = 0;
  fields.status.value = "Não iniciado";
  fields.prioridade.value = "Normal";
  $("#progressOutput").value = "0%";
  $("#modalTitle").textContent = item ? "Editar material" : "Novo material";
  if (item) {
    fields.contentId.value = item.id;
    Object.keys(fields).filter((key) => key !== "contentId").forEach((key) => {
      const value = key === "tags" ? (item.tags || []).join(", ") : item[key];
      if (value !== null && value !== undefined) fields[key].value = value;
    });
    $("#progressOutput").value = `${item.progresso || 0}%`;
  }
  $("#contentModal").classList.remove("hidden");
  document.body.style.overflow = "hidden";
  setTimeout(() => fields.titulo.focus(), 50);
}

function closeEditor() {
  $("#contentModal").classList.add("hidden");
  document.body.style.overflow = "";
}

async function saveMaterial(event) {
  event.preventDefault();
  if (!fields.titulo.value.trim() || !fields.setor.value.trim() || !fields.categoria.value.trim()) return showToast("Preencha título, tema e categoria.", "error");
  const id = fields.contentId.value;
  const payload = {
    titulo: fields.titulo.value.trim(),
    tipo: fields.tipo.value,
    setor: fields.setor.value.trim(),
    categoria: fields.categoria.value.trim(),
    linguagem: fields.linguagem.value.trim() || "Geral",
    tags: fields.tags.value.split(",").map((tag) => tag.trim()).filter(Boolean),
    objetivo: fields.objetivo.value.trim() || null,
    descricao: fields.descricao.value.trim() || null,
    codigo: fields.codigo.value,
    onde_colocar: fields.onde_colocar.value.trim() || null,
    combina_com: fields.combina_com.value.trim() || null,
    anotacoes: fields.anotacoes.value.trim() || null,
    fonte_url: safeUrl(fields.fonte_url.value),
    nivel: fields.nivel.value,
    status: fields.status.value,
    prioridade: fields.prioridade.value,
    tempo_minutos: Number(fields.tempo_minutos.value) || null,
    progresso: Number(fields.progresso.value),
    revisar_em: fields.revisar_em.value || null,
    updated_at: new Date().toISOString()
  };
  if (payload.status === "Dominado" && payload.progresso < 100) payload.progresso = 100;
  const button = $("#saveBtn");
  setBusy(button, true, "Salvando...");
  const query = id
    ? db.from("snippets").update(payload).eq("id", id).select().single()
    : db.from("snippets").insert({ ...payload, user_id: currentUser.id }).select().single();
  const { data, error } = await query;
  setBusy(button, false);
  if (error) return showToast(error.message, "error");
  if (id) materials = materials.map((item) => item.id === id ? data : item);
  else materials.unshift(data);
  closeEditor();
  renderAll();
  showToast(id ? "Material atualizado." : "Material adicionado à biblioteca.");
}

function openDetail(item) {
  const source = safeUrl(item.fonte_url);
  $("#detailMeta").innerHTML = `<div class="detail-meta-row"><span class="type-badge">${escapeHtml(item.tipo || "Anotação")}</span><span class="level-badge">${escapeHtml(item.nivel || "Básico")}</span><span class="status-badge">${escapeHtml(item.status || "Estudando")} · ${item.progresso || 0}%</span></div>`;
  const sections = [
    item.descricao ? ["EXPLICAÇÃO", item.descricao] : null,
    item.onde_colocar ? ["ONDE USAR", item.onde_colocar] : null,
    item.combina_com ? ["CONTEÚDOS RELACIONADOS", item.combina_com] : null,
    item.anotacoes ? ["MINHAS ANOTAÇÕES", item.anotacoes] : null
  ].filter(Boolean).map(([title, text]) => `<section class="detail-section"><h3>${title}</h3><p>${escapeHtml(text)}</p></section>`).join("");
  $("#detailContent").innerHTML = `
    <span class="section-kicker">${escapeHtml(item.setor)} · ${escapeHtml(item.categoria)}</span>
    <h2 id="detailTitle">${escapeHtml(item.titulo)}</h2>
    ${item.objetivo ? `<p class="detail-goal"><strong>Objetivo:</strong> ${escapeHtml(item.objetivo)}</p>` : ""}
    ${sections}
    ${item.codigo ? `<section class="detail-section"><h3>CÓDIGO OU EXEMPLO</h3><div class="code-block"><pre>${escapeHtml(item.codigo)}</pre></div></section>` : ""}
    ${source ? `<section class="detail-section"><h3>FONTE</h3><p><a href="${escapeHtml(source)}" target="_blank" rel="noopener">${escapeHtml(source)}</a></p></section>` : ""}
    <div class="detail-tags">${(item.tags || []).map((tag) => `<span class="tag">#${escapeHtml(tag)}</span>`).join("")}</div>`;
  $("#detailActions").innerHTML = `
    <div><button class="btn btn-secondary" data-detail-action="copy">Copiar conteúdo</button></div>
    <div>
      <button class="btn btn-secondary" data-detail-action="edit">Editar</button>
      <button class="btn btn-primary" data-detail-action="reviewed">Marcar como revisado</button>
    </div>`;
  $("#detailModal").dataset.id = item.id;
  $("#detailModal").classList.remove("hidden");
  document.body.style.overflow = "hidden";
}

function closeDetail() {
  $("#detailModal").classList.add("hidden");
  document.body.style.overflow = "";
}

async function toggleFavorite(id) {
  const item = materials.find((entry) => entry.id === id);
  const { data, error } = await db.from("snippets").update({ favorito: !item.favorito, updated_at: new Date().toISOString() }).eq("id", id).select().single();
  if (error) return showToast(error.message, "error");
  materials = materials.map((entry) => entry.id === id ? data : entry);
  renderAll();
}

async function toggleArchive(id) {
  const item = materials.find((entry) => entry.id === id);
  const { data, error } = await db.from("snippets").update({ arquivado: !item.arquivado, updated_at: new Date().toISOString() }).eq("id", id).select().single();
  if (error) return showToast(error.message, "error");
  materials = materials.map((entry) => entry.id === id ? data : entry);
  renderAll();
  showToast(item.arquivado ? "Material restaurado." : "Material arquivado.");
}

async function markReviewed(id) {
  const item = materials.find((entry) => entry.id === id);
  const next = new Date();
  next.setDate(next.getDate() + 7);
  const payload = {
    revisar_em: next.toISOString().slice(0, 10),
    status: item.progresso >= 100 ? "Dominado" : "Revisando",
    progresso: Math.min(100, Number(item.progresso || 0) + 10),
    updated_at: new Date().toISOString()
  };
  const { data, error } = await db.from("snippets").update(payload).eq("id", id).select().single();
  if (error) return showToast(error.message, "error");
  materials = materials.map((entry) => entry.id === id ? data : entry);
  closeDetail();
  renderAll();
  showToast("Revisão concluída. Próxima revisão em 7 dias.");
}

function startReview() {
  const candidates = materials.filter(isDue);
  const pool = candidates.length ? candidates : materials.filter((item) => !item.arquivado);
  if (!pool.length) return showToast("Adicione um material antes de iniciar uma revisão.", "error");
  openDetail(pool[Math.floor(Math.random() * pool.length)]);
}

function copyMaterial(item) {
  const text = [item.titulo, item.objetivo, item.descricao, item.codigo, item.anotacoes].filter(Boolean).join("\n\n");
  navigator.clipboard.writeText(text).then(() => showToast("Conteúdo copiado."));
}

function closeSidebar() {
  $("#sidebar").classList.remove("open");
  $("#sidebarBackdrop").classList.remove("show");
}

$("#authForm").addEventListener("submit", signIn);
$("#signUpBtn").addEventListener("click", signUp);
$("#resetPasswordBtn").addEventListener("click", resetPassword);
$("#recoveryForm").addEventListener("submit", saveNewPassword);
$("#logoutBtn").addEventListener("click", signOut);
$("#newSectorBtn").addEventListener("click", createSector);
$("#newContentBtn").addEventListener("click", () => openEditor());
$("#startReviewBtn").addEventListener("click", startReview);
$("#contentForm").addEventListener("submit", saveMaterial);
$("#menuBtn").addEventListener("click", () => { $("#sidebar").classList.add("open"); $("#sidebarBackdrop").classList.add("show"); });
$("#sidebarCloseBtn").addEventListener("click", closeSidebar);
$("#sidebarBackdrop").addEventListener("click", closeSidebar);
$("#searchInput").addEventListener("input", (event) => { searchTerm = event.target.value.trim(); renderMaterials(); });
$("#sortSelect").addEventListener("change", (event) => { sortMode = event.target.value; renderMaterials(); });
fields.progresso.addEventListener("input", () => { $("#progressOutput").value = `${fields.progresso.value}%`; });

$("#filterNav").addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (button) setFilter(button.dataset.filter);
});

$(".library-section").addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    viewMode = viewButton.dataset.view;
    $$(".view-btn").forEach((button) => button.classList.toggle("active", button.dataset.view === viewMode));
    return renderMaterials();
  }
  if (event.target.closest("[data-action='new']")) return openEditor();
  const card = event.target.closest(".material-card");
  if (!card) return;
  const item = materials.find((entry) => entry.id === card.dataset.id);
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (action === "favorite") return toggleFavorite(item.id);
  if (action === "edit") return openEditor(item);
  if (action === "archive") return toggleArchive(item.id);
  if (action === "open") return openDetail(item);
});

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-action='close-editor']")) closeEditor();
  if (event.target.closest("[data-action='close-detail']")) closeDetail();
});

$("#detailActions").addEventListener("click", (event) => {
  const action = event.target.closest("[data-detail-action]")?.dataset.detailAction;
  const item = materials.find((entry) => entry.id === $("#detailModal").dataset.id);
  if (!item) return;
  if (action === "edit") { closeDetail(); openEditor(item); }
  if (action === "copy") copyMaterial(item);
  if (action === "reviewed") markReviewed(item.id);
});

document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    $("#searchInput").focus();
  }
  if (event.key === "Escape") {
    closeEditor();
    closeDetail();
    closeSidebar();
  }
});

db.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    recoveryMode = true;
    $("#authForm").classList.add("hidden");
    $("#recoveryForm").classList.remove("hidden");
  }
  setTimeout(() => handleSession(session), 0);
});

(async function init() {
  const { data: { session } } = await db.auth.getSession();
  await handleSession(session);
})();
