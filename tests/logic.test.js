"use strict";
const assert = require("assert");
const config = require("../config.js");
const app = require("../app.js");

// Ciclo / datas
if (config.area === "seguranca") {
  assert.strictEqual(app.statusForDate(config, "1", "2026-12-24"), "Trabalha", "Tony tipologia 1 em 24/12/2026");
  assert.strictEqual(app.statusForDate(config, "1", "2026-12-26"), "Folga");
  assert.strictEqual(app.statusForDate(config, "1", "2027-01-01"), app.statusForDate(config, "1", "2027-01-01"));
}
for (const t of config.tipologias) {
  const p = config.patterns[t.value];
  assert.strictEqual(p.length, config.cycleDays, "tamanho do ciclo " + t.value);
  assert.ok(/^[TF]+$/.test(p));
}
// Dia 1º sem erro de fuso: diferença de datas é exata
assert.strictEqual(app.diffDays("2026-12-31", "2027-01-01"), 1);
assert.strictEqual(app.diffDays("2024-02-28", "2024-03-01"), 2);

// Meio uso / TRE inteiro / totais
let st = app.emptyState(config.area);
st.entries.push(
  { id: "f1", kind: "credit", type: "Folga", amount: 1, date: "2026-12-01" },
  { id: "a1", kind: "credit", type: "Abono", amount: 4, year: 2026, date: null },
  { id: "t1", kind: "credit", type: "TRE", amount: 8, year: 2026, date: null });
st.entries.push({ id: "u1", kind: "use", type: "Folga", creditId: "f1", amount: 0.5, date: "2026-12-26" });
let b = app.balances(st);
assert.strictEqual(b.folgas, 0.5); assert.strictEqual(b.tre, 8); assert.strictEqual(b.abonos, 4);
assert.strictEqual(app.fmt(b.total), "12,5");
assert.strictEqual(app.fmt(10.5), "10,5");

// Abono manual + alerta de dezembro / ano anterior
assert.ok(app.abonoWarnings(st, "2026-12-10").some(w => w.includes("perto de vencer")));
assert.ok(app.abonoWarnings(st, "2027-01-10").some(w => w.includes("ano anterior")));
assert.strictEqual(app.abonoWarnings(st, "2026-11-10").length, 0);

// Exclusão individual devolve saldo; crédito utilizado é protegido
assert.strictEqual(app.deleteEntry(st, "f1").ok, false);
assert.strictEqual(app.deleteEntry(st, "u1").ok, true);
assert.strictEqual(app.balances(st).folgas, 1);
assert.strictEqual(app.deleteEntry(st, "f1").ok, true);
assert.strictEqual(app.balances(st).folgas, 0);

// Backup válido, inválido e de outra área
const backup = { app: "escala", area: config.area, version: 2, state: st };
assert.strictEqual(app.validateBackup(backup, config.area).ok, true);
assert.strictEqual(app.validateBackup({ ...backup, area: "outra" }, config.area).ok, false);
assert.strictEqual(app.validateBackup({ lixo: true }, config.area).ok, false);
const treHalf = JSON.parse(JSON.stringify(backup));
treHalf.state.entries.push({ id: "u9", kind: "use", type: "TRE", creditId: "t1", amount: 0.5, date: "2026-12-26" });
assert.strictEqual(app.validateBackup(treHalf, config.area).ok, false, "meio TRE deve ser rejeitado");
const badFraction = JSON.parse(JSON.stringify(backup));
badFraction.state.entries.push({ id: "u8", kind: "use", type: "Abono", creditId: "a1", amount: 0.75, date: "2026-12-26" });
assert.strictEqual(app.validateBackup(badFraction, config.area).ok, false, "0,75 deve ser rejeitado");

// Migração do formato antigo da estação
const old = [
  { id: "1", date: "2026-01-01", type: "Feriado", used: false, usedDate: null },
  { id: "2", date: "2026-02-01", type: "Folga", used: true, usedDate: "2026-03-01" },
  { id: "tre-1", type: "TRE", year: "2026", used: false, usedDate: null },
  { id: "ab-1", type: "Abono", name: "Abono 1", year: "2026", used: true, usedDate: "2026-04-01" }];
const mig = app.migrateOld(old, config.area);
const mb = app.balances(mig);
assert.strictEqual(mb.folgas, 1); assert.strictEqual(mb.tre, 1); assert.strictEqual(mb.abonos, 0);
assert.strictEqual(mig.entries.filter(e => e.kind === "use").length, 2);

console.log(`OK testes ${config.area}: ciclo, meio uso, TRE inteiro, abono/alerta, exclusão, backup, migração`);
