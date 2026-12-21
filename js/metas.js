// Página "Metas": objetivos por área. Concluir uma meta rende XP e faz a patente subir.
var Metas = (function () {
  var el = UI.el;
  var area = 'todas';
  var mostrarConcluidas = false;

  function nomeArea(id) { var a = Dados.AREAS.filter(function (x) { return x[0] === id; })[0]; return a ? a[1] : 'Geral'; }
  function dificuldade(id) { return Dados.DIFICULDADES.filter(function (x) { return x[0] === id; })[0] || Dados.DIFICULDADES[1]; }

  function kg(v) { return (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' kg'; }
  // Título automático da meta de recorde: "Supino reto com 50 kg", "Barra fixa: 12 repetições".
  function tituloPR(b, carga, reps) {
    if (!b) return '';
    if (b.equipamento === 'corpo') return b.nome + ': ' + reps + ' repetições';
    return b.nome + ' com ' + kg(carga) + (reps > 1 ? ' × ' + reps : '');
  }

  function editar(id, areaPadrao) {
    var m = id ? Dados.meta(id) : null;
    var tipo = m && (m.tipo === 'pr' || m.tipo === 'medida' || m.tipo === 'corrida') ? m.tipo : 'livre';
    var titulo = el('input', { type: 'text', value: m ? m.titulo : '', placeholder: 'Ex.: Correr 10 km', maxLength: 120 });
    var descricao = el('textarea', { rows: 3, value: m ? m.descricao : '', placeholder: 'Como você vai saber que concluiu? (opcional)' });
    var selArea = el('select', null, Dados.AREAS.map(function (a) { return el('option', { value: a[0], text: a[1], selected: (m ? m.area : (areaPadrao || 'treino')) === a[0] }); }));
    var selDif = el('select', null, Dados.DIFICULDADES.map(function (d) { return el('option', { value: d[0], text: d[1] + ' · ' + d[2] + ' XP', selected: (m ? m.dificuldade : 'media') === d[0] }); }));
    var prazo = el('input', { type: 'date', value: (m && m.prazo) || '' });

    // Campos da meta de recorde (PR)
    var selEx = el('select');
    var bases = Dados.biblioteca();
    selEx.appendChild(el('option', { value: '', text: bases.length ? 'Escolha o exercício…' : 'Cadastre exercícios em Configurações', disabled: true, selected: !(m && m.exercicioId) }));
    Dados.GRUPOS.forEach(function (g) {
      var l = bases.filter(function (b) { return b.grupo === g[0]; });
      if (l.length) selEx.appendChild(el('optgroup', { label: g[1] }, l.map(function (b) { return el('option', { value: b.id, text: b.nome, selected: m && m.exercicioId === b.id }); })));
    });
    var alvoCarga = el('input', { type: 'text', inputMode: 'decimal', value: m && m.alvoCarga ? String(m.alvoCarga).replace('.', ',') : '', placeholder: 'Ex.: 50' });
    var alvoReps = el('input', { type: 'number', inputMode: 'numeric', min: 1, max: 999, value: m && m.alvoReps ? m.alvoReps : '', placeholder: '1' });
    var campoCarga = UI.campo('Carga alvo (kg)', alvoCarga);
    var rotuloReps = el('span', { class: 'campo-rotulo' }), campoReps = el('label', { class: 'campo' }, [rotuloReps, alvoReps]);
    var infoPR = el('span', { class: 'campo-ajuda' });
    var blocoPR = el('div', { class: 'bloco-pr' }, [
      el('div', { class: 'campo' }, [el('span', { class: 'campo-rotulo', text: 'Exercício' }), selEx, infoPR]),
      el('div', { class: 'campos-linha' }, [campoCarga, campoReps])
    ]);
    var campoArea = UI.campo('Área', selArea);

    // Campos da meta de medida (peso, braço, coxa, panturrilha)
    var selCampo = el('select', null, Dados.CAMPOS_MEDIDA.map(function (c) { return el('option', { value: c[0], text: c[1] + ' (' + c[2] + ')', selected: (m && m.campo ? m.campo : 'peso') === c[0] }); }));
    var alvoMedida = el('input', { type: 'text', inputMode: 'decimal', value: m && m.alvoMedida ? String(m.alvoMedida).replace('.', ',') : '', placeholder: 'Ex.: 70' });
    var sentido = m && m.sentido ? m.sentido : 'subir', sentidoEscolhido = !!(m && m.sentido);
    var botoesSentido = [['subir', 'Chegar ou passar (≥)'], ['descer', 'Chegar ou baixar (≤)']].map(function (o) {
      return el('button', { type: 'button', text: o[1], onclick: function () { sentido = o[0]; sentidoEscolhido = true; atualizar(); } });
    });
    var rotuloAlvoMedida = el('span', { class: 'campo-rotulo' });
    var infoMedida = el('span', { class: 'campo-ajuda' });
    var blocoMedida = el('div', { class: 'bloco-pr' }, [
      el('div', { class: 'campos-linha' }, [UI.campo('Medida', selCampo), el('label', { class: 'campo' }, [rotuloAlvoMedida, alvoMedida])]),
      el('div', { class: 'campo' }, [el('span', { class: 'campo-rotulo', text: 'Bate quando o registro' }), el('div', { class: 'segmentado' }, botoesSentido), infoMedida])
    ]);
    function textoValor(v, c) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' ' + c[2]; }
    function tituloMedida() {
      var c = Dados.campoMedida(selCampo.value), v = UI.lerValor(alvoMedida.value);
      return v > 0 ? c[1] + ': ' + (sentido === 'descer' ? 'baixar para ' : 'chegar a ') + textoValor(v, c) : '';
    }
    [selCampo, alvoMedida].forEach(function (c) { c.addEventListener('input', atualizar); c.addEventListener('change', atualizar); });

    // Campos da meta de corrida: distância numa corrida, ou ritmo (min/km) numa corrida de X km.
    var modo = m && m.modo === 'ritmo' ? 'ritmo' : 'distancia';
    var alvoKm = el('input', { type: 'text', inputMode: 'decimal', value: m && m.alvoKm ? String(m.alvoKm).replace('.', ',') : '', placeholder: 'Ex.: 10' });
    var alvoPace = el('input', { type: 'text', value: m && m.alvoPace ? UI.fmtTempoVideo(m.alvoPace) : '', placeholder: 'Ex.: 4:45' });
    var rotuloKm = el('span', { class: 'campo-rotulo' }), campoPace = UI.campo('Ritmo alvo (min/km)', alvoPace);
    var infoCorrida = el('span', { class: 'campo-ajuda' });
    var botoesModo = [['distancia', 'Distância'], ['ritmo', 'Ritmo (pace)']].map(function (o) {
      return el('button', { type: 'button', text: o[1], onclick: function () { modo = o[0]; atualizar(); } });
    });
    var blocoCorrida = el('div', { class: 'bloco-pr' }, [
      el('div', { class: 'campo' }, [el('span', { class: 'campo-rotulo', text: 'O que conta' }), el('div', { class: 'segmentado' }, botoesModo)]),
      el('div', { class: 'campos-linha' }, [el('label', { class: 'campo' }, [rotuloKm, alvoKm]), campoPace]),
      infoCorrida
    ]);
    function tituloCorrida() {
      var k = UI.lerValor(alvoKm.value), s = UI.lerTempoVideo(alvoPace.value), km = k > 0 ? k.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' km' : '';
      if (modo === 'ritmo') return s > 0 ? 'Correr ' + (km || '1 km') + ' a ' + UI.fmtTempoVideo(s) + '/km' : '';
      return km ? 'Correr ' + km : '';
    }
    [alvoKm, alvoPace].forEach(function (c) { c.addEventListener('input', atualizar); });

    function atualizar() {
      var pr = tipo === 'pr', med = tipo === 'medida', cor = tipo === 'corrida';
      blocoPR.hidden = !pr;
      blocoMedida.hidden = !med;
      blocoCorrida.hidden = !cor;
      campoArea.hidden = pr || med || cor;
      botoesModo.forEach(function (b, i) { b.classList.toggle('ativo', (i === 0 ? 'distancia' : 'ritmo') === modo); });
      campoPace.hidden = modo !== 'ritmo';
      rotuloKm.textContent = modo === 'ritmo' ? 'Numa corrida de (km)' : 'Distância numa corrida (km)';
      var rec = Dados.recordesCorrida();
      infoCorrida.textContent = 'Seus recordes: ' + (rec.distancia ? rec.distancia.valor.toLocaleString('pt-BR') + ' km' : 'sem corridas ainda') + (rec.pace ? ' · melhor ritmo ' + UI.fmtTempoVideo(rec.pace.valor) + '/km' : '') + '. Vale a partir de hoje e é batida sozinha ao registrar a corrida.';
      if (cor) { titulo.placeholder = (tituloCorrida() || 'Ex.: Correr 10 km') + (tituloCorrida() ? ' (ou escreva o seu)' : ''); return; }
      // Meta de medida: sentido deduzido do valor atual (alvo acima = ganhar; abaixo = perder), até você escolher.
      var c = Dados.campoMedida(selCampo.value), u = Dados.ultimaMedida(c[0]), v = UI.lerValor(alvoMedida.value);
      if (!sentidoEscolhido && u && v > 0) sentido = v < u.valor ? 'descer' : 'subir';
      botoesSentido.forEach(function (b, i) { b.classList.toggle('ativo', (i === 0 ? 'subir' : 'descer') === sentido); });
      rotuloAlvoMedida.textContent = 'Alvo (' + c[2] + ')';
      infoMedida.textContent = (u ? 'Último registro: ' + textoValor(u.valor, c) + ' em ' + UI.fmtData(u.data) + '. ' : 'Ainda sem registro dessa medida. ')
        + 'Vale o registro do corpo (a cada 2 semanas) a partir de hoje' + (v > 0 ? ': ' + (sentido === 'descer' ? textoValor(v, c) + ' ou menos' : textoValor(v, c) + ' ou mais') : '') + '.';
      if (med) titulo.placeholder = (tituloMedida() || 'Ex.: Peso: chegar a 70 kg') + (tituloMedida() ? ' (ou escreva o seu)' : '');
      if (med) return;
      var b = Dados.base(selEx.value), corpo = b && b.equipamento === 'corpo';
      campoCarga.hidden = corpo;
      rotuloReps.textContent = corpo ? 'Repetições' : 'Repetições (mínimo)';
      alvoReps.placeholder = corpo ? '12' : '1';
      var atual = b ? Dados.prDaBase(b.id) : null;
      infoPR.textContent = !b ? 'Batida sozinha quando um treino registrar este exercício com a carga do alvo.'
        : 'Seu PR hoje: ' + Configuracoes.textoPR(atual) + '. A meta é batida sozinha quando um treino registrar a carga do alvo.';
      titulo.placeholder = pr ? (b ? tituloPR(b, UI.lerValor(alvoCarga.value) || 0, Number(alvoReps.value) || (corpo ? 12 : 1)) + ' (ou escreva o seu)' : 'Ex.: Supino com 50 kg') : 'Ex.: Correr 10 km';
    }
    [selEx, alvoCarga, alvoReps].forEach(function (c) { c.addEventListener('input', atualizar); c.addEventListener('change', atualizar); });
    var segTipo = el('div', { class: 'segmentado' }, [['livre', 'Livre'], ['pr', 'Recorde (PR)'], ['corrida', 'Corrida'], ['medida', 'Medida corporal']].map(function (o, i, arr) {
      return el('button', { type: 'button', class: tipo === o[0] ? 'ativo' : '', text: o[1], onclick: function (ev) {
        tipo = o[0];
        Array.prototype.forEach.call(ev.currentTarget.parentNode.children, function (b, j) { b.classList.toggle('ativo', arr[j][0] === tipo); });
        atualizar();
      } });
    }));

    var botoes = [{ texto: 'Cancelar', classe: 'btn-secundario' }, { texto: 'Salvar', classe: 'btn-primario', acao: function () {
      var campos = { titulo: titulo.value, descricao: descricao.value, area: selArea.value, dificuldade: selDif.value, prazo: prazo.value, tipo: tipo };
      if (tipo === 'pr') {
        var b = Dados.base(selEx.value), corpo = b && b.equipamento === 'corpo';
        if (!b) { UI.aviso('Escolha o exercício.'); selEx.focus(); return false; }
        var c = UI.lerValor(alvoCarga.value), n = Number(alvoReps.value) || (corpo ? 0 : 1);
        if (!corpo && !(c > 0)) { UI.aviso('Informe a carga alvo.'); alvoCarga.focus(); return false; }
        if (!(n > 0)) { UI.aviso('Informe as repetições.'); alvoReps.focus(); return false; }
        campos.exercicioId = b.id; campos.alvoCarga = c; campos.alvoReps = n;
        campos.titulo = titulo.value.trim() || tituloPR(b, c, n);
      } else if (tipo === 'medida') {
        var v = UI.lerValor(alvoMedida.value);
        if (!(v > 0)) { UI.aviso('Informe o alvo.'); alvoMedida.focus(); return false; }
        campos.campo = selCampo.value; campos.alvoMedida = v; campos.sentido = sentido;
        campos.titulo = titulo.value.trim() || tituloMedida();
      } else if (tipo === 'corrida') {
        var km = UI.lerValor(alvoKm.value), pace = UI.lerTempoVideo(alvoPace.value);
        if (modo === 'distancia' && !(km > 0)) { UI.aviso('Informe a distância.'); alvoKm.focus(); return false; }
        if (modo === 'ritmo' && !(pace > 0)) { UI.aviso('Informe o ritmo, ex.: 4:45.'); alvoPace.focus(); return false; }
        campos.modo = modo; campos.alvoKm = km > 0 ? km : 0; campos.alvoPace = pace;
        campos.titulo = titulo.value.trim() || tituloCorrida();
      } else if (!titulo.value.trim()) { titulo.focus(); return false; }
      var antes = m ? m.concluida : false;
      var salva = Dados.salvarMeta(campos, id);
      if (salva.tipo === 'pr' && salva.concluida && !antes) UI.aviso('Seu PR já bate essa meta · +' + UI.fmtNum(Dados.xpDaMeta(salva)) + ' XP');
      if (salva.tipo === 'medida' && salva.concluida && !antes) UI.aviso('O registro de hoje já bate essa meta · +' + UI.fmtNum(Dados.xpDaMeta(salva)) + ' XP');
      App.atualizar();
    } }];
    if (m) botoes.unshift({ texto: 'Excluir', classe: 'btn-perigo btn-esquerda', acao: function () {
      UI.confirmar('Excluir a meta "' + m.titulo + '"?' + (m.concluida ? ' O XP que ela rendeu será descontado.' : ''), function () { Dados.excluirMeta(m.id); App.atualizar(); });
    } });
    UI.modal(m ? 'Editar meta' : 'Nova meta', [
      el('div', { class: 'campo' }, [el('span', { class: 'campo-rotulo', text: 'Tipo' }), segTipo]),
      blocoPR,
      blocoMedida,
      blocoCorrida,
      UI.campo('Meta', titulo),
      el('div', { class: 'campos-linha' }, [campoArea, UI.campo('Dificuldade', selDif, 'Quanto mais difícil, mais XP ao concluir.')]),
      UI.campo('Prazo (opcional)', prazo),
      UI.campo('Descrição', descricao)
    ], botoes, { icone: 'alvo', subtitulo: 'Concluir metas faz você subir de patente.' });
    atualizar();
  }

  function alternar(m) {
    if (m.concluida) {
      UI.confirmar('Reabrir a meta "' + m.titulo + '"? O XP dela será descontado até você concluir de novo.', function () { Dados.concluirMeta(m.id, false); App.atualizar(); }, 'Reabrir');
      return;
    }
    Dados.concluirMeta(m.id, true);
    UI.aviso('Meta concluída · +' + UI.fmtNum(Dados.xpDaMeta(m)) + ' XP');
    App.atualizar();
  }

  function cartao(m) {
    var d = dificuldade(m.dificuldade), hoje = UI.hoje(), ehPR = m.tipo === 'pr', ehMedida = m.tipo === 'medida', ehCorrida = m.tipo === 'corrida';
    var pc = ehCorrida ? Dados.progressoMetaCorrida(m) : null;
    var pm = ehMedida ? Dados.progressoMetaMedida(m) : null;
    function val(v) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' ' + pm.campo[2]; }
    var atrasada = !m.concluida && m.prazo && m.prazo < hoje;
    var prazo = m.concluida ? (ehPR ? 'Batida em ' : 'Concluída em ') + UI.fmtData(m.dataConclusao)
      : m.prazo ? (atrasada ? 'Prazo vencido em ' : 'Até ') + UI.fmtData(m.prazo) : 'Sem prazo';
    var p = ehPR ? Dados.progressoMetaPR(m) : null;
    var marca = ehPR || ehMedida || ehCorrida
      ? el('span', { class: 'btn-check auto' + (m.concluida ? ' marcado' : ''), title: m.concluida ? 'Batida' : ehMedida ? 'Batida sozinha no registro do corpo' : 'Batida sozinha ao registrar o treino' }, UI.icone('check'))
      : el('button', { type: 'button', class: 'btn-check' + (m.concluida ? ' marcado' : ''), title: m.concluida ? 'Reabrir' : 'Concluir meta', onclick: function () { alternar(m); } }, UI.icone('check'));
    return el('div', { class: 'meta dif-' + m.dificuldade + (m.concluida ? ' concluida' : '') }, [
      marca,
      UI.simboloMeta(ehPR ? 'pr' : ehMedida ? 'medida' : 'treino'),
      el('button', { type: 'button', class: 'meta-corpo', title: 'Editar', onclick: function () { editar(m.id); } }, [
        el('span', { class: 'meta-titulo', text: m.titulo }),
        m.descricao ? el('span', { class: 'meta-descricao', text: m.descricao }) : null,
        p ? el('span', { class: 'meta-pr' }, [
          el('span', { text: (p.base ? p.base.nome + ' · ' : '') + 'PR atual: ' + Configuracoes.textoPR(p.pr) + ' · alvo: ' + (p.corpo ? m.alvoReps + ' reps' : kg(m.alvoCarga) + (m.alvoReps > 1 ? ' × ' + m.alvoReps : '')) }),
          UI.barra(p.pct)
        ]) : null,
        pc ? el('span', { class: 'meta-pr' }, [
          el('span', { text: m.modo === 'ritmo' ? 'Melhor ritmo em corridas de ' + Math.max(1, m.alvoKm || 0).toLocaleString('pt-BR') + ' km ou mais: ' + (pc.melhor ? UI.fmtTempoVideo(pc.melhor) + '/km' : '—') + ' · alvo: ' + UI.fmtTempoVideo(m.alvoPace) + '/km'
            : 'Maior distância: ' + (pc.melhor ? pc.melhor.toLocaleString('pt-BR') + ' km' : '—') + ' · alvo: ' + m.alvoKm.toLocaleString('pt-BR') + ' km' }),
          UI.barra(pc.pct)
        ]) : null,
        pm ? el('span', { class: 'meta-pr' }, [
          el('span', { text: pm.campo[1] + ' · ' + (pm.inicial != null ? 'início: ' + val(pm.inicial) + ' · ' : '') + 'atual: ' + (pm.atual ? val(pm.atual.valor) : '—') + ' · alvo: ' + val(m.alvoMedida) + (m.sentido === 'descer' ? ' ou menos' : ' ou mais') }),
          UI.barra(pm.pct)
        ]) : null,
        el('span', { class: 'meta-rodape' }, [
          UI.selo(ehPR ? 'Recorde' : ehMedida ? 'Medida' : ehCorrida ? 'Corrida' : nomeArea(m.area), 'info'),
          ehPR || ehMedida || ehCorrida ? UI.selo('automática', 'neutro') : null,
          UI.selo(d[1], 'neutro'),
          el('span', { class: 'meta-prazo' + (atrasada ? ' negativo' : ''), text: prazo })
        ])
      ]),
      el('span', { class: 'meta-xp', text: '+' + UI.fmtNum(d[2]) + ' XP' })
    ]);
  }

  function render(raiz) {
    var r = Patentes.calcular(), todas = Dados.metas();
    var daArea = todas.filter(function (m) { return area === 'todas' || m.area === area; });
    // Da mais fácil para a mais difícil e, dentro da mesma dificuldade, em ordem alfabética.
    var ordemDif = {};
    Dados.DIFICULDADES.forEach(function (d, i) { ordemDif[d[0]] = i; });
    var abertas = daArea.filter(function (m) { return !m.concluida; }).sort(function (a, b) {
      var da = ordemDif[a.dificuldade] != null ? ordemDif[a.dificuldade] : 1, dbb = ordemDif[b.dificuldade] != null ? ordemDif[b.dificuldade] : 1;
      return da - dbb || a.titulo.localeCompare(b.titulo, 'pt-BR', { numeric: true, sensitivity: 'base' });
    });
    var concluidas = daArea.filter(function (m) { return m.concluida; }).sort(function (a, b) { return (b.dataConclusao || '') < (a.dataConclusao || '') ? -1 : 1; });

    raiz.appendChild(el('div', { class: 'pagina-topo' }, [
      el('div', null, [
        el('h1', { class: 'pagina-titulo', text: 'Metas' }),
        el('div', { class: 'pagina-subtitulo', text: 'Metas recorrentes (por dia, semana ou mês) e metas de longo prazo. Cada uma cumprida rende XP.' })
      ]),
      el('div', { class: 'pagina-acoes' }, [
        UI.botao('Meta recorrente', function () { Habitos.editar(); }, 'btn-secundario', 'mais'),
        UI.botao('Meta de longo prazo', function () { editar(null, area === 'todas' ? null : area); }, 'btn-primario', 'mais')
      ])
    ]));

    raiz.appendChild(el('button', { type: 'button', class: 'painel faixa-patente', title: 'Ver minha patente', onclick: Patentes.abrir }, [
      Patentes.insignia(r.indice, 'grande'),
      el('div', { class: 'faixa-patente-texto' }, [
        el('div', { class: 'patente-nome', text: r.patente.nome }),
        UI.barra(r.pct),
        el('div', { class: 'campo-ajuda', text: UI.fmtNum(r.xp) + ' XP' + (r.proxima ? ' · faltam ' + UI.fmtNum(r.falta) + ' para ' + r.proxima.nome : ' · patente máxima') })
      ]),
      r.proxima ? el('div', { class: 'faixa-patente-proxima' }, [Patentes.insignia(r.proxima.indice, 'media'), el('span', { text: r.proxima.nome })]) : null
    ]));

    raiz.appendChild(Habitos.painelGerenciar());
    raiz.appendChild(el('h2', { class: 'secao-titulo titulo-manual', text: 'Metas de longo prazo' }));
    raiz.appendChild(el('div', { class: 'segmentado segmentado-areas' }, [['todas', 'Todas']].concat(Dados.AREAS).map(function (a) {
      var n = todas.filter(function (m) { return !m.concluida && (a[0] === 'todas' || m.area === a[0]); }).length;
      return el('button', { type: 'button', class: area === a[0] ? 'ativo' : '', onclick: function () { area = a[0]; App.atualizar(); } }, [a[1], n ? el('span', { class: 'secao-contagem', text: n }) : null]);
    })));

    if (!abertas.length) raiz.appendChild(el('div', { class: 'vazio' }, [
      el('p', { class: 'vazio-destaque', text: todas.length ? 'Nenhuma meta em aberto aqui' : 'Nenhuma meta ainda' }),
      el('p', { text: 'Comece por algo concreto e com data: correr 10 km, chegar a um peso, terminar um curso ou um recorde (PR) como supino com 50 kg, que é batido sozinho quando você registrar o treino.' }),
      el('div', { class: 'vazio-acoes' }, UI.botao('Criar meta', function () { editar(null, area === 'todas' ? null : area); }, 'btn-primario'))
    ]));
    else raiz.appendChild(el('div', { class: 'lista-metas' }, abertas.map(cartao)));

    if (concluidas.length) {
      raiz.appendChild(el('button', { type: 'button', class: 'link link-concluidos', onclick: function () { mostrarConcluidas = !mostrarConcluidas; App.atualizar(); },
        text: (mostrarConcluidas ? 'Ocultar' : 'Mostrar') + ' concluídas (' + concluidas.length + ')' }));
      if (mostrarConcluidas) raiz.appendChild(el('div', { class: 'lista-metas' }, concluidas.map(cartao)));
    }
  }

  return { render: render, editar: editar };
})();
