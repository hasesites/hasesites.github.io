(() => {
  'use strict';
  const S = window.SITE;
  if (!S) return;
  const $ = (q, root = document) => root.querySelector(q);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const IMG_EXT = {'pl-alena-k':'.jpg','team-darya':'.jpg','team-ella':'.jpg'};
  const img = name => name ? `../23avenue/img/${encodeURIComponent(name)}${IMG_EXT[name] || '.webp'}?v=20261214-2` : '';
  const initials = name => String(name || 'AV').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();
  const NAV = [
    ['Обзор','⌂','dashboard'],['Мастера','♙','masters'],['Услуги и категории','◫','services'],['Цены','₽','prices'],
    ['Фото и галерея','▧','photos'],['Акции','✳','promos'],['Новости и статьи','▤','news'],['Баннеры','▱','banners'],
    ['Тексты сайта','¶','texts'],['Косметика HADAT','✧','shop'],['Частые вопросы','?','faq'],['Контакты','⌖','contacts'],['Настройки','⚙','settings']
  ];
  let page = 'dashboard', branchIndex = 0, category = 'all', photoTab = 'gallery', toastTimer;
  const nav = $('#navigation'), content = $('#pageContent'), modal = $('#modalBackdrop'), toast = $('#toast');
  const branch = () => S.branches[branchIndex] || S.branches[0];
  const branchSelect = () => `<label class="field-label"><span>Филиал</span><select data-branch>${S.branches.map((b,i)=>`<option value="${i}" ${i===branchIndex?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label>`;
  const head = (eyebrow,title,sub,actions='') => `<div class="page-head"><div><p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1><p class="page-sub">${esc(sub)}</p></div><div class="head-actions">${actions}</div></div>`;
  const btn = (label,icon='＋',kind='btn-primary') => `<button class="btn ${kind}" type="button" data-blocked>${icon} ${esc(label)}</button>`;
  const actionButtons = () => `<div class="row-actions"><button class="tiny-btn" type="button" data-preview title="Открыть заблокированный предпросмотр" aria-label="Предпросмотр записи">↗ <span>Просмотр</span></button><button class="tiny-btn" type="button" data-blocked title="Удаление отключено" aria-label="Удалить запись">× <span>Удалить</span></button></div>`;
  const badge = text => `<span class="badge">${esc(text)}</span>`;
  const avatar = m => m.photo ? `<img src="${img(m.photo)}" alt="" loading="lazy">` : `<span class="avatar" aria-label="Фото не добавлено">${esc(initials(m.name))}</span>`;
  const role = m => m.role || 'Квалификация не указана';
  const navHTML = () => {
    const groups = [{label:'Обзор',ids:['dashboard']},{label:'Сервис салона',ids:['masters','services','prices']},{label:'Контент сайта',ids:['photos','promos','news','banners','texts','shop','faq']},{label:'Информация о салоне',ids:['contacts','settings']}];
    nav.innerHTML = groups.map(g=>`<div class="nav-label">${g.label}</div>${g.ids.map(id=>{const n=NAV.find(x=>x[2]===id);return `<button class="nav-item" type="button" data-nav="${id}" ${page===id?'aria-current="page"':''}><span class="nav-icon">${n[1]}</span>${n[0]}</button>`;}).join('')}`).join('');
  };
  const counts = () => ({team:S.team.length, branches:S.branches.length, gallery:S.gallery.length, categories:S.directions.length});
  const dashboard = () => {
    const c=counts(), modules=[['Команда',`${c.team} карточки мастеров`,'masters','♙'],['Прайсы',`${c.branches} филиала`,'prices','₽'],['Галерея',`${c.gallery} фото`,'photos','▧'],['Категории',`${c.categories} направлений услуг`,'services','◫'],['Косметика','Каталог HADAT','shop','✧'],['Контент','Тексты и FAQ','texts','¶']];
    return `${head('Панель управления','Добро пожаловать в AVENUE 23','Обзор состава публичного сайта и будущих инструментов редактирования.')}
      <div class="stats-grid">${[['Мастера',c.team,'профиля команды','♙'],['Филиалы',c.branches,'два прайс-листа','⌖'],['Направления',c.categories,'категорий услуг','◫'],['Фото галереи',c.gallery,'публичных материалов','▧']].map(s=>`<article class="stat-card"><div class="stat-top"><span>${s[0]}</span><span class="stat-icon">${s[3]}</span></div><div class="stat-number">${s[1]}</div><div class="stat-caption">${s[2]}</div></article>`).join('')}</div>
      <div class="overview-grid"><section class="panel"><div class="panel-head"><div><h2>Разделы сайта</h2><p>Только фактическое содержимое публичной версии</p></div><span class="badge gray">${NAV.length-1} модулей</span></div><div class="module-list">${modules.map(m=>`<button class="module-row" type="button" data-nav="${m[2]}"><span class="module-symbol">${m[3]}</span><span><b>${m[0]}</b><small>${m[1]}</small></span><span class="status-pill">На сайте</span></button>`).join('')}</div></section>
      <aside class="callout"><div><span class="callout-mark">A</span><h2>Тихий контроль над каждой деталью</h2><p>Полная панель задумана для самостоятельного управления командой, услугами, прайсами и контентом без вмешательства в дизайн сайта.</p></div><div class="callout-foot"><span>Демо-среда</span><b>Данные не изменяются</b></div></aside></div>`;
  };
  const masters = () => {
    const cats=[['all','Все'],...S.teamCats.map(c=>[c.id,c.name])];
    const list=S.team.filter(m=>category==='all'||m.cat===category);
    return `${head('Команда','Мастера','Профили мастеров и их специализации.',btn('Добавить мастера'))}
      <div class="filter-row"><span class="filter-label">Выберите специализацию</span>${cats.map(c=>`<button type="button" class="chip" data-category="${esc(c[0])}" aria-pressed="${category===c[0]}">${esc(c[1])}</button>`).join('')}</div>
      <div class="table-wrap"><div class="table-scroll"><table><thead><tr><th>МАСТЕР</th><th>СПЕЦИАЛИЗАЦИЯ</th><th>КВАЛИФИКАЦИЯ</th><th>ФОТО</th><th>ДЕЙСТВИЯ</th></tr></thead><tbody>${list.map(m=>`<tr><td><div class="person-cell">${avatar(m)}<span class="person-name">${esc(m.name)}<small>${esc(m.more||'Команда AVENUE 23')}</small></span></div></td><td>${badge(S.teamCats.find(c=>c.id===m.cat)?.name||'Не указана')}</td><td class="secondary">${esc(role(m))}</td><td>${m.photo?'<span class="status-pill">Фото есть</span>':'<span class="status-pill empty">Без фото</span>'}</td><td>${actionButtons()}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="master-cards">${list.map(m=>`<article class="master-card">${avatar(m)}<div class="master-card-main"><h2>${esc(m.name)}</h2>${badge(S.teamCats.find(c=>c.id===m.cat)?.name||'Специализация не указана')}<p>${esc(role(m))}</p><div class="master-card-photo-status">${m.photo?'Фото добавлено':'Фото не добавлено'}</div></div>${actionButtons()}</article>`).join('')}</div>`;
  };
  const uniqueGroups = () => {const a=[];for(const b of S.branches)for(const g of b.groups)if(!a.some(x=>x.id===g.id))a.push(g);return a;};
  const serviceCount = g => S.branches.reduce((n,b)=>n+(b.groups.find(x=>x.id===g.id)?.items||[]).filter(i=>i.name).length,0);
  const services = () => `${head('Каталог','Услуги и категории','Направления сайта и состав каталога. Прайсы филиалов остаются раздельными.',btn('Добавить категорию'))}
    <div class="data-grid">${uniqueGroups().map(g=>`<article class="category-card"><div class="panel-head"><span class="module-symbol">◫</span>${actionButtons()}</div><h3>${esc(g.title)}</h3><p>${esc(g.note||'Категория услуг публичного сайта')}</p><span class="count">${serviceCount(g)} позиций в прайсах</span></article>`).join('')}</div>`;
  const getGroups = () => branch().groups;
  const priceValue = (item, level) => {const v=item.p?item.p[level]:item.price;return v==null?'Уточнить при записи':`${String(v).includes('₽')?v:`${v} ₽`}`;};
  const priceRows = g => g.items.map(i=>i.sub?`<tr class="group-row"><td colspan="6">${esc(i.sub)}</td></tr>`:`<tr><td>${esc(i.name)}</td>${g.byLevel?S.levels.map(l=>`<td>${esc(priceValue(i,l.id))}</td>`).join(''):`<td>${esc(priceValue(i))}</td>`}<td>${actionButtons()}</td></tr>`).join('');
  const priceCards = g => g.items.map(i=>i.sub?`<div class="price-section-label">${esc(i.sub)}</div>`:`<article class="price-card"><h3>${esc(i.name)}</h3><div class="price-levels">${g.byLevel?S.levels.map(l=>`<div class="price-level"><span>${esc(l.name)}</span><b>${esc(priceValue(i,l.id))}</b></div>`).join(''):`<div class="price-level"><span>Стоимость</span><b>${esc(priceValue(i))}</b></div>`}</div><div class="price-card-actions">${actionButtons()}</div></article>`).join('');
  const prices = () => {
    const groups=getGroups(), selected=groups.find(g=>g.id===category)||groups[0];
    return `${head('Прайс-листы','Цены по филиалам','Публичные цены и категории услуг.',btn('Добавить услугу'))}
      <div class="toolbar">${branchSelect()}<div class="filter-row">${groups.map(g=>`<button class="chip" type="button" data-category="${esc(g.id)}" aria-pressed="${selected?.id===g.id}">${esc(g.title)}</button>`).join('')}</div></div>
      <div class="panel-head"><div><h2>${esc(selected?.title||'Прайс')}</h2><p>${esc(branch().address)} · ${selected?.byLevel?'Стоимость зависит от квалификации мастера':''}</p></div><button class="btn" type="button" data-blocked>⤓ Экспорт</button></div>
      <div class="table-wrap"><div class="table-scroll"><table><thead><tr><th>УСЛУГА</th>${selected?.byLevel?S.levels.map(l=>`<th>${esc(l.short)}</th>`).join(''):'<th>СТОИМОСТЬ</th>'}<th>ДЕЙСТВИЯ</th></tr></thead><tbody>${selected?priceRows(selected):''}</tbody></table></div></div><div class="price-cards">${selected?priceCards(selected):''}</div>`;
  };
  const photos = () => {
    const isTeam=photoTab==='team';
    const items=isTeam?S.team.filter(m=>m.photo).map(m=>({src:img(m.photo),alt:m.name,label:m.name})):S.gallery.map(g=>({src:img(g.img),alt:g.alt,label:g.alt}));
    return `${head('Медиатека','Фото и галерея','Публичные фотографии команды и работы салона.',btn('Загрузить фото','↑'))}
      <div class="filter-row"><button class="chip" type="button" data-photo-tab="gallery" aria-pressed="${!isTeam}">Галерея · ${S.gallery.length}</button><button class="chip" type="button" data-photo-tab="team" aria-pressed="${isTeam}">Фото мастеров · ${S.team.filter(m=>m.photo).length}</button><span class="filter-label">Загрузка и замена файлов отключены</span></div>
      <div class="gallery-grid">${items.map(i=>`<figure class="gallery-item"><img src="${i.src}" alt="${esc(i.alt)}" loading="lazy"><button class="tiny-btn" type="button" data-blocked aria-label="Действие с фото">···</button><figcaption>${esc(i.label)}</figcaption></figure>`).join('')}</div>`;
  };
  const empty = (title,copy,button) => `${head('Публикации',title,copy,button)}<div class="empty-state"><div><div class="empty-symbol">✳</div><h2>В публичном сайте пока нет материалов</h2><p>В демо показывается фактическое состояние сайта. Добавление и публикация материалов здесь отключены.</p></div></div>`;
  const promos = () => S.promos?.length ? `${head('Контент','Акции','Опубликованные предложения салона.',btn('Добавить акцию'))}<div class="data-grid">${S.promos.map(p=>`<article class="content-card">${esc(p.title)}</article>`).join('')}</div>` : empty('Акции','Раздел для сезонных предложений и специальных условий.',btn('Добавить акцию'));
  const news = () => empty('Новости и статьи','Публикации доступны в базовой и полной версии панели.',btn('Создать публикацию'));
  const banners = () => `${head('Контент','Баннеры','Первый экран публичного сайта AVENUE 23.',btn('Добавить баннер'))}<article class="banner-preview"><img src="${img('interior')}" alt="Интерьер AVENUE 23"><div class="banner-info"><p class="eyebrow">Главный экран</p><h2>Пространство красоты,<br>где всё создано для вас</h2><p class="page-sub">Два салона: ${esc(S.branches.map(b=>b.address).join(' и '))}. Ежедневно 9:00–21:00.</p><div class="head-actions" style="margin-top:18px"><button class="btn" type="button" data-preview>Предпросмотр</button><button class="btn" type="button" data-blocked>Удалить</button></div></div></article>`;
  const texts = () => `${head('Контент','Тексты сайта','Редактируемые блоки публичной страницы.',btn('Добавить блок'))}<div class="text-preview"><div class="panel-head"><div><p class="eyebrow">О салоне</p><h2>${esc(S.about.title)}</h2></div><button class="btn" type="button" data-preview>Редактировать</button></div>${S.about.text.map(t=>`<p>${esc(t)}</p>`).join('')}</div><div class="panel" style="margin-top:13px"><div class="panel-head"><div><p class="eyebrow">Украшения</p><h2>${esc(S.jewelry.title)}</h2></div><button class="btn" type="button" data-preview>Редактировать</button></div><p class="page-sub">${esc(S.jewelry.text)}</p></div>`;
  const shop = () => `${head('Каталог','Косметика HADAT','Ассортимент и цены публичного каталога.',btn('Добавить товар'))}<div class="product-groups">${S.shop.groups.map(g=>`<section class="panel"><div class="panel-head"><h2>${esc(g.title)}</h2><button class="btn" type="button" data-blocked>Добавить позицию</button></div>${g.items.map(i=>`<div class="product-row"><span><b>${esc(i.name)}</b><br><small>${esc(i.ru)}${i.vol?' · '+esc(i.vol):''}</small></span><span class="price">${esc(i.price)}</span><span>${actionButtons()}</span></div>`).join('')}</section>`).join('')}</div>`;
  const faq = () => `${head('Контент','Частые вопросы','Вопросы и ответы, опубликованные на сайте.',btn('Добавить вопрос'))}<div class="faq-list">${S.faq.map(q=>`<article class="faq-item"><div class="panel-head"><h3>${esc(q.q)}</h3><button class="btn" type="button" data-preview>Редактировать</button></div><p>${esc(q.a)}</p></article>`).join('')}</div>`;
  const contacts = () => `${head('Сайт','Контактная информация','Два салона и публичные каналы связи.',btn('Добавить контакт'))}<div class="contact-grid">${S.branches.map(b=>`<article class="panel contact-card"><div class="panel-head"><div><p class="eyebrow">Филиал</p><h2>${esc(b.name)}</h2></div><button class="btn" type="button" data-preview>Редактировать</button></div><p class="address">${esc(b.address)}, ${esc(S.city)}</p><div class="contact-line"><span>Телефон</span><b>${esc(b.phone)}</b></div><div class="contact-line"><span>WhatsApp</span><b>+${esc(b.whatsapp)}</b></div><div class="contact-line"><span>График</span><b>${esc(b.hours)}</b></div><div class="contact-line"><span>Услуги</span><b>${esc(b.note)}</b></div></article>`).join('')}</div><div class="panel" style="margin-top:13px"><div class="setting-row"><span>Онлайн-запись</span><b>YCLIENTS · ${esc(S.booking.replace(/^https:\/\//,''))}</b></div><div class="setting-row"><span>Instagram</span><b>${esc(S.instagram.handle)}</b></div></div>`;
  const settings = () => `${head('Сайт','Настройки','Основные параметры проекта и его подключения.',btn('Изменить настройки'))}<section class="panel"><div class="setting-list">${[['Название сайта',S.brand],['Город',S.city],['Платформа размещения','GitHub Pages'],['Домен клиента','Пока не подключён'],['Онлайн-запись','YCLIENTS'],['Яндекс.Метрика','Не подключена'],['Яндекс.Вебмастер','Не подключён'],['Режим этой страницы','Только просмотр']].map(x=>`<div class="setting-row"><span>${esc(x[0])}</span><b>${esc(x[1])}</b></div>`).join('')}</div></section><div class="panel" style="margin-top:13px"><div class="panel-head"><div><p class="eyebrow">Безопасность</p><h2>Нет доступа к управлению сайтом</h2></div><span class="status-pill">Изолированное демо</span></div><p class="page-sub">Эта страница не содержит входа, секретов, запросов на запись, доступа к репозиторию или управления доменом.</p></div>`;
  const pageRender = {dashboard,masters,services,prices,photos,promos,news,banners,texts,shop,faq,contacts,settings};
  const titleFor = id => NAV.find(n=>n[2]===id)?.[0]||'Обзор';
  function render(){navHTML();$('#crumbTitle').textContent=titleFor(page);content.innerHTML=(pageRender[page]||dashboard)();}
  function showToast(){toast.textContent='Демонстрационный режим. Функция будет доступна в полной версии административной панели';toast.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('show'),3600);}
  function openPreview(title,fields){showToast();$('#modalTitle').textContent=title||'Запись сайта';$('#modalBody').innerHTML=fields.map(f=>`<label class="field-label"><span>${esc(f[0])}</span>${f[2]==='textarea'?`<textarea rows="3" disabled>${esc(f[1])}</textarea>`:`<input value="${esc(f[1])}" disabled>`}</label>`).join('');modal.hidden=false;}
  function closePreview(){modal.hidden=true;}
  document.addEventListener('click',e=>{
    const blocked=e.target.closest('[data-blocked]');if(blocked){e.preventDefault();showToast();return;}
    const close=e.target.closest('[data-close]');if(close||e.target===modal){closePreview();return;}
    const navButton=e.target.closest('[data-nav]');if(navButton){page=navButton.dataset.nav;category='all';render();$('#sidebar').classList.remove('open');$('#scrim').hidden=true;$('#menuToggle').setAttribute('aria-expanded','false');return;}
    const cat=e.target.closest('[data-category]');if(cat){category=cat.dataset.category;render();return;}
    const pt=e.target.closest('[data-photo-tab]');if(pt){photoTab=pt.dataset.photoTab;render();return;}
    const preview=e.target.closest('[data-preview]');if(preview){const row=preview.closest('tr');const card=preview.closest('.contact-card,.faq-item,.banner-preview,.text-preview,.profile-card,.category-card,.panel');const title=row?.querySelector('td')?.textContent?.trim()||card?.querySelector('h2,h3')?.textContent?.trim()||'Карточка сайта';openPreview(title,[['Наименование',title],['Статус','Только просмотр'],['Сохранение','Отключено','textarea']]);return;}
  });
  document.addEventListener('change',e=>{if(e.target.matches('[data-branch]')){branchIndex=Number(e.target.value)||0;category='all';render();}});
  $('#menuToggle').addEventListener('click',()=>{const open=!$('#sidebar').classList.contains('open');$('#sidebar').classList.toggle('open',open);$('#scrim').hidden=!open;$('#menuToggle').setAttribute('aria-expanded',String(open));});
  $('#scrim').addEventListener('click',()=>{$('#sidebar').classList.remove('open');$('#scrim').hidden=true;$('#menuToggle').setAttribute('aria-expanded','false');});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePreview();});
  render();
})();
