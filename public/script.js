'use strict';
// =============================================================================
// MedicoApp — interactions du site. Aucun cookie, aucun stockage local, aucune
// bibliothèque. Chaque bloc est indépendant : si un élément n'existe pas sur la
// page, le bloc ne fait rien. Sans JavaScript, le site reste lisible et les
// liens Microsoft Store fonctionnent.
// =============================================================================

// Signale au CSS que JavaScript est actif (menu mobile replié, démonstration animée).
document.documentElement.classList.add('js');

// ----------------------------------------------------------------------------
// 0. Mesure d'usage (optionnelle). Chaque élément portant data-evt déclenche un
//    événement. Rien n'est envoyé tant qu'aucune adresse n'est déclarée dans la
//    balise <meta name="medico-events"> de la page.
// ----------------------------------------------------------------------------
const eventsEndpoint = document.querySelector('meta[name="medico-events"]')?.content || '';
function track(name) {
  document.dispatchEvent(new CustomEvent('medico:event', { detail: name }));
  if (eventsEndpoint && navigator.sendBeacon) {
    // Seuls le nom de l'événement et la page sont transmis : aucune donnée personnelle.
    navigator.sendBeacon(eventsEndpoint, new Blob([JSON.stringify({ e: name, p: location.pathname })], { type: 'application/json' }));
  }
}
document.addEventListener('click', (event) => {
  const el = event.target.closest?.('[data-evt]');
  if (el) track(el.dataset.evt);
});

// ----------------------------------------------------------------------------
// 1. En-tête : un filet et une ombre apparaissent dès que la page défile.
// ----------------------------------------------------------------------------
const topBar = document.querySelector('[data-top]');
if (topBar) {
  const hero = document.querySelector('.hero');
  let previous = Math.max(0, window.scrollY), anchor = previous, pending = false, idle;
  const yNow = () => Math.max(0, window.scrollY);
  const keep = () => yNow() < 120 || (hero && hero.getBoundingClientRect().bottom > topBar.offsetHeight) || (window.matchMedia('(hover: hover)').matches && topBar.matches(':hover')) || (topBar.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) || !!topBar.querySelector('[aria-expanded="true"]') || !!document.querySelector('dialog[open]');
  const reveal = () => { topBar.classList.remove('is-hidden'); anchor = yNow(); };
  const hide = () => { if (!keep()) topBar.classList.add('is-hidden'); };
  const arm = () => { clearTimeout(idle); idle = setTimeout(hide, 2500); };
  const update = () => {
    pending = false;
    const y = yNow();
    topBar.classList.toggle('is-stuck', y > 8);
    if (keep()) reveal();
    else if (y < previous - 1 && (anchor > y + 14 || topBar.classList.contains('is-hidden'))) reveal();
    else if (y > anchor + 28) { hide(); anchor = y; }
    previous = y;
    arm();
  };
  window.addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(update); } }, { passive: true });
  topBar.addEventListener('focusin', () => { reveal(); arm(); });
  topBar.addEventListener('focusout', arm);
  topBar.addEventListener('pointerenter', () => { if (!topBar.classList.contains('is-hidden')) arm(); });
  topBar.addEventListener('pointerleave', arm);
  topBar.addEventListener('click', arm);
  document.addEventListener('close', arm, true);
  window.addEventListener('resize', () => { reveal(); update(); }, { passive: true });
  update();
}

// ----------------------------------------------------------------------------
// 2. Menu mobile : ouvre/ferme la navigation, se ferme avec Échap ou après un clic.
// ----------------------------------------------------------------------------
const menuButton = document.querySelector('[data-menu]');
const nav = document.getElementById('nav');
function closeMenu(restoreFocus = false) {
  if (!menuButton || !nav) return;
  menuButton.setAttribute('aria-expanded', 'false');
  nav.classList.remove('is-open');
  if (restoreFocus) menuButton.focus();
}
menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  nav?.classList.toggle('is-open', open);
});
nav?.addEventListener('click', (event) => { if (event.target.closest('a')) closeMenu(); });
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') closeMenu(true);
});
window.matchMedia('(min-width: 861px)').addEventListener?.('change', () => closeMenu());

// ----------------------------------------------------------------------------
// 3. Liens Microsoft Store.
//    Le HTML contient le lien web (https://apps.microsoft.com/…), qui fonctionne
//    partout, y compris sans JavaScript et sur téléphone.
//    On Windows, a normal user click requests the native Store. Keep the HTTPS
//    href for crawlers, modified clicks, copying and browsers without JavaScript.
//    Explicit web alternatives are available in the footer; no timed fallback.
// ----------------------------------------------------------------------------
const isWindows = /Windows NT/i.test(navigator.userAgent) && !/Android|iPhone|iPad|Windows Phone/i.test(navigator.userAgent);
for (const link of document.querySelectorAll('a[data-store-id]')) {
  if (isWindows) {
    const id = link.dataset.storeId;
    if (!/^[A-Z0-9]{12}$/.test(id) || link.href !== `https://apps.microsoft.com/detail/${id}`) continue;
    link.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      try {
        window.location.assign(`ms-windows-store://pdp/?ProductId=${id}`);
      } catch {
        window.location.assign(link.href);
      }
    });
  } else {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
}
if (!isWindows) {
  for (const note of document.querySelectorAll('[data-store-note]')) note.hidden = false;
}
// Bouton « Copier le lien » : pour retrouver la fiche plus tard, depuis le PC.
for (const button of document.querySelectorAll('[data-copy]')) {
  button.addEventListener('click', async () => {
    const status = button.parentElement.querySelector('[data-copy-status]');
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      if (status) status.textContent = 'Lien copié.';
    } catch {
      // Presse-papiers indisponible : on affiche l'adresse pour une copie manuelle.
      if (status) status.textContent = button.dataset.copy;
    }
  });
}
// Badge officiel : si l'image ne charge pas, on affiche le texte de secours.
for (const badge of document.querySelectorAll('a.badge')) {
  const img = badge.querySelector('img');
  const fail = () => badge.classList.add('is-error');
  img?.addEventListener('error', fail);
  if (img?.complete && img.naturalWidth === 0) fail();
}

// ----------------------------------------------------------------------------
// 4. Visionneuse d'images (élément <dialog> natif : Échap ferme, le focus revient
//    sur l'élément d'origine). « Taille réelle » affiche l'image à sa largeur
//    d'origine ; elle se parcourt alors au doigt, à la souris ou aux flèches.
// ----------------------------------------------------------------------------
const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxZoom = lightbox?.querySelector('[data-lightbox-zoom]');
const lightboxFrame = lightbox?.querySelector('.lightbox__img');
const CAPTIONS = {
  app: ['MedicoApp', 'Capture de l’application, données fictives.'],
  demo: ['MedicoSecrétaire', 'Capture réelle en environnement de test local, données fictives.'],
  document: ['Document généré par MedicoApp', 'Document réel généré par l’application, médecin et patient fictifs.'],
};
let lastFocus = null;
function resetZoom() {
  lightboxFrame?.classList.remove('is-zoomed');
  if (lightboxZoom) { lightboxZoom.setAttribute('aria-pressed', 'false'); lightboxZoom.textContent = 'Taille réelle'; }
}
function openLightbox(src, alt, kind, origin) {
  if (!lightbox?.showModal || !lightboxImg) return false;
  const [title, caption] = CAPTIONS[kind] || CAPTIONS.app;
  lastFocus = origin;
  lightboxFrame.classList.remove('is-portrait');
  lightboxImg.onload = () => {
    // Largeur d'origine pour le mode « Taille réelle » ; format portrait pour les documents A4.
    lightboxFrame.style.setProperty('--natural-w', `${lightboxImg.naturalWidth}px`);
    lightboxFrame.classList.toggle('is-portrait', lightboxImg.naturalHeight > lightboxImg.naturalWidth);
  };
  lightboxImg.src = src;
  lightboxImg.alt = alt || 'Écran de l’application';
  document.getElementById('lightbox-title').textContent = title;
  document.getElementById('lightbox-cap').textContent = caption;
  resetZoom();
  lightbox.showModal();
  document.body.classList.add('has-dialog');
  track('zoom:image');
  return true;
}
document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[data-lightbox]');
  if (!link) return;
  // Clic avec touche (nouvel onglet, etc.) : on laisse le navigateur faire.
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (openLightbox(link.href, link.querySelector('img')?.alt, link.dataset.kind, link)) event.preventDefault();
});
lightboxZoom?.addEventListener('click', () => {
  const on = lightboxFrame?.classList.toggle('is-zoomed') || false;
  lightboxZoom.setAttribute('aria-pressed', String(on));
  lightboxZoom.textContent = on ? 'Adapter à l’écran' : 'Taille réelle';
});
lightbox?.querySelector('[data-lightbox-close]')?.addEventListener('click', () => lightbox.close());
lightbox?.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
lightbox?.addEventListener('close', () => {
  resetZoom();
  document.body.classList.remove('has-dialog');
  lastFocus?.focus();
});

// ----------------------------------------------------------------------------
// 5. Démonstration « Une journée au cabinet ».
//    - un bouton par moment de la journée (rôle onglet, flèches du clavier) ;
//    - lecture automatique quand le bloc est visible : la durée est celle de
//      l'animation CSS du trait de progression (événement animationend) ;
//    - la lecture s'arrête dès que le visiteur choisit lui-même un moment,
//      et n'a jamais lieu si « réduire les animations » est activé ;
//    - « Agrandir cet écran » ouvre la capture entière dans la visionneuse.
// ----------------------------------------------------------------------------
for (const day of document.querySelectorAll('[data-day]')) {
  const tabs = [...day.querySelectorAll('[role="tab"]')];
  const slides = new Map([...day.querySelectorAll('[data-slide-id]')].map((s) => [s.dataset.slideId, s]));
  const panel = day.querySelector('[role="tabpanel"]');
  const toggle = day.querySelector('[data-day-toggle]');
  const zoom = day.querySelector('[data-day-zoom]');
  if (!tabs.length || !panel) continue;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = tabs[0];
  let auto = false;   // lecture automatique souhaitée ?
  let visible = false;        // bloc visible à l'écran ?

  // Les écrans inactifs sont masqués (attribut hidden) : leurs images ne sont pas téléchargées.
  for (const [id, slide] of slides) slide.hidden = id !== current.dataset.slide;

  const refresh = () => {
    day.classList.toggle('is-playing', auto && visible);
    if (toggle) {
      toggle.textContent = auto ? 'Mettre en pause' : 'Lire la démonstration';
      toggle.setAttribute('aria-pressed', String(auto));
    }
  };

  function show(tab, focus = false) {
    if (tab === current) return;
    const prev = slides.get(current.dataset.slide);
    const next = slides.get(tab.dataset.slide);
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', tab.id);
    if (next) {
      next.hidden = false;
      void next.offsetWidth;            // force le navigateur à appliquer l'état initial avant le fondu
      next.classList.add('is-active');
    }
    if (prev) {
      prev.classList.remove('is-active');
      setTimeout(() => { if (!prev.classList.contains('is-active')) prev.hidden = true; }, 450);
    }
    current = tab;
    if (focus) tab.focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => { auto = false; refresh(); show(tab); track(`demo:${tab.dataset.slide}`); });
    tab.addEventListener('keydown', (event) => {
      let target = index;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') target = (index + 1) % tabs.length;
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') target = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = tabs.length - 1;
      else return;
      event.preventDefault();
      auto = false; refresh(); show(tabs[target], true);
    });
  });

  // Fin du trait de progression → moment suivant (retour au début après le dernier).
  day.addEventListener('animationend', (event) => {
    if (event.animationName !== 'fill' || event.target !== current || !auto) return;
    show(tabs[(tabs.indexOf(current) + 1) % tabs.length]);
  });

  // Pause au survol et au focus clavier : on laisse le temps de lire.
  const hold = (on) => day.classList.toggle('is-paused', on);
  day.addEventListener('mouseenter', () => hold(true));
  day.addEventListener('mouseleave', () => hold(false));
  day.addEventListener('focusin', () => hold(true));
  day.addEventListener('focusout', () => hold(false));

  if (reduceMotion) { if (toggle) toggle.hidden = true; }
  else toggle?.addEventListener('click', () => { auto = !auto; refresh(); track(auto ? 'demo:play' : 'demo:pause'); });

  // Ouvre la capture entière de l’écran affiché.
  zoom?.addEventListener('click', () => {
    const shot = slides.get(current.dataset.slide)?.querySelector('[data-full]');
    if (!shot) return;
    auto = false; refresh();
    openLightbox(shot.dataset.full, shot.querySelector('img')?.alt, shot.dataset.kind, zoom);
  });

  // La lecture ne tourne que lorsque le bloc est réellement à l'écran.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); }, { threshold: 0.35 }).observe(day);
  } else { visible = true; }
  refresh();
}

// ----------------------------------------------------------------------------
// 6. Galerie à onglets (page MedicoSecrétaire). Chaque onglet porte, dans ses
//    attributs data-*, les adresses de son visuel : aucune adresse n'est
//    construite ici.
// ----------------------------------------------------------------------------
for (const gallery of document.querySelectorAll('[data-gallery]')) {
  const tabs = [...gallery.querySelectorAll('[role="tab"]')];
  const panel = gallery.querySelector('[role="tabpanel"]');
  if (!tabs.length || !panel) continue;
  const image = panel.querySelector('img');
  const avifSource = panel.querySelector('source[type="image/avif"]');
  const anchor = panel.querySelector('a[data-lightbox]');
  const title = panel.querySelector('[data-gallery-title]');
  const text = panel.querySelector('[data-gallery-text]');

  const choose = (tab, focus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', tab.id);
    const d = tab.dataset;
    if (avifSource) avifSource.srcset = d.avif;
    if (image) { image.srcset = d.srcset; image.src = d.src; image.alt = d.alt; }
    if (anchor) { anchor.href = d.full; anchor.dataset.kind = d.kind; anchor.setAttribute('aria-label', `Agrandir : ${d.alt}`); }
    if (title) title.textContent = d.title;
    if (text) text.textContent = d.text;
    if (focus) tab.focus();
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => choose(tab));
    tab.addEventListener('keydown', (event) => {
      let target = index;
      if (event.key === 'ArrowRight') target = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') target = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = tabs.length - 1;
      else return;
      event.preventDefault();
      choose(tabs[target], true);
    });
  });
}


// ----------------------------------------------------------------------------
// 7. Vidéo de démonstration : commandes natives du navigateur. On note seulement
//    le premier lancement et la fin de lecture (si la mesure d'usage est active).
// ----------------------------------------------------------------------------
for (const video of document.querySelectorAll('[data-video]')) {
  video.addEventListener('play', () => track('video:play'), { once: true });
  video.addEventListener('ended', () => track('video:ended'));
}

// ----------------------------------------------------------------------------
// 8. FAQ : une seule réponse ouverte par groupe. Les navigateurs récents le font
//    seuls grâce à l'attribut name des <details> ; ceci couvre les plus anciens.
// ----------------------------------------------------------------------------
for (const item of document.querySelectorAll('.faq details')) {
  item.addEventListener('toggle', () => {
    if (!item.open) return;
    for (const other of item.parentElement.querySelectorAll('details[open]')) {
      if (other !== item) other.open = false;
    }
  });
}

// Galerie de documents : défilement natif, commandes accessibles et aucun mouvement automatique.
for (const gallery of document.querySelectorAll('[data-doc-gallery]')) {
  const rail = gallery.querySelector('.doc-gallery__track');
  const cards = [...rail.querySelectorAll('.doc-card')];
  const controls = gallery.querySelector('.doc-gallery__controls');
  const dots = gallery.querySelector('.doc-gallery__dots');
  const prev = gallery.querySelector('[data-doc-prev]');
  const next = gallery.querySelector('[data-doc-next]');
  const status = gallery.querySelector('[data-doc-status]');
  const mobile = matchMedia('(max-width:700px)');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let current = 0;
  let targets = [];
  let queued = false;
  const measure = () => {
    const stride = mobile.matches ? 1 : 2;
    const max = rail.scrollWidth - rail.clientWidth;
    targets = cards.filter((_, i) => i % stride === 0).map(c => Math.max(0, Math.min(max, c.offsetLeft - cards[0].offsetLeft)));
    if (dots.children.length !== targets.length) dots.replaceChildren(...targets.map((_, i) => {
      const btn = document.createElement('button'); btn.type = 'button';
      btn.setAttribute('aria-label', `Afficher les documents ${i * stride + 1} à ${Math.min(cards.length, (i + 1) * stride)}`);
      btn.addEventListener('click', () => go(i)); return btn;
    }));
    sync();
  };
  const sync = () => {
    queued = false;
    current = targets.reduce((best, x, i) => Math.abs(x - rail.scrollLeft) < Math.abs(targets[best] - rail.scrollLeft) ? i : best, 0);
    prev.disabled = current === 0; next.disabled = current === targets.length - 1;
    [...dots.children].forEach((b, i) => { if (i === current) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    const stride = mobile.matches ? 1 : 2;
    const message = `Documents ${current * stride + 1} à ${Math.min(cards.length, (current + 1) * stride)} sur ${cards.length}`;
    if (status.textContent !== message) status.textContent = message;
  };
  const go = i => rail.scrollTo({left: targets[Math.max(0, Math.min(i, targets.length - 1))], behavior: reduced.matches ? 'instant' : 'smooth'});
  prev.addEventListener('click', () => go(current - 1)); next.addEventListener('click', () => go(current + 1));
  rail.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(sync); } }, {passive:true});
  rail.addEventListener('keydown', e => { if (e.target !== rail) return; if (['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) { e.preventDefault(); go(e.key === 'Home' ? 0 : e.key === 'End' ? targets.length - 1 : current + (e.key === 'ArrowRight' ? 1 : -1)); } });
  controls.hidden = false; dots.hidden = false;
  mobile.addEventListener?.('change', measure);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(measure).observe(rail);
  measure();
}
