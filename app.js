(() => {
  'use strict';

  const {
    LEAGUES, ALL_CLUBS, CLUB_MAP, STARS_DB, STAR_MAP, PACKS,
    FORMATIONS, FORMATION_MAP, TACTICS, getClubRoster,
    createLeagueTable, sortLeagueTable, createChampionsBracket
  } = window.FC27_DATA;
  const { GOAL_ZONES, Match3DEngine, Goal3DEngine } = window.FC27_3D;

  const STORAGE_KEY = 'fc27_3d_full_v2';

  const clone = (value) => {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  };

  const DEFAULT_STATE = {
    coins: 45000,
    freePackUsed: false,
    ownedStars: ['remiro', 'foyth', 'baena', 'nico', 'david'],
    pro: {
      name: 'Tu Pro',
      pos: 'DC',
      clubId: 'rma',
      ovr: 79,
      xp: 0,
      apps: 0,
      goals: 0,
      ratingSum: 0
    },
    gk: {
      name: 'Tu Portero',
      clubId: 'fcb',
      ovr: 78,
      xp: 0,
      apps: 0,
      saves: 0,
      cleanSheets: 0
    },
    manager: {
      leagueId: 'laliga',
      clubId: 'rma',
      budget: 180,
      ovrBonus: 0,
      round: 0,
      table: createLeagueTable('laliga'),
      signings: []
    },
    ucl: {
      clubId: 'rma',
      bracket: createChampionsBracket('rma')
    },
    lineups: {}
  };

  let state = loadState();
  let activeEngine = null;
  let activeArenaCallback = null;
  const arenaTimers = new Set();
  const arenaSetTimeout = (fn, ms) => { const id = setTimeout(() => { arenaTimers.delete(id); fn(); }, ms); arenaTimers.add(id); return id; };
  let peer = null;
  let conn = null;
  let p2pRole = null; // 'host' | 'guest'
  let p2pGameType = 'match3d';
  let p2pClubs = { host: 'rma', guest: 'fcb' };
  let p2pConnectTimer = null;
  let packModalTimer = null;
  let resetTouchUI = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return clone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...clone(DEFAULT_STATE),
        ...parsed,
        pro: { ...DEFAULT_STATE.pro, ...(parsed.pro || {}) },
        gk: { ...DEFAULT_STATE.gk, ...(parsed.gk || {}) },
        manager: { ...DEFAULT_STATE.manager, ...(parsed.manager || {}) },
        ucl: { ...DEFAULT_STATE.ucl, ...(parsed.ucl || {}) },
        lineups: { ...(parsed.lineups || {}) }
      };
    } catch {
      return clone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }

  function fmt(n) { return Number(n).toLocaleString('es-ES'); }
  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  // ==============================
  // LINEUP & TACTICS MANAGER (ALL MODES)
  // ==============================
  const lineupSelections = {};

  function getLineupStorageKey(mode, clubId) {
    if (mode === 'ut') return 'ut';
    return `${mode}:${clubId || 'rma'}`;
  }

  function buildLineupPool(mode, clubId) {
    if (mode === 'ut') {
      const seen = new Set();
      const owned = [];
      (state.ownedStars || []).forEach(id => {
        if (seen.has(id)) return;
        const s = STAR_MAP[id];
        if (s) {
          seen.add(id);
          owned.push({ id: s.id, name: s.name, pos: s.pos, role: s.role, ovr: s.ovr, num: s.num || 10 });
        }
      });
      return owned;
    }

    const base = getClubRoster(clubId).map(p => ({ ...p }));
    if (mode === 'mgr' && Array.isArray(state.manager.signings)) {
      state.manager.signings.forEach((sid, idx) => {
        const s = STAR_MAP[sid];
        if (!s) return;
        if (!base.some(b => b.name.toLowerCase() === s.name.toLowerCase())) {
          base.push({ id: `sign_${s.id}`, name: s.name, pos: s.pos, role: s.role, ovr: s.ovr, num: s.num || (20 + idx) });
        }
      });
    }
    if (mode === 'pro') {
      const proPlayer = {
        id: '__user_pro__',
        name: state.pro.name || 'Tu Pro',
        pos: state.pro.pos || 'DC',
        role: 'ATT',
        ovr: state.pro.ovr || 79,
        num: 10,
        locked: true,
        tag: 'TÚ'
      };
      base.unshift(proPlayer);
    }
    if (mode === 'gk') {
      const gkPlayer = {
        id: '__user_gk__',
        name: state.gk.name || 'Tu Portero',
        pos: 'POR',
        role: 'GK',
        ovr: state.gk.ovr || 78,
        num: 1,
        locked: true,
        tag: 'TÚ'
      };
      base.unshift(gkPlayer);
    }
    return base;
  }

  function pickBestStarterIds(pool, formationId, mode) {
    const form = FORMATION_MAP[formationId] || FORMATIONS[0];
    const slots = form.slots;
    const chosen = new Array(5).fill(null);
    const used = new Set();

    if (mode === 'pro') {
      const p = pool.find(x => x.id === '__user_pro__');
      if (p) { chosen[4] = p.id; used.add(p.id); }
    } else if (mode === 'gk') {
      const g = pool.find(x => x.id === '__user_gk__');
      if (g) { chosen[0] = g.id; used.add(g.id); }
    }

    const sorted = [...pool].sort((a, b) => b.ovr - a.ovr);
    for (let i = 0; i < 5; i++) {
      if (chosen[i]) continue;
      const wantedRole = slots[i].role;
      const match = sorted.find(p => p.role === wantedRole && !used.has(p.id));
      if (match) { chosen[i] = match.id; used.add(match.id); }
    }
    for (let i = 0; i < 5; i++) {
      if (chosen[i]) continue;
      const any = sorted.find(p => !used.has(p.id));
      if (any) { chosen[i] = any.id; used.add(any.id); }
    }
    return chosen.filter(Boolean);
  }

  function getLineupState(mode, clubId) {
    if (!state.lineups || typeof state.lineups !== 'object') state.lineups = {};
    const key = getLineupStorageKey(mode, clubId);
    const pool = buildLineupPool(mode, clubId);
    const poolMap = Object.fromEntries(pool.map(p => [p.id, p]));
    let saved = state.lineups[key];
    if (!saved || typeof saved !== 'object') {
      saved = {
        formation: '1-2-1',
        tactic: 'balanced',
        starterIds: pickBestStarterIds(pool, '1-2-1', mode)
      };
      state.lineups[key] = saved;
    }
    if (!FORMATION_MAP[saved.formation]) saved.formation = '1-2-1';
    if (!TACTICS.some(t => t.id === saved.tactic)) saved.tactic = 'balanced';

    // Reconcile starterIds with current pool
    const valid = [];
    const seen = new Set();
    (saved.starterIds || []).forEach(id => {
      if (poolMap[id] && !seen.has(id) && valid.length < 5) {
        valid.push(id);
        seen.add(id);
      }
    });

    // Enforce locked user player in Pro / GK modes
    if (mode === 'pro' && poolMap.__user_pro__) {
      const idx = valid.indexOf('__user_pro__');
      if (idx >= 0) valid.splice(idx, 1);
      while (valid.length < 4) {
        const next = pool.find(p => !seen.has(p.id) && p.id !== '__user_pro__');
        if (!next) break;
        valid.push(next.id);
        seen.add(next.id);
      }
      valid.splice(4, 0, '__user_pro__');
      seen.add('__user_pro__');
    } else if (mode === 'gk' && poolMap.__user_gk__) {
      const idx = valid.indexOf('__user_gk__');
      if (idx >= 0) valid.splice(idx, 1);
      valid.unshift('__user_gk__');
      seen.add('__user_gk__');
    }

    while (valid.length < 5) {
      const next = pool.find(p => !seen.has(p.id));
      if (!next) break;
      valid.push(next.id);
      seen.add(next.id);
    }
    saved.starterIds = valid.slice(0, 5);

    const starters = saved.starterIds.map(id => poolMap[id]).filter(Boolean);
    const starterSet = new Set(saved.starterIds);
    const bench = pool.filter(p => !starterSet.has(p.id)).sort((a, b) => b.ovr - a.ovr);
    const avgOvr = starters.length
      ? Math.round(starters.reduce((sum, p) => sum + Number(p.ovr || 80), 0) / starters.length)
      : 0;

    return {
      key,
      formation: saved.formation,
      tactic: saved.tactic,
      starters,
      bench,
      avgOvr
    };
  }

  function renderLineupEditor(containerId, { mode, clubId, title, compact = false, onChange = null }) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const lu = getLineupState(mode, clubId);
    const form = FORMATION_MAP[lu.formation] || FORMATIONS[0];
    const sel = lineupSelections[lu.key] || null;

    if (!lu.starters.length) {
      el.innerHTML = '<div class="ut-squad-empty">Abre sobres o ficha cartas para montar tu alineación.</div>';
      return;
    }

    const nodesHtml = lu.starters.map((p, idx) => {
      const slot = form.slots[idx] || form.slots[form.slots.length - 1];
      const isSel = sel && sel.zone === 'starter' && sel.index === idx;
      return `
        <button type="button" class="pitch-node ${isSel ? 'selected' : ''} ${p.locked ? 'locked' : ''}"
                style="left:${slot.px}%;top:${slot.py}%"
                data-lu-starter="${idx}">
          <span class="pn-top">
            <span class="pn-ovr">${p.ovr}</span>
            <span class="pn-pos">${esc(slot.pos)}</span>
            ${p.tag ? `<span class="pn-tag">${esc(p.tag)}</span>` : ''}
          </span>
          <span class="pn-name">${esc(p.name)}</span>
        </button>
      `;
    }).join('');

    const benchHtml = lu.bench.length
      ? lu.bench.map(p => {
          const isSel = sel && sel.zone === 'bench' && sel.id === p.id;
          return `
            <button type="button" class="bench-chip ${isSel ? 'selected' : ''}" data-lu-bench="${esc(p.id)}">
              <strong>${p.ovr}</strong>
              <span>${esc(p.name)}</span>
              <small>${esc(p.pos)}</small>
            </button>
          `;
        }).join('')
      : '<span class="lineup-hint">No hay suplentes en el banquillo.</span>';

    el.innerHTML = `
      <div class="lineup-editor">
        <div class="lineup-head">
          ${compact ? '' : `<div><h3 class="panel-title">${esc(title || 'Alineación y Táctica')}</h3><p class="panel-sub">Toca dos jugadores para cambiarlos de posición o sacar del banquillo</p></div>`}
          <div class="lineup-controls">
            <span class="badge-pill">GRL ${lu.avgOvr}</span>
            <div class="pill-group" role="group" aria-label="Formación">
              ${FORMATIONS.map(f => `<button type="button" class="pill-opt ${f.id === lu.formation ? 'active' : ''}" data-lu-form="${f.id}">${f.id}</button>`).join('')}
            </div>
            <div class="pill-group" role="group" aria-label="Táctica">
              ${TACTICS.map(t => `<button type="button" class="pill-opt ${t.id === lu.tactic ? 'active' : ''}" data-lu-tactic="${t.id}">${t.name}</button>`).join('')}
            </div>
            <button type="button" class="btn btn-sm btn-outline" data-lu-auto="1">Mejor 5</button>
          </div>
        </div>
        <div class="lineup-body">
          <div class="pitch-board">
            <div class="pitch-box-l"></div>
            <div class="pitch-box-r"></div>
            ${nodesHtml}
          </div>
          <div class="bench-wrap">
            <div class="bench-title">
              <span>Banquillo (${lu.bench.length})</span>
              <span>${sel ? 'Elige con quién cambiar' : 'Toca para cambiar'}</span>
            </div>
            <div class="bench-list">${benchHtml}</div>
          </div>
        </div>
      </div>
    `;

    const rerender = () => {
      saveState();
      renderLineupEditor(containerId, { mode, clubId, title, compact, onChange });
      if (typeof onChange === 'function') onChange();
    };

    el.querySelectorAll('[data-lu-form]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.lineups[lu.key].formation = btn.dataset.luForm;
        lineupSelections[lu.key] = null;
        rerender();
        showToast(`Formación ${btn.dataset.luForm} aplicada`);
      });
    });

    el.querySelectorAll('[data-lu-tactic]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.lineups[lu.key].tactic = btn.dataset.luTactic;
        rerender();
        const tName = TACTICS.find(t => t.id === btn.dataset.luTactic)?.name || btn.dataset.luTactic;
        showToast(`Táctica ${tName} activada`);
      });
    });

    el.querySelector('[data-lu-auto]')?.addEventListener('click', () => {
      const pool = buildLineupPool(mode, clubId);
      state.lineups[lu.key].starterIds = pickBestStarterIds(pool, state.lineups[lu.key].formation, mode);
      lineupSelections[lu.key] = null;
      rerender();
      showToast('Mejor alineación aplicada');
    });

    el.querySelectorAll('[data-lu-starter]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.luStarter);
        const clicked = lu.starters[idx];
        if (!clicked) return;
        if (clicked.locked) {
          showToast(`${clicked.name} siempre es titular en esta carrera; elige un compañero`);
          return;
        }
        const cur = lineupSelections[lu.key];
        if (!cur) {
          lineupSelections[lu.key] = { zone: 'starter', index: idx, id: clicked.id };
          rerender();
          return;
        }
        if (cur.zone === 'starter' && cur.index === idx) {
          lineupSelections[lu.key] = null;
          rerender();
          return;
        }
        const ids = [...state.lineups[lu.key].starterIds];
        if (cur.zone === 'starter') {
          const tmp = ids[cur.index];
          ids[cur.index] = ids[idx];
          ids[idx] = tmp;
        } else if (cur.zone === 'bench') {
          ids[idx] = cur.id;
        }
        state.lineups[lu.key].starterIds = ids;
        lineupSelections[lu.key] = null;
        rerender();
        showToast('Alineación actualizada');
      });
    });

    el.querySelectorAll('[data-lu-bench]').forEach(btn => {
      btn.addEventListener('click', () => {
        const bid = btn.dataset.luBench;
        const cur = lineupSelections[lu.key];
        if (!cur) {
          lineupSelections[lu.key] = { zone: 'bench', id: bid };
          rerender();
          return;
        }
        if (cur.zone === 'bench' && cur.id === bid) {
          lineupSelections[lu.key] = null;
          rerender();
          return;
        }
        if (cur.zone === 'bench') {
          lineupSelections[lu.key] = { zone: 'bench', id: bid };
          rerender();
          return;
        }
        // Swap starter with bench player
        const ids = [...state.lineups[lu.key].starterIds];
        ids[cur.index] = bid;
        state.lineups[lu.key].starterIds = ids;
        lineupSelections[lu.key] = null;
        rerender();
        showToast('Cambio de titular realizado');
      });
    });
  }

  let toastTimer = null;
  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 2700);
  }

  // ==============================
  // NAVIGATION & SUBTABS
  // ==============================
  function switchView(name, subtab = null) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    const target = document.getElementById(`view-${name}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('.nav-pill, .bnav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.nav === name);
    });

    if (name === 'career' && subtab) switchCareerTab(subtab);
    if (name === 'manager' && subtab) switchMgrTab(subtab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  document.addEventListener('click', e => {
    const navEl = e.target.closest('[data-nav]');
    if (navEl) {
      switchView(navEl.dataset.nav, navEl.dataset.subtab || null);
    }
  });

  function switchCareerTab(tab) {
    document.querySelectorAll('[data-career-tab]').forEach(b => b.classList.toggle('active', b.dataset.careerTab === tab));
    document.getElementById('career-pro-pane').classList.toggle('hidden', tab !== 'pro');
    document.getElementById('career-gk-pane').classList.toggle('hidden', tab !== 'gk');
  }
  document.querySelectorAll('[data-career-tab]').forEach(b => b.addEventListener('click', () => switchCareerTab(b.dataset.careerTab)));

  function switchMgrTab(tab) {
    document.querySelectorAll('[data-mgr-tab]').forEach(b => b.classList.toggle('active', b.dataset.mgrTab === tab));
    document.getElementById('mgr-league-pane').classList.toggle('hidden', tab !== 'mgr');
    document.getElementById('mgr-ucl-pane').classList.toggle('hidden', tab !== 'ucl');
  }
  document.querySelectorAll('[data-mgr-tab]').forEach(b => b.addEventListener('click', () => switchMgrTab(b.dataset.mgrTab)));

  document.querySelectorAll('[data-ut-tab]').forEach(b => {
    b.addEventListener('click', () => {
      const tab = b.dataset.utTab;
      document.querySelectorAll('[data-ut-tab]').forEach(x => x.classList.toggle('active', x.dataset.utTab === tab));
      document.getElementById('ut-packs-pane').classList.toggle('hidden', tab !== 'packs');
      document.getElementById('ut-market-pane').classList.toggle('hidden', tab !== 'market');
    });
  });

  // ==============================
  // HOME: 5 BIG LEAGUES EXPLORER
  // ==============================
  let selectedHomeLeague = 'laliga';

  function renderHomeLeagues() {
    const tabs = document.getElementById('home-league-tabs');
    tabs.innerHTML = LEAGUES.map(lg => `
      <button class="league-tab ${lg.id === selectedHomeLeague ? 'active' : ''}" data-hl="${lg.id}">
        ${lg.flag} ${lg.name}
      </button>
    `).join('');

    tabs.querySelectorAll('[data-hl]').forEach(b => {
      b.addEventListener('click', () => {
        selectedHomeLeague = b.dataset.hl;
        renderHomeLeagues();
      });
    });

    const lg = LEAGUES.find(l => l.id === selectedHomeLeague) || LEAGUES[0];
    const grid = document.getElementById('home-clubs-grid');
    grid.innerHTML = lg.clubs.map(c => `
      <div class="club-tile">
        <div class="club-tile-top">
          <div class="club-crest" style="background:${c.kit};color:${c.text}">${c.short}</div>
          <div>
            <strong>${c.name}</strong>
            <small>GRL ${c.ovr} · ${c.budget}M€</small>
          </div>
        </div>
        <div class="club-stars-line">${c.stars.slice(0, 3).join(', ')}</div>
        <button class="btn btn-sm btn-outline" data-quick-club="${c.id}">Jugar 3D</button>
      </div>
    `).join('');

    grid.querySelectorAll('[data-quick-club]').forEach(btn => {
      btn.addEventListener('click', () => {
        const club = CLUB_MAP[btn.dataset.quickClub];
        const rivals = ALL_CLUBS.filter(x => x.id !== club.id && x.ovr >= 85);
        const away = rivals[Math.floor(Math.random() * rivals.length)];
        const lu = getLineupState('quick', club.id);
        launchMatch3D({
          mode: 'normal',
          homeClub: club,
          awayClub: away,
          homeFormation: lu.formation,
          homeTactic: lu.tactic,
          homeLineup: lu.starters,
          onDone: (res) => {
            const reward = res.home > res.away ? 6000 : (res.home === res.away ? 3000 : 1500);
            state.coins += reward;
            saveState();
            renderHeader();
            return `${res.home > res.away ? '¡Victoria!' : res.home === res.away ? 'Empate' : 'Derrota'} · +${fmt(reward)} monedas`;
          }
        });
      });
    });
  }

  // ==============================
  // QUICK MATCH 3D PICKER
  // ==============================
  function fillLeagueSelect(el, selectedId) {
    el.innerHTML = LEAGUES.map(l => `<option value="${l.id}" ${l.id === selectedId ? 'selected' : ''}>${l.flag} ${l.name}</option>`).join('');
  }

  function fillClubSelect(el, leagueId, selectedClubId) {
    const lg = LEAGUES.find(l => l.id === leagueId) || LEAGUES[0];
    el.innerHTML = lg.clubs.map(c => `<option value="${c.id}" ${c.id === selectedClubId ? 'selected' : ''}>${c.name} (GRL ${c.ovr})</option>`).join('');
  }

  function fillAllClubsSelect(el, selectedClubId) {
    el.innerHTML = LEAGUES.map(lg => `
      <optgroup label="${lg.flag} ${lg.name}">
        ${lg.clubs.map(c => `<option value="${c.id}" ${c.id === selectedClubId ? 'selected' : ''}>${c.name} (${c.ovr})</option>`).join('')}
      </optgroup>
    `).join('');
  }

  function renderClubPreview(containerId, clubId) {
    const c = CLUB_MAP[clubId] || ALL_CLUBS[0];
    document.getElementById(containerId).innerHTML = `
      <div class="club-crest" style="width:46px;height:46px;font-size:18px;background:${c.kit};color:${c.text}">${c.short}</div>
      <div>
        <strong style="font-size:15px">${c.name}</strong>
        <div style="font-size:12px;color:var(--volt);font-weight:700">GRL ${c.ovr} · ATA ${c.att} · MED ${c.mid} · DEF ${c.def}</div>
        <div style="font-size:11.5px;color:var(--muted)">${c.stars.join(' · ')}</div>
      </div>
    `;
  }

  function initQuickMatchPicker() {
    const hl = document.getElementById('qm-home-league');
    const hc = document.getElementById('qm-home-club');
    const al = document.getElementById('qm-away-league');
    const ac = document.getElementById('qm-away-club');

    fillLeagueSelect(hl, 'laliga');
    fillClubSelect(hc, 'laliga', 'rma');
    fillLeagueSelect(al, 'premier');
    fillClubSelect(ac, 'premier', 'mci');

    const refresh = () => {
      renderClubPreview('qm-home-preview', hc.value);
      renderClubPreview('qm-away-preview', ac.value);
      const club = CLUB_MAP[hc.value];
      renderLineupEditor('lineup-editor-quick', {
        mode: 'quick',
        clubId: hc.value,
        title: `Alineación Titular — ${club ? club.name : 'Local'}`
      });
    };
    hl.addEventListener('change', () => { fillClubSelect(hc, hl.value); refresh(); });
    al.addEventListener('change', () => { fillClubSelect(ac, al.value); refresh(); });
    hc.addEventListener('change', refresh);
    ac.addEventListener('change', refresh);
    refresh();

    document.getElementById('btn-start-quick3d').addEventListener('click', () => {
      const homeClub = CLUB_MAP[hc.value];
      const awayClub = CLUB_MAP[ac.value];
      const lu = getLineupState('quick', homeClub.id);
      const weatherEl = document.getElementById('qm-weather');
      launchMatch3D({
        mode: 'normal',
        homeClub,
        awayClub,
        weather: weatherEl ? weatherEl.value : 'random',
        homeFormation: lu.formation,
        homeTactic: lu.tactic,
        homeLineup: lu.starters,
        onDone: (res) => {
          const coins = res.home > res.away ? 6500 : (res.home === res.away ? 3000 : 1500);
          state.coins += coins;
          saveState();
          renderHeader();
          return `Recompensa: +${fmt(coins)} monedas`;
        }
      });
    });
  }

  // ==============================
  // CAREERS: PLAYER PRO & GK 3D
  // ==============================
  function renderCareers() {
    const proClub = CLUB_MAP[state.pro.clubId] || ALL_CLUBS[0];
    document.getElementById('pro-card-name').textContent = `${state.pro.name} (${state.pro.pos})`;
    document.getElementById('pro-card-club').textContent = `${proClub.flag} ${proClub.name} · ${proClub.leagueName}`;
    document.getElementById('pro-card-ovr').textContent = `GRL ${state.pro.ovr}`;
    document.getElementById('pro-st-apps').textContent = state.pro.apps;
    document.getElementById('pro-st-goals').textContent = state.pro.goals;
    const avgRat = state.pro.apps ? (state.pro.ratingSum / state.pro.apps).toFixed(1) : '6.5';
    document.getElementById('pro-st-rating').textContent = avgRat;
    document.getElementById('pro-st-xp').textContent = `${state.pro.xp}/100`;

    document.getElementById('pro-input-name').value = state.pro.name;
    document.getElementById('pro-input-pos').value = state.pro.pos;
    const proLg = document.getElementById('pro-input-league');
    const proCb = document.getElementById('pro-input-club');
    fillLeagueSelect(proLg, proClub.leagueId);
    fillClubSelect(proCb, proClub.leagueId, proClub.id);

    // Pro transfer offers
    const proOffers = ALL_CLUBS.filter(c => c.id !== proClub.id && c.ovr <= state.pro.ovr + 10).slice(0, 4);
    document.getElementById('pro-offers-list').innerHTML = proOffers.map(c => `
      <div class="offer-row">
        <div>
          <strong>${c.flag} ${c.name}</strong>
          <div style="font-size:11.5px;color:var(--muted)">${c.leagueName} · GRL ${c.ovr}</div>
        </div>
        <button class="btn btn-sm btn-volt" data-pro-transfer="${c.id}">Fichar</button>
      </div>
    `).join('');
    document.querySelectorAll('[data-pro-transfer]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.pro.clubId = btn.dataset.proTransfer;
        saveState();
        renderCareers();
        showToast(`¡Fichaste por ${CLUB_MAP[state.pro.clubId].name}!`);
      });
    });

    // GK Career
    const gkClub = CLUB_MAP[state.gk.clubId] || ALL_CLUBS[1];
    document.getElementById('gk-card-name').textContent = `${state.gk.name} (POR)`;
    document.getElementById('gk-card-club').textContent = `${gkClub.flag} ${gkClub.name} · ${gkClub.leagueName}`;
    document.getElementById('gk-card-ovr').textContent = `GRL ${state.gk.ovr}`;
    document.getElementById('gk-st-apps').textContent = state.gk.apps;
    document.getElementById('gk-st-saves').textContent = state.gk.saves;
    document.getElementById('gk-st-cs').textContent = state.gk.cleanSheets;
    document.getElementById('gk-st-xp').textContent = `${state.gk.xp}/100`;
    document.getElementById('gk-input-name').value = state.gk.name;
    fillAllClubsSelect(document.getElementById('gk-input-club'), gkClub.id);

    const gkOffers = ALL_CLUBS.filter(c => c.id !== gkClub.id && c.ovr >= 84).slice(0, 3);
    document.getElementById('gk-offers-list').innerHTML = gkOffers.map(c => `
      <div class="offer-row">
        <div>
          <strong>${c.flag} ${c.name}</strong>
          <div style="font-size:11.5px;color:var(--muted)">Oferta de Portero Titular</div>
        </div>
        <button class="btn btn-sm btn-outline" data-gk-transfer="${c.id}">Aceptar</button>
      </div>
    `).join('');
    document.querySelectorAll('[data-gk-transfer]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.gk.clubId = btn.dataset.gkTransfer;
        saveState();
        renderCareers();
        showToast(`¡Nuevo portero de ${CLUB_MAP[state.gk.clubId].name}!`);
      });
    });

    renderLineupEditor('lineup-editor-pro', {
      mode: 'pro',
      clubId: proClub.id,
      title: `Alineación del Equipo — ${proClub.name}`
    });
    renderLineupEditor('lineup-editor-gk', {
      mode: 'gk',
      clubId: gkClub.id,
      title: `Alineación Defensiva — ${gkClub.name}`
    });
  }

  document.getElementById('pro-input-league').addEventListener('change', e => {
    fillClubSelect(document.getElementById('pro-input-club'), e.target.value);
  });

  document.getElementById('btn-save-pro').addEventListener('click', () => {
    state.pro.name = document.getElementById('pro-input-name').value.trim() || 'Tu Pro';
    state.pro.pos = document.getElementById('pro-input-pos').value;
    state.pro.clubId = document.getElementById('pro-input-club').value;
    saveState();
    renderCareers();
    showToast('Perfil de Carrera Jugador guardado');
  });

  document.getElementById('btn-save-gk').addEventListener('click', () => {
    state.gk.name = document.getElementById('gk-input-name').value.trim() || 'Tu Portero';
    state.gk.clubId = document.getElementById('gk-input-club').value;
    saveState();
    renderCareers();
    showToast('Perfil de Carrera Portero guardado');
  });

  document.getElementById('btn-play-pro-match').addEventListener('click', () => {
    state.pro.name = document.getElementById('pro-input-name').value.trim() || 'Tu Pro';
    state.pro.pos = document.getElementById('pro-input-pos').value;
    state.pro.clubId = document.getElementById('pro-input-club').value;
    saveState();
    renderCareers();
    const homeClub = CLUB_MAP[state.pro.clubId];
    const sameLeague = ALL_CLUBS.filter(c => c.leagueId === homeClub.leagueId && c.id !== homeClub.id);
    const awayClub = sameLeague[Math.floor(Math.random() * sameLeague.length)] || ALL_CLUBS[1];
    const lu = getLineupState('pro', homeClub.id);

    launchMatch3D({
      mode: 'pro',
      homeClub,
      awayClub,
      proName: state.pro.name,
      proPos: state.pro.pos,
      homeFormation: lu.formation,
      homeTactic: lu.tactic,
      homeLineup: lu.starters,
      onDone: (res) => {
        const rat = Number((res.proRating || 6.8).toFixed(1));
        const goals = res.proGoals || 0;
        const xpGain = Math.round(25 + goals * 28 + (rat - 6) * 14);
        state.pro.apps++;
        state.pro.goals += goals;
        state.pro.ratingSum += rat;
        state.pro.xp += xpGain;
        let lvlTxt = '';
        while (state.pro.xp >= 100 && state.pro.ovr < 99) {
          state.pro.xp -= 100;
          state.pro.ovr++;
          lvlTxt = ` · ¡SUBES A GRL ${state.pro.ovr}!`;
        }
        state.coins += 5000 + goals * 1500;
        saveState();
        renderAll();
        return `Nota: ${rat} · Goles Pro: ${goals} · +${xpGain} XP${lvlTxt}`;
      }
    });
  });

  document.getElementById('btn-play-gk-match').addEventListener('click', () => {
    state.gk.name = document.getElementById('gk-input-name').value.trim() || 'Tu Portero';
    state.gk.clubId = document.getElementById('gk-input-club').value;
    saveState();
    renderCareers();
    const gkClub = CLUB_MAP[state.gk.clubId];
    const rivals = ALL_CLUBS.filter(c => c.id !== gkClub.id);
    const rival = rivals[Math.floor(Math.random() * rivals.length)];
    launchGKCareer3D(gkClub, rival);
  });

  // ==============================
  // MANAGER MODE (5 LEAGUES) & CHAMPIONS
  // ==============================
  function getMgrNextOpponent() {
    const lg = LEAGUES.find(l => l.id === state.manager.leagueId) || LEAGUES[0];
    const others = lg.clubs.filter(c => c.id !== state.manager.clubId);
    if (!others.length) return lg.clubs[0];
    return others[state.manager.round % others.length];
  }

  function renderManager() {
    if (!state.manager || !LEAGUES.some(l => l.id === state.manager.leagueId)) {
      state.manager = clone(DEFAULT_STATE.manager);
    }
    const currentLeague = LEAGUES.find(l => l.id === state.manager.leagueId) || LEAGUES[0];
    if (!Array.isArray(state.manager.table) || !state.manager.table.length) state.manager.table = createLeagueTable(currentLeague.id);
    if (!Array.isArray(state.manager.signings)) state.manager.signings = [];
    const lgSel = document.getElementById('mgr-league-select');
    const cbSel = document.getElementById('mgr-club-select');
    fillLeagueSelect(lgSel, state.manager.leagueId);
    fillClubSelect(cbSel, state.manager.leagueId, state.manager.clubId);

    const club = CLUB_MAP[state.manager.clubId] || ALL_CLUBS[0];
    const lg = LEAGUES.find(l => l.id === state.manager.leagueId) || LEAGUES[0];
    const maxRounds = lg.clubs.length - 1;
    const effOvr = Math.min(99, club.ovr + (state.manager.ovrBonus || 0));

    document.getElementById('mgr-budget').textContent = `${state.manager.budget}M €`;
    document.getElementById('mgr-round').textContent = `${Math.min(state.manager.round + 1, maxRounds)} / ${maxRounds}`;
    document.getElementById('mgr-ovr').textContent = effOvr;
    document.getElementById('mgr-table-title').textContent = `Clasificación — ${lg.flag} ${lg.name}`;

    const opp = getMgrNextOpponent();
    const isFinished = state.manager.round >= maxRounds;
    document.getElementById('mgr-next-title').textContent = isFinished
      ? `¡Temporada de ${lg.name} finalizada!`
      : `${club.name} vs ${opp.name}`;
    document.getElementById('btn-mgr-play3d').disabled = isFinished;
    document.getElementById('btn-mgr-sim').disabled = isFinished;

    // Render Table
    const sorted = sortLeagueTable(state.manager.table);
    const tbody = document.querySelector('#mgr-table tbody');
    tbody.innerHTML = sorted.map((row, idx) => `
      <tr class="${row.clubId === state.manager.clubId ? 'user-row' : ''}">
        <td>${idx + 1}</td>
        <td>${row.name}</td>
        <td>${row.pj}</td>
        <td>${row.pg}</td>
        <td>${row.pe}</td>
        <td>${row.pp}</td>
        <td>${row.gf - row.gc >= 0 ? '+' : ''}${row.gf - row.gc}</td>
        <td><strong>${row.pts}</strong></td>
      </tr>
    `).join('');

    // Manager transfer targets
    const targets = STARS_DB.filter(s => {
      const feeM = Math.max(25, Math.round((s.ovr - 80) * 10));
      return s.tier !== 'icon' && s.club !== club.short && !state.manager.signings.includes(s.id) && feeM <= state.manager.budget;
    }).slice(0, 5);
    document.getElementById('mgr-transfers').innerHTML = targets.map(s => {
      const feeM = Math.max(25, Math.round((s.ovr - 80) * 10));
      return `
        <div class="offer-row">
          <div>
            <strong>${s.ovr} ${s.name} (${s.pos})</strong>
            <div style="font-size:11.5px;color:var(--muted)">${s.club} · ${s.league} · +1 GRL al equipo</div>
          </div>
          <button class="btn btn-sm btn-volt" data-mgr-sign="${s.id}" data-fee="${feeM}" ${state.manager.budget < feeM ? 'disabled' : ''}>${feeM}M €</button>
        </div>
      `;
    }).join('');

    document.querySelectorAll('[data-mgr-sign]').forEach(btn => {
      btn.addEventListener('click', () => {
        const fee = Number(btn.dataset.fee);
        const sid = btn.dataset.mgrSign;
        if (state.manager.budget < fee) return;
        state.manager.budget -= fee;
        state.manager.ovrBonus = (state.manager.ovrBonus || 0) + 1;
        state.manager.signings.push(sid);
        saveState();
        renderManager();
        showToast(`¡${STAR_MAP[sid].name} fichado por ${fee}M €!`);
      });
    });

    renderLineupEditor('lineup-editor-mgr', {
      mode: 'mgr',
      clubId: club.id,
      title: `Alineación de Liga — ${club.name}`
    });
  }

  function applyLeagueRoundResult(userHomeGoals, userAwayGoals) {
    const opp = getMgrNextOpponent();
    const recordMatch = (homeId, awayId, hg, ag) => {
      const h = state.manager.table.find(r => r.clubId === homeId);
      const a = state.manager.table.find(r => r.clubId === awayId);
      if (!h || !a) return;
      h.pj++; a.pj++;
      h.gf += hg; h.gc += ag;
      a.gf += ag; a.gc += hg;
      if (hg > ag) { h.pg++; h.pts += 3; a.pp++; }
      else if (hg < ag) { a.pg++; a.pts += 3; h.pp++; }
      else { h.pe++; a.pe++; h.pts++; a.pts++; }
    };

    recordMatch(state.manager.clubId, opp.id, userHomeGoals, userAwayGoals);

    // Simulate remaining clubs in league
    const othersRaw = state.manager.table.filter(r => r.clubId !== state.manager.clubId && r.clubId !== opp.id);
    const rot = othersRaw.length ? (state.manager.round % othersRaw.length) : 0;
    const others = othersRaw.slice(rot).concat(othersRaw.slice(0, rot));
    for (let i = 0; i + 1 < others.length; i += 2) {
      const t1 = others[i], t2 = others[i + 1];
      const g1 = Math.floor(Math.random() * 3.2 + (t1.ovr - t2.ovr) * 0.08);
      const g2 = Math.floor(Math.random() * 3.2 + (t2.ovr - t1.ovr) * 0.08);
      recordMatch(t1.clubId, t2.clubId, Math.max(0, g1), Math.max(0, g2));
    }

    state.manager.round++;
    state.manager.budget += userHomeGoals > userAwayGoals ? 12 : 5;
    saveState();
    renderManager();
  }

  document.getElementById('mgr-league-select').addEventListener('change', e => {
    fillClubSelect(document.getElementById('mgr-club-select'), e.target.value);
  });

  document.getElementById('btn-mgr-new').addEventListener('click', () => {
    const lid = document.getElementById('mgr-league-select').value;
    const cid = document.getElementById('mgr-club-select').value;
    const c = CLUB_MAP[cid];
    state.manager = {
      leagueId: lid,
      clubId: cid,
      budget: c.budget,
      ovrBonus: 0,
      round: 0,
      table: createLeagueTable(lid),
      signings: []
    };
    saveState();
    renderManager();
    showToast(`Nueva temporada Manager iniciada con ${c.name}`);
  });

  document.getElementById('btn-mgr-train').addEventListener('click', () => {
    const club = CLUB_MAP[state.manager.clubId];
    const trainingCap = Math.max(0, 99 - club.ovr);
    if ((state.manager.ovrBonus || 0) >= trainingCap) { showToast('El club ya alcanzó su límite de GRL'); return; }
    if (state.manager.budget < 15) { showToast('Necesitas 15M € para entrenar'); return; }
    state.manager.budget -= 15;
    state.manager.ovrBonus = (state.manager.ovrBonus || 0) + 1;
    saveState();
    renderManager();
    showToast('¡Entrenamiento completado! +1 GRL del club');
  });

  document.getElementById('btn-mgr-sim').addEventListener('click', () => {
    const c = CLUB_MAP[state.manager.clubId];
    const opp = getMgrNextOpponent();
    const myOvr = c.ovr + (state.manager.ovrBonus || 0);
    const hg = Math.max(0, Math.round(Math.random() * 2.8 + (myOvr - opp.ovr) * 0.1));
    const ag = Math.max(0, Math.round(Math.random() * 2.4 + (opp.ovr - myOvr) * 0.1));
    applyLeagueRoundResult(hg, ag);
    showToast(`Resultado Jornada: ${c.short} ${hg} - ${ag} ${opp.short}`);
  });

  document.getElementById('btn-mgr-play3d').addEventListener('click', () => {
    const c = CLUB_MAP[state.manager.clubId];
    const opp = getMgrNextOpponent();
    const lu = getLineupState('mgr', c.id);
    launchMatch3D({
      mode: 'normal',
      homeClub: { ...c, ovr: Math.min(99, c.ovr + (state.manager.ovrBonus || 0)) },
      awayClub: opp,
      homeFormation: lu.formation,
      homeTactic: lu.tactic,
      homeLineup: lu.starters,
      onDone: (res) => {
        applyLeagueRoundResult(res.home, res.away);
        return `Jornada de Liga registrada · +${res.home > res.away ? '12M €' : '5M €'} al presupuesto`;
      }
    });
  });

  // CHAMPIONS LEAGUE
  function renderUCL() {
    if (!state.ucl || !CLUB_MAP[state.ucl.clubId] || !state.ucl.bracket || !Array.isArray(state.ucl.bracket.rounds)) {
      state.ucl = { clubId: 'rma', bracket: createChampionsBracket('rma') };
      saveState();
    }
    fillAllClubsSelect(document.getElementById('ucl-club-select'), state.ucl.clubId);
    const br = state.ucl.bracket;
    const roundNames = ['CUARTOS DE FINAL', 'SEMIFINALES', 'GRAN FINAL', 'TORNEO FINALIZADO'];
    document.getElementById('ucl-round-badge').textContent = roundNames[Math.min(3, br.round)];

    const curTies = br.rounds[br.round] || [];
    const userTie = curTies.find(t => t.home === state.ucl.clubId || t.away === state.ucl.clubId);

    if (br.champion) {
      const champ = CLUB_MAP[br.champion];
      document.getElementById('ucl-next-title').textContent = `🏆 CAMPEÓN DE EUROPA: ${champ.name}`;
      document.getElementById('btn-ucl-play3d').disabled = true;
      document.getElementById('btn-ucl-sim').disabled = true;
    } else if (br.userEliminated) {
      document.getElementById('ucl-next-title').textContent = 'Has quedado eliminado — inicia un nuevo sorteo';
      document.getElementById('btn-ucl-play3d').disabled = true;
      document.getElementById('btn-ucl-sim').disabled = true;
    } else if (userTie) {
      document.getElementById('ucl-next-title').textContent = `${CLUB_MAP[userTie.home].name} vs ${CLUB_MAP[userTie.away].name}`;
      document.getElementById('btn-ucl-play3d').disabled = false;
      document.getElementById('btn-ucl-sim').disabled = false;
    }

    const colTitles = ['Cuartos de Final', 'Semifinales', 'Gran Final'];
    document.getElementById('ucl-bracket').innerHTML = colTitles.map((title, rIdx) => {
      const ties = br.rounds[rIdx] || [];
      return `
        <div class="bracket-col">
          <h4>${title}</h4>
          ${ties.length ? ties.map(t => {
            const isU = t.home === state.ucl.clubId || t.away === state.ucl.clubId;
            return `
              <div class="tie-card ${isU ? 'user-tie' : ''}">
                <div class="tie-line"><span>${CLUB_MAP[t.home].flag} ${CLUB_MAP[t.home].name}</span><strong>${t.hScore ?? '-'}</strong></div>
                <div class="tie-line"><span>${CLUB_MAP[t.away].flag} ${CLUB_MAP[t.away].name}</span><strong>${t.aScore ?? '-'}</strong></div>
              </div>
            `;
          }).join('') : '<div class="tie-card" style="color:var(--muted);font-size:12.5px">Por definir</div>'}
        </div>
      `;
    }).join('');
  }

  function resolveUCLRound(userH, userA) {
    const br = state.ucl.bracket;
    const ties = br.rounds[br.round];
    if (!ties) return;
    const winners = [];

    ties.forEach(t => {
      const isUserHome = t.home === state.ucl.clubId;
      const isUserAway = t.away === state.ucl.clubId;
      if (isUserHome || isUserAway) {
        let hg = isUserHome ? userH : userA;
        let ag = isUserHome ? userA : userH;
        if (hg === ag) { // Tie-breaker penalty goal
          if (Math.random() < 0.55) hg++; else ag++;
        }
        t.hScore = hg; t.aScore = ag;
        const winId = hg > ag ? t.home : t.away;
        winners.push(winId);
        if (winId !== state.ucl.clubId) br.userEliminated = true;
      } else {
        const c1 = CLUB_MAP[t.home], c2 = CLUB_MAP[t.away];
        let hg = Math.floor(Math.random() * 3 + (c1.ovr > c2.ovr ? 0.6 : 0));
        let ag = Math.floor(Math.random() * 3 + (c2.ovr > c1.ovr ? 0.6 : 0));
        if (hg === ag) hg++;
        t.hScore = hg; t.aScore = ag;
        winners.push(hg > ag ? t.home : t.away);
      }
    });

    if (br.round === 2) {
      br.champion = winners[0];
      br.round = 3;
      if (br.champion === state.ucl.clubId) {
        state.coins += 25000;
        showToast('🏆 ¡CAMPEÓN DE LA CHAMPIONS LEAGUE! +25.000 monedas');
      }
    } else {
      const next = [];
      for (let i = 0; i < winners.length; i += 2) {
        next.push({ home: winners[i], away: winners[i + 1], hScore: null, aScore: null });
      }
      br.round++;
      br.rounds[br.round] = next;
    }
    saveState();
    renderAll();
  }

  document.getElementById('btn-ucl-reset').addEventListener('click', () => {
    const cid = document.getElementById('ucl-club-select').value;
    state.ucl.clubId = cid;
    state.ucl.bracket = createChampionsBracket(cid);
    saveState();
    renderUCL();
    showToast(`Sorteo Champions creado para ${CLUB_MAP[cid].name}`);
  });

  document.getElementById('btn-ucl-sim').addEventListener('click', () => {
    const hg = Math.floor(Math.random() * 3 + 1);
    const ag = Math.floor(Math.random() * 3);
    resolveUCLRound(hg, ag);
  });

  document.getElementById('btn-ucl-play3d').addEventListener('click', () => {
    const br = state.ucl.bracket;
    const ties = br.rounds[br.round] || [];
    const tie = ties.find(t => t.home === state.ucl.clubId || t.away === state.ucl.clubId);
    if (!tie) return;
    const oppId = tie.home === state.ucl.clubId ? tie.away : tie.home;
    const uclClub = CLUB_MAP[state.ucl.clubId];
    const luMode = state.manager.clubId === uclClub.id ? 'mgr' : 'quick';
    const lu = getLineupState(luMode, uclClub.id);
    launchMatch3D({
      mode: 'normal',
      homeClub: uclClub,
      awayClub: CLUB_MAP[oppId],
      homeFormation: lu.formation,
      homeTactic: lu.tactic,
      homeLineup: lu.starters,
      onDone: (res) => {
        resolveUCLRound(res.home, res.away);
        return state.ucl.bracket.userEliminated ? 'Eliminado de la Champions League' : '¡Avanzas en la Champions League!';
      }
    });
  });

  // ==============================
  // FRIENDS 2P QR (PeerJS WebRTC + QRCode + Local Fallback)
  // ==============================
  function initFriendsView() {
    fillAllClubsSelect(document.getElementById('qr-host-club'), 'rma');
    fillAllClubsSelect(document.getElementById('qr-guest-club'), 'fcb');

    document.getElementById('btn-create-qr').addEventListener('click', createQRRoom);
    document.getElementById('btn-join-qr').addEventListener('click', () => {
      const code = document.getElementById('qr-join-input').value.trim();
      if (!code) { showToast('Introduce el código de sala'); return; }
      joinQRRoom(code);
    });
    document.getElementById('btn-local-penalties').addEventListener('click', () => {
      launchPenalties3D({ local: true, homeClub: CLUB_MAP['rma'], awayClub: CLUB_MAP['fcb'] });
    });

    // Check URL query ?join=fc27-xxxx
    const params = new URLSearchParams(window.location.search);
    const autoJoin = params.get('join');
    if (autoJoin) {
      switchView('friends');
      document.getElementById('qr-join-input').value = autoJoin;
      setTimeout(() => joinQRRoom(autoJoin), 400);
    }
  }

  function renderQRSVG(urlText) {
    const holder = document.getElementById('qr-svg-holder');
    if (typeof window.qrcode === 'function') {
      const qr = window.qrcode(0, 'M');
      qr.addData(urlText);
      qr.make();
      holder.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } else {
      holder.innerHTML = `<div style="color:#000;padding:20px;font-size:12px">QR listo: ${urlText}</div>`;
    }
  }

  function cleanupPeer() {
    if (p2pConnectTimer) { clearTimeout(p2pConnectTimer); p2pConnectTimer = null; }
    if (conn) { try { conn.close(); } catch {} conn = null; }
    if (peer) { try { peer.destroy(); } catch {} peer = null; }
  }

  function createQRRoom() {
    if (typeof window.Peer !== 'function') {
      showToast('PeerJS no disponible en esta red; usa el modo Local 2P');
      return;
    }
    cleanupPeer();
    const roomId = `fc27-${Math.floor(1000 + Math.random() * 9000)}`;
    p2pRole = 'host';
    p2pGameType = document.getElementById('qr-game-type').value;
    p2pClubs.host = document.getElementById('qr-host-club').value;
    p2pClubs.guest = document.getElementById('qr-guest-club').value || (p2pClubs.host === 'fcb' ? 'rma' : 'fcb');

    document.getElementById('qr-conn-status').textContent = 'Abriendo sala...';
    peer = new window.Peer(roomId, { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } });

    peer.on('open', (id) => {
      const inviteUrl = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(id)}`;
      document.getElementById('qr-room-code').textContent = id;
      document.getElementById('qr-display-box').classList.remove('hidden');
      document.getElementById('qr-conn-status').textContent = 'Esperando amigo...';
      renderQRSVG(inviteUrl);

      document.getElementById('btn-copy-qr-link').onclick = () => {
        navigator.clipboard?.writeText(inviteUrl).then(() => showToast('Enlace copiado')).catch(() => showToast(inviteUrl));
      };
    });

    peer.on('connection', (c) => {
      conn = c;
      document.getElementById('qr-conn-status').textContent = 'Amigo conectado; esperando selección...';

      conn.on('open', () => {
        // El host no inicia hasta recibir el hello del invitado con su club.
        document.getElementById('qr-conn-status').textContent = 'Esperando saludo del invitado...';
      });

      conn.on('data', handleP2PMessage);
      conn.on('close', () => showToast('Tu amigo se desconectó'));
      p2pConnectTimer = setTimeout(() => { if (conn && p2pRole === 'host') { document.getElementById('qr-conn-status').textContent = 'Tiempo de espera agotado'; cleanupPeer(); } }, 15000);
    });

    peer.on('error', (err) => {
      document.getElementById('qr-conn-status').textContent = 'Error de red';
      showToast(`Error P2P: ${err.type || 'red'}`);
    });
  }

  function joinQRRoom(roomId) {
    if (typeof window.Peer !== 'function') {
      showToast('PeerJS no disponible en esta red');
      return;
    }
    cleanupPeer();
    p2pRole = 'guest';
    const rawCode = String(roomId || '').trim();
    let normalizedRoom = rawCode;
    try {
      const parsed = new URL(rawCode, window.location.origin);
      normalizedRoom = parsed.searchParams.get('join') || parsed.pathname.split('/').pop() || rawCode;
    } catch {}
    normalizedRoom = decodeURIComponent(normalizedRoom).trim().toLowerCase();
    if (!/^fc27-[a-z0-9-]+$/.test(normalizedRoom)) { showToast('Código de sala no válido'); return; }
    p2pGameType = document.getElementById('qr-game-type').value;
    p2pClubs.guest = document.getElementById('qr-guest-club').value;
    document.getElementById('qr-conn-status').textContent = `Conectando a ${normalizedRoom}...`;
    peer = new window.Peer({ config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] } });

    peer.on('open', () => {
      conn = peer.connect(normalizedRoom, { reliable: true, serialization: 'json' });
      conn.on('open', () => {
        document.getElementById('qr-conn-status').textContent = '¡Conectado!';
        conn.send({ type: 'hello', protocol: 2, gameType: p2pGameType, guestClub: p2pClubs.guest });
        showToast('Selección enviada. Esperando al anfitrión...');
      });
      conn.on('data', handleP2PMessage);
      conn.on('close', () => showToast('Sala cerrada por el anfitrión'));
      p2pConnectTimer = setTimeout(() => { if (!conn || !conn.open) { document.getElementById('qr-conn-status').textContent = 'Tiempo de espera agotado'; cleanupPeer(); } }, 15000);
    });

    peer.on('error', () => {
      document.getElementById('qr-conn-status').textContent = 'No encontrada';
      showToast('No se pudo conectar a esa sala');
    });
  }

  let penState = null;
  let p2pTiebreakCtx = null;
  let p2pTiebreakRound = 0;
  let p2pPendingTiebreak = [];
  let voiceCommentaryOn = (() => {
    try {
      const saved = localStorage.getItem('fc27_voice_on');
      return saved === null ? true : saved === '1';
    } catch { return true; }
  })();
  let stadiumSfxOn = (() => {
    try {
      const saved = localStorage.getItem('fc27_sfx_on');
      return saved === null ? true : saved === '1';
    } catch { return true; }
  })();

  const VOICE_CLIPS = {
    kickoff:     ['assets/voice/kickoff_1.mp3', 'assets/voice/kickoff_2.mp3'],
    goal:        ['assets/voice/goal_1.mp3', 'assets/voice/goal_2.mp3', 'assets/voice/goal_3.mp3'],
    goal_tie:    ['assets/voice/goal_tie.mp3'],
    goal_golden: ['assets/voice/goal_golden.mp3'],
    save:        ['assets/voice/save_1.mp3', 'assets/voice/save_2.mp3', 'assets/voice/save_3.mp3'],
    shot:        ['assets/voice/shot_1.mp3', 'assets/voice/shot_2.mp3'],
    foul:        ['assets/voice/foul.mp3'],
    yellow:      ['assets/voice/yellow.mp3'],
    red:         ['assets/voice/red.mp3'],
    penalty:     ['assets/voice/penalty.mp3'],
    corner:      ['assets/voice/corner.mp3'],
    fulltime:    ['assets/voice/fulltime.mp3'],
    tiebreak:    ['assets/voice/tiebreak.mp3'],
    pass:        ['assets/voice/pass_1.mp3']
  };
  const VOICE_PRIORITY = {
    goal_golden: 5, goal: 5, goal_tie: 5, red: 4, penalty: 4,
    fulltime: 4, tiebreak: 4, save: 3, kickoff: 3,
    yellow: 2, foul: 2, corner: 2, shot: 1, pass: 0
  };
  const VOICE_COOLDOWN_MS = {
    shot: 6500, pass: 13000, corner: 4500, foul: 3500, yellow: 3500
  };

  const STADIUM_SFX = {
    ambience:         'assets/sfx/crowd_ambience.mp3',
    crowd_goal:       'assets/sfx/crowd_goal.mp3',
    crowd_save:       'assets/sfx/crowd_save.mp3',
    crowd_boo:        'assets/sfx/crowd_boo.mp3',
    whistle_short:    'assets/sfx/whistle_short.mp3',
    whistle_penalty:  'assets/sfx/whistle_penalty.mp3',
    whistle_fulltime: 'assets/sfx/whistle_fulltime.mp3'
  };
  const CROWD_SFX_PRIORITY = {
    crowd_goal: 5, crowd_boo: 3, crowd_save: 2
  };
  const CROWD_SFX_VOLUME = {
    crowd_goal: 0.62, crowd_save: 0.50, crowd_boo: 0.48
  };
  const WHISTLE_VOLUME = {
    whistle_short: 0.70, whistle_penalty: 0.74, whistle_fulltime: 0.74
  };
  const AMBIENCE_VOL_BASE = 0.24;
  const AMBIENCE_VOL_DUCK = 0.12;

  let commentaryAudio = null;
  let crowdAmbienceAudio = null;
  let crowdSfxAudio = null;
  let whistleAudio = null;
  let voiceUnlocked = false;
  let voiceSpeaking = false;
  let voiceCurPriority = -1;
  let voiceStartedAt = 0;
  let pendingVoiceCat = null;
  let voiceDelayTimer = null;
  let arenaAudioActive = false;
  let pendingAmbienceStart = false;
  let pendingWhistleKey = null;
  let crowdSfxPlaying = false;
  let crowdSfxCurPrio = -1;
  let crowdSfxStartedAt = 0;
  const crowdSfxLastAt = {};
  const whistleLastAt = {};
  const voiceLastIdx = {};
  const voiceLastCatAt = {};
  let voicePreloaded = false;

  function updateAmbienceDucking() {
    if (!crowdAmbienceAudio) return;
    try {
      crowdAmbienceAudio.volume = voiceSpeaking ? AMBIENCE_VOL_DUCK : AMBIENCE_VOL_BASE;
    } catch {}
  }

  function getCommentaryAudio() {
    if (!commentaryAudio && typeof Audio !== 'undefined') {
      commentaryAudio = new Audio();
      commentaryAudio.preload = 'auto';
      commentaryAudio.volume = 0.96;
      const clearSpeaking = () => {
        voiceSpeaking = false;
        voiceCurPriority = -1;
        updateAmbienceDucking();
        const bar = document.getElementById('ar-commentary-bar');
        if (bar) bar.classList.remove('comm-speaking');
      };
      commentaryAudio.addEventListener('ended', clearSpeaking);
      commentaryAudio.addEventListener('error', clearSpeaking);
      commentaryAudio.addEventListener('pause', () => {
        if (!commentaryAudio.ended && commentaryAudio.currentTime === 0) clearSpeaking();
      });
    }
    return commentaryAudio;
  }

  function getCrowdAmbienceAudio() {
    if (!crowdAmbienceAudio && typeof Audio !== 'undefined') {
      crowdAmbienceAudio = new Audio(STADIUM_SFX.ambience);
      crowdAmbienceAudio.loop = true;
      crowdAmbienceAudio.preload = 'auto';
      crowdAmbienceAudio.volume = AMBIENCE_VOL_BASE;
    }
    return crowdAmbienceAudio;
  }

  function getCrowdSfxAudio() {
    if (!crowdSfxAudio && typeof Audio !== 'undefined') {
      crowdSfxAudio = new Audio();
      crowdSfxAudio.preload = 'auto';
      const clearCrowd = () => { crowdSfxPlaying = false; crowdSfxCurPrio = -1; };
      crowdSfxAudio.addEventListener('ended', clearCrowd);
      crowdSfxAudio.addEventListener('error', clearCrowd);
    }
    return crowdSfxAudio;
  }

  function getWhistleAudio() {
    if (!whistleAudio && typeof Audio !== 'undefined') {
      whistleAudio = new Audio();
      whistleAudio.preload = 'auto';
    }
    return whistleAudio;
  }

  function startStadiumAmbience() {
    if (!stadiumSfxOn || !arenaAudioActive) return;
    const amb = getCrowdAmbienceAudio();
    if (!amb) return;
    try {
      updateAmbienceDucking();
      if (!amb.paused && !amb.ended) {
        pendingAmbienceStart = false;
        return;
      }
      const p = amb.play();
      if (p && typeof p.then === 'function') {
        pendingAmbienceStart = false;
        p.then(() => { voiceUnlocked = true; pendingAmbienceStart = false; })
         .catch(() => { pendingAmbienceStart = true; });
      }
    } catch {
      pendingAmbienceStart = true;
    }
  }

  function stopStadiumSfx() {
    pendingAmbienceStart = false;
    pendingWhistleKey = null;
    crowdSfxPlaying = false;
    crowdSfxCurPrio = -1;
    if (crowdAmbienceAudio) {
      try { crowdAmbienceAudio.pause(); crowdAmbienceAudio.currentTime = 0; } catch {}
    }
    if (crowdSfxAudio) {
      try { crowdSfxAudio.pause(); crowdSfxAudio.currentTime = 0; } catch {}
    }
    if (whistleAudio) {
      try { whistleAudio.pause(); whistleAudio.currentTime = 0; } catch {}
    }
  }

  function playRefereeWhistle(key, force = false) {
    if (!stadiumSfxOn || !STADIUM_SFX[key]) return;
    const now = Date.now();
    const minGap = key === 'whistle_fulltime' ? 1400 : 850;
    if (!force && (now - (whistleLastAt[key] || 0)) < minGap) return;
    const audio = getWhistleAudio();
    if (!audio) return;
    try {
      whistleLastAt[key] = now;
      audio.pause();
      audio.src = STADIUM_SFX[key];
      audio.volume = WHISTLE_VOLUME[key] ?? 0.72;
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { voiceUnlocked = true; pendingWhistleKey = null; })
         .catch(() => { pendingWhistleKey = key; });
      }
    } catch {}
  }

  function playCrowdReaction(key, cooldownMs = 0) {
    if (!stadiumSfxOn || !STADIUM_SFX[key]) return;
    const now = Date.now();
    if (cooldownMs > 0 && (now - (crowdSfxLastAt[key] || 0)) < cooldownMs) return;
    const prio = CROWD_SFX_PRIORITY[key] ?? 1;
    if (crowdSfxPlaying && prio < crowdSfxCurPrio && (now - crowdSfxStartedAt) < 3200) return;
    const audio = getCrowdSfxAudio();
    if (!audio) return;
    try {
      crowdSfxLastAt[key] = now;
      audio.pause();
      audio.src = STADIUM_SFX[key];
      audio.volume = CROWD_SFX_VOLUME[key] ?? 0.52;
      audio.currentTime = 0;
      crowdSfxPlaying = true;
      crowdSfxCurPrio = prio;
      crowdSfxStartedAt = now;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.catch(() => { crowdSfxPlaying = false; crowdSfxCurPrio = -1; });
      }
    } catch {}
  }

  function preloadCoreVoiceClips() {
    if (voicePreloaded || typeof Audio === 'undefined') return;
    voicePreloaded = true;
    [
      'assets/voice/kickoff_1.mp3', 'assets/voice/goal_1.mp3', 'assets/voice/save_1.mp3',
      STADIUM_SFX.ambience, STADIUM_SFX.whistle_short, STADIUM_SFX.crowd_goal, STADIUM_SFX.crowd_save
    ].forEach(src => {
      try {
        const a = new Audio();
        a.preload = 'auto';
        a.src = src;
      } catch {}
    });
  }

  function stopVoiceCommentary() {
    if (voiceDelayTimer) { clearTimeout(voiceDelayTimer); voiceDelayTimer = null; }
    pendingVoiceCat = null;
    voiceSpeaking = false;
    voiceCurPriority = -1;
    updateAmbienceDucking();
    const bar = document.getElementById('ar-commentary-bar');
    if (bar) bar.classList.remove('comm-speaking');
    if (commentaryAudio) {
      try { commentaryAudio.pause(); commentaryAudio.currentTime = 0; } catch {}
    }
  }

  function pickVoiceClip(cat) {
    const list = VOICE_CLIPS[cat];
    if (!list || !list.length) return null;
    if (list.length === 1) return list[0];
    let idx = Math.floor(Math.random() * list.length);
    if (idx === voiceLastIdx[cat]) idx = (idx + 1) % list.length;
    voiceLastIdx[cat] = idx;
    return list[idx];
  }

  function resolveVoiceCategory(text, kind) {
    const t = String(text || '').toLowerCase();
    if (kind === 'shootout_end') return 'fulltime';
    if (kind === 'shootout_turn') return null;
    if (t.includes('pitido final') || t.includes('final del partido') || t.includes('pita el final')) {
      return t.includes('empate') ? 'tiebreak' : 'fulltime';
    }
    if (kind === 'tiebreak') return 'tiebreak';
    if (kind === 'fulltime') return 'fulltime';
    if (kind === 'goal') {
      if (t.includes('de oro')) return 'goal_golden';
      if (t.includes('empata')) return 'goal_tie';
      return 'goal';
    }
    if (kind === 'save') return 'save';
    if (kind === 'red') return 'red';
    if (kind === 'penalty') {
      if (t.includes('penalti')) return 'penalty';
      return 'kickoff';
    }
    if (kind === 'card') {
      return t.includes('amarilla') ? 'yellow' : 'foul';
    }
    if (t.includes('arranca') || t.includes('rueda el balón') || t.includes('comienza') || t.includes('pitido inicial')) return 'kickoff';
    if (t.includes('saque de esquina') || t.includes('córner')) return 'corner';
    if (t.includes('desempate') || t.includes('empate al')) return 'tiebreak';
    if (t.includes('finaliza') || t.includes('pita el final')) return 'fulltime';
    if (t.includes('disparo') || t.includes('chut') || t.includes('latigazo') || t.includes('misil') || t.includes('zapatazo') || t.includes('rosca') || t.includes('vaselina') || t.includes('raso')) return 'shot';
    if (t.includes('combinación') || t.includes('toca con criterio') || t.includes('filtra el pase') || t.includes('pase filtrado')) return 'pass';
    return null;
  }

  function triggerStadiumAudioForEvent(text, kind, voiceCat) {
    const t = String(text || '').toLowerCase();
    if (kind === 'shootout_turn') {
      playRefereeWhistle('whistle_short');
      return 0;
    }
    if (kind === 'shootout_end') {
      playRefereeWhistle('whistle_fulltime');
      playCrowdReaction('crowd_goal');
      return 550;
    }
    if (t.includes('ecuador del partido') || t.includes('minuto 45')) {
      playRefereeWhistle('whistle_short');
      playCrowdReaction('crowd_save', 3500);
      return 0;
    }
    if (voiceCat === 'fulltime' || voiceCat === 'tiebreak') {
      playRefereeWhistle('whistle_fulltime');
      if (voiceCat === 'fulltime') playCrowdReaction('crowd_goal', 1500);
      return 620;
    }
    if (voiceCat === 'goal' || voiceCat === 'goal_tie' || voiceCat === 'goal_golden') {
      playCrowdReaction('crowd_goal', 800);
      return 120;
    }
    if (voiceCat === 'penalty') {
      playRefereeWhistle('whistle_penalty');
      playCrowdReaction('crowd_boo', 1500);
      return 420;
    }
    if (voiceCat === 'red') {
      playRefereeWhistle('whistle_penalty');
      playCrowdReaction('crowd_boo', 1500);
      return 420;
    }
    if (voiceCat === 'yellow' || voiceCat === 'foul') {
      playRefereeWhistle('whistle_short');
      playCrowdReaction('crowd_boo', 2600);
      return 320;
    }
    if (voiceCat === 'kickoff') {
      playRefereeWhistle('whistle_short');
      return 360;
    }
    if (voiceCat === 'save') {
      playCrowdReaction('crowd_save', 1200);
      return 80;
    }
    if (voiceCat === 'shot' || voiceCat === 'corner') {
      playCrowdReaction('crowd_save', 5200);
      return 0;
    }
    return 0;
  }

  function playNaturalVoiceClip(cat, force = false) {
    if (!voiceCommentaryOn || !cat || !VOICE_CLIPS[cat]) return;
    const now = Date.now();
    const prio = VOICE_PRIORITY[cat] ?? 1;
    const cd = VOICE_COOLDOWN_MS[cat] || 0;
    if (!force && cd > 0 && (now - (voiceLastCatAt[cat] || 0)) < cd) return;

    if (voiceSpeaking && !force) {
      // Never cut off a goal/high-priority clip for a lower-priority event
      if (prio < voiceCurPriority) return;
      if (prio === voiceCurPriority && (now - voiceStartedAt) < 1500) return;
      if (prio <= 2) return;
    }

    const src = pickVoiceClip(cat);
    const audio = getCommentaryAudio();
    if (!src || !audio) return;

    try {
      audio.pause();
      audio.src = src;
      audio.currentTime = 0;
      voiceLastCatAt[cat] = now;
      const p = audio.play();
      const markPlaying = () => {
        voiceUnlocked = true;
        voiceSpeaking = true;
        voiceCurPriority = prio;
        voiceStartedAt = Date.now();
        pendingVoiceCat = null;
        updateAmbienceDucking();
        const bar = document.getElementById('ar-commentary-bar');
        if (bar) bar.classList.add('comm-speaking');
      };
      if (p && typeof p.then === 'function') {
        markPlaying();
        p.catch(() => {
          voiceSpeaking = false;
          voiceCurPriority = -1;
          updateAmbienceDucking();
          const bar = document.getElementById('ar-commentary-bar');
          if (bar) bar.classList.remove('comm-speaking');
          if (prio >= 3) pendingVoiceCat = cat;
        });
      } else {
        markPlaying();
      }
    } catch {}
  }

  function unlockVoiceOnGesture() {
    if (voiceUnlocked && !pendingVoiceCat && !pendingAmbienceStart && !pendingWhistleKey) return;
    voiceUnlocked = true;
    if (pendingAmbienceStart && arenaAudioActive && stadiumSfxOn) {
      startStadiumAmbience();
    }
    if (pendingWhistleKey && arenaAudioActive && stadiumSfxOn) {
      const wk = pendingWhistleKey;
      pendingWhistleKey = null;
      playRefereeWhistle(wk, true);
    }
    if (pendingVoiceCat && voiceCommentaryOn) {
      const cat = pendingVoiceCat;
      pendingVoiceCat = null;
      playNaturalVoiceClip(cat, true);
    }
  }
  ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(ev => {
    window.addEventListener(ev, unlockVoiceOnGesture, { passive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (!crowdAmbienceAudio) return;
    if (document.hidden) {
      try { crowdAmbienceAudio.pause(); } catch {}
    } else if (arenaAudioActive && stadiumSfxOn) {
      startStadiumAmbience();
    }
  });

  function pushArenaCommentary(text, kind = 'normal') {
    const bar = document.getElementById('ar-commentary-bar');
    const txt = document.getElementById('ar-commentary-text');
    if (!bar || !txt || !text) return;
    const cssKind = (kind === 'tiebreak' || kind === 'fulltime' || kind === 'shootout_end')
      ? 'normal'
      : (kind === 'shootout_turn' ? 'penalty' : (kind || 'normal'));
    bar.className = `ar-commentary comm-${cssKind}${voiceSpeaking ? ' comm-speaking' : ''}`;
    txt.textContent = text;
    const cat = resolveVoiceCategory(text, kind);
    const delayMs = triggerStadiumAudioForEvent(text, kind, cat);
    if (cat) {
      if (voiceDelayTimer) { clearTimeout(voiceDelayTimer); voiceDelayTimer = null; }
      if (delayMs > 0 && stadiumSfxOn) {
        voiceDelayTimer = setTimeout(() => {
          voiceDelayTimer = null;
          if (arenaAudioActive) playNaturalVoiceClip(cat, false);
        }, delayMs);
      } else {
        playNaturalVoiceClip(cat, false);
      }
    }
  }

  const voiceBtn = document.getElementById('btn-voice-toggle');
  const sfxBtn = document.getElementById('btn-sfx-toggle');
  function syncVoiceButtonUI() {
    if (!voiceBtn) return;
    voiceBtn.textContent = voiceCommentaryOn ? 'VOZ: ON' : 'VOZ: OFF';
    voiceBtn.setAttribute('aria-pressed', voiceCommentaryOn ? 'true' : 'false');
    voiceBtn.classList.toggle('voice-on', voiceCommentaryOn);
  }
  function syncSfxButtonUI() {
    if (!sfxBtn) return;
    sfxBtn.textContent = stadiumSfxOn ? 'GRADA: ON' : 'GRADA: OFF';
    sfxBtn.setAttribute('aria-pressed', stadiumSfxOn ? 'true' : 'false');
    sfxBtn.classList.toggle('sfx-on', stadiumSfxOn);
  }
  syncVoiceButtonUI();
  syncSfxButtonUI();
  if (voiceBtn) {
    voiceBtn.addEventListener('click', () => {
      voiceCommentaryOn = !voiceCommentaryOn;
      try { localStorage.setItem('fc27_voice_on', voiceCommentaryOn ? '1' : '0'); } catch {}
      syncVoiceButtonUI();
      if (!voiceCommentaryOn) {
        stopVoiceCommentary();
      } else {
        voiceUnlocked = true;
        const cur = document.getElementById('ar-commentary-text');
        const cat = resolveVoiceCategory(cur ? cur.textContent : '', 'normal') || 'kickoff';
        playNaturalVoiceClip(cat, true);
      }
    });
  }
  if (sfxBtn) {
    sfxBtn.addEventListener('click', () => {
      stadiumSfxOn = !stadiumSfxOn;
      try { localStorage.setItem('fc27_sfx_on', stadiumSfxOn ? '1' : '0'); } catch {}
      syncSfxButtonUI();
      if (!stadiumSfxOn) {
        stopStadiumSfx();
      } else {
        voiceUnlocked = true;
        startStadiumAmbience();
        playRefereeWhistle('whistle_short', true);
      }
    });
  }

  function handleP2PMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'hello' && p2pRole === 'host') {
      if (!CLUB_MAP[msg.guestClub]) return;
      p2pClubs.guest = msg.guestClub;
      if (p2pConnectTimer) { clearTimeout(p2pConnectTimer); p2pConnectTimer = null; }
      const wSel = document.getElementById('qr-weather');
      const pool = ['night', 'sunny', 'rain', 'snow', 'fog'];
      const resolvedWeather = (wSel && wSel.value && wSel.value !== 'random') ? wSel.value : pool[Math.floor(Math.random() * pool.length)];
      conn.send({ type: 'start', gameType: p2pGameType, hostClub: p2pClubs.host, guestClub: p2pClubs.guest, weather: resolvedWeather, protocol: 2 });
      startP2PGame('host', p2pGameType, CLUB_MAP[p2pClubs.host], CLUB_MAP[p2pClubs.guest], resolvedWeather);
    } else if (msg.type === 'start') {
      startP2PGame('guest', msg.gameType, CLUB_MAP[msg.hostClub], CLUB_MAP[msg.guestClub], msg.weather || 'night');
      if (conn && conn.open) conn.send({ type: 'ready', protocol: 2, club: msg.guestClub });
    } else if (msg.type === 'ready' && p2pRole === 'host') {
      document.getElementById('qr-conn-status').textContent = '¡Equipos sincronizados!';
    } else if (msg.type === 'input' && activeEngine instanceof Match3DEngine) {
      activeEngine.applyRemoteInput(msg.data);
    } else if (msg.type === 'sync' && activeEngine instanceof Match3DEngine) {
      activeEngine.applyRemoteState(msg.data);
    } else if (msg.type === 'pen_choice' && penState && !penState.local) {
      const validZone = ['tl', 'tc', 'tr', 'bl', 'bc', 'br'].includes(msg.zone);
      if (!validZone || !Number.isInteger(msg.turn) || msg.turn < penState.turn || msg.turn > penState.turn + 1) return;
      if (msg.turn === penState.turn && !penState.busy) {
        penState.remoteChoice = msg.zone;
        tryResolveP2PPenalty();
      } else if (msg.turn === penState.turn || msg.turn === penState.turn + 1) {
        penState.pendingChoices[msg.turn] = msg.zone;
      }
    } else if ((msg.type === 'tiebreak_propose' && p2pRole === 'host') ||
               (msg.type === 'tiebreak_commit' && p2pRole === 'guest')) {
      if (!['penalties', 'extratime', 'goldengoal', 'draw'].includes(msg.choice) ||
          !Number.isInteger(msg.round) || msg.round < p2pTiebreakRound || msg.round > p2pTiebreakRound + 1) return;
      if (p2pTiebreakCtx && msg.round === p2pTiebreakCtx.round) {
        p2pTiebreakCtx.receive(msg);
      } else if (msg.round > p2pTiebreakRound) {
        p2pPendingTiebreak.push(msg);
      }
    }
  }

  function startP2PGame(role, gameType, homeClub, awayClub, weather = 'night') {
    p2pTiebreakRound = 0;
    p2pPendingTiebreak = [];
    if (gameType === 'penalties') {
      launchPenalties3D({ local: false, role, homeClub, awayClub });
    } else {
      launchMatch3D({
        mode: role === 'host' ? 'p2p_host' : 'p2p_guest',
        homeClub,
        awayClub,
        weather,
        onSendSync: (pkt) => { if (conn && conn.open) conn.send({ type: 'sync', data: pkt }); },
        onSendInput: (pkt) => { if (conn && conn.open) conn.send({ type: 'input', data: pkt }); },
        onDone: (res) => `Partido Online 2P finalizado (${res.home} - ${res.away})`
      });
    }
  }

  // ==============================
  // 3D ARENA LAUNCHERS & CONTROLS
  // ==============================
  function openArenaShell(homeShort, awayShort, showProRating = false) {
    stopActiveArena();
    document.getElementById('arena-overlay').classList.remove('hidden');
    document.getElementById('ar-home-name').textContent = homeShort;
    document.getElementById('ar-away-name').textContent = awayShort;
    document.getElementById('ar-score-h').textContent = '0';
    document.getElementById('ar-score-a').textContent = '0';
    document.getElementById('ar-clock').textContent = "00'";
    document.getElementById('ar-finish-card').classList.add('hidden');
    document.getElementById('ar-tiebreak-card').classList.add('hidden');
    document.getElementById('ar-goal-flash').classList.add('hidden');
    document.getElementById('ar-goal-flash').className = 'ar-goal-flash hidden';
    const repHud = document.getElementById('ar-replay-hud');
    if (repHud) repHud.classList.add('hidden');
    document.getElementById('ar-cards-badge').classList.add('hidden');
    document.getElementById('ar-cards-badge').innerHTML = '';
    document.getElementById('ar-commentary-bar').className = 'ar-commentary';
    document.getElementById('ar-commentary-text').textContent = '¡Bienvenidos al estadio! Todo listo para el pitido inicial.';
    syncVoiceButtonUI();
    syncSfxButtonUI();
    preloadCoreVoiceClips();
    arenaAudioActive = true;
    startStadiumAmbience();
    document.getElementById('btn-cam-toggle').classList.add('hidden');
    const wBtn = document.getElementById('btn-weather-toggle');
    if (wBtn) wBtn.classList.add('hidden');
    const sm = document.getElementById('ar-shot-meter');
    if (sm) sm.classList.add('hidden');
    document.getElementById('ar-pro-rating').classList.toggle('hidden', !showProRating);
    document.getElementById('ar-pro-rating').textContent = 'NOTA 6.5';
  }

  function stopActiveArena() {
    arenaTimers.forEach(clearTimeout);
    arenaTimers.clear();
    if (typeof resetTouchUI === 'function') resetTouchUI();
    const repHud = document.getElementById('ar-replay-hud');
    if (repHud) repHud.classList.add('hidden');
    arenaAudioActive = false;
    stopVoiceCommentary();
    stopStadiumSfx();
    if (activeEngine) {
      activeEngine.stop();
      activeEngine = null;
    }
    penState = null;
    p2pTiebreakCtx = null;
  }

  function closeArena() {
    stopActiveArena();
    document.getElementById('arena-overlay').classList.add('hidden');
  }

  document.getElementById('btn-exit-arena').addEventListener('click', closeArena);
  document.getElementById('btn-ar-continue').addEventListener('click', closeArena);

  function flashArenaBanner(title, sub, kind = 'goal') {
    const el = document.getElementById('ar-goal-flash');
    document.getElementById('ar-flash-title').textContent = title;
    document.getElementById('ar-flash-sub').textContent = sub;
    el.className = `ar-goal-flash ev-${kind || 'goal'}`;
    arenaSetTimeout(() => el.classList.add('hidden'), 1350);
  }

  function renderArenaCards(cards) {
    const badge = document.getElementById('ar-cards-badge');
    if (!badge || !cards) return;
    const total = (cards.homeYellow || 0) + (cards.homeRed || 0) + (cards.awayYellow || 0) + (cards.awayRed || 0);
    if (!total) {
      badge.classList.add('hidden');
      return;
    }
    const parts = [];
    if (cards.homeYellow) parts.push(`<span><i class="card-ic y"></i>${cards.homeYellow}</span>`);
    if (cards.homeRed) parts.push(`<span><i class="card-ic r"></i>${cards.homeRed}</span>`);
    const awayParts = [];
    if (cards.awayYellow) awayParts.push(`<span><i class="card-ic y"></i>${cards.awayYellow}</span>`);
    if (cards.awayRed) awayParts.push(`<span><i class="card-ic r"></i>${cards.awayRed}</span>`);
    badge.innerHTML = [parts.join(' '), awayParts.join(' ')].filter(Boolean).join(' · ');
    badge.classList.remove('hidden');
  }

  function launchTiebreakPenalties3D({ homeClub, awayClub, baseRes, onComplete }) {
    if (activeEngine) {
      activeEngine.stop();
      activeEngine = null;
    }
    document.getElementById('ar-tiebreak-card').classList.add('hidden');
    document.getElementById('ar-touch-controls').classList.add('hidden');
    document.getElementById('btn-cam-toggle').classList.add('hidden');
    const wBtn = document.getElementById('btn-weather-toggle');
    if (wBtn) wBtn.classList.add('hidden');
    document.getElementById('ar-goal-zones').classList.remove('hidden');
    document.getElementById('ar-gk-timer-track').classList.add('hidden');
    document.getElementById('ar-score-h').textContent = '0';
    document.getElementById('ar-score-a').textContent = '0';

    const canvasHost = document.getElementById('arena-3d-canvas');
    const engine = new Goal3DEngine(canvasHost, {
      mode: 'penalties',
      perspective: 'striker',
      gkKit: '#c8ff00',
      strikerKit: homeClub.kit
    });
    activeEngine = engine;
    engine.start();

    const tb = {
      turn: 0,
      hScore: 0,
      aScore: 0,
      hTaken: 0,
      aTaken: 0,
      busy: false
    };
    const promptEl = document.getElementById('ar-gk-prompt');
    const zoneKeys = Object.keys(GOAL_ZONES);

    const isShootoutOver = () => {
      if (tb.hTaken <= 5 && tb.aTaken <= 5) {
        const hRem = 5 - tb.hTaken;
        const aRem = 5 - tb.aTaken;
        if (tb.hScore > tb.aScore + aRem) return true;
        if (tb.aScore > tb.hScore + hRem) return true;
        if (tb.hTaken === 5 && tb.aTaken === 5 && tb.hScore !== tb.aScore) return true;
        return false;
      }
      return tb.hTaken === tb.aTaken && tb.hScore !== tb.aScore;
    };

    const setupTurn = () => {
      if (activeEngine !== engine) return;
      if (isShootoutOver()) {
        document.getElementById('ar-goal-zones').classList.add('hidden');
        const homeWon = tb.hScore > tb.aScore;
        pushArenaCommentary(
          `¡FIN DE LA TANDA! ${homeWon ? homeClub.name : awayClub.name} se impone ${tb.hScore}-${tb.aScore} en los penaltis.`,
          'shootout_end'
        );
        const finalRes = {
          ...baseRes,
          home: homeWon ? baseRes.home + 1 : baseRes.home,
          away: homeWon ? baseRes.away : baseRes.away + 1,
          rawHome: baseRes.home,
          rawAway: baseRes.away,
          penaltyScore: `${tb.hScore} - ${tb.aScore}`,
          decidedBy: 'penalties'
        };
        if (typeof onComplete === 'function') onComplete(finalRes);
        return;
      }

      engine.resetPose();
      tb.busy = false;
      const userShoots = tb.turn % 2 === 0;
      const roundNum = Math.floor(tb.turn / 2) + 1;
      document.getElementById('ar-clock').textContent = `PEN ${roundNum}`;
      engine.setPerspective(userShoots ? 'striker' : 'gk');
      promptEl.textContent = userShoots
        ? `PENALTI ${roundNum} · ¡TIRA ${homeClub.short}! Elige zona`
        : `PENALTI ${roundNum} · ¡PARA COMO PORTERO! Elige estirada`;
      pushArenaCommentary(
        userShoots
          ? `Tanda de penaltis, turno ${roundNum}: se prepara ${homeClub.name} frente al portero.`
          : `Turno ${roundNum}: lanza ${awayClub.name}, ¡toda la presión sobre el guardameta!`,
        'shootout_turn'
      );
    };

    document.querySelectorAll('#ar-zone-grid .goal-zone').forEach(btn => {
      btn.onclick = () => {
        if (activeEngine !== engine || tb.busy) return;
        const userZone = btn.dataset.slot;
        if (!userZone) return;
        tb.busy = true;
        const userShoots = tb.turn % 2 === 0;
        const aiZone = zoneKeys[Math.floor(Math.random() * zoneKeys.length)];
        const shotZone = userShoots ? userZone : aiZone;
        const diveZone = userShoots ? aiZone : userZone;
        engine.playShot(shotZone, diveZone, (saved) => {
          if (userShoots) tb.hTaken++; else tb.aTaken++;
          if (saved) {
            flashArenaBanner('¡PARADÓN!', userShoots ? 'El portero rival lo detiene' : '¡Atajada clave!', 'save');
            pushArenaCommentary(userShoots ? '¡PARADÓN DEL PORTERO RIVAL! Adivina el disparo y frustra el penalti.' : '¡QUÉ PARADÓN! Detiene el penalti y levanta al estadio.', 'save');
          } else {
            if (userShoots) tb.hScore++; else tb.aScore++;
            document.getElementById('ar-score-h').textContent = tb.hScore;
            document.getElementById('ar-score-a').textContent = tb.aScore;
            flashArenaBanner('¡GOOOOL!', userShoots ? homeClub.name : awayClub.name, 'goal');
            pushArenaCommentary(`¡GOOOOL de ${userShoots ? homeClub.name : awayClub.name}! La tanda marcha ${tb.hScore}-${tb.aScore}.`, 'goal');
          }
          tb.turn++;
          arenaSetTimeout(setupTurn, 1250);
        });
      };
    });

    setupTurn();
  }

  let currentTouchControlMode = 'attack';
  let currentMatchMode = 'normal';

  function setBtnLabel(id, html) {
    const el = document.getElementById(id);
    if (!el) return;
    const lbl = el.querySelector('.act-label');
    if (lbl) lbl.innerHTML = html;
    else el.innerHTML = html;
  }

  function applyTouchControlMode(ctrlMode, matchMode = currentMatchMode) {
    currentTouchControlMode = ctrlMode;
    currentMatchMode = matchMode;
    const wrap = document.getElementById('ar-touch-controls');
    if (!wrap) return;
    wrap.classList.remove('mode-attack', 'mode-defense', 'mode-gk');
    if (matchMode === 'gk' || ctrlMode === 'gk') {
      wrap.classList.add('mode-gk');
      setBtnLabel('btn-act-shoot', 'ESTIRADA');
      setBtnLabel('btn-act-pass', 'DESPEJE');
      setBtnLabel('btn-act-sprint', 'SPRINT');
      return;
    }
    if (ctrlMode === 'defense') {
      wrap.classList.add('mode-defense');
      setBtnLabel('btn-act-shoot', 'AGRESIVA');
      setBtnLabel('btn-act-through', '2.º DEF');
      setBtnLabel('btn-act-pass', 'ENTRADA');
      setBtnLabel('btn-act-sprint', 'ESPRINTAR<br>Y CAMBIAR');
    } else {
      wrap.classList.add('mode-attack');
      setBtnLabel('btn-act-shoot', 'TIRAR');
      setBtnLabel('btn-act-through', 'FILTRADO');
      setBtnLabel('btn-act-pass', matchMode === 'pro' ? 'PASAR<br>PEDIR' : 'PASAR');
      setBtnLabel('btn-act-sprint', 'SPRINT<br>Y FINTA');
    }
  }

  function launchMatch3D(opts) {
    openArenaShell(opts.homeClub.short, opts.awayClub.short, opts.mode === 'pro');
    document.getElementById('ar-touch-controls').classList.remove('hidden');
    document.getElementById('ar-goal-zones').classList.add('hidden');
    document.getElementById('ar-tiebreak-card').classList.add('hidden');
    applyTouchControlMode(opts.mode === 'gk' ? 'gk' : 'attack', opts.mode || 'normal');

    const finalizeMatch = (finalRes) => {
      const msg = opts.onDone ? opts.onDone(finalRes) : '';
      const badgeEl = document.getElementById('ar-res-badge');
      const scoreEl = document.getElementById('ar-res-score');
      const sumEl = document.getElementById('ar-res-summary');
      if (finalRes.decidedBy === 'penalties') {
        badgeEl.textContent = finalRes.home > finalRes.away ? '¡VICTORIA EN PENALTIS!' : 'DERROTA EN PENALTIS';
        scoreEl.textContent = `${finalRes.rawHome} - ${finalRes.rawAway} (${finalRes.penaltyScore} PEN)`;
      } else if (finalRes.phase === 'goldengoal') {
        badgeEl.textContent = finalRes.home > finalRes.away ? '¡VICTORIA POR GOL DE ORO!' : 'DERROTA POR GOL DE ORO';
        scoreEl.textContent = `${finalRes.home} - ${finalRes.away}`;
      } else if (finalRes.phase === 'extratime') {
        badgeEl.textContent = finalRes.home > finalRes.away ? '¡VICTORIA EN PRÓRROGA!' : (finalRes.home === finalRes.away ? 'EMPATE TRAS PRÓRROGA' : 'DERROTA EN PRÓRROGA');
        scoreEl.textContent = `${finalRes.home} - ${finalRes.away}`;
      } else {
        badgeEl.textContent = finalRes.home > finalRes.away ? '¡VICTORIA!' : (finalRes.home === finalRes.away ? 'EMPATE' : 'FINAL DEL PARTIDO');
        scoreEl.textContent = `${finalRes.home} - ${finalRes.away}`;
      }
      const c = finalRes.cards;
      const cardNote = c && (c.homeYellow + c.homeRed + c.awayYellow + c.awayRed) > 0
        ? ` · Tarjetas: ${c.homeYellow + c.awayYellow}A / ${c.homeRed + c.awayRed}R`
        : '';
      sumEl.textContent = `${msg}${cardNote}`;
      document.getElementById('ar-tiebreak-card').classList.add('hidden');
      document.getElementById('ar-finish-card').classList.remove('hidden');
    };

    const camBtn = document.getElementById('btn-cam-toggle');
    const weatherBtn = document.getElementById('btn-weather-toggle');
    const canvasHost = document.getElementById('arena-3d-canvas');
    activeEngine = new Match3DEngine(canvasHost, {
      ...opts,
      onMinute: (m, label) => { document.getElementById('ar-clock').textContent = label || `${String(m).padStart(2, '0')}'`; },
      onRating: (r) => { document.getElementById('ar-pro-rating').textContent = `NOTA ${r.toFixed(1)}`; },
      onCameraChange: (lbl) => { camBtn.textContent = `CÁM: ${lbl}`; },
      onWeatherChange: (lbl) => { if (weatherBtn) weatherBtn.textContent = `CLIMA: ${lbl}`; },
      onControlMode: (mode) => applyTouchControlMode(mode, opts.mode || 'normal'),
      onCard: (cards) => renderArenaCards(cards),
      onReplayChange: (rp) => {
        const repHud = document.getElementById('ar-replay-hud');
        const repSc = document.getElementById('ar-replay-scorer');
        const touchEl = document.getElementById('ar-touch-controls');
        const skipBtn = document.getElementById('btn-skip-replay');
        if (!repHud) return;
        if (rp && rp.active) {
          if (typeof resetTouchUI === 'function') resetTouchUI();
          if (repSc) repSc.textContent = rp.label || '¡GOLAZO!';
          repHud.classList.remove('hidden');
          if (touchEl) touchEl.classList.add('hidden');
          if (skipBtn) {
            skipBtn.onclick = () => {
              if (activeEngine && typeof activeEngine.skipReplay === 'function') activeEngine.skipReplay();
            };
          }
        } else {
          repHud.classList.add('hidden');
          const finishOpen = !document.getElementById('ar-finish-card').classList.contains('hidden');
          const tbOpen = !document.getElementById('ar-tiebreak-card').classList.contains('hidden');
          const penOpen = !document.getElementById('ar-goal-zones').classList.contains('hidden');
          if (touchEl && activeEngine && activeEngine.running && !finishOpen && !tbOpen && !penOpen) {
            touchEl.classList.remove('hidden');
          }
        }
      },
      onCommentary: (c) => {
        if (c && c.text) pushArenaCommentary(c.text, c.kind || 'normal');
      },
      onEvent: (ev) => {
        if (ev && ev.cards) renderArenaCards(ev.cards);
        if (ev && ev.title) flashArenaBanner(ev.title, ev.sub || '', ev.kind || 'foul');
      },
      onPenaltyStart: (info) => {
        const eng = activeEngine;
        if (typeof resetTouchUI === 'function') resetTouchUI();
        document.getElementById('ar-touch-controls').classList.add('hidden');
        document.getElementById('ar-gk-timer-track').classList.add('hidden');
        document.getElementById('ar-goal-zones').classList.remove('hidden');
        document.getElementById('ar-gk-prompt').textContent = info.isUserShooter
          ? `PENALTI: ${info.kickerName} — ¡Elige dónde tirar!`
          : `PENALTI EN CONTRA — ¡Elige dónde lanzarte!`;

        let resolved = false;
        document.querySelectorAll('#ar-zone-grid .goal-zone').forEach(btn => {
          btn.onclick = () => {
            if (resolved || activeEngine !== eng) return;
            resolved = true;
            const z = btn.dataset.slot || 'tr';
            document.getElementById('ar-goal-zones').classList.add('hidden');
            eng.resolveInMatchPenalty(z);
            arenaSetTimeout(() => {
              if (activeEngine === eng && eng.running) {
                document.getElementById('ar-touch-controls').classList.remove('hidden');
              }
            }, 1050);
          };
        });
      },
      onGkHint: opts.onGkHint,
      onScore: (h, a, scorer) => {
        document.getElementById('ar-score-h').textContent = h;
        document.getElementById('ar-score-a').textContent = a;
        flashArenaBanner('¡GOOOOL!', scorer, 'goal');
      },
      onFinish: (res) => {
        const isP2P = opts.mode === 'p2p_host' || opts.mode === 'p2p_guest';
        if (res.home === res.away) {
          pushArenaCommentary(`¡Empate ${res.home}-${res.away}! Llega el momento decisivo del desempate.`, 'tiebreak');
          const eng = activeEngine;
          if (typeof resetTouchUI === 'function') resetTouchUI();
          document.getElementById('ar-touch-controls').classList.add('hidden');
          document.getElementById('ar-goal-zones').classList.add('hidden');
          document.getElementById('ar-tb-score').textContent = `${res.home} - ${res.away}`;
          const tbSub = document.getElementById('ar-tb-sub');
          if (tbSub) {
            tbSub.textContent = isP2P
              ? 'Empate en duelo 2P QR — Elige cómo desempatar. El anfitrión confirma la primera elección.'
              : 'Elige cómo quieres decidir el partido:';
          }
          document.getElementById('ar-tiebreak-card').classList.remove('hidden');
          let chosen = false;
          const round = isP2P ? ++p2pTiebreakRound : 0;

          const applyTiebreakChoice = (choice) => {
            if (chosen) return;
            chosen = true;
            p2pTiebreakCtx = null;
            if (choice === 'penalties') {
              if (isP2P) {
                launchPenalties3D({
                  local: false,
                  role: opts.mode === 'p2p_host' ? 'host' : 'guest',
                  homeClub: opts.homeClub,
                  awayClub: opts.awayClub,
                  baseRes: res,
                  onComplete: finalizeMatch
                });
              } else {
                launchTiebreakPenalties3D({
                  homeClub: opts.homeClub,
                  awayClub: opts.awayClub,
                  baseRes: res,
                  onComplete: finalizeMatch
                });
              }
            } else if (choice === 'extratime') {
              if (activeEngine !== eng) return;
              document.getElementById('ar-tiebreak-card').classList.add('hidden');
              document.getElementById('ar-touch-controls').classList.remove('hidden');
              playRefereeWhistle('whistle_short', true);
              eng.startExtraTime(25);
            } else if (choice === 'goldengoal') {
              if (activeEngine !== eng) return;
              document.getElementById('ar-tiebreak-card').classList.add('hidden');
              document.getElementById('ar-touch-controls').classList.remove('hidden');
              playRefereeWhistle('whistle_short', true);
              eng.startGoldenGoal();
            } else {
              finalizeMatch(res);
            }
          };

          const chooseTiebreak = (choice) => {
            if (chosen) return;
            if (!isP2P) return applyTiebreakChoice(choice);
            if (!conn || !conn.open) { showToast('Conexión perdida: reconecta para decidir el desempate'); return; }
            if (opts.mode === 'p2p_host') {
              conn.send({ type: 'tiebreak_commit', choice, round });
              applyTiebreakChoice(choice);
            } else {
              conn.send({ type: 'tiebreak_propose', choice, round });
              if (tbSub) tbSub.textContent = 'Propuesta enviada; esperando la confirmación del anfitrión...';
            }
          };
          if (isP2P) {
            p2pTiebreakCtx = {
              round,
              receive: msg => {
                if (msg.type === 'tiebreak_propose') chooseTiebreak(msg.choice);
                else if (msg.type === 'tiebreak_commit') applyTiebreakChoice(msg.choice);
              }
            };
            const pending = p2pPendingTiebreak.filter(msg => msg.round === round);
            p2pPendingTiebreak = p2pPendingTiebreak.filter(msg => msg.round > round);
            pending.forEach(msg => { if (p2pTiebreakCtx) p2pTiebreakCtx.receive(msg); });
          }

          document.getElementById('btn-tb-penalties').onclick = () => chooseTiebreak('penalties');
          document.getElementById('btn-tb-extratime').onclick = () => chooseTiebreak('extratime');
          document.getElementById('btn-tb-goldengoal').onclick = () => chooseTiebreak('goldengoal');
          document.getElementById('btn-tb-draw').onclick = () => chooseTiebreak('draw');
          return;
        }
        pushArenaCommentary(`¡Pita el final el árbitro! Resultado definitivo: ${opts.homeClub.name} ${res.home}-${res.away} ${opts.awayClub.name}.`, 'fulltime');
        finalizeMatch(res);
      }
    });
    camBtn.textContent = `CÁM: ${activeEngine.getCameraLabel()}`;
    camBtn.classList.remove('hidden');
    camBtn.onclick = () => {
      if (activeEngine instanceof Match3DEngine) {
        camBtn.textContent = `CÁM: ${activeEngine.cycleCamera()}`;
      }
    };
    if (weatherBtn) {
      weatherBtn.textContent = `CLIMA: ${activeEngine.getWeatherLabel()}`;
      weatherBtn.classList.remove('hidden');
      weatherBtn.onclick = () => {
        if (activeEngine instanceof Match3DEngine) {
          weatherBtn.textContent = `CLIMA: ${activeEngine.cycleWeather()}`;
        }
      };
    }
    activeEngine.start();
  }

  // Virtual Joystick + FC Mobile Contextual Action Buttons (Power + Shot Type Gestures + Defense)
  (function setupTouchControls() {
    const base = document.getElementById('joy-base');
    const knob = document.getElementById('joy-knob');
    const shootBtn = document.getElementById('btn-act-shoot');
    const throughBtn = document.getElementById('btn-act-through');
    const passBtn = document.getElementById('btn-act-pass');
    const spBtn = document.getElementById('btn-act-sprint');
    const shotMeter = document.getElementById('ar-shot-meter');
    const shotTypeEl = document.getElementById('ar-shot-type');
    const shotFillEl = document.getElementById('ar-shot-power-fill');
    const pointers = new Map();

    const SHOT_TYPE_NAMES = {
      normal: 'TIRO NORMAL',
      finesse: 'COLOCADO · ROSCA',
      chip: 'VASELINA',
      power: 'TIRO POTENTE',
      low: 'TIRO RASO'
    };

    let shotCharge = null;
    let throughTouch = null;
    let sprintDownAt = 0;

    const cancelShotCharge = () => {
      if (shotCharge && shotCharge.raf) cancelAnimationFrame(shotCharge.raf);
      shotCharge = null;
      shootBtn.classList.remove('charging', 'pressed');
      if (shotMeter) shotMeter.classList.add('hidden');
      if (shotFillEl) shotFillEl.style.width = '0%';
    };

    const detectShotGesture = (dx, dy) => {
      const th = 18;
      if (Math.hypot(dx, dy) < th) return 'normal';
      if (Math.abs(dy) >= Math.abs(dx)) {
        return dy > 0 ? 'finesse' : 'chip';
      }
      return dx < 0 ? 'power' : 'low';
    };

    const tickShotCharge = () => {
      if (!shotCharge) return;
      const held = (performance.now() - shotCharge.start) / 1000;
      shotCharge.power = Math.max(0.28, Math.min(1.0, 0.28 + held * 0.96));
      if (shotFillEl) shotFillEl.style.width = `${Math.round(shotCharge.power * 100)}%`;
      if (shotTypeEl) shotTypeEl.textContent = SHOT_TYPE_NAMES[shotCharge.type] || 'TIRO NORMAL';
      shotCharge.raf = requestAnimationFrame(tickShotCharge);
    };

    const updateJoy = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.38;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      if (activeEngine instanceof Match3DEngine) {
        activeEngine.setJoystick(dx / maxR, dy / maxR);
      }
    };

    const resetJoy = (e) => {
      if (e && pointers.has(e.pointerId)) pointers.delete(e.pointerId);
      if (pointers.size) return;
      knob.style.transform = 'translate(0, 0)';
      if (activeEngine instanceof Match3DEngine) activeEngine.setJoystick(0, 0);
    };

    base.addEventListener('pointerdown', (e) => { pointers.set(e.pointerId, true); base.setPointerCapture(e.pointerId); updateJoy(e.clientX, e.clientY); });
    base.addEventListener('pointermove', (e) => { if (pointers.has(e.pointerId)) updateJoy(e.clientX, e.clientY); });
    base.addEventListener('pointerup', resetJoy);
    base.addEventListener('pointercancel', resetJoy);
    base.addEventListener('lostpointercapture', resetJoy);

    // PASAR (attack) / ENTRADA (defense) / DESPEJE (gk)
    passBtn.addEventListener('pointerdown', () => {
      passBtn.classList.add('pressed');
      if (!(activeEngine instanceof Match3DEngine)) return;
      if (currentTouchControlMode === 'defense' && currentMatchMode !== 'gk') {
        activeEngine.triggerTackle(false);
      } else {
        activeEngine.triggerPass();
      }
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => passBtn.addEventListener(ev, () => passBtn.classList.remove('pressed')));

    // FILTRADO (attack, swipe up = lobbed) / 2.º DEF (defense hold)
    if (throughBtn) {
      throughBtn.addEventListener('pointerdown', (e) => {
        throughBtn.classList.add('pressed');
        if (!(activeEngine instanceof Match3DEngine)) return;
        if (currentTouchControlMode === 'defense' && currentMatchMode !== 'gk') {
          throughBtn.classList.add('active-2nd');
          activeEngine.setSecondDefender(true);
        } else {
          try { throughBtn.setPointerCapture(e.pointerId); } catch {}
          throughTouch = { id: e.pointerId, y: e.clientY };
        }
      });
      const endThrough = (e) => {
        throughBtn.classList.remove('pressed', 'active-2nd');
        if (activeEngine instanceof Match3DEngine) activeEngine.setSecondDefender(false);
        if (throughTouch && (!e || e.pointerId === throughTouch.id)) {
          const dy = e ? (e.clientY - throughTouch.y) : 0;
          throughTouch = null;
          if (activeEngine instanceof Match3DEngine && currentTouchControlMode !== 'defense') {
            activeEngine.triggerThroughPass(dy < -20);
          }
        }
      };
      throughBtn.addEventListener('pointerup', endThrough);
      throughBtn.addEventListener('pointercancel', endThrough);
    }

    // TIRAR (hold = power, swipe = Colocado/Vaselina/Potente/Raso) / AGRESIVA (defense) / ESTIRADA (gk)
    shootBtn.addEventListener('pointerdown', (e) => {
      shootBtn.classList.add('pressed');
      if (!(activeEngine instanceof Match3DEngine)) return;
      if (currentMatchMode === 'gk') {
        activeEngine.triggerShoot();
        return;
      }
      if (currentTouchControlMode === 'defense') {
        activeEngine.triggerTackle(true);
        return;
      }
      try { shootBtn.setPointerCapture(e.pointerId); } catch {}
      cancelShotCharge();
      shootBtn.classList.add('charging', 'pressed');
      if (shotMeter) shotMeter.classList.remove('hidden');
      shotCharge = { id: e.pointerId, sx: e.clientX, sy: e.clientY, start: performance.now(), power: 0.35, type: 'normal', raf: null };
      tickShotCharge();
    });
    shootBtn.addEventListener('pointermove', (e) => {
      if (!shotCharge || e.pointerId !== shotCharge.id) return;
      shotCharge.type = detectShotGesture(e.clientX - shotCharge.sx, e.clientY - shotCharge.sy);
      if (shotTypeEl) shotTypeEl.textContent = SHOT_TYPE_NAMES[shotCharge.type];
    });
    const releaseShoot = (e) => {
      shootBtn.classList.remove('pressed');
      if (!shotCharge) return;
      if (e && e.pointerId !== undefined && e.pointerId !== shotCharge.id) return;
      const { power, type } = shotCharge;
      cancelShotCharge();
      if (activeEngine instanceof Match3DEngine) {
        activeEngine.triggerShoot({ power, type });
      }
    };
    shootBtn.addEventListener('pointerup', releaseShoot);
    shootBtn.addEventListener('pointercancel', releaseShoot);

    // SPRINT Y FINTA (attack: tap = finta, hold = sprint) / ESPRINTAR Y CAMBIAR (defense: tap = switch, hold = sprint)
    spBtn.addEventListener('pointerdown', () => {
      sprintDownAt = performance.now();
      spBtn.classList.add('pressed');
      if (activeEngine instanceof Match3DEngine) activeEngine.setSprint(true);
    });
    const endSprint = (isTapCapable) => {
      const wasDown = sprintDownAt > 0;
      const heldMs = performance.now() - sprintDownAt;
      sprintDownAt = 0;
      spBtn.classList.remove('pressed');
      if (activeEngine instanceof Match3DEngine) {
        activeEngine.setSprint(false);
        if (isTapCapable && wasDown && heldMs < 230 && currentMatchMode !== 'gk') {
          if (currentTouchControlMode === 'defense') activeEngine.switchPlayer();
          else activeEngine.triggerSkillMove();
        }
      }
    };
    spBtn.addEventListener('pointerup', () => endSprint(true));
    ['pointercancel', 'pointerleave'].forEach(type => spBtn.addEventListener(type, () => endSprint(false)));

    resetTouchUI = () => {
      pointers.clear();
      knob.style.transform = 'translate(0, 0)';
      spBtn.classList.remove('pressed');
      passBtn.classList.remove('pressed');
      if (throughBtn) throughBtn.classList.remove('pressed', 'active-2nd');
      throughTouch = null;
      sprintDownAt = 0;
      cancelShotCharge();
      if (activeEngine instanceof Match3DEngine) {
        activeEngine.setJoystick(0, 0);
        activeEngine.setSprint(false);
        activeEngine.setSecondDefender(false);
      }
    };
  })();

  // ==============================
  // GOALKEEPER CAREER 3D
  // ==============================
  function launchGKCareer3D(gkClub, rivalClub) {
    const lu = getLineupState('gk', gkClub.id);
    launchMatch3D({
      mode: 'gk', homeClub: gkClub, awayClub: rivalClub, gkName: state.gk.name,
      homeFormation: lu.formation,
      homeTactic: lu.tactic,
      homeLineup: lu.starters,
      onGkHint: (text) => { const el = document.getElementById('ar-gk-prompt'); if (el) el.textContent = text; },
      onDone: (res) => {
        const saves = Number(res.gkSaves || 0);
        const conceded = Number(res.gkConceded ?? res.away ?? 0);
        const cleanSheet = conceded === 0;
        const xpGain = saves * 20 + (cleanSheet ? 35 : 0);
        state.gk.apps++;
        state.gk.saves += saves;
        if (cleanSheet) state.gk.cleanSheets++;
        state.gk.xp += xpGain;
        let lvl = '';
        while (state.gk.xp >= 100 && state.gk.ovr < 99) { state.gk.xp -= 100; state.gk.ovr++; lvl = ` · ¡SUBES A GRL ${state.gk.ovr}!`; }
        state.coins += 3000 + saves * 1200;
        saveState();
        renderAll();
        return `${saves} paradas · +${xpGain} XP de Portero${lvl}`;
      }
    });
  }

  // ==============================
  // 3D PENALTIES 1v1 (QR P2P OR LOCAL 2P)
  // ==============================
  function launchPenalties3D({ local, role, homeClub, awayClub, baseRes = null, onComplete = null }) {
    if (baseRes) {
      if (activeEngine) {
        activeEngine.stop();
        activeEngine = null;
      }
      document.getElementById('ar-tiebreak-card').classList.add('hidden');
      document.getElementById('btn-cam-toggle').classList.add('hidden');
      const wBtn = document.getElementById('btn-weather-toggle');
      if (wBtn) wBtn.classList.add('hidden');
      document.getElementById('ar-score-h').textContent = '0';
      document.getElementById('ar-score-a').textContent = '0';
    } else {
      openArenaShell(homeClub.short, awayClub.short, false);
    }
    document.getElementById('ar-touch-controls').classList.add('hidden');
    document.getElementById('ar-gk-timer-track').classList.add('hidden');
    document.getElementById('ar-goal-zones').classList.remove('hidden');

    const canvasHost = document.getElementById('arena-3d-canvas');
    const engine = new Goal3DEngine(canvasHost, {
      mode: 'penalties',
      perspective: 'striker',
      gkKit: '#c8ff00',
      strikerKit: homeClub.kit
    });
    activeEngine = engine;
    engine.start();

    penState = {
      local,
      role: role || 'host',
      turn: 0, // even = home shoots, odd = away shoots
      hScore: 0,
      aScore: 0,
      hTaken: 0,
      aTaken: 0,
      localStep: 0, // in local 2P: 0 = striker picks secretly, 1 = GK picks
      savedShot: null,
      myChoice: null,
      remoteChoice: null,
      pendingChoices: {},
      busy: false
    };

    const promptEl = document.getElementById('ar-gk-prompt');
    const isShootoutOver = () => {
      if (penState.hTaken <= 5 && penState.aTaken <= 5) {
        const hRem = 5 - penState.hTaken;
        const aRem = 5 - penState.aTaken;
        if (penState.hScore > penState.aScore + aRem) return true;
        if (penState.aScore > penState.hScore + hRem) return true;
        if (penState.hTaken === 5 && penState.aTaken === 5 && penState.hScore !== penState.aScore) return true;
        return false;
      }
      return penState.hTaken === penState.aTaken && penState.hScore !== penState.aScore;
    };

    const setupTurn = () => {
      if (!penState || !activeEngine) return;
      if (isShootoutOver()) {
        document.getElementById('ar-goal-zones').classList.add('hidden');
        const homeWon = penState.hScore > penState.aScore;
        pushArenaCommentary(
          `¡FIN DE LA TANDA DE PENALTIS! ${homeWon ? homeClub.name : awayClub.name} gana ${penState.hScore}-${penState.aScore}.`,
          'shootout_end'
        );
        if (baseRes && typeof onComplete === 'function') {
          const finalRes = {
            ...baseRes,
            home: homeWon ? baseRes.home + 1 : baseRes.home,
            away: homeWon ? baseRes.away : baseRes.away + 1,
            rawHome: baseRes.home,
            rawAway: baseRes.away,
            penaltyScore: `${penState.hScore} - ${penState.aScore}`,
            decidedBy: 'penalties'
          };
          onComplete(finalRes);
          return;
        }
        document.getElementById('ar-res-badge').textContent = 'FIN DE PENALTIS 3D';
        document.getElementById('ar-res-score').textContent = `${penState.hScore} - ${penState.aScore}`;
        document.getElementById('ar-res-summary').textContent = homeWon ? `Gana ${homeClub.name}` : `Gana ${awayClub.name}`;
        document.getElementById('ar-finish-card').classList.remove('hidden');
        return;
      }

      engine.resetPose();
      penState.myChoice = null;
      penState.remoteChoice = penState.pendingChoices[penState.turn] || null;
      delete penState.pendingChoices[penState.turn];
      penState.localStep = 0;
      penState.busy = false;
      const kickerIsHome = penState.turn % 2 === 0;
      const roundNum = Math.floor(penState.turn / 2) + 1;
      document.getElementById('ar-clock').textContent = `PEN ${roundNum}`;
      pushArenaCommentary(
        `Penalti ${roundNum}: se prepara ${kickerIsHome ? homeClub.name : awayClub.name} desde los once metros.`,
        'shootout_turn'
      );

      if (penState.local) {
        engine.setPerspective('striker');
        promptEl.textContent = kickerIsHome
          ? `TURNO J1 (TIRA) — Elige zona en secreto`
          : `TURNO J2 (TIRA) — Elige zona en secreto`;
      } else {
        const iAmShooter = (kickerIsHome && penState.role === 'host') || (!kickerIsHome && penState.role === 'guest');
        engine.setPerspective(iAmShooter ? 'striker' : 'gk');
        promptEl.textContent = iAmShooter
          ? '¡TE TOCA TIRAR! Elige zona de la portería'
          : '¡ERES EL PORTERO! Elige dónde lanzarte';
      }
    };

    window.tryResolveP2PPenalty = () => {
      if (!penState || !penState.myChoice || !penState.remoteChoice || penState.busy) return;
      penState.busy = true;
      const kickerIsHome = penState.turn % 2 === 0;
      const iAmShooter = (kickerIsHome && penState.role === 'host') || (!kickerIsHome && penState.role === 'guest');
      const shotZone = iAmShooter ? penState.myChoice : penState.remoteChoice;
      const diveZone = iAmShooter ? penState.remoteChoice : penState.myChoice;
      executePenaltyAnim(shotZone, diveZone, kickerIsHome);
    };

    const executePenaltyAnim = (shotZone, diveZone, kickerIsHome) => {
      engine.playShot(shotZone, diveZone, (saved) => {
        if (kickerIsHome) penState.hTaken++; else penState.aTaken++;
        if (saved) {
          flashArenaBanner('¡PARADÓN!', 'El portero adivina el lanzamiento', 'save');
          pushArenaCommentary(`¡PARADÓN! El portero de ${kickerIsHome ? awayClub.name : homeClub.name} detiene el penalti.`, 'save');
        } else {
          if (kickerIsHome) penState.hScore++; else penState.aScore++;
          document.getElementById('ar-score-h').textContent = penState.hScore;
          document.getElementById('ar-score-a').textContent = penState.aScore;
          flashArenaBanner('¡GOOOOL!', kickerIsHome ? homeClub.name : awayClub.name, 'goal');
          pushArenaCommentary(`¡GOOOOL de ${kickerIsHome ? homeClub.name : awayClub.name}! La tanda queda ${penState.hScore}-${penState.aScore}.`, 'goal');
        }
        penState.turn++;
        arenaSetTimeout(setupTurn, 1300);
      });
    };

      document.querySelectorAll('#ar-zone-grid .goal-zone').forEach(btn => {
        btn.onclick = () => {
        if (!penState || penState.busy) return;
        const z = btn.dataset.slot;
        if (!z) return;
        const kickerIsHome = penState.turn % 2 === 0;
        if (penState.local) {
          if (penState.localStep === 0) {
            penState.savedShot = z;
            penState.localStep = 1;
            engine.setPerspective('gk');
            promptEl.textContent = kickerIsHome
              ? 'Pasa el móvil a J2 (PORTERO) — ¡Elige estirada!'
              : 'Pasa el móvil a J1 (PORTERO) — ¡Elige estirada!';
          } else {
            if (!penState.savedShot) return;
            penState.busy = true;
            executePenaltyAnim(penState.savedShot, z, kickerIsHome);
          }
        } else {
          if (penState.myChoice) return;
          if (!conn || !conn.open) { showToast('Conexión perdida: vuelve a conectar para continuar'); return; }
          penState.myChoice = z;
          promptEl.textContent = 'Esperando elección de tu amigo...';
          conn.send({ type: 'pen_choice', zone: z, turn: penState.turn });
          window.tryResolveP2PPenalty();
        }
      };
    });

    setupTurn();
  }

  function tryResolveP2PPenalty() {
    if (typeof window.tryResolveP2PPenalty === 'function') window.tryResolveP2PPenalty();
  }

  // ==============================
  // ULTIMATE TEAM (PACKS & MARKET)
  // ==============================
  const UT_MIN_PLAYERS = 1;

  function getUTSquad() {
    return getLineupState('ut', 'ut').starters;
  }

  function getUTRating(squad = getUTSquad()) {
    if (!squad.length) return 0;
    return Math.round(squad.reduce((sum, p) => sum + Number(p.ovr || 0), 0) / squad.length);
  }

  function renderUTMatchPanel() {
    const squadEl = document.getElementById('ut-squad');
    const oppEl = document.getElementById('ut-opponent');
    const playEl = document.getElementById('btn-ut-play3d');
    if (!squadEl || !oppEl || !playEl) return;
    const lu = getLineupState('ut', 'ut');
    const squad = lu.starters;
    const rating = lu.avgOvr;
    renderLineupEditor('ut-squad', {
      mode: 'ut',
      clubId: 'ut',
      compact: true,
      onChange: () => {
        const updated = getLineupState('ut', 'ut');
        const countEl = document.getElementById('ut-club-count');
        if (countEl) countEl.textContent = `${state.ownedStars.length} cartas en tu club · 5 titulares (GRL ${updated.avgOvr}) listos para partido 3D`;
      }
    });
    const rivals = [...ALL_CLUBS].sort((a, b) => b.ovr - a.ovr);
    if (!oppEl.options.length || oppEl.dataset.utFilled !== '1') {
      oppEl.innerHTML = rivals.map(c => `<option value="${c.id}">${c.name} · GRL ${c.ovr}</option>`).join('');
      oppEl.dataset.utFilled = '1';
    }
    const enough = squad.length >= UT_MIN_PLAYERS;
    playEl.disabled = !enough;
    playEl.title = enough ? '' : `Necesitas al menos ${UT_MIN_PLAYERS} jugadores`;
    const ratingEl = document.getElementById('ut-team-rating');
    if (ratingEl) ratingEl.textContent = `GRL ${rating}`;
    const countEl = document.getElementById('ut-club-count');
    if (countEl) countEl.textContent = `${state.ownedStars.length} cartas en tu club · 5 titulares (GRL ${rating}) listos para partido 3D`;
  }

  function playUTMatch() {
    const lu = getLineupState('ut', 'ut');
    const squad = lu.starters;
    if (squad.length < UT_MIN_PLAYERS) { showToast(`Necesitas ${UT_MIN_PLAYERS} jugadores para jugar UT`); return; }
    const opp = CLUB_MAP[document.getElementById('ut-opponent')?.value] || ALL_CLUBS[0];
    const rating = lu.avgOvr;
    const lineup5 = squad.map(p => ({ ...p }));
    while (lineup5.length < 5) lineup5.push({ id: `ut_fill_${lineup5.length}`, name: `Cantera UT #${lineup5.length + 1}`, pos: 'MC', role: 'MID', ovr: Math.max(75, rating - 4), num: 14 + lineup5.length });
    const starNames = lineup5.map(p => p.name);
    const home = {
      id: 'ut_home',
      short: 'UT',
      name: 'Tu Ultimate Team',
      ovr: rating,
      att: rating,
      mid: rating,
      def: rating,
      kit: '#c8ff00',
      kit2: '#0f172a',
      text: '#070a10',
      stars: starNames
    };
    launchMatch3D({
      mode: 'normal',
      homeClub: home,
      awayClub: opp,
      homeFormation: lu.formation,
      homeTactic: lu.tactic,
      homeLineup: lineup5,
      onDone: (res) => {
      const result = res.home > res.away ? 'victoria' : (res.home === res.away ? 'empate' : 'derrota');
      const reward = result === 'victoria' ? 8500 : (result === 'empate' ? 4000 : 1800);
      state.coins += reward;
      saveState();
      renderAll();
      return `UT ${result} · +${fmt(reward)} monedas · GRL plantilla ${rating}`;
    }});
  }

  function renderCard(p) {
    const labels = p.role === 'GK' ? ['EST','PAR','SAQ','REF','VEL','POS'] : ['RIT','TIR','PAS','REG','DEF','FIS'];
    return `
      <div class="fc-card tier-${p.tier}">
        <div class="card-top">
          <div class="card-meta">
            <span class="card-ovr">${p.ovr}</span>
            <span class="card-pos">${p.pos}</span>
            <span>${p.nat}</span>
            <span class="card-club-badge">${p.club}</span>
          </div>
          <div style="font-family:var(--font-display);font-size:36px;font-weight:800;opacity:0.25;padding-right:6px">#${p.num}</div>
        </div>
        <div>
          <div class="card-name">${p.name}</div>
          <div class="card-stats">
            ${p.stats.map((v, i) => `<div class="card-stat"><span>${v}</span><span>${labels[i]}</span></div>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderUT() {
    const grid = document.getElementById('packs-grid');
    grid.innerHTML = PACKS.map(pk => {
      const used = pk.id === 'daily_free' && state.freePackUsed;
      const can = state.coins >= pk.price && !used;
      return `
        <div class="pack-card ${pk.cls}">
          <div class="pack-row">
            <div class="pack-visual" style="background:${pk.visBg};color:${pk.visColor}">
              <span style="font-size:10px">FC 27</span><span>${pk.visLabel}</span>
            </div>
            <div class="pack-info">
              <h3>${pk.name}</h3>
              <p>${pk.desc}</p>
              <div class="pack-odds">${pk.odds}</div>
            </div>
          </div>
          <div class="pack-footer">
            <div class="pack-price">${pk.price === 0 ? '<span class="volt">GRATIS</span>' : `<span class="coin-dot"></span> ${fmt(pk.price)}`}</div>
            <button class="btn btn-volt" data-open-pack="${pk.id}" ${can ? '' : 'disabled'}>${used ? 'Reclamado' : 'Abrir'}</button>
          </div>
        </div>
      `;
    }).join('');
    grid.querySelectorAll('[data-open-pack]').forEach(b => b.addEventListener('click', () => openPack(b.dataset.openPack)));

    const q = (document.getElementById('market-search').value || '').toLowerCase();
    const tier = document.getElementById('market-tier').value;
    const list = STARS_DB.filter(s => {
      if (q && !s.name.toLowerCase().includes(q) && !s.league.toLowerCase().includes(q)) return false;
      if (tier !== 'ALL' && s.tier !== tier) return false;
      return true;
    }).sort((a, b) => b.ovr - a.ovr);

    const mgrid = document.getElementById('market-grid');
    mgrid.innerHTML = list.map(p => {
      const owned = state.ownedStars.includes(p.id);
      return `
        <div class="market-item">
          ${renderCard(p)}
          <div class="market-price-row">
            <span class="price-tag"><span class="coin-dot"></span> ${fmt(p.price)}</span>
            ${owned ? '<span class="badge-pill">En Club</span>' : `<button class="btn btn-sm btn-volt" data-buy-star="${p.id}" ${state.coins < p.price ? 'disabled' : ''}>Fichar</button>`}
          </div>
        </div>
      `;
    }).join('');
    mgrid.querySelectorAll('[data-buy-star]').forEach(b => {
      b.addEventListener('click', () => {
        const p = STAR_MAP[b.dataset.buyStar];
        if (!p || state.coins < p.price) return;
        state.coins -= p.price;
        state.ownedStars.push(p.id);
        saveState();
        renderAll();
        showToast(`¡${p.name} (${p.ovr}) añadido a tu club!`);
      });
    });
    renderUTMatchPanel();
  }

  function openPack(id) {
    const pk = PACKS.find(x => x.id === id);
    if (!pk || state.coins < pk.price || (pk.id === 'daily_free' && state.freePackUsed)) return;
    state.coins -= pk.price;
    if (pk.id === 'daily_free') state.freePackUsed = true;

    const pulled = [];
    let duplicateBonus = 0;
    for (let i = 0; i < pk.count; i++) {
      const weights = pk.weights || {};
      const guaranteed = i === 0 && (pk.guaranteedElite || pk.guaranteedSpecial);
      const allowedTiers = guaranteed
        ? (pk.guaranteedElite ? ['icon', 'toty'] : ['special', 'toty', 'icon'])
        : Object.keys(weights).filter(t => Number(weights[t]) > 0);
      const total = allowedTiers.reduce((n, tier) => n + Number(weights[tier] || 0), 0);
      let roll = Math.random() * total;
      const tier = allowedTiers.find(t => (roll -= Number(weights[t] || 0)) <= 0) || allowedTiers[0];
      const pool = STARS_DB.filter(s => s.tier === tier);
      let pick = STARS_DB[0];
      if (pool.length) {
        if (tier === 'gold') {
          // Weight 80-84 golds higher than 88-89 top golds so packs aren't always overpowered
          const cardWeights = pool.map(s => Math.pow(0.74, Math.max(0, s.ovr - 80)));
          const wSum = cardWeights.reduce((a, b) => a + b, 0);
          let r = Math.random() * wSum;
          pick = pool.find((_, idx) => (r -= cardWeights[idx]) <= 0) || pool[pool.length - 1];
        } else {
          pick = pool[Math.floor(Math.random() * pool.length)];
        }
      }
      pulled.push(pick);
      if (state.ownedStars.includes(pick.id)) duplicateBonus += Math.max(100, Math.round((pick.price || 500) * 0.2));
      else state.ownedStars.push(pick.id);
    }
    state.coins += duplicateBonus;
    pulled.sort((a, b) => b.ovr - a.ovr);
    saveState();
    renderAll();

    const modal = document.getElementById('pack-modal');
    const stage = document.getElementById('walkout-stage');
    const best = pulled[0];
    modal.classList.remove('hidden');

    stage.innerHTML = `<div class="walkout-flare">★ WALKOUT FC 27 ★</div><div class="walkout-big">${best.nat} ${best.pos}</div>`;
    if (packModalTimer) clearTimeout(packModalTimer);
    packModalTimer = setTimeout(() => {
      const dupLine = duplicateBonus > 0
        ? `<div style="font-size:12.5px;color:var(--gold);font-weight:700;margin-top:6px">Cartas repetidas convertidas en +${fmt(duplicateBonus)} monedas</div>`
        : '';
      stage.innerHTML = `
        <div class="walkout-flare">★ ${best.tier.toUpperCase()} WALKOUT ★</div>
        <h3 style="margin:0;font-family:var(--font-display);font-size:30px;text-transform:uppercase">${best.name} (${best.ovr})</h3>
        ${dupLine}
        <div class="pack-results-cards">${pulled.map(renderCard).join('')}</div>
        <button class="btn btn-volt" id="btn-close-walkout">Guardar en Club</button>
      `;
      document.getElementById('btn-close-walkout').onclick = () => modal.classList.add('hidden');
    }, 950);
  }

  document.getElementById('btn-ut-play3d')?.addEventListener('click', playUTMatch);

  document.getElementById('market-search').addEventListener('input', renderUT);
  document.getElementById('market-tier').addEventListener('change', renderUT);

  // ==============================
  // INIT
  // ==============================
  function renderHeader() {
    document.getElementById('hdr-coins').textContent = fmt(state.coins);
  }

  function renderAll() {
    renderHeader();
    renderHomeLeagues();
    renderCareers();
    renderManager();
    renderUCL();
    renderUT();
  }

  initQuickMatchPicker();
  initFriendsView();
  renderAll();
})();
