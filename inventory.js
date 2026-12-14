// El saldo se calcula a partir del historial. Solo se guardan productos y movimientos.
const Estante = (() => {
  "use strict";

  const LIMIT = 999999;
  const empty = () => ({ version: 1, products: [], movements: [] });

  function field(text, label, limit, optional = false) {
    if (typeof text !== "string" || (!optional && !text.trim()) || text.trim().length > limit) {
      throw new Error(`${label} debe tener entre ${optional ? 0 : 1} y ${limit} caracteres.`);
    }
    return text.trim();
  }

  function units(value, label, least = 0) {
    if (!Number.isInteger(value) || value < least || value > LIMIT) {
      throw new Error(`${label} debe ser un entero entre ${least} y ${LIMIT}.`);
    }
    return value;
  }

  function normalize(text) {
    return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function matches(item, query) {
    const text = normalize([item.name, item.sku, item.category, item.note].join(" "));
    return normalize(query.trim()).split(/\s+/).every(word => text.includes(word));
  }

  function product(input) {
    const sku = field(input.sku, "El código", 22).toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9._-]{0,21}$/.test(sku)) {
      throw new Error("Usa letras A–Z, números, puntos, guiones o guiones bajos. Empieza con una letra o un número.");
    }
    return {
      sku,
      name: field(input.name, "El nombre", 70),
      category: field(input.category, "La categoría", 36),
      min: units(input.min, "El mínimo")
    };
  }

  function status(stock, min) {
    if (stock === 0) return "Agotado";
    return stock <= min ? "Stock bajo" : "Disponible";
  }

  function nextBalance(stock, movement) {
    if (stock === undefined) throw new Error("El producto no existe.");
    const { type, qty } = movement;
    if (type !== "in" && type !== "out") throw new Error("Tipo de movimiento inválido.");
    units(qty, "La cantidad", 1);
    const balance = stock + (type === "in" ? qty : -qty);
    if (balance < 0) throw new Error(`Solo hay ${stock} unidades disponibles.`);
    if (balance > LIMIT) throw new Error(`El saldo no puede superar ${LIMIT} unidades.`);
    return balance;
  }

  function report(state) {
    const catalog = new Map(state.products.map(p => [p.sku, { ...p, stock: 0 }]));
    const movements = state.movements.map(m => {
      const item = catalog.get(m.sku);
      const balance = nextBalance(item?.stock, m);
      item.stock = balance;
      return { ...m, name: item.name, category: item.category, balance };
    });
    let total = 0, low = 0;
    const products = Array.from(catalog.values(), p => {
      total += p.stock;
      if (p.stock <= p.min) low++;
      return { ...p, status: status(p.stock, p.min) };
    });
    return { products, movements: movements.reverse(), total, low };
  }

  function record(state, { sku, type, qty, note = "" }, now = new Date()) {
    const item = report(state).products.find(p => p.sku === sku);
    nextBalance(item?.stock, { type, qty });
    const movement = {
      sku, type, qty, note: field(note, "El motivo", 120, true), date: now.toISOString()
    };
    return { ...state, movements: [...state.movements, movement] };
  }

  function add(state, input, initial = 0, now) {
    const item = product(input);
    if (state.products.some(p => p.sku === item.sku)) throw new Error("El código ya está en uso.");
    units(initial, "El stock inicial");
    const updated = { ...state, products: [...state.products, item] };
    return initial === 0 ? updated : record(updated, {
      sku: item.sku, type: "in", qty: initial, note: "Saldo inicial"
    }, now);
  }

  function edit(state, sku, changes) {
    if (!state.products.some(p => p.sku === sku)) throw new Error("El producto no existe.");
    const item = product({ ...changes, sku });
    return { ...state, products: state.products.map(p => p.sku === sku ? item : p) };
  }

  function restore(raw) {
    const data = JSON.parse(raw);
    if (data?.version !== 1 || !Array.isArray(data.products) || !Array.isArray(data.movements)) {
      throw new Error("Formato no compatible.");
    }
    const codes = new Set();
    const products = data.products.map(input => {
      const p = product(input);
      if (codes.has(p.sku)) throw new Error("Código duplicado.");
      codes.add(p.sku);
      return p;
    });
    const movements = data.movements.map(({ sku, type, qty, note, date }) => {
      if (typeof date !== "string" || !Number.isFinite(Date.parse(date))) {
        throw new Error("Fecha inválida.");
      }
      return { sku, type, qty, note: field(note, "El motivo", 120, true), date };
    });
    const state = { version: 1, products, movements };
    report(state); // Reproduce el libro completo y verifica cada saldo intermedio.
    return state;
  }

  function csv(rows) {
    function cell(value) {
      let text = String(value);
      if (typeof value === "string" && /^\s*[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return "\uFEFF" + rows.map(row => row.map(cell).join(",")).join("\r\n") + "\r\n";
  }

  function sample(now = new Date()) {
    const examples = [
      ["CUA-001", "Cuaderno punteado A5", "Cuadernos", 10, 42],
      ["ESC-002", "Marcador pastel", "Escritura", 12, 22],
      ["PAP-003", "Papel bond A4", "Papelería", 8, 26],
      ["ADH-004", "Cinta de papel", "Adhesivos", 5, 8],
      ["ESC-005", "Bolígrafo de gel", "Escritura", 20, 56],
      ["ACC-006", "Tijeras de oficina", "Accesorios", 4, 12],
      ["CUA-007", "Libreta de bolsillo", "Cuadernos", 10, 7],
      ["PAP-008", "Notas adhesivas", "Papelería", 8, 24]
    ];
    let state = empty();
    const ago = minutes => new Date(now.getTime() - minutes * 60000);
    for (const [sku, name, category, min, stock] of examples) {
      state = add(state, { sku, name, category, min }, stock, ago(2880));
    }
    state = record(state, { sku: "ADH-004", type: "out", qty: 8, note: "Pedido de oficina" }, ago(530));
    state = record(state, { sku: "ESC-002", type: "out", qty: 16, note: "Venta en tienda" }, ago(125));
    return record(state, { sku: "CUA-001", type: "in", qty: 6, note: "Entrega de proveedor" }, ago(25));
  }

  return { empty, matches, nextBalance, report, record, add, edit, restore, csv, sample };
})();

if (typeof module !== "undefined") module.exports = Estante;
