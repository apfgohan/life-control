// Navegação entre as páginas (rotas no endereço: #/inicio, #/treinos, #/treino, ...).
var App = (function () {
  var rotas = {
    inicio: Inicio.render,
    treinos: Treinos.render,
    treino: Treinos.renderExecucao,
    dashboard: Dashboard.render,
    evolucao: Dashboard.render, // endereço antigo
    metas: Metas.render,
    backup: Backup.render,
    configuracoes: Configuracoes.render
  };
  var ROTA_INICIAL = 'inicio'; // endereços antigos (#/financeiro, #/fisico…) também caem aqui
  var ultimaRota = null;

  function render() {
    var partes = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    var nome = rotas[partes[0]] ? partes[0] : ROTA_INICIAL;
    var chave = partes.join('/');
    var rolagem = chave === ultimaRota ? window.scrollY : 0;
    ultimaRota = chave;

    var menu = nome === 'treino' ? 'inicio' : nome === 'evolucao' ? 'dashboard' : nome; // o treino em andamento é aberto pela Página Inicial
    document.querySelectorAll('#menu a').forEach(function (a) {
      a.classList.toggle('ativo', a.getAttribute('data-rota') === menu);
    });
    desenharLateral();
    var raiz = document.getElementById('conteudo');
    raiz.innerHTML = '';
    rotas[nome](raiz, partes.slice(1));
    window.scrollTo(0, rolagem);
    // Primeiro o fechamento do mês (na virada); a promoção, se houver, aparece na próxima tela.
    if (!Patentes.conferirFechamento()) Patentes.conferirPromocao();
  }

  // ---------- Menu lateral ----------
  function fotoPerfil(p) {
    var el = UI.el;
    if (p.foto) return el('img', { class: 'perfil-foto', src: p.foto, alt: '' });
    var inicial = (p.nome || 'L').trim().charAt(0).toUpperCase() || 'L';
    return el('span', { class: 'perfil-foto perfil-inicial', text: inicial });
  }

  // Perfil com a patente (abre "Minha patente") e contador de lembretes; redesenhado a cada atualização da tela.
  function desenharLateral() {
    var el = UI.el, p = Dados.db.perfil || {};
    var caixa = document.getElementById('lateral-perfil');
    if (caixa) {
      var r = Patentes.calcular();
      caixa.innerHTML = '';
      // Como no Controle de Estudos: retrato grande e redondo (a foto do perfil ou, sem foto, o retrato da patente),
      // o nome, a patente com o XP, a barra e quanto falta para a próxima.
      caixa.appendChild(el('button', { type: 'button', class: 'lateral-perfil', title: 'Ver minha patente', onclick: Patentes.abrir }, [
        el('span', { class: 'lateral-retrato' }, p.foto ? fotoPerfil(p) : Patentes.insignia(r.indice, 'retrato-lateral')),
        el('strong', { class: 'lateral-nome', text: p.nome || 'Meu perfil' }),
        el('span', { class: 'lateral-patente-linha' }, [
          el('span', { class: 'lateral-patente' }, [p.foto ? Patentes.insignia(r.indice, 'mini') : null, el('span', { text: r.patente.nome })]),
          el('span', { class: 'lateral-xp-total' }, [el('strong', { text: UI.fmtNum(r.xp) }), ' XP'])
        ]),
        UI.barra(r.pct),
        el('span', { class: 'lateral-xp', text: r.proxima ? 'Faltam ' + UI.fmtNum(r.falta) + ' XP para ' + r.proxima.nome : 'Patente máxima' })
      ]));
    }
    // Lembretes atrasados ou de hoje: número ao lado do item do menu.
    var link = document.querySelector('#menu a[data-rota="lembretes"]');
    if (link) {
      var hoje = UI.hoje();
      var n = Dados.db.lembretes.filter(function (l) { var s = Dados.situacaoLembrete(l, hoje); return s === 'atrasado' || s === 'hoje'; }).length;
      var velho = link.querySelector('.menu-contador');
      if (velho) velho.remove();
      if (n) link.appendChild(el('span', { class: 'menu-contador', text: n, title: n + (n === 1 ? ' lembrete para hoje ou atrasado' : ' lembretes para hoje ou atrasados') }));
    }
  }
  function fecharMenu() { document.body.classList.remove('menu-aberto'); }

  window.addEventListener('hashchange', function () { fecharMenu(); render(); });
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('#menu a[data-icone]').forEach(function (a) {
      var texto = a.textContent.trim();
      a.textContent = '';
      a.title = texto;
      a.appendChild(UI.icone(a.getAttribute('data-icone')));
      a.appendChild(UI.el('span', { class: 'lateral-texto', text: texto }));
    });
    // Menu recolhido (só os ícones): lembrado neste aparelho.
    var CHAVE_MINI = 'life-control.menu-recolhido';
    function aplicarMini(mini) {
      document.body.classList.toggle('lateral-mini', mini);
      var b = document.getElementById('recolher-menu');
      b.title = mini ? 'Expandir o menu' : 'Recolher o menu';
      b.setAttribute('aria-label', b.title);
    }
    var mini = false;
    try { mini = localStorage.getItem(CHAVE_MINI) === '1'; } catch (e) { /* preferência */ }
    aplicarMini(mini);
    document.getElementById('recolher-menu').addEventListener('click', function () {
      var agora = !document.body.classList.contains('lateral-mini');
      aplicarMini(agora);
      try { localStorage.setItem(CHAVE_MINI, agora ? '1' : '0'); } catch (e) { /* preferência */ }
    });
    // Modo escuro: lembrado neste aparelho (o index.html já aplica antes de desenhar a página).
    var CHAVE_TEMA = 'life-control.tema';
    function aplicarTema(escuro) {
      if (escuro) document.documentElement.setAttribute('data-tema', 'escuro');
      else document.documentElement.removeAttribute('data-tema');
      var meta = document.querySelector('meta[name=theme-color]');
      if (meta) meta.content = escuro ? '#0f141c' : '#eef1f6';
      var b = document.getElementById('trocar-tema');
      var texto = escuro ? 'Modo claro' : 'Modo escuro';
      b.textContent = '';
      b.title = texto;
      b.setAttribute('aria-label', texto);
      b.appendChild(UI.icone(escuro ? 'sol' : 'lua'));
      b.appendChild(UI.el('span', { class: 'lateral-texto', text: texto }));
    }
    aplicarTema(document.documentElement.getAttribute('data-tema') === 'escuro');
    document.getElementById('trocar-tema').addEventListener('click', function () {
      var escuro = document.documentElement.getAttribute('data-tema') !== 'escuro';
      aplicarTema(escuro);
      try { localStorage.setItem(CHAVE_TEMA, escuro ? 'escuro' : 'claro'); } catch (e) { /* preferência */ }
    });
    document.getElementById('abrir-menu').addEventListener('click', function () { document.body.classList.toggle('menu-aberto'); });
    document.getElementById('lateral-fundo').addEventListener('click', fecharMenu);
    render();
    Nuvem.iniciar();         // login e sincronização entre aparelhos (se o Firebase estiver configurado)
    Armazenamento.iniciar(); // conecta à pasta de dados (se já escolhida) e carrega o arquivo, se for mais recente
    // Permite instalar como app e abrir sem internet (só funciona em https ou localhost).
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('Service worker não registrado', e); });
    }
  });

  // ---------- Versão nova publicada ----------
  // Uma aba aberta continua com os arquivos antigos até ser recarregada: confere o versao.json de tempos em tempos.
  // A versão carregada vem do "?v=" do próprio app.js (o mesmo número que a publicação troca), para nunca ficar
  // diferente do versao.json por esquecimento.
  var avisoVersao = null;
  var VERSAO_CARREGADA = (function () {
    var s = document.querySelector('script[src*="js/app.js"]'), m = s && s.getAttribute('src').match(/[?&]v=([^&]+)/);
    return m ? decodeURIComponent(m[1]) : window.VERSAO_APP;
  })();
  function conferirVersao() {
    if (!VERSAO_CARREGADA || !/^https?:$/.test(location.protocol) || avisoVersao) return;
    fetch('versao.json?_=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
      if (!v || !v.versao || v.versao === VERSAO_CARREGADA || avisoVersao) return;
      avisoVersao = UI.el('div', { class: 'aviso-versao' }, [
        UI.el('span', { text: 'Há uma versão nova do programa.' }),
        UI.botao('Atualizar agora', function () { location.reload(); }, 'btn-primario')
      ]);
      document.body.appendChild(avisoVersao);
    }).catch(function () { /* sem internet: confere depois */ });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') conferirVersao(); });
  setInterval(conferirVersao, 10 * 60 * 1000);
  setTimeout(conferirVersao, 5000);

  return { atualizar: render, fotoPerfil: fotoPerfil };
})();
