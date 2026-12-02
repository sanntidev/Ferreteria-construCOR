(function () {
  'use strict';

  const WHATSAPP_NUMBER = '5493856880222';
  const TIMEZONE = 'America/Argentina/Buenos_Aires';

  // DOM Elements
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const form = document.getElementById('whatsapp-order-form');
  const materialsInput = document.getElementById('materials-list');
  const materialsError = document.getElementById('materials-error');
  const addressGroup = document.getElementById('address-group');
  const addressInput = document.getElementById('delivery-address');
  const previewText = document.getElementById('message-preview-text');
  const clearMaterialsBtn = document.getElementById('clear-materials-btn');
  const copyMessageBtn = document.getElementById('copy-message-btn');
  const currentYearEl = document.getElementById('current-year');

  // Set current year in footer
  if (currentYearEl) {
    currentYearEl.textContent = String(new Date().getFullYear());
  }

  // =========================================================================
  // Mobile Navigation Drawer
  // =========================================================================
  function setMenuOpen(isOpen) {
    if (!menuToggle || !mobileDrawer) return;
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');
    mobileDrawer.hidden = !isOpen;
  }

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true';
      setMenuOpen(!isExpanded);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setMenuOpen(false));
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });
  }

  // =========================================================================
  // Store Open/Closed Status (Santiago del Estero, UTC-3)
  // =========================================================================
  function getArgentinaTimeParts() {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: TIMEZONE,
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      const parts = formatter.formatToParts(new Date());
      const map = {};
      parts.forEach((p) => {
        map[p.type] = p.value;
      });
      const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
      const minute = Number(map.minute);
      return {
        day: weekdayMap[map.weekday],
        minutesOfDay: hour * 60 + minute
      };
    } catch {
      const now = new Date();
      return {
        day: now.getDay(),
        minutesOfDay: now.getHours() * 60 + now.getMinutes()
      };
    }
  }

  function evaluateStoreStatus() {
    const { day, minutesOfDay } = getArgentinaTimeParts();

    // Domingo cerrado
    if (day === 0) {
      return { isOpen: false, label: 'Cerrado hoy · Abre lunes 8:00 hs' };
    }

    // Sábado: 8:30 (510) a 13:00 (780)
    if (day === 6) {
      if (minutesOfDay >= 510 && minutesOfDay < 780) {
        return { isOpen: true, label: 'Abierto ahora · Hasta las 13:00 hs' };
      }
      if (minutesOfDay < 510) {
        return { isOpen: false, label: 'Cerrado ahora · Abre hoy 8:30 hs' };
      }
      return { isOpen: false, label: 'Cerrado · Abre lunes 8:00 hs' };
    }

    // Lunes a Viernes: 8:00-12:00 (480-720) y 16:30-20:30 (990-1230)
    if (minutesOfDay >= 480 && minutesOfDay < 720) {
      return { isOpen: true, label: 'Abierto ahora · Hasta las 12:00 hs' };
    }
    if (minutesOfDay >= 990 && minutesOfDay < 1230) {
      return { isOpen: true, label: 'Abierto ahora · Hasta las 20:30 hs' };
    }
    if (minutesOfDay < 480) {
      return { isOpen: false, label: 'Cerrado ahora · Abre hoy 8:00 hs' };
    }
    if (minutesOfDay >= 720 && minutesOfDay < 990) {
      return { isOpen: false, label: 'Cerrado mediodía · Abre 16:30 hs' };
    }

    const nextDayLabel = day === 5 ? 'Abre sábado 8:30 hs' : 'Abre mañana 8:00 hs';
    return { isOpen: false, label: `Cerrado ahora · ${nextDayLabel}` };
  }

  function renderStoreStatus() {
    const status = evaluateStoreStatus();
    const topPill = document.getElementById('store-status-pill');
    const topText = document.getElementById('store-status-text');
    const locationBadge = document.getElementById('location-status-badge');

    if (topPill && topText) {
      topPill.classList.toggle('is-closed', !status.isOpen);
      topText.textContent = status.label;
    }

    if (locationBadge) {
      locationBadge.classList.toggle('is-open', status.isOpen);
      locationBadge.classList.toggle('is-closed', !status.isOpen);
      locationBadge.textContent = status.label;
    }
  }

  renderStoreStatus();
  setInterval(renderStoreStatus, 60000);

  // =========================================================================
  // WhatsApp Order / Quote Builder
  // =========================================================================
  function getSelectedRadioValue(name) {
    const checked = form ? form.querySelector(`input[name="${name}"]:checked`) : null;
    return checked ? checked.value : '';
  }

  function toggleAddressField() {
    if (!addressGroup) return;
    const mode = getSelectedRadioValue('deliveryMode');
    const isDelivery = mode === 'Entrega a domicilio u obra';
    addressGroup.hidden = !isDelivery;
  }

  function buildWhatsAppMessage() {
    const clientType = getSelectedRadioValue('clientType') || 'Particular';
    const deliveryMode = getSelectedRadioValue('deliveryMode') || 'Retiro por el local (Av. Aguirre Sur 2346)';
    const rawMaterials = materialsInput ? materialsInput.value.trim() : '';
    const address = addressInput ? addressInput.value.trim() : '';

    const materialsText = rawMaterials || '(Escribí aquí los materiales que necesitás)';
    const lines = [
      'Hola *ConstruCOR*, quiero consultar stock / pedir presupuesto:',
      '',
      `*Tipo de cliente:* ${clientType}`,
      `*Modalidad:* ${deliveryMode}`
    ];

    if (deliveryMode === 'Entrega a domicilio u obra' && address) {
      lines.push(`*Dirección de entrega:* ${address}`);
    }

    lines.push('', '*Detalle de materiales / consulta:*', materialsText);
    return lines.join('\n');
  }

  function updatePreview() {
    if (!previewText) return;
    previewText.textContent = buildWhatsAppMessage();
  }

  function clearValidationError() {
    if (materialsInput) materialsInput.classList.remove('is-invalid');
    if (materialsError) materialsError.hidden = true;
  }

  function appendToMaterials(snippet) {
    if (!materialsInput) return;
    const current = materialsInput.value.trim();
    if (!current) {
      materialsInput.value = `- ${snippet}`;
    } else if (!current.toLowerCase().includes(snippet.toLowerCase())) {
      materialsInput.value = `${current}\n- ${snippet}`;
    }
    clearValidationError();
    updatePreview();
  }

  if (form) {
    form.addEventListener('change', () => {
      toggleAddressField();
      updatePreview();
    });

    if (materialsInput) {
      materialsInput.addEventListener('input', () => {
        if (materialsInput.value.trim()) {
          clearValidationError();
        }
        updatePreview();
      });
    }

    if (addressInput) {
      addressInput.addEventListener('input', updatePreview);
    }

    if (clearMaterialsBtn && materialsInput) {
      clearMaterialsBtn.addEventListener('click', () => {
        materialsInput.value = '';
        clearValidationError();
        updatePreview();
        materialsInput.focus();
      });
    }

    if (copyMessageBtn) {
      copyMessageBtn.addEventListener('click', async () => {
        const text = buildWhatsAppMessage();
        try {
          await navigator.clipboard.writeText(text);
          const original = copyMessageBtn.textContent;
          copyMessageBtn.textContent = '¡Texto copiado!';
          setTimeout(() => {
            copyMessageBtn.textContent = original;
          }, 2000);
        } catch {
          // Clipboard fallback unavailable
        }
      });
    }

    // Quick-add item chips
    document.querySelectorAll('.chip-btn[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.getAttribute('data-add');
        if (item) {
          appendToMaterials(item);
          if (materialsInput) {
            materialsInput.focus();
            materialsInput.setSelectionRange(materialsInput.value.length, materialsInput.value.length);
          }
        }
      });
    });

    // Rubro cards -> pre-fill builder & scroll when clicking anywhere on card or button
    document.querySelectorAll('.rubro-card[data-rubro]').forEach((card) => {
      card.addEventListener('click', () => {
        const rubro = card.getAttribute('data-rubro');
        if (rubro) {
          appendToMaterials(`Consulta sobre ${rubro}: `);
        }
        const section = document.getElementById('presupuesto');
        if (section) {
          section.scrollIntoView({ behavior: 'smooth' });
        }
        if (materialsInput) {
          setTimeout(() => {
            materialsInput.focus();
            materialsInput.setSelectionRange(materialsInput.value.length, materialsInput.value.length);
          }, 300);
        }
      });
    });

    // Submit -> open WhatsApp
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!materialsInput || !materialsInput.value.trim()) {
        if (materialsInput) {
          materialsInput.classList.add('is-invalid');
          materialsInput.focus();
        }
        if (materialsError) materialsError.hidden = false;
        return;
      }

      clearValidationError();
      const message = buildWhatsAppMessage();
      const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    });

    toggleAddressField();
    updatePreview();
  }
})();
