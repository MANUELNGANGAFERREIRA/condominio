/* ============================================================================
   app.js
   ----------------------------------------------------------------------------
   Ponto de entrada do mockup. Cuida de:
     - navegação entre "telas" (seções do index.html que trocam de
       visibilidade via classe .active — nada de reload de página)
     - landing page pública
     - login (com seletor "Entrar como" para não precisar simular auth real)
     - cadastro público (Síndico / Morador)
     - montagem da sidebar de cada perfil (Admin / Síndico / Morador) a
       partir de MENUS (data.js) e das telas de CRUD genéricas (render.js)
   ============================================================================ */

const APP_STATE = {
  role: null, // 'admin' | 'sindico' | 'morador'
};

/* ---------------------------------------------------------------------------
   Navegação entre telas de topo (landing, login, cadastro, app)
   --------------------------------------------------------------------------- */
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
  const target = document.getElementById(screenId);
  if (target) target.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}

/* ---------------------------------------------------------------------------
   LOGIN
   Cada papel (síndico / morador / admin) tem a sua própria tela e o seu
   próprio formulário — nenhum seletor de papel dentro do formulário, o
   papel já vem fixo pela tela onde a pessoa entrou.
   --------------------------------------------------------------------------- */
function initLogin() {
  // Tela de escolha "Entrar como…" — os dois cartões grandes funcionam
  // exatamente como os da escolha de cadastro (clicáveis + teclado).
  const sindicoCard = document.getElementById('btn-login-sindico');
  const moradorCard = document.getElementById('btn-login-morador');
  if (sindicoCard) sindicoCard.addEventListener('click', () => showScreen('screen-login-sindico'));
  if (moradorCard) moradorCard.addEventListener('click', () => showScreen('screen-login-morador'));
  [sindicoCard, moradorCard].forEach(card => {
    if (!card) return;
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
    });
  });

  // Cada formulário entra diretamente no papel correspondente à sua tela.
  const loginForms = [
    { id: 'login-form-sindico', role: 'sindico' },
    { id: 'login-form-morador', role: 'morador' },
    { id: 'login-form-porteiro', role: 'porteiro' },
    { id: 'login-form-admin', role: 'admin' },
  ];
  loginForms.forEach(({ id, role }) => {
    const form = document.getElementById(id);
    if (!form) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      // ------------------------------------------------------------------
      // Endpoint real: POST /auth/login  { email, senha }
      // (aqui não fazemos nenhuma verificação real, é só um mockup visual)
      // ------------------------------------------------------------------
      goToApp(role);
    });
  });
}

/* ---------------------------------------------------------------------------
   CADASTRO
   --------------------------------------------------------------------------- */
function initCadastro() {
  const sindicoCard = document.getElementById('btn-cadastro-sindico');
  const moradorCard = document.getElementById('btn-cadastro-morador');
  sindicoCard.addEventListener('click', () => showScreen('screen-cadastro-sindico'));
  moradorCard.addEventListener('click', () => showScreen('screen-cadastro-morador'));
  // Os cartões usam role="button" (não são <button> nativos), então garantimos
  // que também respondem a Enter/Espaço para quem navega pelo teclado.
  [sindicoCard, moradorCard].forEach(card => {
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
    });
  });

  initCadastroSindicoWizard();

  const condoSelect = document.getElementById('cm-condominio');
  if (condoSelect) {
    (DB.condominios || []).filter(condo => condo.visibilidade !== 'Inativo').forEach(condo => {
      const option = document.createElement('option');
      option.value = condo.id;
      option.textContent = condo.nome;
      condoSelect.appendChild(option);
    });
  }

  document.getElementById('form-cadastro-morador').addEventListener('submit', e => {
    e.preventDefault();
    // ------------------------------------------------------------------
    // Endpoint real: POST /morador-publico
    // (o morador indica o condomínio; o síndico vincula a unidade depois)
    // ------------------------------------------------------------------
    alert('Cadastro recebido. Assim que o síndico vincular a sua unidade, ela aparecerá na sua área.');
    e.target.reset();
    showScreen('screen-login-morador');
  });
}

/* ---------------------------------------------------------------------------
   ASSISTENTE DE CADASTRO DO SÍNDICO — dados → plano → pagamento → confirmação.
   Tudo simulado no cliente (sem chamadas reais), mas já organizado nos passos
   e nos pontos exatos onde entra a integração com o backend/gateway de
   pagamento — ver comentários "Endpoint real" abaixo.
   --------------------------------------------------------------------------- */
function initCadastroSindicoWizard() {
  const wizard = document.getElementById('screen-cadastro-sindico');
  if (!wizard) return;
  const panels = wizard.querySelectorAll('.signup-panel');
  const steps = wizard.querySelectorAll('.signup-step');
  let selectedPlan = { name: 'Profissional', price: '35.000 Kz/mês' };
  let selectedPaymentMethod = 'express';

  const PAYMENT_METHODS = {
    express: {
      label: 'Multicaixa Express',
      provider: 'Pagamento online',
      success: 'Pedido Multicaixa Express criado. Em produção, a confirmação do pagamento será atualizada automaticamente.'
    },
    reference: {
      label: 'Referência Multicaixa',
      provider: 'Pagamento por referência',
      success: 'Referência de pagamento registada. Em produção, a confirmação será atualizada automaticamente.'
    },
    transfer: {
      label: 'Transferência bancária',
      provider: 'Validação manual CONVIVA',
      success: 'Comprovativo enviado para validação. O acesso será liberado após a confirmação da transferência.'
    }
  };

  function goToPanel(panelId) {
    panels.forEach(p => p.classList.toggle('active', p.dataset.panel === String(panelId)));
    const stepNum = panelId === 'processing' ? 3 : Number(panelId);
    steps.forEach(s => {
      const n = Number(s.dataset.step);
      s.classList.toggle('done', n < stepNum);
      s.classList.toggle('active', n === stepNum);
    });
  }

  function updatePaymentMethod() {
    wizard.querySelectorAll('.payment-method-option').forEach(option => {
      const active = option.dataset.paymentMethod === selectedPaymentMethod;
      option.classList.toggle('is-selected', active);
    });
    wizard.querySelectorAll('[data-payment-detail]').forEach(detail => {
      detail.classList.toggle('is-visible', detail.dataset.paymentDetail === selectedPaymentMethod);
    });

    const amount = selectedPlan.price.replace('/mês', '').trim();
    const amountEl = document.getElementById('signup-reference-amount');
    if (amountEl) amountEl.textContent = amount;
    const subtotalEl = document.getElementById('summary-plan-subtotal');
    if (subtotalEl) subtotalEl.textContent = amount;
  }

  // -------- Passo 1 → 2 (dados do condomínio) --------
  document.getElementById('form-cadastro-sindico').addEventListener('submit', e => {
    e.preventDefault();
    // Backend real: POST /condominio (cria o condomínio + o login do síndico)
    if (!e.target.checkValidity()) { e.target.reportValidity(); return; }
    goToPanel(2);
  });

  // -------- Passo 2 → 3 (escolha de plano) --------
  document.getElementById('btn-plano-voltar').addEventListener('click', () => goToPanel(1));
  document.getElementById('btn-plano-continuar').addEventListener('click', () => {
    const chosen = wizard.querySelector('input[name="signup-plan"]:checked');
    if (!chosen) { showToast('Selecione um plano para continuar.'); return; }
    const option = chosen.closest('.signup-plan-option');
    selectedPlan = { name: chosen.value, price: option.dataset.planPrice };
    document.getElementById('summary-plan-name').textContent = selectedPlan.name;
    document.getElementById('summary-plan-price').textContent = selectedPlan.price;
    const subtotalEl = document.getElementById('summary-plan-subtotal');
    if (subtotalEl) subtotalEl.textContent = selectedPlan.price.replace('/mês', '').trim();
    updatePaymentMethod();
    goToPanel(3);
  });

  // -------- Passo 3 — seleção do método de pagamento --------
  wizard.querySelectorAll('input[name="signup-payment-method"]').forEach(input => {
    input.addEventListener('change', () => {
      selectedPaymentMethod = input.value;
      updatePaymentMethod();
    });
  });

  document.getElementById('btn-pagamento-voltar').addEventListener('click', () => goToPanel(2));

  document.getElementById('form-pagamento').addEventListener('submit', e => {
    e.preventDefault();
    const receipt = document.getElementById('pg-comprovativo');

    if (selectedPaymentMethod === 'transfer' && receipt && !receipt.files.length) {
      receipt.setCustomValidity('Carregue o comprovativo da transferência para continuar.');
      receipt.reportValidity();
      receipt.setCustomValidity('');
      return;
    }

    goToPanel('processing');
    setTimeout(() => {
      const method = PAYMENT_METHODS[selectedPaymentMethod];
      document.getElementById('success-plan-name').textContent = selectedPlan.name;
      document.getElementById('success-plan-price').textContent = `${method.label} · ${selectedPlan.price}`;
      const successText = wizard.querySelector('[data-payment-success]');
      if (successText) successText.textContent = method.success;
      goToPanel(4);
    }, 1200);
  });

  // -------- Passo 4 (confirmação) → login --------
  document.getElementById('btn-signup-finalizar').addEventListener('click', () => {
    // Backend real: após confirmação do pagamento, criar sessão e iniciar login.
    document.getElementById('form-cadastro-sindico').reset();
    document.getElementById('form-pagamento').reset();
    const expressRadio = wizard.querySelector('input[name="signup-payment-method"][value="express"]');
    if (expressRadio) expressRadio.checked = true;
    selectedPaymentMethod = 'express';
    updatePaymentMethod();
    goToPanel(1);
    showScreen('screen-login-sindico');
  });

  updatePaymentMethod();

  bindPaymentFilePicker(document.getElementById('pg-comprovativo'));
}

function bindPaymentFilePicker(input) {
  if (!input) return;
  const card = input.closest('.payment-upload');
  if (!card) return;
  const help = card.querySelector('.payment-upload-help');
  const filename = card.querySelector('.payment-upload-filename');
  const action = card.querySelector('.payment-upload-action');
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (file) {
      if (filename) {
        filename.textContent = file.name;
        filename.hidden = false;
      } else if (help) {
        help.textContent = file.name;
      }
      if (action) action.textContent = 'Substituir';
      card.classList.add('has-file');
    } else {
      if (filename) {
        filename.textContent = '';
        filename.hidden = true;
      } else if (help) {
        help.textContent = help.dataset.defaultText || help.textContent;
      }
      if (action) action.textContent = 'Escolher ficheiro';
      card.classList.remove('has-file');
    }
  });
  if (help && !help.dataset.defaultText) help.dataset.defaultText = help.textContent;
  input.addEventListener('change', () => {
    const file=input.files&&input.files[0];
    if(!file)return;
    const validType=file.type==='application/pdf'||file.type.startsWith('image/');
    if(!validType||file.size>10*1024*1024){
      input.value='';
      if(filename){filename.textContent='';filename.hidden=true;}
      if(action)action.textContent='Escolher ficheiro';
      card.classList.remove('has-file');
      showToast(!validType?'Formato inválido. Use PDF, JPG ou PNG.':'O comprovativo excede o limite de 10 MB.');
    }
  });
}

function readPaymentFile(input) {
  return new Promise((resolve,reject)=>{
    const file=input?.files?.[0];
    if(!file){resolve(null);return;}
    const reader=new FileReader();
    reader.onload=()=>resolve({nome:file.name,tipo:file.type,dados:reader.result});
    reader.onerror=()=>reject(reader.error||new Error('Falha ao ler o comprovativo'));
    reader.readAsDataURL(file);
  });
}

/* ---------------------------------------------------------------------------
   APLICAÇÃO (Admin / Síndico / Morador)
   --------------------------------------------------------------------------- */
const ROLE_LABELS = { admin: 'Administrador da Plataforma', sindico: 'Síndico', morador: 'Morador', porteiro: 'Porteiro' };
const ROLE_BADGE_LABELS = { admin: 'ADM', sindico: 'Síndico', morador: 'Morador', porteiro: 'Porteiro' };
const CONDOMINIO_DEMO_LOGADO_ID = 1;

function profileAvatarStorageKey(role = APP_STATE.role) {
  return `conviva_avatar_${role || 'default'}`;
}

function recordPlatformHistory(operacao, detalhe) {
  if (!DB.historicoPlataforma) DB.historicoPlataforma = [];
  DB.historicoPlataforma.unshift({
    id: Date.now(),
    data: new Date().toLocaleString('pt-AO', { timeZone: 'Africa/Luanda' }),
    utilizador: ROLE_LABELS[APP_STATE.role] || 'Sistema',
    operacao,
    detalhe,
  });
}

function setTopbarAvatar(source) {
  const avatar = document.querySelector('.topbar-avatar');
  if (!avatar) return;
  if (source) {
    avatar.removeAttribute('data-icon');
    const image = document.createElement('img');
    image.className = 'topbar-avatar-img';
    image.alt = '';
    image.src = source;
    avatar.replaceChildren(image);
  } else {
    avatar.setAttribute('data-icon', 'user');
    avatar.setAttribute('data-icon-size', '17');
    avatar.innerHTML = icon('user', 17);
  }
}

function goToApp(role) {
  // Validação defensiva: evita que um papel inválido deixe a aplicação numa
  // tela intermédia ou provoque um erro de acesso a MENUS[role].
  if (!ROLE_LABELS[role] || !MENUS[role]) {
    console.error('Perfil de acesso inválido:', role);
    showToast('Não foi possível iniciar a sessão. Tente novamente.');
    return;
  }

  APP_STATE.role = role;
  editingState = {}; // limpa qualquer edição pendente de uma sessão anterior
  setTopbarAvatar(localStorage.getItem(profileAvatarStorageKey()));

  const roleBadgeEl = document.getElementById('app-role-label');
  const profileNameEl = document.getElementById('topbar-profile-name');
  if (roleBadgeEl) {
    roleBadgeEl.textContent = ROLE_BADGE_LABELS[role];
    roleBadgeEl.title = ROLE_LABELS[role];
  }
  if (profileNameEl) profileNameEl.textContent = ROLE_LABELS[role];
  document.body.setAttribute('data-role', role);

  // Mostra primeiro a área logada. Assim, um erro isolado num gráfico do
  // dashboard nunca impede o utilizador de entrar na aplicação.
  showScreen('screen-app');

  try {
    buildSidebar(role);
    renderHomeScreen();
  } catch (error) {
    console.error('Erro ao montar o dashboard:', error);
    renderHomeFallback(error);
  }
}

// Fallback seguro para garantir o acesso ao sistema mesmo que um componente
// visual do dashboard falhe. Os menus continuam funcionais e o erro fica
// isolado da autenticação.
function renderHomeFallback(error) {
  const body = document.getElementById('generic-screen-body');
  if (!body) return;
  body.innerHTML = `
    <div class="screen-heading"><h2>Bem-vindo à sua área</h2></div>
    <div class="table-card glass home-fallback-card">
      <h3>Dashboard temporariamente indisponível</h3>
      <p>A sessão foi iniciada com sucesso. Pode continuar a utilizar todos os módulos pelo menu lateral.</p>
      <button type="button" class="btn btn-primary" id="btn-retry-dashboard">Tentar carregar novamente</button>
    </div>
  `;
  const retry = document.getElementById('btn-retry-dashboard');
  if (retry) retry.addEventListener('click', () => {
    try { renderHomeScreen(); } catch (retryError) { console.error('Erro ao recarregar dashboard:', retryError); }
  });
}

/* ---------------------------------------------------------------------------
   Menu mobile — a sidebar vira uma gaveta lateral (off-canvas) em ecrãs
   pequenos, aberta/fechada pelo botão de hambúrguer na topbar.
   --------------------------------------------------------------------------- */
function initMobileMenu() {
  const sidebar = document.getElementById('app-sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const toggleBtn = document.getElementById('btn-menu-toggle');
  if (!sidebar || !overlay || !toggleBtn) return;

  function setOpen(open) {
    sidebar.classList.toggle('sidebar-open', open);
    overlay.classList.toggle('sidebar-overlay-visible', open);
  }

  toggleBtn.addEventListener('click', () => setOpen(!sidebar.classList.contains('sidebar-open')));
  overlay.addEventListener('click', () => setOpen(false));
  sidebar.addEventListener('click', e => {
    if (e.target.closest('.sidebar-link')) setOpen(false);
  });
}

function logout() {
  APP_STATE.role = null;
  showScreen('screen-landing');
}

/* ---------------------------------------------------------------------------
   Menu do perfil no topo (o "boneco" no header da área logada) — abre um
   menu pequeno com "Editar perfil" e "Sair".
   --------------------------------------------------------------------------- */
function initTopbarProfile() {
  const wrap = document.getElementById('topbar-profile');
  const btn = document.getElementById('btn-topbar-profile');
  const menu = document.getElementById('topbar-profile-menu');
  if (!wrap || !btn || !menu) return;

  function setOpen(open) {
    wrap.classList.toggle('topbar-profile-open', open);
  }

  btn.addEventListener('click', () => setOpen(!wrap.classList.contains('topbar-profile-open')));
  document.addEventListener('click', e => {
    if (!wrap.classList.contains('topbar-profile-open')) return;
    if (e.target.closest('#topbar-profile')) return;
    setOpen(false);
  });

  document.getElementById('btn-topbar-editar-perfil').addEventListener('click', () => {
    setOpen(false);
    document.querySelectorAll('.sidebar-link').forEach(b => b.classList.remove('active'));
    renderPerfilScreen();
  });
  document.getElementById('btn-topbar-logout').addEventListener('click', () => {
    setOpen(false);
    logout();
  });
}

/* ---------------------------------------------------------------------------
   Tela "Editar perfil" — dados da própria conta (nome, email, telefone,
   senha). Fora do padrão de CRUD porque não é uma lista, é a conta atual.
   --------------------------------------------------------------------------- */

function renderAdsCarousel(body, role) {
  const audience = role === 'sindico' ? 'Síndicos' : role === 'morador' ? 'Moradores' : role === 'porteiro' ? 'Porteiros' : 'Todos';
  const today = new Date().toISOString().slice(0, 10);
  const ads = (DB.anuncios || []).filter(a => {
    const active = a.estado === 'Ativo';
    const audienceOk = ['Todos', audience].includes(a.publico);
    const dateOk = (!a.data_inicio || a.data_inicio <= today) && (!a.data_fim || a.data_fim >= today);
    return active && audienceOk && dateOk;
  });
  if (!ads.length) return;

  const wrap = document.createElement('section');
  wrap.className = 'ads-carousel-simple';
  wrap.innerHTML = `
    <div class="ads-label"><span></span> Publicidade</div>
    <div class="ads-viewport"><div class="ads-track"></div></div>`;

  const track = wrap.querySelector('.ads-track');
  const viewport = wrap.querySelector('.ads-viewport');
  const cloneCount = 1;
  let current = cloneCount;
  let timer = null;
  let isAnimating = false;
  const duration = 4800;
  // Um clone em cada extremidade mantém o loop contínuo com um anúncio visível.
  const leadingClones = Array.from({ length: cloneCount }, (_, i) => ads[(ads.length - cloneCount + i % ads.length) % ads.length]);
  const trailingClones = Array.from({ length: cloneCount }, (_, i) => ads[i % ads.length]);
  const slides = [...leadingClones, ...ads, ...trailingClones];
  slides.forEach((a, i) => {
    const slide = document.createElement('a');
    slide.className = 'ads-slide-simple';
    slide.href = a.link && a.link !== '#' ? a.link : '#';
    if (a.link && a.link !== '#') {
      slide.target = '_blank';
      slide.rel = 'noopener noreferrer';
    } else {
      slide.addEventListener('click', e => e.preventDefault());
    }
    slide.setAttribute('aria-label', `Publicidade: ${a.titulo || a.anunciante || 'Anúncio'}`);
    // A peça criativa (imagem) já contém título, descrição e dados do anunciante.
    // Por isso o carrossel mostra apenas a imagem (desktop largo / mobile otimizado).
    const imgDesktop = a.imagem_desktop || a.imagem || a.imagem_mobile || '';
    const imgMobile = a.imagem_mobile || a.imagem || a.imagem_desktop || '';
    const titulo = a.titulo || a.anunciante || 'Publicidade';

    const esc = (s) => String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');

    if (imgDesktop || imgMobile) {
      slide.innerHTML = `<div class="ads-slide-media">
        <picture class="ads-slide-picture">
          <source media="(max-width: 700px)" srcset="${esc(imgMobile || imgDesktop)}">
          <source media="(min-width: 701px)" srcset="${esc(imgDesktop || imgMobile)}">
          <img src="${esc(imgDesktop || imgMobile)}" alt="${esc(titulo)}" loading="lazy" class="ads-slide-img">
        </picture>
      </div>`;
    } else {
      // Fallback mínimo quando ainda não há imagem carregada
      slide.innerHTML = `<div class="ads-slide-media ads-slide-media-empty" aria-hidden="true"></div>`;
    }
    track.appendChild(slide);
  });

  track.querySelectorAll('.ads-slide-img').forEach(image => {
    image.addEventListener('load', () => {
      if (image.closest('.ads-slide-simple') === track.children[current]) syncMobileViewportHeight();
    });
  });

  function syncMobileViewportHeight() {
    if (!window.matchMedia('(max-width: 700px)').matches) {
      viewport.style.height = '';
      return;
    }
    const activeSlide = track.children[current];
    const media = activeSlide?.querySelector('.ads-slide-media');
    const height = media?.getBoundingClientRect().height || 0;
    if (height > 0) viewport.style.height = `${Math.ceil(height)}px`;
  }

  function position(animate = true) {
    track.style.transition = animate ? 'transform .65s cubic-bezier(.22,.61,.36,1)' : 'none';
    track.style.transform = `translate3d(-${current * 100}%,0,0)`;
    syncMobileViewportHeight();
  }

  function next() {
    if (isAnimating || ads.length < 2) return;
    isAnimating = true;
    current += 1;
    position(true);
  }

  track.addEventListener('transitionend', () => {
    if (current === ads.length + cloneCount) {
      current = cloneCount;
      position(false);
    } else if (current === 0) {
      current = ads.length;
      position(false);
    }
    isAnimating = false;
  });

  window.addEventListener('resize', () => {
    current = cloneCount;
    isAnimating = false;
    position(false);
  }, { passive: true });

  function start() {
    clearInterval(timer);
    if (ads.length > 1) timer = setInterval(next, duration);
  }

  viewport.addEventListener('mouseenter', () => clearInterval(timer));
  viewport.addEventListener('mouseleave', start);
  viewport.addEventListener('touchstart', () => clearInterval(timer), { passive: true });
  viewport.addEventListener('touchend', start, { passive: true });

  // Swipe simples no mobile.
  let touchX = null;
  viewport.addEventListener('touchstart', e => { touchX = e.changedTouches[0].clientX; }, { passive: true });
  viewport.addEventListener('touchend', e => {
    if (touchX === null) return;
    const delta = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) next();
      else if (!isAnimating && ads.length > 1) { current -= 1; position(true); }
    }
  }, { passive: true });

  body.appendChild(wrap);
  requestAnimationFrame(() => position(false));
  start();
}

function renderComunicadosMoradorScreen(){
  const body=document.getElementById('generic-screen-body');body.innerHTML='';
  const items=DB.comunicadosView||[];
  body.innerHTML=`<div class="screen-heading"><div><h2>Comunicados</h2><p>Informações oficiais do condomínio.</p></div></div><div class="announcement-list">${items.map((c,i)=>`<button type="button" class="announcement-item card" data-announcement="${i}"><span class="announcement-icon">${icon('megaphone',20)}</span><span><strong>${c.titulo}</strong><small>${c.mensagem}</small></span><span>${icon('chevronRight',16)}</span></button>`).join('')||'<div class="home-empty-state">Não existem comunicados.</div>'}</div>`;
  body.querySelectorAll('[data-announcement]').forEach(b=>b.onclick=()=>{const c=items[Number(b.dataset.announcement)];renderComunicadoDetail(c);});
}
function renderComunicadoDetail(c){
  const body=document.getElementById('generic-screen-body');body.innerHTML=`<div class="screen-heading"><button class="btn btn-secondary" id="back-comunicados">${icon('arrowLeft',15)} Voltar</button></div><article class="communication-detail card"><div class="communication-detail-icon">${icon('megaphone',28)}</div><span class="home-eyebrow">Comunicado do condomínio</span><h2>${c.titulo||'Comunicado'}</h2><p class="communication-date">Publicado recentemente</p><div class="communication-body">${String(c.mensagem||'').replace(/\n/g,'<br>')}</div><div class="communication-footer"><span>CONVIVA</span><span>Informação oficial</span></div></article>`;body.querySelector('#back-comunicados').onclick=renderComunicadosMoradorScreen;
}

function renderCustomScreen(screen) {
  if(screen==='subscricoesAdmin') return renderAdminSubscriptionsScreen();
  if(screen==='cobrancasAdmin') return renderAdminPlatformChargesScreen();
  if(screen==='historicoPlataforma') return renderAdminPlatformHistoryScreen();
  if(screen==='chat') return renderChatScreen();
  if(screen==='mensalidade') return renderMensalidadeScreen();
  if(screen==='pagar') return renderMensalidadeScreen();
  if(screen==='credenciaisAdmin') return renderCredenciaisScreen('admin');
  if(screen==='credenciaisSindico') return renderCredenciaisScreen('sindico');
  if(screen==='relatorios') return renderRelatoriosScreen(true);
  if(screen==='relatoriosMorador') return renderRelatoriosScreen(false);
  if(screen==='manutencoesMorador') return renderManutencoesMoradorScreen();
  if(screen==='pesquisaPortaria') return renderPesquisaPortariaScreen();
  if(screen==='planosDisponiveis') return renderPlanosDisponiveisScreen();
  if(screen==='minhaSubscricao') return renderMinhaSubscricaoScreen();
  if(screen==='pagarPlano') return renderPagarPlanoScreen();
  if(screen==='permissoes') return renderPermissionsScreen();
  if(screen==='portasMorador') return renderResidentDoorsScreen();
}

const ROLE_PERMISSION_STORAGE_KEY = 'conviva-role-permissions-v1';
function permissionKeyForMenuItem(item) {
  if (item.type === 'entity') return `entity:${item.entity}`;
  if (item.type === 'custom') return `screen:${item.screen}`;
  return `action:${item.type}`;
}
function readRolePermissions() {
  try { return JSON.parse(localStorage.getItem(ROLE_PERMISSION_STORAGE_KEY) || '{}') || {}; }
  catch (_) { return {}; }
}
function canRoleUseMenuItem(role, item) {
  if (item.type === 'home' || (role === 'admin' && item.screen === 'permissoes')) return true;
  return readRolePermissions()[role]?.[permissionKeyForMenuItem(item)] !== false;
}

function renderPermissionsScreen() {
  const body = document.getElementById('generic-screen-body');
  if (!body) return;
  let selectedRole = 'sindico';
  body.innerHTML = `<div class="screen-heading"><div><h2>Permissões de acesso</h2><p>Escolha os módulos disponíveis para cada nível de acesso.</p></div></div>
    <section class="table-card glass permissions-card"><div class="permissions-toolbar"><label for="permissions-role">Nível de acesso</label><select id="permissions-role" class="form-control"></select></div><div id="permissions-list" class="permissions-list"></div></section>`;
  const roleSelect = body.querySelector('#permissions-role');
  const list = body.querySelector('#permissions-list');
  const roleOptions = Object.keys(ROLE_LABELS);
  roleOptions.forEach(role => {
    const option = document.createElement('option'); option.value = role; option.textContent = ROLE_LABELS[role]; roleSelect.appendChild(option);
  });
  roleSelect.value = selectedRole;

  function drawRole() {
    selectedRole = roleSelect.value;
    const permissions = readRolePermissions();
    const groups = [];
    MENUS[selectedRole].forEach(entry => {
      if (entry.type === 'home' || (selectedRole === 'admin' && entry.screen === 'permissoes')) return;
      const groupName = entry.group || 'Geral';
      const items = entry.group ? entry.items : [entry];
      let group = groups.find(row => row.name === groupName);
      if (!group) { group = { name: groupName, items: [] }; groups.push(group); }
      group.items.push(...items);
    });
    list.innerHTML = '';
    groups.forEach(group => {
      const section = document.createElement('section'); section.className = 'permissions-group';
      const heading = document.createElement('h3'); heading.textContent = group.name; section.appendChild(heading);
      group.items.forEach(item => {
        const key = permissionKeyForMenuItem(item);
        const row = document.createElement('label'); row.className = 'permission-row';
        const text = document.createElement('span'); text.textContent = item.label;
        const input = document.createElement('input'); input.type = 'checkbox'; input.checked = permissions[selectedRole]?.[key] !== false;
        input.setAttribute('aria-label', `${item.label}: acesso permitido`);
        const toggle = document.createElement('span'); toggle.className = 'permission-switch';
        const knob = document.createElement('span'); knob.className = 'permission-switch-knob'; knob.setAttribute('aria-hidden', 'true');
        toggle.append(input, knob);
        input.addEventListener('change', () => {
          const latest = readRolePermissions();
          latest[selectedRole] ||= {};
          latest[selectedRole][key] = input.checked;
          try { localStorage.setItem(ROLE_PERMISSION_STORAGE_KEY, JSON.stringify(latest)); }
          catch (_) { showToast('Não foi possível guardar as permissões.'); return; }
          if (APP_STATE.role === selectedRole) buildSidebar(selectedRole);
          showToast(`Acesso a “${item.label}” ${input.checked ? 'ativado' : 'desativado'}.`);
        });
        row.append(text, toggle); section.appendChild(row);
      });
      list.appendChild(section);
    });
  }
  roleSelect.addEventListener('change', drawRole);
  drawRole();
}

function renderResidentDoorsScreen() {
  const body = document.getElementById('generic-screen-body');
  if (!body) return;
  const doors = DB.portas || DB.portasView || [];
  const porters = DB.porteiros || [];
  body.innerHTML = `<div class="screen-heading"><div><h2>Portas e contactos</h2><p>Consulte as entradas do condomínio e contacte a portaria responsável.</p></div></div><div class="resident-doors-grid"></div>`;
  const grid = body.querySelector('.resident-doors-grid');
  if (!doors.length) {
    grid.innerHTML = '<div class="home-empty-state">Ainda não há portas registadas pelo condomínio.</div>';
    return;
  }
  doors.forEach(door => {
    const assigned = porters.filter(person => Number(person.id_porta) === Number(door.id) && person.visibilidade !== 'Inativo').slice(0, 1);
    const card = document.createElement('article'); card.className = 'card resident-door-card';
    const iconBox = document.createElement('span'); iconBox.className = 'resident-door-icon'; iconBox.innerHTML = icon('door', 22);
    const content = document.createElement('div'); content.className = 'resident-door-content';
    const title = document.createElement('h3'); title.textContent = door.nome || 'Porta do condomínio';
    const type = document.createElement('p'); type.textContent = door.tipo || door.localizacao || 'Acesso do condomínio';
    content.append(title, type);
    const contact = document.createElement('div'); contact.className = 'resident-door-contact';
    const label = document.createElement('span'); label.textContent = 'Contacto da portaria'; contact.appendChild(label);
    if (assigned.length) {
      assigned.forEach(person => {
        const line = document.createElement('p');
        line.append(`${person.nome || 'Porteiro'} · `);
        const contactValue = person.telefone || person.email;
        if (contactValue) {
          const link = document.createElement('a');
          link.textContent = contactValue;
          link.href = person.telefone ? `tel:${String(person.telefone).replace(/[^\d+]/g, '')}` : `mailto:${person.email}`;
          line.appendChild(link);
        } else line.append('Contacto não indicado');
        contact.appendChild(line);
      });
    } else {
      const line = document.createElement('p'); line.textContent = 'Contacto ainda não associado a esta porta.'; contact.appendChild(line);
    }
    card.append(iconBox, content, contact); grid.appendChild(card);
  });
}

function renderAdminSubscriptionsScreen() {
  const body = document.getElementById('generic-screen-body');
  const rows = DB.subscricoes || [];
  const condos = DB.condominios || [];
  const plans = DB.planos || [];
  const states = [...new Set(rows.map(row => row.estado).filter(Boolean))];
  body.innerHTML = `<div class="screen-heading"><div><h2>Subscrições</h2><p>Acompanhe planos contratados, periodicidade e próximas cobranças.</p></div></div>
    <div class="table-card glass"><div class="table-card-header"><h3>Subscrições dos condomínios</h3><span class="entity-card-id">${rows.length} registo(s)</span></div>
      <div class="table-toolbar subscription-filters">
        <label>Condomínio<select id="admin-sub-condo"><option value="Todos">Todos os condomínios</option>${condos.map(c=>`<option value="${c.id}">${c.nome}</option>`).join('')}</select></label>
        <label>Plano<select id="admin-sub-plan"><option value="Todos">Todos os planos</option>${plans.map(p=>`<option value="${p.id}">${p.nome}</option>`).join('')}</select></label>
        <label>Estado<select id="admin-sub-state"><option value="Todos">Todos os estados</option>${states.map(s=>`<option>${s}</option>`).join('')}</select></label>
      </div>
      <div class="responsive-table"><table class="crud-table"><thead><tr><th>Condomínio</th><th>Plano</th><th>Periodicidade</th><th>Início</th><th>Próxima cobrança</th><th>Estado</th><th>Detalhes</th></tr></thead><tbody id="admin-sub-rows"></tbody></table></div>
    </div>`;
  const draw = () => {
    const condo = body.querySelector('#admin-sub-condo').value;
    const plan = body.querySelector('#admin-sub-plan').value;
    const state = body.querySelector('#admin-sub-state').value;
    const filtered = rows.filter(row => (condo==='Todos'||String(row.id_condominio)===condo) && (plan==='Todos'||String(row.id_plano)===plan) && (state==='Todos'||row.estado===state));
    body.querySelector('#admin-sub-rows').innerHTML = filtered.map(row => {
      const condoName = condos.find(c=>c.id===Number(row.id_condominio))?.nome || '—';
      const planName = plans.find(p=>p.id===Number(row.id_plano))?.nome || '—';
      return `<tr><td>${condoName}</td><td>${planName}</td><td>${row.periodicidade||'—'}</td><td>${row.data_inicio||'—'}</td><td>${row.proxima_cobranca||'—'}</td><td><span class="badge ${paymentStatusClass(row.estado)}">${row.estado||'—'}</span></td><td><button class="btn btn-secondary btn-sm" data-sub-detail="${row.id}">Consultar</button></td></tr>`;
    }).join('') || '<tr><td colspan="7">Nenhuma subscrição encontrada.</td></tr>';
    body.querySelectorAll('[data-sub-detail]').forEach(button => button.onclick = () => renderAdminSubscriptionDetail(rows.find(row=>row.id===Number(button.dataset.subDetail))));
  };
  ['#admin-sub-condo','#admin-sub-plan','#admin-sub-state'].forEach(selector=>body.querySelector(selector).addEventListener('change',draw));
  draw();
}

function paymentStatusClass(state) {
  if (['Ativa','Paga'].includes(state)) return 'badge-green';
  if (['Atrasada','Recusada','Suspensa','Cancelada'].includes(state)) return 'badge-red';
  if (state==='Em verificação') return 'badge-blue';
  return 'badge-yellow';
}

function renderAdminSubscriptionDetail(subscription) {
  if (!subscription) return;
  const body = document.getElementById('generic-screen-body');
  const condo = (DB.condominios||[]).find(row=>row.id===Number(subscription.id_condominio));
  const plan = (DB.planos||[]).find(row=>row.id===Number(subscription.id_plano));
  const charges = (DB.cobrancasPlataforma||[]).filter(row=>row.id_subscricao===subscription.id || row.id_condominio===subscription.id_condominio);
  body.innerHTML = `<div class="screen-heading"><button class="btn btn-secondary" id="btn-back-admin-subs">${icon('arrowLeft',15)} Voltar</button><h2>Detalhes da subscrição</h2></div>
    <article class="card subscription-detail-card"><dl class="detail-list">
      <div><dt>Condomínio</dt><dd>${condo?.nome||'—'}</dd></div><div><dt>Plano</dt><dd>${plan?.nome||'—'}</dd></div>
      <div><dt>Periodicidade</dt><dd>${subscription.periodicidade||'—'}</dd></div><div><dt>Data de início</dt><dd>${subscription.data_inicio||'—'}</dd></div>
      <div><dt>Próxima cobrança</dt><dd>${subscription.proxima_cobranca||'—'}</dd></div><div><dt>Estado</dt><dd><span class="badge ${paymentStatusClass(subscription.estado)}">${subscription.estado||'—'}</span></dd></div>
    </dl></article>
    <div class="table-card glass"><div class="table-card-header"><h3>Histórico de cobranças</h3></div><div class="responsive-table"><table class="crud-table"><thead><tr><th>Período</th><th>Valor</th><th>Emissão</th><th>Limite</th><th>Estado</th></tr></thead><tbody>
      ${charges.map(c=>`<tr><td>${c.periodo||'—'}</td><td>${formatNumber(c.valor)} Kz</td><td>${c.data_emissao||'—'}</td><td>${c.data_limite||'—'}</td><td><span class="badge ${paymentStatusClass(c.estado)}">${c.estado}</span></td></tr>`).join('')||'<tr><td colspan="5">Sem cobranças registadas.</td></tr>'}
    </tbody></table></div></div>`;
  body.querySelector('#btn-back-admin-subs').onclick = renderAdminSubscriptionsScreen;
}

function renderAdminPlatformChargesScreen() {
  const body = document.getElementById('generic-screen-body');
  const rows = DB.cobrancasPlataforma || [];
  const condos = DB.condominios || [];
  const states = [...new Set(['Pendente','Em verificação','Paga','Atrasada','Recusada',...rows.map(row=>row.estado)].filter(Boolean))];
  body.innerHTML = `<div class="screen-heading"><div><h2>Cobranças da Plataforma</h2><p>Consulte cobranças e valide pagamentos manuais.</p></div></div>
    <div class="table-card glass"><div class="table-card-header"><h3>Cobranças de planos</h3><span class="entity-card-id">${rows.length} registo(s)</span></div>
      <div class="user-type-tabs table-filter-tabs" id="admin-charge-tabs"></div>
      <div class="table-toolbar"><input type="search" id="admin-charge-search" class="table-search-input" placeholder="Pesquisar condomínio, período ou referência..."></div>
      <div class="responsive-table"><table class="crud-table"><thead><tr><th>Condomínio</th><th>Período</th><th>Valor</th><th>Emissão</th><th>Data limite</th><th>Estado</th><th>Método / pagamento</th><th>Comprovativo / ações</th></tr></thead><tbody id="admin-charge-rows"></tbody></table></div>
    </div>`;
  let selectedState = 'Todos';
  const tabs = body.querySelector('#admin-charge-tabs');
  ['Todos',...states].forEach(state=>{
    const button=document.createElement('button');button.type='button';button.className='user-type-tab table-filter-tab'+(state==='Todos'?' is-active':'');button.textContent=state;button.setAttribute('aria-pressed',String(state==='Todos'));
    button.onclick=()=>{selectedState=state;tabs.querySelectorAll('button').forEach(tab=>{const active=tab===button;tab.classList.toggle('is-active',active);tab.setAttribute('aria-pressed',String(active));});draw();};tabs.appendChild(button);
  });
  const draw=()=>{
    const query=body.querySelector('#admin-charge-search').value.trim().toLowerCase();
    const filtered=rows.filter(row=>{
      const condo=condos.find(c=>c.id===Number(row.id_condominio))?.nome||'';
      return (selectedState==='Todos'||row.estado===selectedState)&&`${condo} ${row.periodo||''} ${row.metodo_pagamento||''}`.toLowerCase().includes(query);
    });
    body.querySelector('#admin-charge-rows').innerHTML=filtered.map(row=>{
      const condo=condos.find(c=>c.id===Number(row.id_condominio))?.nome||'—';
      const proof=row.comprovativo;
      const proofName=typeof proof==='string'?proof:(proof?.nome||'');
      const proofAction=proofName?`<button class="btn btn-secondary btn-sm" data-proof="${row.id}">Ver comprovativo</button>`:'<span class="muted">Sem comprovativo</span>';
      const canReview=row.estado==='Em verificação'&&row.metodo_pagamento==='Transferência Bancária'&&!!proofName;
      const confirmAction=canReview?`<button class="btn btn-primary btn-sm" data-confirm-charge="${row.id}">Confirmar</button><button class="btn btn-secondary btn-sm" data-reject-charge="${row.id}">Recusar</button>`:'';
      return `<tr><td>${condo}</td><td>${row.periodo||'—'}</td><td>${formatNumber(row.valor)} Kz</td><td>${row.data_emissao||'—'}</td><td>${row.data_limite||'—'}</td><td><span class="badge ${paymentStatusClass(row.estado)}">${row.estado}</span></td><td>${row.metodo_pagamento||'—'}${row.data_pagamento?`<small class="table-cell-subtext">${row.data_pagamento}</small>`:''}</td><td class="platform-charge-actions">${proofAction}<div>${confirmAction}</div></td></tr>`;
    }).join('')||'<tr><td colspan="8">Nenhuma cobrança encontrada.</td></tr>';
    body.querySelectorAll('[data-confirm-charge]').forEach(button=>button.onclick=()=>updatePlatformCharge(Number(button.dataset.confirmCharge),'Paga'));
    body.querySelectorAll('[data-reject-charge]').forEach(button=>button.onclick=()=>updatePlatformCharge(Number(button.dataset.rejectCharge),'Recusada'));
    body.querySelectorAll('[data-proof]').forEach(button=>button.onclick=()=>viewPlatformProof(rows.find(row=>row.id===Number(button.dataset.proof))));
  };
  body.querySelector('#admin-charge-search').addEventListener('input',draw);
  draw();
}

function updatePlatformCharge(id, state) {
  const charge=(DB.cobrancasPlataforma||[]).find(row=>row.id===id);
  if(!charge)return;
  charge.estado=state;
  if (typeof recordPlatformHistory === 'function') recordPlatformHistory(state==='Paga'?'Pagamento da plataforma confirmado':'Pagamento da plataforma recusado', `${charge.periodo||'Cobrança'} · ${formatNumber(charge.valor)} Kz`);
  if(state==='Paga'){
    const subscription=(DB.subscricoes||[]).find(row=>charge.id_subscricao?row.id===charge.id_subscricao:row.id_condominio===charge.id_condominio);
    const relatedCharges=(DB.cobrancasPlataforma||[]).filter(row=>subscription?(row.id_subscricao?row.id_subscricao===subscription.id:row.id_condominio===subscription.id_condominio):row.id===charge.id);
    if(subscription&&relatedCharges.every(row=>row.estado==='Paga'))subscription.estado='Ativa';
  }
  showToast(state==='Paga'?'Pagamento confirmado.':'Pagamento recusado.');
  renderAdminPlatformChargesScreen();
}

function viewPlatformProof(charge) {
  const proof=charge?.comprovativo;
  if(!proof)return;
  if(typeof proof==='object'&&proof.dados){
    const link=document.createElement('a');link.href=proof.dados;link.download=proof.nome||'comprovativo';document.body.appendChild(link);link.click();link.remove();return;
  }
  showToast(`Comprovativo registado: ${proof}`);
}

function renderAdminPlatformHistoryScreen() {
  const body=document.getElementById('generic-screen-body');
  const history=DB.historicoPlataforma||[];
  body.innerHTML=`<div class="screen-heading"><div><h2>Histórico da Plataforma</h2></div></div>
    <div class="table-card glass"><div class="table-card-header"><h3>Atividade financeira e administrativa</h3><span class="entity-card-id">${history.length} registo(s)</span></div>
      <div class="responsive-table"><table class="crud-table"><thead><tr><th>Data</th><th>Utilizador</th><th>Operação</th><th>Detalhe</th></tr></thead><tbody>
        ${history.map(item=>`<tr><td>${item.data}</td><td>${item.utilizador}</td><td>${item.operacao}</td><td>${item.detalhe}</td></tr>`).join('')||'<tr><td colspan="4">Ainda não há alterações registadas.</td></tr>'}
      </tbody></table></div>
    </div>`;
}

function renderChatScreen(){
  const body=document.getElementById('generic-screen-body'); body.innerHTML='';
  const card=document.createElement('section'); card.className='chat-shell card';
  const messages=[['João Manuel','Bom dia a todos. A manutenção do elevador está agendada.','09:12'],['Maria José','Obrigada pelo aviso.','09:18'],['Síndico','A equipa técnica estará no Bloco A às 14h.','09:26'],['Carlos Pedro','Perfeito, obrigado.','09:31']];
  card.innerHTML=`<aside class="chat-members"><div class="chat-title"><div><span class="home-eyebrow">Comunidade</span><h2>Chat do Condomínio</h2></div><span class="chat-online">${messages.length+8} membros</span></div><input class="chat-search" placeholder="Pesquisar conversa..."><div class="chat-member-list">${['Síndico','Maria José','João Manuel','Carlos Pedro','Ana Paula'].map((n,i)=>`<div class="chat-member"><span class="chat-avatar">${n[0]}</span><div><strong>${n}</strong><small>${i===0?'Administrador do condomínio':'Morador'}</small></div></div>`).join('')}</div></aside><section class="chat-main"><header><div><strong>Grupo do condomínio</strong><small>Todos os membros autorizados</small></div><span class="status-badge status-ok">Online</span></header><div class="chat-messages"></div><form class="chat-compose"><input required placeholder="Escreva uma mensagem..."><button class="btn btn-primary" type="submit">Enviar</button></form></section>`;
  const list=card.querySelector('.chat-messages'); messages.forEach((m,i)=>{const el=document.createElement('div');el.className='chat-message '+(i===2?'mine':'');el.innerHTML=`<div class="chat-bubble"><strong>${m[0]}</strong><p>${m[1]}</p><small>${m[2]}</small></div>`;list.appendChild(el);});
  card.querySelector('.chat-compose').addEventListener('submit',e=>{e.preventDefault();const input=e.target.querySelector('input');const value=input.value.trim();if(!value)return;const el=document.createElement('div');el.className='chat-message mine';el.innerHTML=`<div class="chat-bubble"><strong>Você</strong><p>${value.replace(/[<>]/g,'')}</p><small>agora</small></div>`;list.appendChild(el);input.value='';list.scrollTop=list.scrollHeight;showToast('Mensagem enviada.');});
  const chatSearch=card.querySelector('.chat-search');
  if(chatSearch){
    chatSearch.addEventListener('input',()=>{
      const q=chatSearch.value.trim().toLowerCase();
      card.querySelectorAll('.chat-member').forEach(member=>{
        member.hidden=!member.textContent.toLowerCase().includes(q);
      });
    });
  }
  body.appendChild(card);
}

function renderMensalidadeScreen(){
  const body=document.getElementById('generic-screen-body'); body.innerHTML='';
  const taxa=(DB.taxas||[])[0]||{valor_taxa:12000,valor_multa:2000,data_limite:'2026-11-10'};
  const cobrancasMorador = (DB.cobrancasMorador || []).filter(c => c.id_morador === MORADOR_LOGADO_ID);
  const pendentes = cobrancasMorador.filter(c => c.estado !== 'Paga');
  const selecionaveis = cobrancasMorador.filter(c => !['Paga','Em verificação'].includes(c.estado));
  const totalDivida = pendentes.reduce((s,c) => s + c.valor_divida, 0);
  const badgeClass = (e) => e==='Paga'?'badge-green':e==='Atrasada'?'badge-red':e==='Em verificação'?'badge-blue':'badge-yellow';
  const periods = [...new Set(cobrancasMorador.map(c => c.periodo))];

  body.innerHTML=`
    <div class="screen-heading">
      <h2>Minhas mensalidades</h2>
      <span class="readonly-tag">Dados do condomínio</span>
    </div>
    <div class="payment-overview-grid">
      <div class="payment-main-card card">
        <span>Total em dívida</span>
        <strong>${formatNumber(totalDivida)} Kz</strong>
        <small>${pendentes.length} cobrança(s) em aberto</small>
        <button class="btn btn-primary" id="btn-pay-now" ${selecionaveis.length===0?'disabled':''}>Pagar selecionadas</button>
      </div>
      <div class="payment-info-card card">
        <div><span>Multa por atraso</span><strong>${formatNumber(taxa.valor_multa)} Kz</strong></div>
        <div><span>Próximo vencimento</span><strong>${taxa.data_limite}</strong></div>
        <div><span>Métodos</span><strong>Express · Referência · Transferência</strong></div>
      </div>
    </div>
    <div class="table-card glass">
      <div class="table-card-header">
        <h3>Cobranças</h3>
        <span class="entity-card-id">${cobrancasMorador.length} registo(s)</span>
      </div>
      <div class="table-toolbar payment-charge-filters">
        <label>Período<select id="charge-period-filter"><option value="Todos">Todos os períodos</option>${periods.map(p=>`<option value="${p}">${p}</option>`).join('')}</select></label>
        <label>Estado<select id="charge-state-filter"><option value="Todos">Todos os estados</option>${['Pendente','Em verificação','Atrasada','Paga','Recusada'].map(s=>`<option value="${s}">${s}</option>`).join('')}</select></label>
      </div>
      <div class="responsive-table">
        <table class="crud-table">
          <thead>
            <tr>
              <th>Selecionar</th>
              <th>Período</th>
              <th>Descrição</th>
              <th>Valor original</th>
              <th>Multa</th>
              <th>Em dívida</th>
              <th>Data limite</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody id="resident-charges-body"></tbody>
        </table>
      </div>
    </div>
  `;

  const checks = () => [...body.querySelectorAll('.cobranca-check')];
  const drawCharges = () => {
    const period = body.querySelector('#charge-period-filter').value;
    const state = body.querySelector('#charge-state-filter').value;
    const rows = cobrancasMorador.filter(c => (period === 'Todos' || c.periodo === period) && (state === 'Todos' || c.estado === state));
    body.querySelector('#resident-charges-body').innerHTML = rows.map(c => `
      <tr data-id="${c.id}">
        <td>${!['Paga','Em verificação'].includes(c.estado)?`<input type="checkbox" class="cobranca-check" value="${c.id}">`:'—'}</td>
        <td>${c.periodo}</td><td>${c.descricao}</td>
        <td>${formatNumber(c.valor_original)} Kz</td><td>${c.multa?formatNumber(c.multa)+' Kz':'—'}</td>
        <td><strong>${formatNumber(c.valor_divida)} Kz</strong></td><td>${c.data_limite}</td>
        <td><span class="badge ${badgeClass(c.estado)}">${c.estado}</span></td>
      </tr>`).join('') || '<tr><td colspan="8">Nenhuma cobrança para estes filtros.</td></tr>';
  };
  body.querySelector('#charge-period-filter').onchange = drawCharges;
  body.querySelector('#charge-state-filter').onchange = drawCharges;
  drawCharges();
  body.querySelector('#btn-pay-now').onclick = () => {
    const selected = checks().filter(c => c.checked).map(c => c.value);
    if (!selected.length) {
      showToast('Selecione pelo menos uma cobrança pendente.');
      return;
    }
    window._cobrancasSelecionadas = selected;
    renderPagarMensalidadeScreen();
  };
}

/* ============================================================================
   Planos e Subscrição (área do síndico) — protótipo com dados simulados
   ============================================================================ */
function showPlanSubscriptionConfirm(plan, onConfirm) {
  const body=document.getElementById('generic-screen-body');
  let period='Mensal';
  const overlay=document.createElement('div');
  overlay.className='payment-confirm-overlay subscription-choice-overlay';
  overlay.innerHTML=`<section class="payment-confirm-card subscription-choice-card" role="dialog" aria-modal="true" aria-labelledby="subscription-choice-title">
    <span class="home-eyebrow">Nova subscrição</span><h3 id="subscription-choice-title">Confirmar plano</h3>
    <p class="payment-confirm-lead">Escolha a periodicidade e reveja o resumo antes de continuar.</p>
    <div class="subscription-period-options" role="radiogroup" aria-label="Periodicidade">
      <label class="subscription-period-option is-selected"><input type="radio" name="subscription-period" value="Mensal" checked><span><strong>Mensal</strong><small>${formatNumber(plan.preco_mensal)} Kz por mês</small></span></label>
      <label class="subscription-period-option"><input type="radio" name="subscription-period" value="Anual"><span><strong>Anual</strong><small>${formatNumber(plan.preco_anual)} Kz por ano</small></span></label>
    </div>
    <div class="payment-confirm-details subscription-choice-summary"><div class="bank-cred-field"><span>Plano</span><strong class="subscription-summary-name"></strong></div><div class="bank-cred-field"><span>Periodicidade</span><strong class="subscription-summary-period"></strong></div><div class="bank-cred-field"><span>Valor</span><strong class="subscription-summary-value"></strong></div><div class="bank-cred-field"><span>Estado inicial</span><strong>Pendente</strong></div></div>
    <div class="payment-confirm-actions"><button type="button" class="btn btn-primary" data-confirm-plan>Confirmar escolha</button><button type="button" class="btn btn-secondary" data-cancel-plan>Cancelar</button></div>
  </section>`;
  const refresh=()=>{
    overlay.querySelectorAll('.subscription-period-option').forEach(label=>{
      const input=label.querySelector('input');
      label.classList.toggle('is-selected',input.value===period);
    });
    overlay.querySelector('.subscription-summary-name').textContent=plan.nome;
    overlay.querySelector('.subscription-summary-period').textContent=period;
    overlay.querySelector('.subscription-summary-value').textContent=`${formatNumber(period==='Mensal'?plan.preco_mensal:plan.preco_anual)} Kz`;
  };
  const close=()=>overlay.remove();
  overlay.querySelectorAll('input[name="subscription-period"]').forEach(input=>input.addEventListener('change',()=>{period=input.value;refresh();}));
  overlay.querySelector('[data-confirm-plan]').addEventListener('click',()=>{close();onConfirm(period,Number(period==='Mensal'?plan.preco_mensal:plan.preco_anual));});
  overlay.querySelector('[data-cancel-plan]').addEventListener('click',close);
  overlay.addEventListener('click',event=>{if(event.target===overlay)close();});
  document.body.appendChild(overlay);
  refresh();
}

function renderPlanosDisponiveisScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';
  const planos = (DB.planos || []).filter(p => p.visibilidade === 'Ativo');
  body.innerHTML = `
    <div class="screen-heading">
      <h2>Planos disponíveis</h2>
      <span class="readonly-tag">Escolha o plano para o seu condomínio</span>
    </div>
    <div class="plans-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:1.25rem;margin-top:1rem;">
      ${planos.map(p => {
        const feats = (p.funcionalidades || '').split('\n').filter(Boolean);
        return `
          <article class="card plan-card" data-plano-id="${p.id}" style="display:flex;flex-direction:column;gap:.75rem;padding:1.25rem;">
            <div>
              <h3 style="margin:0 0 .25rem;">${p.nome}</h3>
              <p style="margin:0;opacity:.8;font-size:.9rem;">${p.descricao || ''}</p>
            </div>
            <div>
              <div><strong style="font-size:1.4rem;">${formatNumber(p.preco_mensal)} Kz</strong><small> / mês</small></div>
              <div style="opacity:.75;font-size:.9rem;">ou ${formatNumber(p.preco_anual)} Kz / ano</div>
            </div>
            <ul style="margin:0;padding-left:1.1rem;font-size:.9rem;flex:1;">
              ${feats.map(f => `<li>${f}</li>`).join('') || '<li>Funcionalidades padrão</li>'}
            </ul>
            <button class="btn btn-primary btn-escolher-plano" data-id="${p.id}">Escolher este plano</button>
          </article>
        `;
      }).join('')}
    </div>
  `;
  body.querySelectorAll('.btn-escolher-plano').forEach(btn => {
    btn.onclick = () => {
      const id = Number(btn.dataset.id);
      const plano = planos.find(p => p.id === id);
      if (!plano) return;
      showPlanSubscriptionConfirm(plano,(periodicidade,valor)=>{
      // Simula criação de subscrição + cobrança (protótipo)
      const dataInicio = new Date();
      const dataProxima = new Date(dataInicio);
      dataProxima.setDate(dataProxima.getDate() + (periodicidade === 'Mensal' ? 30 : 365));
      const novaSub = {
        id: (DB.subscricoes || []).length + 1,
        id_condominio: CONDOMINIO_DEMO_LOGADO_ID,
        id_plano: plano.id,
        periodicidade,
        data_inicio: dataInicio.toISOString().slice(0, 10),
        proxima_cobranca: dataProxima.toISOString().slice(0, 10),
        estado: 'Pendente',
      };
      if (!DB.subscricoes) DB.subscricoes = [];
      DB.subscricoes.push(novaSub);
      if (!DB.cobrancasPlataforma) DB.cobrancasPlataforma = [];
      DB.cobrancasPlataforma.push({
        id: DB.cobrancasPlataforma.length + 1,
        id_condominio: CONDOMINIO_DEMO_LOGADO_ID,
        id_subscricao: novaSub.id,
        periodo: periodicidade === 'Mensal' ? 'Próximo mês' : 'Próximo ano',
        valor,
        data_emissao: novaSub.data_inicio,
        data_limite: novaSub.proxima_cobranca,
        estado: 'Pendente',
        metodo_pagamento: '',
        data_pagamento: '',
        comprovativo: '',
      });
      recordPlatformHistory('Subscrição solicitada', `${plano.nome} · ${periodicidade} · ${formatNumber(valor)} Kz`);
      showToast(`Subscrição ${periodicidade.toLowerCase()} criada. Estado: Pendente. Efetue o pagamento.`);
      renderMinhaSubscricaoScreen();
      });
    };
  });
}

function renderMinhaSubscricaoScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';
  const condoId = CONDOMINIO_DEMO_LOGADO_ID; // Em produção vem da sessão autenticada.
  const sub = (DB.subscricoes || []).find(s => s.id_condominio === condoId) || null;
  const plano = sub ? (DB.planos || []).find(p => p.id === sub.id_plano) : null;
  const cobrancas = (DB.cobrancasPlataforma || []).filter(c => c.id_condominio === condoId);
  const nextCharge = cobrancas.find(c => ['Pendente','Em verificação','Atrasada'].includes(c.estado));
  const badgeClass = (e) => e === 'Ativa' || e === 'Paga' ? 'badge-green' : e === 'Atrasada' || e === 'Recusada' ? 'badge-red' : e === 'Em verificação' ? 'badge-blue' : 'badge-yellow';

  if (!sub) {
    body.innerHTML = `
      <div class="screen-heading"><h2>A minha subscrição</h2></div>
      <div class="card" style="padding:1.5rem;">
        <p>Ainda não tem uma subscrição ativa.</p>
        <button class="btn btn-primary" id="btn-ver-planos">Ver planos disponíveis</button>
      </div>
    `;
    body.querySelector('#btn-ver-planos').onclick = () => renderPlanosDisponiveisScreen();
    return;
  }

  body.innerHTML = `
    <div class="screen-heading">
      <h2>A minha subscrição</h2>
      <span class="badge ${badgeClass(sub.estado)}">${sub.estado}</span>
    </div>
    <div class="payment-overview-grid">
      <div class="payment-main-card card">
        <span>Plano atual</span>
        <strong>${plano ? plano.nome : '—'}</strong>
        <small>${sub.periodicidade} · Início: ${sub.data_inicio}</small>
        <small>Próxima cobrança: ${sub.proxima_cobranca || '—'}</small>
        <small>Data limite de pagamento: ${nextCharge?.data_limite || sub.proxima_cobranca || '—'}</small>
      </div>
      <div class="payment-info-card card">
        <div><span>Estado</span><strong class="badge ${badgeClass(sub.estado)}">${sub.estado}</strong></div>
        <div><span>Periodicidade</span><strong>${sub.periodicidade}</strong></div>
        <div><span>Valor</span><strong>${plano ? formatNumber(sub.periodicidade === 'Mensal' ? plano.preco_mensal : plano.preco_anual) + ' Kz' : '—'}</strong></div>
      </div>
    </div>
    <div class="table-card glass" style="margin-top:1rem;">
      <div class="table-card-header">
        <h3>Cobranças da plataforma</h3>
        <span class="entity-card-id">${cobrancas.length} registo(s)</span>
      </div>
      <div class="responsive-table">
        <table class="crud-table">
          <thead>
            <tr>
              <th>Período</th>
              <th>Valor</th>
              <th>Emissão</th>
              <th>Limite</th>
              <th>Estado</th>
              <th>Método</th>
              <th>Data do pagamento</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            ${cobrancas.length ? cobrancas.map(c => `
              <tr>
                <td>${c.periodo}</td>
                <td>${formatNumber(c.valor)} Kz</td>
                <td>${c.data_emissao}</td>
                <td>${c.data_limite}</td>
                <td><span class="badge ${badgeClass(c.estado)}">${c.estado}</span></td>
                <td>${c.metodo_pagamento||'—'}</td>
                <td>${c.data_pagamento||'—'}</td>
                <td>${c.estado === 'Pendente' || c.estado === 'Atrasada' ? `<button class="btn btn-sm btn-primary btn-pagar-cobranca" data-id="${c.id}">Pagar</button>` : c.estado === 'Em verificação' ? '<span class="muted">Em validação</span>' : '—'}</td>
              </tr>
            `).join('') : '<tr><td colspan="8">Sem cobranças</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
    <div style="margin-top:1rem;display:flex;gap:.75rem;flex-wrap:wrap;">
      <button class="btn btn-secondary" id="btn-ver-planos-2">Ver outros planos</button>
      ${sub.estado === 'Ativa' ? '<button class="btn btn-secondary" id="btn-cancelar-sub" style="color:var(--danger,#c0392b);">Solicitar cancelamento</button>' : ''}
    </div>
  `;

  body.querySelectorAll('.btn-pagar-cobranca').forEach(btn => {
    btn.onclick = () => {
      window._cobrancaPlataformaId = Number(btn.dataset.id);
      renderPagarPlanoScreen();
    };
  });
  const btnPlanos = body.querySelector('#btn-ver-planos-2');
  if (btnPlanos) btnPlanos.onclick = () => renderPlanosDisponiveisScreen();
  const btnCancel = body.querySelector('#btn-cancelar-sub');
  if (btnCancel) {
    btnCancel.onclick = () => {
      if (confirm('Deseja solicitar o cancelamento da subscrição?')) showToast('Pedido de cancelamento enviado para análise.');
    };
  }
}

function renderPagarPlanoScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';
  const id = window._cobrancaPlataformaId;
  const cobranca = (DB.cobrancasPlataforma || []).find(c => c.id === id);
  if (!cobranca) {
    body.innerHTML = '<div class="screen-heading"><h2>Pagamento do plano</h2></div><p>Cobrança não encontrada.</p>';
    return;
  }
  const cred = (DB.credenciaisBancariasAdmin && DB.credenciaisBancariasAdmin[0]) || {
    titular: 'Administração CONVIVA',
    banco: 'Banco de Fomento Angola',
    iban: 'AO06 0006 0000 1234 5678 9012 3',
    numero_conta: '1234567890',
  };

  body.innerHTML = `
    <div class="screen-heading">
      <h2>Pagamento do plano</h2>
      <button class="btn btn-secondary" id="btn-voltar-sub">Voltar</button>
    </div>
    <div class="card" style="padding:1.25rem;margin-bottom:1rem;">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem;">
        <div>
          <span class="muted">Período</span>
          <strong style="display:block;">${cobranca.periodo}</strong>
        </div>
        <div>
          <span class="muted">Valor a pagar</span>
          <strong style="display:block;font-size:1.3rem;">${formatNumber(cobranca.valor)} Kz</strong>
        </div>
        <div>
          <span class="muted">Data limite</span>
          <strong style="display:block;">${cobranca.data_limite}</strong>
        </div>
      </div>
    </div>
    <div class="card" style="padding:1.25rem;">
      <h3 style="margin-top:0;">Transferência bancária</h3>
      <p class="muted">Utilize os dados abaixo e envie o comprovativo. O estado fica em <strong>Em verificação</strong> até o administrador o validar.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:.75rem;margin:1rem 0;">
        <div><span class="muted">Titular</span><strong style="display:block;">${cred.titular || '—'}</strong></div>
        <div><span class="muted">Banco</span><strong style="display:block;">${cred.banco || '—'}</strong></div>
        <div><span class="muted">IBAN</span><strong style="display:block;">${cred.iban || '—'}</strong></div>
        <div><span class="muted">Conta</span><strong style="display:block;">${cred.numero_conta || '—'}</strong></div>
      </div>
      <div class="payment-upload payment-upload-plan">
        <label for="comprovativo-plano">
          <span class="payment-upload-icon">${icon('receipt', 18)}</span>
          <span>
            <strong>Comprovativo da transferência</strong>
            <small class="payment-upload-help">PDF, JPG ou PNG · obrigatório · até 10 MB</small>
            <small class="payment-upload-filename" hidden></small>
          </span>
          <span class="payment-upload-action">Escolher ficheiro</span>
        </label>
        <input type="file" id="comprovativo-plano" accept="image/*,.pdf">
      </div>
      <div style="display:flex;gap:.75rem;flex-wrap:wrap;">
        <button class="btn btn-primary" id="btn-submeter-pagamento-plano">Registar pagamento</button>
        <button class="btn btn-secondary" id="btn-cancelar-pag-plano">Cancelar</button>
      </div>
    </div>
  `;

  body.querySelector('#btn-voltar-sub').onclick = () => renderMinhaSubscricaoScreen();
  body.querySelector('#btn-cancelar-pag-plano').onclick = () => renderMinhaSubscricaoScreen();
  bindPaymentFilePicker(body.querySelector('#comprovativo-plano'));
  body.querySelector('#btn-submeter-pagamento-plano').onclick = async (event) => {
    const submitButton=event.currentTarget;
    const proofInput=body.querySelector('#comprovativo-plano');
    if(!proofInput.files?.length){proofInput.setCustomValidity('Carregue o comprovativo da transferência.');proofInput.reportValidity();proofInput.setCustomValidity('');return;}
    submitButton.disabled=true;
    let proof;
    try{proof=await readPaymentFile(proofInput);}catch(error){showToast('Não foi possível ler o comprovativo.');submitButton.disabled=false;return;}
    if(!proof){submitButton.disabled=false;return;}
    // Protótipo: não marca como Paga — fica Em verificação até validação.
    cobranca.estado = 'Em verificação';
    cobranca.metodo_pagamento = 'Transferência Bancária';
    cobranca.data_pagamento = new Date().toISOString().slice(0, 10);
    cobranca.comprovativo = proof;
    recordPlatformHistory('Comprovativo de plano enviado', `${cobranca.periodo} · ${formatNumber(cobranca.valor)} Kz`);
    const sub = (DB.subscricoes || []).find(s => s.id_condominio === cobranca.id_condominio);
    if (sub && sub.estado === 'Pendente') {
      // Mantém pendente até "API" confirmar
      sub.estado = 'Pendente';
    }
    showToast('Pagamento registado. Estado: Em verificação. Aguardando validação.');
    renderMinhaSubscricaoScreen();
  };
}

const credentialCreateModes = Object.create(null);

function renderCredenciaisScreen(role) {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';
  const entityKey = role === 'admin' ? 'credenciaisBancariasAdmin' : 'credenciaisBancariasSindico';
  const title = role === 'admin'
    ? 'Credenciais bancárias da Administração'
    : 'Credenciais bancárias do Síndico';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = `<h2>${title}</h2>`;
  body.appendChild(heading);

  const records = DB[entityKey] || [];
  const wrap = document.createElement('div');
  wrap.className = 'crud-layout';
  const editingId = editingState[entityKey];
  const showForm = credentialCreateModes[entityKey] || editingId != null || !records.length;

  if (showForm) {
    const formContainer = document.createElement('div');
    formContainer.className = 'crud-form-container';
    buildForm(formContainer, {
      ...ENTITIES[entityKey],
      onSaved: () => {
        editingState[entityKey] = null;
        credentialCreateModes[entityKey] = false;
        renderCredenciaisScreen(role);
      },
    });
    wrap.appendChild(formContainer);
  } else {
    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'btn btn-primary';
    addButton.textContent = 'Adicionar credencial bancária';
    addButton.addEventListener('click', () => {
      editingState[entityKey] = null;
      credentialCreateModes[entityKey] = true;
      renderCredenciaisScreen(role);
    });
    wrap.appendChild(addButton);
  }

  const list = document.createElement('div');
  list.className = 'bank-credentials-list';
  records.forEach(record => {
    const card = document.createElement('article');
    card.className = 'bank-credentials-card glass';
    const heading = document.createElement('h3');
    heading.textContent = record.banco || 'Conta bancária';
    card.appendChild(heading);
    [['Titular', record.titular], ['Banco', record.banco], ['IBAN', record.iban], ['Número da conta', record.numero_conta], ['Tipo de conta', record.tipo_conta]].forEach(([label, value]) => {
      const field = document.createElement('div');
      field.className = 'bank-cred-field';
      const caption = document.createElement('span'); caption.textContent = label;
      const content = document.createElement('strong'); content.textContent = value || '—';
      field.append(caption, content); card.appendChild(field);
    });
    const actions = document.createElement('div');
    actions.className = 'bank-credentials-actions';
    const edit = document.createElement('button');
    edit.type = 'button'; edit.className = 'btn btn-secondary'; edit.textContent = 'Editar';
    edit.addEventListener('click', () => {
      editingState[entityKey] = record.id;
      credentialCreateModes[entityKey] = false;
      renderCredenciaisScreen(role);
    });
    const remove = document.createElement('button');
    remove.type = 'button'; remove.className = 'btn btn-secondary'; remove.textContent = 'Remover';
    remove.addEventListener('click', () => {
      if (!confirm('Remover esta credencial bancária?')) return;
      DB[entityKey] = DB[entityKey].filter(item => item.id !== record.id);
      renderCredenciaisScreen(role);
    });
    actions.append(edit, remove); card.appendChild(actions); list.appendChild(card);
  });
  wrap.appendChild(list);
  body.appendChild(wrap);
}

function showPaymentRecipientConfirm(credentials, onConfirm, onBack) {
  const body = document.getElementById('generic-screen-body');
  const overlay = document.createElement('div');
  overlay.className = 'payment-confirm-overlay';
  overlay.innerHTML = `
    <div class="payment-confirm-card glass">
      <h3>Confirmar destinatário</h3>
      <p class="payment-confirm-lead">Está prestes a efectuar um pagamento para:</p>
      <div class="payment-confirm-details">
        <div class="bank-cred-field"><span>Titular</span><strong>${credentials.titular || '—'}</strong></div>
        <div class="bank-cred-field"><span>Banco</span><strong>${credentials.banco || '—'}</strong></div>
        <div class="bank-cred-field"><span>IBAN</span><strong>${credentials.iban || '—'}</strong></div>
        ${credentials.numero_conta ? `<div class="bank-cred-field"><span>Número da conta</span><strong>${credentials.numero_conta}</strong></div>` : ''}
      </div>
      <p class="payment-confirm-note">Confirme que os dados apresentados correspondem ao destinatário pretendido. Esta é uma confirmação visual dos dados cadastrados — não constitui validação bancária automática.</p>
      <div class="payment-confirm-actions">
        <button type="button" class="btn btn-primary" id="btn-confirm-recipient">Confirmar e continuar</button>
        <button type="button" class="btn btn-secondary" id="btn-back-recipient">Voltar</button>
      </div>
    </div>
  `;
  body.innerHTML = '';
  body.appendChild(overlay);
  document.getElementById('btn-confirm-recipient').addEventListener('click', onConfirm);
  document.getElementById('btn-back-recipient').addEventListener('click', onBack);
}

function renderPagarMensalidadeScreen(){
  const body=document.getElementById('generic-screen-body');
  body.innerHTML='';
  const allCharges = (DB.cobrancasMorador || []).filter(c => c.id_morador === MORADOR_LOGADO_ID && !['Paga','Em verificação'].includes(c.estado));
  const requestedIds = window._cobrancasSelecionadas || [];
  let selectedCharges = allCharges.filter(c => requestedIds.map(String).includes(String(c.id)));
  if (!selectedCharges.length) {
    showToast('Selecione uma ou mais cobranças antes de continuar.');
    renderMensalidadeScreen();
    return;
  }
  window._cobrancasSelecionadas = selectedCharges.map(c => String(c.id));
  const total = selectedCharges.reduce((sum, c) => sum + Number(c.valor_divida || 0), 0);
  const amount=formatNumber(total)+' Kz';
  const reference='CONVIVA-'+selectedCharges.map(c=>String(c.id).padStart(3,'0')).join('-');
  const dueDate = selectedCharges.map(c=>c.data_limite).filter(Boolean).sort()[0] || '—';
  const selectedPeriod = selectedCharges.length === 1 ? selectedCharges[0].periodo : `${selectedCharges.length} cobranças selecionadas`;
  const unit=(DB.me||DB.user||{}).unidade||MINHA_UNIDADE_EXEMPLO.numero||'—';
  const sindicoCredentials = DB.credenciaisBancariasSindico && DB.credenciaisBancariasSindico.length
    ? DB.credenciaisBancariasSindico
    : [{id:0,titular:'Síndico do Condomínio',banco:'Banco X',iban:'AO06 0040 0000 9876 5432 1098 7',numero_conta:'9876543210'}];
  // Morador paga ao síndico
  let destCred=sindicoCredentials[0];

  body.innerHTML=`
    <div class="checkout-page">
      <header class="checkout-page-top">
        <button type="button" class="btn btn-secondary btn-sm" id="btn-payment-back">← Voltar</button>
        <div>
          <h1>Pagar Mensalidade</h1>
          <p>Revise as cobranças selecionadas e escolha o método de pagamento.</p>
        </div>
      </header>

      <div class="checkout-shell checkout-shell-resident">
        <div class="checkout-main">
          <form id="resident-payment-form" class="checkout-form" novalidate>
            <section class="checkout-section" aria-labelledby="res-methods-title">
              <div class="checkout-section-head">
                <span class="checkout-step-num">1</span>
                <div>
                  <h2 id="res-methods-title">Método de pagamento</h2>
                  <p>Escolha uma das opções abaixo</p>
                </div>
              </div>
              <div class="payment-methods" role="radiogroup" aria-label="Método de pagamento">
                <label class="payment-method-option is-selected" data-resident-method="express">
                  <input type="radio" name="resident-payment-method" value="express" checked>
                  <span class="payment-method-radio" aria-hidden="true"></span>
                  <span class="payment-method-logo payment-method-logo-express" aria-hidden="true">MX</span>
                  <span class="payment-method-copy">
                    <strong>Multicaixa Express</strong>
                    <small>Confirme o pedido no seu telemóvel</small>
                  </span>
                  <span class="payment-method-badge">Rápido</span>
                </label>
                <label class="payment-method-option" data-resident-method="reference">
                  <input type="radio" name="resident-payment-method" value="reference">
                  <span class="payment-method-radio" aria-hidden="true"></span>
                  <span class="payment-method-logo payment-method-logo-reference" aria-hidden="true">MC</span>
                  <span class="payment-method-copy">
                    <strong>Referência Multicaixa</strong>
                    <small>ATM, Internet Banking ou Express</small>
                  </span>
                  <span class="payment-method-badge">Flexível</span>
                </label>
                <label class="payment-method-option" data-resident-method="transfer">
                  <input type="radio" name="resident-payment-method" value="transfer">
                  <span class="payment-method-radio" aria-hidden="true"></span>
                  <span class="payment-method-logo payment-method-logo-transfer" aria-hidden="true">TB</span>
                  <span class="payment-method-copy">
                    <strong>Transferência bancária</strong>
                    <small>Envie o comprovativo para validação</small>
                  </span>
                  <span class="payment-method-badge">Manual</span>
                </label>
              </div>
            </section>

            <section class="checkout-section checkout-instructions">
              <div class="checkout-section-head">
                <span class="checkout-step-num">2</span>
                <div>
                  <h2>Dados e instruções</h2>
                  <p>Siga os passos do método selecionado</p>
                </div>
              </div>

              <div class="payment-method-detail is-visible" data-resident-detail="express">
                <div class="payment-detail-title">
                  <div>
                    <span class="payment-detail-eyebrow">Pagamento online</span>
                    <h3>Multicaixa Express</h3>
                  </div>
                  <span class="payment-live-badge"><i></i> Instantâneo</span>
                </div>
                <ol class="payment-steps-list">
                  <li><strong>Confirmar</strong> — o pedido de pagamento é criado.</li>
                  <li><strong>Abrir o Multicaixa Express</strong> — valide no telemóvel.</li>
                  <li><strong>Concluído</strong> — o estado atualiza automaticamente.</li>
                </ol>
              </div>

              <div class="payment-method-detail" data-resident-detail="reference">
                <div class="payment-detail-title">
                  <div>
                    <span class="payment-detail-eyebrow">Pagamento por referência</span>
                    <h3>Referência Multicaixa</h3>
                  </div>
                  <span class="payment-live-badge"><i></i> Disponível</span>
                </div>
                <p class="payment-detail-lead">Utilize os dados abaixo para pagar por ATM, Internet Banking ou Multicaixa Express.</p>
                <div class="reference-box">
                  <div><span>Entidade</span><strong>10123</strong></div>
                  <div><span>Referência</span><strong>${reference}</strong></div>
                  <div><span>Valor</span><strong>${amount}</strong></div>
                </div>
                <p class="payment-detail-hint">A referência apresentada corresponde a este pagamento.</p>
              </div>

              <div class="payment-method-detail" data-resident-detail="transfer">
                <div class="payment-detail-title">
                  <div>
                    <span class="payment-detail-eyebrow">Pagamento por transferência</span>
                    <h3>Transferência bancária</h3>
                  </div>
                  <span class="payment-live-badge payment-live-badge-manual">Validação manual</span>
                </div>
                <p class="payment-detail-lead">Faça a transferência e carregue o comprovativo para validação.</p>
                <div class="bank-details-card">
                  <span class="bank-details-title">Dados para transferência</span>
                  ${sindicoCredentials.length > 1 ? `<label class="bank-account-picker">Escolha a conta<select id="resident-bank-account">${sindicoCredentials.map((account, index) => `<option value="${account.id}" ${index === 0 ? 'selected' : ''}>${account.banco} · ${account.titular}</option>`).join('')}</select></label>` : ''}
                  <div><span>Banco</span><strong id="resident-bank-name">${destCred.banco||'—'}</strong></div>
                  <div><span>IBAN</span><strong id="resident-bank-iban">${destCred.iban||'—'}</strong></div>
                  <div><span>Titular</span><strong id="resident-bank-holder">${destCred.titular||'—'}</strong></div>
                </div>
                <div class="payment-upload">
                  <label for="resident-receipt">
                    <span class="payment-upload-icon" data-icon="receipt" data-icon-size="18"></span>
                    <span>
                      <strong>Carregar comprovativo</strong>
                      <small class="payment-upload-help">PDF, JPG ou PNG · até 10 MB</small>
                      <small class="payment-upload-filename" hidden></small>
                    </span>
                    <span class="payment-upload-action">Escolher ficheiro</span>
                  </label>
                  <input id="resident-receipt" type="file" accept="image/*,.pdf">
                </div>
              </div>
            </section>

            <div class="checkout-actions">
              <button type="button" class="btn btn-secondary" id="btn-payment-back-bottom">Voltar</button>
              <button type="submit" class="btn btn-primary">Confirmar pagamento</button>
            </div>
          </form>
        </div>

        <aside class="checkout-summary" aria-label="Resumo do pagamento">
          <span class="checkout-summary-eyebrow">Resumo</span>
          <h2>${selectedPeriod}</h2>
          <div class="checkout-summary-plan">
            <span>Descrição</span>
            <strong>${selectedCharges.map(c=>c.descricao).filter((v,i,a)=>a.indexOf(v)===i).join(', ') || 'Cobrança'}</strong>
          </div>
          <div class="checkout-summary-rows">
            <div class="checkout-summary-row">
              <span>Unidade</span>
              <strong>${unit}</strong>
            </div>
            <div class="checkout-summary-row">
              <span>Vencimento</span>
              <strong>${dueDate}</strong>
            </div>
            <div class="checkout-summary-row">
              <span>Subtotal</span>
              <strong>${amount}</strong>
            </div>
          </div>
          <div class="checkout-summary-total">
            <span>Total</span>
            <strong>${amount}</strong>
          </div>
          <p class="checkout-summary-note">
            <span data-icon="shield" data-icon-size="14"></span>
            <span>Após o pagamento, pode acompanhar o estado em <strong>Meus Pagamentos</strong>.</span>
          </p>
        </aside>
      </div>
    </div>`;

  renderIcons(body);

  const bankAccountPicker = body.querySelector('#resident-bank-account');
  if (bankAccountPicker) bankAccountPicker.addEventListener('change', () => {
    destCred = sindicoCredentials.find(account => String(account.id) === bankAccountPicker.value) || sindicoCredentials[0];
    body.querySelector('#resident-bank-name').textContent = destCred.banco || '—';
    body.querySelector('#resident-bank-iban').textContent = destCred.iban || '—';
    body.querySelector('#resident-bank-holder').textContent = destCred.titular || '—';
  });

  const residentReceiptInput = body.querySelector('#resident-receipt');
  bindPaymentFilePicker(residentReceiptInput);

  let method='express';
  const refresh=()=>{
    body.querySelectorAll('[data-resident-method]').forEach(card=>card.classList.toggle('is-selected',card.dataset.residentMethod===method));
    body.querySelectorAll('[data-resident-detail]').forEach(detail=>detail.classList.toggle('is-visible',detail.dataset.residentDetail===method));
  };
  body.querySelectorAll('input[name="resident-payment-method"]').forEach(input=>input.addEventListener('change',()=>{method=input.value;refresh();}));
  const goBack=()=>renderMensalidadeScreen();
  body.querySelector('#btn-payment-back').onclick=goBack;
  const backBottom=body.querySelector('#btn-payment-back-bottom');
  if(backBottom) backBottom.onclick=goBack;
  body.querySelector('#resident-payment-form').addEventListener('submit',e=>{
    e.preventDefault();
    if(!selectedCharges.length){showToast('Não há cobranças em aberto para pagar.');return;}
    const receipt=body.querySelector('#resident-receipt');
    if(method==='transfer' && receipt && !receipt.files.length){receipt.setCustomValidity('Carregue o comprovativo da transferência.');receipt.reportValidity();receipt.setCustomValidity('');return;}
    
    async function finalizePayment(){
      const submitButton=body.querySelector('.checkout-actions [type="submit"]');
      if(submitButton?.disabled)return;
      if(submitButton)submitButton.disabled=true;
      let proof=null;
      if(method==='transfer'){
        try{proof=await readPaymentFile(receipt);}catch(error){showToast('Não foi possível ler o comprovativo.');if(submitButton)submitButton.disabled=false;return;}
        if(!proof){if(submitButton)submitButton.disabled=false;return;}
      }
      const id=(DB.meusPagamentos||[]).length+1;
      // Protótipo: estado só fica "Pago" após confirmação da API. Aqui fica "Em verificação".
      const state = 'Em verificação';
      DB.meusPagamentos.push({
        id,
        mes_pago: selectedPeriod,
        periodo: selectedPeriod,
        descricao: selectedCharges.map(c=>c.descricao).filter((v,i,a)=>a.indexOf(v)===i).join(', '),
        valor_pago: total,
        id_cobrancas: selectedCharges.map(c=>c.id),
        estado: state,
        data_pagamento: new Date().toISOString().slice(0,10),
        metodo_pagamento: method==='express' ? 'Multicaixa Express' : method==='reference' ? 'Referência Multicaixa' : 'Transferência bancária',
        referencia: reference,
        comprovativo: proof,
      });
      selectedCharges.forEach(charge => { charge.estado = state; charge.valor_pago = charge.valor_divida; charge.referencia = reference; charge.comprovativo = proof; });
      window._cobrancasSelecionadas = [];
      showToast('Pagamento registado. Estado: Em verificação. Aguardando confirmação.');
    }
    
    if(method==='transfer'){
      showPaymentRecipientConfirm(destCred, async () => { await finalizePayment(); renderMensalidadeScreen(); }, () => renderPagarMensalidadeScreen());
      return;
    }
    finalizePayment().then(()=>renderMeusPagamentosScreen());
  });
}

function renderMeusPagamentosScreen(){
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';
  const taxa = (DB.taxas || [])[0] || { valor_taxa: 0 };
  const rows = DB.meusPagamentos || [];
  let selectedState = 'Todos';
  body.innerHTML = `<div class="screen-heading"><h2>Histórico de pagamentos</h2><button class="btn btn-primary" id="btn-new-payment">Pagar mensalidade</button></div><div class="table-card glass"><div class="table-card-header"><h3>Pagamentos registados</h3><span class="entity-card-id">${rows.length} registo(s)</span></div><div class="user-type-tabs table-filter-tabs" id="payment-state-tabs"></div><div class="table-toolbar"><input id="payment-search" class="table-search-input" placeholder="Pesquisar por período, método ou referência..."></div><div class="responsive-table"><table class="crud-table"><thead><tr><th>Data</th><th>Período liquidado</th><th>Valor pago</th><th>Método</th><th>Estado</th><th>Referência</th><th>Recibo / Comprovativo</th></tr></thead><tbody id="payments-body"></tbody></table></div></div>`;
  const tabs = document.getElementById('payment-state-tabs');
  const states = ['Todos', ...new Set([...(ENTITIES.meusPagamentos.filterOptions || []), 'Em verificação', ...rows.map(row => row.estado).filter(Boolean)])];
  states.forEach(state => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'user-type-tab table-filter-tab' + (state === selectedState ? ' is-active' : '');
    tab.textContent = state;
    tab.setAttribute('aria-pressed', String(state === selectedState));
    tab.addEventListener('click', () => {
      selectedState = state;
      tabs.querySelectorAll('.user-type-tab').forEach(item => {
        const active = item.textContent === selectedState;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      draw();
    });
    tabs.appendChild(tab);
  });
  const draw = () => {
    const query = (document.getElementById('payment-search').value || '').toLowerCase();
    const filtered = rows.filter(row => {
      const matchesState = selectedState === 'Todos' || row.estado === selectedState;
      const matchesSearch = `${row.periodo || row.mes_pago} ${row.estado} ${row.metodo_pagamento || ''} ${row.referencia || ''}`.toLowerCase().includes(query);
      return matchesState && matchesSearch;
    });
    document.getElementById('payments-body').innerHTML = filtered.map(row => {
      const bc = row.estado === 'Pago' ? 'badge-green' : row.estado === 'Atrasado' || row.estado === 'Atrasada' ? 'badge-red' : row.estado === 'Em verificação' ? 'badge-blue' : 'badge-yellow';
      const value = Number(row.valor_pago ?? taxa.valor_taxa ?? 0);
      const receiptAction = `${row.estado === 'Pago' ? `<button class="icon-action-btn" data-receipt="${row.id}" title="Baixar recibo">${icon('receipt', 15)}</button>` : ''}${row.comprovativo && typeof row.comprovativo === 'object' ? `<button class="btn btn-secondary btn-sm" data-payment-proof="${row.id}">Comprovativo</button>` : ''}${!row.comprovativo && row.estado !== 'Pago' ? '—' : ''}`;
      return `<tr><td>${row.data_pagamento || '—'}</td><td>${row.periodo || row.mes_pago || '—'}</td><td>${formatNumber(value)} Kz</td><td>${row.metodo_pagamento || '—'}</td><td><span class="badge ${bc}">${row.estado}</span></td><td>${row.referencia || '—'}</td><td>${receiptAction}</td></tr>`;
    }).join('') || '<tr><td colspan="7">Nenhum pagamento encontrado.</td></tr>';
    document.querySelectorAll('[data-receipt]').forEach(button => button.onclick = () => downloadReceipt(Number(button.dataset.receipt)));
    document.querySelectorAll('[data-payment-proof]').forEach(button => button.onclick = () => downloadResidentProof(Number(button.dataset.paymentProof)));
  };
  draw();
  document.getElementById('payment-search').oninput = draw;
  document.getElementById('btn-new-payment').onclick = () => renderMensalidadeScreen();
}
function downloadReceipt(id){const r=(DB.meusPagamentos||[]).find(x=>x.id===id);if(!r||r.estado!=='Pago')return;const taxa=(DB.taxas||[])[0]||{valor_taxa:0};const value=Number(r.valor_pago??taxa.valor_taxa??0);const period=r.periodo||r.mes_pago||'—';const reference=r.referencia||`CONVIVA-${r.id}`;const html=`<!doctype html><html lang=\"pt\"><head><meta charset=\"utf-8\"><title>Recibo de pagamento</title><style>body{font-family:Arial,sans-serif;padding:42px;color:#16213a;max-width:760px;margin:auto}h1{margin-bottom:28px}.box{border:1px solid #d8deea;border-radius:16px;padding:24px}.row{display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid #edf0f5}.row:last-child{border-bottom:0}.brand{font-size:24px;font-weight:800;margin-bottom:20px}</style></head><body><div class=\"brand\">CONVIVA</div><h1>Recibo de pagamento</h1><div class=\"box\"><div class=\"row\"><span>Período</span><strong>${period}</strong></div><div class=\"row\"><span>Valor pago</span><strong>${formatNumber(value)} Kz</strong></div><div class=\"row\"><span>Estado</span><strong>${r.estado}</strong></div><div class=\"row\"><span>Data</span><strong>${r.data_pagamento||'—'}</strong></div><div class=\"row\"><span>Método</span><strong>${r.metodo_pagamento||'—'}</strong></div><div class=\"row\"><span>Referência</span><strong>${reference}</strong></div></div></body></html>`;const blob=new Blob([html],{type:'text/html;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`recibo-pagamento-${r.id}.html`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);showToast('Recibo preparado para download.');}
function downloadResidentProof(id){const payment=(DB.meusPagamentos||[]).find(row=>row.id===id);const proof=payment?.comprovativo;if(!proof?.dados)return;const link=document.createElement('a');link.href=proof.dados;link.download=proof.nome||`comprovativo-${id}`;document.body.appendChild(link);link.click();link.remove();}

function renderManutencoesMoradorScreen(){
  const body=document.getElementById('generic-screen-body');body.innerHTML=`<div class="screen-heading"><h2>Manutenções do Condomínio</h2><span class="readonly-tag">Consulta</span></div><div class="maintenance-grid">${(DB.manutencoes||[]).map(m=>`<article class="maintenance-card card"><div class="maintenance-icon">${icon('wrench',22)}</div><div><span class="badge ${m.estado==='Concluída'?'badge-green':m.estado==='Cancelada'?'badge-red':'badge-yellow'}">${m.estado}</span><h3>${m.titulo}</h3><p>${m.descricao}</p><div class="maintenance-meta"><span>${icon('mapPin',14)} ${m.local}</span><span>${icon('calendar',14)} ${m.data_prevista||'Sem data'}</span><span>${formatNumber(m.custo||0)} Kz</span></div></div></article>`).join('')}</div>`;
}


/**
 * Relatórios — lista por tipo (Financeiro, Cotas, Assembleias).
 * canManage=true (síndico): pode publicar novos e remover.
 * canManage=false (morador): só consulta e descarrega.
 * Em sistemas reais o backend gera/envia; aqui o síndico publica o PDF e a lista mostra data + download.
 */
function renderRelatoriosScreen(canManage) {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = canManage
    ? '<h2>Relatórios</h2><p class="home-intro" style="margin:0">Publique relatórios financeiros, de cotas e de assembleias. Os moradores veem a lista e podem descarregar.</p>'
    : '<h2>Relatórios</h2><p class="home-intro" style="margin:0">Documentos disponibilizados pelo condomínio. Consulte pela data e descarregue quando precisar.</p>';
  body.appendChild(heading);

  if (!DB.relatorios) DB.relatorios = [];

  let activeFilter = 'Todos';

  const toolbar = document.createElement('div');
  toolbar.className = 'reports-toolbar';
  toolbar.innerHTML = `
    <div class="reports-filters" role="tablist">
      <button type="button" class="reports-filter is-active" data-filter="Todos">Todos</button>
      <button type="button" class="reports-filter" data-filter="Financeiro">Financeiro</button>
      <button type="button" class="reports-filter" data-filter="Cotas">Cotas</button>
      <button type="button" class="reports-filter" data-filter="Assembleias">Assembleias</button>
    </div>
    ${canManage ? '<button type="button" class="btn btn-primary" id="btn-novo-relatorio">' + icon('plus', 16) + '<span>Publicar relatório</span></button>' : ''}
  `;
  body.appendChild(toolbar);

  const listWrap = document.createElement('div');
  listWrap.className = 'reports-list';
  body.appendChild(listWrap);

  const formHost = document.createElement('div');
  formHost.id = 'relatorios-form-host';
  formHost.hidden = true;
  body.appendChild(formHost);

  function formatDatePt(iso) {
    if (!iso) return '—';
    const [y, m, d] = String(iso).split('-');
    if (!y || !m || !d) return iso;
    return `${d}/${m}/${y}`;
  }

  function tipoBadgeClass(tipo) {
    if (tipo === 'Financeiro') return 'badge-blue';
    if (tipo === 'Cotas') return 'badge-green';
    if (tipo === 'Assembleias') return 'badge-yellow';
    return 'badge-gray';
  }

  function downloadReport(r) {
    // Se houver ficheiro em base64 (upload), descarrega; senão gera um PDF/HTML de demonstração
    let payload = r.ficheiro;
    let fileName = (r.titulo || 'relatorio').replace(/[^\w\-]+/g, '_').slice(0, 60) + '.pdf';
    try {
      if (payload && payload.startsWith('{')) {
        const parsed = JSON.parse(payload);
        if (parsed.data && String(parsed.data).startsWith('data:')) {
          const a = document.createElement('a');
          a.href = parsed.data;
          a.download = parsed.name || fileName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          showToast('Download iniciado.');
          return;
        }
        if (parsed.name) fileName = parsed.name;
      } else if (payload && String(payload).startsWith('data:')) {
        const a = document.createElement('a');
        a.href = payload;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast('Download iniciado.');
        return;
      }
    } catch (_) { /* fallback abaixo */ }

    const html = `<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>${r.titulo || 'Relatório'}</title>
<style>body{font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:24px;color:#1a1a2e}
h1{font-size:1.4rem} .meta{color:#666;margin-bottom:24px} .box{border:1px solid #e2e8f0;border-radius:12px;padding:20px}</style></head>
<body><p style="font-weight:700;letter-spacing:.04em;color:#4f46e5">CONVIVA</p>
<h1>${r.titulo || 'Relatório'}</h1>
<p class="meta">Tipo: ${r.tipo || '—'} · Data de envio: ${formatDatePt(r.data_envio)}</p>
<div class="box"><p>${r.notas || 'Documento disponibilizado pela administração do condomínio.'}</p>
<p style="margin-top:16px;font-size:.85rem;color:#888">Em produção este ficheiro seria o PDF oficial carregado pelo síndico.</p></div></body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.replace(/\.pdf$/i, '') + '.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Relatório preparado para download.');
  }

  function drawList() {
    const rows = (DB.relatorios || [])
      .filter(r => activeFilter === 'Todos' || r.tipo === activeFilter)
      .slice()
      .sort((a, b) => String(b.data_envio || '').localeCompare(String(a.data_envio || '')));

    if (!rows.length) {
      listWrap.innerHTML = `<div class="reports-empty">
        <p>Ainda não há relatórios${activeFilter !== 'Todos' ? ' deste tipo' : ''}.</p>
        ${canManage ? '<p class="form-hint">Clique em «Publicar relatório» para disponibilizar o primeiro documento.</p>' : ''}
      </div>`;
      return;
    }

    listWrap.innerHTML = rows.map(r => `
      <article class="report-row card" data-id="${r.id}">
        <div class="report-row-main">
          <span class="badge ${tipoBadgeClass(r.tipo)}">${r.tipo || '—'}</span>
          <div class="report-row-copy">
            <strong>${r.titulo || 'Relatório'}</strong>
            <span class="report-row-date">Enviado em ${formatDatePt(r.data_envio)}</span>
            ${r.notas ? `<span class="report-row-notes">${r.notas}</span>` : ''}
          </div>
        </div>
        <div class="report-row-actions">
          <button type="button" class="btn btn-secondary btn-small report-download" data-id="${r.id}">${icon('download', 14)}<span>Descarregar</span></button>
          ${canManage ? `<button type="button" class="btn btn-danger btn-small report-remove" data-id="${r.id}">Remover</button>` : ''}
        </div>
      </article>
    `).join('');

    listWrap.querySelectorAll('.report-download').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = DB.relatorios.find(x => x.id === Number(btn.dataset.id));
        if (r) downloadReport(r);
      });
    });
    listWrap.querySelectorAll('.report-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!confirm('Remover este relatório da lista?')) return;
        const id = Number(btn.dataset.id);
        DB.relatorios = DB.relatorios.filter(x => x.id !== id);
        showToast('Relatório removido.');
        drawList();
      });
    });
  }

  toolbar.querySelectorAll('.reports-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      toolbar.querySelectorAll('.reports-filter').forEach(b => b.classList.toggle('is-active', b === btn));
      drawList();
    });
  });

  if (canManage) {
    const btnNovo = toolbar.querySelector('#btn-novo-relatorio');
    btnNovo.addEventListener('click', () => {
      formHost.hidden = false;
      formHost.innerHTML = '';
      const card = document.createElement('div');
      card.className = 'form-card glass';
      card.innerHTML = '<h3>Publicar relatório</h3><p class="form-hint">O documento fica disponível na lista com a data de envio. Os moradores podem descarregar.</p>';

      const form = document.createElement('form');
      form.className = 'crud-form';
      form.noValidate = true;
      form.innerHTML = `
        <div class="form-row">
          <label for="rel-tipo">Tipo de relatório *</label>
          <select id="rel-tipo" required>
            <option value="">Selecione...</option>
            <option value="Financeiro">Financeiro</option>
            <option value="Cotas">Cotas</option>
            <option value="Assembleias">Assembleias</option>
          </select>
        </div>
        <div class="form-row">
          <label for="rel-titulo">Título *</label>
          <input type="text" id="rel-titulo" required placeholder="Ex.: Relatório financeiro — Setembro 2026">
        </div>
        <div class="form-row">
          <label for="rel-data">Data de envio *</label>
          <input type="date" id="rel-data" required>
        </div>
        <div class="form-row form-row-full">
          <label>Ficheiro do relatório</label>
          <div id="rel-doc-slot"></div>
        </div>
        <div class="form-row form-row-full">
          <label for="rel-notas">Notas (opcional)</label>
          <textarea id="rel-notas" rows="2" placeholder="Breve descrição"></textarea>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn btn-primary">Publicar</button>
          <button type="button" class="btn btn-secondary" id="rel-cancel">Cancelar</button>
        </div>
      `;
      card.appendChild(form);
      formHost.appendChild(card);

      // Document upload slot (reuse pattern)
      const docSlot = form.querySelector('#rel-doc-slot');
      const docHidden = document.createElement('input');
      docHidden.type = 'hidden';
      docHidden.id = 'rel-ficheiro';
      const docZone = document.createElement('div');
      docZone.className = 'upload-doc-zone';
      docZone.innerHTML = `
        <div class="upload-doc-empty">
          <strong>Arraste o documento para aqui</strong>
          <span>ou selecione no computador</span>
          <small>PDF, DOC, DOCX, XLS, XLSX</small>
          <button type="button" class="btn btn-secondary btn-small" id="rel-doc-pick">Selecionar ficheiro</button>
        </div>
        <div class="upload-doc-preview">
          <div class="upload-doc-icon">📄</div>
          <div class="upload-doc-info">
            <strong class="upload-doc-name">documento</strong>
            <span class="upload-doc-size">—</span>
          </div>
          <div class="upload-doc-actions">
            <button type="button" class="btn btn-secondary btn-small" id="rel-doc-replace">Substituir</button>
            <button type="button" class="btn btn-danger btn-small" id="rel-doc-remove">Remover</button>
          </div>
        </div>
      `;
      const docFile = document.createElement('input');
      docFile.type = 'file';
      docFile.accept = '.pdf,.doc,.docx,.xls,.xlsx,application/pdf';
      docFile.hidden = true;
      function setDoc(name, size, dataUrl) {
        if (!name) {
          docHidden.value = '';
          docZone.classList.remove('has-file');
          return;
        }
        docHidden.value = JSON.stringify({ name, size, data: dataUrl || name });
        docZone.querySelector('.upload-doc-name').textContent = name;
        docZone.querySelector('.upload-doc-size').textContent = size ? (size < 1024 * 1024 ? (size / 1024).toFixed(1) + ' KB' : (size / (1024 * 1024)).toFixed(1) + ' MB') : '—';
        docZone.classList.add('has-file');
      }
      function onDoc(file) {
        if (!file) return;
        if (file.size > 20 * 1024 * 1024) { showToast('Ficheiro demasiado grande (máx. 20 MB).'); return; }
        const reader = new FileReader();
        reader.onload = () => setDoc(file.name, file.size, reader.result);
        reader.readAsDataURL(file);
      }
      docZone.addEventListener('dragover', e => { e.preventDefault(); docZone.classList.add('drag-over'); });
      docZone.addEventListener('dragleave', () => docZone.classList.remove('drag-over'));
      docZone.addEventListener('drop', e => { e.preventDefault(); docZone.classList.remove('drag-over'); onDoc(e.dataTransfer.files[0]); });
      docZone.querySelector('#rel-doc-pick').addEventListener('click', () => docFile.click());
      docZone.querySelector('#rel-doc-replace').addEventListener('click', () => docFile.click());
      docZone.querySelector('#rel-doc-remove').addEventListener('click', () => { setDoc(null); docFile.value = ''; });
      docFile.addEventListener('change', () => onDoc(docFile.files[0]));
      docSlot.appendChild(docHidden);
      docSlot.appendChild(docZone);
      docSlot.appendChild(docFile);

      // default date = today
      const today = new Date();
      form.querySelector('#rel-data').value = today.toISOString().slice(0, 10);

      form.querySelector('#rel-cancel').addEventListener('click', () => {
        formHost.hidden = true;
        formHost.innerHTML = '';
      });

      form.addEventListener('submit', e => {
        e.preventDefault();
        const tipo = form.querySelector('#rel-tipo').value;
        const titulo = form.querySelector('#rel-titulo').value.trim();
        const data_envio = form.querySelector('#rel-data').value;
        if (!tipo || !titulo || !data_envio) {
          showToast('Preencha tipo, título e data.');
          return;
        }
        const id = (DB.relatorios.reduce((m, r) => Math.max(m, r.id || 0), 0) || 0) + 1;
        DB.relatorios.push({
          id,
          tipo,
          titulo,
          data_envio,
          ficheiro: docHidden.value || '',
          notas: form.querySelector('#rel-notas').value.trim(),
        });
        showToast('Relatório publicado.');
        formHost.hidden = true;
        formHost.innerHTML = '';
        drawList();
      });

      formHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  drawList();
  body.appendChild(buildApiNote({
    list: 'GET /relatorio',
    create: canManage ? 'POST /relatorio' : undefined,
    download: 'GET /relatorio/:id/download',
  }));
}

function renderPerfilScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = '<h2>Editar perfil</h2>';
  body.appendChild(heading);

  const nomeAtual = document.getElementById('topbar-profile-name').textContent.trim() || `${ROLE_LABELS[APP_STATE.role]} Exemplo`;

  // -------- Cabeçalho do perfil: avatar, nome e badge de perfil --------
  const banner = document.createElement('div');
  banner.className = 'profile-banner card';
  banner.innerHTML = `
    <div class="profile-banner-avatar-wrap" id="profile-avatar-slot"></div>
    <div class="profile-banner-info">
      <span class="profile-banner-name" id="profile-banner-name">${nomeAtual}</span>
      <span class="profile-banner-meta">
        <span class="sidebar-role-badge profile-banner-badge">${ROLE_BADGE_LABELS[APP_STATE.role]}</span>
        <span id="profile-banner-email">voce@exemplo.com</span>
      </span>
    </div>
  `;
  body.appendChild(banner);

  // Avatar: círculo só com foto; ações fora (abaixo), fáceis de clicar
  const avatarSlot = document.getElementById('profile-avatar-slot');
  const avatarRoot = document.createElement('div');
  avatarRoot.className = 'profile-avatar-block';

  const avatarHidden = document.createElement('input');
  avatarHidden.type = 'hidden';
  avatarHidden.id = 'perfil-foto';
  avatarHidden.value = localStorage.getItem(profileAvatarStorageKey()) || '';

  const circle = document.createElement('div');
  circle.className = 'profile-avatar-circle' + (avatarHidden.value ? ' has-photo' : '');
  circle.innerHTML = `
    <span class="profile-avatar-placeholder">${icon('user', 36)}</span>
    <img class="profile-avatar-img" alt="Foto de perfil" hidden>
  `;

  const actions = document.createElement('div');
  actions.className = 'profile-avatar-actions';
  actions.innerHTML = `
    <button type="button" class="btn btn-secondary btn-small" id="btn-avatar-change">Alterar foto</button>
    <button type="button" class="btn btn-secondary btn-small" id="btn-avatar-remove" ${avatarHidden.value ? '' : 'hidden'}>Remover</button>
  `;

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = 'image/png,image/jpeg,image/jpg,image/gif,image/webp';
  fileInput.hidden = true;

  function setAvatarPreview(url) {
    avatarHidden.value = url || '';
    const img = circle.querySelector('.profile-avatar-img');
    const ph = circle.querySelector('.profile-avatar-placeholder');
    const btnRemove = actions.querySelector('#btn-avatar-remove');
    if (url) {
      img.src = url;
      img.hidden = false;
      ph.hidden = true;
      circle.classList.add('has-photo');
      if (btnRemove) btnRemove.hidden = false;
      try {
        localStorage.setItem(profileAvatarStorageKey(), url);
      } catch (error) {
        showToast('Não foi possível guardar a foto do perfil.');
      }
      setTopbarAvatar(url);
    } else {
      img.src = '';
      img.hidden = true;
      ph.hidden = false;
      circle.classList.remove('has-photo');
      if (btnRemove) btnRemove.hidden = true;
      localStorage.removeItem(profileAvatarStorageKey());
      setTopbarAvatar('');
      fileInput.value = '';
    }
  }

  let avatarReadVersion = 0;
  function prepareAvatarImage(file, onReady, onError) {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      try {
        const maxDimension = 512;
        const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Canvas indisponível');
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        onReady(canvas.toDataURL('image/jpeg', 0.86));
      } catch (error) {
        onError();
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      onError();
    };
    image.src = objectUrl;
  }

  function handleAvatarFile(file) {
    if (!file) return;
    const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'];
    if (!allowed.includes(file.type) && !/\.(png|jpe?g|gif|webp)$/i.test(file.name)) {
      showToast('Formato inválido. Use PNG, JPG, JPEG, GIF ou WEBP.');
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast('A imagem excede o limite de 20 MB.');
      return;
    }
    const version = ++avatarReadVersion;
    prepareAvatarImage(file, dataUrl => {
      if (version !== avatarReadVersion) return;
      setAvatarPreview(dataUrl);
      showToast('Foto de perfil atualizada.');
    }, () => {
      if (version === avatarReadVersion) showToast('Não foi possível carregar essa imagem.');
    });
    fileInput.value = '';
  }

  actions.querySelector('#btn-avatar-change').addEventListener('click', () => fileInput.click());
  actions.querySelector('#btn-avatar-remove').addEventListener('click', () => {
    avatarReadVersion++;
    setAvatarPreview('');
    showToast('Foto de perfil removida.');
  });
  fileInput.addEventListener('change', () => handleAvatarFile(fileInput.files[0]));

  if (avatarHidden.value) setAvatarPreview(avatarHidden.value);

  avatarRoot.appendChild(avatarHidden);
  avatarRoot.appendChild(circle);
  avatarRoot.appendChild(actions);
  avatarRoot.appendChild(fileInput);
  avatarSlot.appendChild(avatarRoot);

  // -------- Corpo: dados pessoais + segurança lado a lado --------
  const grid = document.createElement('div');
  grid.className = 'profile-sections-grid';
  grid.innerHTML = `
    <form class="table-card glass profile-section-card" id="form-perfil-dados">
      <h3>Dados pessoais</h3>
      <p class="form-hint">Como o teu nome e contacto aparecem no sistema.</p>
      <div class="form-row">
        <label for="perfil-nome">Nome</label>
        <input type="text" id="perfil-nome" value="${nomeAtual}">
      </div>
      <div class="form-row">
        <label for="perfil-email">Email</label>
        <input type="email" id="perfil-email" value="voce@exemplo.com">
      </div>
      <div class="form-row">
        <label for="perfil-telefone">Telefone</label>
        <input type="tel" id="perfil-telefone" value="900 000 000">
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Guardar dados</button>
      </div>
    </form>

    <form class="table-card glass profile-section-card" id="form-perfil-seguranca">
      <h3>Segurança</h3>
      <p class="form-hint">Deixa em branco para manter a senha atual.</p>
      <div class="form-row">
        <label for="perfil-senha-atual">Senha atual</label>
        <input type="password" id="perfil-senha-atual" placeholder="••••••••">
      </div>
      <div class="form-row">
        <label for="perfil-senha">Nova senha</label>
        <input type="password" id="perfil-senha" placeholder="Deixa em branco para manter a atual">
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">Atualizar senha</button>
      </div>
    </form>

    <div class="table-card glass profile-section-card">
      <h3>Preferências</h3>
      <p class="form-hint">Aparência da interface neste dispositivo.</p>
      <div class="profile-theme-row">
        <div>
          <span class="profile-theme-label">Tema escuro</span>
          <span class="profile-theme-sub">Alterna entre o visual claro e escuro do sistema</span>
        </div>
        <button type="button" class="theme-toggle profile-theme-switch" role="switch" aria-checked="false" title="Mudar tema">
          <span class="profile-theme-switch-dot"></span>
        </button>
      </div>
    </div>
  `;
  body.appendChild(grid);
  body.appendChild(buildApiNote({ update: 'PUT /conta/perfil' }));

  document.getElementById('form-perfil-dados').addEventListener('submit', e => {
    e.preventDefault();
    // ------------------------------------------------------------------
    // Endpoint real: PUT /conta/perfil  { nome, email, telefone }
    // ------------------------------------------------------------------
    const novoNome = document.getElementById('perfil-nome').value || ROLE_LABELS[APP_STATE.role];
    document.getElementById('topbar-profile-name').textContent = novoNome;
    document.getElementById('profile-banner-name').textContent = novoNome;
    document.getElementById('profile-banner-email').textContent = document.getElementById('perfil-email').value;
    showToast('Dados do perfil atualizados.');
  });

  document.getElementById('form-perfil-seguranca').addEventListener('submit', e => {
    e.preventDefault();
    // ------------------------------------------------------------------
    // Endpoint real: PUT /conta/senha  { senha_atual, nova_senha }
    // ------------------------------------------------------------------
    e.target.reset();
    showToast('Senha atualizada.');
  });
}

/* ---------------------------------------------------------------------------
   Menu mobile da landing page (hambúrguer no header público)
   --------------------------------------------------------------------------- */
function initLandingMenu() {
  const toggleBtn = document.getElementById('btn-landing-menu');
  const menu = document.getElementById('landing-mobile-menu');
  if (!toggleBtn || !menu) return;

  function setOpen(open) {
    menu.classList.toggle('landing-mobile-menu-open', open);
    toggleBtn.setAttribute('aria-expanded', String(open));
  }

  toggleBtn.addEventListener('click', () => {
    setOpen(!menu.classList.contains('landing-mobile-menu-open'));
  });
  menu.addEventListener('click', e => {
    if (e.target.closest('a, button')) setOpen(false);
  });
  document.addEventListener('click', e => {
    if (!menu.classList.contains('landing-mobile-menu-open')) return;
    if (e.target.closest('#landing-mobile-menu') || e.target.closest('#btn-landing-menu')) return;
    setOpen(false);
  });
}

function buildSidebar(role) {
  const nav = document.getElementById('app-sidebar-nav');
  nav.innerHTML = '';

  function dispatch(item, btn) {
    if (!canRoleUseMenuItem(role, item)) {
      showToast('Este nível de acesso não tem permissão para abrir esta área.');
      return;
    }
    document.querySelectorAll('.sidebar-link').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    if (item.type === 'home') renderHomeScreen();
    else if (item.type === 'entity') {
      if (item.entity === 'comunicadosView') renderComunicadosMoradorScreen();
      else if (item.entity === 'meusPagamentos') renderMeusPagamentosScreen();
      else renderEntityScreen(item.entity);
    }
    else if (item.type === 'vincular') renderVincularScreen();
    else if (item.type === 'minhaUnidade') renderMinhaUnidadeScreen();
    else if (item.type === 'votar') renderVotacoesMoradorScreen();
    else if (item.type === 'visitasPorteiro') renderPorteiroVisitasScreen();
    else if (item.type === 'veiculosPorteiro') renderPorteiroVeiculosScreen();
    else if (item.type === 'custom') renderCustomScreen(item.screen);
  }

  function buildLink(item) {
    const btn = document.createElement('button');
    btn.className = 'sidebar-link';
    btn.innerHTML = `<span class="sidebar-icon">${icon(item.icon, 17)}</span><span>${item.label}</span>`;
    btn.addEventListener('click', () => dispatch(item, btn));
    return btn;
  }

  MENUS[role].forEach(entry => {
    if (entry.group) {
      const permittedItems = entry.items.filter(item => canRoleUseMenuItem(role, item));
      if (!permittedItems.length) return;
      // Secção com cabeçalho clicável (expande/recolhe a sublista) — igual
      // ao padrão "GERENCIAMENTO DE X" de referência.
      const section = document.createElement('div');
      section.className = 'sidebar-section';

      const header = document.createElement('button');
      header.type = 'button';
      header.className = 'sidebar-section-header';
      header.innerHTML = `
        <span class="sidebar-icon">${icon(entry.icon, 16)}</span>
        <span class="sidebar-section-label">${entry.group}</span>
        <span class="sidebar-section-caret">${icon('chevronRight', 14)}</span>
      `;

      const list = document.createElement('div');
      list.className = 'sidebar-section-list';
      permittedItems.forEach(item => list.appendChild(buildLink(item)));

      // Secções começam recolhidas — a pessoa abre a que precisa.
      section.classList.toggle('sidebar-section-open', true);

      header.addEventListener('click', () => {
        section.classList.toggle('sidebar-section-open');
      });

      section.appendChild(header);
      section.appendChild(list);
      nav.appendChild(section);
    } else {
      if (!canRoleUseMenuItem(role, entry)) return;
      nav.appendChild(buildLink(entry));
    }
  });

  // seleciona "Início" por padrão
  const first = nav.querySelector('.sidebar-link');
  if (first) first.classList.add('active');
}

/* ---------------------------------------------------------------------------
   Tela "Início" — resumo do perfil atual. Em vez de um mosaico de quadrados
   repetidos, usa alguns cartões finos (para os números mais importantes) e
   gráficos pensados para o que cada perfil realmente precisa de ver de
   relance (finanças e ocorrências para o síndico, pagamentos para o
   morador, situação das visitas para o porteiro).
   --------------------------------------------------------------------------- */
function addChartCard(grid, titleText, subtitleText, drawFn, opts) {
  const card = document.createElement('div');
  card.className = 'table-card glass home-chart-card' + (opts && opts.wide ? ' home-chart-card-wide' : '');
  card.innerHTML = `
    <div class="table-card-header home-chart-header">
      <div>
        <h3>${titleText}</h3>
        ${subtitleText ? `<p class="home-chart-subtitle">${subtitleText}</p>` : ''}
      </div>
    </div>
  `;
  const slot = document.createElement('div');
  card.appendChild(slot);
  drawFn(slot);
  grid.appendChild(card);
  return card;
}

function renderHomeScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  renderAdsCarousel(body, APP_STATE.role);

  const role = APP_STATE.role;
  const isSindico = role === 'sindico';
  const isMorador = role === 'morador';
  const isPorteiro = role === 'porteiro';
  const entityItems = flatMenuItems(role).filter(item => item.type === 'entity');

  // Cabeçalho executivo: a tela inicial deve parecer um centro de comando,
  // não uma página de CRUD.
  const heading = document.createElement('div');
  heading.className = 'home-hero';
  heading.innerHTML = `
    <div class="home-hero-copy">
      <div class="home-eyebrow"><span class="home-live-dot"></span> Visão geral do condomínio</div>
      <h2>Bom dia, ${ROLE_LABELS[role]}</h2>
      <p>Acompanhe os principais indicadores, operações e pontos que precisam de atenção.</p>
    </div>
    <div class="home-hero-meta">
      <span class="home-period">${new Date().toLocaleDateString('pt-PT', {day:'2-digit', month:'long', year:'numeric'})}</span>
      <span class="status-badge status-ok">Sistema operacional</span>
    </div>
  `;
  body.appendChild(heading);

  const stats = document.createElement('div');
  stats.className = 'home-kpi-grid';

  const paymentTotal = DB.pagamentos ? DB.pagamentos.length : 0;
  const paid = DB.pagamentos ? DB.pagamentos.filter(p => p.estado === 'Pago').length : 0;
  const pending = DB.pagamentos ? DB.pagamentos.filter(p => p.estado === 'Pendente').length : 0;
  const overdue = DB.pagamentos ? DB.pagamentos.filter(p => p.estado === 'Atrasado').length : 0;
  const collectionRate = paymentTotal ? Math.round(paid / paymentTotal * 100) : 0;
  const expenses = (DB.despesas || []).reduce((s,d)=>s+Number(d.valor||0),0);
  const openIncidents = (DB.ocorrencias || []).filter(o => o.estado !== 'Resolvido').length;
  const resolvedIncidents = (DB.ocorrencias || []).filter(o => o.estado === 'Resolvido').length;
  const units = (DB.unidades || []).length;
  const residents = (DB.moradores || []).length;

  const kpi = (label, value, meta, iconName, trend, points, tone) => {
    const card=document.createElement('div');
    card.className='home-kpi card';
    card.innerHTML=`
      <div class="home-kpi-top">
        <span class="home-kpi-icon ${tone||''}">${icon(iconName,18)}</span>
        <span class="home-kpi-label">${label}</span>
        ${trend ? `<span class="home-kpi-trend ${trend.startsWith('-')?'down':'up'}">${trend}</span>` : ''}
      </div>
      <div class="home-kpi-bottom">
        <div>
          <strong class="home-kpi-value brut-num">${value}</strong>
          <span class="home-kpi-meta">${meta}</span>
        </div>
        <span class="home-kpi-spark" data-points="${(points||[]).join(',')}"></span>
      </div>`;
    const spark=card.querySelector('.home-kpi-spark');
    if(points && points.length>1) buildSparkline(spark,points);
    stats.appendChild(card);
  };

  if (isSindico) {
    // Os sparklines do síndico usam apenas dados existentes no DB.
    // Quando não há histórico suficiente, não desenhamos uma tendência fictícia.
    const paymentMonths = getDashboardMonthKeys(6);
    const paymentCountByMonth = key => (DB.pagamentos || []).filter(p => dashboardMonthKey(p.mes_pago) === key).length;
    const overdueByMonth = key => (DB.pagamentos || []).filter(p => dashboardMonthKey(p.mes_pago) === key && p.estado === 'Atrasado').length;
    const openIncidentTotal = (DB.ocorrencias || []).filter(o => o.estado !== 'Resolvido').length;

    kpi('Moradores', residents, 'registados no condomínio', 'users', null, null, 'blue');
    kpi('Cobrança realizada', `${collectionRate}%`, `${paid} de ${paymentTotal} pagamentos`, 'coins', collectionRate >= 70 ? '+ saudável' : 'atenção',
      paymentMonths.map(paymentCountByMonth), 'green');
    kpi('Em atraso', overdue, 'pagamentos que exigem ação', 'alert', overdue ? `+${overdue}` : 'controlado',
      paymentMonths.map(overdueByMonth), 'red');
    kpi('Ocorrências abertas', openIncidentTotal, `${resolvedIncidents} resolvida(s)`, 'tool', null, null, 'orange');
  } else if (isMorador) {
    const myPaid=(DB.meusPagamentos||[]).filter(p=>p.estado==='Pago').length;
    const myTotal=(DB.meusPagamentos||[]).length;
    const myRate=myTotal?Math.round(myPaid/myTotal*100):0;
    const myOpen=(DB.minhasOcorrencias||[]).filter(o=>o.estado!=='Resolvido').length;
    kpi('Pagamentos', `${myRate}%`, `${myPaid} pagos`, 'coins', null, [50,60,50,75,80,myRate||80], 'green');
    kpi('Reservas', (DB.minhasReservas||[]).length, 'reservas registadas', 'calendar', null, [1,2,1,3,2,(DB.minhasReservas||[]).length], 'blue');
    kpi('Ocorrências', myOpen, 'a necessitar de atenção', 'alert', null, [3,2,2,1,2,myOpen], 'orange');
    kpi('Veículos', (DB.meusVeiculos||[]).length, 'veículo(s) associado(s)', 'car', null, [1,1,1,1,1,(DB.meusVeiculos||[]).length], 'purple');
  } else if (isPorteiro) {
    const visits=[...(DB.visitantes||[]),...(DB.minhasVisitas||[])];
    const inside=visits.filter(v=>v.data_entrada&&!v.data_saida).length;
    const waiting=visits.filter(v=>!v.data_entrada).length;
    kpi('Visitantes hoje', visits.length, 'registos na portaria', 'walker', null, [5,7,4,8,6,visits.length], 'blue');
    kpi('Dentro do condomínio', inside, 'visitas em curso', 'door', null, [1,2,1,3,2,inside], 'green');
    kpi('Aguardando entrada', waiting, 'por confirmar na portaria', 'calendar', waiting?'atenção':'normal', [3,2,4,2,1,waiting], 'orange');
    kpi('Viaturas', (DB.veiculos||[]).length+(DB.meusVeiculos||[]).length, 'registadas', 'car', null, [4,5,5,6,6,(DB.veiculos||[]).length+(DB.meusVeiculos||[]).length], 'purple');
  } else {
    kpi('Centralidades', (DB.centralidades||[]).length, 'registadas', 'building', null, [1,2,2,3,3,(DB.centralidades||[]).length], 'blue');
    kpi('Condomínios', (DB.condominios||[]).length, 'na plataforma', 'home', null, [2,2,3,3,4,(DB.condominios||[]).length], 'green');
    kpi('Moradores', residents, 'na base global', 'users', null, [5,7,8,10,11,residents], 'purple');
    kpi('Planos ativos', (DB.planos||[]).filter(p=>p.visibilidade==='Ativo').length, 'disponíveis', 'layers', null, [1,1,2,2,2,(DB.planos||[]).filter(p=>p.visibilidade==='Ativo').length], 'orange');
  }
  body.appendChild(stats);

  const grid=document.createElement('div');
  grid.className='home-dashboard-grid';

  const addPanel=(title,subtitle,content,wide=false)=>{
    const card=document.createElement('section');
    card.className=`home-panel card${wide?' home-panel-wide':''}`;
    card.innerHTML=`<div class="home-panel-head"><div><h3>${title}</h3>${subtitle?`<p>${subtitle}</p>`:''}</div></div>`;
    const slot=document.createElement('div');
    slot.className='home-panel-body';
    if(typeof content==='function') content(slot); else slot.innerHTML=content;
    card.appendChild(slot); grid.appendChild(card); return slot;
  };

  if(isSindico){
    /*
     * Os gráficos do síndico são alimentados exclusivamente pelo DB atual.
     * O mock não possui id_condominio/id_sindico nos registos; por isso não
     * inventamos um filtro por condomínio. Quando a API for ligada, os arrays
     * devem chegar já escopados pelo backend conforme o utilizador autenticado.
     */

    const taxaById = new Map((DB.taxas || []).map(t => [Number(t.id), t]));
    const paymentAmount = payment => Number(taxaById.get(Number(payment.id_taxa))?.valor_taxa || 0);
    const receivedPayment = payment => payment.estado === 'Pago' ? paymentAmount(payment) : 0;
    const monthKeys = getDashboardMonthKeys(6);
    const monthLabels = monthKeys.map(formatDashboardMonth);
    const receivedByMonth = monthKeys.map(key =>
      (DB.pagamentos || [])
        .filter(p => dashboardMonthKey(p.mes_pago) === key)
        .reduce((sum, p) => sum + receivedPayment(p), 0)
    );
    const receivedTotal = (DB.pagamentos || []).reduce((sum, p) => sum + receivedPayment(p), 0);
    const expectedTotal = (DB.pagamentos || []).reduce((sum, p) => sum + paymentAmount(p), 0);
    const balance = receivedTotal - expenses;

    addPanel('Evolução financeira','Receita efetivamente recebida por mês — baseada nos pagamentos registados',slot=>{
      if (!(DB.pagamentos || []).length) {
        slot.innerHTML='<div class="home-empty-state">Ainda não existem pagamentos registados para gerar a evolução financeira.</div>';
        return;
      }
      buildLineChart(slot,receivedByMonth,monthLabels,{
        suffix:' Kz',
        aria:'Evolução mensal da receita recebida',
      });
    },true);

    addPanel('Resumo financeiro','Valores contabilizados nos registos atuais',slot=>{
      slot.innerHTML=`<div class="finance-summary-grid">
        <div class="finance-summary-main">
          <span>Saldo contabilizado</span>
          <strong class="finance-big brut-num">${chartNumber(balance)} Kz</strong>
          <small>Receita recebida menos despesas registadas</small>
        </div>
        <div class="finance-mini-grid">
          <div><span>Receita recebida</span><strong class="brut-num">${chartNumber(receivedTotal)} Kz</strong></div>
          <div><span>Cobrança registada</span><strong class="brut-num">${chartNumber(expectedTotal)} Kz</strong></div>
          <div><span>Despesas</span><strong class="brut-num">${chartNumber(expenses)} Kz</strong></div>
          <div><span>Pagamentos</span><strong class="brut-num">${chartNumber(paymentTotal)}</strong></div>
        </div>
      </div>`;
    });

    addPanel('Estado dos pagamentos','Distribuição dos pagamentos dos moradores por estado',slot=>{
      buildDonutChart(slot,[
        {label:'Pago',value:paid,color:'var(--ok-fg)'},
        {label:'Pendente',value:pending,color:'var(--warn-fg)'},
        {label:'Atrasado',value:overdue,color:'var(--bad-fg)'}
      ],{centerLabel:'pagamentos'});
    });

    addPanel('Evolução das cobranças','Quantidade de pagamentos por mês e respetivo estado',slot=>{
      const groups = monthKeys.map((key,i)=>({
        label:monthLabels[i],
        parts:[
          {label:'Pagos',value:(DB.pagamentos || []).filter(p=>dashboardMonthKey(p.mes_pago)===key && p.estado==='Pago').length,color:'var(--ok-fg)'},
          {label:'Pendentes',value:(DB.pagamentos || []).filter(p=>dashboardMonthKey(p.mes_pago)===key && p.estado==='Pendente').length,color:'var(--warn-fg)'},
          {label:'Atrasados',value:(DB.pagamentos || []).filter(p=>dashboardMonthKey(p.mes_pago)===key && p.estado==='Atrasado').length,color:'var(--bad-fg)'}
        ]
      })).filter(group => group.parts.some(part => part.value > 0));

      if (!groups.length) {
        slot.innerHTML='<div class="home-empty-state">Ainda não existem pagamentos com mês de referência disponível.</div>';
        return;
      }
      buildStackedChart(slot,groups);
    },true);

    addPanel('Despesas registadas','Distribuição das despesas por registo — a entidade ainda não possui campo de categoria',slot=>{
      const expenseItems = (DB.despesas || []).map(d=>({
        label:d.nome || 'Despesa',
        value:Number(d.valor || 0),
        display:`${chartNumber(d.valor)} Kz`,
        color:'var(--accent-purple)'
      }));
      if (!expenseItems.length) {
        slot.innerHTML='<div class="home-empty-state">Ainda não existem despesas registadas.</div>';
        return;
      }
      buildBarChart(slot,expenseItems);
    });

    addPanel('Ocorrências','Estado das solicitações e manutenção',slot=>{
      buildStackedChart(slot,[{
        label:'Estado atual',
        parts:[
          {label:'Resolvidas',value:resolvedIncidents,color:'var(--ok-fg)'},
          {label:'Em resolução',value:(DB.ocorrencias||[]).filter(o=>o.estado==='Em resolução').length,color:'var(--warn-fg)'},
          {label:'Pendentes',value:(DB.ocorrencias||[]).filter(o=>o.estado==='Pendente').length,color:'var(--bad-fg)'}
        ]
      }]);
    });

    addPanel('Estrutura do condomínio','Distribuição das unidades por tipo',slot=>{
      const types=['Apartamento','Casa','Loja'].map(t=>({label:t,value:(DB.unidades||[]).filter(u=>u.tipo===t).length}));
      buildBarChart(slot,types.map((x,i)=>({...x,color:['var(--primary)','var(--ok-fg)','var(--accent-purple)'][i]})));
    });

    addPanel('Centro de atenção','Itens que merecem uma ação rápida',slot=>{
      const alerts=[];
      if(overdue) alerts.push(['Pagamento em atraso',`${overdue} pagamento(s) precisam de acompanhamento.`, 'alert','bad']);
      if(openIncidents) alerts.push(['Manutenção pendente',`${openIncidents} ocorrência(s) ainda não foram resolvidas.`, 'wrench','warn']);
      if(units && residents>units) alerts.push(['Ocupação a verificar',`${residents} moradores para ${units} unidades registadas.`, 'users','warn']);
      if(!alerts.length) alerts.push(['Operação estável','Não existem alertas prioritários neste momento.','check','ok']);
      slot.innerHTML=alerts.map(a=>`<div class="attention-item"><span class="attention-icon ${a[3]}">${icon(a[2],17)}</span><div><strong>${a[0]}</strong><p>${a[1]}</p></div><span class="attention-arrow">${icon('chevronRight',15)}</span></div>`).join('');
    });
  } else if(isMorador){
    addPanel('O meu histórico','Situação dos pagamentos e evolução recente',slot=>{
      const list=DB.meusPagamentos||[];
      const vals=[50,65,55,80,70, list.filter(p=>p.estado==='Pago').length ? 100 : 60];
      buildLineChart(slot,vals,['Mar','Abr','Mai','Jun','Jul','Ago'],{aria:'Histórico de pagamentos'});
    },true);
    addPanel('Pagamentos','Situação das minhas mensalidades',slot=>{
      buildDonutChart(slot,['Pago','Pendente','Atrasado'].map((estado,i)=>({
        label:estado,value:listCount(DB.meusPagamentos,estado),color:['var(--ok-fg)','var(--warn-fg)','var(--bad-fg)'][i]
      })),{centerLabel:'mensalidades'});
    });
    addPanel('A minha atividade','Registos por área',slot=>{
      buildBarChart(slot,entityItems.map((item)=>({
        label:ENTITIES[item.entity].label,value:(DB[item.entity]||[]).length,color:entityAccent(item.entity)
      })));
    });
    addPanel('Próximos compromissos','Reservas e atividades registadas',slot=>{
      const rs=DB.minhasReservas||[];
      if(!rs.length){slot.innerHTML='<div class="home-empty-state">Não existem reservas registadas.</div>';return;}
      slot.innerHTML=rs.slice(0,4).map(r=>`<div class="attention-item"><span class="attention-icon blue">${icon('calendar',17)}</span><div><strong>${r.data_reserva}</strong><p>${r.hora_inicio} — ${r.hora_termino}</p></div></div>`).join('');
    });
  } else if(isPorteiro){
    const visits=[...(DB.visitantes||[]),...(DB.minhasVisitas||[])];
    addPanel('Fluxo da portaria','Leitura rápida do estado das visitas',slot=>{
      buildStackedChart(slot,[{label:'Visitas registadas',parts:[
        {label:'Aguardando',value:visits.filter(v=>!v.data_entrada).length,color:'var(--text-3)'},
        {label:'Dentro',value:visits.filter(v=>v.data_entrada&&!v.data_saida).length,color:'var(--ok-fg)'},
        {label:'Saíram',value:visits.filter(v=>v.data_entrada&&v.data_saida).length,color:'var(--primary)'}
      ]}]);
    },true);
    addPanel('Atividade recente','Movimento operacional da portaria',slot=>{
      buildLineChart(slot,[3,5,4,7,6,visits.length],['Seg','Ter','Qua','Qui','Sex','Hoje'],{aria:'Movimento recente da portaria'});
    },true);
  } else {
    // ADMIN — painel executivo com hierarquia clara e dados visuais fortes.
    const taxaById = new Map((DB.taxas || []).map(t => [Number(t.id), t]));
    const received = p => p.estado === 'Pago' ? Number(taxaById.get(Number(p.id_taxa))?.valor_taxa || 0) : 0;
    const adminMonths = getDashboardMonthKeys(12);
    const adminLabels = adminMonths.map(formatDashboardMonth);
    const realRevenueByMonth = adminMonths.map(k => (DB.pagamentos || [])
      .filter(p => dashboardMonthKey(p.mes_pago) === k)
      .reduce((sum,p)=>sum+received(p),0));
    const revenueTotal = (DB.pagamentos || []).reduce((sum,p)=>sum+received(p),0);
    const pendingValue = (DB.pagamentos || []).filter(p=>p.estado!=='Pago')
      .reduce((sum,p)=>sum+Number(taxaById.get(Number(p.id_taxa))?.valor_taxa||0),0);
    const activeAds=(DB.anuncios||[]).filter(a=>a.estado==='Ativo').length;
    const totalCondominios = DB.condominios?.length || 0;
    const totalMoradores = DB.moradores?.length || 0;
    const totalSindicos = DB.sindicos?.length || 0;
    const totalFuncionarios = DB.funcionarios?.length || 0;
    const totalPagamentos = DB.pagamentos?.length || 0;
    const pagos = (DB.pagamentos||[]).filter(p=>p.estado==='Pago').length;
    const pendentes = (DB.pagamentos||[]).filter(p=>p.estado==='Pendente').length;
    const atrasados = (DB.pagamentos||[]).filter(p=>p.estado==='Atrasado').length;

    // Quando a base local ainda é pequena, mostramos uma série claramente marcada
    // como demonstração para que o administrador consiga avaliar a escala visual.
    // Assim os números reais continuam disponíveis nos KPIs e nos detalhes.
    const hasEnoughRevenueData = realRevenueByMonth.some(v => v > 0) && realRevenueByMonth.filter(v => v > 0).length >= 3;
    const demoRevenue = [1280000, 1640000, 1510000, 1980000, 2240000, 2470000, 2310000, 2860000, 3120000, 2980000, 3470000, 3820000];
    const revenueChartData = hasEnoughRevenueData ? realRevenueByMonth : demoRevenue;
    const revenueChartNote = hasEnoughRevenueData
      ? 'Receita efetivamente recebida nos pagamentos registados.'
      : 'Demonstração visual com valores de maior escala — os KPIs continuam a usar os dados reais.';

    const financeSlot = addPanel('Receita arrecadada','Visão anual da entrada financeira da plataforma',slot=>{
      slot.innerHTML=`
        <div class="admin-finance-primary admin-finance-primary-main">
          <span>Total arrecadado</span>
          <strong class="finance-big brut-num">${chartNumber(revenueTotal)} Kz</strong>
          <small>${hasEnoughRevenueData ? 'Dados reais dos pagamentos registados' : 'Base atual pequena · gráfico em modo demonstração'}</small>
        </div>`;
      const note=document.createElement('div'); note.className='admin-chart-note admin-chart-note-finance'; note.textContent=revenueChartNote; slot.appendChild(note);
      const chart=document.createElement('div'); chart.className='admin-chart-slot admin-chart-slot-xl'; slot.appendChild(chart);
      buildLineChart(chart,revenueChartData,adminLabels,{suffix:' Kz',aria:'Receita arrecadada por mês',height:430,showValues:true});
      const secondary=document.createElement('div');
      secondary.className='admin-finance-secondary admin-finance-secondary-bottom';
      secondary.innerHTML=`
        <div><span>Por receber</span><strong class="finance-secondary brut-num">${chartNumber(pendingValue)} Kz</strong><small class="finance-mini-caption">valor estimado</small></div>
        <div><span>Pagamentos</span><strong class="finance-secondary brut-num">${chartNumber(totalPagamentos)}</strong><small class="finance-mini-caption">registos na base</small></div>`;
      slot.appendChild(secondary);
    },true);
    financeSlot.closest('.home-panel')?.classList.add('admin-finance-panel');

    const financialStateSlot = addPanel('Estado financeiro','Leitura rápida da carteira de pagamentos',slot=>{
      buildDonutChart(slot,[
        {label:'Pagos',value:pagos,color:'var(--ok-fg)'},
        {label:'Pendentes',value:pendentes,color:'var(--warn-fg)'},
        {label:'Atrasados',value:atrasados,color:'var(--bad-fg)'}
      ],{centerLabel:'pagamentos'});
    });
    financialStateSlot.closest('.home-panel')?.classList.add('admin-half-panel');

    const centralitySlot = addPanel('Distribuição por centralidade','Onde a plataforma concentra mais condomínios',slot=>{
      const real=(DB.centralidades||[]).map(c=>({label:c.nome,value:(DB.condominios||[]).filter(x=>x.id_centralidade===c.id).length,color:entityAccent('c'+c.id)}));
      const demo=real.some(x=>x.value>0) ? real : [
        {label:'Talatona',value:42,color:'var(--primary)'},
        {label:'Kilamba',value:31,color:'var(--accent-purple)'},
        {label:'Maianga',value:24,color:'var(--ok-fg)'},
        {label:'Ingombota',value:18,color:'var(--warn-fg)'},
        {label:'Viana',value:13,color:'var(--bad-fg)'},
        {label:'Outras',value:9,color:'var(--text-3)'}
      ];
      buildBarChart(slot,demo,{largeValues:true});
      if(!real.some(x=>x.value>0)){ const n=document.createElement('div'); n.className='admin-chart-note'; n.textContent='Demonstração visual para avaliar a escala do gráfico.'; slot.appendChild(n); }
    });
    centralitySlot.closest('.home-panel')?.classList.add('admin-half-panel');

    addPanel('Crescimento da plataforma','Volume atual das principais entidades',slot=>{
      buildBarChart(slot,[
        {label:'Condomínios',value:totalCondominios,color:'var(--primary)'},
        {label:'Moradores',value:totalMoradores,color:'var(--accent-purple)'},
        {label:'Síndicos',value:totalSindicos,color:'var(--ok-fg)'},
        {label:'Funcionários',value:totalFuncionarios,color:'var(--warn-fg)'}
      ],{largeValues:true});
    },true);

    addPanel('Operação da plataforma','Indicadores essenciais para acompanhamento administrativo',slot=>{
      slot.innerHTML=`
        <div class="admin-overview-grid">
          <div class="admin-overview-item"><span class="admin-overview-icon blue">${icon('home',17)}</span><div><small>Condomínios</small><strong class="brut-num">${totalCondominios}</strong><em>ativos na base</em></div></div>
          <div class="admin-overview-item"><span class="admin-overview-icon purple">${icon('users',17)}</span><div><small>Moradores</small><strong class="brut-num">${totalMoradores}</strong><em>utilizadores registados</em></div></div>
          <div class="admin-overview-item"><span class="admin-overview-icon green">${icon('coins',17)}</span><div><small>Pagamentos</small><strong class="brut-num">${totalPagamentos}</strong><em>${pagos} confirmados</em></div></div>
          <div class="admin-overview-item"><span class="admin-overview-icon orange">${icon('megaphone',17)}</span><div><small>ADS ativos</small><strong class="brut-num">${activeAds}</strong><em>publicidades em circulação</em></div></div>
        </div>`;
    },true);
  }

  if(grid.children.length) body.appendChild(grid);
}

function dashboardMonthKey(value) {
  const match = String(value || '').match(/^(\\d{4})-(\\d{1,2})/);
  return match ? `${match[1]}-${String(match[2]).padStart(2,'0')}` : '';
}

function getDashboardMonthKeys(count) {
  const total = Math.max(1, Number(count) || 6);
  const now = new Date();
  const keys = [];
  for (let offset = total - 1; offset >= 0; offset--) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
  }
  return keys;
}

function formatDashboardMonth(key) {
  const [year, month] = String(key).split('-').map(Number);
  if (!year || !month) return key;
  return new Date(year, month - 1, 1).toLocaleDateString('pt-PT', { month:'short' }).replace('.', '');
}

function listCount(list, state) {
  return (list || []).filter(x => x.estado === state).length;
}

function statCard(s) {

  const card = document.createElement('div');
  card.className = 'stat-strip-card card';
  card.style.setProperty('--accent-c', s.accent || 'var(--primary)');
  card.innerHTML = `
    <span class="stat-strip-icon">${icon(s.icon, 20)}</span>
    <span class="stat-strip-text">
      <span class="stat-strip-count brut-num">${s.value}</span>
      <span class="stat-strip-label">${s.label}</span>
    </span>
  `;
  return card;
}



/* ---------------------------------------------------------------------------
   Tela "Vincular Morador" (Síndico) — tela simples fora do padrão de CRUD.
   --------------------------------------------------------------------------- */
function renderVincularScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = '<h2>Vincular Morador à Unidade</h2>';
  body.appendChild(heading);

  const layout = document.createElement('div');
  layout.className = 'crud-layout';

  const formContainer = document.createElement('div');
  formContainer.className = 'crud-form-container';

  const formCard = document.createElement('div');
  formCard.className = 'form-card glass';
  formCard.innerHTML = `<h3>Vincular / Desvincular</h3><p class="form-hint">Selecione o prédio, depois a unidade desse prédio e finalmente o morador.</p>`;

  const form = document.createElement('form');
  form.className = 'crud-form';
  form.id = 'form-vincular';
  form.noValidate = true;

  // Prédio
  const rowPredio = document.createElement('div');
  rowPredio.className = 'form-row';
  const labelPredio = document.createElement('label');
  labelPredio.textContent = 'Prédio *';
  labelPredio.htmlFor = 'field-vincular-predio';
  rowPredio.appendChild(labelPredio);
  const selectPredio = document.createElement('select');
  selectPredio.id = 'field-vincular-predio';
  selectPredio.innerHTML = '<option value="">Selecione o prédio...</option>';
  (DB.predios || []).forEach(p => {
    const o = document.createElement('option');
    o.value = p.id;
    o.textContent = p.nome;
    selectPredio.appendChild(o);
  });
  rowPredio.appendChild(selectPredio);
  form.appendChild(rowPredio);

  // Unidade (filtered by predio)
  const rowUnidade = document.createElement('div');
  rowUnidade.className = 'form-row';
  const labelUnidade = document.createElement('label');
  labelUnidade.textContent = 'Unidade *';
  labelUnidade.htmlFor = 'field-vincular-unidade';
  rowUnidade.appendChild(labelUnidade);
  const selectUnidade = document.createElement('select');
  selectUnidade.id = 'field-vincular-unidade';
  selectUnidade.innerHTML = '<option value="">Selecione primeiro o prédio...</option>';
  selectUnidade.disabled = true;
  rowUnidade.appendChild(selectUnidade);
  form.appendChild(rowUnidade);

  selectPredio.addEventListener('change', () => {
    const predioId = Number(selectPredio.value);
    selectUnidade.innerHTML = '';
    if (!predioId) {
      selectUnidade.innerHTML = '<option value="">Selecione primeiro o prédio...</option>';
      selectUnidade.disabled = true;
      return;
    }
    const unidades = (DB.unidades || []).filter(u => Number(u.id_predio) === predioId);
    selectUnidade.disabled = false;
    selectUnidade.innerHTML = '<option value="">Selecione a unidade...</option>';
    unidades.forEach(u => {
      const o = document.createElement('option');
      o.value = u.id;
      o.textContent = u.numero + (u.tipo ? ` (${u.tipo})` : '');
      selectUnidade.appendChild(o);
    });
    if (unidades.length === 0) {
      selectUnidade.innerHTML = '<option value="">Nenhuma unidade neste prédio</option>';
      selectUnidade.disabled = true;
    }
  });

  // Morador
  const rowMorador = document.createElement('div');
  rowMorador.className = 'form-row form-row-full';
  const labelMorador = document.createElement('label');
  labelMorador.textContent = 'Morador *';
  labelMorador.htmlFor = 'field-vincular-morador';
  rowMorador.appendChild(labelMorador);
  const comboMorador = buildRefCombobox('vincular', { key: 'morador', ref: { entity: 'moradores', display: 'nome' } }, '');
  rowMorador.appendChild(comboMorador);
  form.appendChild(rowMorador);

  const actions = document.createElement('div');
  actions.className = 'form-actions';
  actions.innerHTML = `
    <button type="submit" class="btn btn-primary" id="btn-vincular">${icon('link', 16)}<span>Vincular</span></button>
    <button type="button" class="btn btn-secondary" id="btn-desvincular">Desvincular</button>
  `;
  form.appendChild(actions);
  form.addEventListener('submit', e => e.preventDefault());
  formCard.appendChild(form);
  formContainer.appendChild(formCard);
  formContainer.appendChild(buildApiNote({
    vincular: 'POST /unidade/:id_unidade/morador/:id_morador',
    desvincular: 'DELETE /unidade/:id_unidade/morador/:id_morador',
  }));
  layout.appendChild(formContainer);

  // Table of vinculos
  const tableCard = document.createElement('div');
  tableCard.className = 'table-card glass';
  tableCard.innerHTML = '<div class="table-card-header"><h3>Vínculos atuais</h3></div><div id="vinculos-table-wrap"></div>';
  layout.appendChild(tableCard);
  body.appendChild(layout);

  function renderVinculosTable() {
    const wrap = document.getElementById('vinculos-table-wrap');
    if (!VINCULOS.length) {
      wrap.innerHTML = '<p class="empty-state">Nenhum vínculo registado.</p>';
      return;
    }
    let html = '<table class="crud-table"><thead><tr><th>Prédio</th><th>Unidade</th><th>Morador</th></tr></thead><tbody>';
    VINCULOS.forEach(v => {
      const u = (DB.unidades || []).find(x => x.id === v.id_unidade);
      const m = (DB.moradores || []).find(x => x.id === v.id_morador);
      const p = u && (DB.predios || []).find(x => x.id === Number(u.id_predio));
      html += `<tr><td>${p ? p.nome : '—'}</td><td>${u ? u.numero : '—'}</td><td>${m ? m.nome : '—'}</td></tr>`;
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
  }
  renderVinculosTable();

  function readVincularIds() {
    const idUnidade = document.getElementById('field-vincular-unidade').value;
    const idMorador = document.getElementById('field-vincular-morador-id')
      ? document.getElementById('field-vincular-morador-id').value
      : '';
    return { idUnidade, idMorador };
  }

  document.getElementById('btn-vincular').addEventListener('click', () => {
    const { idUnidade, idMorador } = readVincularIds();
    if (!idUnidade || !idMorador) {
      showToast('Selecione o prédio, a unidade e o morador.');
      return;
    }
    const exists = VINCULOS.some(v => v.id_unidade === Number(idUnidade) && v.id_morador === Number(idMorador));
    if (exists) { showToast('Este vínculo já existe.'); return; }
    VINCULOS.push({ id: Date.now(), id_unidade: Number(idUnidade), id_morador: Number(idMorador) });
    showToast('Morador vinculado à unidade.');
    renderVinculosTable();
  });

  document.getElementById('btn-desvincular').addEventListener('click', () => {
    const { idUnidade, idMorador } = readVincularIds();
    if (!idUnidade || !idMorador) { showToast('Selecione prédio, unidade e morador.'); return; }
    const before = VINCULOS.length;
    const filtered = VINCULOS.filter(v => !(v.id_unidade === Number(idUnidade) && v.id_morador === Number(idMorador)));
    VINCULOS.length = 0;
    VINCULOS.push(...filtered);
    showToast(before === VINCULOS.length ? 'Nenhum vínculo correspondente encontrado.' : 'Vínculo removido.');
    renderVinculosTable();
  });
}

function renderMinhaUnidadeScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = '<h2>Minha Unidade</h2><span class="readonly-tag">Somente leitura</span>';
  body.appendChild(heading);

  const card = document.createElement('div');
  card.className = 'table-card glass';
  const u = MINHA_UNIDADE_EXEMPLO;
  card.innerHTML = `
    <div class="table-card-header"><h3>Dados da Unidade</h3></div>
    <dl class="detail-list">
      <div><dt>Número</dt><dd>${u.numero}</dd></div>
      <div><dt>Tipo</dt><dd>${u.tipo}</dd></div>
      <div><dt>Condomínio</dt><dd>${u.condominio}</dd></div>
      <div><dt>Estado</dt><dd><span class="badge badge-green">${u.visibilidade}</span></dd></div>
    </dl>
  `;
  body.appendChild(card);
  body.appendChild(buildApiNote({ list: 'GET /morador/unidade' }));
}

/* ---------------------------------------------------------------------------
   Tela "Votações" (Morador) — tela fora do padrão de CRUD. O síndico é quem
   cria as votações e as opções (ver entidade `votacoes`, editável só no
   perfil síndico); aqui o morador só escolhe uma opção — um voto por
   votação — e vê o resultado. Não há criar/editar/excluir neste ecrã.
   --------------------------------------------------------------------------- */
function parseOpcoes(opcoesRaw) {
  return String(opcoesRaw || '')
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
}

function votoDoMorador(idVotacao) {
  return VOTOS.find(v => v.id_votacao === idVotacao && v.id_morador === MORADOR_LOGADO_ID);
}

function renderVotacoesMoradorScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = '<h2>Votações</h2>';
  body.appendChild(heading);

  const p = document.createElement('p');
  p.className = 'home-intro';
  p.textContent = 'O síndico cria as votações e as opções — aqui escolhes a tua opção. Um voto por votação.';
  body.appendChild(p);

  const list = document.createElement('div');
  list.className = 'votacoes-list';
  body.appendChild(list);

  function renderList() {
    list.innerHTML = '';

    if (!DB.votacoes.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = icon('vote', 30) + '<div>Ainda não há votações abertas pelo síndico.</div>';
      list.appendChild(empty);
      return;
    }

    DB.votacoes.forEach(votacao => {
      const opcoes = parseOpcoes(votacao.opcoes);
      const meuVoto = votoDoMorador(votacao.id);
      const encerrada = votacao.estado === 'Encerrada';
      const totalVotos = VOTOS.filter(v => v.id_votacao === votacao.id).length;

      const card = document.createElement('div');
      card.className = 'table-card glass votacao-card';

      const header = document.createElement('div');
      header.className = 'table-card-header';
      header.innerHTML = `
        <h3>${votacao.titulo}</h3>
        <span class="badge ${encerrada ? 'badge-red' : 'badge-green'}">${votacao.estado}</span>
      `;
      card.appendChild(header);

      if (votacao.descricao) {
        const desc = document.createElement('p');
        desc.className = 'votacao-descricao';
        desc.textContent = votacao.descricao;
        card.appendChild(desc);
      }

      const meta = document.createElement('p');
      meta.className = 'votacao-meta';
      meta.textContent = `Prazo: ${votacao.data_limite || '—'} · ${totalVotos} voto(s) até agora`;
      card.appendChild(meta);

      const optionsWrap = document.createElement('div');
      optionsWrap.className = 'votacao-opcoes';

      const mostrarResultado = encerrada || !!meuVoto;

      if (mostrarResultado) {
        opcoes.forEach(opcao => {
          const votosOpcao = VOTOS.filter(v => v.id_votacao === votacao.id && v.opcao === opcao).length;
          const pct = totalVotos ? Math.round((votosOpcao / totalVotos) * 100) : 0;
          const isMinha = meuVoto && meuVoto.opcao === opcao;

          const row = document.createElement('div');
          row.className = 'vote-result-row' + (isMinha ? ' vote-result-row-mine' : '');
          row.innerHTML = `
            <div class="vote-result-top">
              <span>${opcao}${isMinha ? ' <span class="vote-mine-tag">O teu voto</span>' : ''}</span>
              <span class="vote-result-pct">${pct}%</span>
            </div>
            <div class="vote-result-bar"><span style="width:${pct}%"></span></div>
          `;
          optionsWrap.appendChild(row);
        });
      } else {
        opcoes.forEach(opcao => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'vote-option-btn';
          btn.textContent = opcao;
          btn.addEventListener('click', () => {
            // ------------------------------------------------------------
            // Endpoint real: POST /morador/votacao/:id_votacao/voto  { opcao }
            // ------------------------------------------------------------
            VOTOS.push({
              id: VOTOS.length ? Math.max(...VOTOS.map(v => v.id)) + 1 : 1,
              id_votacao: votacao.id,
              id_morador: MORADOR_LOGADO_ID,
              opcao,
            });
            showToast('Voto registado com sucesso.');
            renderList();
          });
          optionsWrap.appendChild(btn);
        });
      }

      card.appendChild(optionsWrap);
      list.appendChild(card);
    });
  }

  renderList();
  body.appendChild(buildApiNote({ list: 'GET /morador/votacao', create: 'POST /morador/votacao/:id_votacao/voto' }));
}

/* ---------------------------------------------------------------------------
   Telas do PORTEIRO — conta criada pelo síndico (entidade `porteiros`).
   O porteiro nunca cria/edita registos de morador; só regista entrada/saída
   de visitas na portaria e consulta a lista de viaturas para conferência.
   --------------------------------------------------------------------------- */
function renderPorteiroVisitasScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = '<h2>Visitas</h2>';
  body.appendChild(heading);

  const p = document.createElement('p');
  p.className = 'home-intro';
  p.textContent = 'Todas as visitas anunciadas pelo síndico ou pelos moradores aparecem aqui. Regista a entrada quando o visitante chegar e a saída quando ele sair.';
  body.appendChild(p);

  const tableContainer = document.createElement('div');
  body.appendChild(tableContainer);

  function linhas() {
    return [
      ...DB.visitantes.map(v => ({ ref: v, origem: 'Portaria' })),
      ...DB.minhasVisitas.map(v => ({ ref: v, origem: 'Morador' })),
    ];
  }

  function render() {
    tableContainer.innerHTML = '';
    const wrapper = document.createElement('div');
    wrapper.className = 'table-card glass';
    wrapper.innerHTML = `
      <div class="table-card-header">
        <h3>Lista de Visitas</h3>
        <span class="entity-card-id">${linhas().length} registo(s)</span>
      </div>
      <div class="table-toolbar">
        <input id="porteiro-visitas-search" type="search" class="table-search-input" placeholder="Pesquisar visitante, origem ou estado...">
      </div>
      <div id="porteiro-visitas-table"></div>
    `;

    const searchInput = wrapper.querySelector('#porteiro-visitas-search');
    const tableSlot = wrapper.querySelector('#porteiro-visitas-table');

    function drawTable() {
      tableSlot.innerHTML = '';
      const allRows = linhas();
      const term = (searchInput.value || '').trim().toLowerCase();

      const rows = term
        ? allRows.filter(row => {
            const v = row.ref;
            const estado = !v.data_entrada ? 'pendente entrada' : (!v.data_saida ? 'presente' : 'concluída');
            return [v.nome, row.origem, estado, v.data_entrada, v.data_saida]
              .some(value => String(value || '').toLowerCase().includes(term));
          })
        : allRows;

      if (!allRows.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.innerHTML = icon('walker', 30) + '<div>Ainda não há visitas anunciadas.</div>';
        tableSlot.appendChild(empty);
        return;
      }

      if (!rows.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.innerHTML = icon('search', 30) + '<div>Nenhuma visita encontrada.</div>';
        tableSlot.appendChild(empty);
        return;
      }

      const table = document.createElement('table');
      table.className = 'crud-table';
      table.innerHTML = `
        <thead><tr><th>Visitante</th><th>Origem</th><th>Entrada</th><th>Saída</th><th>Ação</th></tr></thead>
        <tbody>
          ${rows.map(row => {
            const v = row.ref;
            const originalIdx = allRows.indexOf(row);
            let acao;
            if (!v.data_entrada) acao = `<button type="button" class="btn btn-primary btn-small" data-checkin="${originalIdx}">Registar entrada</button>`;
            else if (!v.data_saida) acao = `<button type="button" class="btn btn-secondary btn-small" data-checkout="${originalIdx}">Registar saída</button>`;
            else acao = `<span class="badge badge-green">Concluída</span>`;
            return `<tr>
              <td>${v.nome}</td>
              <td>${row.origem}</td>
              <td>${formatCell(v.data_entrada)}</td>
              <td>${formatCell(v.data_saida)}</td>
              <td>${acao}</td>
            </tr>`;
          }).join('')}
        </tbody>
      `;
      tableSlot.appendChild(table);

      tableSlot.querySelectorAll('[data-checkin]').forEach(btn => {
        btn.addEventListener('click', () => {
          const row = allRows[Number(btn.dataset.checkin)];
          row.ref.data_entrada = new Date().toISOString().slice(0, 16);
          showToast('Entrada registada.');
          render();
        });
      });

      tableSlot.querySelectorAll('[data-checkout]').forEach(btn => {
        btn.addEventListener('click', () => {
          const row = allRows[Number(btn.dataset.checkout)];
          row.ref.data_saida = new Date().toISOString().slice(0, 16);
          showToast('Saída registada.');
          render();
        });
      });
    }

    searchInput.addEventListener('input', drawTable);
    drawTable();

    tableContainer.appendChild(wrapper);
    tableContainer.appendChild(buildApiNote({
      checkin: 'PATCH /porteiro/visita/:id { data_entrada }',
      checkout: 'PATCH /porteiro/visita/:id { data_saida }',
    }));
  }

  render();
}

function renderPorteiroVeiculosScreen() {
  const body = document.getElementById('generic-screen-body');
  body.innerHTML = '';

  const heading = document.createElement('div');
  heading.className = 'screen-heading';
  heading.innerHTML = '<h2>Veículos do Condomínio</h2><span class="readonly-tag">Somente leitura</span>';
  body.appendChild(heading);

  const p = document.createElement('p');
  p.className = 'home-intro';
  p.textContent = 'Usa esta lista para conferir se uma viatura na entrada pertence mesmo a alguém do condomínio.';
  body.appendChild(p);

  const rows = [
    ...DB.veiculos.map(v => ({ ...v, origem: 'Condomínio' })),
    ...DB.meusVeiculos.map(v => ({ ...v, origem: 'Morador' })),
  ];

  const wrapper = document.createElement('div');
  wrapper.className = 'table-card glass';
  wrapper.innerHTML = `
    <div class="table-card-header">
      <h3>Lista de Veículos</h3>
      <span class="entity-card-id">${rows.length} registo(s)</span>
    </div>
    <div class="table-toolbar">
      <input id="porteiro-veiculos-search" type="search" class="table-search-input" placeholder="Pesquisar matrícula, motorista ou origem...">
    </div>
    <div id="porteiro-veiculos-table"></div>
  `;

  const tableSlot = wrapper.querySelector('#porteiro-veiculos-table');
  const searchInput = wrapper.querySelector('#porteiro-veiculos-search');

  function drawVehicles() {
    const term = (searchInput.value || '').trim().toLowerCase();
    const filtered = term
      ? rows.filter(v => [v.placa, v.nome_motorista, v.origem]
          .some(value => String(value || '').toLowerCase().includes(term)))
      : rows;

    tableSlot.innerHTML = '';

    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = icon('car', 30) + '<div>Ainda não há veículos registados.</div>';
      tableSlot.appendChild(empty);
      return;
    }

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = icon('search', 30) + '<div>Nenhum veículo encontrado.</div>';
      tableSlot.appendChild(empty);
      return;
    }

    const table = document.createElement('table');
    table.className = 'crud-table';
    table.innerHTML = `
      <thead><tr><th>Placa</th><th>Motorista</th><th>Origem</th></tr></thead>
      <tbody>
        ${filtered.map(v => `<tr><td>${v.placa || ''}</td><td>${v.nome_motorista || ''}</td><td>${v.origem}</td></tr>`).join('')}
      </tbody>
    `;
    tableSlot.appendChild(table);
  }

  searchInput.addEventListener('input', drawVehicles);
  drawVehicles();
  body.appendChild(wrapper);
  body.appendChild(buildApiNote({ list: 'GET /porteiro/veiculo' }));
}

/* ---------------------------------------------------------------------------
   Inicialização geral
   --------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  renderIcons();

  // Landing page
  document.querySelectorAll('[data-goto]').forEach(el => {
    el.addEventListener('click', () => showScreen(el.dataset.goto));
  });

  initLogin();
  initCadastro();

  const legacyLogout = document.getElementById('btn-logout');
  if (legacyLogout) legacyLogout.addEventListener('click', logout);

  initMobileMenu();
  initTopbarProfile();
  initLandingMenu();

  showScreen('screen-landing');
});
