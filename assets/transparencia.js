/* MercadoJunto — página de transparência (/transparencia/).
   Lê a aba "Site" da planilha de métricas, publicada na Web como CSV (endereço em data-csv),
   e desenha os números e os gráficos em SVG. Enquanto a planilha não responde, ou se ela
   falhar, vale a cópia guardada na página quando o site foi gerado (#tp-dados).
   Origem dos números: documentação/Operacao_manutencao.md §13, no repositório do app.
   Este arquivo é editado direto; o HTML da página sai do build.py (03 Ferramentas/site). */
(function () {
  'use strict';
  var raiz = document.getElementById('tp');
  if (!raiz || !document.createElementNS) return;

  var NS = 'http://www.w3.org/2000/svg';
  var DIA = 864e5;
  var MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
    'setembro', 'outubro', 'novembro', 'dezembro'];
  var CAMPOS = ['cadastrados', 'novos_cadastros', 'listas', 'listas_2mais', 'ativos_7d', 'ativos_30d',
    'adicionados', 'removidos', 'buscas'];
  var INICIO = raiz.getAttribute('data-inicio') || '2026-10-31';
  var URL_CSV = raiz.getAttribute('data-csv') || '';

  // Cores conferidas para daltonismo e contraste no fundo branco (verde, âmbar, azul). No bloco
  // verde-escuro, o amarelo da marca destaca a série principal e um verde-acinzentado fica de referência.
  var VERDE = '#2d7442', AMBAR = '#c8791c', AZUL = '#4a6cb8', SOL = '#f0b94a', SALVIA = '#8fa597';

  var GRAFICOS = {
    listas: { tipo: 'linha', escuro: true, altura: [270, 220], series: [
      { k: 'listas', nome: 'Todas as listas', cor: SALVIA },
      { k: 'listas_2mais', nome: 'Com 2 ou mais pessoas', cor: SOL, area: true }] },
    pessoas: { tipo: 'linha', altura: [250, 220], series: [
      { k: 'cadastrados', nome: 'Contas', cor: VERDE },
      { k: 'ativos_30d', nome: 'Usaram em 30 dias', cor: AMBAR },
      { k: 'ativos_7d', nome: 'Usaram em 7 dias', cor: AZUL }] },
    cadastros: { tipo: 'barra', altura: [250, 200], series: [
      { k: 'novos_cadastros', nome: 'Contas novas', cor: VERDE }] },
    produtos: { tipo: 'barra', espelho: true, altura: [250, 220], series: [
      { k: 'adicionados', nome: 'Adicionados', cor: VERDE },
      { k: 'removidos', nome: 'Removidos', cor: AMBAR }] },
    buscas: { tipo: 'barra', altura: [250, 200], series: [
      { k: 'buscas', nome: 'Buscas', cor: VERDE }] }
  };

  var TEMA_CLARO = { texto: '#5a6b60', forte: '#1a2a23', grade: '#ece4d2', base: '#cfc5b0', fundo: '#ffffff',
    mira: 'rgba(26, 42, 35, 0.32)', faixa: 'rgba(47, 107, 61, 0.07)' };
  var TEMA_ESCURO = { texto: 'rgba(244, 236, 220, 0.72)', forte: '#f4ecdc', grade: 'rgba(244, 236, 220, 0.13)',
    base: 'rgba(244, 236, 220, 0.3)', fundo: '#13351f', mira: 'rgba(244, 236, 220, 0.45)',
    faixa: 'rgba(244, 236, 220, 0.07)' };

  var dados = null;

  // ───────────── Datas e números ─────────────
  function diaDe(iso) { var p = iso.split('-'); return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / DIA); }
  function partes(d) {
    var t = new Date(d * DIA);
    return { a: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), s: t.getUTCDay() };
  }
  function diaUtc(a, m, d) { return Math.round(Date.UTC(a, m, d) / DIA); }
  function dataCurta(d) { var p = partes(d); return p.d + ' ' + MES[p.m] + ' ' + p.a; }
  function dataLonga(d) { var p = partes(d); return p.d + ' de ' + MES_LONGO[p.m] + ' de ' + p.a; }
  function numero(v) { return v == null ? '—' : v.toLocaleString('pt-BR'); }
  function each(sel, fn) { Array.prototype.forEach.call(document.querySelectorAll(sel), fn); }

  function lerCsv(txt) {
    var linhas = String(txt || '').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    var cab = (linhas.shift() || '').split(',').map(function (s) { return s.trim(); });
    if (cab.indexOf('data') < 0) return null;
    var lista = [];
    linhas.forEach(function (l) {
      if (!l.trim()) return;
      var c = l.split(','), r = {};
      cab.forEach(function (k, j) { r[k] = (c[j] || '').trim(); });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(r.data) || r.data < INICIO) return;
      var o = { d: diaDe(r.data) };
      CAMPOS.forEach(function (k) { o[k] = r[k] === '' || r[k] == null || isNaN(+r[k]) ? null : +r[k]; });
      lista.push(o);
    });
    lista.sort(function (a, b) { return a.d - b.d; });
    return lista.length ? lista : null;
  }

  function ultimo(k) {
    for (var i = dados.length - 1; i >= 0; i--) if (dados[i][k] != null) return dados[i][k];
    return null;
  }
  function soma(k) {
    var s = null;
    dados.forEach(function (r) { if (r[k] != null) s = (s || 0) + r[k]; });
    return s;
  }
  function primeiroDia(k) {
    for (var i = 0; i < dados.length; i++) if (dados[i][k] != null) return dados[i].d;
    return null;
  }

  function preencherNumeros() {
    each('[data-num]', function (e) { e.textContent = numero(ultimo(e.getAttribute('data-num'))); });
    each('[data-total]', function (e) { e.textContent = numero(soma(e.getAttribute('data-total'))); });
    each('[data-desde]', function (e) {
      var d = primeiroDia(e.getAttribute('data-desde'));
      e.textContent = d == null ? '' : dataLonga(d);
    });
    each('[data-ate]', function (e) {
      e.textContent = 'Números até ' + dataLonga(dados[dados.length - 1].d) + ' · atualizados toda noite';
    });
  }

  // ───────────── SVG ─────────────
  function svgEl(tag, attrs, pai) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (pai) pai.appendChild(e);
    return e;
  }
  function r1(v) { return Math.round(v * 10) / 10; }

  var medidor = null;
  function larguraTexto(txt) {
    if (!medidor) {
      medidor = document.createElement('canvas').getContext('2d');
      medidor.font = '500 12px Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    }
    return medidor.measureText(txt).width;
  }

  /** Marcas redondas do eixo vertical (0 e uns 4 degraus). */
  function escalaY(max) {
    if (!(max > 0)) max = 1;
    var bruto = max / 4, mag = Math.pow(10, Math.floor(Math.log(bruto) / Math.LN10)), passo = mag;
    [1, 2, 5, 10].some(function (f) { passo = f * mag; return passo >= bruto; });
    passo = Math.max(1, passo);
    return { passo: passo, topo: Math.ceil(max / passo) * passo };
  }

  /**
   * Marcas do eixo horizontal: o começo de cada mês ("nov/2026") quando os rótulos cabem lado a
   * lado; senão, só os anos ("2027"). xDe(dia) dá a posição; [x0, x1] é a largura do gráfico.
   */
  function marcasX(d0, d1, xDe, x0, x1) {
    var p = partes(d0), meses = [];
    var m = p.d === 1 ? d0 : diaUtc(p.a, p.m + 1, 1);
    while (m <= d1) {
      var q = partes(m);
      meses.push({ d: m, txt: MES[q.m] + '/' + q.a });
      m = diaUtc(q.a, q.m + 1, 1);
    }
    if (!meses.length) meses.push({ d: d0, txt: MES[p.m] + '/' + p.a, inicio: true });
    function cabe(lista) {
      for (var i = 0; i < lista.length; i++) {
        var x = xDe(lista[i].d), w = larguraTexto(lista[i].txt);
        lista[i].x = x;
        lista[i].ancora = x + w > x1 ? 'end' : 'start';
        lista[i].lx = lista[i].ancora === 'end' ? x1 : x;
        var ini = lista[i].ancora === 'end' ? x1 - w : x;
        if (i > 0) {
          var ant = lista[i - 1], fimAnt = ant.ancora === 'end' ? ant.lx : ant.lx + larguraTexto(ant.txt);
          if (ini - fimAnt < 12) return false;
        }
      }
      return true;
    }
    if (cabe(meses)) return meses;
    var anos = [], a = partes(d0).a;
    if (partes(d0).m !== 0 || partes(d0).d !== 1) anos.push({ d: d0, txt: String(a), inicio: true });
    for (var ano = a + (anos.length ? 1 : 0); diaUtc(ano, 0, 1) <= d1; ano++) anos.push({ d: diaUtc(ano, 0, 1), txt: String(ano) });
    // O rótulo do primeiro ano (no começo do gráfico) sai se não couber antes do seguinte.
    if (anos.length > 1 && anos[0].inicio && xDe(anos[1].d) - xDe(anos[0].d) < larguraTexto(anos[0].txt) + 12) anos.shift();
    cabe(anos);
    return anos;
  }

  function desenharEixos(svg, t, g, y, xs, rotY) {
    var gr = svgEl('g', { 'aria-hidden': 'true' }, svg);
    for (var v = -y.topoNeg; v <= y.topo + 1e-9; v += y.passo) {
      var yy = r1(g.Y(v));
      svgEl('line', { x1: g.ml, x2: g.ml + g.W, y1: yy, y2: yy, stroke: v === 0 ? t.base : t.grade, 'stroke-width': 1,
        'shape-rendering': 'crispEdges' }, gr);
      var tx = svgEl('text', { x: g.ml - 8, y: yy + 4, 'text-anchor': 'end', fill: t.texto }, gr);
      tx.textContent = rotY(Math.abs(v));
    }
    xs.forEach(function (m) {
      if (!m.inicio) {
        svgEl('line', { x1: r1(m.x), x2: r1(m.x), y1: g.mt, y2: g.mt + g.H, stroke: t.grade, 'stroke-width': 1,
          'shape-rendering': 'crispEdges' }, gr);
        svgEl('line', { x1: r1(m.x), x2: r1(m.x), y1: g.mt + g.H, y2: g.mt + g.H + 5, stroke: t.base, 'stroke-width': 1,
          'shape-rendering': 'crispEdges' }, gr);
      }
      var tx = svgEl('text', { x: r1(m.lx + (m.ancora === 'start' && !m.inicio ? 4 : 0)), y: g.mt + g.H + 19,
        'text-anchor': m.ancora, fill: t.texto }, gr);
      tx.textContent = m.txt;
    });
  }

  // ───────────── Caixa de cada gráfico (legenda, área, dica) ─────────────
  function preparar(caixa) {
    if (caixa._tp) return caixa._tp;
    var cfg = GRAFICOS[caixa.getAttribute('data-chart')];
    if (!cfg) return null;
    var leg = document.createElement('ul');
    leg.className = 'tp-legenda';
    var area = document.createElement('div');
    area.className = 'tp-plot';
    area.tabIndex = 0;
    area.setAttribute('role', 'group');
    area.setAttribute('aria-roledescription', 'gráfico');
    var dica = document.createElement('div');
    dica.className = 'tp-dica';
    dica.setAttribute('aria-live', 'polite');
    caixa.textContent = '';
    caixa.appendChild(leg);
    caixa.appendChild(area);
    area.appendChild(dica);
    var st = { cfg: cfg, caixa: caixa, leg: leg, area: area, dica: dica, svg: null, largura: 0, idx: null, pontos: [] };
    ligarEventos(st);
    caixa._tp = st;
    return st;
  }

  function legenda(st, extras) {
    st.leg.textContent = '';
    var cfg = st.cfg;
    function item(nome, cor, forma) {
      var li = document.createElement('li');
      var ch = document.createElement('span');
      ch.className = 'tp-chave tp-chave-' + forma;
      if (cor) ch.style[forma === 'caixa' ? 'backgroundColor' : 'borderTopColor'] = cor;
      ch.setAttribute('aria-hidden', 'true');
      li.appendChild(ch);
      li.appendChild(document.createTextNode(nome));
      st.leg.appendChild(li);
    }
    if (cfg.series.length > 1) cfg.series.forEach(function (s) { item(s.nome, s.cor, cfg.tipo === 'linha' ? 'linha' : 'caixa'); });
    if (extras.escala) {
      var li = document.createElement('li');
      li.className = 'tp-escala';
      li.textContent = extras.escala;
      st.leg.appendChild(li);
    }
  }

  function desenhar(st) {
    if (!dados) return;
    var w = Math.round(st.area.getBoundingClientRect().width);
    if (!w) return;
    st.largura = w;
    var movel = window.matchMedia('(max-width: 760px)').matches;
    var h = st.cfg.altura[movel ? 1 : 0];
    if (st.svg) st.svg.parentNode.removeChild(st.svg);
    st.svg = svgEl('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true', focusable: 'false' });
    st.area.insertBefore(st.svg, st.dica);
    st.idx = null;
    esconderDica(st);
    if (st.cfg.tipo === 'linha') desenharLinhas(st, w, h);
    else desenharBarras(st, w, h);
  }

  // ───────────── Linhas ─────────────
  function desenharLinhas(st, w, h) {
    var cfg = st.cfg, t = cfg.escuro ? TEMA_ESCURO : TEMA_CLARO, rows = dados;
    var d0 = rows[0].d, d1 = rows[rows.length - 1].d;
    var max = 0;
    cfg.series.forEach(function (s) {
      rows.forEach(function (r) { if (r[s.k] > max) max = r[s.k]; });
    });
    var y = escalaY(max);
    y.topoNeg = 0;
    var ml = Math.ceil(larguraTexto(numero(y.topo))) + 12;
    var finais = cfg.series.map(function (s) { return numero(ultimo(s.k)); });
    var mr = Math.ceil(Math.max.apply(null, finais.map(larguraTexto))) + 16;
    var g = { ml: ml, mt: 12, W: Math.max(40, w - ml - mr), H: h - 12 - 30 };
    g.X = function (d) { return g.ml + (d1 === d0 ? g.W / 2 : (d - d0) / (d1 - d0) * g.W); };
    g.Y = function (v) { return g.mt + g.H - v / y.topo * g.H; };
    st.g = g;
    desenharEixos(st.svg, t, g, y, marcasX(d0, d1, g.X, g.ml, g.ml + g.W), numero);

    var rotulos = [];
    cfg.series.forEach(function (s) {
      var corridas = [], corrida = null;
      rows.forEach(function (r) {
        var v = r[s.k];
        if (v == null) { corrida = null; return; }
        if (!corrida) { corrida = []; corridas.push(corrida); }
        corrida.push([r1(g.X(r.d)), r1(g.Y(v))]);
      });
      if (s.area) {
        corridas.forEach(function (c) {
          if (c.length < 2) return;
          var base = r1(g.Y(0));
          svgEl('path', { d: 'M' + c[0][0] + ' ' + base + ' L' + c.map(function (p) { return p.join(' '); }).join(' L') +
            ' L' + c[c.length - 1][0] + ' ' + base + ' Z', fill: s.cor, 'fill-opacity': 0.14 }, st.svg);
        });
      }
      corridas.forEach(function (c) {
        if (c.length < 2) return;
        svgEl('path', { d: 'M' + c.map(function (p) { return p.join(' '); }).join(' L'), fill: 'none', stroke: s.cor,
          'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, st.svg);
      });
      var fim = corridas.length ? corridas[corridas.length - 1] : null;
      if (fim) {
        var p = fim[fim.length - 1];
        svgEl('circle', { cx: p[0], cy: p[1], r: 4, fill: s.cor, stroke: t.fundo, 'stroke-width': 2 }, st.svg);
        rotulos.push({ x: p[0] + 9, y: p[1] + 4, txt: numero(ultimo(s.k)) });
      }
    });
    // Valor no fim de cada linha; se dois ficarem colados, fica só o primeiro (a dica mostra todos).
    rotulos.sort(function (a, b) { return a.y - b.y; });
    var ultimoY = -99;
    rotulos.forEach(function (rt) {
      if (rt.y - ultimoY < 14) return;
      ultimoY = rt.y;
      var tx = svgEl('text', { x: rt.x, y: rt.y, fill: t.forte, 'font-weight': 600 }, st.svg);
      tx.textContent = rt.txt;
    });

    st.mira = svgEl('g', { visibility: 'hidden' }, st.svg);
    st.miraLinha = svgEl('line', { y1: g.mt, y2: g.mt + g.H, stroke: t.mira, 'stroke-width': 1 }, st.mira);
    st.miraPontos = cfg.series.map(function (s) {
      return svgEl('circle', { r: 4, fill: s.cor, stroke: t.fundo, 'stroke-width': 2 }, st.mira);
    });
    st.pontos = rows.map(function (r) { return g.X(r.d); });
    legenda(st, {});
    st.area.setAttribute('aria-label', resumoLinhas(st));
  }

  function resumoLinhas(st) {
    var partesTxt = st.cfg.series.map(function (s) {
      var d = primeiroDia(s.k);
      if (d == null) return s.nome + ': sem dados';
      var r0 = dados.filter(function (r) { return r.d === d; })[0];
      return s.nome + ': ' + numero(r0[s.k]) + ' em ' + dataCurta(d) + ', ' + numero(ultimo(s.k)) + ' em ' + dataCurta(dados[dados.length - 1].d);
    });
    return (st.caixa.getAttribute('data-titulo') || '') + '. ' + partesTxt.join('. ') +
      '. Use as setas para ver cada dia.';
  }

  // ───────────── Barras ─────────────
  /** Uma barra por dia; por semana passados ~3 meses; por mês passados 2 anos. */
  function agrupar(series) {
    var d0 = dados[0].d, d1 = dados[dados.length - 1].d, n = d1 - d0 + 1;
    var modo = n <= 92 ? 'dia' : n <= 731 ? 'semana' : 'mes';
    var porDia = {};
    dados.forEach(function (r) { porDia[r.d] = r; });
    var lista = [], gr = null;
    for (var d = d0; d <= d1; d++) {
      var p = partes(d);
      var ini = modo === 'dia' ? d : modo === 'semana' ? d - (p.s + 6) % 7 : diaUtc(p.a, p.m, 1);
      if (!gr || gr.ini !== ini) { gr = { ini: ini, de: d, ate: d, v: {} }; lista.push(gr); }
      gr.ate = d;
      var r = porDia[d];
      if (r) series.forEach(function (s) { if (r[s.k] != null) gr.v[s.k] = (gr.v[s.k] || 0) + r[s.k]; });
    }
    return { modo: modo, lista: lista };
  }

  function rotuloGrupo(gr, modo) {
    if (modo === 'dia') return dataCurta(gr.de);
    var a = partes(gr.de), b = partes(gr.ate);
    if (modo === 'mes') return MES_LONGO[a.m].charAt(0).toUpperCase() + MES_LONGO[a.m].slice(1) + ' de ' + a.a;
    if (gr.de === gr.ate) return dataCurta(gr.de);
    return 'Semana de ' + (a.m === b.m && a.a === b.a ? a.d : a.d + ' ' + MES[a.m] + (a.a !== b.a ? ' ' + a.a : '')) +
      ' a ' + dataCurta(gr.ate);
  }

  function barra(x, base, topo, w) {
    var alt = Math.abs(base - topo), r = Math.min(4, w / 2, alt);
    var dir = topo < base ? 1 : -1;  // 1: para cima; -1: para baixo
    var yr = topo + dir * r;
    return 'M' + r1(x) + ' ' + r1(base) + ' V' + r1(yr) + ' Q' + r1(x) + ' ' + r1(topo) + ' ' + r1(x + r) + ' ' + r1(topo) +
      ' H' + r1(x + w - r) + ' Q' + r1(x + w) + ' ' + r1(topo) + ' ' + r1(x + w) + ' ' + r1(yr) + ' V' + r1(base) + ' Z';
  }

  function desenharBarras(st, w, h) {
    var cfg = st.cfg, t = TEMA_CLARO;
    var ag = agrupar(cfg.series), lista = ag.lista;
    st.grupos = ag;
    var cima = cfg.series[0], baixo = cfg.espelho ? cfg.series[1] : null;
    var maxC = 0, maxB = 0;
    lista.forEach(function (gr) {
      if (gr.v[cima.k] > maxC) maxC = gr.v[cima.k];
      if (baixo && gr.v[baixo.k] > maxB) maxB = gr.v[baixo.k];
    });
    var y = escalaY(maxC + maxB);
    y.topo = Math.max(y.passo, Math.ceil(maxC / y.passo) * y.passo);
    y.topoNeg = baixo ? Math.max(y.passo, Math.ceil(maxB / y.passo) * y.passo) : 0;
    var ml = Math.ceil(Math.max(larguraTexto(numero(y.topo)), larguraTexto(numero(y.topoNeg)))) + 12;
    var g = { ml: ml, mt: 12, W: Math.max(40, w - ml - 8), H: h - 12 - 30 };
    var faixa = g.W / lista.length;
    g.Y = function (v) { return g.mt + (y.topo - v) / (y.topo + y.topoNeg) * g.H; };
    g.X = function (d) {
      for (var i = 0; i < lista.length; i++) {
        if (d <= lista[i].ate) return g.ml + (i + (d - lista[i].de) / (lista[i].ate - lista[i].de + 1)) * faixa;
      }
      return g.ml + g.W;
    };
    st.g = g;
    st.faixa = faixa;
    desenharEixos(st.svg, t, g, y, marcasX(dados[0].d, dados[dados.length - 1].d, g.X, g.ml, g.ml + g.W), numero);

    st.realce = svgEl('rect', { y: g.mt, height: g.H, width: faixa, fill: t.faixa, visibility: 'hidden' }, st.svg);
    st.svg.insertBefore(st.realce, st.svg.firstChild);
    var bw = faixa >= 4 ? Math.min(24, faixa - 2) : faixa;
    var zero = g.Y(0);
    lista.forEach(function (gr, i) {
      var x = g.ml + i * faixa + (faixa - bw) / 2;
      var vc = gr.v[cima.k];
      if (vc > 0) svgEl('path', { d: barra(x, zero, g.Y(vc), bw), fill: cima.cor }, st.svg);
      if (baixo) {
        var vb = gr.v[baixo.k];
        if (vb > 0) svgEl('path', { d: barra(x, zero, g.Y(-vb), bw), fill: baixo.cor }, st.svg);
      }
    });
    st.pontos = lista.map(function (gr, i) { return g.ml + (i + 0.5) * faixa; });
    var escala = { dia: 'Por dia', semana: 'Por semana', mes: 'Por mês' }[ag.modo];
    legenda(st, { escala: escala });
    st.area.setAttribute('aria-label', resumoBarras(st, escala));
  }

  function resumoBarras(st, escala) {
    var txt = st.cfg.series.map(function (s) {
      var maior = null;
      st.grupos.lista.forEach(function (gr) { if (gr.v[s.k] != null && (!maior || gr.v[s.k] > maior.v[s.k])) maior = gr; });
      return s.nome + ': ' + numero(soma(s.k)) + ' no total' +
        (maior ? '; o maior valor foi ' + numero(maior.v[s.k]) + ' (' + rotuloGrupo(maior, st.grupos.modo) + ')' : '');
    });
    return (st.caixa.getAttribute('data-titulo') || '') + ', ' + escala.toLowerCase() + '. ' + txt.join('. ') +
      '. Use as setas para ver cada barra.';
  }

  // ───────────── Dica (hover, toque e teclado) ─────────────
  function linhaDica(cor, valor, nome, forma) {
    var div = document.createElement('div');
    div.className = 'tp-dica-linha';
    var ch = document.createElement('span');
    ch.className = 'tp-chave tp-chave-' + forma;
    ch.style[forma === 'caixa' ? 'backgroundColor' : 'borderTopColor'] = cor;
    var b = document.createElement('strong');
    b.textContent = valor;
    var n = document.createElement('span');
    n.className = 'tp-dica-nome';
    n.textContent = nome;
    div.appendChild(ch);
    div.appendChild(b);
    div.appendChild(n);
    return div;
  }

  function mostrar(st, i) {
    if (!dados || !st.g || i == null || i < 0 || i >= st.pontos.length) return;
    st.idx = i;
    var cfg = st.cfg, x = st.pontos[i], titulo, linhas = [];
    if (cfg.tipo === 'linha') {
      var r = dados[i];
      titulo = dataCurta(r.d);
      st.miraLinha.setAttribute('x1', r1(x));
      st.miraLinha.setAttribute('x2', r1(x));
      cfg.series.forEach(function (s, j) {
        var v = r[s.k], c = st.miraPontos[j];
        if (v == null) c.setAttribute('visibility', 'hidden');
        else { c.setAttribute('visibility', 'visible'); c.setAttribute('cx', r1(x)); c.setAttribute('cy', r1(st.g.Y(v))); }
        linhas.push(linhaDica(s.cor, numero(v), s.nome, 'linha'));
      });
      st.mira.setAttribute('visibility', 'visible');
    } else {
      var gr = st.grupos.lista[i];
      titulo = rotuloGrupo(gr, st.grupos.modo);
      st.realce.setAttribute('x', r1(st.g.ml + i * st.faixa));
      st.realce.setAttribute('visibility', 'visible');
      cfg.series.forEach(function (s) {
        linhas.push(linhaDica(s.cor, gr.v[s.k] == null ? '—' : numero(gr.v[s.k]), s.nome, 'caixa'));
      });
    }
    var d = st.dica;
    d.textContent = '';
    var tt = document.createElement('div');
    tt.className = 'tp-dica-data';
    tt.textContent = titulo;
    d.appendChild(tt);
    linhas.forEach(function (l) { d.appendChild(l); });
    d.classList.add('on');
    var wd = d.offsetWidth, esq = x + 14;
    if (esq + wd > st.largura) esq = x - 14 - wd;
    if (esq < 0) esq = Math.max(0, Math.min(st.largura - wd, x - wd / 2));
    d.style.transform = 'translate(' + Math.round(esq) + 'px, 0)';
  }

  function esconderDica(st) {
    st.dica.classList.remove('on');
    if (st.mira) st.mira.setAttribute('visibility', 'hidden');
    if (st.realce) st.realce.setAttribute('visibility', 'hidden');
  }

  function maisPerto(st, x) {
    var melhor = 0, dist = Infinity;
    st.pontos.forEach(function (px, i) { var dd = Math.abs(px - x); if (dd < dist) { dist = dd; melhor = i; } });
    return melhor;
  }

  function ligarEventos(st) {
    var a = st.area;
    function pelo(e) {
      if (!st.pontos.length) return;
      var box = a.getBoundingClientRect();
      mostrar(st, maisPerto(st, e.clientX - box.left));
    }
    a.addEventListener('pointermove', pelo);
    a.addEventListener('pointerdown', pelo);
    a.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { esconderDica(st); st.idx = null; } });
    a.addEventListener('focus', function () { if (st.pontos.length) mostrar(st, st.idx == null ? st.pontos.length - 1 : st.idx); });
    a.addEventListener('blur', function () { esconderDica(st); });
    a.addEventListener('keydown', function (e) {
      if (!st.pontos.length) return;
      var i = st.idx == null ? st.pontos.length - 1 : st.idx, n = st.pontos.length;
      if (e.key === 'ArrowLeft') i = Math.max(0, i - 1);
      else if (e.key === 'ArrowRight') i = Math.min(n - 1, i + 1);
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = n - 1;
      else if (e.key === 'Escape') { esconderDica(st); return; }
      else return;
      e.preventDefault();
      mostrar(st, i);
    });
    document.addEventListener('pointerdown', function (e) {
      if (!a.contains(e.target)) { esconderDica(st); st.idx = null; }
    });
  }

  // ───────────── Página ─────────────
  function desenharTudo() {
    raiz.classList.remove('tp-sem-dados');
    preencherNumeros();
    each('[data-chart]', function (c) { var st = preparar(c); if (st) desenhar(st); });
  }

  function aoMudarLargura() {
    each('[data-chart]', function (c) {
      var st = c._tp;
      if (st && Math.round(st.area.getBoundingClientRect().width) !== st.largura) desenhar(st);
    });
  }

  function buscar() {
    if (!URL_CSV || !window.fetch) { if (!dados) falhou(); return; }
    var ctrl = window.AbortController ? new AbortController() : null;
    var limite = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    fetch(URL_CSV, { credentials: 'omit', cache: 'no-cache', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (txt) {
        var novos = lerCsv(txt);
        if (!novos) throw new Error('CSV sem dados');
        if (!dados || novos[novos.length - 1].d >= dados[dados.length - 1].d) { dados = novos; desenharTudo(); }
      })
      .catch(function () { if (!dados) falhou(); })
      .then(function () { clearTimeout(limite); });
  }

  function falhou() {
    raiz.classList.add('tp-sem-dados');
    each('[data-aviso]', function (e) { e.hidden = false; });
  }

  var copia = document.getElementById('tp-dados');
  dados = lerCsv(copia ? copia.textContent : '');
  if (dados) desenharTudo();
  else raiz.classList.add('tp-sem-dados');
  buscar();

  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function () { aoMudarLargura(); });
    each('[data-chart]', function (c) { ro.observe(c); });
  } else {
    var espera = null;
    window.addEventListener('resize', function () { clearTimeout(espera); espera = setTimeout(aoMudarLargura, 150); });
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { medidor = null; if (dados) each('[data-chart]', function (c) { if (c._tp) desenhar(c._tp); }); });
  }
})();
