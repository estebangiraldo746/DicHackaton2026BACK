// IPS Activa, funciones del sitio
(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const $ = id => document.getElementById(id);

  // 1. Inicio, parte principal
  const intro = document.querySelector('.intro');
  const why = document.querySelector('.intro-why');

  function updateIntro() {
    if (!intro || reduce) return;
    const rect = intro.getBoundingClientRect();
    const total = rect.height - window.innerHeight;
    const p = clamp(-rect.top / total);
    const heroO = clamp(1 - p / 0.32);
    const whyO = clamp((p - 0.3) / 0.3);
    intro.style.setProperty('--p', p.toFixed(3));
    intro.style.setProperty('--heroO', heroO.toFixed(3));
    intro.style.setProperty('--heroY', (-p * 180).toFixed(1) + 'px');
    intro.style.setProperty('--veil', (0.9 + p * 0.1).toFixed(3));
    intro.style.setProperty('--whyO', whyO.toFixed(3));
    intro.style.setProperty('--whyY', ((1 - whyO) * 40).toFixed(1) + 'px');
    why.classList.toggle('on', whyO > 0.55);
  }

  const hint = document.querySelector('.scroll-hint');
  if (hint && intro && !reduce) {
    hint.addEventListener('click', e => {
      e.preventDefault();
      const rect = intro.getBoundingClientRect();
      const top = window.scrollY + rect.top + (rect.height - window.innerHeight) * 0.72;
      window.scrollTo({ top, behavior: 'smooth' });
      const title = $('why-title');
      if (title) setTimeout(() => title.focus({ preventScroll: true }), 700);
    });
  }

  // 2. Aparicion al bajar
  const reveals = document.querySelectorAll('.reveal');
  if (reduce || !('IntersectionObserver' in window)) {
    reveals.forEach(el => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(el => io.observe(el));
  }

  // 3. Sedes, mapa y mensaje
  if (document.getElementById('panel-sede')) {
  const SEDES = {
      yumbo: {
        name: 'Sede Yumbo',
        dir: 'Calle 10 #5-41, Barrio Bolívar',
        hor: 'Lunes a viernes<br>7:00 a. m. – 12:00 m.<br>2:00 p. m. – 5:00 p. m.<br><span class="closed">Sábados y domingos: cerrado</span>',
        telText: '310 535 38 72', tel: '+573105353872', wa: '573105353872',
        maps: 'https://maps.app.goo.gl/pueHTTudGsAsmZ217',
        embed: 'https://maps.google.com/maps?q=IPS%20ACTIVA%20ATENCION%20INTEGRAL%20S.A.S&t=m&z=16&output=embed&iwloc=near'
      },
      cali: {
        name: 'Sede Cali',
        dir: 'Avenida 3A #24-69',
        hor: 'Consulta el horario por WhatsApp',
        telText: '317 439 44 24', tel: '+573174394424', wa: '573174394424',
        maps: 'https://www.google.com/maps/search/?api=1&query=Avenida+3A+%2324-69+Cali',
        embed: 'https://maps.google.com/maps?q=Avenida%203A%20%2324-69%2C%20Cali%2C%20Valle%20del%20Cauca&t=m&z=16&output=embed'
      }
    };
    let current = 'yumbo';
    const tabs = [...document.querySelectorAll('[role="tab"]')];
    const panel = $('panel-sede');

    function selectSede(key, focus) {
      current = key;
      const s = SEDES[key];
      tabs.forEach(t => {
        const on = t.dataset.sede === key;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on) { panel.setAttribute('aria-labelledby', t.id); if (focus) t.focus(); }
      });
      $('sede-name').textContent = s.name;
      $('sede-dir').textContent = s.dir;
      $('sede-hor').innerHTML = s.hor;
      $('sede-tel').textContent = s.telText;
      $('sede-tel').href = 'tel:' + s.tel;
      $('sede-maps').href = s.maps;
      $('sede-hint').textContent = s.name.replace('Sede', 'sede');
      const map = $('map');
      map.src = s.embed;
      map.title = 'Mapa de la ' + s.name.replace('Sede', 'sede') + ' de IPS Activa';
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => selectSede(t.dataset.sede));
      t.addEventListener('keydown', e => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        selectSede(next.dataset.sede, true);
      });
    });

    const form = $('mensaje');
    const status = form.querySelector('.form-status');
    const fields = [$('m-nombre'), $('m-texto')];
    function showError(f, bad) {
      const err = $(f.id + '-err');
      f.setAttribute('aria-invalid', String(bad));
      err.hidden = !bad;
      if (bad) f.setAttribute('aria-describedby', err.id); else f.removeAttribute('aria-describedby');
    }
    // Quitar el error al escribir
    fields.forEach(f => f.addEventListener('input', () => { if (f.value.trim()) showError(f, false); }));
    const API_URL = "https://dichackaton2026back.onrender.com";

    form.addEventListener('submit', async e => {
      e.preventDefault();
      status.textContent = '';
      let first = null;
      fields.forEach(f => {
        const bad = !f.value.trim();
        showError(f, bad);
        if (bad && !first) first = f;
      });
      if (first) { first.focus(); return; }

      const [nombre, texto] = fields;
      const params = new URLSearchParams(window.location.search);
      const origenCanal = params.get('origen') || 'web_directa';

      // 1. Guardar en Supabase a través de FastAPI (Render)
      try {
        await fetch(`${API_URL}/api/contactos`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nombre: nombre.value.trim(),
            sede: SEDES[current].name,
            mensaje: texto.value.trim(),
            origen: origenCanal
          })
        });
      } catch (err) {
        console.warn("No se pudo guardar en BD, continuando hacia WhatsApp...");
      }

      // 2. Abrir WhatsApp con el mensaje preparado
      const url = `https://wa.me/${SEDES[current].wa}?text=${encodeURIComponent(`Hola, soy ${nombre.value.trim()}. ${texto.value.trim()}`)}`;
      const win = window.open(url, '_blank');
      if (win) {
        win.opener = null;
        status.textContent = `Registro guardado. Abrimos WhatsApp con tu mensaje para la ${SEDES[current].name.replace('Sede', 'sede')} (recuerda presionar Enviar en WhatsApp).`;
      } else {
        status.innerHTML = 'Tu navegador bloqueó la ventana. <a target="_blank" rel="noopener">Abre WhatsApp aquí</a>.';
        status.querySelector('a').href = url;
      }
    });

  }

  // 4. Boton de WhatsApp
  const wa = document.querySelector('.wa-float');
  document.addEventListener('click', e => { if (wa.open && !wa.contains(e.target)) wa.open = false; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && wa.open) { wa.open = false; wa.querySelector('summary').focus(); } });
  const compactWa = () => wa.classList.toggle('compact', window.scrollY > 120);


  // 6. Al hacer scroll
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { updateIntro(); compactWa(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', updateIntro);
  updateIntro();
})();
