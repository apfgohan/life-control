// Página Inicial (no estilo do Controle de Estudos): barra de ações, treinos para escolher (abrir não inicia o
// cronômetro; o treino já feito na semana fica marcado), frase do dia e os cartões da semana, metas, recordes e peso.
var Inicio = (function () {
  var el = UI.el;
  var DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

  function fmt(v, casas) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas == null ? 1 : casas }); }
  function segundaDaSemana(iso) { return UI.somarDias(iso, -Dados.diaDaSemana(iso)); }
  function cartao(titulo, detalhe, corpo, classe) {
    return el('section', { class: 'cartao-painel ' + (classe || '') }, [
      el('div', { class: 'cartao-titulo' }, [el('span', { text: titulo }), detalhe ? (typeof detalhe === 'string' ? el('em', { text: detalhe }) : detalhe) : null]),
      corpo
    ]);
  }

  // ---------- Barra de ações (como a do Controle de Estudos) ----------
  function barraAcoes() {
    var n = Dados.diaDoProjeto(), atual = Dados.treinoEmAndamento(), lista = Dados.treinos();
    var tcat = lista.filter(function (t) { return t.tipo === 'tcat'; })[0], corrida = lista.filter(function (t) { return t.tipo === 'corrida'; })[0];
    return el('div', { class: 'barra-acoes' }, [
      el('a', { class: 'pill-projeto', href: '#/configuracoes', title: 'Início do projeto: ' + UI.fmtData(Dados.inicioProjeto()) + ' (muda em Configurações)',
        text: n >= 1 ? 'Dia ' + n + ' do projeto' : n === 0 ? 'O projeto começa amanhã' : 'Faltam ' + (1 - n) + ' dias' }),
      el('span', { class: 'barra-espaco' }),
      tcat ? UI.botao('Registrar TCAT', function () { Treinos.registrarFeito(tcat); }, 'btn-secundario btn-mini', 'alvo') : null,
      corrida ? UI.botao('Registrar corrida', function () { Treinos.registrarFeito(corrida); }, 'btn-secundario btn-mini') : null,
      atual ? UI.botao('Continuar treino', function () { location.hash = '#/treino'; }, 'btn-primario btn-mini', 'play')
        : UI.botao('Iniciar treino', escolherParaIniciar, 'btn-primario btn-mini', 'play')
    ]);
  }
  // "Iniciar treino" da barra: escolhe qual (o sugerido vem primeiro) e já começa o cronômetro.
  function escolherParaIniciar() {
    var lista = Dados.treinos().filter(function (t) { return t.tipo !== 'tcat'; }), sug = sugerido();
    if (!lista.length) { location.hash = '#/treinos'; return; }
    lista.sort(function (a, b) { return (b === sug) - (a === sug); });
    var m = UI.modal('Iniciar treino', el('div', { class: 'escolha-treino' }, lista.map(function (t) {
      return el('button', { type: 'button', class: 'escolha-treino-item' + (t === sug ? ' sugerido' : ''), onclick: function () { m.fechar(); Treinos.iniciar(t.id); } }, [
        el('strong', { text: t.nome }),
        el('span', { text: (t === sug ? 'Sugerido · ' : '') + descricaoTreino(t) })
      ]);
    })), [{ texto: 'Cancelar', classe: 'btn-secundario' }], { icone: 'play', subtitulo: 'O cronômetro começa assim que você escolher.' });
  }

  // ---------- Treinos da semana ----------
  // Treinos feitos nesta semana (segunda a domingo): treinoId -> lista de datas.
  function feitosNaSemana() {
    var seg = segundaDaSemana(UI.hoje()), dom = UI.somarDias(seg, 6), r = {};
    Dados.historico().forEach(function (x) { if (x.data >= seg && x.data <= dom) (r[x.treinoId] = r[x.treinoId] || []).push(x.data); });
    return r;
  }
  // Sugerido: o treino de musculação ainda não feito na semana que está há mais tempo sem ser feito.
  // Com dias da semana: o treino marcado para hoje que ainda não foi feito hoje vem primeiro.
  function sugerido() {
    var feitos = feitosNaSemana(), hoje = UI.hoje();
    var deHoje = Dados.treinosDoDia(Dados.diaDaSemana(hoje)).filter(function (t) { return t.tipo !== 'tcat' && (t.tipo !== 'musculacao' || t.exercicios.length) && (feitos[t.id] || []).indexOf(hoje) < 0; })[0];
    if (deHoje) return deHoje;
    var candidatos = Dados.treinos().filter(function (t) { return t.tipo === 'musculacao' && t.exercicios.length && !feitos[t.id]; });
    candidatos.sort(function (a, b) {
      var ua = Dados.historico(a.id)[0], ub = Dados.historico(b.id)[0];
      return (ua ? ua.data : '0') < (ub ? ub.data : '0') ? -1 : (ua ? ua.data : '0') > (ub ? ub.data : '0') ? 1 : (a.ordem || 0) - (b.ordem || 0);
    });
    return candidatos[0] || null;
  }
  function descricaoTreino(t) {
    var ultimo = Dados.historico(t.id)[0];
    var base = t.tipo === 'corrida' ? (ultimo && ultimo.corrida && ultimo.corrida.km ? 'último ' + fmt(ultimo.corrida.km, 2) + ' km · ' + Treinos.ritmo(Dados.segundosCorrida(ultimo), ultimo.corrida.km) : 'corrida')
      : t.tipo === 'tcat' ? 'toque para registrar' : t.exercicios.length + (t.exercicios.length === 1 ? ' exercício' : ' exercícios');
    return base + (t.tipo !== 'corrida' && ultimo ? ' · ' + UI.haQuanto(ultimo.data).toLowerCase() : '');
  }
  // Agenda da semana (segunda a domingo): o treino de cada dia, hoje em destaque, dias sem treino como descanso.
  // Qualquer treino pode ser feito em qualquer dia: "Fazer outro treino" escolhe entre todos, e um treino feito
  // num dia em que não estava marcado aparece naquele dia como "fora do plano".
  var DIAS_SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  function cartaoAgenda() {
    var hoje = UI.hoje(), seg = segundaDaSemana(hoje), iHoje = Dados.diaDaSemana(hoje), atual = Dados.treinoEmAndamento();
    var regs = Dados.historico().filter(function (r) { return r.data >= seg && r.data <= UI.somarDias(seg, 6); });
    var semDia = Dados.treinos().filter(function (t) { return !(t.dias || []).length; });
    function cartaoDia(t, iso, extra) {
      var feitoNoDia = regs.some(function (r) { return r.treinoId === t.id && r.data === iso; });
      var feitoOutroDia = !feitoNoDia && regs.some(function (r) { return r.treinoId === t.id; });
      var ehHoje = iso === hoje, emCurso = atual && atual.treinoId === t.id;
      return el('div', { class: 'agenda-treino' + (feitoNoDia ? ' feito' : '') + (extra ? ' extra' : ''), role: 'button', tabindex: '0', title: 'Ver o treino',
        onclick: function () { Treinos.abrir(t); }, onkeydown: function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); Treinos.abrir(t); } } }, [
        extra ? el('span', { class: 'agenda-extra', text: 'fora do plano' }) : null,
        el('strong', { text: t.nome }),
        Treinos.seloTempo(t),
        Treinos.etiquetasGrupos(t),
        feitoNoDia ? el('span', { class: 'agenda-ok', text: '✓ Feito' })
          : feitoOutroDia ? el('span', { class: 'agenda-aviso', text: '✓ Feito em outro dia' })
          : ehHoje ? UI.botao(emCurso ? 'Continuar' : t.tipo === 'tcat' ? 'Registrar' : 'Iniciar', function (ev) { ev.stopPropagation(); if (emCurso) location.hash = '#/treino'; else if (t.tipo === 'tcat') Treinos.registrarFeito(t); else Treinos.iniciar(t.id); }, 'btn-primario btn-mini', 'play')
          : iso < hoje ? el('span', { class: 'agenda-falta', text: 'não feito' }) : null
      ]);
    }
    var colunas = DIAS_SEMANA.map(function (nome, i) {
      var iso = UI.somarDias(seg, i), planejados = Dados.treinosDoDia(i);
      var extras = regs.filter(function (r) { return r.data === iso && planejados.every(function (t) { return t.id !== r.treinoId; }); })
        .map(function (r) { return Dados.treino(r.treinoId); }).filter(function (t, k, a) { return t && a.indexOf(t) === k; });
      var itens = planejados.map(function (t) { return cartaoDia(t, iso); }).concat(extras.map(function (t) { return cartaoDia(t, iso, true); }));
      if (!itens.length) itens = [el('div', { class: 'agenda-descanso' }, [UI.icone('lua'), 'Descanso'])];
      if (i === iHoje && !atual) itens.push(el('button', { type: 'button', class: 'agenda-outro', onclick: escolherParaIniciar }, '+ Fazer outro treino'));
      return el('div', { class: 'agenda-dia' + (i === iHoje ? ' hoje' : '') + (iso < hoje ? ' passado' : '') }, [
        el('div', { class: 'agenda-cab' }, [nome.slice(0, 3), el('span', { text: i === iHoje ? 'hoje' : UI.fmtDiaMes(iso) })])
      ].concat(itens));
    });
    return cartao('Semana de treinos', UI.fmtDiaMes(seg) + ' a ' + UI.fmtDiaMes(UI.somarDias(seg, 6)), el('div', null, [
      el('div', { class: 'agenda' }, colunas),
      semDia.length ? el('div', { class: 'agenda-sem-dia' }, ['Sem dia fixo:'].concat(semDia.map(function (t) {
        return el('button', { type: 'button', class: 'pilula pilula-botao', text: t.nome, onclick: function () { Treinos.abrir(t); } });
      }))) : null
    ]), 'cartao-agenda');
  }

  function cartaoTreinos() {
    var lista = Dados.treinos(), feitos = feitosNaSemana(), sug = sugerido();
    // Com algum treino marcado num dia da semana, a Página Inicial mostra a agenda da semana.
    if (lista.some(function (t) { return (t.dias || []).length; })) return cartaoAgenda();
    if (!lista.length) return cartao('Treinar hoje', null, el('div', { class: 'vazio-mini' }, [
      el('p', { text: 'Cadastre seus treinos (A, B, C…, corrida e TCAT) para escolher aqui.' }),
      el('a', { class: 'btn btn-primario', href: '#/treinos', text: 'Cadastrar treinos' })
    ]), 'cartao-treinos');
    return cartao('Treinar hoje', el('a', { class: 'link', href: '#/treinos', text: 'escolha os dias de cada treino para ver a agenda da semana' }), el('div', { class: 'grade-treinos' }, lista.map(function (t) {
      var dias = feitos[t.id], feito = !!dias;
      var selo = feito ? '✓ Feito · ' + dias.slice().sort().map(function (d) { return DIAS_CURTOS[Dados.diaDaSemana(d)]; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).join(', ') : null;
      return el('button', { type: 'button', class: 'treino-box' + (feito ? ' feito' : '') + (t === sug ? ' sugerido' : ''), title: feito ? 'Já feito nesta semana' : 'Ver o treino', onclick: function () { Treinos.abrir(t); } }, [
        feito ? el('span', { class: 'treino-box-selo', text: selo + (dias.length > 1 ? ' (' + dias.length + '×)' : '') })
          : t === sug ? el('span', { class: 'treino-box-tag', text: 'Sugerido' }) : null,
        Treinos.seloTempo(t),
        el('strong', { text: t.nome }),
        el('span', { class: 'treino-box-desc', text: descricaoTreino(t) }),
        Treinos.etiquetasGrupos(t)
      ]);
    })), 'cartao-treinos');
  }

  // ---------- Cartões ----------
  function cartaoSemana() {
    var seg = segundaDaSemana(UI.hoje()), dom = UI.somarDias(seg, 6);
    var feitos = Dados.historico().filter(function (r) { return r.data >= seg && r.data <= dom; });
    var seg_ = feitos.reduce(function (s, r) { return s + (r.tipo === 'corrida' ? Dados.segundosCorrida(r) : Dados.duracaoSeg(r)); }, 0);
    // Alvo: a meta semanal de treinos, se houver.
    var meta = Dados.habitos().filter(function (h) { return h.periodo === 'semana' && h.medida === 'treinos'; })[0];
    var alvo = meta ? meta.alvo : null;
    var diasFeitos = {};
    feitos.forEach(function (r) { diasFeitos[r.data] = 1; });
    return cartao('Esta semana', UI.fmtDiaMes(seg) + ' a ' + UI.fmtDiaMes(dom), el('div', null, [
      el('div', { class: 'cartao-grande', text: feitos.length + (alvo ? ' / ' + alvo : '') }),
      el('div', { class: 'cartao-mut', text: feitos.length === 1 ? 'treino' : 'treinos' }),
      alvo ? UI.barra(Math.min(100, feitos.length / alvo * 100)) : null,
      el('div', { class: 'semana-dias' }, DIAS_CURTOS.map(function (d, i) {
        var iso = UI.somarDias(seg, i);
        return el('span', { class: (diasFeitos[iso] ? 'feito' : '') + (iso === UI.hoje() ? ' hoje' : ''), title: UI.fmtData(iso), text: d.charAt(0).toUpperCase() });
      })),
      el('div', { class: 'cartao-mut', text: seg_ ? Math.floor(seg_ / 3600) + ':' + UI.pad(Math.round(seg_ % 3600 / 60)) + ' h de treino' : 'nenhum treino ainda' })
    ]));
  }

  function cartaoMes() {
    var hoje = UI.hoje(), s = Dados.resumoDoMes(hoje.slice(0, 7), hoje), f = s.faixa;
    var nomeMes = UI.nomeMes(hoje.slice(0, 7)).split(' ')[0].toLowerCase();
    var todas = [];
    s.linhas.forEach(function (l, i) { l.caixas.forEach(function (c) { todas.push({ c: c, titulo: l.area === 'longo' ? '' : l.titulo, ordem: i }); }); });
    todas.sort(function (a, b) { return a.c.data !== b.c.data ? (a.c.data < b.c.data ? -1 : 1) : a.ordem - b.ordem; });
    var detalhe = el('button', { type: 'button', class: 'link', text: f ? f.nome : 'Como funciona', onclick: explicarIndice });
    return cartao('Metas de ' + nomeMes, detalhe, s.total ? el('div', { class: 'faixa-' + (f ? f.id : 'nenhuma') }, [
      el('div', { class: 'cartao-grande', text: f ? Math.floor(s.pct) + '%' : '—' }),
      el('div', { class: 'cartao-mut', text: s.batidas + ' batidas · ' + s.falharam + ' falharam · ' + s.faltam + ' faltam' }),
      el('div', { class: 'mes-caixas mes-grade', role: 'img', 'aria-label': s.batidas + ' batidas, ' + s.falharam + ' falharam, ' + s.faltam + ' faltam' }, todas.map(function (x) {
        var c = x.c;
        return el('span', { class: 'caixa ' + c.estado + (c.atual ? ' atual' : ''), title: (x.titulo ? x.titulo + ' · ' : '') + c.rotulo + ' · ' + (c.estado === 'batida' ? 'batida' : c.estado === 'falhou' ? 'falhou' : c.atual ? 'em curso' : 'ainda vai acontecer'), text: c.estado === 'batida' ? '✓' : c.estado === 'falhou' ? '✕' : '' });
      })),
      f ? el('div', { class: 'cartao-mut', text: 'No fim do mês o XP dele vale ×' + String(f.mult).replace('.', ',') }) : null
    ]) : el('div', null, [
      el('p', { class: 'cartao-mut', text: 'Crie metas de treino para acompanhar o mês.' }),
      el('a', { class: 'link', href: '#/metas', text: 'Criar metas' })
    ]));
  }

  // Recordes mais recentes (exercícios e corrida).
  function cartaoRecordes() {
    var l = [];
    Dados.biblioteca(null, true).forEach(function (b) {
      var pr = Dados.prDaBase(b.id);
      if (pr) l.push({ nome: b.nome, valor: pr.semCarga ? pr.reps + ' reps' : fmt(pr.carga) + ' kg × ' + pr.reps, data: pr.data });
    });
    var rc = Dados.recordesCorrida();
    if (rc.pace) l.push({ nome: 'Corrida · ritmo', valor: Treinos.ritmo(rc.pace.valor, 1), data: rc.pace.registro.data });
    if (rc.distancia) l.push({ nome: 'Corrida · distância', valor: fmt(rc.distancia.valor, 2) + ' km', data: rc.distancia.registro.data });
    l.sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
    return cartao('Recordes recentes', null, l.length ? el('div', { class: 'lista-recordes' }, l.slice(0, 4).map(function (x) {
      return el('div', { class: 'recorde-linha', title: 'Em ' + UI.fmtData(x.data) }, [el('span', { text: x.nome }), el('strong', { text: x.valor })]);
    })) : el('p', { class: 'cartao-mut', text: 'Os recordes aparecem aqui conforme você registra os treinos.' }));
  }

  function cartaoPeso() {
    var l = Dados.medidas().filter(function (m) { return m.peso != null; }).reverse(); // mais antiga primeiro
    var ult = l[l.length - 1], pri = l[0], pend = Dados.medidaPendente();
    var detalhe = el('a', { class: 'link', href: pend ? '#/configuracoes' : '#/dashboard', text: pend ? 'registrar' : 'dashboard' });
    if (!ult) return cartao('Peso', detalhe, el('div', null, [el('p', { class: 'cartao-mut', text: 'A cada 2 semanas: peso em jejum, medidas e fotos. Registre em Configurações.' })]));
    var ultimos = l.slice(-8), min = Math.min.apply(null, ultimos.map(function (m) { return m.peso; })), max = Math.max.apply(null, ultimos.map(function (m) { return m.peso; }));
    var d = ult.peso - pri.peso;
    return cartao('Peso', detalhe, el('div', null, [
      el('div', { class: 'cartao-grande', text: fmt(ult.peso) + ' kg' }),
      el('div', { class: 'cartao-mut', text: l.length > 1 ? (d >= 0 ? '+' : '−') + fmt(Math.abs(d)) + ' kg desde ' + UI.fmtDiaMes(pri.data) : 'ponto de partida' }),
      el('div', { class: 'mini-barras', role: 'img', 'aria-label': 'Peso nas últimas semanas' }, ultimos.map(function (m, i) {
        var h = max > min ? 25 + (m.peso - min) / (max - min) * 75 : 60;
        return el('i', { class: i === ultimos.length - 1 ? 'atual' : '', style: { height: h + '%' }, title: UI.fmtData(m.data) + ': ' + fmt(m.peso) + ' kg' });
      }))
    ]));
  }

  function explicarIndice() {
    var s = Dados.resumoDoMes(UI.hoje().slice(0, 7));
    UI.modal('Índice do mês', [
      el('p', { class: 'modal-desc', text: 'Cada ocorrência conta como uma meta: cada dia de uma meta diária, cada semana de uma semanal (a semana entra no mês do seu domingo), a meta mensal e as metas de longo prazo com prazo no mês. Falhou = o período acabou sem cumprir; falta = ainda vai acontecer ou está em curso.' }),
      el('p', { class: 'modal-desc', text: 'O índice é a % das metas batidas entre as já decididas (batidas + falharam). Quando o mês termina, ele multiplica todo o XP ganho no mês. Na virada do mês aparece o fechamento com o bônus (ou a perda).' }),
      el('div', { class: 'faixas-mes' }, Dados.FAIXAS_MES.map(function (f, i) {
        var anterior = Dados.FAIXAS_MES[i - 1];
        return el('div', { class: 'faixa-linha faixa-' + f.id + (s.faixa === f ? ' atual' : '') }, [
          el('span', { class: 'mes-escudo' }, UI.icone('escudo')),
          el('strong', { text: f.nome }),
          el('span', { class: 'faixa-pct', text: f.min === 100 ? '100%' : f.min ? f.min + '% a ' + (anterior.min - 1) + '%' : 'abaixo de ' + anterior.min + '%' }),
          el('span', { class: 'faixa-mult', text: '×' + String(f.mult).replace('.', ',') })
        ]);
      }))
    ], [{ texto: 'Fechar', classe: 'btn-primario' }], { icone: 'escudo' });
  }

  function saudacao() {
    var h = new Date().getHours(), nome = (Dados.db.perfil.nome || '').split(' ')[0];
    var s = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    var d = new Date(), dias = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
    return el('div', { class: 'pagina-topo' }, el('div', null, [
      el('h1', { class: 'pagina-titulo', text: s + (nome ? ', ' + nome : '') }),
      el('div', { class: 'pagina-subtitulo', text: dias[d.getDay()].charAt(0).toUpperCase() + dias[d.getDay()].slice(1) + ', ' + UI.fmtData(UI.hoje()) })
    ]));
  }

  // Linha de indicadores (como o topo do Dashboard do Controle de Estudos): semana atual comparada à anterior.
  function cartaoIndicadores() {
    var hoje = UI.hoje(), seg = segundaDaSemana(hoje), segAnt = UI.somarDias(seg, -7);
    var diaSemana = Dados.diaDaSemana(hoje);
    function daSemana(ini, ateDia) {
      var fim = UI.somarDias(ini, ateDia);
      return Dados.historico().filter(function (r) { return r.data >= ini && r.data <= fim; });
    }
    // Compara com a semana passada até o mesmo dia da semana.
    var esta = daSemana(seg, 6), ant = daSemana(segAnt, diaSemana);
    var meta = Dados.habitos().filter(function (h) { return h.periodo === 'semana' && h.medida === 'treinos'; })[0];
    function variacao(a, b, fmtV) {
      var d = a - b;
      return { texto: d === 0 ? '= semana passada' : (d > 0 ? '▲ ' : '▼ ') + fmtV(Math.abs(d)) + ' vs semana passada', classe: d > 0 ? 'positivo' : d < 0 ? 'negativo' : '' };
    }
    var vT = variacao(esta.length, ant.length, function (v) { return String(v); });
    var mes = Dados.resumoDoMes(hoje.slice(0, 7), hoje);
    var pesos = Dados.medidas().filter(function (m) { return m.peso != null; }), ultP = pesos[0], priP = pesos[pesos.length - 1];
    function item(rotulo, valor, detalhe, classe) {
      return el('div', { class: 'indicador' }, [el('span', { class: 'indicador-rotulo', text: rotulo }), el('strong', { class: 'indicador-valor', text: valor }), el('span', { class: 'indicador-detalhe ' + (classe || ''), text: detalhe })]);
    }
    // Sem o tempo de treino: passar mais horas na academia não quer dizer que o treino foi melhor.
    return el('section', { class: 'cartao-painel cartao-indicadores tres' }, [
      item('Treinos na semana', esta.length + (meta ? '/' + meta.alvo : ''), vT.texto, vT.classe),
      item('Metas do mês', mes.faixa ? Math.floor(mes.pct) + '%' : '—', mes.faixa ? mes.faixa.nome + ' até agora' : 'nenhuma meta decidida'),
      item('Peso', ultP ? fmt(ultP.peso) + ' kg' : '—', ultP && priP && ultP !== priP ? (ultP.peso - priP.peso >= 0 ? '+' : '−') + fmt(Math.abs(ultP.peso - priP.peso)) + ' kg desde ' + UI.fmtDiaMes(priP.data) : ultP ? 'ponto de partida' : 'registre em Configurações')
    ]);
  }

  function render(raiz) {
    raiz.appendChild(barraAcoes());
    raiz.appendChild(saudacao());
    var atual = Dados.treinoEmAndamento();
    if (atual) raiz.appendChild(Treinos.cartaoEmAndamento(atual));
    var pend = Dieta.painelPendente();
    if (pend) raiz.appendChild(pend);
    // Opção 2: indicadores no topo, os treinos, e embaixo as metas do mês e a frase do dia.
    raiz.appendChild(cartaoIndicadores());
    raiz.appendChild(cartaoTreinos());
    raiz.appendChild(el('div', { class: 'grade-inicio grade-11' }, [cartaoMes(), cartao('Frase do dia', null, Frases.painel(), 'cartao-frase')]));
  }

  return { render: render };
})();
