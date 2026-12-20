/* ============================================================
   Utilities — Toast Notifications, Clipboard, .ICS & DB Sync
   ============================================================ */
(function (global) {
  'use strict';

  const API_ENABLED = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  function showToast(message) {
    const toastRegion = document.getElementById('toast-region');
    if (!toastRegion) return;

    // Cap visible toasts to 2 so rapid actions never clutter modals
    const existing = toastRegion.querySelectorAll('.toast');
    if (existing.length >= 2) {
      existing[0].remove();
    }

    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    toastRegion.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 320);
    }, 2600);
  }

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_) {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  async function copyText(text, label) {
    // On file:// Chrome reports isSecureContext === true but rejects clipboard.writeText,
    // so always fall back to textarea + execCommand('copy') before showing an error.
    let copied = false;
    if (navigator.clipboard && window.isSecureContext && window.location.protocol !== 'file:') {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch (_) {
        copied = false;
      }
    }
    if (!copied) {
      copied = legacyCopy(text);
    }
    showToast(copied ? (label || 'Copied to clipboard') : 'Copy failed — please select manually');
  }

  async function apiRequest(path, options) {
    if (!API_ENABLED) return { ok: false, data: null };
    try {
      const res = await fetch(path, {
        credentials: 'same-origin',
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(options && options.headers ? options.headers : {})
        }
      });
      let data = null;
      try { data = await res.json(); } catch (_) { data = null; }
      return { ok: res.ok, status: res.status, data };
    } catch (_) {
      return { ok: false, status: 0, data: null };
    }
  }

  function logVisit(entry) {
    try {
      const storageKeys = global.WeddingData?.STORAGE_KEYS;
      if (storageKeys?.visits) {
        const raw = localStorage.getItem(storageKeys.visits);
        const list = raw ? JSON.parse(raw) : [];
        list.unshift(entry);
        localStorage.setItem(storageKeys.visits, JSON.stringify(list.slice(0, 150)));
      }
    } catch (_) { /* ignore */ }
    if (API_ENABLED) {
      apiRequest('/api/visits', {
        method: 'POST',
        body: JSON.stringify(entry)
      });
    }
  }

  function escapeICS(str) {
    return String(str)
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function formatStamp() {
    return new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  function downloadICS(eventKeys, filename) {
    const { EVENTS } = global.WeddingData || {};
    if (!EVENTS) return;

    const stamp = formatStamp();
    const vevents = eventKeys
      .filter((k) => EVENTS[k])
      .map((k) => {
        const ev = EVENTS[k];
        return [
          'BEGIN:VEVENT',
          `UID:${k}-ananya-rohan-2027@ananyaandrohan.wedding`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${ev.start}`,
          `DTEND:${ev.end}`,
          `SUMMARY:${escapeICS(ev.title)}`,
          `LOCATION:${escapeICS(ev.location)}`,
          `DESCRIPTION:${escapeICS(ev.description)}`,
          'END:VEVENT'
        ].join('\r\n');
      });

    if (!vevents.length) {
      showToast('Select at least one event first');
      return;
    }

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Ananya & Rohan Wedding//Udaipur 2027//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      ...vevents,
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    let guestName = 'Guest Visitor';
    try {
      const single = localStorage.getItem(global.WeddingData?.STORAGE_KEYS?.rsvpSingle || '');
      if (single) {
        const parsed = JSON.parse(single);
        if (parsed?.name) guestName = parsed.name;
      }
    } catch (_) { /* ignore */ }

    logVisit({
      id: 'v-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      action: 'ics_downloaded',
      detail: `Saved calendar file: ${filename}`,
      guestName,
      timestamp: new Date().toISOString()
    });
    showToast(`Saved ${filename}`);
  }

  function bindGlobalActions() {
    document.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('[data-copy-text]');
      if (copyBtn) {
        copyText(copyBtn.dataset.copyText, copyBtn.dataset.copyLabel);
        return;
      }
      const icsBtn = e.target.closest('[data-ics-event]');
      if (icsBtn) {
        const key = icsBtn.dataset.icsEvent;
        downloadICS([key], `ananya-rohan-${key}.ics`);
      }
    });
  }

  global.WeddingUtils = {
    API_ENABLED,
    apiRequest,
    logVisit,
    showToast,
    copyText,
    downloadICS,
    bindGlobalActions
  };
})(window);
