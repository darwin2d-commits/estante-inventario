"use strict";

const $ = selector => document.querySelector(selector);
const paths = {
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  plus: "M5 12h14M12 5v14",
  close: "M6 6l12 12M6 18 18 6",
  box: "M3 6.5 12 2l9 4.5v11L12 22l-9-4.5zM3 6.5l9 4.5 9-4.5M12 11v11M7.5 4.25l9 4.5v4",
  layers: "M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  alert: "M10 4a2.3 2.3 0 0 1 4 0l8 14a2 2 0 0 1-2 3H4a2 2 0 0 1-2-3zM12 9v4m0 3v.5",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  move: "M3 7h17l-4-4M21 17H4l4 4",
  edit: "M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5",
  search: "M17 10A7 7 0 1 1 3 10a7 7 0 1 1 14 0zM15 15l6 6",
  book: "M5 3h14v18H5zM9 3v18M3 8h3m-3 4h3m-3 4h3m6-8h4",
  pen: "m3 21 2-6L17 3a1.4 1.4 0 0 1 2 0l2 2a1.4 1.4 0 0 1 0 2L9 19zM14 6l4 4M5 15l4 4",
  paper: "M7 17V2h9l4 4v11zM15 2v5h5M4 6v15h13M10 10h7m-7 3h5",
  tape: "M2 11a8 8 0 1 1 8 8 8 8 0 0 1-8-8zm4 0a4 4 0 1 1 8 0 4 4 0 0 1-8 0zm4 8h12v-4h-5",
  scissors: "M8 15 19 3m0 18L8 9m1-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm0 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"
};

function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name]);
  svg.append(path);
  return svg;
}
document.querySelectorAll("[data-icon]").forEach(i => i.append(icon(i.dataset.icon)));

function element(tag, text, style) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (style) node.className = style;
  return node;
}

const fmt = new Intl.NumberFormat("es-EC");
const clock = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeStyle: "short" });
const key = "estante.v1.";
const spaces = { demo: Estante.sample(), own: Estante.empty() };
const snapshot = { demo: null, own: null };
let mode = "demo", storage = true, historyPage = false;
let report, visible, timer;
try {
  if (localStorage.getItem(key + "mode") === "own") mode = "own";
  for (const id of Object.keys(spaces)) {
    const raw = localStorage.getItem(key + id);
    if (raw !== null) spaces[id] = Estante.restore(raw);
    snapshot[id] = raw;
  }
  localStorage.setItem(key + "mode", mode);
} catch {
  storage = false;
}

function toast(text) {
  clearTimeout(timer);
  $("#toast").textContent = text;
  $("#toast").hidden = false;
  timer = setTimeout(() => $("#toast").hidden = true, 3500);
}

function save(state) {
  if (storage) {
    const raw = JSON.stringify(state);
    if (localStorage.getItem(key + mode) !== snapshot[mode]) {
      throw new Error("Otra pestaña cambió el inventario. Recarga la página para ver los datos actuales.");
    }
    try {
      localStorage.setItem(key + mode, raw);
      snapshot[mode] = raw;
    } catch {
      throw new Error("No se pudo guardar. Revisa el espacio disponible del navegador.");
    }
  }
  spaces[mode] = state;
}

const illustrations = new Map([
  ["Cuadernos", "book"], ["Papelería", "paper"], ["Adhesivos", "tape"],
  ["Escritura", "pen"], ["Accesorios", "scissors"]
]);

function identity(p) {
  const item = element("div", undefined, "identity");
  const symbol = illustrations.get(p.category) || "box";
  const art = element("span", undefined, "art " + symbol);
  art.append(icon(symbol));
  const info = element("div");
  info.append(element("strong", p.name), element("small", p.sku));
  item.append(art, info);
  return item;
}

function controls(p) {
  const actions = element("div", undefined, "actions");
  const move = element("button", "Movimiento");
  move.prepend(icon("move"));
  move.setAttribute("aria-label", "Movimiento para " + p.name);
  move.onclick = () => showMovement(p);
  const edit = element("button", undefined, "edit");
  edit.append(icon("edit"));
  edit.title = "Editar " + p.name;
  edit.setAttribute("aria-label", edit.title);
  edit.onclick = () => showProduct(p);
  actions.append(move, edit);
  return actions;
}

function drawList() {
  const status = $("#status").value;
  visible = (historyPage ? report.movements : report.products).filter(p => {
    if ($("#category").value && p.category !== $("#category").value) return false;
    if (!Estante.matches(p, $("#query").value)) return false;
    if (historyPage) return !$("#kind").value || p.type === $("#kind").value;
    return !status || status === p.status || (status === "Por reponer" && p.stock <= p.min);
  });
  $("#lowFilter").setAttribute("aria-pressed", String(!historyPage && status === "Por reponer"));
  const fields = historyPage
    ? ["Producto", "Fecha", "Tipo", "Cantidad", "Saldo", "Motivo"]
    : ["Producto", "Categoría", "Stock", "Mínimo", "Estado", "Acciones"];
  const heading = element("tr");
  for (const name of fields) {
    const th = element("th", name);
    th.scope = "col";
    heading.append(th);
  }
  $("thead").replaceChildren(heading);
  const body = document.createDocumentFragment();
  for (const p of visible) {
    const row = element("tr");
    const incoming = p.type === "in";
    const flag = p.stock === 0 ? "out" : p.stock <= p.min ? "low" : "ok";
    const cells = historyPage
      ? [identity(p), clock.format(new Date(p.date)),
         element("span", incoming ? "Entrada" : "Salida", "badge " + (incoming ? "ok" : "out")),
         (incoming ? "+" : "−") + fmt.format(p.qty), fmt.format(p.balance), p.note || "—"]
      : [identity(p), p.category, element("strong", fmt.format(p.stock)), fmt.format(p.min),
         element("span", p.status, "badge " + flag), controls(p)];
    cells.forEach((value, index) => {
      const td = element("td");
      td.dataset.label = fields[index];
      td.append(value);
      row.append(td);
    });
    body.append(row);
  }
  $("tbody").replaceChildren(body);
  const size = visible.length;
  $("#results").textContent = size + (historyPage ? " movimiento" : " producto") + (size === 1 ? "" : "s");
  $("#download").disabled = !size;
  $("#emptyList").hidden = size > 0;
  const any = (historyPage ? report.movements : report.products).length > 0;
  $("#emptyTitle").textContent = any ? "No hay coincidencias" :
    historyPage ? "Aún no hay movimientos" : "Agrega tu primer producto";
  $("#clear").hidden = !any;
}

function resetFilters() {
  for (const id of ["#query", "#category", "#status", "#kind"]) $(id).value = "";
}

function render() {
  report = Estante.report(spaces[mode]);
  const example = mode === "demo";
  $("#modeName").textContent = example ? "Datos ficticios" : "Mis datos";
  $("#switchMode").textContent = example ? "Mi inventario" : "Ver ejemplo";
  $("#storage").textContent = storage ? "Guardado en este navegador" : "Solo en memoria · No se pudo acceder a los datos locales";
  $("#storage").classList.toggle("warning", !storage);
  $("#title").textContent = historyPage ? "Movimientos" : "Inventario";
  $("#catalogTab").setAttribute("aria-current", historyPage ? "false" : "page");
  $("#logTab").setAttribute("aria-current", historyPage ? "page" : "false");
  $("#count").textContent = fmt.format(report.products.length);
  $("#total").textContent = fmt.format(report.total);
  $("#low").textContent = fmt.format(report.low);
  $("#kind").hidden = !historyPage;
  $("#status").hidden = historyPage;
  $("#query").placeholder = historyPage ? "Buscar nombre, código o motivo" : "Buscar por nombre o código";
  const categories = [...new Set(report.products.map(p => p.category))].sort((a,b) => a.localeCompare(b, "es"));
  const current = $("#category").value;
  $("#category").replaceChildren(new Option("Todas las categorías", ""), ...categories.map(c => new Option(c, c)));
  if (categories.includes(current)) $("#category").value = current;
  $("#categories").replaceChildren(...categories.map(c => new Option(c, c)));
  drawList();
}

function page(log, low = false) {
  historyPage = log;
  resetFilters();
  if (low) $("#status").value = "Por reponer";
  render();
}
$("#catalogTab").onclick = () => page(false);
$("#logTab").onclick = () => page(true);
$("#clear").onclick = () => page(historyPage);
$("#lowFilter").onclick = () => page(false, historyPage || $("#status").value !== "Por reponer");
$("#switchMode").onclick = () => {
  mode = mode === "demo" ? "own" : "demo";
  try {
    if (storage) localStorage.setItem(key + "mode", mode);
  } catch { storage = false; }
  page(false);
  toast(mode === "demo" ? "Ejemplo con datos ficticios" : "Tu catálogo está separado del ejemplo");
};
for (const input of document.querySelectorAll(".filters input, .filters select")) input.oninput = drawList;

$("#download").onclick = () => {
  const rows = historyPage
    ? [["Código", "Producto", "Fecha UTC", "Tipo", "Cantidad", "Saldo", "Motivo"],
       ...visible.map(p => [p.sku, p.name, p.date, p.type === "in" ? "Entrada" : "Salida", p.qty, p.balance, p.note])]
    : [["Código", "Producto", "Categoría", "Stock", "Mínimo", "Estado"],
       ...visible.map(p => [p.sku, p.name, p.category, p.stock, p.min, p.status])];
  const blob = new Blob([Estante.csv(rows)], { type: "text/csv;charset=utf-8" });
  const link = element("a");
  link.href = URL.createObjectURL(blob);
  link.download = (mode === "demo" ? "ejemplo-" : "") + (historyPage ? "movimientos" : "inventario") + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
};

const productForm = $("#productForm"), movementForm = $("#movementForm");
const pf = productForm.elements, mf = movementForm.elements;
let editing = null, moving;
function showProduct(p) {
  editing = p?.sku;
  productForm.reset();
  $("#productTitle").textContent = p ? "Editar producto" : "Nuevo producto";
  productForm.querySelector("[role=alert]").textContent = "";
  pf.sku.readOnly = Boolean(p);
  $("#initial").hidden = Boolean(p);
  if (p) {
    for (const field of ["name", "sku", "category", "min"]) pf.namedItem(field).value = p[field];
  }
  $("#productDialog").showModal();
}
$("#create").onclick = () => showProduct();

function preview() {
  const output = $("#preview");
  try {
    const next = Estante.nextBalance(moving.stock, { type: mf.type.value, qty: mf.qty.valueAsNumber });
    output.textContent = "Stock actual: " + fmt.format(moving.stock) + " → Nuevo saldo: " + fmt.format(next);
    output.className = "";
  } catch (error) {
    output.textContent = error.message;
    output.className = "warning";
  }
}
function showMovement(p) {
  moving = p;
  movementForm.reset();
  movementForm.querySelector("[role=alert]").textContent = "";
  $("#item").textContent = p.name + " · " + p.sku;
  preview();
  $("#movementDialog").showModal();
  mf.qty.select();
}
movementForm.oninput = preview;
document.querySelectorAll("[data-close]").forEach(button => {
  button.onclick = () => button.closest("dialog").close();
});

function submit(form, change, message) {
  form.onsubmit = event => {
    event.preventDefault();
    try {
      save(change(spaces[mode]));
    } catch (error) {
      form.querySelector("[role=alert]").textContent = error.message;
      return;
    }
    form.closest("dialog").close();
    if (form === productForm) page(false);
    else render();
    toast(message);
  };
}
submit(productForm, current => {
  const input = Object.fromEntries(new FormData(productForm));
  input.min = pf.min.valueAsNumber;
  return editing ? Estante.edit(current, editing, input) : Estante.add(current, input, pf.initial.valueAsNumber);
}, "Producto guardado");
submit(movementForm, current => Estante.record(current, {
  sku: moving.sku, type: mf.type.value, qty: mf.qty.valueAsNumber, note: mf.note.value
}), "Movimiento registrado");
render();
