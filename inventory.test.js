const test = require("node:test");
const assert = require("node:assert/strict");
const { empty, add, edit, record, report, restore, csv, sample, matches } = require("./inventory.js");

const item = { sku: "bol-01", name: "Bolígrafo", category: "Escritura", min: 5 };
const initial = add(empty(), item, 10);
const out = { sku: "BOL-01", type: "out", qty: 5 };

test("el saldo inicial crea una entrada y normaliza el código", () => {
  assert.equal(initial.products[0].sku, "BOL-01");
  assert.equal(initial.movements.length, 1);
  assert.equal(initial.movements[0].type, "in");
  assert.equal(add(empty(), item).movements.length, 0);
});

test("no se aceptan códigos duplicados, campos vacíos ni cantidades imposibles", () => {
  assert.throws(() => add(initial, { ...item, sku: " BOL-01 " }));
  assert.throws(() => add(empty(), { ...item, name: " " }));
  for (const qty of [-1, NaN, 0.2, 1000000, "10"]) {
    assert.throws(() => add(empty(), item, qty));
    assert.throws(() => record(initial, { ...out, qty }));
  }
});

test("registra mínimos, agotados y entradas sin alterar saldos previos", () => {
  const low = record(initial, out);
  const exhausted = record(low, out);
  const restocked = record(exhausted, { ...out, type: "in", qty: 11 });
  assert.equal(report(initial).total, 10);
  assert.equal(report(low).products[0].status, "Stock bajo");
  assert.equal(report(exhausted).products[0].status, "Agotado");
  assert.equal(report(exhausted).low, 1);
  assert.equal(report(restocked).low, 0);
  assert.deepEqual(report(restocked).movements.map(m => m.balance), [11, 0, 5, 10]);
});

test("impide sobregiros, desbordamientos y movimientos huérfanos", () => {
  assert.throws(() => record(initial, { ...out, qty: 11 }), /disponibles/);
  assert.throws(() => record(initial, { ...out, type: "in", qty: 999999 }));
  assert.throws(() => record(initial, { ...out, sku: "NADA" }));
  assert.throws(() => record(initial, { ...out, type: "invalid" }));
  assert.throws(() => record(initial, { ...out, qty: 0 }));
  assert.equal(report(initial).total, 10);
});

test("editar mantiene el SKU, el saldo y el historial", () => {
  const updated = edit(initial, "BOL-01", { ...item, sku: "otro", min: 15 });
  assert.equal(updated.products[0].sku, "BOL-01");
  assert.equal(report(updated).total, 10);
  assert.equal(report(updated).low, 1);
  assert.deepEqual(updated.movements, initial.movements);
});

test("la búsqueda combina palabras, código y acentos", () => {
  assert.ok(matches(item, "boligrafo 01"));
  assert.ok(matches(item, "BOL ESCRITURA"));
  assert.ok(!matches(item, "lápiz"));
});

test("el CSV escapa comillas, separadores y prefijos de fórmulas", () => {
  assert.equal(csv([['A, "B"', " =2+3", -3]]), '\uFEFF"A, ""B""","\' =2+3","-3"\r\n');
});

test("restaura el ejemplo y rechaza cualquier saldo intermedio negativo", () => {
  const example = sample();
  assert.deepEqual(restore(JSON.stringify(example)), example);
  assert.equal(report(example).low, 3);
  const broken = { ...initial, movements: [{ ...initial.movements[0], type: "out" }, ...initial.movements] };
  assert.throws(() => restore(JSON.stringify(broken)), /disponibles/);
});
