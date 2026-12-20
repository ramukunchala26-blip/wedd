/* ============================================================
   Host Admin Portal Controller — Connected to Invitation Page
   ============================================================ */
(function (global) {
  'use strict';

  function initAdmin() {
    const { EVENTS, SEED_WISHES, SEED_RSVPS, STORAGE_KEYS } = global.WeddingData;
    const { API_ENABLED, apiRequest, showToast } = global.WeddingUtils;

    const TOKEN_KEY = 'ar_admin_session_token';
    const LOCAL_ADMIN_KEY = 'ar_admin_local_pw_v1';
    let usingServerDB = false;
    let activeUser = null;

    function getToken() {
      try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (_) { return ''; }
    }
    function setToken(token) {
      try {
        if (token) sessionStorage.setItem(TOKEN_KEY, token);
        else sessionStorage.removeItem(TOKEN_KEY);
      } catch (_) { /* ignore */ }
    }

    function authRequest(path, options) {
      const token = getToken();
      const headers = {
        ...(options && options.headers ? options.headers : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      };
      return apiRequest(path, { ...options, headers });
    }

    const authGate = document.getElementById('auth-gate');
    const appShell = document.getElementById('admin-app-shell');
    const authError = document.getElementById('auth-error');
    const adminUserLabel = document.getElementById('admin-user-label');

    function showLoginGate(message) {
      authGate.classList.remove('hidden');
      appShell.classList.add('admin-shell-locked');
      if (message) {
        authError.textContent = message;
        authError.classList.add('show');
      } else {
        authError.classList.remove('show');
      }
      setTimeout(() => document.getElementById('login-username')?.focus(), 50);
    }

    function showAdminShell(user) {
      activeUser = user;
      authGate.classList.add('hidden');
      appShell.classList.remove('admin-shell-locked');
      if (adminUserLabel) {
        adminUserLabel.textContent = `${user?.displayName || user?.username || 'Host Admin'} · #AnanyaAndRohan2027`;
      }
    }

    async function hydrateFromServer() {
      if (!API_ENABLED) return false;
      const health = await apiRequest('/api/health');
      if (!health.ok) return false;

      usingServerDB = true;
      const me = await authRequest('/api/auth/me');
      if (!me.ok) {
        setToken('');
        showLoginGate('');
        return true;
      }

      showAdminShell(me.data.user);
      const note = document.getElementById('sync-status');
      if (note) note.textContent = `SQLite DB Connected · ${health.data.db || 'wedding.db'}`;

      const [gRes, vRes, wRes] = await Promise.all([
        authRequest('/api/guests'),
        authRequest('/api/visits'),
        authRequest('/api/wishes')
      ]);

      if (gRes.status === 401 || vRes.status === 401) {
        setToken('');
        showLoginGate('Your session expired. Please sign in again.');
        return true;
      }

      if (gRes.ok && Array.isArray(gRes.data)) {
        try { localStorage.setItem(STORAGE_KEYS.rsvpList, JSON.stringify(gRes.data)); } catch (_) { /* ignore */ }
      }
      if (vRes.ok && Array.isArray(vRes.data)) {
        try { localStorage.setItem(STORAGE_KEYS.visits, JSON.stringify(vRes.data)); } catch (_) { /* ignore */ }
      }
      if (wRes.ok && Array.isArray(wRes.data)) {
        try { localStorage.setItem(STORAGE_KEYS.guestbook, JSON.stringify(wRes.data)); } catch (_) { /* ignore */ }
      }
      renderAll();
      return true;
    }

    function getLocalAdminCreds() {
      try {
        const raw = localStorage.getItem(LOCAL_ADMIN_KEY);
        if (raw) return JSON.parse(raw);
      } catch (_) { /* ignore */ }
      return { username: 'wedding_host', password: 'Udaipur@2027', displayName: 'Ananya & Rohan (Host)' };
    }

    async function bootPortal() {
      if (API_ENABLED) {
        const connected = await hydrateFromServer();
        if (connected) return;
      }
      // Static file:// fallback gate
      if (sessionStorage.getItem(TOKEN_KEY) === 'local-session') {
        showAdminShell(getLocalAdminCreds());
        renderAll();
      } else {
        showLoginGate('');
      }
    }

    const EVENT_ORDER = ['mehendi', 'sangeet', 'haldi', 'ceremony', 'reception'];
    const EVENT_SHORT = {
      mehendi: 'Mehendi',
      sangeet: 'Sangeet',
      haldi: 'Haldi',
      ceremony: 'Pheras',
      reception: 'Reception'
    };
    const MEAL_ORDER = ['Vegetarian', 'Jain', 'Vegan', 'Classic'];
    const ACTION_LABELS = {
      page_visit: { label: 'Page Visit', cls: '' },
      invitation_opened: { label: 'Seal Broken', cls: 'action-badge--open' },
      ics_downloaded: { label: 'Calendar Saved', cls: 'action-badge--open' },
      directions_viewed: { label: 'Directions Map', cls: '' },
      registry_viewed: { label: 'Wishing Well', cls: '' },
      rsvp_submitted: { label: 'RSVP Saved', cls: 'action-badge--rsvp' },
      wish_posted: { label: 'Wish Posted', cls: 'action-badge--wish' }
    };

    let statusFilter = 'all';
    let activeHashtag = 'all';

    /* ----------------------------------------------------------
       Storage Helpers (Shared with index.html)
       ---------------------------------------------------------- */
    function loadRsvps() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.rsvpList);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) { /* ignore */ }
      // Seed once so the host console opens populated with realistic examples
      const seeded = SEED_RSVPS.slice();
      try {
        // Also merge a single saved RSVP from index.html if submitted before admin existed
        const singleRaw = localStorage.getItem(STORAGE_KEYS.rsvpSingle);
        if (singleRaw) {
          const single = JSON.parse(singleRaw);
          if (single?.name && !seeded.some((s) => s.code === single.code)) {
            seeded.unshift({
              ...single,
              tags: ['#AnanyaAndRohan2027', '#ConfirmedVisit', ...(single.allergies ? ['#SpecialNeeds'] : [])],
              source: 'Invitation Page',
              isSeed: false
            });
          }
        }
        localStorage.setItem(STORAGE_KEYS.rsvpList, JSON.stringify(seeded));
      } catch (_) { /* ignore */ }
      return seeded;
    }

    function saveRsvps(list) {
      try {
        localStorage.setItem(STORAGE_KEYS.rsvpList, JSON.stringify(list));
      } catch (_) { /* ignore */ }
    }

    function loadVisits() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.visits);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) { /* ignore */ }
      return [];
    }

    function loadWishes() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.guestbook);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (_) { /* ignore */ }
      return SEED_WISHES.slice();
    }

    function saveWishes(list) {
      try {
        localStorage.setItem(STORAGE_KEYS.guestbook, JSON.stringify(list));
      } catch (_) { /* ignore */ }
    }

    function normalizeTags(input) {
      return Array.from(
        new Set(
          String(input || '')
            .split(/[, ]+/)
            .map((t) => t.trim().replace(/^#+/, ''))
            .filter(Boolean)
            .map((t) => '#' + t)
        )
      );
    }

    function formatTime(iso) {
      if (!iso) return '—';
      try {
        const d = new Date(iso);
        return d.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (_) {
        return iso;
      }
    }

    /* ----------------------------------------------------------
       KPI & Overview Rendering
       ---------------------------------------------------------- */
    function renderKPIs(rsvps, visits, wishes) {
      const confirmed = rsvps.filter((r) => r.attendance === 'yes');
      const declined = rsvps.filter((r) => r.attendance === 'no');
      const headcount = confirmed.reduce((sum, r) => sum + (Number(r.guests) || 0), 0);
      const needsCount = rsvps.filter((r) => r.attendance === 'yes' && r.allergies && r.allergies.trim()).length;
      const songsCount = rsvps.filter((r) => r.song && r.song.trim()).length;
      const openedCount = visits.filter((v) => v.action === 'invitation_opened').length;

      document.getElementById('kpi-headcount').textContent = String(headcount);
      document.getElementById('kpi-parties').textContent = `${confirmed.length} confirmed ${confirmed.length === 1 ? 'party' : 'parties'}`;
      document.getElementById('kpi-total-rsvps').textContent = String(rsvps.length);
      document.getElementById('kpi-declined').textContent = `${declined.length} declined`;
      document.getElementById('kpi-needs').textContent = String(needsCount);
      document.getElementById('kpi-songs').textContent = String(songsCount);
      document.getElementById('kpi-visits').textContent = String(visits.length);
      document.getElementById('kpi-opened').textContent = `${openedCount} opened wax seal`;

      document.getElementById('tab-count-guests').textContent = String(rsvps.length);
      document.getElementById('tab-count-visits').textContent = String(visits.length);
      document.getElementById('tab-count-wishes').textContent = String(wishes.length);
    }

    function renderBarRow(title, count, max, fillClass) {
      const pct = max > 0 ? Math.round((count / max) * 100) : 0;
      const row = document.createElement('div');
      const top = document.createElement('div');
      top.className = 'bar-row-top';
      const strong = document.createElement('strong');
      strong.textContent = title;
      const span = document.createElement('span');
      span.textContent = `${count} ${count === 1 ? 'guest' : 'guests'} (${pct}%)`;
      top.appendChild(strong);
      top.appendChild(span);

      const track = document.createElement('div');
      track.className = 'bar-track';
      const fill = document.createElement('div');
      fill.className = `bar-fill ${fillClass || ''}`;
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      row.appendChild(top);
      row.appendChild(track);
      return row;
    }

    function renderOverview(rsvps) {
      const confirmed = rsvps.filter((r) => r.attendance === 'yes');
      const maxHeadcount = Math.max(1, confirmed.reduce((s, r) => s + (Number(r.guests) || 0), 0));

      const eventBars = document.getElementById('event-bars');
      eventBars.innerHTML = '';
      EVENT_ORDER.forEach((key) => {
        const count = confirmed
          .filter((r) => (r.events || []).includes(key))
          .reduce((s, r) => s + (Number(r.guests) || 0), 0);
        const cls = key === 'ceremony' ? 'bar-fill--gold' : key === 'sangeet' ? 'bar-fill--terra' : '';
        eventBars.appendChild(renderBarRow(EVENTS[key]?.title || key, count, maxHeadcount, cls));
      });

      const mealBars = document.getElementById('meal-bars');
      mealBars.innerHTML = '';
      MEAL_ORDER.forEach((meal) => {
        const count = confirmed
          .filter((r) => r.meal === meal)
          .reduce((s, r) => s + (Number(r.guests) || 0), 0);
        const cls = meal === 'Jain' ? 'bar-fill--gold' : meal === 'Vegan' ? 'bar-fill--terra' : '';
        mealBars.appendChild(renderBarRow(meal, count, maxHeadcount, cls));
      });

      // What Guests Need Board
      const needsList = document.getElementById('needs-list');
      needsList.innerHTML = '';
      const flagged = rsvps.filter((r) => (r.allergies && r.allergies.trim()));
      if (!flagged.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = 'No special allergies, accessibility requests, or concierge notes flagged yet.';
        needsList.appendChild(empty);
      } else {
        flagged.forEach((g) => {
          const item = document.createElement('div');
          item.className = 'need-item';

          const main = document.createElement('div');
          main.className = 'need-item-main';
          const title = document.createElement('strong');
          title.textContent = `${g.name} · ${g.attendance === 'yes' ? `${g.guests} guest(s) · ${g.meal}` : 'Declined'}`;
          const note = document.createElement('p');
          note.textContent = g.allergies;
          main.appendChild(title);
          main.appendChild(note);

          const tags = document.createElement('div');
          tags.className = 'tag-row';
          (g.tags || []).forEach((t) => {
            const pill = document.createElement('span');
            pill.className = 'mini-tag';
            pill.textContent = t;
            tags.appendChild(pill);
          });
          main.appendChild(tags);

          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn-outline btn-xs';
          editBtn.textContent = 'Edit / Tag';
          editBtn.addEventListener('click', () => openGuestModal(g));

          item.appendChild(main);
          item.appendChild(editBtn);
          needsList.appendChild(item);
        });
      }

      // Sangeet Song Requests
      const songList = document.getElementById('song-list');
      songList.innerHTML = '';
      const songs = rsvps.filter((r) => r.song && r.song.trim());
      if (!songs.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = 'No song requests submitted yet.';
        songList.appendChild(empty);
      } else {
        songs.forEach((g) => {
          const row = document.createElement('div');
          row.className = 'song-row';
          const st = document.createElement('strong');
          st.textContent = `♪ ${g.song}`;
          const sp = document.createElement('span');
          sp.textContent = `Requested by ${g.name}`;
          row.appendChild(st);
          row.appendChild(sp);
          songList.appendChild(row);
        });
      }
    }

    /* ----------------------------------------------------------
       Guest List & #Hashtag Manager
       ---------------------------------------------------------- */
    function renderHashtagCloud(rsvps) {
      const cloud = document.getElementById('hashtag-cloud');
      cloud.innerHTML = '';
      const counts = new Map();
      rsvps.forEach((g) => {
        (g.tags || []).forEach((t) => {
          counts.set(t, (counts.get(t) || 0) + 1);
        });
      });

      const label = document.createElement('span');
      label.className = 'tag-cloud-label';
      label.textContent = 'Filter by #Hashtag:';
      cloud.appendChild(label);

      const allBtn = document.createElement('button');
      allBtn.type = 'button';
      allBtn.className = `hashtag-btn ${activeHashtag === 'all' ? 'active' : ''}`;
      allBtn.textContent = 'All Tags';
      allBtn.addEventListener('click', () => {
        activeHashtag = 'all';
        renderAll();
      });
      cloud.appendChild(allBtn);

      Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .forEach(([tag, cnt]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `hashtag-btn ${activeHashtag === tag ? 'active' : ''}`;
          btn.textContent = `${tag} (${cnt})`;
          btn.addEventListener('click', () => {
            activeHashtag = activeHashtag === tag ? 'all' : tag;
            renderAll();
          });
          cloud.appendChild(btn);
        });
    }

    function renderGuestTable(rsvps) {
      const query = document.getElementById('guest-search').value.trim().toLowerCase();
      const tbody = document.getElementById('guest-tbody');
      tbody.innerHTML = '';

      const filtered = rsvps.filter((g) => {
        if (statusFilter === 'yes' && g.attendance !== 'yes') return false;
        if (statusFilter === 'no' && g.attendance !== 'no') return false;
        if (statusFilter === 'needs' && !(g.allergies && g.allergies.trim())) return false;
        if (statusFilter === 'songs' && !(g.song && g.song.trim())) return false;
        if (activeHashtag !== 'all' && !(g.tags || []).includes(activeHashtag)) return false;

        if (query) {
          const hay = [
            g.name, g.email, g.code, g.meal, g.allergies, g.song, ...(g.tags || [])
          ].join(' ').toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      });

      if (!filtered.length) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 6;
        td.innerHTML = '<div class="empty-state" style="border:none;">No guests match your current search or hashtag filter.</div>';
        tr.appendChild(td);
        tbody.appendChild(tr);
        return;
      }

      filtered.forEach((g) => {
        const tr = document.createElement('tr');

        // Col 1: Guest + Hashtags
        const tdGuest = document.createElement('td');
        const nm = document.createElement('strong');
        nm.textContent = g.name;
        const meta = document.createElement('div');
        meta.style.cssText = 'font-size:0.78rem; color:var(--taupe); margin-top:2px;';
        meta.textContent = `${g.email} · ${g.code}`;
        const tagRow = document.createElement('div');
        tagRow.className = 'tag-row';
        (g.tags || []).forEach((t) => {
          const sp = document.createElement('span');
          sp.className = 'mini-tag';
          sp.textContent = t;
          tagRow.appendChild(sp);
        });
        tdGuest.appendChild(nm);
        tdGuest.appendChild(meta);
        tdGuest.appendChild(tagRow);

        // Col 2: Status
        const tdStatus = document.createElement('td');
        const stPill = document.createElement('span');
        stPill.className = `status-pill ${g.attendance === 'yes' ? 'status-yes' : 'status-no'}`;
        stPill.textContent = g.attendance === 'yes' ? 'Confirmed' : 'Declined';
        const src = document.createElement('div');
        src.style.cssText = 'font-size:0.72rem; color:var(--taupe-light); margin-top:5px;';
        src.textContent = g.source || 'Direct Invite';
        tdStatus.appendChild(stPill);
        tdStatus.appendChild(src);

        // Col 3: Count & Meal
        const tdMeal = document.createElement('td');
        tdMeal.innerHTML = g.attendance === 'yes'
          ? `<strong>${g.guests}</strong> ${Number(g.guests) === 1 ? 'guest' : 'guests'}<br><span style="color:var(--taupe); font-size:0.8rem;">${g.meal}</span>`
          : '<span style="color:var(--taupe-light);">—</span>';

        // Col 4: Events
        const tdEvents = document.createElement('td');
        tdEvents.style.cssText = 'font-size:0.8rem; color:var(--taupe); max-width:190px;';
        tdEvents.textContent = (g.events || []).length
          ? g.events.map((k) => EVENT_SHORT[k] || k).join(', ')
          : 'None';

        // Col 5: Needs & Song
        const tdNeeds = document.createElement('td');
        tdNeeds.style.cssText = 'font-size:0.82rem; max-width:260px;';
        if (g.allergies) {
          const p = document.createElement('div');
          p.textContent = g.allergies;
          tdNeeds.appendChild(p);
        }
        if (g.song) {
          const s = document.createElement('div');
          s.style.cssText = 'font-size:0.76rem; color:var(--gold-deep); margin-top:4px;';
          s.textContent = `♪ ${g.song}`;
          tdNeeds.appendChild(s);
        }
        if (!g.allergies && !g.song) {
          tdNeeds.innerHTML = '<span style="color:var(--taupe-light);">No special requests</span>';
        }

        // Col 6: Actions
        const tdAct = document.createElement('td');
        const actWrap = document.createElement('div');
        actWrap.className = 'row-actions';
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'btn btn-outline btn-xs';
        editBtn.textContent = 'Edit / #Tag';
        editBtn.addEventListener('click', () => openGuestModal(g));

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-danger-outline btn-xs';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', () => {
          const next = loadRsvps().filter((item) => item.code !== g.code);
          saveRsvps(next);
          if (usingServerDB) {
            authRequest(`/api/guests/${encodeURIComponent(g.code)}`, { method: 'DELETE' });
          }
          renderAll();
          showToast(`Removed ${g.name}`);
        });

        actWrap.appendChild(editBtn);
        actWrap.appendChild(delBtn);
        tdAct.appendChild(actWrap);

        tr.appendChild(tdGuest);
        tr.appendChild(tdStatus);
        tr.appendChild(tdMeal);
        tr.appendChild(tdEvents);
        tr.appendChild(tdNeeds);
        tr.appendChild(tdAct);
        tbody.appendChild(tr);
      });
    }

    /* ----------------------------------------------------------
       Visitor Activity Log
       ---------------------------------------------------------- */
    function renderVisits(visits) {
      const feed = document.getElementById('visits-feed');
      feed.innerHTML = '';
      if (!visits.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = 'No page visits recorded yet. Open index.html in another tab to watch guest activity appear here live.';
        feed.appendChild(empty);
        return;
      }
      visits.forEach((v) => {
        const item = document.createElement('div');
        item.className = 'feed-item';

        const left = document.createElement('div');
        left.className = 'feed-left';
        const meta = ACTION_LABELS[v.action] || { label: v.action, cls: '' };
        const badge = document.createElement('span');
        badge.className = `action-badge ${meta.cls}`;
        badge.textContent = meta.label;

        const text = document.createElement('div');
        const who = document.createElement('strong');
        who.textContent = v.guestName || 'Guest Visitor';
        const detail = document.createElement('span');
        detail.style.color = 'var(--taupe)';
        detail.textContent = ` — ${v.detail}`;
        text.appendChild(who);
        text.appendChild(detail);

        left.appendChild(badge);
        left.appendChild(text);

        const time = document.createElement('span');
        time.className = 'feed-time';
        time.textContent = formatTime(v.timestamp);

        item.appendChild(left);
        item.appendChild(time);
        feed.appendChild(item);
      });
    }

    /* ----------------------------------------------------------
       Guestbook Moderation
       ---------------------------------------------------------- */
    function renderWishes(wishes) {
      const query = document.getElementById('wish-search').value.trim().toLowerCase();
      const grid = document.getElementById('admin-wishes-grid');
      grid.innerHTML = '';

      const filtered = wishes.filter((w) => {
        if (!query) return true;
        return [w.name, w.rel, w.msg].join(' ').toLowerCase().includes(query);
      });

      if (!filtered.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.style.gridColumn = '1 / -1';
        empty.textContent = 'No guestbook wishes match your search.';
        grid.appendChild(empty);
        return;
      }

      filtered.forEach((w) => {
        const card = document.createElement('article');
        card.className = 'wish-mod-card';

        const p = document.createElement('p');
        p.textContent = `“${w.msg}”`;

        const foot = document.createElement('div');
        foot.className = 'wish-mod-foot';
        const who = document.createElement('div');
        const nm = document.createElement('strong');
        nm.textContent = w.name;
        const rl = document.createElement('span');
        rl.textContent = w.rel || 'Honoured Guest';
        who.appendChild(nm);
        who.appendChild(rl);

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn btn-danger-outline btn-xs';
        del.textContent = 'Remove';
        del.addEventListener('click', () => {
          const next = loadWishes().filter((item) => item.id !== w.id);
          saveWishes(next);
          if (usingServerDB) {
            authRequest(`/api/wishes/${encodeURIComponent(w.id)}`, { method: 'DELETE' });
          }
          renderAll();
          showToast('Wish removed from guestbook');
        });

        foot.appendChild(who);
        foot.appendChild(del);
        card.appendChild(p);
        card.appendChild(foot);
        grid.appendChild(card);
      });
    }

    function renderAll() {
      const rsvps = loadRsvps();
      const visits = loadVisits();
      const wishes = loadWishes();

      renderKPIs(rsvps, visits, wishes);
      renderOverview(rsvps);
      renderHashtagCloud(rsvps);
      renderGuestTable(rsvps);
      renderVisits(visits);
      renderWishes(wishes);
    }

    /* ----------------------------------------------------------
       Tabs
       ---------------------------------------------------------- */
    const tabs = document.querySelectorAll('.admin-tab');
    const panels = document.querySelectorAll('.panel');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        panels.forEach((p) => p.classList.toggle('active', p.id === `panel-${target}`));
      });
    });

    /* ----------------------------------------------------------
       Search, Status Chips & Log Controls
       ---------------------------------------------------------- */
    document.getElementById('guest-search').addEventListener('input', () => renderGuestTable(loadRsvps()));
    document.getElementById('wish-search').addEventListener('input', () => renderWishes(loadWishes()));

    document.querySelectorAll('[data-status-filter]').forEach((chip) => {
      chip.addEventListener('click', () => {
        statusFilter = chip.dataset.statusFilter;
        document.querySelectorAll('[data-status-filter]').forEach((c) => c.classList.toggle('active', c === chip));
        renderGuestTable(loadRsvps());
      });
    });

    document.getElementById('refresh-visits-btn').addEventListener('click', () => {
      if (usingServerDB) hydrateFromServer();
      else renderAll();
      showToast('Visitor feed refreshed');
    });

    document.getElementById('clear-visits-btn').addEventListener('click', () => {
      try { localStorage.removeItem(STORAGE_KEYS.visits); } catch (_) { /* ignore */ }
      if (usingServerDB) {
        authRequest('/api/visits', { method: 'DELETE' });
      }
      renderAll();
      showToast('Visitor log cleared');
    });

    document.getElementById('reset-demo-btn').addEventListener('click', async () => {
      saveRsvps(SEED_RSVPS.slice());
      activeHashtag = 'all';
      if (usingServerDB) {
        await authRequest('/api/reset', { method: 'POST' });
        await hydrateFromServer();
      } else {
        renderAll();
      }
      showToast('Sample guest list restored');
    });

    /* ----------------------------------------------------------
       Export CSV
       ---------------------------------------------------------- */
    document.getElementById('export-csv-btn').addEventListener('click', () => {
      const rsvps = loadRsvps();
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const header = ['Code', 'Name', 'Email', 'Status', 'Guests', 'Meal', 'Events', 'Needs / Allergies', 'Song Request', 'Hashtags', 'Source', 'Updated'];
      const rows = rsvps.map((g) => [
        g.code,
        g.name,
        g.email,
        g.attendance === 'yes' ? 'Confirmed' : 'Declined',
        g.guests,
        g.meal,
        (g.events || []).map((k) => EVENT_SHORT[k] || k).join(' | '),
        g.allergies || '',
        g.song || '',
        (g.tags || []).join(' '),
        g.source || '',
        g.updatedAt || ''
      ].map(esc).join(','));

      const csv = [header.map(esc).join(','), ...rows].join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ananya-rohan-guests-export.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Exported guest list CSV');
    });

    /* ----------------------------------------------------------
       Add / Edit Guest Modal
       ---------------------------------------------------------- */
    const guestModal = document.getElementById('guest-modal');
    const guestForm = document.getElementById('guest-form');

    function openGuestModal(existing) {
      document.getElementById('guest-modal-title').textContent = existing ? 'Edit Guest & #Hashtags' : 'Add Guest Record';
      document.getElementById('gf-code').value = existing?.code || '';
      document.getElementById('gf-name').value = existing?.name || '';
      document.getElementById('gf-email').value = existing?.email || '';
      document.getElementById('gf-attendance').value = existing?.attendance || 'yes';
      document.getElementById('gf-guests').value = existing ? existing.guests : 2;
      document.getElementById('gf-meal').value = existing?.meal || 'Vegetarian';
      document.getElementById('gf-song').value = existing?.song || '';
      document.getElementById('gf-tags').value = existing?.tags ? existing.tags.join(', ') : '#AnanyaAndRohan2027';
      document.getElementById('gf-allergies').value = existing?.allergies || '';
      const evs = existing ? (existing.events || []) : EVENT_ORDER;
      guestForm.querySelectorAll('input[name="gf-events"]').forEach((cb) => {
        cb.checked = evs.includes(cb.value);
      });

      guestModal.classList.add('open');
      guestModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      document.getElementById('gf-name').focus();
    }

    function closeGuestModal() {
      guestModal.classList.remove('open');
      guestModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
    }

    document.getElementById('add-guest-btn').addEventListener('click', () => openGuestModal(null));
    document.getElementById('guest-modal-close').addEventListener('click', closeGuestModal);
    document.getElementById('guest-modal-cancel').addEventListener('click', closeGuestModal);
    guestModal.addEventListener('click', (e) => { if (e.target === guestModal) closeGuestModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && guestModal.classList.contains('open')) closeGuestModal();
    });

    guestForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const existingCode = document.getElementById('gf-code').value;
      const attendance = document.getElementById('gf-attendance').value;
      const selectedEvents = Array.from(guestForm.querySelectorAll('input[name="gf-events"]:checked')).map((c) => c.value);
      const list = loadRsvps();

      const record = {
        code: existingCode || `AR-2027-${Math.floor(1000 + Math.random() * 9000)}`,
        name: document.getElementById('gf-name').value.trim(),
        email: document.getElementById('gf-email').value.trim(),
        attendance,
        guests: attendance === 'yes' ? Math.max(1, Number(document.getElementById('gf-guests').value) || 1) : 0,
        meal: document.getElementById('gf-meal').value,
        events: attendance === 'yes' ? selectedEvents : [],
        song: document.getElementById('gf-song').value.trim(),
        allergies: document.getElementById('gf-allergies').value.trim(),
        tags: normalizeTags(document.getElementById('gf-tags').value),
        source: existingCode ? (list.find((x) => x.code === existingCode)?.source || 'Admin Portal') : 'Admin Portal',
        isSeed: false,
        updatedAt: new Date().toISOString()
      };

      const idx = list.findIndex((x) => x.code === record.code);
      if (idx >= 0) list[idx] = record;
      else list.unshift(record);

      saveRsvps(list);
      if (usingServerDB) {
        authRequest('/api/guests', {
          method: 'POST',
          body: JSON.stringify(record)
        });
      }
      closeGuestModal();
      renderAll();
      showToast(existingCode ? `Updated ${record.name}` : `Added ${record.name}`);
    });

    /* ----------------------------------------------------------
       Login, Logout & Change Password Handlers
       ---------------------------------------------------------- */
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('login-username').value.trim();
      const password = document.getElementById('login-password').value;
      const submitBtn = document.getElementById('login-submit-btn');
      authError.classList.remove('show');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Signing In...';

      try {
        if (API_ENABLED) {
          const health = await apiRequest('/api/health');
          if (health.ok) {
            usingServerDB = true;
            const res = await apiRequest('/api/auth/login', {
              method: 'POST',
              body: JSON.stringify({ username, password })
            });
            if (!res.ok) {
              authError.textContent = res.data?.error || 'Invalid username or password.';
              authError.classList.add('show');
              return;
            }
            setToken(res.data.token);
            document.getElementById('login-password').value = '';
            await hydrateFromServer();
            showToast(`Welcome back, ${res.data.user.displayName}`);
            return;
          }
        }
        // Static file:// fallback check
        const creds = getLocalAdminCreds();
        if (username === creds.username && password === creds.password) {
          setToken('local-session');
          document.getElementById('login-password').value = '';
          showAdminShell(creds);
          renderAll();
          showToast(`Welcome back, ${creds.displayName}`);
        } else {
          authError.textContent = 'Invalid username or password.';
          authError.classList.add('show');
        }
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In to Portal';
      }
    });

    document.getElementById('logout-btn').addEventListener('click', async () => {
      if (usingServerDB) {
        await authRequest('/api/auth/logout', { method: 'POST' });
      }
      setToken('');
      activeUser = null;
      showLoginGate('');
      showToast('Signed out');
    });

    const pwModal = document.getElementById('pw-modal');
    const pwError = document.getElementById('pw-error');
    function openPwModal() {
      pwError.classList.remove('show');
      document.getElementById('pw-form').reset();
      pwModal.classList.add('open');
      pwModal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      document.getElementById('pw-current').focus();
    }
    function closePwModal() {
      pwModal.classList.remove('open');
      pwModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
    }
    document.getElementById('open-pw-modal-btn').addEventListener('click', openPwModal);
    document.getElementById('pw-modal-close').addEventListener('click', closePwModal);
    document.getElementById('pw-modal-cancel').addEventListener('click', closePwModal);
    pwModal.addEventListener('click', (e) => { if (e.target === pwModal) closePwModal(); });

    document.getElementById('pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('pw-current').value;
      const newPassword = document.getElementById('pw-new').value;
      pwError.classList.remove('show');

      if (usingServerDB) {
        const res = await authRequest('/api/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword })
        });
        if (!res.ok) {
          pwError.textContent = res.data?.error || 'Could not update password.';
          pwError.classList.add('show');
          return;
        }
      } else {
        const creds = getLocalAdminCreds();
        if (currentPassword !== creds.password) {
          pwError.textContent = 'Current password is incorrect.';
          pwError.classList.add('show');
          return;
        }
        try {
          localStorage.setItem(LOCAL_ADMIN_KEY, JSON.stringify({ ...creds, password: newPassword }));
        } catch (_) { /* ignore */ }
      }
      closePwModal();
      showToast('Admin password updated');
    });

    /* ----------------------------------------------------------
       Live Cross-Tab Sync
       ---------------------------------------------------------- */
    window.addEventListener('storage', (e) => {
      if (activeUser && Object.values(STORAGE_KEYS).includes(e.key)) {
        renderAll();
        const note = document.getElementById('sync-status');
        if (note) note.textContent = `Updated just now · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
      }
    });

    bootPortal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdmin);
  } else {
    initAdmin();
  }
})(window);
