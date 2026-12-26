const raiz = document.documentElement;
const $ = id => document.getElementById(id);
const menosMovimento = matchMedia('(prefers-reduced-motion:reduce)');
const calmo = () => raiz.classList.contains('calmo');
const parado = () => calmo() || menosMovimento.matches;
const limita = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- contato ---------- */
const MENSAGEM = 'Olá, Luciana! Vi o seu site e gostaria de conversar sobre a musicoterapia.';
document.querySelectorAll('[data-zap]').forEach(a => {
  a.href = 'https://wa.me/5551991738533?text=' + encodeURIComponent(MENSAGEM);
  a.target = '_blank'; a.rel = 'noopener';
});
$('compartilhar').addEventListener('click', async () => {
  const dados = { title: 'Consultório de Musicoterapia Luciana Steffen', url: location.href.split('#')[0] };
  try {
    if (navigator.share) await navigator.share(dados);
    else { await navigator.clipboard.writeText(dados.url); $('aviso').textContent = 'Link copiado.'; }
  } catch (e) {
    if (e.name !== 'AbortError') $('aviso').textContent = 'Não foi possível compartilhar. Copie o endereço do navegador.';
  }
});

/* ---------- som: só depois de um toque ---------- */
let audio, saida;
function ligaSom() {
  if (calmo()) return false;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return false;
  if (!audio) {
    audio = new Ctx();
    saida = audio.createDynamicsCompressor();
    const volume = audio.createGain(); volume.gain.value = .5;
    saida.connect(volume).connect(audio.destination);
  }
  audio.resume();
  return true;
}
// no celular, o navegador só libera o som quando o dedo solta a tela
for (const ev of ['pointerup', 'touchend', 'click']) {
  addEventListener(ev, () => { if (audio && audio.state !== 'running' && !calmo()) audio.resume(); }, { capture: true, passive: true });
}
const freq = midi => 440 * 2 ** ((midi - 69) / 12);
function sino(midi, em = 0, forca = .3, dura = 1.5) { // timbre de sino ou xilofone
  if (!ligaSom()) return;
  const t = audio.currentTime + em;
  for (const [mult, vol, d] of [[1, 1, dura], [2, .22, dura * .6], [3.93, .16, dura * .25]]) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = freq(midi) * mult;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(forca * vol, t + .006);
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(saida); o.start(t); o.stop(t + d);
  }
}
const cordasProntas = new Map();
function corda(midi, forca = .4) { // corda dedilhada
  if (!ligaSom()) return;
  if (!cordasProntas.has(midi)) {
    const sr = audio.sampleRate, n = Math.round(sr / freq(midi)), b = audio.createBuffer(1, sr * 2.4, sr), d = b.getChannelData(0);
    let ant = 0;
    for (let i = 0; i < n; i++) d[i] = ant = ant * .7 + (Math.random() * 2 - 1) * .3;
    for (let i = n; i < d.length; i++) d[i] = .4985 * (d[i - n] + d[Math.max(0, i - n - 1)]);
    const f = sr * .5; for (let i = 0; i < f; i++) d[d.length - 1 - i] *= i / f;
    cordasProntas.set(midi, b);
  }
  const s = audio.createBufferSource(), g = audio.createGain();
  s.buffer = cordasProntas.get(midi); g.gain.value = forca * 1.6;
  s.connect(g).connect(saida); s.start();
}

/* ---------- fitas da capa: cinco cordas ---------- */
const fitas = (() => {
  const tela = $('fitas'), capa = $('topo'), c = tela.getContext('2d');
  const N = 72, NOTAS = [74, 69, 66, 62, 57];
  const CORES = [
    ['#e3f3d6', '#c5e6ac', '#eaf6df'], ['#bfe6a0', '#8fd45f', '#d2efba'], ['#3FA32E', '#8bdc4c', '#55b636'],
    ['#7AC943', '#2f8f22', '#9be45f'], ['#1B5E20', '#3FA32E', '#176018']
  ];
  const cordas = NOTAS.map(() => ({ d: new Float32Array(N + 1), v: new Float32Array(N + 1) }));
  let L = 0, A = 0, chega = parado() ? 1 : 0, inicio = 0, quadro = 0, fase = 0, visivel = true;

  function centro(k, u) {
    const estreito = L < 821;
    const base = estreito ? .65 + k * .056 : .56 + k * .085, amp = estreito ? .05 : .12;
    return A * (base + amp * Math.sin(Math.PI * 2 * (u * (estreito ? .75 : .95) + .56 + k * .045) + fase) - (u - .5) * .1);
  }
  const largura = (k, u) => A * (L < 821 ? .55 : 1) * (.012 + .062 * Math.abs(Math.sin(Math.PI * (u * 1.35 + k * .23) + fase * .7)));

  function desenha() {
    c.clearRect(0, 0, L, A);
    c.save();
    if (chega < 1) { c.beginPath(); c.rect(0, 0, L * chega, A); c.clip(); }
    cordas.forEach((s, k) => {
      const y = i => centro(k, i / N) + s.d[i];
      const g = c.createLinearGradient(0, 0, L, 0), [a, b, d] = CORES[k];
      g.addColorStop(0, a); g.addColorStop(.3, b); g.addColorStop(.55, d); g.addColorStop(.8, a); g.addColorStop(1, b);
      const faixa = (de, ate) => {
        c.beginPath();
        for (let i = 0; i <= N; i++) c.lineTo(L * i / N, y(i) + largura(k, i / N) * de);
        for (let i = N; i >= 0; i--) c.lineTo(L * i / N, y(i) + largura(k, i / N) * ate);
        c.closePath(); c.fill();
      };
      c.fillStyle = g; faixa(-1, 1);
      c.fillStyle = k < 2 ? 'rgba(63,163,46,.10)' : 'rgba(8,50,14,.20)'; // dobra da fita
      c.beginPath();
      for (let i = 0; i <= N; i++) c.lineTo(L * i / N, y(i) + largura(k, i / N));
      for (let i = N; i >= 0; i--) c.lineTo(L * i / N, y(i) + largura(k, i / N) * Math.cos(Math.PI * (i / N * 1.35 + k * .23)) * .8);
      c.closePath(); c.fill();
    });
    c.restore();
  }
  function passo(t) {
    quadro = 0;
    let vivo = false;
    if (chega < 1) {
      inicio ||= t;
      const p = Math.min(1, (t - inicio) / 1700);
      chega = 1 - (1 - p) ** 4; if (p >= 1) chega = 1;
      vivo = true;
    }
    for (const s of cordas) {
      let e = 0;
      for (let r = 0; r < 2; r++) {
        for (let i = 1; i < N; i++) s.v[i] = (s.v[i] + .42 * (s.d[i - 1] - 2 * s.d[i] + s.d[i + 1]) - .004 * s.d[i]) * .984;
        for (let i = 1; i < N; i++) { s.d[i] += s.v[i]; e = Math.max(e, Math.abs(s.d[i])); }
      }
      if (e > .25) vivo = true; else { s.d.fill(0); s.v.fill(0); }
    }
    desenha();
    if (vivo && visivel) pede();
  }
  function pede() { quadro ||= requestAnimationFrame(passo); }
  function vibra(k, u, forca) {
    if (parado()) return;
    const s = cordas[k], m = u * N;
    for (let i = 1; i < N; i++) s.v[i] += forca * Math.exp(-(((i - m) / 3.2) ** 2));
    pede();
  }
  function mede() {
    const r = capa.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 2);
    L = r.width; A = r.height;
    tela.width = L * q; tela.height = A * q; c.setTransform(q, 0, 0, q, 0, 0);
    desenha();
  }
  new ResizeObserver(mede).observe(capa);
  new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) pede(); }).observe(capa);

  const lugar = e => { const r = capa.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, e.clientY - r.top]; };
  let antes = null, aperta = false;
  capa.addEventListener('pointerdown', e => {
    if (e.target.closest('a,button')) return;
    const [u, y] = lugar(e);
    let k = 0; NOTAS.forEach((_, i) => { if (Math.abs(centro(i, u) - y) < Math.abs(centro(k, u) - y)) k = i; });
    aperta = true; antes = y;
    if (Math.abs(centro(k, u) - y) < A * .1) { corda(NOTAS[k]); vibra(k, u, 6); }
  });
  capa.addEventListener('pointermove', e => {
    const [u, y] = lugar(e);
    if (antes !== null) NOTAS.forEach((n, k) => {
      const m = centro(k, u);
      if ((antes - m) * (y - m) < 0) { vibra(k, u, limita((y - antes) * .28, -6, 6)); if (aperta) corda(n); }
    });
    antes = y;
  });
  capa.addEventListener('pointerleave', () => { antes = null; });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { aperta = false; });
  $('tocar-fitas').addEventListener('click', () => NOTAS.map((n, i) => [n, i]).reverse().forEach(([n, k], i) => setTimeout(() => { corda(n); vibra(k, .3 + i * .1, 6); }, i * 110)));

  return { rola(y) { if (visivel && !parado()) { fase = y * .0016; pede(); } }, completa() { chega = 1; desenha(); } };
})();
/* ---------- logo da capa: a clave num traço contínuo, depois o L ---------- */
const logo = (() => {
  const svg = $('clave').ownerSVGElement;
  const camadas = svg.querySelector('.camadas'), folha = $('folha');
  // trechos em ordem de desenho: [máscara, começo, fim], na distância percorrida pela fita
  const TRECHOS = [['p-b', 0, 665], ['p-c', 610, 1720], ['p-d', 1130, 2640], ['p-a', 1640, 2520], ['p-e', 2130, 2760]];
  const FITA = 1750, LETRA = 850, TOTAL = 2760; // milissegundos e distância
  const PONTA = 14; // a ponta do traço chega esmaecida, em passos desta distância
  const suave = t => .5 - Math.cos(Math.PI * t) / 2;
  const pontas = {};
  function prepara(id, tamanho) {
    const traco = $(id);
    pontas[id] = [0, 1, 2, 3, 4].map(n => {
      const p = n ? traco.cloneNode() : traco;
      if (n) { p.removeAttribute('id'); p.setAttribute('opacity', .42 - n * .06); traco.before(p); }
      return [p, n * PONTA / tamanho];
    });
  }
  const traca = (id, p) => pontas[id].forEach(([el, frente]) => {
    el.style.strokeDashoffset = 1.01 - 1.02 * limita(p <= 0 ? 0 : p + frente, 0, 1);
  });
  let acabou = false, antes = 0, t = 0;
  function termina() {
    if (acabou) return;
    acabou = true;
    svg.classList.add('pronta');
    camadas.remove();
  }
  function quadro(agora) {
    if (acabou) return;
    // se o aparelho engasgar, o desenho continua de onde estava, sem saltar
    if (antes) t += Math.min(agora - antes, 34);
    antes = agora;
    const p = limita(t / FITA, 0, 1), s = TOTAL * (.25 * p + .75 * suave(p));
    TRECHOS.forEach(([id, a, b]) => traca(id, (s - a) / (b - a)));
    const f = suave(limita((s - 2250) / 510, 0, 1));
    folha.style.opacity = f;
    folha.style.transform = `scale(${.7 + .3 * f})`;
    const l = limita((t - FITA + 60) / LETRA, 0, 1);
    traca('p-l', suave(l));
    if (l < 1) return requestAnimationFrame(quadro);
    // o logo original assume por cima das camadas
    $('clave').style.opacity = 1;
    setTimeout(termina, 300);
  }
  if (parado()) termina();
  else {
    TRECHOS.forEach(([id, a, b]) => prepara(id, b - a));
    prepara('p-l', 1080);
    const imagens = [...camadas.querySelectorAll('image')].map(el => {
      el.setAttribute('href', el.dataset.img);
      const i = new Image(); i.src = el.dataset.img; return i.decode();
    });
    const limite = setTimeout(termina, 4000); // rede lenta: mostra o logo pronto
    Promise.all(imagens).then(() => { clearTimeout(limite); requestAnimationFrame(quadro); }, termina);
  }
  return { termina };
})();

/* ---------- fitas em SVG ---------- */
function fitaSVG(pontos, largura, dobra) { // pontos: [x, y, nx, ny]
  const f = (de, ate) => {
    const ida = pontos.map(([x, y, nx, ny], i) => { const w = largura(i / (pontos.length - 1)) * de(i / (pontos.length - 1)); return `${(x + nx * w).toFixed(1)} ${(y + ny * w).toFixed(1)}`; });
    const volta = pontos.map(([x, y, nx, ny], i) => { const w = largura(i / (pontos.length - 1)) * ate(i / (pontos.length - 1)); return `${(x + nx * w).toFixed(1)} ${(y + ny * w).toFixed(1)}`; }).reverse();
    return 'M' + ida.join('L') + 'L' + volta.join('L') + 'Z';
  };
  return [f(() => -1, () => 1), f(() => 1, dobra)];
}
const NS = 'http://www.w3.org/2000/svg';
const cria = (nome, atr, pai) => { const e = document.createElementNS(NS, nome); for (const k in atr) e.setAttribute(k, atr[k]); pai?.append(e); return e; };

const FORMAS = {
  1: u => Math.sin(u * 11) * (1 - u) * 34,                       // fala que se acalma
  2: u => Math.sin(u * Math.PI * 4) * 22,                         // vai e volta
  3: u => Math.sin(u * Math.PI * 1.5 + .4) * 34,                  // respiração
  4: u => Math.sin(u * Math.PI * 8) * 20                          // passo marcado
};
document.querySelectorAll('[data-onda]').forEach(svg => {
  const n = svg.dataset.onda, f = FORMAS[n];
  svg.setAttribute('viewBox', '0 0 400 96'); svg.setAttribute('preserveAspectRatio', 'none');
  const larg = u => 2 + 13 * Math.sin(Math.PI * u) ** .7 * (.55 + .45 * Math.abs(Math.cos(u * 6 + +n)));
  const pinta = (t, forca) => {
    const pts = Array.from({ length: 61 }, (_, i) => { const u = i / 60; return [u * 400, 48 + f(u) + Math.sin(u * 14 - t * 9) * 10 * forca * Math.sin(Math.PI * u), 0, 1]; });
    const [a, b] = fitaSVG(pts, larg, u => Math.cos(u * 7 + +n) * .7);
    svg.children[0].setAttribute('d', a); svg.children[1].setAttribute('d', b);
  };
  cria('path', { fill: 'url(#g-fita)' }, svg); cria('path', { class: 'dobra' }, svg);
  pinta(0, 0);
  // a fita ondula quando a linha é apontada e volta ao repouso
  let forca = 0, t0 = 0, roda = 0;
  const anda = t => { const s = (t - t0) / 1000; forca = Math.exp(-s * 1.7); if (forca < .02 || parado()) { pinta(0, 0); roda = 0; return; } pinta(s, forca); roda = requestAnimationFrame(anda); };
  svg.closest('li').addEventListener('pointerenter', () => { if (parado() || roda) return; t0 = performance.now(); roda = requestAnimationFrame(anda); });
});

/* borda ondulada do contato */
{
  const b = $('borda');
  b.setAttribute('viewBox', '0 0 1440 170'); b.setAttribute('preserveAspectRatio', 'none');
  const y = (u, k) => 92 + k + Math.sin(u * 6.6 + 2.6) * 42 - (u - .5) * 50;
  const linha = (k, w, cor) => {
    const pts = Array.from({ length: 81 }, (_, i) => [i * 18, y(i / 80, k), 0, 1]);
    cria('path', { d: fitaSVG(pts, u => w * (.35 + .65 * Math.abs(Math.sin(u * 5 + k))), u => 0)[0], fill: cor }, b);
  };
  linha(-22, 16, '#d2efba'); linha(-10, 15, '#7AC943');
  cria('path', { d: 'M0 170L' + Array.from({ length: 81 }, (_, i) => `${i * 18} ${y(i / 80, 0).toFixed(1)}`).join('L') + 'L1440 170Z', fill: '#0f4a1a' }, b);
}

/* ---------- amarelinha ---------- */
const tapete = {};
{
  const BASE = [ // cores das placas do consultório
    ['Dó', 60, '#2f9e44', '#f7d53b'], ['Ré', 62, '#e2352c', '#f7d53b'], ['Mi', 64, '#ee5fae', '#b9a2e6'],
    ['Fá', 65, '#1fa98c', '#58c65a'], ['Sol', 67, '#7b62bd', '#93b4f0'], ['Lá', 69, '#f2832c', '#f7d53b'],
    ['Si', 71, '#7b4fae', '#3fae62'], ['Dó', 72, '#1fb07c', '#ff7d6e']
  ];
  /* Encaixes: cada placa tem dentes só nos lados que tocam a placa anterior e fica por cima dela.
     Os lados são contados em metades, porque as placas do meio tocam metade de cada placa do par.
     No celular a fila vira coluna e o CSS troca os eixos do desenho. */
  const dentes = (metades, ponto) => metades.flatMap((tem, m) => tem ? [12.5, 37.5].map(c => {
    const k = m * 50 + c;
    return [[k - 5, 0], [k - 7.5, 8], [k + 7.5, 8], [k + 5, 0]].map(([ao, fora]) => ponto(ao, fora)).join('');
  }) : []).join('');
  const L = (x, y) => `L${x} ${y}`;
  const contorno = (esquerda, cima) => 'M0 0' + dentes(cima, (ao, fora) => L(ao, -fora)) + 'L100 0L100 100L0 100'
    + dentes([esquerda[1], esquerda[0]], (ao, fora) => L(-fora, 100 - ao)) + 'Z';
  const TUDO = [1, 1], NADA = [0, 0];
  const LADOS = [[TUDO, NADA], [TUDO, NADA], [TUDO, NADA], [[0, 1], NADA], [[1, 0], TUDO], [TUDO, NADA], [[0, 1], NADA], [[1, 0], TUDO]];
  const casa = $('amarelinha');
  const placa = ([nome, midi, fora, dentro], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'placa';
    b.setAttribute('aria-label', nome + (i === 7 ? ' agudo' : ''));
    const s = cria('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' }, b), forma = contorno(...LADOS[i]);
    cria('path', { d: forma, fill: fora, class: 'forma' }, s);
    cria('rect', { x: 24, y: 24, width: 52, height: 52, rx: 3, fill: dentro }, s);
    cria('path', { d: forma, class: 'luz' }, s);
    const t = document.createElement('span'); t.textContent = nome; b.append(t);
    const toca = () => { sino(midi); acende(midi); };
    b.addEventListener('pointerdown', toca);
    b.addEventListener('click', e => { if (e.detail === 0) toca(); }); // teclado
    tapete[midi] = b;
    return b;
  };
  const p = BASE.map(placa), ponta = (txt, cor, d) => {
    const e = document.createElement('div'), t = document.createElement('span');
    e.className = 'ponta'; e.setAttribute('aria-hidden', 'true'); t.textContent = txt;
    cria('path', { d, fill: cor, class: 'forma' }, cria('svg', { viewBox: '0 0 100 100' }, e));
    e.append(t); return e;
  };
  const par = (a, b) => { const d = document.createElement('div'); d.className = 'par'; d.append(a, b); return d; };
  casa.append(ponta('Grave', '#2d5fb0', 'M72 0H36A36 50 0 0 0 36 100H72Z'), p[0], p[1], p[2], par(p[3], p[4]), p[5], par(p[6], p[7]), ponta('Agudo', '#d8342c', 'M0 0H36A36 50 0 0 1 36 100H0' + dentes(TUDO, (ao, fora) => L(-fora, 100 - ao)) + 'Z'));
}
function acende(midi) {
  const b = tapete[midi]; if (!b) return;
  b.classList.add('soa'); clearTimeout(b.fim);
  b.fim = setTimeout(() => b.classList.remove('soa'), 170);
}
/* toca uma sequência [nota, tempos] e avisa a cada nota */
let tocando = [], aoParar = null;
function paraTudo() { tocando.forEach(clearTimeout); tocando = []; aoParar?.(); aoParar = null; }
function sequencia(notas, tempo, cadaNota, fim) {
  paraTudo(); aoParar = fim;
  let t = 0;
  notas.forEach(([n, d], i) => { tocando.push(setTimeout(() => cadaNota(n, i), t)); t += d * tempo; });
  tocando.push(setTimeout(paraTudo, t));
}
{
  const m = [[60, 1], [62, 1], [64, 1], [65, 2], [65, 1], [65, 2], [60, 1], [62, 1], [60, 1], [62, 2], [62, 1], [62, 2], [60, 1], [67, 1], [65, 1], [64, 2], [64, 1], [64, 2], [60, 1], [62, 1], [64, 1], [65, 2], [65, 1], [65, 2]];
  const b = $('melodia'), txt = b.querySelector('span'), nome = txt.textContent;
  b.addEventListener('click', () => {
    if (b.dataset.on) return paraTudo();
    sequencia(m, 290, n => { sino(n); acende(n); }, () => { delete b.dataset.on; txt.textContent = nome; });
    b.dataset.on = 1; txt.textContent = 'Parar';
  });
}

/* ---------- quatro jeitos ---------- */
{
  const svg = $('pauta'), botao = $('ouvir-jeito'), txt = botao.querySelector('span');
  const JEITOS = {
    improvisar: { nome: 'Ouvir um improviso', tempo: 230, gera() { const e = [60, 62, 64, 67, 69, 72, 74]; let p = 2; return Array.from({ length: 10 }, () => { p = limita(p + Math.floor(Math.random() * 5) - 2, 0, 6); return [e[p], Math.random() < .3 ? 2 : 1]; }); } },
    recriar: { nome: 'Ouvir “Brilha, brilha”', tempo: 360, notas: [[60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2], [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]] },
    compor: { nome: 'Ouvir uma melodia nova', tempo: 300, notas: [[64, 1], [67, 1], [69, 2], [64, 1], [67, 1], [72, 2], [71, 1], [69, 1], [67, 1], [64, 1], [62, 2], [60, 2]] },
    ouvir: { nome: 'Ouvir com calma', tempo: 620, notas: [[60, 1], [67, 1], [72, 1], [76, 2], [57, 1], [64, 1], [69, 1], [72, 2]] }
  };
  let atual = 'improvisar', notas = [[64, 1], [67, 1], [69, 2], [67, 1], [72, 1], [69, 1], [64, 2], [62, 1], [67, 1], [60, 2]], sinais = [];
  const DEGRAU = { 57: -2, 60: 0, 62: 1, 64: 2, 65: 3, 67: 4, 69: 5, 71: 6, 72: 7, 74: 8, 76: 9 };
  const onda = u => Math.sin(u * 5.2 + .6) * 26;
  for (let k = 0; k < 5; k++) {
    const pts = Array.from({ length: 61 }, (_, i) => [i / 60 * 720 - 10, 120 + k * 46 + onda(i / 60), 0, 1]);
    cria('path', { d: fitaSVG(pts, u => 1.5 + 5 * Math.abs(Math.sin(u * 4 + k * .8)), () => 0)[0], fill: '#3FA32E', opacity: .75 }, svg);
  }
  const camada = cria('g', {}, svg);
  function escreve() {
    camada.replaceChildren();
    const total = notas.reduce((s, n) => s + n[1], 0); let t = 0;
    sinais = notas.map(([n, d]) => {
      const u = .07 + .86 * t / total; t += d;
      const g = cria('g', { transform: `translate(${u * 700} ${327 - DEGRAU[n] * 23 + onda(u)})` }, camada);
      return cria('use', { href: '#i-nota', x: -20, y: -44, width: 56, height: 56, class: 'n' }, g);
    });
  }
  escreve();
  const toca = () => {
    const j = JEITOS[atual];
    paraTudo();
    if (j.gera) notas = j.gera();
    escreve();
    if (calmo()) return;
    const meus = sinais;
    sequencia(notas, j.tempo, (n, i) => {
      if (atual === 'ouvir') sino(n, 0, .2, 3.2); else sino(n);
      meus[i].classList.add('soa'); setTimeout(() => meus[i].classList.remove('soa'), 200);
    }, () => { delete botao.dataset.on; txt.textContent = JEITOS[atual].nome; });
    botao.dataset.on = 1; txt.textContent = 'Parar';
  };
  botao.addEventListener('click', () => botao.dataset.on ? paraTudo() : toca());
  document.querySelectorAll('[data-jeito]').forEach((b, _, todos) => b.addEventListener('click', () => {
    todos.forEach(x => x.setAttribute('aria-pressed', x === b));
    paraTudo();
    atual = b.dataset.jeito; notas = JEITOS[atual].notas || notas;
    txt.textContent = JEITOS[atual].nome;
    toca();
  }));
}

/* ---------- sessão: a melodia que atravessa a tela ---------- */
const sessao = (() => {
  const sec = $('sessao'), trilho = $('trilho'), linha = $('linha'), itens = [...trilho.querySelectorAll('li')];
  const folha = $('folha');
  let pan = false, larg = 0, curso = 0, y = () => 0, pts = [], w = () => 0, giro = 13;
  // a ponta da fita afina até sumir em `ate` (posição ao longo do caminho)
  function pinta(ate) {
    const eixo = pan ? 0 : 1, fim = pts.length - 1, ponta = pan ? 260 : 120;
    const lar = u => w(u) * limita((ate - pts[Math.round(u * fim)][eixo]) / ponta, 0, 1) ** .6;
    const [a, b] = fitaSVG(pts, lar, u => Math.cos(u * giro + .5) * .7);
    linha.children[0].setAttribute('d', a); linha.children[1].setAttribute('d', b);
  }
  function monta() {
    const W = document.documentElement.clientWidth, H = innerHeight;
    pan = W >= 1000 && H >= 620 && !parado();
    sec.classList.toggle('pan', pan);
    itens.forEach(li => li.removeAttribute('style')); trilho.removeAttribute('style'); sec.style.height = '';
    if (pan) {
      const passo = Math.max(500, W * .36), ini = W * .5;
      larg = ini + passo * itens.length + W * .12;
      curso = larg - W;
      trilho.style.width = larg + 'px'; sec.style.height = curso + H + 'px';
      y = x => H * .6 + Math.cos((x - ini - 165) / passo * Math.PI) * H * .14 * limita((x - ini + passo) / passo, .3, 1);
      itens.forEach((li, i) => {
        const x = ini + i * passo;
        li.style.left = x + 'px';
        // vale: texto acima; pico: texto abaixo
        if (i % 2) li.style.top = y(x + 165) + H * .125 + 'px';
        else li.style.bottom = H - y(x + 165) + H * .12 + 'px';
      });
      const n = 240;
      pts = Array.from({ length: n + 1 }, (_, i) => { const x = i / n * (larg + 40) - 20; return [x, y(x), 0, 1]; });
      w = u => H * (.008 + .05 * Math.abs(Math.sin(u * 13 + .5)));
      linha.setAttribute('viewBox', `0 0 ${larg} ${H}`);
      giro = 13;
    } else {
      const A = trilho.offsetHeight, n = 120;
      linha.setAttribute('viewBox', `0 0 70 ${A}`);
      pts = Array.from({ length: n + 1 }, (_, i) => { const v = i / n; return [32 + Math.sin(v * itens.length * Math.PI) * 18, v * A, 1, 0]; });
      w = u => 2 + 9 * Math.abs(Math.sin(u * 14 + .5)); giro = 14;
      pinta(1e6);
    }
    rola();
  }
  function rola() {
    const r = sec.getBoundingClientRect();
    if (pan) {
      if (r.bottom < 0 || r.top > innerHeight) return;
      const p = limita(-r.top / curso, 0, 1), x = p * curso;
      trilho.style.transform = `translate3d(${-x}px,0,0)`;
      // a fita se desenha um pouco à frente do texto
      const ate = x + innerWidth * (.8 + .16 * p), sobe = Math.atan2(y(ate + 8) - y(ate - 8), 16);
      pinta(ate);
      folha.style.transform = `translate(${ate - 6}px,${y(ate - 6)}px) rotate(${sobe + .25}rad)`;
    } else if (!parado()) {
      const t = trilho.getBoundingClientRect();
      if (t.bottom > 0 && t.top < innerHeight) pinta(limita(innerHeight * .8 - t.top, 0, t.height + 200));
    }
  }
  return { monta, rola };
})();

/* ---------- rolagem ---------- */
{
  const barra = $('barra'), zap = $('zap-fixo');
  let ultimo = scrollY, espera = false;
  const roda = () => {
    espera = false;
    const y = scrollY;
    if (Math.abs(y - ultimo) > 6) { barra.classList.toggle('fora', y > ultimo && y > 300 && !$('menu').classList.contains('aberto')); ultimo = y; }
    const fim = $('contato').getBoundingClientRect().top < innerHeight * .8;
    zap.classList.toggle('v', y > innerHeight * .9 && !fim);
    fitas.rola(y); sessao.rola();
  };
  addEventListener('scroll', () => { if (!espera) { espera = true; requestAnimationFrame(roda); } }, { passive: true });
  let larguraAntes = innerWidth, alturaAntes = innerHeight;
  addEventListener('resize', () => { // no celular, a barra do navegador muda só a altura
    if (innerWidth !== larguraAntes || (innerWidth >= 1000 && innerHeight !== alturaAntes)) { larguraAntes = innerWidth; alturaAntes = innerHeight; sessao.monta(); }
  });
  sessao.monta(); roda();
  document.fonts?.ready.then(sessao.monta);
  addEventListener('load', sessao.monta);
}

/* entradas: só o que ainda está fora da tela */
{
  const alvos = document.querySelectorAll('.r,.p');
  if ('IntersectionObserver' in window && !parado()) {
    document.querySelectorAll('.p').forEach((e, i) => e.style.setProperty('--d', [0, 90, 160, 210, 250][i] + 'ms'));
    raiz.classList.add('anima');
    const olho = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('v'); olho.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
    alvos.forEach(e => olho.observe(e));
  }
}

/* ---------- menu e modo calmo ---------- */
{
  const menu = $('menu'), abre = $('abre');
  const muda = v => { menu.classList.toggle('aberto', v); abre.setAttribute('aria-expanded', v); abre.textContent = v ? 'Fechar' : 'Menu'; };
  abre.addEventListener('click', () => muda(!menu.classList.contains('aberto')));
  menu.addEventListener('click', e => { if (e.target.closest('a')) muda(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('aberto')) { muda(false); abre.focus(); } });

  const b = $('calmo');
  const mostra = () => b.setAttribute('aria-pressed', calmo());
  b.addEventListener('click', () => {
    raiz.classList.toggle('calmo');
    try { localStorage.calmo = calmo() ? '1' : '0'; } catch (e) { /* sem armazenamento, vale só nesta visita */ }
    if (calmo()) { paraTudo(); audio?.suspend(); raiz.classList.remove('anima'); logo.termina(); fitas.completa(); }
    mostra(); sessao.monta();
  });
  mostra();
}
