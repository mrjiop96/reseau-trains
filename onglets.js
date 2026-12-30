const vues = ['grand-reseau', 'petite-boucle'];
function ouvrir() { const v = vues.includes(location.hash.slice(1)) ? location.hash.slice(1) : vues[0]; for (const n of vues) { document.getElementById('vue-' + n).hidden = n !== v; const a = document.querySelector('.onglets a[href="#' + n + '"]'); if (n === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); } scrollTo(0, 0); }
addEventListener('hashchange', ouvrir); ouvrir();
