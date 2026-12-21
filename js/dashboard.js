// Dashboard: gráficos interativos (cada exercício e as medidas do corpo), fotos, treinos por semana e cargas.
// Os gráficos são SVG simples, numa cor só por gráfico; passar o mouse (ou tocar) numa barra ou ponto mostra o valor.
var Dashboard = (function () {
  var el = UI.el, NS = 'http://www.w3.org/2000/svg';
  var SEMANAS = 8;

  function svg(tag, attrs, filhos) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    (filhos || []).forEach(function (f) { if (f) n.appendChild(f); });
    return n;
  }
  function titulo(texto) { var t = document.createElementNS(NS, 'title'); t.textContent = texto; return t; }
  function fmt(v, casas) { return Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas == null ? 1 : casas }); }

  // Segundas-feiras das últimas N semanas (da mais antiga para a atual).
  function semanas(n) {
    var hoje = UI.hoje(), ini = UI.somarDias(hoje, -Dados.diaDaSemana(hoje)), l = [];
    for (var i = n - 1; i >= 0; i--) l.push(UI.somarDias(ini, -7 * i));
    return l;
  }
  function rotuloSemana(seg) { return UI.fmtDiaMes(seg); }

  // ---------- Números por semana ----------
  function treinosNaSemana(seg) {
    var fim = UI.somarDias(seg, 6);
    return Dados.historico().filter(function (r) { return r.data >= seg && r.data <= fim; }).length;
  }
  function minutosNaSemana(seg) {
    var fim = UI.somarDias(seg, 6);
    return Math.round(Dados.historico().filter(function (r) { return r.data >= seg && r.data <= fim; }).reduce(function (s, r) { return s + Dados.duracaoSeg(r); }, 0) / 60);
  }
  // Metas recorrentes: dias cumpridos das metas diárias + metas semanais batidas, sobre o possível até hoje.
  function metasNaSemana(seg) { return Dados.cumprimentoNaSemana(seg); }
  function dietaNaSemana(seg) {
    var s = Dados.semanaDieta(seg);
    s.pct = s.total ? Math.round(s.dieta / s.total * 100) : null;
    return s;
  }

  // ---------- Gráficos ----------
  // Barras verticais, uma por semana. dados: [{ rotulo, valor (null = sem dado), dica }]. max: topo da escala.
  function barras(dados, max, sufixo, classe) {
    var L = 320, A = 150, base = 120, topo = 14, larg = L / dados.length, barra = Math.min(26, larg * 0.6);
    max = Math.max(max || 0, 1);
    var g = [svg('line', { x1: 0, x2: L, y1: base, y2: base, class: 'eixo' })];
    [0.5, 1].forEach(function (f) { g.push(svg('line', { x1: 0, x2: L, y1: base - (base - topo) * f, y2: base - (base - topo) * f, class: 'grade' })); });
    dados.forEach(function (d, i) {
      var x = i * larg + (larg - barra) / 2, cx = i * larg + larg / 2;
      var h = d.valor == null ? 0 : Math.max(d.valor > 0 ? 3 : 0, (base - topo) * Math.min(1, d.valor / max));
      var atual = i === dados.length - 1;
      var grupo = svg('g', { class: 'barra-grupo' + (atual ? ' atual' : '') }, [
        titulo(d.dica || (d.rotulo + ': ' + (d.valor == null ? 'sem dados' : fmt(d.valor) + sufixo))),
        svg('rect', { x: i * larg, y: 0, width: larg, height: A, class: 'alvo' }),
        h ? svg('path', { d: barraArredondada(x, base, barra, h), class: 'barra ' + (classe || '') }) : svg('line', { x1: x, x2: x + barra, y1: base - 1, y2: base - 1, class: 'barra-vazia' }),
        svg('text', { x: cx, y: A - 12, class: 'rotulo-x', 'text-anchor': 'middle' })
      ]);
      grupo.lastChild.textContent = d.rotulo;
      if (atual && d.valor != null) {
        var t = svg('text', { x: cx, y: base - h - 5, class: 'rotulo-valor', 'text-anchor': 'middle' });
        t.textContent = fmt(d.valor) + sufixo;
        grupo.appendChild(t);
      }
      g.push(grupo);
    });
    return svg('svg', { viewBox: '0 0 ' + L + ' ' + A, class: 'grafico', role: 'img' }, g);
  }
  function barraArredondada(x, base, w, h) {
    var r = Math.min(4, h, w / 2), y = base - h;
    return 'M' + x + ',' + base + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + 'V' + base + 'Z';
  }

  // Linha no tempo. pontos: [{ data, valor }] em ordem. Escala com folga em volta dos valores.
  function linha(pontos, unidade) {
    var L = 320, A = 150, esq = 34, dir = 12, topo = 14, base = 120;
    if (!pontos.length) return el('p', { class: 'modal-desc', text: 'Sem registros ainda.' });
    var vals = pontos.map(function (p) { return p.valor; }), min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
    var folga = Math.max((max - min) * 0.2, max * 0.01, 0.5);
    min -= folga; max += folga;
    function x(i) { return pontos.length === 1 ? (esq + L - dir) / 2 : esq + (L - esq - dir) * i / (pontos.length - 1); }
    function y(v) { return base - (base - topo) * (v - min) / (max - min); }
    var g = [svg('line', { x1: esq, x2: L - dir, y1: base, y2: base, class: 'eixo' })];
    [min + folga, max - folga].forEach(function (v) {
      g.push(svg('line', { x1: esq, x2: L - dir, y1: y(v), y2: y(v), class: 'grade' }));
      var t = svg('text', { x: esq - 6, y: y(v) + 4, class: 'rotulo-y', 'text-anchor': 'end' }); t.textContent = fmt(v); g.push(t);
    });
    if (pontos.length > 1) g.push(svg('polyline', { points: pontos.map(function (p, i) { return x(i) + ',' + y(p.valor); }).join(' '), class: 'linha' }));
    pontos.forEach(function (p, i) {
      var ultimo = i === pontos.length - 1;
      var grupo = svg('g', { class: 'ponto-grupo' }, [
        titulo(UI.fmtData(p.data) + ': ' + fmt(p.valor) + ' ' + unidade),
        svg('circle', { cx: x(i), cy: y(p.valor), r: 14, class: 'alvo' }),
        svg('circle', { cx: x(i), cy: y(p.valor), r: ultimo ? 5 : 4, class: 'ponto' + (ultimo ? ' atual' : '') })
      ]);
      if (i === 0 || ultimo) {
        var t = svg('text', { x: x(i), y: A - 12, class: 'rotulo-x', 'text-anchor': i === 0 && pontos.length > 1 ? 'start' : ultimo && pontos.length > 1 ? 'end' : 'middle' });
        t.textContent = UI.fmtDiaMes(p.data);
        grupo.appendChild(t);
      }
      g.push(grupo);
    });
    return svg('svg', { viewBox: '0 0 ' + L + ' ' + A, class: 'grafico', role: 'img' }, g);
  }

  // ---------- Peças da página ----------
  function kpi(rotulo, valor, detalhe, classe) {
    return el('div', { class: 'kpi' }, [
      el('span', { class: 'kpi-rotulo', text: rotulo }),
      el('strong', { class: 'kpi-valor', text: valor }),
      detalhe ? el('span', { class: 'kpi-detalhe ' + (classe || ''), text: detalhe }) : null
    ]);
  }
  function variacao(atual, anterior, sufixo) {
    if (atual == null || anterior == null) return { texto: null, classe: '' };
    var d = atual - anterior;
    return { texto: (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '= ') + fmt(Math.abs(d)) + sufixo + ' vs semana passada', classe: d > 0 ? 'positivo' : d < 0 ? 'negativo' : 'neutro' };
  }

  function cartaoGrafico(tituloTexto, sub, grafico, tabela) {
    var verTabela = false, area = el('div', { class: 'grafico-area' }, grafico);
    var botao = el('button', { type: 'button', class: 'link', text: 'Ver tabela', onclick: function () {
      verTabela = !verTabela;
      area.innerHTML = '';
      area.appendChild(verTabela ? tabela : grafico);
      botao.textContent = verTabela ? 'Ver gráfico' : 'Ver tabela';
    } });
    return el('section', { class: 'painel cartao-grafico' }, [
      el('div', { class: 'painel-lado-topo' }, [el('div', null, [el('h2', { class: 'secao-titulo', text: tituloTexto }), sub ? el('div', { class: 'campo-ajuda', text: sub }) : null]), tabela ? botao : null]),
      area
    ]);
  }
  function tabelaSimples(cab, linhas) {
    return el('table', { class: 'tabela-evolucao tabela-dash' }, [
      el('thead', null, el('tr', null, cab.map(function (c) { return el('th', { text: c }); }))),
      el('tbody', null, linhas.map(function (l) { return el('tr', null, l.map(function (c) { return el('td', { text: c }); })); }))
    ]);
  }

  // Evolução das cargas: primeiro e último resultado e o recorde (PR) de cada exercício da biblioteca.
  function progressoExercicios() {
    var linhas = [], finalizados = {};
    Dados.historico().forEach(function (r) { finalizados[r.id] = 1; });
    Dados.GRUPOS.forEach(function (g) {
      Dados.biblioteca(g[0], true).forEach(function (b) {
        var res = Dados.resultadosDaBase(b.id).filter(function (x) { return finalizados[x.registroId]; });
        if (!res.length) return;
        linhas.push({ b: b, grupo: g[1], primeiro: { x: res[0] }, ultimo: { x: res[res.length - 1] }, pr: Dados.prDaBase(b.id), vezes: res.length });
      });
    });
    if (!linhas.length) return el('p', { class: 'modal-desc', text: 'Aparece aqui depois dos primeiros treinos registrados.' });
    function res(x) { return x.semCarga ? x.reps + ' reps' : fmt(x.carga) + ' kg × ' + x.reps; }
    return el('div', { class: 'tabela-rolagem' }, el('table', { class: 'tabela-evolucao tabela-dash' }, [
      el('thead', null, el('tr', null, ['Exercício', 'Primeiro', 'Último', 'PR', 'Evolução', 'Vezes'].map(function (c) { return el('th', { text: c }); }))),
      el('tbody', null, linhas.map(function (l) {
        var semCarga = l.ultimo.x.semCarga, d = semCarga ? l.ultimo.x.reps - l.primeiro.x.reps : l.ultimo.x.carga - l.primeiro.x.carga;
        return el('tr', null, [
          el('td', null, [el('strong', { text: l.b.nome }), el('small', { class: 'dif', text: l.grupo })]),
          el('td', { text: res(l.primeiro.x) }),
          el('td', { text: res(l.ultimo.x) }),
          el('td', { text: l.pr ? res(l.pr) : '—' }),
          el('td', { class: d > 0 ? 'positivo' : d < 0 ? 'negativo' : 'neutro', text: (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d)) + (semCarga ? ' reps' : ' kg') }),
          el('td', { text: String(l.vezes) })
        ]);
      }))
    ]));
  }

  // ---------- Gráfico de linha interativo ----------
  // pontos: [{ data, valor, destaque (recorde) }] em ordem de data. Eixo x no tempo; passar o mouse (ou tocar, ou
  // usar as setas do teclado) mostra a linha vertical e a dica com a data e o valor do ponto mais próximo.
  // o: { unidade, casas, meta: { valor, rotulo } }
  function escalaBonita(min, max, n) {
    if (min === max) { min -= 1; max += 1; }
    var passo = Math.pow(10, Math.floor(Math.log10((max - min) / n))), err = (max - min) / n / passo;
    passo *= err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1;
    var ini = Math.floor(min / passo) * passo, fim = Math.ceil(max / passo) * passo, l = [];
    for (var v = ini; v <= fim + passo / 2; v += passo) l.push(Math.round(v * 1000) / 1000);
    return l;
  }
  function graficoInterativo(pontos, o) {
    o = o || {};
    var caixa = el('div', { class: 'grafico-interativo' });
    if (!pontos.length) { caixa.appendChild(el('p', { class: 'modal-desc', text: 'Sem registros neste período.' })); return caixa; }
    var L = 520, A = 220, esq = 40, dir = 14, topo = 14, base = A - 28;
    var t = pontos.map(function (p) { return new Date(p.data + 'T12:00:00').getTime(); });
    var t0 = t[0], t1 = t[t.length - 1];
    var vals = pontos.map(function (p) { return p.valor; }).concat(o.meta ? [o.meta.valor] : []);
    var ticks = escalaBonita(Math.min.apply(null, vals), Math.max.apply(null, vals), 4), ymin = ticks[0], ymax = ticks[ticks.length - 1];
    function x(i) { return t1 === t0 ? (esq + L - dir) / 2 : esq + (L - esq - dir) * (t[i] - t0) / (t1 - t0); }
    function y(v) { return base - (base - topo) * (v - ymin) / (ymax - ymin); }
    function val(v) { return fmt(v, o.casas == null ? 1 : o.casas) + (o.unidade || ''); }
    var g = [];
    ticks.forEach(function (v) {
      g.push(svg('line', { x1: esq, x2: L - dir, y1: y(v), y2: y(v), class: v === ymin ? 'eixo' : 'grade' }));
      var tx = svg('text', { x: esq - 8, y: y(v) + 4, class: 'rotulo-y', 'text-anchor': 'end' }); tx.textContent = fmt(v); g.push(tx);
    });
    // Datas no eixo x: a primeira, a do meio e a última.
    [0, Math.floor((pontos.length - 1) / 2), pontos.length - 1].filter(function (i, k, a) { return a.indexOf(i) === k; }).forEach(function (i) {
      var tx = svg('text', { x: x(i), y: A - 8, class: 'rotulo-x', 'text-anchor': pontos.length === 1 ? 'middle' : i === 0 ? 'start' : i === pontos.length - 1 ? 'end' : 'middle' });
      tx.textContent = UI.fmtDiaMes(pontos[i].data); g.push(tx);
    });
    if (o.meta) {
      g.push(svg('line', { x1: esq, x2: L - dir, y1: y(o.meta.valor), y2: y(o.meta.valor), class: 'gi-meta' }));
      var tm = svg('text', { x: L - dir, y: y(o.meta.valor) - 6, class: 'rotulo-y', 'text-anchor': 'end' }); tm.textContent = (o.meta.rotulo || 'Meta') + ' ' + val(o.meta.valor); g.push(tm);
    }
    if (pontos.length > 1) {
      g.push(svg('path', { d: 'M' + pontos.map(function (p, i) { return x(i) + ',' + y(p.valor); }).join('L') + 'L' + x(pontos.length - 1) + ',' + base + 'L' + x(0) + ',' + base + 'Z', class: 'gi-area' }));
      g.push(svg('polyline', { points: pontos.map(function (p, i) { return x(i) + ',' + y(p.valor); }).join(' '), class: 'gi-linha' }));
    }
    pontos.forEach(function (p, i) {
      g.push(p.destaque ? svg('rect', { x: x(i) - 5, y: y(p.valor) - 5, width: 10, height: 10, transform: 'rotate(45 ' + x(i) + ' ' + y(p.valor) + ')', class: 'gi-ponto gi-recorde' })
        : svg('circle', { cx: x(i), cy: y(p.valor), r: pontos.length > 40 ? 2.5 : 4, class: 'gi-ponto' }));
    });
    var mira = svg('line', { x1: 0, x2: 0, y1: topo, y2: base, class: 'gi-mira', visibility: 'hidden' });
    var marca = svg('circle', { cx: 0, cy: 0, r: 6, class: 'gi-marca', visibility: 'hidden' });
    g.push(mira, marca);
    var area = svg('rect', { x: esq - 10, y: 0, width: L - esq - dir + 20, height: A, class: 'alvo' });
    g.push(area);
    var resumo = pontos.length + ' registros, de ' + val(pontos[0].valor) + ' em ' + UI.fmtData(pontos[0].data) + ' a ' + val(pontos[pontos.length - 1].valor) + ' em ' + UI.fmtData(pontos[pontos.length - 1].data);
    var grafico = svg('svg', { viewBox: '0 0 ' + L + ' ' + A, class: 'grafico gi-svg', role: 'img', 'aria-label': (o.titulo ? o.titulo + ': ' : '') + resumo, tabindex: '0' }, g);
    var dica = el('div', { class: 'gi-dica', hidden: true });
    var atual = -1;
    function mostrar(i) {
      atual = i;
      var p = pontos[i], cx = x(i), cy = y(p.valor);
      mira.setAttribute('x1', cx); mira.setAttribute('x2', cx); mira.setAttribute('visibility', 'visible');
      marca.setAttribute('cx', cx); marca.setAttribute('cy', cy); marca.setAttribute('visibility', 'visible');
      dica.innerHTML = '';
      dica.appendChild(el('span', { class: 'gi-dica-data', text: UI.fmtData(p.data) }));
      dica.appendChild(el('strong', { text: val(p.valor) + (p.destaque ? ' · recorde' : '') }));
      if (p.extra) dica.appendChild(el('span', { class: 'gi-dica-extra', text: p.extra }));
      dica.hidden = false;
      var pct = cx / L * 100;
      dica.style.left = pct + '%';
      dica.style.top = (cy / A * 100) + '%';
      dica.classList.toggle('a-esquerda', pct > 70);
    }
    function esconder() { mira.setAttribute('visibility', 'hidden'); marca.setAttribute('visibility', 'hidden'); dica.hidden = true; }
    function maisProximo(ev) {
      var e = ev.touches ? ev.touches[0] : ev, r = grafico.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * L, melhor = 0;
      pontos.forEach(function (p, i) { if (Math.abs(x(i) - px) < Math.abs(x(melhor) - px)) melhor = i; });
      return melhor;
    }
    grafico.addEventListener('mousemove', function (ev) { mostrar(maisProximo(ev)); });
    grafico.addEventListener('touchstart', function (ev) { mostrar(maisProximo(ev)); }, { passive: true });
    grafico.addEventListener('touchmove', function (ev) { mostrar(maisProximo(ev)); }, { passive: true });
    grafico.addEventListener('mouseleave', esconder);
    grafico.addEventListener('blur', esconder);
    grafico.addEventListener('focus', function () { mostrar(pontos.length - 1); });
    grafico.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { ev.preventDefault(); mostrar(Math.max(0, Math.min(pontos.length - 1, (atual < 0 ? pontos.length - 1 : atual) + (ev.key === 'ArrowLeft' ? -1 : 1)))); }
    });
    caixa.appendChild(grafico);
    caixa.appendChild(dica);
    return caixa;
  }
  function segmentado(opcoes, atual, aoEscolher) {
    return el('div', { class: 'segmentado' }, opcoes.map(function (op) {
      return el('button', { type: 'button', class: op[0] === atual ? 'ativo' : '', 'aria-pressed': op[0] === atual ? 'true' : 'false', text: op[1], onclick: function () { aoEscolher(op[0]); } });
    }));
  }

  // ---------- Gráfico A: evolução de um exercício ----------
  var estado = { exercicio: null, metrica: 'carga', periodo: 'tudo', medida: 'peso' };
  var METRICAS = [['carga', 'Carga'], ['rm', '1RM estimado'], ['reps', 'Repetições']];
  var PERIODOS_GRAF = [['30', '1 mês'], ['90', '3 meses'], ['tudo', 'Tudo']];
  function painelExercicio() {
    var finalizados = {};
    Dados.historico().forEach(function (r) { finalizados[r.id] = 1; });
    var comDados = [];
    Dados.GRUPOS.forEach(function (gr) {
      Dados.biblioteca(gr[0], true).forEach(function (b) {
        var res = Dados.resultadosDaBase(b.id).filter(function (x) { return finalizados[x.registroId]; });
        if (res.length) comDados.push({ b: b, grupo: gr, res: res });
      });
    });
    var secao = el('section', { class: 'painel painel-grafico' });
    secao.appendChild(el('div', { class: 'painel-lado-topo' }, [el('h2', { class: 'secao-titulo', text: 'Evolução por exercício' })]));
    if (!comDados.length) { secao.appendChild(el('p', { class: 'modal-desc', text: 'O gráfico aparece depois dos primeiros treinos registrados.' })); return secao; }
    var item = comDados.filter(function (c) { return c.b.id === estado.exercicio; })[0] || comDados[0];
    estado.exercicio = item.b.id;
    var semCarga = item.res.every(function (x) { return x.semCarga; });
    var metrica = semCarga ? 'reps' : estado.metrica;
    var sel = el('select', { 'aria-label': 'Exercício', onchange: function () { estado.exercicio = sel.value; App.atualizar(); } });
    Dados.GRUPOS.forEach(function (gr) {
      var doGrupo = comDados.filter(function (c) { return c.grupo === gr; });
      if (doGrupo.length) sel.appendChild(el('optgroup', { label: gr[1] }, doGrupo.map(function (c) { return el('option', { value: c.b.id, text: c.b.nome, selected: c === item }); })));
    });
    var limite = estado.periodo === 'tudo' ? null : UI.somarDias(UI.hoje(), -Number(estado.periodo));
    var res = item.res.filter(function (x) { return !limite || x.data >= limite; });
    function valor(x) { return metrica === 'reps' ? x.reps : metrica === 'rm' ? Math.round(x.carga * (1 + x.reps / 30) * 10) / 10 : x.carga; }
    // Recorde: o melhor até aquele treino (carga, e na mesma carga mais repetições; nas outras métricas, o maior valor).
    var melhor = null;
    item.res.forEach(function (x) {
      var bate = !melhor || (metrica === 'carga' ? x.carga > melhor.carga || (x.carga === melhor.carga && x.reps > melhor.reps) : valor(x) > valor(melhor));
      x._recorde = bate; if (bate) melhor = x;
    });
    var pontos = res.map(function (x) { return { data: x.data, valor: valor(x), destaque: x._recorde, extra: x.semCarga ? x.reps + ' repetições' : fmt(x.carga) + ' kg × ' + x.reps + ' reps' }; });
    var ult = item.res[item.res.length - 1], pri = item.res[0], d = valor(ult) - valor(pri), uni = metrica === 'reps' ? ' reps' : ' kg';
    secao.appendChild(el('div', { class: 'grafico-controles' }, [
      sel,
      semCarga ? el('span', { class: 'campo-ajuda', text: 'Peso do corpo: repetições' }) : segmentado(METRICAS, metrica, function (v) { estado.metrica = v; App.atualizar(); }),
      segmentado(PERIODOS_GRAF, estado.periodo, function (v) { estado.periodo = v; App.atualizar(); })
    ]));
    secao.appendChild(el('div', { class: 'grafico-resumo' }, [
      el('span', null, ['Atual ', el('strong', { text: fmt(valor(ult)) + uni })]),
      item.res.length > 1 ? el('span', { class: d > 0 ? 'positivo' : d < 0 ? 'negativo' : '', text: (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d)) + uni + ' desde ' + UI.fmtDiaMes(pri.data) }) : null,
      el('span', null, ['Recorde ', el('strong', { text: fmt(valor(melhor)) + uni })]),
      el('span', { class: 'grafico-legenda' }, [el('i', { class: 'leg-recorde', 'aria-hidden': 'true' }), 'recorde'])
    ]));
    secao.appendChild(graficoInterativo(pontos, { unidade: uni, titulo: item.b.nome + ' · ' + (METRICAS.filter(function (m) { return m[0] === metrica; })[0] || METRICAS[0])[1] }));
    if (metrica === 'rm') secao.appendChild(el('p', { class: 'campo-ajuda', text: '1RM estimado: a carga que você levantaria uma vez, calculada da carga e das repetições da última série (fórmula de Epley).' }));
    return secao;
  }

  // ---------- Gráfico C: medidas do corpo ----------
  function painelMedidas() {
    var lista = Dados.medidas().slice().reverse(); // da mais antiga para a mais recente
    var secao = el('section', { class: 'painel painel-grafico' });
    secao.appendChild(el('div', { class: 'painel-lado-topo' }, [el('h2', { class: 'secao-titulo', text: 'Medidas do corpo' })]));
    if (!lista.length) { secao.appendChild(el('p', { class: 'modal-desc', text: 'O gráfico aparece depois do primeiro registro do corpo (em Configurações).' })); return secao; }
    var campo = Dieta.MEDIDAS.filter(function (x) { return x[0] === estado.medida; })[0] || Dieta.MEDIDAS[0];
    var pontos = lista.filter(function (m) { return m[campo[0]] != null; }).map(function (m) { return { data: m.data, valor: m[campo[0]] }; });
    // Meta de medida para este campo (a em aberto; se não houver, a última batida).
    var metas = Dados.metas().filter(function (m) { return m.tipo === 'medida' && m.campo === campo[0]; });
    var meta = metas.filter(function (m) { return !m.concluida; })[0] || metas[metas.length - 1];
    secao.appendChild(el('div', { class: 'grafico-controles' }, [
      segmentado(Dieta.MEDIDAS.map(function (x) { return [x[0], x[1].replace(' em jejum', '')]; }), campo[0], function (v) { estado.medida = v; App.atualizar(); })
    ]));
    if (pontos.length) {
      var pri = pontos[0], ult = pontos[pontos.length - 1], d = ult.valor - pri.valor;
      secao.appendChild(el('div', { class: 'grafico-resumo' }, [
        el('span', null, ['Atual ', el('strong', { text: fmt(ult.valor) + ' ' + campo[2] })]),
        pontos.length > 1 ? el('span', { text: (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d)) + ' ' + campo[2] + ' desde ' + UI.fmtDiaMes(pri.data) }) : null,
        meta ? el('span', { class: 'grafico-legenda' }, [el('i', { class: 'leg-meta', 'aria-hidden': 'true' }), 'meta ' + fmt(meta.alvoMedida) + ' ' + campo[2] + (meta.concluida ? ' (batida)' : '')]) : null
      ]));
    }
    secao.appendChild(graficoInterativo(pontos, { unidade: ' ' + campo[2], titulo: campo[1], meta: meta ? { valor: meta.alvoMedida, rotulo: 'Meta' } : null }));
    return secao;
  }

  // Página "Dashboard": medidas do corpo e fotos, gráficos interativos (exercício e medidas), treinos por semana
  // e a evolução das cargas nos exercícios.
  function render(raiz) {
    var segs = semanas(SEMANAS);
    var medidas = Dados.medidas().slice().reverse(); // da mais antiga para a mais recente
    raiz.appendChild(el('div', { class: 'pagina-topo' }, el('div', null, [
      el('h1', { class: 'pagina-titulo', text: 'Dashboard' }),
      el('div', { class: 'pagina-subtitulo', text: 'Evolução das medidas, das fotos e de cada exercício.' })
    ])));
    var pend = Dieta.painelPendente();
    if (pend) raiz.appendChild(pend);
    // Gráficos interativos: um exercício em detalhe e as medidas do corpo.
    raiz.appendChild(el('div', { class: 'grade-graficos-interativos' }, [painelExercicio(), painelMedidas()]));
    // Cartões das medidas (atual e diferença desde o início) e comparação de fotos.
    if (medidas.length) raiz.appendChild(el('h2', { class: 'secao-titulo titulo-manual', text: 'Corpo' }));
    Dieta.renderEvolucao(raiz);
    var dadosTreino = segs.map(function (s) { var n = treinosNaSemana(s), m = minutosNaSemana(s); return { rotulo: rotuloSemana(s), valor: n, dica: 'Semana de ' + UI.fmtDiaMes(s) + ': ' + n + (n === 1 ? ' treino' : ' treinos') + (m ? ' · ' + m + ' min' : '') }; });
    var maxTreino = Math.max(5, Math.max.apply(null, dadosTreino.map(function (d) { return d.valor; })));
    raiz.appendChild(el('h2', { class: 'secao-titulo titulo-manual', text: 'Treino' }));
    raiz.appendChild(el('div', { class: 'grade-graficos-dash' }, [
      cartaoGrafico('Treinos por semana', 'Treinos feitos, de segunda a domingo', barras(dadosTreino, maxTreino, '', 'cor-treino'),
        tabelaSimples(['Semana', 'Treinos', 'Minutos'], segs.slice().reverse().map(function (s) { return [UI.fmtDiaMes(s), String(treinosNaSemana(s)), String(minutosNaSemana(s))]; })))
    ]));
    raiz.appendChild(el('section', { class: 'painel' }, [el('h2', { class: 'secao-titulo', text: 'Evolução nos exercícios' }), progressoExercicios()]));
  }
  return { render: render };
})();
