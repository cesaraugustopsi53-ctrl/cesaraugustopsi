// Cadastro para liberar a aula: nome, email e WhatsApp vão para a planilha do César
// (mesma do funil Depois da Traição, marcados com pagina "vsl/aula") e disparam o Lead no pixel.
(function () {
  'use strict';

  var PLANILHA = 'https://script.google.com/macros/s/AKfycbwrEnBbYZPCVfYOfAUfPyPlH7HJM9LPHTXcJ0gl-j9uNOmR5QrEvPn0eNRJ3Mq9XAh5/exec';
  var CHAVE = 'rm_aula_cadastro';
  var params = new URLSearchParams(location.search);
  var form = document.getElementById('cadastro');
  if (!form) return;

  function utm(nome) { return (params.get(nome) || '').slice(0, 80); }
  function soDigitos(v) { return String(v || '').replace(/\D/g, ''); }

  function mascaraTelefone(v) {
    var d = soDigitos(v).slice(0, 11);
    if (d.length <= 2) return d.length ? '(' + d : '';
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }

  function validar(dados) {
    if (dados.nome.length < 2) return { campo: 'nome', msg: 'Escreva seu nome.' };
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(dados.email)) return { campo: 'email', msg: 'Confira o seu email.' };
    if (!/^[1-9]{2}9\d{8}$/.test(dados.whatsapp)) return { campo: 'whatsapp', msg: 'Digite seu celular com DDD e o 9 na frente.' };
    return null;
  }

  function jaCadastrado() {
    try { return localStorage.getItem(CHAVE) === '1'; } catch (e) { return false; }
  }

  function liberarAula(darPlay) {
    document.body.classList.remove('sem-cadastro');
    form.hidden = true;
    if (darPlay && typeof window.aulaPlay === 'function') window.aulaPlay();
  }

  function enviar(corpo) {
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(PLANILHA, corpo)) return;
    } catch (e) { console.error('sendBeacon falhou', e); }
    fetch(PLANILHA, { method: 'POST', mode: 'no-cors', body: corpo, keepalive: true })
      .catch(function (e) { console.error('Falha ao salvar o cadastro da aula', e); });
  }

  if (jaCadastrado()) { liberarAula(false); return; }

  var tel = form.querySelector('input[name="whatsapp"]');
  var erro = form.querySelector('.erro');
  tel.addEventListener('input', function () { tel.value = mascaraTelefone(tel.value); });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var dados = {
      nome: form.nome.value.trim().slice(0, 80),
      email: form.email.value.trim().toLowerCase().slice(0, 120),
      whatsapp: soDigitos(tel.value)
    };
    form.querySelectorAll('input').forEach(function (i) { i.removeAttribute('aria-invalid'); });
    var problema = validar(dados);
    if (problema) {
      erro.textContent = problema.msg;
      erro.classList.add('on');
      form[problema.campo].setAttribute('aria-invalid', 'true');
      form[problema.campo].focus();
      return;
    }
    erro.classList.remove('on');

    enviar(new URLSearchParams({
      nome: dados.nome,
      email: dados.email,
      whatsapp: '55' + dados.whatsapp,
      utm_source: utm('utm_source') || (document.referrer.indexOf('instagram') > -1 ? 'instagram' : 'direto'),
      utm_campaign: utm('utm_campaign'),
      pagina: 'vsl/aula'
    }));
    try { if (window.fbq) fbq('track', 'Lead', { content_name: 'Aula Por que o homem trai', content_category: 'aula-gratuita' }); } catch (e) { console.error(e); }
    try { if (window.gtag) gtag('event', 'generate_lead', { origem: 'vsl-aula' }); } catch (e) { console.error(e); }
    try { localStorage.setItem(CHAVE, '1'); } catch (e) { /* modo privado: libera mesmo assim */ }

    liberarAula(true);   // ainda dentro do clique: o navegador deixa o vídeo começar com som
  });
})();
