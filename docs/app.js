/* SIGH-CG — Protótipo PWA Offline-First (Vanilla JS)
   Persistência: localStorage (chave abaixo). Sem servidor: ideal para demonstração
   e para a realidade de conectividade da Casa da Glória. */
'use strict';
const DB_KEY = 'sighcg.db.v1';
const COTA_TURNO = 30;
const TARIFAS = { 'inteira': 2000, 'meia': 1000, 'isento': 0, // centavos
  'externo': 18000, 'ufmg-lazer': 7000, 'ufmg-trabalho': 0 };
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (t = '') => String(t).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const hoje = () => new Date().toISOString().slice(0, 10);
const protocolo = (p) => `${p}-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const noites = (a, b) => Math.max(1, Math.round((new Date(b) - new Date(a)) / 86400000) || 1);

/* ---------- Seed / persistência ---------- */
function seed() {
  const leitos = [];
  const add = (ala, quarto, n) => { for (let i = 1; i <= n; i++) leitos.push({ id: `${quarto.split(' ').pop()}-${i}`, ala, quarto, status: 'livre', hospede: '', ref: '' }); };
  add('Feminina', 'Quarto F1', 4); add('Feminina', 'Quarto F2', 4);
  add('Masculina', 'Quarto M1', 4); add('Masculina', 'Quarto M2', 4);
  add('Casal/Família', 'Quarto Colonial C1', 2);
  const set = (id, status, hospede, ref) => { const l = leitos.find((x) => x.id === id); Object.assign(l, { status, hospede, ref }); };
  set('F1-1', 'ocupado-academico', 'Aluna de Campo (exemplo)', 'VOU-2026-DEMO');
  set('M1-1', 'ocupado-academico', 'Aluno de Campo (exemplo)', 'VOU-2026-DEMO');
  set('C1-1', 'ocupado-turista', 'Casal Visitante (exemplo)', 'VOU-2026-TUR1');
  set('F2-1', 'limpeza', '', ''); set('M2-4', 'manutencao', '', '');
  return { leitos,
    ingressos: [{ protocolo: 'VIS-2026-DEMO', nome: 'Visitante Exemplo', data: hoje(), turno: 'manha', tipo: 'inteira', qtd: 1, valor: 2000, status: 'emitido', criadoEm: Date.now() }],
    vouchers: [{ protocolo: 'VOU-2026-DEMO', nome: 'Turma GEOL-402 (exemplo)', perfil: 'turma-campo', leito: 'F1-1/M1-1', valor: 0, status: 'hospedado', criadoEm: Date.now() }],
    eventos: [], movimentacoes: [{ quando: new Date().toLocaleString('pt-BR'), protocolo: 'VOU-2026-DEMO', tipo: 'check-in', detalhe: 'Chave 07 + enxoval completo entregues' }],
    offlineSimulado: false };
}
let db;
try { db = JSON.parse(localStorage.getItem(DB_KEY)) || seed(); } catch { db = seed(); }
const salvar = () => localStorage.setItem(DB_KEY, JSON.stringify(db));
const toast = (msg) => { const t = $('#toast'); t.textContent = msg; t.classList.remove('oculto'); setTimeout(() => t.classList.add('oculto'), 3400); };

/* ---------- QR Code real em <canvas> (lib local qrcode.js, sem internet) ---------- */
function pintarQR(canvas, texto) {
  try {
    const qr = qrcode(0, 'M'); qr.addData(texto); qr.make(); // eslint-disable-line no-undef
    const n = qr.getModuleCount(), tam = 252, cel = tam / n, ctx = canvas.getContext('2d');
    canvas.width = canvas.height = tam; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tam, tam); ctx.fillStyle = '#111';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect(c * cel, r * cel, Math.ceil(cel), Math.ceil(cel));
  } catch { const ctx = canvas.getContext('2d'); canvas.width = canvas.height = 252; ctx.font = '14px monospace'; ctx.fillText(texto, 8, 126); }
}

/* ---------- PIX simulado (confirmação manual, sem sair do aparelho) ---------- */
function solicitarPagamento(form, valorCentavos, aoConfirmar) {
  if (db.offlineSimulado) toast('📴 Offline: pagamento ficará pendente de sincronização.');
  if (valorCentavos <= 0) { aoConfirmar(); return; }
  const caixa = $('[data-pix]', form); caixa.classList.remove('oculto');
  caixa.innerHTML = `<strong>PIX simulado — ${BRL.format(valorCentavos / 100)}</strong>
    <p>Aponte a câmera (simulação). Nenhum valor real é cobrado.</p><canvas aria-label="QR Code PIX simulado"></canvas>
    <div class="acoes"><button type="button" class="btn primario" id="pixOk">✅ Já paguei (simular confirmação)</button>
    <button type="button" class="btn secundario" id="pixNao">Cancelar</button></div>`;
  pintarQR($('canvas', caixa), `PIX-SIMULADO|SIGH-CG|${valorCentavos}|${Date.now()}`);
  $('#pixOk', caixa).onclick = () => { caixa.classList.add('oculto'); aoConfirmar(); };
  $('#pixNao', caixa).onclick = () => caixa.classList.add('oculto');
  caixa.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ---------- Navegação: 2 jornadas / 5 abas ---------- */
const JORNADAS = { publico: [['visita', '🎟️ Visitação'], ['hospedagem', '🛏️ Hospedagem'], ['eventos', '🏢 Espaços PJ']],
  inst: [['turmas', '🎒 Turmas de Campo'], ['operacao', '🛎️ Operação']] };
let jornada = 'publico';
function mostrarAba(id) {
  $$('.painel').forEach((p) => p.classList.toggle('oculto', p.id !== `tab-${id}`));
  $$('#tabs button').forEach((b) => b.classList.toggle('ativo', b.dataset.aba === id));
}
function renderAbas() {
  $('#tabs').innerHTML = JORNADAS[jornada].map(([id, rot]) => `<button type="button" data-aba="${id}">${rot}</button>`).join('');
  $$('#tabs button').forEach((b) => b.onclick = () => mostrarAba(b.dataset.aba));
  $('#jPublico').classList.toggle('ativo', jornada === 'publico');
  $('#jInst').classList.toggle('ativo', jornada === 'inst');
  mostrarAba(JORNADAS[jornada][0][0]);
}
$('#jPublico').onclick = () => { jornada = 'publico'; renderAbas(); };
$('#jInst').onclick = () => { jornada = 'inst'; renderAbas(); };

/* ---------- Renderizações ---------- */
function cotaUsada(data, turno) { return db.ingressos.filter((i) => i.data === data && i.turno === turno && i.status !== 'cancelado').reduce((s, i) => s + (+i.qtd || 1), 0); }
function renderCota() {
  const f = $('#formVisita'), data = f.data.value || hoje(), turno = f.turno.value, usada = cotaUsada(data, turno);
  $('#cotaInfo').textContent = `Vagas neste turno: ${usada}/${COTA_TURNO} ocupadas · ${Math.max(0, COTA_TURNO - usada)} restantes`;
}
function renderLeitosSelect() {
  const livres = db.leitos.filter((l) => l.status === 'livre');
  $('#selectLeito').innerHTML = livres.length ? livres.map((l) => `<option value="${l.id}">${l.id} — Ala ${l.ala} · ${l.quarto}</option>`).join('') : '<option value="">Sem leitos livres no momento</option>';
}
function cartaoQR(item, titulo, linhas) {
  return `<article class="bilhete"><h3>${titulo}</h3><p class="protocolo">${esc(item.protocolo)}</p>
    ${linhas.map((l) => `<p>${l}</p>`).join('')}<canvas data-qr="${esc(item.protocolo)}" aria-label="QR Code ${esc(item.protocolo)}"></canvas>
    <div class="acoes"><button class="btn secundario mini" data-png="${esc(item.protocolo)}" type="button">💾 Salvar Ingresso Offline (PNG)</button>
    <button class="btn secundario mini" onclick="window.print()" type="button">🖨️ Imprimir</button>
    <button class="btn primario mini" data-portaria="${esc(item.protocolo)}" type="button">🚪 Usar na Portaria</button></div></article>`;
}
function ativarCartoes(raiz) { // pinta QRs e liga botões de qualquer cartão emitido (resultado ou lista)
  $$('canvas[data-qr]', raiz).forEach((cv) => pintarQR(cv, cv.dataset.qr));
  $$('[data-png]', raiz).forEach((b) => b.onclick = () => {
    const cv = $(`canvas[data-qr="${CSS.escape(b.dataset.png)}"]`, raiz.closest('main') || document);
    const a = document.createElement('a'); a.download = `${b.dataset.png}.png`; a.href = cv.toDataURL('image/png'); a.click();
    toast('Ingresso salvo como PNG — funciona offline na portaria.');
  });
  $$('[data-portaria]', raiz).forEach((b) => b.onclick = () => usarNaPortaria(b.dataset.portaria));
}
function renderMeus() {
  const itens = [
    ...db.ingressos.map((i) => ({ ...i, _t: '🎟️ Bilhete de Visitação', _l: [`<strong>${esc(i.nome)}</strong>`, `${i.data} · ${i.turno === 'manha' ? 'Manhã 09h–12h' : 'Tarde 14h–17h'} · ${esc(i.tipo)} · ${BRL.format(i.valor / 100)}`, `Situação: ${esc(i.status)}`] })),
    ...db.vouchers.map((v) => ({ ...v, _t: '🛏️ Voucher de Hospedagem', _l: [`<strong>${esc(v.nome)}</strong>`, `Perfil: ${esc(v.perfil)} · Leito: ${esc(v.leito || '—')}`, `${v.checkin || ''} → ${v.checkout || ''} · ${BRL.format((v.valor || 0) / 100)}`, `Situação: ${esc(v.status)}`] })),
    ...db.eventos.map((e) => ({ ...e, _t: '🏢 Manifestação de Interesse (PJ)', _l: [`<strong>${esc(e.razao)}</strong> · CNPJ ${esc(e.cnpj)}`, `${esc(e.espaco)} · ${e.data} · ${e.publico} pessoas`, `Situação: ${esc(e.status)} · Registrado em ${esc(e.carimbo)}`] })),
  ].sort((a, b) => b.criadoEm - a.criadoEm);
  $('#meusItens').innerHTML = itens.length ? itens.map((i) => cartaoQR(i, i._t, i._l)).join('') : '<p class="ajuda">Nada emitido ainda.</p>';
  ativarCartoes($('#meusItens'));
}
const STATUS_ROT = { 'livre': '🟢 Livre/Limpo', 'limpeza': '🟡 Aguardando Limpeza', 'ocupado-academico': '🔵 Ocupado (Acadêmico/Campo)', 'ocupado-turista': '🟣 Ocupado (Turista/Evento)', 'manutencao': '🔴 Manutenção' };
function renderRack() {
  const alas = [...new Set(db.leitos.map((l) => l.ala))];
  $('#rack').innerHTML = alas.map((ala) => `<div class="ala"><h4>Ala ${ala}</h4><div class="leitos">${db.leitos.filter((l) => l.ala === ala).map((l) =>
    `<button type="button" class="leito ${l.status}" data-leito="${l.id}">${l.id}<small>${STATUS_ROT[l.status].split(' ').slice(1).join(' ')}</small></button>`).join('')}</div></div>`).join('');
  $$('#rack [data-leito]').forEach((b) => b.onclick = () => detalheLeito(b.dataset.leito));
}
function detalheLeito(id) {
  const l = db.leitos.find((x) => x.id === id); if (!l) return;
  let acao = '';
  if (l.status === 'limpeza') acao = `<button class="btn primario" id="acaoLeito" type="button">🧹 Higienização e Troca de Enxoval Concluídas</button>`;
  else if (l.status === 'livre') acao = `<button class="btn secundario" id="acaoLeito" type="button">🔧 Colocar em manutenção</button>`;
  else if (l.status === 'manutencao') acao = `<button class="btn primario" id="acaoLeito" type="button">✅ Liberar manutenção (leito limpo)</button>`;
  else acao = `<p class="ajuda">Check-out deve ser feito na Portaria para gerar a ordem de limpeza automaticamente.</p>`;
  $('#leitoDetalhe').innerHTML = `<div class="resultado-ok"><strong>Leito ${l.id}</strong> — Ala ${l.ala} · ${l.quarto}<br>Situação: ${STATUS_ROT[l.status]}${l.hospede ? `<br>Hóspede: ${esc(l.hospede)} (${esc(l.ref)})` : ''}<div class="acoes">${acao}</div></div>`;
  const btn = $('#acaoLeito'); if (!btn) return;
  btn.onclick = () => {
    if (l.status === 'limpeza') { l.status = 'livre'; registrar(l.ref || l.id, 'governanca', `Leito ${l.id}: higienização e enxoval concluídos`); toast(`Leito ${l.id} limpo e livre 🟢`); }
    else if (l.status === 'livre') { l.status = 'manutencao'; toast(`Leito ${l.id} em manutenção 🔴`); }
    else if (l.status === 'manutencao') { l.status = 'livre'; toast(`Leito ${l.id} liberado 🟢`); }
    salvar(); renderAll(); detalheLeito(id);
  };
}
function registrar(cod, tipo, detalhe) { db.movimentacoes.unshift({ quando: new Date().toLocaleString('pt-BR'), protocolo: cod, tipo, detalhe }); }
function renderHistorico() {
  $('#historico').innerHTML = db.movimentacoes.slice(0, 20).map((m) => `<li><strong>${esc(m.quando)}</strong> — ${esc(m.tipo)} · <code>${esc(m.protocolo)}</code>: ${esc(m.detalhe)}</li>`).join('') || '<li>Sem movimentações.</li>';
}
function renderAtalhos() {
  const itens = [...db.ingressos, ...db.vouchers].filter((i) => ['emitido', 'hospedado'].includes(i.status));
  $('#atalhosPortaria').innerHTML = itens.length ? itens.map((i) => `<button type="button" class="chip" data-cod="${esc(i.protocolo)}">${esc(i.protocolo)}</button>`).join('') : '<span class="ajuda">Nenhum código ativo.</span>';
  $$('#atalhosPortaria [data-cod]').forEach((b) => b.onclick = () => { $('#codigoPortaria').value = b.dataset.cod; validarPortaria(); });
}
function renderEventosOp() {
  $('#listaEventosOp').innerHTML = db.eventos.length ? db.eventos.map((e) => `<div class="evento-op">
    <strong>${esc(e.razao)}</strong> <span class="tag">${esc(e.status)}</span><br><small>${esc(e.protocolo)} · ${esc(e.espaco)} · ${e.data} · ${e.publico} pessoas · ${esc(e.carimbo)}</small>
    <div class="acoes" style="justify-content:flex-start"><button class="btn primario mini" data-aprovar="${esc(e.protocolo)}" type="button">Aprovar</button>
    <button class="btn secundario mini" data-indeferir="${esc(e.protocolo)}" type="button">Indeferir</button></div>
    <fieldset><legend>Checklist de vistoria</legend>
      ${['Vistoria pré-evento: estrutura e segurança OK', 'Vistoria pré-evento: limpeza OK', 'Vistoria pós-evento: sem danos ao patrimônio', 'Vistoria pós-evento: limpeza e descarte OK'].map((c) =>
        `<label class="radio"><input type="checkbox" data-vistoria="${esc(e.protocolo)}" value="${c}" ${(e.vistoria || []).includes(c) ? 'checked' : ''}> ${c}</label>`).join('')}
    </fieldset></div>`).join('') : '<p class="ajuda">Nenhum protocolo PJ aguardando análise.</p>';
  const muda = (cod, st) => { db.eventos.find((e) => e.protocolo === cod).status = st; registrar(cod, 'diretoria', `Evento ${st}`); salvar(); renderAll(); toast(`Protocolo ${cod}: ${st}`); };
  $$('#listaEventosOp [data-aprovar]').forEach((b) => b.onclick = () => muda(b.dataset.aprovar, 'aprovado'));
  $$('#listaEventosOp [data-indeferir]').forEach((b) => b.onclick = () => muda(b.dataset.indeferir, 'indeferido'));
  $$('#listaEventosOp [data-vistoria]').forEach((cx) => cx.onchange = () => {
    const e = db.eventos.find((x) => x.protocolo === cx.dataset.vistoria);
    e.vistoria = $$('#listaEventosOp [data-vistoria="' + CSS.escape(cx.dataset.vistoria) + '"]:checked').map((c) => c.value);
    salvar(); toast('Vistoria salva neste aparelho.');
  });
}
function renderAll() { renderCota(); renderLeitosSelect(); renderMeus(); renderRack(); renderHistorico(); renderAtalhos(); renderEventosOp(); }

/* ---------- 1. Visitação ---------- */
$('#formVisita').addEventListener('change', renderCota);
$('#formVisita').addEventListener('submit', (ev) => {
  ev.preventDefault(); const f = ev.target, d = Object.fromEntries(new FormData(f));
  const qtd = +d.qtd || 1;
  if (cotaUsada(d.data, d.turno) + qtd > COTA_TURNO) { toast(`⚠️ Cota esgotada: só restam ${COTA_TURNO - cotaUsada(d.data, d.turno)} vagas neste turno.`); return; }
  const valor = TARIFAS[d.tipo] * qtd;
  solicitarPagamento(f, valor, () => {
    const item = { protocolo: protocolo('VIS'), nome: d.nome, data: d.data, turno: d.turno, tipo: d.tipo, qtd, valor, status: 'emitido', criadoEm: Date.now() };
    db.ingressos.push(item); salvar(); renderAll();
    $('#visitaResultado').innerHTML = cartaoQR(item, '🎟️ Bilhete Digital de Visitação', [`<strong>${esc(item.nome)}</strong>`, `${item.data} · ${item.turno === 'manha' ? 'Manhã 09h–12h' : 'Tarde 14h–17h'} · ${qtd} pessoa(s) · ${BRL.format(valor / 100)}`]);
    ativarCartoes($('#visitaResultado')); toast('Bilhete emitido e salvo offline ✅');
  });
});

/* ---------- 2. Hospedagem ---------- */
function perfilUI() {
  const p = $('#perfilHosp').value;
  $('#campoScdp').classList.toggle('oculto', p !== 'ufmg-trabalho');
  $('#avisoExterno').classList.toggle('oculto', p !== 'externo');
  const f = $('#formHosp'), n = noites(f.checkin.value, f.checkout.value);
  $('#hospTotal').textContent = f.checkin.value ? `Total estimado: ${BRL.format(TARIFAS[p] * n / 100)} (${n} diária(s))` : '';
}
$('#perfilHosp').addEventListener('change', perfilUI); $('#formHosp').addEventListener('change', perfilUI);
$('#formHosp').addEventListener('submit', (ev) => {
  ev.preventDefault(); const f = ev.target, d = Object.fromEntries(new FormData(f));
  if (d.perfil === 'externo' && !$('#aceiteExterno').checked) { toast('É preciso aceitar as regras de patrimônio e do ECA.'); return; }
  if (d.perfil === 'ufmg-trabalho' && !d.scdp.trim()) { toast('Informe o Nº SCDP/Autorização.'); return; }
  const leito = db.leitos.find((l) => l.id === d.leito && l.status === 'livre');
  if (!leito) { toast('Selecione um leito livre.'); return; }
  const valor = TARIFAS[d.perfil] * noites(d.checkin, d.checkout);
  solicitarPagamento(f, valor, () => { // externo: PIX "expira em 2h" é apenas o aviso da tela de pagamento
    leito.status = d.perfil === 'ufmg-trabalho' ? 'ocupado-academico' : 'ocupado-turista'; leito.hospede = d.nome;
    const v = { protocolo: protocolo('VOU'), nome: d.nome, perfil: d.perfil, leito: leito.id, checkin: d.checkin, checkout: d.checkout, scdp: d.scdp || '', valor, status: 'emitido', criadoEm: Date.now() };
    leito.ref = v.protocolo; db.vouchers.push(v); salvar(); renderAll();
    $('#hospResultado').innerHTML = cartaoQR(v, '🛏️ Voucher de Hospedagem', [`<strong>${esc(v.nome)}</strong>`, `Leito ${v.leito} · ${v.checkin} → ${v.checkout}`, BRL.format(valor / 100) + (v.scdp ? ` · SCDP ${esc(v.scdp)}` : '')]);
    ativarCartoes($('#hospResultado')); toast('Voucher emitido e leito reservado ✅');
  });
});

/* ---------- 3. Turmas de campo (lote) ---------- */
const EXEMPLO12 = ['Ana Beatriz Souza; F', 'Clara Mendes Rocha; F', 'Fernanda Alves Dias; F', 'Juliana Castro Melo; F', 'Larissa Prado Nunes; F', 'Mariana Vieira Lopes; F', 'Bruno Henrique Lima; M', 'Diego Santos Prado; M', 'Felipe Augusto Reis; M', 'Gabriel Torres Melo; M', 'Heitor Campos Dias; M', 'Igor Almeida Freitas; M'].join('\n');
$('#btnExemploAlunos').onclick = () => { $('#listaAlunos').value = EXEMPLO12; toast('Lista de exemplo carregada (6F + 6M).'); };
$('#formTurma').addEventListener('submit', (ev) => {
  ev.preventDefault(); const f = ev.target, d = Object.fromEntries(new FormData(f));
  const vistos = new Set(), duplicados = [], validos = [], jaHospedados = new Set(db.vouchers.map((v) => v.nome.trim().toLowerCase()));
  d.alunos.split('\n').map((s) => s.trim()).filter(Boolean).forEach((linha) => {
    const [nome = '', sexo = ''] = linha.split(';').map((s) => s.trim());
    const chave = nome.toLowerCase();
    if (vistos.has(chave) || jaHospedados.has(chave)) { duplicados.push(nome); return; }
    vistos.add(chave); validos.push({ nome, sexo: sexo.toUpperCase().startsWith('F') ? 'F' : 'M' });
  });
  if (!validos.length) { toast('Nenhum aluno válido na lista.'); return; }
  const criados = [], semLeito = [];
  validos.forEach((a) => {
    const ala = a.sexo === 'F' ? 'Feminina' : 'Masculina';
    const leito = db.leitos.find((l) => l.ala === ala && l.status === 'livre');
    if (!leito) { semLeito.push(a.nome); return; }
    leito.status = 'ocupado-academico'; leito.hospede = a.nome;
    const v = { protocolo: protocolo('VOU'), nome: a.nome, perfil: `turma-campo · ${d.disciplina} · Prof. ${d.docente}`, leito: leito.id, checkin: d.checkin, checkout: d.checkout, valor: 0, status: 'emitido', criadoEm: Date.now() };
    leito.ref = v.protocolo; db.vouchers.push(v); criados.push(v);
  });
  salvar(); renderAll();
  $('#turmaResultado').innerHTML = `<div class="resultado-ok"><strong>${criados.length} voucher(s) isento(s) gerado(s)</strong> para ${esc(d.disciplina)}.
    ${duplicados.length ? `<br>⚠️ Duplicidades ignoradas: ${duplicados.map(esc).join(', ')}` : ''}${semLeito.length ? `<br>⚠️ Sem leito livre: ${semLeito.map(esc).join(', ')}` : ''}
    <br>Veja cada voucher com QR Code em “Meus bilhetes e vouchers”, abaixo.</div>`;
  toast(`${criados.length} alunos alocados nas alas F/M 🎒`);
});

/* ---------- 4. Eventos PJ ---------- */
$('#formEvento').addEventListener('submit', (ev) => {
  ev.preventDefault(); const d = Object.fromEntries(new FormData(ev.target));
  const e = { ...d, protocolo: protocolo('EVT'), publico: +d.publico, status: 'em-analise', vistoria: [], criadoEm: Date.now(), carimbo: new Date().toLocaleString('pt-BR') };
  db.eventos.push(e); salvar(); renderAll();
  $('#eventoResultado').innerHTML = `<div class="resultado-ok">✅ <strong>Protocolo de Manifestação de Interesse ${esc(e.protocolo)}</strong><br>
    Registrado em ${esc(e.carimbo)} para análise técnica da Diretoria do IGC. Nenhuma data foi bloqueada.</div>`;
  toast('Protocolo gerado — aguardando análise da Diretoria.');
});

/* ---------- 5. Portaria ---------- */
function usarNaPortaria(cod) { jornada = 'inst'; renderAbas(); mostrarAba('operacao'); $('#codigoPortaria').value = cod; validarPortaria(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function buscarCodigo(cod) {
  cod = (cod || '').trim().toUpperCase();
  return db.ingressos.find((i) => i.protocolo.toUpperCase() === cod) || db.vouchers.find((v) => v.protocolo.toUpperCase() === cod) || null;
}
function validarPortaria() {
  const cod = $('#codigoPortaria').value, item = buscarCodigo(cod), box = $('#portariaResultado');
  if (!item) { box.innerHTML = `<div class="resultado-erro">❌ Código <strong>${esc(cod || '(vazio)')}</strong> não encontrado neste aparelho. Confira a digitação ou sincronize quando houver internet.</div>`; return; }
  const isIng = !!db.ingressos.find((i) => i.protocolo === item.protocolo);
  const podeIn = item.status === 'emitido', podeOut = ['hospedado', 'utilizado'].includes(item.status) || (isIng && item.status === 'utilizado');
  box.innerHTML = `<div class="resultado-ok">✅ <strong>${esc(item.protocolo)}</strong> — ${esc(item.nome)}<br>
    ${isIng ? `Visitação ${item.data} (${item.turno})` : `Hospedagem · Leito ${esc(item.leito || '—')} · ${item.checkin || ''} → ${item.checkout || ''}`}<br>Situação atual: <strong>${esc(item.status)}</strong>
    <div class="acoes" style="justify-content:flex-start">
    ${podeIn ? '<button class="btn primario mini" id="btnCheckin" type="button">Registrar Check-in (chave + enxoval)</button>' : ''}
    ${!isIng && item.status === 'hospedado' ? '<button class="btn secundario mini" id="btnCheckout" type="button">Registrar Check-out (gera limpeza)</button>' : ''}
    ${isIng && item.status === 'utilizado' ? '<span class="tag">Ingresso já utilizado</span>' : ''}</div></div>`;
  const bin = $('#btnCheckin'), bout = $('#btnCheckout');
  if (bin) bin.onclick = () => {
    item.status = isIng ? 'utilizado' : 'hospedado';
    registrar(item.protocolo, 'check-in', isIng ? 'Entrada registrada na portaria' : 'Chave e enxoval completo entregues');
    salvar(); renderAll(); validarPortaria(); toast('Check-in registrado ✅');
  };
  if (bout) bout.onclick = () => {
    item.status = 'finalizado';
    const leito = db.leitos.find((l) => l.ref === item.protocolo);
    if (leito) { leito.status = 'limpeza'; leito.hospede = ''; leito.ref = ''; registrar(item.protocolo, 'governanca', `Leito ${leito.id} aguardando higienização 🟡`); }
    registrar(item.protocolo, 'check-out', 'Chave devolvida; enxoval recolhido para lavanderia');
    salvar(); renderAll(); validarPortaria(); toast('Check-out registrado — leito em limpeza 🟡');
  };
}
$('#btnValidar').onclick = validarPortaria;
$('#codigoPortaria').addEventListener('keydown', (e) => { if (e.key === 'Enter') validarPortaria(); });

/* ---------- Offline, instalação, reset, SW ---------- */
function atualizarRede() {
  const off = db.offlineSimulado || !navigator.onLine;
  $('#netBadge').textContent = off ? '● Offline' : '● Online'; $('#netBadge').className = `badge ${off ? 'offline' : 'online'}`;
  $('#offlineBar').classList.toggle('oculto', !db.offlineSimulado); $('#switchOffline').checked = !!db.offlineSimulado;
}
$('#switchOffline').addEventListener('change', (e) => { db.offlineSimulado = e.target.checked; salvar(); atualizarRede(); toast(e.target.checked ? '📴 Modo offline simulado ativado — tudo continua funcionando.' : '🌐 Modo online restaurado.'); });
window.addEventListener('online', atualizarRede); window.addEventListener('offline', atualizarRede);
let promptInstalar = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptInstalar = e; $('#btnInstalar').classList.remove('oculto'); });
$('#btnInstalar').onclick = async () => { if (promptInstalar) { promptInstalar.prompt(); promptInstalar = null; $('#btnInstalar').classList.add('oculto'); } };
$('#btnReset').onclick = () => { if (confirm('Restaurar os dados fictícios de demonstração? Suas emissões deste aparelho serão apagadas.')) { localStorage.removeItem(DB_KEY); db = seed(); salvar(); renderAll(); atualizarRede(); toast('Dados de demonstração restaurados.'); } };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

/* ---------- Inicialização ---------- */
(function init() {
  const fV = $('#formVisita'); fV.data.value = hoje(); renderAbas();
  const fH = $('#formHosp'); fH.checkin.value = hoje(); fH.checkout.value = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const fT = $('#formTurma'); fT.checkin.value = hoje(); fT.checkout.value = fH.checkout.value;
  $('#formEvento').data.value = hoje(); salvar(); renderAll(); perfilUI(); atualizarRede();
})();
