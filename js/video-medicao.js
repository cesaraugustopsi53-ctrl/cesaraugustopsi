/*
 * Medição de progresso do vídeo do topo (teste de sites do RM, fase 1).
 * Os mesmos nomes de evento nas duas páginas:
 *   Video_Play, Video_25, Video_50, Video_75, Video_90, Video_Pitch, Video_Completo
 * Cada evento dispara uma vez por visita (sessionStorage).
 *
 * Uso: window.RM_VIDEO = { variante: 'site-atual', pitchSeg: null | 988 };
 *      RMVideo.youtube(iframe)  -> mede um iframe do YouTube (liga enablejsapi sozinho)
 *      RMVideo.html5(videoEl)   -> mede um <video> próprio
 * pitchSeg null = Video_Pitch dispara aos 75% (vídeo atual).
 */
(function () {
  'use strict';
  var CFG = window.RM_VIDEO || {};
  var VARIANTE = CFG.variante || 'desconhecida';
  var CHAVE = 'rm_video_' + VARIANTE;
  var MARCOS = [25, 50, 75, 90];
  // prefixo: nome próprio dos eventos por variante (ex.: 'VideoB_' no clone), para a Meta separar sem ler parâmetros
  var PREFIXO = CFG.prefixo || 'Video_';

  function enviados() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; }
  }
  var feitos = enviados();

  function disparar(nome, extra) {
    nome = nome.replace(/^Video_/, PREFIXO);
    if (feitos[nome]) return;
    feitos[nome] = 1;
    try { sessionStorage.setItem(CHAVE, JSON.stringify(feitos)); } catch (e) { /* aba privada: segue só em memória */ }
    var dados = { variante: VARIANTE };
    if (extra) for (var k in extra) dados[k] = extra[k];
    try { if (window.fbq) fbq('trackCustom', nome, dados); } catch (e) { console.warn('pixel', nome, e); }
    try { if (window.gtag) gtag('event', nome, dados); } catch (e) { /* GA opcional */ }
  }

  // Recebe tempo atual e duração a cada segundo e dispara o que já foi alcançado
  function avaliar(atual, duracao) {
    if (!duracao || duracao < 1) return;
    var pct = atual / duracao * 100;
    MARCOS.forEach(function (m) { if (pct >= m) disparar('Video_' + m, { segundo: Math.round(atual) }); });
    // pitchSeg fora do vídeo (ex.: vídeo reeditado mais curto) cai para 75%, para não perder o evento
    var pitch = CFG.pitchSeg && CFG.pitchSeg < duracao ? atual >= CFG.pitchSeg : pct >= 75;
    if (pitch) disparar('Video_Pitch', { segundo: Math.round(atual) });
    if (duracao - atual <= 1.5) disparar('Video_Completo', { duracao: Math.round(duracao) });
  }

  function carregarApiYouTube(pronto) {
    if (window.YT && window.YT.Player) return pronto();
    var anterior = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (anterior) anterior(); pronto(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = function () { console.warn('RMVideo: API do YouTube não carregou, progresso não será medido'); };
      document.head.appendChild(s);
    }
  }

  function youtube(iframe) {
    if (!iframe) return;
    var url = new URL(iframe.getAttribute('data-src') || iframe.src, location.href);
    url.searchParams.set('enablejsapi', '1');
    url.searchParams.set('origin', location.origin);
    if (!iframe.id) iframe.id = 'rm-video-yt';
    iframe.src = url.toString();

    carregarApiYouTube(function () {
      var relogio = null;
      var player = new YT.Player(iframe.id, {
        events: {
          onStateChange: function (e) {
            if (e.data === YT.PlayerState.PLAYING) {
              disparar('Video_Play');
              if (!relogio) relogio = setInterval(function () {
                try { avaliar(player.getCurrentTime(), player.getDuration()); } catch (err) { /* player ainda montando */ }
              }, 1000);
            } else if (e.data === YT.PlayerState.ENDED) {
              avaliar(player.getDuration(), player.getDuration());
              clearInterval(relogio); relogio = null;
            } else if (relogio) {
              clearInterval(relogio); relogio = null;
            }
          }
        }
      });
    });
  }

  // <video> próprio. opcoes.autoplayMudo: entra tocando sem som; só vira Video_Play (e só mede
  // 25/50/75/90/pitch/completo) depois do ativarSom(), que precisa ser chamado DENTRO do toque da pessoa.
  function html5(video, opcoes) {
    if (!video) return null;
    var mudo = !!(opcoes && opcoes.autoplayMudo);
    var ativo = !mudo;
    video.addEventListener('playing', function () { disparar(ativo ? 'Video_Play' : 'Video_Autoplay'); });
    video.addEventListener('timeupdate', function () { if (ativo) avaliar(video.currentTime, video.duration); });
    video.addEventListener('ended', function () { if (ativo) avaliar(video.duration, video.duration); });
    return {
      ativarSom: function () {
        ativo = true;
        disparar('Video_Play', { origem: mudo ? 'ativou_som' : 'play' });
        video.muted = false;
        video.currentTime = 0;
        var tentativa = video.play();
        if (tentativa && tentativa.catch) tentativa.catch(function (err) { console.warn('RMVideo: play com som recusado', err); });
      }
    };
  }

  // Bunny Stream: iframe.mediadelivery.net/embed/<biblioteca>/<video> + player.js
  // opcoes.autoplayMudo: o vídeo já entra tocando sem som. Nesse modo só conta como Video_Play
  // (e só mede 25/50/75/90/pitch/completo) depois que a pessoa ativa o som pelo retorno ativarSom().
  function bunny(iframe, opcoes) {
    if (!iframe) return null;
    var mudo = !!(opcoes && opcoes.autoplayMudo);
    var ativo = !mudo;
    var player = null, pronto = false, pedidoSom = false;
    var src = iframe.getAttribute('data-src');
    if (src && iframe.src !== src) iframe.src = src;

    function ligarSom() {
      ativo = true;
      disparar('Video_Play', { origem: mudo ? 'ativou_som' : 'play' });
      player.setCurrentTime(0);
      player.unmute();
      player.setVolume(100);
      player.play();
    }

    function montar() {
      player = new playerjs.Player(iframe);
      var duracao = 0;
      player.on('ready', function () {
        pronto = true;
        player.getDuration(function (d) { duracao = d; });
        if (mudo) { player.mute(); player.play(); }
        function tocando() { if (ativo) disparar('Video_Play'); else disparar('Video_Autoplay'); }
        player.on('play', tocando);
        // Com autoplay o 'play' pode acontecer antes de os ouvintes existirem: o tempo andando também conta
        player.getPaused(function (pausado) { if (!pausado) tocando(); });
        player.on('timeupdate', function (t) {
          if (t.seconds > 0.5) tocando();
          if (ativo) avaliar(t.seconds, t.duration || duracao);
        });
        player.on('ended', function () { if (ativo) avaliar(duracao, duracao); });
        if (pedidoSom) ligarSom();
      });
    }
    if (window.playerjs) montar();
    else {
      var s = document.createElement('script');
      s.src = 'https://assets.mediadelivery.net/playerjs/playerjs-latest.min.js';
      s.onload = montar;
      s.onerror = function () { console.warn('RMVideo: player.js do Bunny não carregou, progresso não será medido'); };
      document.head.appendChild(s);
    }
    return {
      ativarSom: function () { if (pronto) ligarSom(); else pedidoSom = true; }
    };
  }

  window.RMVideo = { youtube: youtube, html5: html5, bunny: bunny };
})();
