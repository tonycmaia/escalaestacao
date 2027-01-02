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

// 2.1.0: normalização de dados antigos, férias, observação, equipe no backup
const oldState = { version: 2, area: config.area,
  settings: { tipologia: "1", fontSize: "normal", lastBackup: null },
  entries: [{ id: "f9", kind: "credit", type: "Folga", amount: 1, date: "2026-12-01" }] };
const oldBackup = { app: "escala", area: config.area, version: 2, state: JSON.parse(JSON.stringify(oldState)) };
const oldOk = app.validateBackup(oldBackup, config.area);
assert.strictEqual(oldOk.ok, true, "backup antigo sem campos novos deve importar");
assert.deepStrictEqual(oldOk.state.observations, {});
assert.deepStrictEqual(oldOk.state.vacations, []);
assert.deepStrictEqual(oldOk.state.team, []);
assert.strictEqual(oldOk.state.settings.postoId, null);
assert.deepStrictEqual(oldOk.state.postos, []);

let st2 = app.emptyState(config.area);
st2.observations["2027-01-10"] = "Plantão trocado";
st2.vacations.push({ id: "v1", aquisitivo: 2026, periods: [{ start: "2027-01-01", days: 10 }, { start: "2027-07-01", days: 10 }] });
st2.team.push({ id: "m1", name: "Fulano", inspetoria: "CLI", tipologia: "1" });
st2.settings.inspetoria = "CLI";
const newBackup = { app: "escala", area: config.area, version: 2, state: JSON.parse(JSON.stringify(st2)) };
const newOk = app.validateBackup(newBackup, config.area);
assert.strictEqual(newOk.ok, true, "backup novo deve importar");
assert.strictEqual(newOk.state.observations["2027-01-10"], "Plantão trocado");
assert.strictEqual(newOk.state.vacations.length, 1);
assert.strictEqual(newOk.state.team[0].name, "Fulano");
assert.strictEqual(newOk.state.postos.length, 1, "inspetoria antiga vira posto");
assert.strictEqual(newOk.state.postos[0].name, "CLI");
assert.strictEqual(newOk.state.team[0].postoId, newOk.state.postos[0].id);
assert.strictEqual(newOk.state.team[0].matricula, "", "agente antigo sem matrícula é válido");
assert.strictEqual(newOk.state.settings.postoId, newOk.state.postos[0].id);
assert.strictEqual(newOk.state.settings.inspetoria, undefined);
assert.ok(app.vacationOn(st2, "2027-01-01") && app.vacationOn(st2, "2027-01-10"));
assert.strictEqual(app.vacationOn(st2, "2027-01-11"), null);
const badObs = JSON.parse(JSON.stringify(newBackup)); badObs.state.observations = [];
assert.strictEqual(app.validateBackup(badObs, config.area).ok, false);
const dirty = app.normalizeState({ version: 2, area: config.area, settings: {}, entries: [],
  observations: { "2027-01-01": "ok", "lixo": "x", "2027-01-02": "  " },
  vacations: [{ id: "v", start: "2027-02-10", end: "2027-02-01" }, { id: "v2", start: "2027-03-01", end: "2027-03-05" },
    { id: "v3", aquisitivo: 2026, periods: [{ start: "2027-01-05", days: 18 }, { start: "2027-08-01", days: 12 }, { start: "2027-12-01", days: 5 }] },
    { id: "v4", aquisitivo: 2027, periods: [{ start: "lixo", days: 10 }] }],
  team: [{ id: "a", name: "A", inspetoria: "CLI", tipologia: "2" }, { id: "b", name: "" }] }, config.area);
assert.deepStrictEqual(Object.keys(dirty.observations), ["2027-01-01"]);
assert.strictEqual(dirty.vacations.length, 2, "inválidas fora, antiga convertida, nova mantida");
assert.strictEqual(dirty.team.length, 1);
if (config.equipe) {
  const working = app.workingTipologias(config, "2026-12-24");
  assert.ok(working.includes("1"), "tipologia 1 trabalha em 24/12/2026");
  const day = app.teamOnDay(newOk.state, config, newOk.state.postos[0].id, "2026-12-24");
  assert.ok(day.some(g => g.tipologia === "1" && g.members.some(m => m.name === "Fulano")));
  assert.ok(day.every(g => working.includes(g.tipologia)));
}
console.log(`OK testes 2.1.0 ${config.area}: backup antigo/novo, férias, observação, equipe`);

// 2.1.1: férias por período aquisitivo, até 2 períodos, conversão do modelo antigo
assert.strictEqual(app.vacationDaysTotal(st2.vacations[0]), 20);
assert.strictEqual(app.vacationPeriodEnd(st2.vacations[0].periods[0]), "2027-01-10");
assert.strictEqual(app.addDays("2027-01-01", 9), "2027-01-10");
assert.strictEqual(app.addDays("2026-12-28", 9), "2027-01-06");
assert.ok(app.vacationOn(st2, "2027-07-10"), "2º período cobre o dia");
assert.strictEqual(app.vacationOn(st2, "2027-07-11"), null);
assert.strictEqual(app.vacationOn(st2, "2027-01-05").aquisitivo, 2026);
const conv = app.normalizeVacation({ id: "old", start: "2027-02-01", end: "2027-02-20" });
assert.deepStrictEqual(conv, { id: "old", aquisitivo: 2027, periods: [{ start: "2027-02-01", days: 20 }] });
assert.strictEqual(app.normalizeVacation({ id: "x", start: "2027-02-20", end: "2027-02-01" }), null);
assert.strictEqual(dirty.vacations.find(v => v.id === "v2").periods[0].days, 5, "antiga vira 5 dias");
assert.strictEqual(dirty.vacations.find(v => v.id === "v3").periods.length, 2, "no máximo 2 períodos");
// backup com modelo antigo de férias importa convertendo
const oldVacBackup = { app: "escala", area: config.area, version: 2, state: {
  version: 2, area: config.area, settings: {}, entries: [], observations: {}, team: [],
  vacations: [{ id: "ov", start: "2027-01-01", end: "2027-01-10" }] } };
const ovOk = app.validateBackup(oldVacBackup, config.area);
assert.strictEqual(ovOk.ok, true);
assert.deepStrictEqual(ovOk.state.vacations[0].periods, [{ start: "2027-01-01", days: 10 }]);
console.log(`OK testes 2.1.1 ${config.area}: férias aquisitivo/2 períodos, conversão antiga`);

// 2.1.2: abono pecuniário (10 + 10), campo preservado no backup/normalização
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:10},{start:"2027-07-01",days:10}]), true);
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:20},{start:"2027-07-01",days:10}]), false);
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:10}]), false);
assert.strictEqual(app.isAbonoPecuniarioPeriods([{start:"2027-01-01",days:18},{start:"2027-07-01",days:12}]), false);
const abonoVac = app.normalizeVacation({ id:"ab", aquisitivo:2026, abonoPecuniario:true,
  periods:[{start:"2027-01-04",days:10},{start:"2027-07-05",days:10}] });
assert.strictEqual(abonoVac.abonoPecuniario, true, "campo abonoPecuniario preservado");
const semCampo = app.normalizeVacation({ id:"sc", aquisitivo:2026,
  periods:[{start:"2027-01-04",days:10},{start:"2027-07-05",days:10}] });
assert.strictEqual(semCampo.abonoPecuniario, undefined, "férias antigas sem campo funcionam");
let stAbono = app.emptyState(config.area);
stAbono.vacations.push(abonoVac);
const abonoBackup = { app:"escala", area:config.area, version:2, state:JSON.parse(JSON.stringify(stAbono)) };
const abonoOk = app.validateBackup(abonoBackup, config.area);
assert.strictEqual(abonoOk.ok, true);
assert.strictEqual(abonoOk.state.vacations[0].abonoPecuniario, true, "backup leva abono pecuniário");
console.log(`OK testes 2.1.2 ${config.area}: abono pecuniário 10+10, campo no backup`);

// 2.1.3: postos de trabalho cadastrados, agentes com matrícula, conversão antiga
let st3 = app.emptyState(config.area);
assert.deepStrictEqual(st3.postos, [], "nenhum posto vem pré-salvo");
assert.strictEqual(st3.settings.postoId, null);
st3.postos.push({ id: "p1", name: "Ceilândia Norte" }, { id: "p2", name: "Ceilândia Sul" });
st3.settings.postoId = "p1";
st3.team.push(
  { id: "a1", name: "Zeca", matricula: "12345", postoId: "p1", tipologia: "1" },
  { id: "a2", name: "Ana", matricula: "67890", postoId: "p1", tipologia: "1" },
  { id: "a3", name: "Beto", matricula: "", postoId: "p2", tipologia: "Adv" });
const postoBackup = { app: "escala", area: config.area, version: 2, state: JSON.parse(JSON.stringify(st3)) };
const postoOk = app.validateBackup(postoBackup, config.area);
assert.strictEqual(postoOk.ok, true, "backup com postos importa");
assert.strictEqual(postoOk.state.postos.length, 2);
assert.strictEqual(postoOk.state.team.find(t => t.id === "a1").matricula, "12345");
assert.strictEqual(postoOk.state.settings.postoId, "p1");
const badPostos = JSON.parse(JSON.stringify(postoBackup)); badPostos.state.postos = {};
assert.strictEqual(app.validateBackup(badPostos, config.area).ok, false);
// conversão: equipe antiga com inspetoria em texto, sem postos, sem matrícula
const legacy = app.normalizeState({ version: 2, area: config.area,
  settings: { tipologia: "2", inspetoria: "Ceilândia Norte" }, entries: [],
  team: [{ id: "x1", name: "Maria", inspetoria: "Ceilândia Norte", tipologia: "2" },
         { id: "x2", name: "João", inspetoria: "ceilândia norte", tipologia: "3" },
         { id: "x3", name: "Sem posto", tipologia: "1" }] }, config.area);
assert.strictEqual(legacy.postos.length, 1, "nomes iguais (caixa diferente) viram um posto só");
assert.strictEqual(legacy.team.length, 2, "agente sem posto sai, demais ficam");
assert.ok(legacy.team.every(t => t.postoId === legacy.postos[0].id && t.matricula === ""));
assert.strictEqual(legacy.settings.postoId, legacy.postos[0].id);
// equipe do dia: só tipologias que trabalham, agentes em ordem alfabética
const working3 = app.workingTipologias(config, "2026-12-24");
const day3 = app.teamOnDay(postoOk.state, config, "p1", "2026-12-24");
assert.ok(day3.every(g => working3.includes(g.tipologia)));
const g1 = day3.find(g => g.tipologia === "1");
if (g1) assert.deepStrictEqual(g1.members.map(m => m.name), ["Ana", "Zeca"], "ordem alfabética");
assert.ok(day3.every(g => g.members.every(m => m.postoId === "p1")), "só agentes do posto escolhido");
console.log(`OK testes 2.1.3 ${config.area}: postos, matrícula, conversão antiga, equipe do dia`);

// 2.1.4: modal do posto só lista tipologias com agentes incluídos
const groupsP1 = app.postoGroups(postoOk.state, "p1", config.tipologias);
assert.deepStrictEqual(groupsP1.map(g => g.tip), ["1"], "tipologias vazias ocultas no posto");
assert.deepStrictEqual(groupsP1[0].members.map(m => m.name), ["Ana", "Zeca"], "ordem alfabética no grupo");
const groupsP2 = app.postoGroups(postoOk.state, "p2", config.tipologias);
assert.deepStrictEqual(groupsP2.map(g => g.tip), ["Adv"], "Adv aparece só quando tem agente");
assert.deepStrictEqual(app.postoGroups(postoOk.state, "inexistente", config.tipologias), [],
  "posto vazio não lista tipologia nenhuma");
console.log(`OK testes 2.1.4 ${config.area}: tipologias vazias ocultas no modal do posto`);

// 2.1.5: seleção rápida da tela Escala é temporária; padrão das
// Configurações vale ao abrir e não é sobrescrito pela alternância
const stSel = JSON.parse(JSON.stringify(postoOk.state));
stSel.settings.postoId = "p1"; stSel.settings.tipologia = "1";
assert.deepStrictEqual(app.resolveSelection(stSel, config, null),
  { postoId: "p1", tipologia: "1" }, "sem sessão, vale o padrão salvo");
assert.deepStrictEqual(app.resolveSelection(stSel, config, { postoId: "p2", tipologia: "Adv" }),
  { postoId: "p2", tipologia: "Adv" }, "alternância rápida muda posto e tipologia");
assert.strictEqual(stSel.settings.postoId, "p1", "padrão de posto não é sobrescrito");
assert.strictEqual(stSel.settings.tipologia, "1", "padrão de tipologia não é sobrescrito");
assert.deepStrictEqual(app.resolveSelection(stSel, config, { postoId: "excluido", tipologia: "9" }),
  { postoId: "p1", tipologia: "1" }, "seleção inválida volta ao padrão");
assert.strictEqual(app.selectionLabel(stSel, config, { postoId: "p2", tipologia: "Adv" }),
  "Ceilândia Sul · Adv", "cabeçalho com posto e Adv");
const stSemPosto = app.emptyState(config.area);
stSemPosto.settings.tipologia = "1";
assert.strictEqual(app.selectionLabel(stSemPosto, config, null),
  "Tipologia 1 · inclua sua estação em Configurações", "sem posto, orientação curta");
console.log(`OK testes 2.1.5 ${config.area}: seleção rápida temporária, padrão preservado, cabeçalho`);
// 2.2.0 migração automática entre endereços (aviso no endereço antigo, dados no fragmento)
{
  const st = app.emptyState(config.area);
  st.settings.tipologia = "1";
  st.observations = { "2027-01-05": "Observação com acentuação e ç" };
  const code = app.encodeMigration(st);
  assert.ok(/^[A-Za-z0-9_-]+$/.test(code), "código seguro para fragmento de URL");
  const back = app.decodeMigration(code, config.area);
  assert.strictEqual(back.observations["2027-01-05"], "Observação com acentuação e ç", "dados sobrevivem à migração");
  assert.strictEqual(app.decodeMigration(code, "outra-area"), null, "área errada é recusada");
  assert.strictEqual(app.decodeMigration("lixo!!!", config.area), null, "código inválido não quebra");
  // Estado antigo 2.0.x (sem postos/observações) migra e normaliza sem perda
  const old = { version: 2, area: config.area, settings: { tipologia: "1" }, entries: [], vacations: [] };
  const backOld = app.decodeMigration(app.encodeMigration(old), config.area);
  assert.ok(backOld && Array.isArray(backOld.postos), "estado 2.0.x migra normalizado");
  assert.strictEqual(app.isOldAddress("tonycmaia.github.io"), true);
  assert.strictEqual(app.isOldAddress("escalacso.pages.dev"), false);
  assert.strictEqual(app.isOldAddress("desenvolvimento.escalacso.pages.dev"), false);
}
console.log(`OK testes 2.2.0 ${config.area}: migração automática de dados entre endereços`);

// 2.2.1: dias fora do mês exibido ganham a cor da escala bem clarinha
{
  const fs = require("fs"), path = require("path");
  const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const cssSrc = fs.readFileSync(path.join(__dirname, "..", "style.css"), "utf8");
  assert.ok(appSrc.includes('class="day inactive ${st === "Folga" ? "off" : "work"}"'),
    "dia fora do mês recebe classe work/off pela escala");
  assert.ok(cssSrc.includes(".day.inactive.work{") && cssSrc.includes(".day.inactive.off{"),
    "cores clarinhas para trabalho e folga fora do mês");
}
console.log(`OK testes 2.2.1 ${config.area}: dias fora do mês com cor clarinha da escala`);

// 2.2.2 anti-loop de migração: quem já migrou redireciona, sem aviso repetido
{
  assert.strictEqual(app.migrationDecision("tonycmaia.github.io", false), "notice", "primeira abertura antiga mostra o aviso");
  assert.strictEqual(app.migrationDecision("tonycmaia.github.io", true), "redirect", "já migrou: redireciona, sem loop do aviso");
  assert.strictEqual(app.migrationDecision("escalacso.pages.dev", false), "none");
  assert.strictEqual(app.migrationDecision("escalaestacao.pages.dev", true), "none");
  const stNovo = app.emptyState(config.area); stNovo.updatedAt = 2000;
  const stAntigo = app.emptyState(config.area); stAntigo.updatedAt = 1000;
  assert.strictEqual(app.shouldImportMigration(stNovo, stAntigo), false, "dado antigo não apaga o registrado no novo");
  assert.strictEqual(app.shouldImportMigration(stAntigo, stNovo), true, "registro mais novo no antigo é aproveitado");
  assert.strictEqual(app.shouldImportMigration(null, stAntigo), true, "sem dado local, importa");
  assert.strictEqual(app.shouldImportMigration(stNovo, null), false);
  const payload = app.decodeMigrationPayload(app.encodeMigration(stNovo, true), config.area);
  assert.strictEqual(payload.avisoAtalho, true, "chegada migrada pede instrução de trocar o atalho");
  assert.strictEqual(payload.state.updatedAt, 2000);
  const semAviso = app.decodeMigrationPayload(app.encodeMigration(stNovo), config.area);
  assert.strictEqual(semAviso.avisoAtalho, false);
}
console.log(`OK testes 2.2.2 ${config.area}: anti-loop de migração e troca de atalho`);

// 2.2.3 matrícula: teclado alfanumérico (padrão 1950-X) e fora do modal do dia
{
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "app.js"), "utf8");
  assert.ok(!src.includes('inputmode="numeric"'), "matrícula não abre só teclado numérico");
  assert.ok(src.includes('autocapitalize="characters"'), "matrícula com letra maiúscula");
  assert.ok(/function agentLabel\(m2\) \{\s*return m2\.name;/.test(src), "modal do dia lista só o nome, sem matrícula");
  assert.ok(src.includes("Matrícula ${esc(m2.matricula)}"), "matrícula continua visível no modal do posto");
}
console.log(`OK testes 2.2.3 ${config.area}: matrícula alfanumérica e fora do modal do dia`);

// Extrato: disponíveis em cima, utilizações embaixo, sem crédito esgotado
{
  const st2 = app.emptyState(config.area);
  st2.entries.push(
    { id: "u9", kind: "use", type: "Folga", creditId: "f9", amount: 1, date: "2027-01-10", createdAt: "2027-01-10" },
    { id: "f9", kind: "credit", type: "Folga", amount: 1, date: "2026-12-01", createdAt: "2026-12-01" },
    { id: "a9", kind: "credit", type: "Abono", amount: 5, year: 2027, date: null, createdAt: "2027-01-02" },
    { id: "f8", kind: "credit", type: "Folga", amount: 1, date: "2027-01-10", createdAt: "2027-01-10" });
  assert.deepStrictEqual(app.extratoEntries(st2).map(e => e.id), ["a9", "f8", "u9"],
    "crédito totalmente utilizado sai dos adquiridos e fica só como utilização embaixo");
  // Uso parcial: crédito continua em cima com o restante; parte usada vai para baixo
  st2.entries.push(
    { id: "fp", kind: "credit", type: "Feriado", amount: 1, date: "2026-11-02", createdAt: "2026-11-02" },
    { id: "up", kind: "use", type: "Feriado", creditId: "fp", amount: 0.5, date: "2027-01-05", createdAt: "2027-01-05" });
  assert.deepStrictEqual(app.extratoEntries(st2).map(e => e.id), ["fp", "a9", "f8", "up", "u9"],
    "disponíveis cronológicos em cima (incl. parcial), utilizações cronológicas embaixo");
  assert.strictEqual(app.remaining(st2, st2.entries.find(e => e.id === "fp")), 0.5,
    "parcial mostra quantidade restante disponível");
  assert.strictEqual(app.creditOriginLabel(st2.entries[1]), "Folga adquirida em 01/12/2026");
  assert.strictEqual(app.creditOriginLabel(st2.entries[2]), "Abono 2027");
  assert.ok(!app.creditOriginLabel(st2.entries[1]).includes("saldo"), "origem sem saldo zero");
  // Extrato completo: tudo intercalado em ordem cronológica, inclusive
  // o crédito esgotado (f9) na data da aquisição e a utilização (u9) na dela
  assert.deepStrictEqual(app.extratoCompletoEntries(st2).map(e => e.id),
    ["fp", "f9", "a9", "up", "f8", "u9"],
    "extrato completo cronológico: entra, sai, uma seguida da outra");
}
