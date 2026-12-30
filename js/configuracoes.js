// Página "Configurações": perfil (nome e foto).
var Configuracoes = (function () {
  var el = UI.el;

  // A foto é reduzida para 256px e guardada junto com os dados (assim aparece em qualquer aparelho).
  function reduzirFoto(arquivo, pronto) {
    var leitor = new FileReader();
    leitor.onload = function () {
      var img = new Image();
      img.onload = function () {
        var lado = Math.min(img.width, img.height), tam = 256, c = document.createElement('canvas');
        c.width = c.height = tam;
        c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, tam, tam);
        pronto(c.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = function () { UI.aviso('Não foi possível ler a imagem.'); };
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  }

  function painelPerfil() {
    var p = Dados.db.perfil;
    var nome = el('input', { type: 'text', value: p.nome || '', placeholder: 'Seu nome', maxLength: 60 });
    var inicio = el('input', { type: 'date', value: Dados.inicioProjeto() });
    var arquivo = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: function () {
      if (arquivo.files[0]) reduzirFoto(arquivo.files[0], function (url) { Dados.atualizarPerfil({ foto: url }); App.atualizar(); });
    } });
    return el('section', { class: 'painel' }, [
      el('h2', { class: 'secao-titulo', text: 'Perfil' }),
      el('div', { class: 'perfil-edicao' }, [
        App.fotoPerfil(p),
        el('div', { class: 'perfil-campos' }, [
          el('div', { class: 'campos-linha' }, [UI.campo('Nome', nome), UI.campo('Início do projeto', inicio, 'A Página Inicial conta os dias a partir desta data.')]),
          el('div', { class: 'pasta-acoes' }, [
            UI.botao('Salvar', function () { Dados.atualizarPerfil({ nome: nome.value, inicio: inicio.value }); App.atualizar(); UI.aviso('Perfil salvo'); }, 'btn-primario'),
            UI.botao('Trocar foto…', function () { arquivo.click(); }, 'btn-secundario'),
            p.foto ? UI.botao('Remover foto', function () { Dados.atualizarPerfil({ foto: null }); App.atualizar(); }, 'btn-contorno') : null,
            arquivo
          ])
        ])
      ])
    ]);
  }

  // Padrão de cada tipo de série (usado em exercícios novos, no "Usar padrão" e ao trocar o tipo de uma série).
  function painelSeries() {
    var campos = {};
    var linhas = Dados.ROTULOS_SERIE.map(function (r) {
      var p = Dados.padraoSerie(r[0]);
      var pct = el('input', { type: 'number', min: 0, max: 200, step: 5, value: p.pct });
      var reps = el('input', { type: 'text', value: p.reps, placeholder: 'ex.: 5-9', maxLength: 12 });
      var desc = el('input', { type: 'text', value: UI.campoTempo(p.descanso), placeholder: 'ex.: 1m30s', maxLength: 10 });
      campos[r[0]] = { pct: pct, reps: reps, descanso: desc };
      return el('div', { class: 'padrao-linha' }, [
        el('span', { class: 'padrao-nome', text: r[1] }),
        UI.campo('% da carga', pct), UI.campo('Repetições', reps), UI.campo('Descanso depois', desc)
      ]);
    });
    return el('section', { class: 'painel' }, [
      el('div', { class: 'painel-lado-topo' }, [el('h2', { class: 'secao-titulo', text: 'Padrão das séries de musculação' })]),
      el('p', { class: 'modal-desc cfg-ajuda', text: 'Vale para exercícios novos, para o botão "Usar padrão" e quando você troca o tipo de uma série. Os exercícios já cadastrados mantêm os valores deles. Na série válida, use uma faixa (ex.: 5-9): passar do máximo mostra os parabéns e a sugestão de aumentar a carga.' }),
      el('div', { class: 'padroes-series' }, linhas),
      el('div', { class: 'pasta-acoes' }, [
        UI.botao('Salvar padrão', function () {
          var dados = {}, erro = null;
          Object.keys(campos).forEach(function (k) {
            var d = UI.lerTempo(campos[k].descanso.value);
            if (isNaN(d)) erro = campos[k].descanso;
            dados[k] = { pct: Number(campos[k].pct.value), reps: campos[k].reps.value, descanso: d };
          });
          if (erro) { UI.aviso('Descanso inválido. Use, por exemplo, 45s, 2m ou 1m30s.'); erro.focus(); return; }
          Dados.salvarPadroesSerie(dados);
          UI.aviso('Padrão das séries salvo');
          App.atualizar();
        }, 'btn-primario'),
        UI.botao('Voltar ao padrão original', function () { Dados.restaurarPadroesSerie(); App.atualizar(); }, 'btn-contorno')
      ])
    ]);
  }

  // ---------- Exercícios (biblioteca por grupamento) ----------
  function kg(v) { return (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' kg'; }
  function textoPR(pr) { return !pr ? 'sem registro' : pr.semCarga ? pr.reps + ' reps' : kg(pr.carga) + ' × ' + pr.reps; }
  function nomeGrupo(g) { var x = Dados.GRUPOS.filter(function (y) { return y[0] === g; })[0]; return x ? x[1] : ''; }

  function segmentado(opcoes, atual, aoEscolher) {
    var botoes = opcoes.map(function (o) {
      return el('button', { type: 'button', class: o[0] === atual ? 'ativo' : '', text: o[1], onclick: function () {
        botoes.forEach(function (b, i) { b.classList.toggle('ativo', opcoes[i][0] === o[0]); });
        aoEscolher(o[0]);
      } });
    });
    return el('div', { class: 'segmentado' }, botoes);
  }

  // Escolha do grupamento: uma linha para os membros superiores e outra para os inferiores (uma escolha só).
  function seletorGrupo(atual, aoEscolher) {
    var botoes = [];
    var linhas = Dados.MEMBROS.map(function (m) {
      return el('div', { class: 'filtro-linha' }, [el('span', { class: 'filtro-rotulo', text: m[0] === 'superiores' ? 'Superiores' : 'Inferiores' }),
        el('div', { class: 'segmentado' }, m[2].map(function (g) {
          var b = el('button', { type: 'button', class: g[0] === atual ? 'ativo' : '', text: g[1], onclick: function () {
            botoes.forEach(function (x) { x.classList.toggle('ativo', x === b); });
            aoEscolher(g[0]);
          } });
          botoes.push(b);
          return b;
        }))]);
    });
    return el('div', { class: 'filtros-dois' }, linhas);
  }

  // Cadastro de um exercício da biblioteca. aoSalvar(b) é chamado depois de salvar (usado pelo editor de treino).
  function editarExercicio(id, grupoPadrao, aoSalvar) {
    var b = Dados.base(id);
    var grupo = b ? b.grupo : (grupoPadrao && grupoPadrao !== 'todos' ? grupoPadrao : 'peito'), equipamento = b ? b.equipamento : 'livre';
    var nome = el('input', { type: 'text', value: b ? b.nome : '', placeholder: 'Ex.: Supino reto', maxLength: 60 });
    var obs = el('input', { type: 'text', value: b ? b.obs || '' : '', placeholder: 'Ex.: pegada fechada, banco 30° (opcional)', maxLength: 120 });
    // Vídeo de execução: link do YouTube e o trecho (início e fim) em que o exercício aparece.
    var v = b && b.video;
    var link = el('input', { type: 'url', value: v ? v.url : '', placeholder: 'https://www.youtube.com/watch?v=… (opcional)' });
    var ini = el('input', { type: 'text', value: v ? UI.fmtTempoVideo(v.inicio) : '', placeholder: 'ex.: 1:35' });
    var fim = el('input', { type: 'text', value: v && v.fim ? UI.fmtTempoVideo(v.fim) : '', placeholder: 'ex.: 2:10' });
    var previa = el('div', { class: 'video-previa' });
    function lerVideo() {
      if (!link.value.trim()) return null;
      return { url: link.value.trim(), inicio: ini.value.trim() ? UI.lerTempoVideo(ini.value) : NaN, fim: fim.value.trim() ? UI.lerTempoVideo(fim.value) : NaN };
    }
    function atualizarPrevia() {
      previa.innerHTML = '';
      var lido = lerVideo(), id = lido && Dados.idYoutube(lido.url);
      if (!lido) return;
      if (!id) { previa.appendChild(el('span', { class: 'campo-ajuda negativo', text: 'Não reconheci o link do YouTube.' })); return; }
      if (!ini.value.trim() && Dados.tempoDoLink(lido.url)) ini.value = UI.fmtTempoVideo(Dados.tempoDoLink(lido.url));
      previa.appendChild(videoExecucao({ id: id, inicio: UI.lerTempoVideo(ini.value) || 0, fim: UI.lerTempoVideo(fim.value) || null }));
    }
    [link, ini, fim].forEach(function (c) { c.addEventListener('change', atualizarPrevia); });
    var pr = b ? Dados.prDaBase(b.id) : null;
    var usado = b ? Dados.treinosComBase(b.id) : [];
    var botoes = [{ texto: 'Cancelar', classe: 'btn-secundario' }, { texto: 'Salvar', classe: 'btn-primario', acao: function () {
      if (!nome.value.trim()) { nome.focus(); return false; }
      var repetido = Dados.biblioteca(null, true).filter(function (x) { return x.id !== id && x.nome.trim().toLowerCase() === nome.value.trim().toLowerCase(); })[0];
      if (repetido) { UI.aviso('Já existe "' + repetido.nome + '" na biblioteca.'); nome.focus(); return false; }
      var vid = lerVideo();
      if (vid && !Dados.idYoutube(vid.url)) { UI.aviso('Não reconheci o link do YouTube.'); link.focus(); return false; }
      if (vid && (ini.value.trim() && isNaN(vid.inicio) || fim.value.trim() && isNaN(vid.fim))) { UI.aviso('Tempo inválido. Use minutos:segundos, ex.: 1:35.'); return false; }
      var salvo = Dados.salvarBase({ nome: nome.value, grupo: grupo, equipamento: equipamento, obs: obs.value, video: vid }, id);
      if (aoSalvar) aoSalvar(salvo); else App.atualizar();
    } }];
    if (b) botoes.unshift({ texto: 'Excluir', classe: 'btn-perigo btn-esquerda', acao: function () { setTimeout(function () { excluirExercicio(b); }, 0); } });





    UI.modal(b ? 'Editar exercício' : 'Novo exercício', [
      UI.campo('Nome', nome),
      el('div', { class: 'campo' }, [el('span', { class: 'campo-rotulo', text: 'Grupamento' }), seletorGrupo(grupo, function (v) { grupo = v; })]),
      el('div', { class: 'campo' }, [el('span', { class: 'campo-rotulo', text: 'Equipamento' }), segmentado(Dados.EQUIPAMENTOS, equipamento, function (v) { equipamento = v; }),
        el('span', { class: 'campo-ajuda', text: 'Máquina: cargas de ' + Dados.PASSO_MAQUINA + ' em ' + Dados.PASSO_MAQUINA + ' kg, arredondadas para baixo. Plate Load (máquina de anilhas): de 2,5 em 2,5 kg, arredondadas para baixo. Peso do corpo: só repetições.' })]),
      UI.campo('Observação', obs),
      el('div', { class: 'campo' }, [
        el('span', { class: 'campo-rotulo', text: 'Vídeo de execução' }),
        link,
        el('div', { class: 'campos-linha' }, [UI.campo('Começa em', ini), UI.campo('Termina em', fim)]),
        el('span', { class: 'campo-ajuda', text: 'Cole o link do YouTube e marque o trecho em que o exercício é executado. O vídeo toca só esse trecho.' }),
        previa
      ]),
      b ? el('div', { class: 'registro-resumo' }, [
        UI.metrica('Recorde (PR)', textoPR(pr)),
        UI.metrica('Nos treinos', usado.length ? usado.map(function (t) { return t.nome; }).join(', ') : 'nenhum')
      ]) : null
    ], botoes, { icone: 'halter', subtitulo: 'Cadastre uma vez e use em qualquer treino. O PR vem de todos os treinos registrados.' });
    if (!b) nome.focus();
    atualizarPrevia();
  }

  // Player do trecho de execução: mostra a capa; ao tocar, carrega o vídeo só naquele trecho (sem som, repetível).
  function videoExecucao(v) {
    if (!v || !v.id) return null;
    var caixa = el('div', { class: 'video-execucao' });
    var trecho = UI.fmtTempoVideo(v.inicio || 0) + (v.fim ? '–' + UI.fmtTempoVideo(v.fim) : '');
    function capa() {
      caixa.innerHTML = '';
      caixa.appendChild(el('button', { type: 'button', class: 'video-capa', title: 'Ver a execução', onclick: tocar, style: { backgroundImage: 'url(https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg)' } }, [
        el('span', { class: 'video-play', text: '▶' }), el('span', { class: 'video-trecho', text: 'Execução · ' + trecho })
      ]));
    }
    function tocar() {
      var src = 'https://www.youtube-nocookie.com/embed/' + v.id + '?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1&start=' + (v.inicio || 0) + (v.fim ? '&end=' + v.fim : '') + '&_=' + Date.now();
      caixa.innerHTML = '';
      caixa.appendChild(el('iframe', { class: 'video-iframe', src: src, title: 'Vídeo de execução', allow: 'autoplay; encrypted-media; picture-in-picture', allowFullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' }));
      caixa.appendChild(el('div', { class: 'video-acoes' }, [
        UI.botao('Repetir trecho', tocar, 'btn-secundario btn-mini', 'historico'),
        UI.botao('Fechar vídeo', capa, 'btn-contorno btn-mini')
      ]));
    }
    capa();
    return caixa;
  }

  // Excluir da biblioteca. Se estiver em treinos, pergunta se tira de lá também. Com histórico, o PR continua guardado.
  function excluirExercicio(b) {
    var usado = Dados.treinosComBase(b.id), pr = Dados.prDaBase(b.id);
    var msg = 'Excluir "' + b.nome + '"?' + (usado.length ? ' Ele também sai de: ' + usado.map(function (t) { return t.nome; }).join(', ') + '.' : '') + (pr ? ' O histórico e o recorde continuam guardados.' : '');
    UI.confirmar(msg, function () {
      Dados.excluirBase(b.id, true);
      UI.aviso(b.nome + ' excluído');
      App.atualizar();
    });
  }

  // Grupamentos abertos ou fechados na biblioteca (lembrado neste aparelho).
  var CHAVE_ABERTOS = 'life-control.biblioteca-abertos';
  function gruposAbertos() { try { return JSON.parse(localStorage.getItem(CHAVE_ABERTOS)) || {}; } catch (e) { return {}; } }
  function guardarAbertos(a) { try { localStorage.setItem(CHAVE_ABERTOS, JSON.stringify(a)); } catch (e) { /* preferência */ } }

  function painelExercicios() {
    var todos = Dados.biblioteca();
    function linha(b, i, doGrupo) {
      var pr = Dados.prDaBase(b.id), usado = Dados.treinosComBase(b.id);
      return el('div', { class: 'biblioteca-linha' }, [
        el('button', { type: 'button', class: 'biblioteca-corpo', title: 'Editar', onclick: function () { editarExercicio(b.id); } }, [
          el('span', { class: 'biblioteca-texto' }, [
            el('span', { class: 'exercicio-nome', text: b.nome }),
            el('span', { class: 'exercicio-meta', text: [Dados.EQUIPAMENTOS.filter(function (q) { return q[0] === b.equipamento; })[0][1],
              usado.length ? usado.map(function (t) { return t.nome; }).join(', ') : 'em nenhum treino', b.video ? '▶ vídeo' : null].filter(Boolean).join(' · ') })
          ]),
          el('span', { class: 'biblioteca-pr' + (pr ? '' : ' vazio-pr') }, [UI.icone('trofeu'), el('span', { text: pr ? textoPR(pr) : '—' })])
        ]),
        el('div', { class: 'biblioteca-acoes' }, [
          el('button', { type: 'button', class: 'btn-icone', title: 'Subir na ordem', 'aria-label': 'Subir ' + b.nome, disabled: i === 0, onclick: function () { Dados.moverBase(b.id, -1); App.atualizar(); } }, UI.icone('subir')),
          el('button', { type: 'button', class: 'btn-icone', title: 'Descer na ordem', 'aria-label': 'Descer ' + b.nome, disabled: i === doGrupo.length - 1, onclick: function () { Dados.moverBase(b.id, 1); App.atualizar(); } }, UI.icone('descer')),
          el('button', { type: 'button', class: 'btn-icone btn-icone-perigo', title: 'Excluir exercício', 'aria-label': 'Excluir ' + b.nome, onclick: function () { excluirExercicio(b); } }, UI.icone('lixo'))
        ])
      ]);
    }










    // Duas colunas fixas (membros superiores e inferiores); cada grupamento abre e fecha, e o estado fica lembrado.
    var abertos = gruposAbertos();
    function grupoCaixa(g) {
      var doGrupo = todos.filter(function (b) { return b.grupo === g[0]; });
      var caixa = el('details', { class: 'grupo-aberto' + (doGrupo.length ? '' : ' grupo-vazio') }, [
        el('summary', null, [el('span', null, [g[1], ' ', el('span', { class: 'secao-contagem', text: doGrupo.length })]),
          el('button', { type: 'button', class: 'btn-icone', title: 'Novo exercício em ' + g[1], 'aria-label': 'Novo exercício em ' + g[1], onclick: function (ev) { ev.preventDefault(); editarExercicio(null, g[0]); } }, UI.icone('mais'))]),
        doGrupo.length ? el('div', { class: 'lista-biblioteca' }, doGrupo.map(function (b, i) { return linha(b, i, doGrupo); }))
          : el('p', { class: 'campo-ajuda grupo-vazio-texto', text: 'Nenhum exercício ainda.' })
      ]);
      caixa.open = abertos[g[0]] !== undefined ? abertos[g[0]] : doGrupo.length > 0;
      caixa.addEventListener('toggle', function () { abertos[g[0]] = caixa.open; guardarAbertos(abertos); });
      return caixa;
    }
    var corpo = todos.length ? el('div', { class: 'colunas-membros' }, Dados.MEMBROS.map(function (m) {
      var n = todos.filter(function (b) { return m[2].some(function (g) { return g[0] === b.grupo; }); }).length;
      return el('div', null, [el('div', { class: 'faixa-membro' }, [m[1], el('span', { class: 'secao-contagem', text: n })])].concat(m[2].map(grupoCaixa)));
    })) : el('p', { class: 'modal-desc', text: 'Cadastre os exercícios uma vez (por grupamento) e escolha-os ao montar os treinos.' });
    return el('section', { class: 'painel' }, [
      el('div', { class: 'painel-lado-topo' }, [
        el('h2', { class: 'secao-titulo' }, ['Exercícios', todos.length ? el('span', { class: 'secao-contagem', text: todos.length }) : null]),
        UI.botao('Novo exercício', function () { editarExercicio(null); }, 'btn-primario btn-mini', 'mais')
      ]),
      corpo
    ]);
  }

  function render(raiz) {
    raiz.appendChild(el('div', { class: 'pagina-topo' }, el('div', null, [
      el('h1', { class: 'pagina-titulo', text: 'Configurações' }),
      el('div', { class: 'pagina-subtitulo', text: 'Perfil, registro do corpo, exercícios e padrões dos treinos.' })
    ])));
    raiz.appendChild(painelPerfil());
    raiz.appendChild(Dieta.painelRegistro());
    raiz.appendChild(painelExercicios());
    raiz.appendChild(painelSeries());
  }

  return { render: render, editarExercicio: editarExercicio, textoPR: textoPR, nomeGrupo: nomeGrupo, videoExecucao: videoExecucao };
})();
