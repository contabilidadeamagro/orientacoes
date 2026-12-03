"use strict";

const STORAGE_KEY = "am-orientacoes-horarios-v1";
const DAY = 86400000;
const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const $ = (id) => document.getElementById(id);
const MAX_EMPLOYEES = 5;

function makeEmployee(index) {
  return {
    name: "Funcionário " + index,
    entry: "08:00",
    interval: 60,
    week: DAYS.map((day, index) => ({ off: index === 0 || index === 6, entry: "08:00", exit: "17:24", interval: 60 })),
    overrides: {},
  };
}
function defaults() {
  return { version: 1, company: "", month: "2026-12", stage: "42", count: 2, employees: Array.from({ length: MAX_EMPLOYEES }, (_, i) => makeEmployee(i + 1)) };
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
const E = escapeHTML;
function toMinutes(time) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
function hm(minutes) {
  return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
}
function date(value) { return new Date(value + "T12:00:00Z"); }
function iso(value) { return value.toISOString().slice(0, 10); }
function addDays(value, days) { return iso(new Date(date(value).getTime() + days * DAY)); }
function weekday(value) { return date(value).getUTCDay(); }
function bounds() {
  const [year, month] = state.month.split("-").map(Number);
  const count = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
  return { first: state.month + "-01", last: state.month + "-" + count, count };
}
function calculate(row) {
  if (row.off) return { minutes: 0, valid: true, presence: 0 };
  const entry = toMinutes(row.entry);
  const exit = toMinutes(row.exit);
  if (entry === null || exit === null || !Number.isInteger(row.interval) || row.interval < 0 || row.interval > 240) return { minutes: 0, valid: false, presence: 0 };
  const presence = exit < entry ? exit + 1440 - entry : exit - entry;
  return { minutes: Math.max(0, presence - row.interval), valid: presence > 0 && row.interval <= presence, presence };
}
function rowFor(employee, value) {
  return employee.overrides[value] || employee.week[weekday(value)];
}
function validate(data) {
  if (!data || data.version !== 1 || typeof data.company !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(data.month) || !["42", "40", "44"].includes(data.stage) || !Array.isArray(data.employees) || data.employees.length < 1 || data.employees.length > MAX_EMPLOYEES || (data.count !== undefined && (!Number.isInteger(data.count) || data.count < 1 || data.count > data.employees.length))) return false;
  const validRow = (row) => row && typeof row.off === "boolean" && toMinutes(row.entry) !== null && toMinutes(row.exit) !== null && Number.isInteger(row.interval) && row.interval >= 0 && row.interval <= 240;
  return data.employees.every((employee) => typeof employee.name === "string" && toMinutes(employee.entry) !== null && Number.isInteger(employee.interval) && employee.interval >= 0 && employee.interval <= 240 && Array.isArray(employee.week) && employee.week.length === 7 && employee.week.every(validRow) && employee.overrides && Object.entries(employee.overrides).every(([key, row]) => /^\d{4}-\d{2}-\d{2}$/.test(key) && Number.isFinite(date(key).getTime()) && iso(date(key)) === key && validRow(row)));
}
let state = defaults();
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
  if (validate(saved)) {
    state = saved;
    if (state.count === undefined) state.count = state.employees.length;
    while (state.employees.length < MAX_EMPLOYEES) state.employees.push(makeEmployee(state.employees.length + 1));
  }
} catch (error) { /* A simulação permanece disponível sem armazenamento. */ }

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $("saveStatus").textContent = "Simulação salva neste navegador.";
  } catch (error) {
    $("saveStatus").textContent = "Para guardar os dados, salve a simulação em PDF antes de fechar.";
  }
}
function analyze(employee) {
  const range = bounds();
  const weekMinutes = employee.week.reduce((sum, row) => sum + calculate(row).minutes, 0);
  const weekOff = employee.week.filter((row) => row.off).length;
  const monthRows = Array.from({ length: range.count }, (_, day) => {
    const value = addDays(range.first, day);
    const row = rowFor(employee, value);
    return { date: value, row, ...calculate(row) };
  });
  const monthMinutes = monthRows.reduce((sum, row) => sum + row.minutes, 0);
  const warnings = [];
  if (employee.week.some((row) => !calculate(row).valid)) warnings.push("Há horários incompletos ou um intervalo maior que o período de presença. Revise os campos.");
  if (weekMinutes > Number(state.stage) * 60) warnings.push("A semana padrão ultrapassa " + state.stage + "h. Converse com o RH sobre os horários e eventuais horas extras.");
  if (weekOff < (state.stage === "44" ? 1 : 2)) warnings.push("A semana padrão tem " + weekOff + " folga(s). Confira os dois repousos da nova escala com o RH.");
  if (employee.week.some((row) => calculate(row).minutes > 600)) warnings.push("Há dia acima de 10 horas efetivas. Solicite avaliação do RH.");
  if (employee.week.some((row) => calculate(row).minutes > 360 && row.interval < 60)) warnings.push("Há jornada acima de seis horas com almoço menor que uma hora. O RH precisa conferir a hipótese aplicável.");
  if (monthRows.some((row) => !row.valid)) warnings.push("Há ajuste de calendário com horário ou intervalo inválido.");
  const fullWeeks = [];
  const monday = addDays(range.first, -((weekday(range.first) + 6) % 7));
  for (let start = monday; start <= range.last; start = addDays(start, 7)) {
    const rows = Array.from({ length: 7 }, (_, offset) => rowFor(employee, addDays(start, offset)));
    const total = rows.reduce((sum, row) => sum + calculate(row).minutes, 0);
    const off = rows.filter((row) => row.off).length;
    fullWeeks.push({ start, end: addDays(start, 6), total, off });
    if (total > Number(state.stage) * 60 || off < (state.stage === "44" ? 1 : 2)) warnings.push("Confira a semana de " + start.slice(8) + "/" + start.slice(5, 7) + " a " + addDays(start, 6).slice(8) + "/" + addDays(start, 6).slice(5, 7) + ": " + hm(total) + " de trabalho e " + off + " folga(s).");
  }
  let streak = 0;
  let previousEnd = null;
  for (let value = addDays(range.first, -7); value <= addDays(range.last, 1); value = addDays(value, 1)) {
    const row = rowFor(employee, value);
    const result = calculate(row);
    const inside = value >= range.first && value <= range.last;
    if (row.off || result.minutes === 0) { streak = 0; continue; }
    streak++;
    const start = date(value).getTime() + toMinutes(row.entry) * 60000;
    if (inside && previousEnd !== null && start - previousEnd < 11 * 60 * 60000) warnings.push("Há intervalo entre jornadas menor que 11 horas. Conferir com o RH.");
    if (inside && streak > 6) warnings.push("Há mais de seis dias seguidos de trabalho. Revise as folgas.");
    previousEnd = start + result.presence * 60000;
  }
  return { weekMinutes, weekOff, monthRows, monthMinutes, warnings: [...new Set(warnings)], fullWeeks };
}
function rowHTML(employeeIndex, rowIndex, row, dateValue) {
  const result = calculate(row);
  const attribute = dateValue ? 'data-date="' + dateValue + '"' : 'data-day="' + rowIndex + '"';
  const selector = 'data-employee="' + employeeIndex + '" ' + attribute;
  const day = dateValue ? dateValue.slice(8) + "/" + dateValue.slice(5, 7) + " · " + DAYS[weekday(dateValue)] : DAYS[rowIndex];
  return '<tr class="' + (row.off ? "off-row" : "") + '"><td><label class="day-label"><input type="checkbox" ' + selector + ' data-field="off" ' + (row.off ? "checked" : "") + ' aria-label="Folga em ' + day + '">' + day + '</label><span class="print-value">' + (row.off ? " · Folga" : "") + '</span></td><td><input type="time" required ' + selector + ' data-field="entry" value="' + row.entry + '" aria-label="Entrada em ' + day + '" ' + (row.off ? "disabled" : "") + '><span class="print-value">' + (row.off ? "—" : row.entry) + '</span></td><td><input type="number" min="0" max="240" step="1" ' + selector + ' data-field="interval" value="' + row.interval + '" aria-label="Intervalo em minutos em ' + day + '" ' + (row.off ? "disabled" : "") + '><span class="print-value">' + (row.off ? "—" : row.interval + " min") + '</span></td><td><input type="time" required ' + selector + ' data-field="exit" value="' + row.exit + '" aria-label="Saída em ' + day + '" ' + (row.off ? "disabled" : "") + '><span class="print-value">' + (row.off ? "—" : row.exit) + '</span></td><td class="day-total">' + (row.off ? "Folga" : result.valid ? hm(result.minutes) : "Revisar") + (dateValue && state.employees[employeeIndex].overrides[dateValue] ? '<br><button class="mini-button no-print" data-clear="' + dateValue + '" data-employee="' + employeeIndex + '">Usar padrão</button>' : "") + '</td></tr>';
}
const tableHead = '<thead><tr><th>Folga / dia</th><th>Entrada</th><th>Almoço (min)</th><th>Saída</th><th>Trabalho</th></tr></thead>';
function employeeHTML(employee, index) {
  const analysis = analyze(employee);
  const name = employee.name || "Funcionário " + (index + 1);
  return '<article class="employee-card"><div class="print-heading">Escala de trabalho · ' + E(state.company || "Simulação da equipe") + ' · ' + state.month + ' · referência ' + state.stage + 'h<br><small>Simulação para planejamento, elaborada com o apoio da AM Agro Contábil. Sujeita à conferência do escritório e do RH.</small></div><div class="employee-top"><h3>' + E(name) + '</h3><label>Nome do funcionário<input maxlength="80" data-employee="' + index + '" data-config="name" value="' + E(employee.name) + '"></label></div><div class="preset-line"><label>Entrada do exemplo<input type="time" required data-employee="' + index + '" data-config="entry" value="' + employee.entry + '"></label><label>Almoço do exemplo (min)<input type="number" min="0" max="240" step="1" data-employee="' + index + '" data-config="interval" value="' + employee.interval + '"></label><button data-example="weekdays" data-employee="' + index + '">Exemplo de segunda a sexta</button><button data-example="saturday" data-employee="' + index + '">Exemplo de terça a sábado</button></div><div class="totals"><div>Semana padrão<b>' + hm(analysis.weekMinutes) + '</b></div><div>Folgas por semana<b>' + analysis.weekOff + ' dias</b></div><div>Trabalho no mês simulado<b>' + hm(analysis.monthMinutes) + '</b></div></div><div class="table-scroll"><table class="weekly">' + tableHead + '<tbody>' + ORDER.map((day) => rowHTML(index, day, employee.week[day])).join("") + '</tbody></table></div><p class="helper">Marque os dias de folga e ajuste os horários. Os exemplos distribuem a etapa selecionada em cinco dias. Para uma jornada contratual menor, preencha os horários combinados com a empresa.</p>' + analysis.warnings.map((message) => '<div class="warning">' + E(message) + '</div>').join("") + '<details class="month-details" data-month-panel="' + index + '"><summary>Ver e ajustar o calendário de ' + state.month.slice(5) + "/" + state.month.slice(0, 4) + '</summary><p class="helper">O calendário repete a semana padrão. Ajuste os feriados e as datas específicas manualmente. Feriados não são marcados automaticamente. As semanas das bordas usam o padrão também nos dias dos meses vizinhos.</p><div class="table-scroll"><table class="monthly">' + tableHead + '<tbody>' + analysis.monthRows.map((item) => rowHTML(index, weekday(item.date), item.row, item.date)).join("") + '</tbody></table></div></details><div class="weekly-check">' + analysis.fullWeeks.map((week) => '<div>Semana ' + week.start.slice(8) + "/" + week.start.slice(5, 7) + " a " + week.end.slice(8) + "/" + week.end.slice(5, 7) + " · " + hm(week.total) + " · " + week.off + " folga(s)</div>").join("") + '</div></article>';
}
function render() {
  const opened = [...document.querySelectorAll("[data-month-panel][open]")].map((element) => element.dataset.monthPanel);
  $("employees").innerHTML = state.employees.slice(0, state.count).map(employeeHTML).join("");
  for (const value of opened) document.querySelector('[data-month-panel="' + value + '"]').open = true;
}
function fillExample(index, type) {
  const employee = state.employees[index];
  if (!window.confirm("Aplicar o exemplo substituirá a semana padrão e os ajustes de calendário deste funcionário. Continuar?")) return;
  const working = Number(state.stage) * 60 / 5;
  const entry = toMinutes(employee.entry);
  const exit = hm((entry + working + employee.interval) % 1440);
  employee.week = DAYS.map((day, value) => ({ off: type === "saturday" ? value === 0 || value === 1 : value === 0 || value === 6, entry: employee.entry, exit, interval: employee.interval }));
  employee.overrides = {};
  render();
  save();
}
document.addEventListener("change", (event) => {
  const input = event.target;
  if (["company", "month", "stage", "count"].includes(input.id)) {
    if (!input.checkValidity() || input.id === "month" && !input.value) return;
    state[input.id] = input.id === "count" ? Number(input.value) : input.value;
    render();
    save();
    return;
  }
  if (input.dataset.employee === undefined || !input.checkValidity()) return;
  const employee = state.employees[Number(input.dataset.employee)];
  if (input.dataset.config) {
    const field = input.dataset.config;
    employee[field] = field === "interval" ? Number(input.value) : input.value;
  } else if (input.dataset.field) {
    let target;
    if (input.dataset.date) {
      const value = input.dataset.date;
      employee.overrides[value] ||= { ...employee.week[weekday(value)] };
      target = employee.overrides[value];
    } else target = employee.week[Number(input.dataset.day)];
    const field = input.dataset.field;
    target[field] = field === "off" ? input.checked : field === "interval" ? Number(input.value) : input.value;
  }
  render();
  save();
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.example) fillExample(Number(button.dataset.employee), button.dataset.example);
  if (button.dataset.clear) {
    delete state.employees[Number(button.dataset.employee)].overrides[button.dataset.clear];
    render();
    save();
  }
});
$("reset").addEventListener("click", () => {
  if (!window.confirm("Limpar todos os dados dos funcionários? Salve em PDF antes, se desejar guardar.")) return;
  state = defaults();
  syncFields();
  render();
  save();
});
function syncFields() {
  $("company").value = state.company;
  $("month").value = state.month;
  $("stage").value = state.stage;
  $("count").value = String(state.count);
}
// O relatório impresso inclui os calendários de todos os funcionários exibidos.
let temporaryPrint = [];
window.addEventListener("beforeprint", () => {
  document.querySelectorAll(".employee-card").forEach((article, index) => {
    const employee = state.employees[index];
    const analysis = analyze(employee);
    const report = document.createElement("div");
    report.className = "monthly-output";
    report.innerHTML = '<h4>Calendário de ' + state.month + '</h4><table>' + tableHead + '<tbody>' + analysis.monthRows.map((item) => rowHTML(index, weekday(item.date), item.row, item.date)).join("") + '</tbody></table>';
    article.append(report);
    temporaryPrint.push(report);
  });
});
window.addEventListener("afterprint", () => {
  temporaryPrint.forEach((element) => element.remove());
  temporaryPrint = [];
});
// O título do documento vira o nome sugerido do arquivo PDF.
let originalTitle = document.title;
function pdfTitle() {
  const clean = (state.company || "Empresa").replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 50) || "Empresa";
  return "Escala " + clean + " " + state.month;
}
window.addEventListener("beforeprint", () => { originalTitle = document.title === pdfTitle() ? originalTitle : document.title; document.title = pdfTitle(); });
window.addEventListener("afterprint", () => { document.title = originalTitle; });
$("print").addEventListener("click", () => window.print());
syncFields();
render();
save();
