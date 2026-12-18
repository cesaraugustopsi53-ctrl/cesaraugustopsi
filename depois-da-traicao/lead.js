// Ebook grátis sem cadastro: o botão leva direto para a página de download e marca o Lead no pixel.
(function () {
  'use strict';
  document.querySelectorAll('[data-baixar]').forEach(function (a) {
    a.addEventListener('click', function (ev) {
      ev.preventDefault();
      var origem = a.getAttribute('data-baixar');
      try { if (window.fbq) fbq('track', 'Lead', { content_name: 'Depois da Traição (grátis)', content_category: 'isca' }); } catch (e) { console.error(e); }
      try { if (window.gtag) gtag('event', 'generate_lead', { origem: origem }); } catch (e) { console.error(e); }
      // pequena espera para o pixel sair antes de trocar de página
      setTimeout(function () { location.href = a.getAttribute('href') + location.search; }, 250);
    });
  });
})();
