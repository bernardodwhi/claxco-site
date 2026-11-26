// clax. — interações da prévia. Sem rede, sem armazenamento, sem dependências.
import { initMotion } from './motion.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function setupMotion() {
  try {
    window.claxMotion = initMotion();
  } catch (error) {
    window.claxMotion = { setPaused() {}, refresh() {}, destroy() {} };
    document.body.classList.remove('canvas-ready');
  }
  const toggle = $('#motion-toggle');
  const hero = $('#hero');
  if (!toggle) return;
  toggle.addEventListener('click', () => {
    const paused = toggle.getAttribute('aria-pressed') !== 'true';
    const top = hero ? hero.getBoundingClientRect().top + scrollY : 0;
    const insideHero = hero && scrollY > top && scrollY < top + hero.offsetHeight;
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.textContent = paused ? 'Retomar movimento' : 'Pausar movimento';
    window.claxMotion.setPaused(paused);
    // Ao pausar, a altura de pin some; mantém o herói à vista em vez de saltar conteúdo.
    if (insideHero && paused) window.scrollTo({ top, behavior: 'auto' });
  });
}

function setupMenu() {
  const button = $('#menu-toggle');
  const nav = $('#site-nav');
  if (!button || !nav) return;
  const mobile = matchMedia('(max-width: 859px)');
  const label = $('.menu-toggle-text', button);
  const setOpen = (open, returnFocus = false) => {
    button.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    if (label) label.textContent = open ? 'Fechar' : 'Menu';
    if (open) $('a', nav)?.focus();
    else if (returnFocus) button.focus();
  };
  button.addEventListener('click', () => setOpen(button.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', event => {
    if (event.target.closest('a') && mobile.matches) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') setOpen(false, true);
  });
  document.addEventListener('click', event => {
    if (button.getAttribute('aria-expanded') !== 'true') return;
    if (!nav.contains(event.target) && !button.contains(event.target)) setOpen(false);
  });
  mobile.addEventListener('change', () => { if (!mobile.matches) setOpen(false); });
}

function setupTabs() {
  const body = $('#services');
  const list = $('[role="tablist"]', body || document);
  if (!body || !list) return;
  const tabs = $$('[role="tab"]', list);
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const wide = matchMedia('(min-width: 860px)');
  let current = 0;

  function select(index, focus = false) {
    current = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      const on = i === current;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (panels[i]) {
        const wasHidden = panels[i].hidden;
        panels[i].hidden = !on;
        if (on && wasHidden) {
          panels[i].classList.remove('is-entering');
          void panels[i].offsetWidth;
          panels[i].classList.add('is-entering');
        }
      }
    });
    if (focus) tabs[current].focus();
  }

  function mode() {
    if (wide.matches) {
      body.classList.add('is-tabs');
      list.hidden = false;
      panels.forEach((panel, i) => {
        if (!panel) return;
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', tabs[i].id);
        panel.tabIndex = 0;
      });
      select(current);
    } else {
      // Mobile: ofertas empilhadas, todas visíveis, sem semântica de abas.
      body.classList.remove('is-tabs');
      list.hidden = true;
      panels.forEach(panel => {
        if (!panel) return;
        panel.hidden = false;
        panel.removeAttribute('role');
        panel.removeAttribute('tabindex');
        const heading = $('.panel-title', panel);
        if (heading) panel.setAttribute('aria-labelledby', heading.id);
      });
    }
    window.claxMotion?.refresh?.();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      const keys = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (event.key in keys) { event.preventDefault(); select(current + keys[event.key], true); }
      else if (event.key === 'Home') { event.preventDefault(); select(0, true); }
      else if (event.key === 'End') { event.preventDefault(); select(tabs.length - 1, true); }
    });
  });
  wide.addEventListener('change', mode);
  mode();
}

const fmt = (value, digits = 0) => value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

function setupCalculator() {
  const people = $('#calc-people'), hours = $('#calc-hours'), share = $('#calc-share');
  if (!people || !hours || !share) return;
  const out = {
    people: $('#calc-people-out'), hours: $('#calc-hours-out'), share: $('#calc-share-out'),
    result: $('#calc-result'), formula: $('#calc-formula-live'), live: $('#calc-live')
  };
  let liveTimer = 0;
  function update() {
    const p = Number(people.value), h = Number(hours.value), s = Number(share.value);
    const total = Math.round(p * h * 4.33 * (s / 100));
    out.people.textContent = fmt(p);
    out.hours.textContent = `${fmt(h)} h`;
    out.share.textContent = `${fmt(s)}%`;
    out.result.textContent = `≈ ${fmt(total)}`;
    out.formula.textContent = `${fmt(p)} × ${fmt(h)} × 4,33 × ${fmt(s)}% ≈ ${fmt(total)} h/mês`;
    people.setAttribute('aria-valuetext', `${fmt(p)} ${p === 1 ? 'pessoa' : 'pessoas'}`);
    hours.setAttribute('aria-valuetext', `${fmt(h)} ${h === 1 ? 'hora' : 'horas'} por semana`);
    share.setAttribute('aria-valuetext', `${fmt(s)} por cento`);
    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => {
      out.live.textContent = `Cenário: cerca de ${fmt(total)} horas por mês de potencial liberado.`;
    }, 600);
  }
  [people, hours, share].forEach(input => input.addEventListener('input', update));
  $('#calc-form')?.addEventListener('submit', event => event.preventDefault());
  update();
}

function setupBriefing() {
  const form = $('#brief-form');
  if (!form) return;
  const generate = $('#brief-generate');
  const output = $('#brief-output');
  const summary = $('#brief-summary');
  const status = $('#brief-status');
  const copyBtn = $('#brief-copy');
  const downloadBtn = $('#brief-download');
  const fields = {
    task: $('#brief-task'), company: $('#brief-company'), name: $('#brief-name'),
    systems: $('#brief-systems'), frequency: $('#brief-frequency')
  };
  const rules = [
    { el: fields.task, error: $('#brief-task-error'), ok: v => v.trim().length >= 10 },
    { el: fields.systems, error: $('#brief-systems-error'), ok: v => v.trim().length >= 2 },
    { el: fields.frequency, error: $('#brief-frequency-error'), ok: v => v !== '' }
  ];
  generate.type = 'submit';

  const say = message => { status.textContent = ''; requestAnimationFrame(() => { status.textContent = message; }); };

  function check(rule) {
    const valid = rule.ok(rule.el.value);
    rule.el.setAttribute('aria-invalid', String(!valid));
    rule.error.hidden = valid;
    return valid;
  }
  rules.forEach(rule => {
    const event = rule.el.tagName === 'SELECT' ? 'change' : 'input';
    rule.el.addEventListener(event, () => { if (rule.el.getAttribute('aria-invalid') === 'true') check(rule); });
    rule.el.addEventListener('blur', () => { if (rule.el.value) check(rule); });
  });

  function buildText() {
    const now = new Date();
    const date = now.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const clean = v => v.trim().replace(/\s+\n/g, '\n');
    return [
      'Briefing de fluxo — clax.',
      `Preparado em ${date}, no navegador. Não enviado.`,
      '',
      `Tarefa que mais se repete: ${clean(fields.task.value)}`,
      `Sistemas envolvidos: ${clean(fields.systems.value)}`,
      `Frequência: ${fields.frequency.value}`,
      `Empresa: ${clean(fields.company.value) || 'não informada'}`,
      `Nome: ${clean(fields.name.value) || 'não informado'}`,
      '',
      'Próximo passo sugerido: levar este resumo à primeira conversa para mapear o fluxo.'
    ].join('\n');
  }

  $('#brief-generate').addEventListener('click', () => form.requestSubmit());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const results = rules.map(check);
    const firstInvalid = rules.find((rule, i) => !results[i]);
    if (firstInvalid) {
      firstInvalid.el.focus();
      say('Revise os campos indicados para gerar o resumo.');
      return;
    }
    summary.value = buildText();
    output.hidden = false;
    say('Resumo gerado no seu navegador. Nada foi enviado.');
    summary.focus();
  });

  form.addEventListener('input', event => {
    if (!output.hidden && event.target !== summary) {
      output.hidden = true;
      summary.value = '';
      say('Os campos mudaram. Gere o resumo de novo para atualizar.');
    }
  });

  function legacyCopy() {
    summary.focus();
    summary.select();
    summary.setSelectionRange(0, summary.value.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    return ok;
  }

  copyBtn.addEventListener('click', async () => {
    if (!summary.value) return;
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      try { await navigator.clipboard.writeText(summary.value); ok = true; } catch (_) { ok = false; }
    }
    if (!ok) ok = legacyCopy();
    if (ok) say('Resumo copiado para a área de transferência.');
    else {
      summary.focus(); summary.select();
      say('Não foi possível copiar automaticamente. O texto está selecionado: copie com o teclado ou pelo menu.');
    }
  });

  downloadBtn.addEventListener('click', () => {
    if (!summary.value) return;
    try {
      const blob = new Blob([summary.value + '\n'], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `briefing-clax-${stamp}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      say('Download do arquivo .txt iniciado. Se o navegador bloquear, use “Copiar resumo”.');
    } catch (_) {
      say('Este navegador não permitiu o download. Use “Copiar resumo”.');
    }
  });
}

function setupPrivacy() {
  const open = $('#privacy-open');
  const dialog = $('#privacy-dialog');
  if (!open || !dialog) return;
  if (typeof dialog.showModal !== 'function') {
    // Sem suporte a <dialog>: mostra o texto inline abaixo do rodapé.
    open.addEventListener('click', () => { dialog.setAttribute('open', ''); dialog.scrollIntoView(); });
    return;
  }
  open.addEventListener('click', () => dialog.showModal());
  dialog.addEventListener('close', () => open.focus());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
}

function setupServicesMotion() {
  const group=$('.lanes-legend'), cards=$$('.legend-item',group), belt=$('.position-belt');
  const copy=$('#belt-copy'), track=$('.belt-track',belt);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const fixed=()=>reduced.matches || document.body.classList.contains('motion-paused');
  const duplicate=copy.cloneNode(true);duplicate.removeAttribute('id');duplicate.setAttribute('aria-hidden','true');track.append(duplicate);
  let frame=0, visible=true;
  function paint(){
    frame=0;
    const r=group.getBoundingClientRect(), h=innerHeight, mobile=innerWidth<768;
    const begin=mobile?h*.44:h*.74, end=mobile?h*.44-r.height+cards[2].offsetHeight:h*.23;
    const step=fixed()?2:Math.min(2,Math.max(0,2*(begin-r.top)/(begin-end)));
    cards.forEach((card,i)=>{
      const dist=step-i;
      card.style.setProperty('--lit',Math.max(0,1-Math.abs(dist)).toFixed(3));
      card.style.setProperty('--beam',`${Math.max(8,Math.min(92,50+dist*46))}%`);
    });
  }
  function requestPaint(){if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(paint);}
  function sync(){
    const staticMode=fixed();
    belt.classList.toggle('is-belt',!staticMode);
    if(!staticMode)track.style.setProperty('--lap',`${copy.offsetWidth/72}s`);
    requestPaint();
  }
  reduced.addEventListener('change',sync);new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  if ('IntersectionObserver' in window){
    new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)requestPaint();},{rootMargin:'100px'}).observe(group);
    new IntersectionObserver(([e])=>belt.classList.toggle('belt-offscreen',!e.isIntersecting)).observe(belt);
  }
  addEventListener('scroll',requestPaint,{passive:true});addEventListener('resize',sync,{passive:true});
  document.addEventListener('visibilitychange',requestPaint);document.fonts.ready.then(sync);sync();
}

function init() {
  setupMotion();
  setupMenu();
  setupTabs();
  setupCalculator();
  setupBriefing();
  setupPrivacy();
  setupServicesMotion();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
