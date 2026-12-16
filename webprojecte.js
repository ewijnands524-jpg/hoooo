/* PRODESIGN.CAT · Millora progressiva, sense dependències externes. */
'use strict';
(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const setIcon = (el, name) => $('use', el)?.setAttribute('href', `#i-${name}`);
  const format = n => String(n).padStart(2, '0');
  const reveal = el => { el.classList.add('revealed'); };
  const safeInit = (name, fn) => { try { fn(); } catch (error) { console.error(`PRODESIGN · ${name}`, error); } };

  /* Navegació: menú, progrés i secció actual amb un únic càlcul per fotograma. */
  safeInit('navegació', () => {
    const header = $('#header'), toggle = $('#menu-toggle'), nav = $('#navigation'), back = $('#back-top');
    const links = $$('a[href^="#"]', nav);
    const sections = links.map(a => [a, document.getElementById(a.hash.slice(1))]).filter(([, s]) => s);
    let pending = false;
    function menu(open, restore = false) {
      header.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Tancar menú' : 'Obrir menú');
      setIcon(toggle, open ? 'close' : 'menu');
      if (restore) toggle.focus();
    }
    toggle.addEventListener('click', () => menu(!header.classList.contains('menu-open')));
    links.forEach(a => a.addEventListener('click', () => { if (header.classList.contains('menu-open')) { menu(false); const target = document.getElementById(a.hash.slice(1)); target?.setAttribute('tabindex', '-1'); target?.focus({preventScroll:true}); } }));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && header.classList.contains('menu-open')) menu(false, true); });
    document.addEventListener('pointerdown', e => { if (!header.contains(e.target) && header.classList.contains('menu-open')) menu(false); });
    matchMedia('(max-width: 850px)').addEventListener('change', () => menu(false));
    function update() {
      pending = false;
      const y = window.scrollY, max = document.documentElement.scrollHeight - innerHeight;
      header.classList.toggle('scrolled', y > 24);
      $('.reading-progress', header).style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
      back.hidden = y < 550;
      let active = sections[0]?.[0];
      const line = Math.min(innerHeight * .35, 230);
      for (const [a, s] of sections) if (s.getBoundingClientRect().top <= line) active = a;
      for (const a of links) { if (a === active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }
    }
    function requestUpdate() { if (!pending) { pending = true; requestAnimationFrame(update); } }
    header.classList.add('enhanced'); toggle.hidden = false;
    addEventListener('scroll', requestUpdate, {passive:true}); addEventListener('resize', requestUpdate, {passive:true});
    document.addEventListener('toggle', requestUpdate, true); update();
  });

  /* Portada: carrusel manual i mode de vídeo local, carregat sota demanda. */
  safeInit('carrusel', () => {
    const hero = $('.hero'), imgs = $$('img.hero-img'), dots = $$('[data-slide]');
    const play = $('#slide-play'), video = $('#hero-video'), status = $('#carousel-status');
    const labels = ['Disseny conceptual','Disseny exterior','Prototipatge','Modelatge 3D'];
    let current = 0, mode = 'images', sequence = 0, videoSequence = 0, inView = true;
    function imageLabels() {
      $('#slide-number').textContent = format(current+1);
      $('#slide-total').textContent = ' / 04';
      $('#slide-label').textContent = labels[current];
      $('#slide-credit').textContent = 'Imatge generada amb IA';
      dots.forEach((dot,i) => dot.setAttribute('aria-pressed',String(i===current)));
    }
    function videoButton(active) {
      const label = active ? 'Aturar vídeo i tornar a les imatges' : 'Reproduir vídeo de portada';
      play.setAttribute('aria-pressed',String(active));
      play.setAttribute('aria-label',label); play.title = label;
      setIcon(play,active?'pause':'play');
    }
    function stopVideo(message = '') {
      ++videoSequence; mode = 'images'; video.pause();
      video.classList.remove('is-active'); hero.classList.remove('video-mode');
      videoButton(false); imageLabels();
      status.textContent = message || `Imatge ${current+1} de ${imgs.length}: ${labels[current]}`;
    }
    async function show(index) {
      if (mode !== 'images') stopVideo();
      const target = (index + imgs.length) % imgs.length, token = ++sequence, img = imgs[target];
      if (!img.getAttribute('src')) img.src = img.dataset.src;
      try { await img.decode(); } catch {
        if (!img.complete || !img.naturalWidth) {
          if (token === sequence) status.textContent = 'No s’ha pogut carregar la imatge.';
          return;
        }
      }
      if (token !== sequence || mode !== 'images') return;
      current = target; imgs.forEach((item,i)=>item.classList.toggle('is-active',i===current));
      imageLabels(); status.textContent = `Imatge ${current+1} de ${imgs.length}: ${labels[current]}`;
    }
    async function startVideo() {
      const token = ++videoSequence; ++sequence; mode = 'loading';
      videoButton(true); status.textContent = 'Carregant el vídeo de portada.';
      $('#slide-label').textContent = 'Carregant vídeo…';
      if (!video.getAttribute('src')) video.src = video.dataset.src;
      video.muted = true;
      try {
        video.currentTime = 0;
        await video.play();
        if (token !== videoSequence || mode !== 'loading') return;
        mode = 'video'; hero.classList.add('video-mode'); video.classList.add('is-active');
        $('#slide-number').textContent = '▶'; $('#slide-total').textContent = ' / VÍDEO';
        $('#slide-label').textContent = 'Portada cinematogràfica';
        $('#slide-credit').textContent = 'Muntatge de visuals generats amb IA';
        dots.forEach(dot=>dot.setAttribute('aria-pressed','false'));
        status.textContent = 'Vídeo de portada en reproducció, sense so.';
        syncVideo();
      } catch {
        if (token === videoSequence) stopVideo('No s’ha pogut reproduir el vídeo. Es mostren les imatges.');
      }
    }
    function syncVideo() {
      if (mode !== 'video') return;
      if (document.hidden || !inView) video.pause();
      else if (video.paused) {
        const token = videoSequence;
        video.play().catch(()=>{if(token===videoSequence)stopVideo('No s’ha pogut reprendre el vídeo.');});
      }
    }
    video.addEventListener('error',()=>{if(mode!=='images')stopVideo('Vídeo no disponible. Es mostren les imatges.');});
    $('#slide-prev').addEventListener('click',()=>show(current-1));
    $('#slide-next').addEventListener('click',()=>show(current+1));
    dots.forEach(dot=>dot.addEventListener('click',()=>show(Number(dot.dataset.slide))));
    play.addEventListener('click',()=>mode==='images'?startVideo():stopVideo());
    document.addEventListener('visibilitychange',syncVideo);
    motion.addEventListener('change',()=>{if(motion.matches && mode!=='images')stopVideo();});
    if ('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;syncVideo();},{threshold:.1}).observe(hero);
    let raf=0, x=0, y=0;
    const clear=()=>{hero.style.removeProperty('--parallax-x');hero.style.removeProperty('--parallax-y');};
    hero.addEventListener('pointermove',e=>{ if (mode!=='images' || !fine.matches || motion.matches || e.pointerType!=='mouse') return; const rect=hero.getBoundingClientRect();x=(e.clientX-rect.left-rect.width/2)/rect.width*15;y=(e.clientY-rect.top-rect.height/2)/rect.height*10;if(!raf)raf=requestAnimationFrame(()=>{raf=0;hero.style.setProperty('--parallax-x',`${x}px`);hero.style.setProperty('--parallax-y',`${y}px`);}); },{passive:true});
    hero.addEventListener('pointerleave',()=>{if(raf)cancelAnimationFrame(raf);raf=0;clear();}); motion.addEventListener('change',clear);
    $('#carousel-controls').hidden=false;
  });

  /* Animacions puntuals: mai no s'amaga el contingut si no hi ha observador. */
  safeInit('animacions', () => {
    if (!('IntersectionObserver' in window) || motion.matches) return;
    const observer = new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){reveal(entry.target);observer.unobserve(entry.target);}}),{threshold:.06});
    $$('.reveal').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight+30){el.classList.add('will-reveal');observer.observe(el);}});
    motion.addEventListener('change',()=>{if(motion.matches){observer.disconnect();$$('.will-reveal').forEach(reveal);}});
  });

  /* Serveis: els desplegables natius funcionen també sense JavaScript. */
  safeInit('serveis', () => {
    $$('[data-service]').forEach(a=>a.addEventListener('click',()=>{const select=$('#subject');select.value=a.dataset.service;select.dispatchEvent(new Event('change',{bubbles:true}));}));
  });

  /* Portafolis, filtres i galeria accessible amb dialog natiu. */
  safeInit('portafolis', () => {
    const cards=$$('.project'), filters=$$('[data-filter]'), modal=$('#project-modal'), light=$('#lightbox');
    const assetNames={concept:'Vehicle conceptual blau',design:'Perfil de vehicle platejat',prototype:'Vehicle esportiu de color coure',sketch:'Esbossos de disseny',wireframe:'Modelatge digital en pantalla',studio:'Model d’argila en un estudi conceptual',detail:'Detall posterior de carrosseria'};
    let activeCards=cards, cardIndex=0, imageIndex=0, gallery=[], opener=null;
    const compareRange=$('#compare-range');
    function updateComparison(){const value=compareRange.value;$('.compare-media').style.setProperty('--split',`${value}%`);$('#compare-value').textContent=`${value}%`;}
    compareRange.addEventListener('input',updateComparison);
    filters.forEach(btn=>btn.addEventListener('click',()=>{
      const filter=btn.dataset.filter;filters.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
      activeCards=cards.filter(c=>filter==='all'||c.dataset.category===filter);
      cards.forEach(c=>{const visible=activeCards.includes(c);c.hidden=!visible;if(visible){reveal(c);c.classList.remove('filter-in');if(!motion.matches){requestAnimationFrame(()=>c.classList.add('filter-in'));}}});
      $('#filter-count').textContent=`${format(activeCards.length)} ${activeCards.length===1?'referència':'referències'}`;
    }));
    $('#filters').hidden=false;
    if(typeof modal.showModal!=='function')return;
    function syncImage(){
      const name=gallery[imageIndex], src=`assets--${name}.webp`, alt=`Visual generat amb IA: ${assetNames[name]}`;
      $('#modal-image').src=src;$('#modal-image').alt=alt;$('#lightbox-image').src=src;$('#lightbox-image').alt=alt;
      const count=`${imageIndex+1} / ${gallery.length}`;$('#image-count').textContent=count;$('#light-count').textContent=count;
      $$('#thumbnails button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===imageIndex)));
      for(const id of ['image-prev','image-next','light-prev','light-next'])document.getElementById(id).disabled=gallery.length<2;
    }
    function changeImage(delta){imageIndex=(imageIndex+delta+gallery.length)%gallery.length;syncImage();}
    function renderCard(index){
      cardIndex=(index+activeCards.length)%activeCards.length;const card=activeCards[cardIndex];
      gallery=card.dataset.gallery.split(',').filter(n=>Object.hasOwn(assetNames,n));imageIndex=0;
      $('#modal-title').textContent=$('h3',card).textContent;$('#modal-category').textContent=$('.project-caption .eyebrow',card).textContent;$('#modal-text').textContent=$('.project-description',card).textContent;
      const thumbs=$('#thumbnails');thumbs.replaceChildren();gallery.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',`Mostra ${assetNames[name]}`);const img=document.createElement('img');img.src=`assets--${name}-thumb.webp`;img.alt='';img.width=140;img.height=80;b.append(img);b.addEventListener('click',()=>{imageIndex=i;syncImage();});thumbs.append(b);});
      $('#compare-base').src=`assets--${gallery[0]}.webp`;$('#compare-overlay').src=`assets--${gallery[0]}.webp`;$('#visual-comparison').open=false;compareRange.value='50';updateComparison();
      $('#project-count').textContent=`${cardIndex+1} / ${activeCards.length}`;
      $('#project-prev').disabled=activeCards.length<2;$('#project-next').disabled=activeCards.length<2;syncImage();
    }
    cards.forEach(card=>{const a=$('.project-link',card);a.setAttribute('aria-haspopup','dialog');a.addEventListener('click',e=>{e.preventDefault();opener=a;renderCard(activeCards.indexOf(card));modal.showModal();});card.addEventListener('click',e=>{if(!e.target.closest('a,button')&&!window.getSelection()?.toString())a.click();});});
    $('#project-prev').addEventListener('click',()=>renderCard(cardIndex-1));$('#project-next').addEventListener('click',()=>renderCard(cardIndex+1));
    for(const id of ['image-prev','light-prev'])document.getElementById(id).addEventListener('click',()=>changeImage(-1));
    for(const id of ['image-next','light-next'])document.getElementById(id).addEventListener('click',()=>changeImage(1));
    $('#expand-image').addEventListener('click',()=>light.showModal());
    for(const dialog of [modal,light]){
      $('[data-close]',dialog).addEventListener('click',()=>dialog.close());
      dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
      dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();changeImage(e.key==='ArrowLeft'?-1:1);}});
    }
    modal.addEventListener('close',()=>{if(light.open)light.close();opener?.focus({preventScroll:true});});
    light.addEventListener('close',()=>{if(modal.open)$('#expand-image').focus({preventScroll:true});});
    $('#modal-contact').addEventListener('click',()=>{modal.close();requestAnimationFrame(()=>{$('#contacte').setAttribute('tabindex','-1');$('#contacte').focus({preventScroll:true});});});
  });

  /* Metodologia: selecció explícita, indicador i activació visual en desplaçar-se. */
  safeInit('procés',()=>{
    const stages=$$('.stage'), names=['IDEA','DISSENY','MODELATGE','PROTOTIP'];
    function update(stage){const i=Number(stage.dataset.stage);$('#stage-image').src=`assets--${stage.dataset.image}.webp`;$('#stage-image').alt=`Imatge generada de l’etapa: ${names[i].toLowerCase()}`;$('#stage-caption').textContent=`${format(i+1)} / ${names[i]}`;$('#stage-progress').style.width=`${(i+1)*25}%`;}
    stages.forEach(stage=>stage.addEventListener('toggle',()=>{if(stage.open){stages.forEach(other=>{if(other!==stage)other.open=false;});update(stage);} }));
    if('IntersectionObserver' in window){const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('stage-seen');obs.unobserve(e.target);}}),{threshold:.35});stages.forEach(s=>obs.observe(s));}
  });

  /* Contacte: les dades no surten del dispositiu fins a l'activació explícita. */
  safeInit('contacte',()=>{
    const form=$('#contact-form'), fields=['name','email','subject','message'].map(id=>document.getElementById(id)), submit=$('#form-submit'), label=$('#submit-label'), feedback=$('#form-feedback'), message=$('#message');
    const enabled=form.dataset.enabled==='true' && ['http:','https:'].includes(location.protocol);
    const touched=new Set();let busy=false;
    const subjects=new Set([...$('#subject').options].map(o=>o.value).filter(Boolean));
    function errorFor(f){const v=f.value.trim();switch(f.id){case'name':return v.length<2||v.length>100?'Introdueix un nom de 2 a 100 caràcters.':'';case'email':return !v||v.length>254||f.validity.typeMismatch||!/^\S+@\S+\.\S+$/.test(v)?'Introdueix un correu electrònic vàlid.':'';case'subject':return !subjects.has(v)?'Selecciona un tipus de projecte.':'';case'message':return v.length<10||v.length>2000?'Escriu entre 10 i 2000 caràcters.':'';default:return'';}}
    function validate(f){const error=errorFor(f);$(`#${f.id}-error`).textContent=error;if(error)f.setAttribute('aria-invalid','true');else f.removeAttribute('aria-invalid');return !error;}
    function count(){$('#char-count').textContent=`${message.value.length} / 2000`;}
    function report(text,type=''){feedback.textContent=text;feedback.className=type;}
    fields.forEach(f=>{f.addEventListener('blur',()=>{touched.add(f);validate(f);});for(const event of ['input','change'])f.addEventListener(event,()=>{if(touched.has(f)||f.value)validate(f);if(f===message)count();if(!busy)report('');});});
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(busy)return;
      fields.forEach(f=>touched.add(f));const invalid=fields.filter(f=>!validate(f));
      if(invalid.length){report('Revisa els camps indicats abans de continuar.','error');invalid[0].focus();return;}
      if(!enabled){report('Dades vàlides. El formulari encara no està connectat: no s’ha enviat res i el contingut es conserva.');return;}
      if($('#website').value){report('No s’ha pogut tramitar la consulta.','error');return;}
      busy=true;submit.disabled=true;submit.classList.add('is-loading');label.textContent='Enviant…';form.setAttribute('aria-busy','true');report('Enviant consulta…');
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
      try{
        const endpoint=new URL(form.getAttribute('action'),location.href);if(endpoint.origin!==location.origin)throw new Error('Servidor no autoritzat');
        const data=new FormData(form);fields.forEach(f=>data.set(f.name,f.value.trim()));
        const response=await fetch(endpoint,{method:'POST',body:data,headers:{Accept:'application/json'},credentials:'same-origin',signal:controller.signal,redirect:'error'});
        const result=await response.json();if(!response.ok||result.ok!==true)throw new Error('El servidor no ha confirmat la recepció');
        form.reset();touched.clear();fields.forEach(f=>{f.removeAttribute('aria-invalid');$(`#${f.id}-error`).textContent='';});count();report('El servidor ha acceptat la consulta per tramitar-la.','success');
      }catch{report('No s’ha pogut confirmar l’enviament. Les dades es conserven. Comprova la connexió abans de tornar-ho a provar.','error');}
      finally{clearTimeout(timeout);busy=false;submit.disabled=false;submit.classList.remove('is-loading');label.textContent='Enviar consulta';form.removeAttribute('aria-busy');}
    });
    if(enabled){label.textContent='Enviar consulta';$('#form-notice').textContent='Les dades s’envien al servidor configurat. Consulta la informació de privacitat.';$('.contact-notice strong').textContent='Enviament disponible';}
    form.noValidate=true;submit.disabled=false;count();
  });
  safeInit('informació legal',()=>{
    $$('a[href="#privacitat"],a[href="#galetes"],a[href="#avis-legal"]').forEach(a=>a.addEventListener('click',()=>{const d=document.getElementById(a.hash.slice(1));if(d)d.open=true;}));
    if(['#privacitat','#galetes','#avis-legal'].includes(location.hash))document.getElementById(location.hash.slice(1)).open=true;
    $('#current-year').textContent=new Date().getFullYear();
  });
})();
