// Formulário do ebook grátis: valida, salva na planilha do César, dispara o Lead e leva ao obrigado.
(function () {
  'use strict';

  var PLANILHA = 'https://script.google.com/macros/s/AKfycbwrEnBbYZPCVfYOfAUfPyPlH7HJM9LPHTXcJ0gl-j9uNOmR5QrEvPn0eNRJ3Mq9XAh5/exec';
  var OBRIGADO = 'obrigado/';
  var ESPERA_MAX_MS = 2500;

  var params = new URLSearchParams(location.search);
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
    // Celular com DDD e o 9 na frente (11 dígitos): formato que a Meta reconhece no público personalizado
    if (!/^[1-9]{2}9\d{8}$/.test(dados.whatsapp)) return { campo: 'whatsapp', msg: 'Digite seu celular com DDD e o 9 na frente.' };
    return null;
  }

  // Envia para a planilha; resolve quando terminar ou depois do tempo máximo (nunca prende a pessoa)
  function enviar(corpo) {
    var envio;
    if (navigator.sendBeacon && navigator.sendBeacon(PLANILHA, corpo)) {
      envio = Promise.resolve();
    } else {
      envio = fetch(PLANILHA, { method: 'POST', mode: 'no-cors', body: corpo, keepalive: true }).catch(function (e) {
        console.error('Falha ao salvar o cadastro', e);
      });
    }
    return Promise.race([envio, new Promise(function (r) { setTimeout(r, ESPERA_MAX_MS); })]);
  }

  function registrarLead(origem) {
    try { if (window.fbq) fbq('track', 'Lead', { content_name: 'Depois da Traição (grátis)', content_category: 'isca' }); } catch (e) { console.error(e); }
    try { if (window.gtag) gtag('event', 'generate_lead', { origem: origem }); } catch (e) { console.error(e); }
  }

  function ligarFormulario(form) {
    var btn = form.querySelector('button[type="submit"]');
    var erro = form.querySelector('.erro');
    var tel = form.querySelector('input[name="whatsapp"]');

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
      btn.disabled = true;
      btn.textContent = 'Liberando seu ebook...';

      var corpo = new URLSearchParams({
        nome: dados.nome,
        email: dados.email,
        whatsapp: '55' + dados.whatsapp,
        utm_source: utm('utm_source') || (document.referrer.indexOf('instagram') > -1 ? 'instagram' : 'direto'),
        utm_campaign: utm('utm_campaign'),
        pagina: 'depois-da-traicao/' + (form.getAttribute('data-origem') || '')
      });

      registrarLead(form.getAttribute('data-origem'));
      try { sessionStorage.setItem('ddt_nome', dados.nome.split(' ')[0]); } catch (e) { /* modo privado: segue sem o nome */ }

      enviar(corpo).then(function () { location.href = OBRIGADO; });
    });
  }

  document.querySelectorAll('form[data-origem]').forEach(ligarFormulario);

  // Botão do final rola até o formulário e foca o nome
  document.querySelectorAll('[data-ir-form]').forEach(function (a) {
    a.addEventListener('click', function (ev) {
      ev.preventDefault();
      var f = document.getElementById('form-topo');
      f.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(function () { f.nome.focus({ preventScroll: true }); }, 500);
    });
  });
})();
