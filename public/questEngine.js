/**
 * questEngine.js — Quest log UI controller with item tooltips
 */
(function () {
  'use strict';

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  function toast(msg, isError) {
    var t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);z-index:99999;padding:8px 18px;border-radius:4px;font-family:Verdana,Arial,sans-serif;font-size:12px;opacity:0;transition:opacity .3s,bottom .3s;background:' + (isError ? 'rgba(160,40,40,.92)' : 'rgba(40,100,40,.92)') + ';color:#fff;';
    setTimeout(function () { t.style.opacity = '1'; t.style.bottom = '24px'; }, 10);
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.style.opacity = '0'; t.style.bottom = '12px'; }, 2800);
  }

  // ── Item tooltip ─────────────────────────────────────────────────────────
  var tooltipEl = null;
  function getTooltip() {
    if (!tooltipEl) {
      tooltipEl = document.createElement('div');
      tooltipEl.id = 'ql-item-tooltip';
      tooltipEl.style.cssText = [
        'display:none',
        'position:fixed',
        'z-index:99999',
        'max-width:240px',
        'background:#f4e4bc',
        'border:1px solid #7d510f',
        'border-radius:4px',
        'box-shadow:2px 2px 6px rgba(0,0,0,.5)',
        'padding:8px',
        'font-family:Verdana,Arial,sans-serif',
        'font-size:11px',
        'color:#3b1f00',
        'pointer-events:none'
      ].join(';');
      document.body.appendChild(tooltipEl);
    }
    return tooltipEl;
  }

  function showItemTooltip(e, item) {
    var tt = getTooltip();
    tt.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">' +
        '<img src="' + item.img + '" style="width:36px;height:36px;border:1px solid #c8a060;background:#fffaec;padding:2px;border-radius:2px;">' +
        '<div>' +
          '<div style="font-weight:bold;font-size:12px;">' + escHtml(item.name) + '</div>' +
          '<div style="color:#6b4226;font-size:10px;">' + escHtml(item.type) + '</div>' +
          '<div style="color:#6b4226;font-size:10px;">' + escHtml(item.category) + '</div>' +
        '</div>' +
      '</div>' +
      '<div style="border-top:1px solid #c8a060;padding-top:5px;font-size:11px;line-height:1.4;">' + escHtml(item.description) + '</div>' +
      '<div style="margin-top:6px;font-weight:bold;font-size:11px;color:#5a3000;">Odměna za úkolovou řadu</div>';
    positionTooltip(e);
    tt.style.display = 'block';
  }

  function positionTooltip(e) {
    var tt = getTooltip();
    var x = e.clientX + 14;
    var y = e.clientY + 14;
    if (x + 250 > window.innerWidth)  x = e.clientX - 254;
    if (y + 200 > window.innerHeight) y = e.clientY - 204;
    tt.style.left = x + 'px';
    tt.style.top  = y + 'px';
  }

  function hideItemTooltip() {
    var tt = getTooltip();
    tt.style.display = 'none';
  }

  // ── Item data (extend when more items are added) ──────────────────────────
  var CDN = 'https://dscs.innogamescdn.com/asset/fc2e44c1/graphic/';

  var DB_TO_QUEST = {
    wood_camp:'wood', clay_pit:'stone', iron_mine:'iron',
    townhall:'main', hiding_place:'hide', courtyard:'place'
  };

  var ITEM_DATA = {
    'Privilej': {
      img: CDN + 'items/3024.webp',
      name: 'Privilej', type: 'Použitelné', category: 'Verbování',
      description: 'Okamžitě přidá 1 Šlechtic do tvé právě vybrané vesnice, jsou-li splněny požadavky na jednotky, je-li v ní dostatek populace a počet vyražených mincí.'
    },
    'Surovinový balíček (10%)': {
      img: CDN + 'items/resources_percent_10.webp',
      name: 'Surovinový balíček (10%)', type: 'Použitelné', category: 'Surovinový balíček',
      description: 'Přidá 10% surovin z kapacity tvého skladiště ve všech tvých vesnicích.'
    },
    'Válečné úsilí': {
      img: CDN + 'items/3027.webp',
      name: 'Válečné úsilí', type: 'Použitelné', category: 'Vesnice',
      description: '+30% produkce surovin. Doba trvání: 48:00:00. Platí pro: Všechny vesnice.'
    },
    'Mistr zbraní': {
      img: CDN + 'items/3036.webp',
      name: 'Mistr zbraní', type: 'Použitelné', category: 'Verbování',
      description: 'Trvale zvýší rychlost rekrutace v budově Kasárna v aktuální vesnici o 10%. Může být použito pouze jednou pro jednu vesnici.'
    },
    'Edikt akademie': {
      img: CDN + 'items/3099.webp',
      name: 'Edikt akademie', type: 'Použitelné', category: 'Verbování',
      description: 'Všechny rekrutace v Panský dvůr jsou o 25% rychlejší! Doba trvání: 24:00:00. Platí pro: Všechny vesnice.'
    },
    'Odznak nouze': {
      img: CDN + 'items/3005.webp',
      name: 'Odznak nouze', type: 'Použitelné', category: 'Jednotky',
      description: 'Je-li aktivní, příchozí podpora bude cestovat o 30% rychleji. Nemá však žádný vliv na již dříve odeslané podpory. Doba trvání: 48:00:00. Platí pro: Jednu vesnici.'
    },
    'Střední válečná truhla': {
      img: CDN + 'items/3078.webp',
      name: 'Střední válečná truhla', type: 'Použitelné', category: 'Vesnice',
      description: 'Přidá určitý počet zlatých mincí do panského dvora, který se rovná 50% vesnic, které vlastníš, jakmile tuto položku použiješ.'
    },
    'Válečný velitel': {
      img: CDN + 'items/3081.webp',
      name: 'Válečný velitel', type: 'Použitelné', category: 'Verbování',
      description: 'Náklady na rekrutaci jsou o 5% sníženy! Doba trvání: 120:00:00. Platí pro: Všechny vesnice.'
    },
    'Posílení stájí': {
      img: CDN + 'items/3073.webp',
      name: 'Posílení stájí', type: 'Použitelné', category: 'Verbování',
      description: 'Všechny rekrutace v Stáj jsou o 15% rychlejší! Doba trvání: 24:00:00. Platí pro: Všechny vesnice.'
    },
    'Okamžité oživení paladina': {
      img: CDN + 'quests_new/knight.webp',
      name: 'Okamžité oživení paladina', type: 'Použitelné', category: 'Verbování',
      description: 'Okamžitě dokončí oživování paladina.'
    },
    'Okamžité povolání paladina': {
      img: CDN + 'quests_new/knight.webp',
      name: 'Okamžité povolání paladina', type: 'Použitelné', category: 'Verbování',
      description: 'Okamžitě dokončí verbování paladina.'
    },
  };

  var REWARD_CIRCLE = CDN + 'quests_new/reward_circle.webp';
  var PALADIN_IMG   = CDN + 'paladin_new.png';

  var BUILDING_NAMES = {
    wood:'Dřevorubec', stone:'Lom na těžbu hlíny', iron:'Železný důl',
    main:'Hlavní budova', barracks:'Kasárna', stable:'Stáj',
    market:'Tržiště', smith:'Kovárna', wall:'Hradby',
    storage:'Skladiště', farm:'Selský dvůr', hide:'Skrýš',
    snob:'Panský dvůr', garage:'Dílna', statue:'Socha'
  };
  var BUILDING_IMGS = {
    wood:'wood1', stone:'stone1', iron:'iron1', main:'main1',
    barracks:'barracks1', stable:'stable1', market:'market1',
    smith:'smith1', wall:'wall1', storage:'storage1',
    farm:'farm1', hide:'hide1', snob:'snob1', garage:'garage1'
  };
  var GOAL_IMGS = {
    attack:             CDN + 'quests/goals/attack_sent.webp',
    plunder:            CDN + 'quests/goals/attack_sent.webp',
    recruit_any:        CDN + 'quests/goals/units_recruited.webp',
    recruit_cavalry:    CDN + 'quests/goals/units_recruited.webp',
    recruit_paladin:    CDN + 'quests_new/knight.webp',
    population:         CDN + 'quests/goals/population_reached.webp',
    read_report:        CDN + 'quests/goals/report_read.webp',
    claim_reward:       CDN + 'big_buildings/main1.webp',
    use_feature:        CDN + 'quests/goals/feature_used.webp',
    visit_screen:       CDN + 'quests/goals/feature_used.webp',
    send_message:       CDN + 'quests/goals/message_sent.webp',
    send_support:       CDN + 'command/support.webp',
    join_tribe:         CDN + 'quests/forum.webp',
    post_in_forum:      CDN + 'quests/forum.webp',
    create_trade_offer: CDN + 'quests/goals/res_trade_offer_created.webp',
    village_count:      CDN + 'quests/goals/village_conquered.webp',
    paladin_level:      CDN + 'quests_new/knight.webp',
    use_skill_book:     CDN + 'quests_new/knight.webp',
    revive_paladin:     CDN + 'quests_new/knight.webp',
    rename_village:     CDN + 'rename.webp',
    update_profile:     CDN + 'icons/account.webp',
    registered_account: CDN + 'icons/account.webp',
  };

  function getBuildingImg(b) {
    return BUILDING_IMGS[b] ? CDN + 'big_buildings/' + BUILDING_IMGS[b] + '.webp' : '';
  }
  function getGoalImg(g) {
    return g.type === 'building' ? getBuildingImg(g.building) : (GOAL_IMGS[g.type] || '');
  }

  function goalTitle(g) {
    if (g.type === 'building')       return 'Postav budovu ' + (BUILDING_NAMES[g.building] || g.building);
    if (g.type === 'recruit_any')    return 'Verbování';
    if (g.type === 'attack')         return 'Útok';
    if (g.type === 'population')     return 'Populace';
    if (g.type === 'plunder')        return 'Plenění';
    if (g.type === 'claim_reward')   return 'Odměny za výstavbu';
    if (g.type === 'read_report')    return 'Bojová zpráva';
    if (g.type === 'use_feature')    return 'Funkce';
    if (g.type === 'village_count')  return 'Dobytí vesnice';
    if (g.type === 'recruit_cavalry') return 'Jezdectvo';
    if (g.type === 'join_tribe')     return 'Připoj se ke kmeni';
    if (g.type === 'send_message')   return 'Zpráva';
    if (g.type === 'send_support')   return 'Podpora';
    if (g.type === 'visit_screen')   return 'Navštiv obrazovku';
    if (g.type === 'create_trade_offer') return 'Vytvořit nabídku';
    if (g.type === 'recruit_paladin') return 'Verbuj paladina';
    if (g.type === 'paladin_level')  return 'Úroveň paladina';
    if (g.type === 'use_skill_book') return 'Kniha dovedností';
    if (g.type === 'revive_paladin') return 'Oživení paladina';
    return g.type || '';
  }

  function goalDescription(g) {
    if (g.type === 'building')       return 'Postav budovu ' + (BUILDING_NAMES[g.building] || g.building) + ' v hlavní budově.';
    if (g.type === 'recruit_any')    return 'Naverbuj ' + g.min + ' jednotku';
    if (g.type === 'attack')         return 'Zaútoč ' + g.count + 'x';
    if (g.type === 'population')     return 'Dosáhni populace ' + g.min;
    if (g.type === 'plunder')        return 'Vypleň ' + g.total + ' vesnic';
    if (g.type === 'claim_reward')   return 'Vyber si odměnu na záložce Odměny';
    if (g.type === 'read_report')    return 'Přečti zprávu z bitvy';
    if (g.type === 'use_feature')    return 'Použij funkci: ' + g.feature;
    if (g.type === 'village_count')  return 'Dosáhni ' + g.min + ' vesnic';
    if (g.type === 'recruit_cavalry') return 'Naverbuj ' + g.min + ' jezdeckých jednotek';
    if (g.type === 'join_tribe')     return 'Staň se členem kmene';
    if (g.type === 'send_message')   return 'Napiš zprávu jinému hráči';
    if (g.type === 'send_support')   return 'Pošli podporu do jiné vesnice';
    if (g.type === 'visit_screen')   return 'Navštiv obrazovku: ' + g.screen;
    if (g.type === 'create_trade_offer') return 'Vytvoř nabídku na výměnu surovin na tržišti.';
    if (g.type === 'recruit_paladin') return 'Naverbuj paladina u Sochy';
    if (g.type === 'paladin_level')  return 'Dosáhni úrovně paladina ' + g.level;
    if (g.type === 'use_skill_book') return 'Použij Knihu dovedností';
    if (g.type === 'revive_paladin') return 'Oživení paladina u Sochy';
    return g.type || '';
  }

  function goalProgress(g) {
    var target = g.level || g.count || g.min || g.total || 1;
    var current = 0;
    if (g.type === 'building' && window.__GAME_STATE__ && window.__GAME_STATE__.buildings) {
      current = window.__GAME_STATE__.buildings[g.building] || 0;
    } else {
      current = g.current || (g.done ? target : 0);
    }
    return { current: Math.min(current, target), target: target };
  }
  var questState    = window.__QUEST_STATE__       || [];
  var claimableRews = window.__CLAIMABLE_REWARDS__ || [];
  var activeQuestId = null;

  var questMap = {};
  questState.forEach(function (ql) {
    ql.quests.forEach(function (q) { q.questlineId = ql.id; questMap[q.id] = q; });
  });

  var overlay = document.getElementById('questlog-overlay');
  var popup   = document.getElementById('questlog-popup');

  function openPopup() {
    if (!overlay || !popup) return;
    overlay.style.display = 'block';
    popup.style.display   = 'block';
    $$('.quest-paladin').forEach(function(el) {
      el.style.background = 'no-repeat url(' + PALADIN_IMG + ')';
      el.style.backgroundSize = 'cover';
    });
    if (!activeQuestId) { var fl = $('.quest-link'); if (fl) fl.click(); }
  }

  function closePopup() {
    if (!overlay || !popup) return;
    overlay.style.display = 'none';
    popup.style.display   = 'none';
    hideItemTooltip();
  }

  function activateTab(tabId) {
    $$('.qline-tab').forEach(function (li) { li.classList.toggle('selected-tab', li.dataset.tab === tabId); });
    $$('.tab').forEach(function (div) { div.classList.toggle('active-tab', div.id === tabId); });
  }

  function toggleQuestline(header) {
    var li = header.closest('li');
    var ul = li ? li.querySelector('.quests') : null;
    if (!ul) return;
    var isOpen = ul.classList.contains('opened');
    ul.classList.toggle('opened', !isOpen);
    header.classList.toggle('header-opened', !isOpen);
  }

  function renderDetail(questId) {
    var q = questMap[questId];
    if (!q) return;
    var ql = questState.find(function (x) { return x.id === q.questlineId; });

    var panel = document.getElementById('ql-detail-panel');
    if (panel) { panel.classList.remove('invisible'); panel.style.visibility = 'visible'; }

    var el;
    el = document.getElementById('ql-qlname');    if (el) el.textContent = ql ? ql.name : '';
    el = document.getElementById('ql-qtitle');    if (el) el.textContent = q.title;
    el = document.getElementById('ql-objective'); if (el) el.textContent = q.description || '';

    // Questline reward trophy with hover tooltip
    var qlRewEl = document.getElementById('ql-ql-reward');
    if (qlRewEl && ql && ql.questline_reward) {
      var rewardName = ql.questline_reward.name || '';
      var itemData   = ITEM_DATA[rewardName];
      var imgSrc     = itemData ? itemData.img : (CDN + 'awards/frame4.webp');
      qlRewEl.style.backgroundImage  = 'url(' + REWARD_CIRCLE + ')';
      qlRewEl.style.backgroundSize   = 'contain';
      qlRewEl.style.backgroundRepeat = 'no-repeat';
      qlRewEl.style.cursor           = 'help';
      qlRewEl.innerHTML = '<img src="' + imgSrc + '" title="" style="width:48px;margin:11px;" data-reward="' + escHtml(rewardName) + '">';
    }

    // Goals
    var goalsWrap = document.getElementById('ql-goals');
    if (goalsWrap) {
      goalsWrap.innerHTML = (q.goals || []).map(function (g) {
        var imgUrl = g.image || getGoalImg(g);
        var prog   = goalProgress(g);
        var pct    = prog.target > 0 ? Math.min(100, Math.round(prog.current / prog.target * 100)) : 0;
        var progressBar =
          '<div class="progress-bar progress-bar-alive">' +
            '<span class="label">' + prog.current + '/' + prog.target + '</span>' +
            '<div style="width:' + pct + '%;">' +
              '<span class="label" style="width:304px;">' + prog.current + '/' + prog.target + '</span>' +
            '</div>' +
          '</div>';
        return '<div class="goal">' +
          '<div class="goal-left" style="position:relative;">' +
            '<h5>' + escHtml(goalTitle(g)) + '</h5>' +
            '<p>' + escHtml(goalDescription(g)) + '</p>' +
            progressBar +
          '</div>' +
          (imgUrl ? '<div class="goal-image" style="background-image:url(' + imgUrl + ');"></div>' : '') +
          (g.done ? '<div class="quest-goal-completed"><img src="' + CDN + 'quests/completed.webp"></div>' : '') +
        '</div>';
      }).join('');
    }

    // Quest reward summary
    var rewSum  = document.getElementById('ql-reward-summary');
    var rewImg  = document.getElementById('ql-reward-img');
    var rewDesc = document.getElementById('ql-reward-desc');
    if (q.rewards && q.rewards.length && !q.completed) {
      if (rewSum) rewSum.classList.remove('hidden');
      if (rewImg && q.rewards[0]) {
        var r0 = q.rewards[0];
        var rImgSrc = '';
        if (r0.type === 'units') rImgSrc = CDN + 'unit/unit_' + r0.unit + '@2x.webp';
        if (r0.type === 'item' && ITEM_DATA[r0.name]) rImgSrc = ITEM_DATA[r0.name].img;
        if (r0.type === 'item' && r0.name && r0.name.toLowerCase().indexOf('vlajka') > -1) rImgSrc = CDN + 'flags/package1.webp';
        rewImg.innerHTML = rImgSrc ? '<img src="' + rImgSrc + '" style="width:40px;margin:10px;">' : '';
      }
      if (rewDesc) rewDesc.innerHTML = q.rewards.map(function (r) {
        return r.type === 'units' ? r.amount + ' ' + r.unit : r.type === 'item' ? r.name + (r.amount > 1 ? ' ×' + r.amount : '') : '';
      }).join('<br>');
    } else {
      if (rewSum) rewSum.classList.add('hidden');
    }

    // Buttons
    var completeBtn = document.getElementById('ql-complete-btn');
    var skipBtn     = document.getElementById('ql-skip-btn');
    var skipNote    = document.getElementById('ql-skip-note');
    if (q.completed) {
      [completeBtn,skipBtn,skipNote].forEach(function(b){ if(b) b.classList.add('hidden'); });
    } else {
      var allDone = (q.goals||[]).length > 0 && (q.goals||[]).every(function(g){ return g.done; });
      if (allDone) {
        if (completeBtn) { completeBtn.classList.remove('hidden'); completeBtn.dataset.qid = q.id; }
        if (skipBtn)  skipBtn.classList.add('hidden');
        if (skipNote) skipNote.classList.add('hidden');
      } else {
        if (completeBtn) completeBtn.classList.add('hidden');
        if (skipBtn)  { skipBtn.classList.remove('hidden'); skipBtn.classList.add('btn'); skipBtn.dataset.qid = q.id; }
        if (skipNote) skipNote.classList.remove('hidden');
      }
    }
  }
  
  function escHtml(s) {
    return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function updateBadge() {
    var badge = document.getElementById('questlog-badge');
    if (!badge) return;
    var ready = questState.reduce(function(acc,ql){
      return acc + ql.quests.filter(function(q){ return !q.completed; }).length;
    }, 0);
    badge.textContent   = ready;
    badge.style.display = ready > 0 ? 'inline-block' : 'none';
  }

  function claimReward(rewardId) {
    fetch('/api/quest/claim', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({rewardId:rewardId}) })
      .then(function(r){ return r.json(); })
      .then(function(d){ if(d&&d.ok&&d.resources) ['wood','stone','iron'].forEach(function(r){ var e=document.getElementById(r); if(e&&d.resources[r]!==undefined) e.textContent=Math.floor(d.resources[r]); }); })
      .catch(function(){});
    var row = $('tr[data-rid="' + rewardId + '"]');
    if (row) row.remove();
    claimableRews = claimableRews.filter(function(r){ return r.id !== rewardId; });
    toast('Odměna převzata!');
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Reward image tooltip
    document.addEventListener('mouseover', function(e) {
      var img = e.target.closest('[data-reward]');
      if (!img) return;
      var rewardName = img.getAttribute('data-reward');
      var item = ITEM_DATA[rewardName];
      if (item) showItemTooltip(e, item);
    });
    document.addEventListener('mousemove', function(e) {
      var img = e.target.closest('[data-reward]');
      if (img) positionTooltip(e);
    });
    document.addEventListener('mouseout', function(e) {
      var img = e.target.closest('[data-reward]');
      if (img) hideItemTooltip();
    });

    document.addEventListener('click', function(e){
      if (e.target.closest('#new_quest, #questlog-btn')) { e.preventDefault(); openPopup(); }
    });
    document.addEventListener('click', function(e){
      if (e.target.closest('#questlog-close') || e.target.id==='questlog-overlay') { e.preventDefault(); closePopup(); }
    });
    document.addEventListener('keydown', function(e){
      if (e.key==='Escape' && popup && popup.style.display!=='none') closePopup();
    });
    document.addEventListener('click', function(e){
      var link = e.target.closest('.tab-link');
      if (!link) return;
      e.preventDefault();
      var li = link.closest('.qline-tab');
      if (li && li.dataset.tab) activateTab(li.dataset.tab);
    });
    document.addEventListener('click', function(e){
      var hdr = e.target.closest('.questline-header');
      if (!hdr) return;
      e.preventDefault();
      toggleQuestline(hdr);
    });
    document.addEventListener('click', function(e){
      var link = e.target.closest('.quest-link');
      if (!link) return;
      e.preventDefault();
      var qid = link.dataset.questId;
      if (qid) { activeQuestId = qid; renderDetail(qid); }
    });
    document.addEventListener('click', function(e){
      var btn = e.target.closest('#ql-complete-btn');
      if (!btn) return;
      e.preventDefault();
      var qid = btn.dataset.qid;
      if (!qid) return;
      fetch('/api/quest/complete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({questId:qid})}).catch(function(){});
      var q = questMap[qid];
      if (q) { q.completed = true; q.state = 'finished'; }
      toast('Úkol dokončen!');

      // Find next quest in same questline and auto-select it
      var ql = questState.find(function(x){ return x.id === (q && q.questlineId); });
      var nextQ = ql ? ql.quests.find(function(x){ return !x.completed; }) : null;

      // Refresh sidebar link to show next quest
      var sidebarLink = $('.quest-link[data-questline-id="' + (q ? q.questlineId : '') + '"]');
      if (sidebarLink && nextQ) {
        sidebarLink.textContent = nextQ.title;
        sidebarLink.dataset.questId = nextQ.id;
        sidebarLink.closest('li').className = 'quest-state quest-state-new';
      } else if (sidebarLink) {
        sidebarLink.textContent = 'Úkolová řada dokončena';
        sidebarLink.dataset.questId = '';
        sidebarLink.closest('li').className = 'quest-state quest-state-finished completed';
      }

      if (nextQ) {
        activeQuestId = nextQ.id;
        renderDetail(nextQ.id);
      } else {
        renderDetail(qid);
      }
    });
    document.addEventListener('click', function(e){
      var btn = e.target.closest('#ql-skip-btn');
      if (!btn) return;
      e.preventDefault();
      var qid = btn.dataset.qid;
      if (!qid) return;
      var q = questMap[qid];
      if (q) { q.completed=true; q.state='finished'; }
      toast('Úkol přeskočen.');
      renderDetail(qid);
    });
    document.addEventListener('click', function(e){
      var btn = e.target.closest('.ql-claim-btn');
      if (!btn) return;
      e.preventDefault();
      claimReward(btn.dataset.rid);
    });
    updateBadge();
  });

})();