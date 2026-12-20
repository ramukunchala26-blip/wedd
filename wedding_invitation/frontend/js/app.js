/* ============================================================
   Main Interactive Controller — Ananya & Rohan Wedding Site
   ============================================================ */
(function (global) {
  'use strict';

  function init() {
    const { EVENTS, REGISTRY_ITEMS, SEED_WISHES, SEED_RSVPS, STORAGE_KEYS } = global.WeddingData;
    const { API_ENABLED, apiRequest, logVisit, showToast, downloadICS, bindGlobalActions } = global.WeddingUtils;
    const { initAudio } = global.WeddingAudio;

    /* ----------------------------------------------------------
       Visitor & Action Activity Logger (Synced to Admin Portal + SQLite DB)
       ---------------------------------------------------------- */
    function logVisitEvent(action, detail, guestName) {
      logVisit({
        id: 'v-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        action,
        detail,
        guestName: guestName || getCurrentGuestLabel(),
        timestamp: new Date().toISOString()
      });
    }

    function getCurrentGuestLabel() {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.rsvpSingle);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.name) return parsed.name;
        }
      } catch (_) { /* ignore */ }
      return 'Guest Visitor';
    }

    function syncRsvpToAdminList(payload) {
      try {
        const raw = localStorage.getItem(STORAGE_KEYS.rsvpList);
        let list = [];
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) list = parsed;
        } else if (Array.isArray(SEED_RSVPS)) {
          list = SEED_RSVPS.slice();
        }
        const autoTags = ['#AnanyaAndRohan2027', '#ConfirmedVisit'];
        if (payload.attendance === 'no') autoTags.push('#SendingBlessings');
        if (payload.meal === 'Jain') autoTags.push('#JainMeal');
        if (payload.meal === 'Vegan') autoTags.push('#VeganMeal');
        if (payload.allergies) autoTags.push('#SpecialNeeds');
        if (payload.song) autoTags.push('#SangeetReady');

        const idx = list.findIndex((item) => item.code === payload.code || (item.email && item.email.toLowerCase() === payload.email.toLowerCase()));
        const existingTags = idx >= 0 && Array.isArray(list[idx].tags) ? list[idx].tags : [];
        const mergedTags = Array.from(new Set([...existingTags, ...autoTags]));

        const record = {
          ...payload,
          tags: mergedTags,
          source: 'Invitation Page',
          isSeed: false
        };

        if (idx >= 0) list[idx] = record;
        else list.unshift(record);

        localStorage.setItem(STORAGE_KEYS.rsvpList, JSON.stringify(list));

        if (API_ENABLED) {
          apiRequest('/api/guests', {
            method: 'POST',
            body: JSON.stringify(record)
          });
        }
      } catch (_) { /* ignore */ }
    }

    logVisitEvent('page_visit', 'Visited wedding invitation page');

    bindGlobalActions();
    initAudio();

    /* ----------------------------------------------------------
       1. Sticky Header, Scroll-Spy & Mobile Drawer
       ---------------------------------------------------------- */
    const header = document.getElementById('site-header');
    const onScroll = () => {
      header.classList.toggle('scrolled', window.scrollY > 54);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const navLinks = Array.from(document.querySelectorAll('.nav-link'));
    const spySections = navLinks
      .map((a) => document.querySelector(a.getAttribute('href')))
      .filter(Boolean);

    if ('IntersectionObserver' in window) {
      const spyObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const id = entry.target.getAttribute('id');
              navLinks.forEach((link) => {
                link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
              });
            }
          });
        },
        { rootMargin: '-38% 0px -52% 0px', threshold: 0.01 }
      );
      spySections.forEach((sec) => spyObserver.observe(sec));
    }

    const drawer = document.getElementById('mobile-drawer');
    const drawerBackdrop = document.getElementById('drawer-backdrop');
    const drawerOpenBtn = document.getElementById('drawer-open-btn');
    const drawerCloseBtn = document.getElementById('drawer-close-btn');

    function setDrawer(open) {
      drawer.classList.toggle('open', open);
      drawerBackdrop.classList.toggle('open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      drawerBackdrop.setAttribute('aria-hidden', String(!open));
      drawerOpenBtn.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('modal-open', open);
    }

    drawerOpenBtn.addEventListener('click', () => setDrawer(true));
    drawerCloseBtn.addEventListener('click', () => setDrawer(false));
    drawerBackdrop.addEventListener('click', () => setDrawer(false));
    drawer.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setDrawer(false)));

    /* ----------------------------------------------------------
       Scroll Reveal Animations
       ---------------------------------------------------------- */
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      const revObserver = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
      );
      revealEls.forEach((el) => revObserver.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    }

    /* ----------------------------------------------------------
       2. Live Countdown Ticker (2027-02-15T16:30:00+05:30)
       ---------------------------------------------------------- */
    const targetTime = new Date('2027-02-15T16:30:00+05:30').getTime();
    const cdDays = document.getElementById('cd-days');
    const cdHours = document.getElementById('cd-hours');
    const cdMinutes = document.getElementById('cd-minutes');
    const cdSeconds = document.getElementById('cd-seconds');

    function pad2(n) {
      return String(n).padStart(2, '0');
    }

    function updateCountdown() {
      const now = Date.now();
      const diff = targetTime - now;
      if (diff <= 0) {
        cdDays.textContent = '0';
        cdHours.textContent = '00';
        cdMinutes.textContent = '00';
        cdSeconds.textContent = '00';
        const label = document.querySelector('.countdown-label');
        if (label) label.innerHTML = 'Celebration Underway<strong>Welcome to Udaipur!</strong>';
        return;
      }
      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      cdDays.textContent = String(days);
      cdHours.textContent = pad2(hours);
      cdMinutes.textContent = pad2(mins);
      cdSeconds.textContent = pad2(secs);
    }
    updateCountdown();
    setInterval(updateCountdown, 1000);

    /* ----------------------------------------------------------
       3. Interactive Sealed Envelope & Letterpress Reveal
       ---------------------------------------------------------- */
    const envelopeView = document.getElementById('envelope-view');
    const cardWrap = document.getElementById('invitation-card-wrap');
    const waxSealBtn = document.getElementById('wax-seal-btn');
    const breakSealTextBtn = document.getElementById('break-seal-text-btn');
    const sealAgainBtn = document.getElementById('seal-again-btn');
    const heroOpenInviteBtn = document.getElementById('hero-open-invite-btn');
    let envelopeOpen = false;
    let envelopeBusy = false;

    function openInvitation() {
      if (envelopeOpen || envelopeBusy) return;
      envelopeBusy = true;
      envelopeView.classList.add('is-opening');

      setTimeout(() => {
        envelopeView.style.display = 'none';
        cardWrap.classList.add('is-mounted');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            cardWrap.classList.add('is-open');
            envelopeOpen = true;
            envelopeBusy = false;
            logVisitEvent('invitation_opened', 'Broke wax seal & read formal invitation');
          });
        });
      }, 920);
    }

    function closeInvitation() {
      if (!envelopeOpen || envelopeBusy) return;
      envelopeBusy = true;
      cardWrap.classList.remove('is-open');
      setTimeout(() => {
        cardWrap.classList.remove('is-mounted');
        envelopeView.style.display = '';
        requestAnimationFrame(() => {
          envelopeView.classList.remove('is-opening');
          envelopeOpen = false;
          envelopeBusy = false;
        });
      }, 420);
    }

    waxSealBtn.addEventListener('click', openInvitation);
    breakSealTextBtn.addEventListener('click', openInvitation);
    sealAgainBtn.addEventListener('click', closeInvitation);

    heroOpenInviteBtn.addEventListener('click', () => {
      document.getElementById('invitation').scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => {
        if (!envelopeOpen) openInvitation();
      }, 650);
    });

    /* ----------------------------------------------------------
       5. Event Day Filter Tabs & Dress-Code Swatch Readout
       ---------------------------------------------------------- */
    const eventTabBtns = document.querySelectorAll('[data-event-filter]');
    const eventCards = document.querySelectorAll('.event-card');

    eventTabBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.eventFilter;
        eventTabBtns.forEach((b) => b.setAttribute('aria-selected', String(b === btn)));
        eventCards.forEach((card) => {
          const match = filter === 'all' || card.dataset.day === filter;
          card.classList.toggle('is-hidden', !match);
        });
      });
    });

    document.querySelectorAll('.swatches').forEach((group) => {
      const readout = group.closest('.event-footer')?.querySelector('.swatch-label-readout');
      const dots = group.querySelectorAll('.swatch-dot');
      dots.forEach((dot) => {
        dot.addEventListener('click', () => {
          dots.forEach((d) => d.classList.remove('is-active'));
          dot.classList.add('is-active');
          if (readout) {
            readout.textContent = `Tone highlight: ${dot.dataset.swatchName}`;
          }
        });
      });
    });

    /* ----------------------------------------------------------
       7. Photo Gallery Filter & Keyboard Lightbox
       ---------------------------------------------------------- */
    const galleryFilterBtns = document.querySelectorAll('[data-gallery-filter]');
    const galleryItems = Array.from(document.querySelectorAll('.gallery-item'));

    galleryItems.forEach((item) => {
      item.dataset.origSpan = item.dataset.span;
    });

    galleryFilterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.galleryFilter;
        galleryFilterBtns.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        const visible = [];
        galleryItems.forEach((item) => {
          const show = filter === 'all' || item.dataset.category === filter;
          item.classList.toggle('is-hidden', !show);
          if (show) visible.push(item);
        });
        if (filter === 'all') {
          galleryItems.forEach((item) => { item.dataset.span = item.dataset.origSpan; });
        } else if (visible.length === 1) {
          visible[0].dataset.span = 'full';
        } else if (visible.length === 2) {
          visible.forEach((item) => { item.dataset.span = 'half'; });
        } else if (visible.length === 3) {
          visible.forEach((item) => { item.dataset.span = 'third'; });
        }
      });
    });

    const lightbox = document.getElementById('lightbox');
    const lbImg = document.getElementById('lb-img');
    const lbTitle = document.getElementById('lb-title');
    const lbDesc = document.getElementById('lb-desc');
    const lbCounter = document.getElementById('lb-counter');
    const lbClose = document.getElementById('lb-close');
    const lbPrev = document.getElementById('lb-prev');
    const lbNext = document.getElementById('lb-next');
    let lbVisibleList = [];
    let lbIndex = 0;
    let lbLastFocus = null;

    function renderLightbox() {
      const item = lbVisibleList[lbIndex];
      if (!item) return;
      lbImg.removeAttribute('hidden');
      lbImg.src = item.dataset.src;
      lbImg.alt = item.querySelector('img')?.alt || item.dataset.title;
      lbTitle.textContent = item.dataset.title;
      lbDesc.textContent = item.dataset.desc;
      lbCounter.textContent = `${lbIndex + 1} / ${lbVisibleList.length}`;
    }

    function openLightbox(triggerEl) {
      lbVisibleList = galleryItems.filter((i) => !i.classList.contains('is-hidden'));
      lbIndex = Math.max(0, lbVisibleList.indexOf(triggerEl));
      lbLastFocus = triggerEl;
      renderLightbox();
      lightbox.classList.add('open');
      lightbox.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      lbClose.focus();
    }

    function closeLightbox() {
      lightbox.classList.remove('open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
      lbImg.setAttribute('hidden', '');
      lbImg.removeAttribute('src');
      if (lbLastFocus) lbLastFocus.focus();
    }

    function stepLightbox(dir) {
      if (!lbVisibleList.length) return;
      lbIndex = (lbIndex + dir + lbVisibleList.length) % lbVisibleList.length;
      renderLightbox();
    }

    galleryItems.forEach((item) => {
      item.addEventListener('click', () => openLightbox(item));
    });
    lbClose.addEventListener('click', closeLightbox);
    lbPrev.addEventListener('click', () => stepLightbox(-1));
    lbNext.addEventListener('click', () => stepLightbox(1));
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    /* ----------------------------------------------------------
       8. Travel / Stay / Favorites / FAQ Tabs & Accordion
       ---------------------------------------------------------- */
    const guideTabs = document.querySelectorAll('[data-guide-tab]');
    const guidePanels = document.querySelectorAll('.guide-panel');

    guideTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.guideTab;
        guideTabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        guidePanels.forEach((p) => {
          p.classList.toggle('active', p.id === `panel-${target}`);
        });
      });
    });

    document.querySelectorAll('.faq-trigger').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const item = trigger.closest('.faq-item');
        const willOpen = !item.classList.contains('open');
        document.querySelectorAll('.faq-item.open').forEach((openItem) => {
          openItem.classList.remove('open');
          openItem.querySelector('.faq-trigger').setAttribute('aria-expanded', 'false');
        });
        if (willOpen) {
          item.classList.add('open');
          trigger.setAttribute('aria-expanded', 'true');
        }
      });
    });

    /* ----------------------------------------------------------
       9. RSVP Form, Validation, localStorage & Keepsake Pass
       ---------------------------------------------------------- */
    const RSVP_KEY = 'ar_wedding_rsvp_v1';
    const rsvpForm = document.getElementById('rsvp-form');
    const rsvpPass = document.getElementById('rsvp-pass');
    const attendingDetails = document.getElementById('attending-details');
    const guestMinus = document.getElementById('guest-minus');
    const guestPlus = document.getElementById('guest-plus');
    const guestCountVal = document.getElementById('guest-count-val');
    let guestCount = 2;
    let savedRsvp = null;

    function syncGuestStepper() {
      guestCountVal.textContent = String(guestCount);
      guestMinus.disabled = guestCount <= 1;
      guestPlus.disabled = guestCount >= 5;
    }
    syncGuestStepper();

    guestMinus.addEventListener('click', () => {
      if (guestCount > 1) {
        guestCount--;
        syncGuestStepper();
      }
    });
    guestPlus.addEventListener('click', () => {
      if (guestCount < 5) {
        guestCount++;
        syncGuestStepper();
      }
    });

    function syncAttendanceToggle() {
      const val = rsvpForm.querySelector('input[name="attendance"]:checked')?.value;
      attendingDetails.classList.toggle('is-collapsed', val !== 'yes');
    }
    rsvpForm.querySelectorAll('input[name="attendance"]').forEach((r) => {
      r.addEventListener('change', syncAttendanceToggle);
    });

    function renderRsvpPass(data) {
      document.getElementById('pass-name').textContent = data.name;
      document.getElementById('pass-code').textContent = data.code;

      const statusEl = document.getElementById('pass-status');
      const listEl = document.getElementById('pass-details-list');
      const dlBtn = document.getElementById('pass-download-ics-btn');

      if (data.attendance === 'yes') {
        statusEl.className = 'ticket-status-tag';
        statusEl.innerHTML = '<span>&#10022; Joyfully Confirmed</span>';
        listEl.style.display = 'grid';
        dlBtn.style.display = '';

        document.getElementById('pass-guests').textContent = `${data.guests} ${data.guests === 1 ? 'Guest' : 'Guests'}`;
        document.getElementById('pass-meal').textContent = data.meal;
        const evLabels = data.events.map((k) => EVENTS[k]?.title || k);
        document.getElementById('pass-events').textContent = evLabels.length ? evLabels.join(' · ') : 'None selected';

        const songWrap = document.getElementById('pass-song-wrap');
        if (data.song) {
          songWrap.style.display = '';
          document.getElementById('pass-song').textContent = data.song;
        } else {
          songWrap.style.display = 'none';
        }

        const notesWrap = document.getElementById('pass-notes-wrap');
        if (data.allergies) {
          notesWrap.style.display = '';
          document.getElementById('pass-notes').textContent = data.allergies;
        } else {
          notesWrap.style.display = 'none';
        }
      } else {
        statusEl.className = 'ticket-status-tag ticket-status-tag--decline';
        statusEl.innerHTML = '<span>Sending Warmest Blessings</span>';
        listEl.style.display = 'none';
        dlBtn.style.display = 'none';
      }

      rsvpForm.style.display = 'none';
      rsvpPass.classList.add('active');
    }

    function loadRsvp() {
      try {
        const raw = localStorage.getItem(RSVP_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (!data || !data.name) return;
        savedRsvp = data;
        renderRsvpPass(data);
      } catch (_) { /* ignore storage errors */ }
    }

    rsvpForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameInput = document.getElementById('rsvp-name');
      const emailInput = document.getElementById('rsvp-email');
      const errName = document.getElementById('err-rsvp-name');
      const errEmail = document.getElementById('err-rsvp-email');

      const name = nameInput.value.trim();
      const email = emailInput.value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      let valid = true;
      errName.textContent = '';
      errEmail.textContent = '';
      nameInput.classList.remove('is-error');
      emailInput.classList.remove('is-error');

      if (!name) {
        errName.textContent = 'Please share your full name.';
        nameInput.classList.add('is-error');
        valid = false;
      }
      if (!email || !emailRegex.test(email)) {
        errEmail.textContent = 'Please enter a valid email address.';
        emailInput.classList.add('is-error');
        valid = false;
      }
      if (!valid) return;

      const attendance = rsvpForm.querySelector('input[name="attendance"]:checked').value;
      const selectedEvents = Array.from(rsvpForm.querySelectorAll('input[name="events"]:checked')).map((c) => c.value);
      const codeNum = savedRsvp?.code || `AR-2027-${Math.floor(1000 + Math.random() * 9000)}`;

      const payload = {
        name,
        email,
        attendance,
        guests: guestCount,
        meal: document.getElementById('rsvp-meal').value,
        events: attendance === 'yes' ? selectedEvents : [],
        allergies: document.getElementById('rsvp-allergies').value.trim(),
        song: document.getElementById('rsvp-song').value.trim(),
        code: codeNum,
        updatedAt: new Date().toISOString()
      };

      savedRsvp = payload;
      try {
        localStorage.setItem(RSVP_KEY, JSON.stringify(payload));
      } catch (_) { /* ignore */ }

      syncRsvpToAdminList(payload);
      logVisitEvent(
        'rsvp_submitted',
        attendance === 'yes'
          ? `Confirmed ${guestCount} guest(s) · ${payload.meal}${payload.allergies ? ' · Has notes' : ''}`
          : 'Regretfully declined with blessings',
        name
      );

      renderRsvpPass(payload);
      showToast(attendance === 'yes' ? 'RSVP confirmed — see you in Udaipur!' : 'Thank you for letting us know');
    });

    document.getElementById('pass-edit-btn').addEventListener('click', () => {
      if (savedRsvp) {
        document.getElementById('rsvp-name').value = savedRsvp.name || '';
        document.getElementById('rsvp-email').value = savedRsvp.email || '';
        const radio = rsvpForm.querySelector(`input[name="attendance"][value="${savedRsvp.attendance}"]`);
        if (radio) radio.checked = true;
        syncAttendanceToggle();
        guestCount = savedRsvp.guests || 2;
        syncGuestStepper();
        document.getElementById('rsvp-meal').value = savedRsvp.meal || 'Vegetarian';
        document.getElementById('rsvp-allergies').value = savedRsvp.allergies || '';
        document.getElementById('rsvp-song').value = savedRsvp.song || '';
        rsvpForm.querySelectorAll('input[name="events"]').forEach((cb) => {
          cb.checked = (savedRsvp.events || []).includes(cb.value);
        });
      }
      rsvpPass.classList.remove('active');
      rsvpForm.style.display = '';
    });

    document.getElementById('pass-download-ics-btn').addEventListener('click', () => {
      if (savedRsvp && savedRsvp.events?.length) {
        downloadICS(savedRsvp.events, 'ananya-rohan-wedding-weekend.ics');
      } else {
        downloadICS(Object.keys(EVENTS), 'ananya-rohan-wedding-weekend.ics');
      }
    });

    document.getElementById('pass-print-btn').addEventListener('click', () => {
      window.print();
    });

    loadRsvp();

    /* ----------------------------------------------------------
       10. Guestbook Wishes Wall (localStorage persistence)
       ---------------------------------------------------------- */
    const GB_KEY = 'ar_wedding_guestbook_v1';
    const wishesGrid = document.getElementById('wishes-grid');
    const gbForm = document.getElementById('guestbook-form');

    function getWishes() {
      try {
        const raw = localStorage.getItem(GB_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length) return parsed;
        }
      } catch (_) { /* ignore */ }
      return SEED_WISHES.slice();
    }

    function renderWishes(list) {
      wishesGrid.innerHTML = '';
      list.forEach((w) => {
        const card = document.createElement('article');
        card.className = 'wish-card';

        const q = document.createElement('p');
        q.className = 'wish-quote';
        q.textContent = `“${w.msg}”`;

        const author = document.createElement('div');
        author.className = 'wish-author';

        const nm = document.createElement('strong');
        nm.textContent = w.name;

        const rl = document.createElement('span');
        rl.textContent = w.rel || 'Honoured Guest';

        author.appendChild(nm);
        author.appendChild(rl);
        card.appendChild(q);
        card.appendChild(author);
        wishesGrid.appendChild(card);
      });
    }

    let wishesList = getWishes();
    renderWishes(wishesList);

    if (API_ENABLED) {
      apiRequest('/api/wishes').then((res) => {
        if (res.ok && Array.isArray(res.data) && res.data.length) {
          wishesList = res.data;
          try { localStorage.setItem(GB_KEY, JSON.stringify(wishesList)); } catch (_) { /* ignore */ }
          renderWishes(wishesList);
        }
      });
    }

    gbForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nameEl = document.getElementById('gb-name');
      const relEl = document.getElementById('gb-rel');
      const msgEl = document.getElementById('gb-msg');
      const errN = document.getElementById('err-gb-name');
      const errM = document.getElementById('err-gb-msg');

      errN.textContent = '';
      errM.textContent = '';
      nameEl.classList.remove('is-error');
      msgEl.classList.remove('is-error');

      const name = nameEl.value.trim();
      const msg = msgEl.value.trim();
      let ok = true;

      if (!name) {
        errN.textContent = 'Please add your name.';
        nameEl.classList.add('is-error');
        ok = false;
      }
      if (!msg) {
        errM.textContent = 'Please write a short blessing or note.';
        msgEl.classList.add('is-error');
        ok = false;
      }
      if (!ok) return;

      const newWish = {
        id: 'w-' + Date.now(),
        name,
        rel: relEl.value.trim() || 'Dear Friend',
        msg
      };
      wishesList.unshift(newWish);
      try {
        localStorage.setItem(GB_KEY, JSON.stringify(wishesList));
      } catch (_) { /* ignore */ }
      if (API_ENABLED) {
        apiRequest('/api/wishes', {
          method: 'POST',
          body: JSON.stringify(newWish)
        });
      }

      renderWishes(wishesList);
      logVisitEvent('wish_posted', `Posted a guestbook wish (${newWish.rel})`, name);
      gbForm.reset();
      showToast('Your blessing has been added to the wall');
    });

    /* ----------------------------------------------------------
       11. Modals (Directions & Gift Registry)
       ---------------------------------------------------------- */
    let activeModal = null;
    let modalLastFocus = null;

    function openModal(id, triggerEl) {
      const el = document.getElementById(id);
      if (!el) return;
      activeModal = el;
      modalLastFocus = triggerEl || document.activeElement;
      el.classList.add('open');
      el.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      const closeBtn = el.querySelector('.modal-close');
      if (closeBtn) closeBtn.focus();
    }

    function closeModal(el) {
      if (!el) return;
      el.classList.remove('open');
      el.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
      activeModal = null;
      if (modalLastFocus) modalLastFocus.focus();
    }

    document.getElementById('open-directions-btn').addEventListener('click', (e) => {
      logVisitEvent('directions_viewed', 'Opened stylized venue directions map');
      openModal('directions-modal', e.currentTarget);
    });

    document.querySelectorAll('[data-registry]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const item = REGISTRY_ITEMS[btn.dataset.registry];
        if (!item) return;
        document.getElementById('reg-modal-eyebrow').textContent = item.eyebrow;
        document.getElementById('reg-modal-title').textContent = item.title;
        document.getElementById('reg-modal-desc').textContent = item.desc;

        const container = document.getElementById('reg-modal-details');
        container.innerHTML = '';
        item.fields.forEach((f) => {
          const box = document.createElement('div');
          box.className = 'copy-box';
          const info = document.createElement('div');
          info.className = 'copy-box-info';
          const sm = document.createElement('small');
          sm.textContent = f.label;
          const sp = document.createElement('span');
          sp.textContent = f.value;
          info.appendChild(sm);
          info.appendChild(sp);

          const cp = document.createElement('button');
          cp.type = 'button';
          cp.className = 'btn btn-outline btn-sm';
          cp.textContent = 'Copy';
          cp.setAttribute('data-copy-text', f.value);
          cp.setAttribute('data-copy-label', `${f.label} copied`);

          box.appendChild(info);
          box.appendChild(cp);
          container.appendChild(box);
        });

        openModal('registry-modal', e.currentTarget);
        logVisitEvent('registry_viewed', `Viewed "${item.title}" wishing well details`);
      });
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModal(document.getElementById(btn.dataset.closeModal));
      });
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    // Global keyboard navigation (Esc, Arrow keys for lightbox)
    document.addEventListener('keydown', (e) => {
      if (lightbox.classList.contains('open')) {
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') stepLightbox(-1);
        if (e.key === 'ArrowRight') stepLightbox(1);
        return;
      }
      if (e.key === 'Escape') {
        if (activeModal) closeModal(activeModal);
        else if (drawer.classList.contains('open')) setDrawer(false);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
