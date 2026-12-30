/* ==========================================================================
   PORTAFOLIO INTERACTIVO - LUIS MANUEL GARCÍA RIVERO
   JavaScript Engine (Theme, Navigation, Filters, Modals, Safe Micro-Motion)
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  // ----------------------------------------------------
  // 1. Dark / Light Theme Controller
  // ----------------------------------------------------
  const themeToggleBtn = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const htmlDoc = document.documentElement;
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');

  function setTheme(theme) {
    htmlDoc.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Ignore storage errors in restricted browsing contexts
    }
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', theme === 'dark' ? '#060b16' : '#f8fafc');
    }
    if (themeIcon) {
      themeIcon.className = theme === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    }
    if (themeToggleBtn) {
      themeToggleBtn.title = theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro';
      themeToggleBtn.setAttribute('aria-pressed', String(theme === 'light'));
    }
  }

  let savedTheme = 'dark';
  try {
    savedTheme = localStorage.getItem('theme') || 'dark';
  } catch {
    savedTheme = 'dark';
  }
  setTheme(savedTheme);

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const currentTheme = htmlDoc.getAttribute('data-theme');
      setTheme(currentTheme === 'dark' ? 'light' : 'dark');
    });
  }

  // ----------------------------------------------------
  // 2. Mobile Menu Navigation Toggle (<= 900px)
  // ----------------------------------------------------
  const mobileToggle = document.getElementById('mobile-toggle');
  const navMenu = document.getElementById('nav-menu');
  const navBrand = document.querySelector('.nav-brand');
  const mobileMenuBackdrop = document.getElementById('mobile-menu-backdrop');

  function setMobileMenuOpen(isOpen) {
    if (!mobileToggle || !navMenu) return;
    navMenu.classList.toggle('active', isOpen);
    if (mobileMenuBackdrop) mobileMenuBackdrop.classList.toggle('active', isOpen);
    mobileToggle.setAttribute('aria-expanded', String(isOpen));
    mobileToggle.setAttribute('aria-label', isOpen ? 'Cerrar menú' : 'Abrir menú');
    const icon = mobileToggle.querySelector('i');
    if (icon) icon.className = isOpen ? 'fa-solid fa-xmark' : 'fa-solid fa-bars';
  }

  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener('click', () => {
      setMobileMenuOpen(!navMenu.classList.contains('active'));
    });

    if (mobileMenuBackdrop) {
      mobileMenuBackdrop.addEventListener('click', () => setMobileMenuOpen(false));
    }

    // Close mobile menu when selecting any nav link or brand logo
    navMenu.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', () => setMobileMenuOpen(false));
    });

    if (navBrand) {
      navBrand.addEventListener('click', () => setMobileMenuOpen(false));
    }

    window.addEventListener('hashchange', () => setMobileMenuOpen(false));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && navMenu.classList.contains('active')) {
        setMobileMenuOpen(false);
        mobileToggle.focus();
      }
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 900 && navMenu.classList.contains('active')) {
        setMobileMenuOpen(false);
      }
    });
  }

  // ----------------------------------------------------
  // 3. Stats Counter Enhancement (KPIs count up smoothly on view)
  // ----------------------------------------------------
  const statNumbers = document.querySelectorAll('.stat-number');
  const heroStats = document.querySelector('.hero-stats');
  let countersAnimated = false;

  function animateCounters() {
    if (countersAnimated || prefersReducedMotion()) return;
    countersAnimated = true;

    statNumbers.forEach(stat => {
      const target = parseInt(stat.getAttribute('data-target') || '0', 10);
      const suffix = stat.getAttribute('data-suffix') ?? (stat.textContent.includes('%') ? '%' : '+');
      const duration = 950;
      const startTime = performance.now();

      function tick(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
        const currentValue = Math.round(eased * target);
        stat.textContent = `${currentValue}${suffix}`;
        if (progress < 1) {
          window.requestAnimationFrame(tick);
        } else {
          stat.textContent = `${target}${suffix}`;
        }
      }

      window.requestAnimationFrame(tick);
    });
  }

  if (heroStats && !prefersReducedMotion()) {
    const statsRect = heroStats.getBoundingClientRect();
    if (statsRect.top < window.innerHeight * 0.95 && statsRect.bottom > 0) {
      animateCounters();
    } else if ('IntersectionObserver' in window) {
      const counterObserver = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting) {
          animateCounters();
          counterObserver.disconnect();
        }
      }, { threshold: 0.2 });
      counterObserver.observe(heroStats);
    }
  }

  // ----------------------------------------------------
  // 4. Timeline Tab Switcher & Progressive Data Bus
  // ----------------------------------------------------
  const tabBtns = document.querySelectorAll('.timeline-controls .tab-btn');
  const workContent = document.getElementById('timeline-work-content');
  const unitecContent = document.getElementById('timeline-unitec-content');
  const navbar = document.querySelector('.navbar');
  const scrollProgressBar = document.getElementById('scroll-progress-bar');
  const sections = document.querySelectorAll('main section[id]');
  const navLinks = document.querySelectorAll('.nav-link');
  const backToTopBtn = document.getElementById('back-to-top');

  // Cached layout geometry to avoid layout thrashing during scroll
  const layoutMetrics = {
    maxScroll: 0,
    viewportHeight: window.innerHeight || 0,
    sectionOffsets: [],
    timeline: null
  };

  const scrollState = {
    progress: -1,
    scrolled: null,
    backToTop: null,
    activeSection: null,
    busProgress: -1
  };

  let activeSpotCard = null;
  let activeSpotRect = null;

  function refreshLayoutMetrics() {
    const scrollY = window.scrollY;
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - viewportHeight);

    const sectionOffsets = [];
    sections.forEach(section => {
      sectionOffsets.push({
        id: section.getAttribute('id') || '',
        top: section.offsetTop
      });
    });

    let timeline = null;
    const activeTimeline = document.querySelector('.timeline-wrapper:not([hidden])');
    if (activeTimeline) {
      const rect = activeTimeline.getBoundingClientRect();
      const progressLine = activeTimeline.querySelector('.timeline-progress-line');
      const nodes = Array.from(activeTimeline.querySelectorAll('.timeline-node')).map(el => {
        const nodeRect = el.getBoundingClientRect();
        return {
          el,
          centerY: nodeRect.top + scrollY + nodeRect.height / 2,
          active: el.classList.contains('is-active')
        };
      });
      timeline = {
        progressLine,
        top: rect.top + scrollY,
        height: rect.height,
        nodes
      };
    }

    layoutMetrics.viewportHeight = viewportHeight;
    layoutMetrics.maxScroll = maxScroll;
    layoutMetrics.sectionOffsets = sectionOffsets;
    layoutMetrics.timeline = timeline;

    // Force bus refresh on geometry change (tab switch, filter change, resize)
    scrollState.busProgress = -1;
    activeSpotCard = null;
    activeSpotRect = null;
  }

  function updateTimelineBusProgress(scrollY) {
    const timeline = layoutMetrics.timeline;
    if (!timeline) return;

    if (prefersReducedMotion()) {
      if (timeline.progressLine && scrollState.busProgress !== 1) {
        timeline.progressLine.style.setProperty('--bus-progress', '1');
        scrollState.busProgress = 1;
      }
      timeline.nodes.forEach(node => {
        if (!node.active) {
          node.el.classList.add('is-active');
          node.active = true;
        }
      });
      return;
    }

    const triggerY = scrollY + layoutMetrics.viewportHeight * 0.72;
    const rawProgress = timeline.height > 0 ? (triggerY - timeline.top) / timeline.height : 0;
    const clampedProgress = Math.min(Math.max(rawProgress, 0), 1);
    const roundedProgress = Number(clampedProgress.toFixed(3));

    if (timeline.progressLine && roundedProgress !== scrollState.busProgress) {
      timeline.progressLine.style.setProperty('--bus-progress', clampedProgress.toFixed(4));
      scrollState.busProgress = roundedProgress;
    }

    timeline.nodes.forEach(node => {
      const shouldBeActive = node.centerY <= triggerY;
      if (shouldBeActive !== node.active) {
        node.el.classList.toggle('is-active', shouldBeActive);
        node.active = shouldBeActive;
      }
    });
  }

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');

      const target = btn.getAttribute('data-target');
      if (workContent && unitecContent) {
        const showWork = target === 'work';
        workContent.hidden = !showWork;
        unitecContent.hidden = showWork;

        const activePanel = showWork ? workContent : unitecContent;
        activePanel.classList.remove('is-switching');
        if (!prefersReducedMotion()) {
          void activePanel.offsetWidth;
          activePanel.classList.add('is-switching');
        }
        refreshLayoutMetrics();
        runScrollSync();
      }
    });
  });

  // Helper for fast, smooth card filter transitions with micro-stagger
  function animateCardFilter(cards, attrName, filterValue) {
    let visibleIdx = 0;
    cards.forEach(card => {
      const val = card.getAttribute(attrName);
      const isMatch = filterValue === 'all' || val === filterValue;

      if (isMatch) {
        const delayMs = prefersReducedMotion() ? 0 : Math.min(visibleIdx * 28, 140);
        visibleIdx += 1;
        card.style.animationDelay = `${delayMs}ms`;
        card.classList.remove('filter-hidden', 'filter-visible');
        if (!prefersReducedMotion()) {
          void card.offsetWidth; // Restart CSS animation cleanly
          card.classList.add('filter-visible');
        }
      } else {
        card.style.animationDelay = '0ms';
        card.classList.remove('filter-visible');
        card.classList.add('filter-hidden');
      }
    });

    // Recompute scroll height & timeline offsets after cards hide/show
    window.requestAnimationFrame(() => {
      refreshLayoutMetrics();
      runScrollSync();
    });
  }

  // ----------------------------------------------------
  // 5. Skills & Tools Category Filter
  // ----------------------------------------------------
  const filterBtns = document.querySelectorAll('.skills-filter .filter-btn');
  const toolCards = document.querySelectorAll('.tools-grid .tool-card');

  filterBtns.forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      animateCardFilter(toolCards, 'data-category', btn.getAttribute('data-filter'));
    });
  });

  // ----------------------------------------------------
  // 5b. Courses Institution Filter
  // ----------------------------------------------------
  const courseFilterBtns = document.querySelectorAll('.courses-filter .filter-btn');
  const courseCards = document.querySelectorAll('.courses-grid .course-card');

  courseFilterBtns.forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
    btn.addEventListener('click', () => {
      courseFilterBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      animateCardFilter(courseCards, 'data-institution', btn.getAttribute('data-filter'));
    });
  });

  // ----------------------------------------------------
  // 5c. Projects Category Filter
  // ----------------------------------------------------
  const projectFilterBtns = document.querySelectorAll('.projects-filter .filter-btn');
  const projectCatalogCards = document.querySelectorAll('.projects-catalog-grid .project-catalog-card');

  projectFilterBtns.forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('active')));
    btn.addEventListener('click', () => {
      projectFilterBtns.forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      animateCardFilter(projectCatalogCards, 'data-project-category', btn.getAttribute('data-filter'));
    });
  });

  // ----------------------------------------------------
  // 6. Modal Body Scroll Lock & Focus Trap Helpers
  // ----------------------------------------------------
  let lastFocusedElement = null;

  function getActiveModal() {
    return document.querySelector('.modal-overlay.active');
  }

  function syncBodyScrollLock() {
    const anyModalOpen = Boolean(getActiveModal());
    document.documentElement.style.overflow = anyModalOpen ? 'hidden' : '';
    document.body.style.overflow = anyModalOpen ? 'hidden' : '';
  }

  function getFocusableElements(container) {
    return Array.from(
      container.querySelectorAll(
        'a[href]:not([hidden]), button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), textarea:not([disabled]):not([hidden]), select:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"]):not([hidden])'
      )
    ).filter(el => el.offsetParent !== null);
  }

  function restoreLastFocus() {
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
    lastFocusedElement = null;
  }

  // ----------------------------------------------------
  // 6a. SISPRO Modal System
  // ----------------------------------------------------
  const sisproModal = document.getElementById('sispro-modal');
  const openSisproBtn = document.getElementById('open-sispro-btn');
  const openSisproModalBtn = document.getElementById('open-sispro-modal-btn');
  const closeSisproBtn = document.getElementById('close-sispro-modal');

  function openSisproModal() {
    if (!sisproModal) return;
    lastFocusedElement = document.activeElement;
    sisproModal.classList.add('active');
    syncBodyScrollLock();
    if (closeSisproBtn) closeSisproBtn.focus();
  }

  function closeSisproModal() {
    if (!sisproModal) return;
    sisproModal.classList.remove('active');
    syncBodyScrollLock();
    restoreLastFocus();
  }

  if (openSisproBtn) openSisproBtn.addEventListener('click', openSisproModal);
  if (openSisproModalBtn) openSisproModalBtn.addEventListener('click', openSisproModal);
  if (closeSisproBtn) closeSisproBtn.addEventListener('click', closeSisproModal);

  if (sisproModal) {
    sisproModal.addEventListener('click', (e) => {
      if (e.target === sisproModal) closeSisproModal();
    });
  }

  // ----------------------------------------------------
  // 6b. Certificate Viewer Modal System (PDF.js + Image + Fallbacks)
  // ----------------------------------------------------
  const certModal = document.getElementById('cert-modal');
  const certViewer = document.getElementById('cert-viewer');
  const certLoader = document.getElementById('cert-loader');
  const certCanvas = document.getElementById('cert-canvas');
  const certImage = document.getElementById('cert-image');
  const certIframe = document.getElementById('cert-iframe');
  const certFallback = document.getElementById('cert-fallback');
  const certFallbackTitle = document.getElementById('cert-fallback-title');
  const certModalTitle = document.getElementById('cert-modal-title');
  const certOpenLink = document.getElementById('cert-open-link');
  const certDownloadLink = document.getElementById('cert-download-link');
  const closeCertBtn = document.getElementById('close-cert-modal');
  const closeCertBtnFooter = document.getElementById('close-cert-modal-btn');
  const viewCertBtns = document.querySelectorAll('.view-cert-btn');
  const certPreviewCache = new Map();
  let activeCertAspectRatio = 1.415;
  let certRenderToken = 0;

  function setCertViewerState(state) {
    if (certViewer) certViewer.setAttribute('data-state', state);
    if (certLoader) certLoader.hidden = state !== 'loading';
    if (certCanvas) certCanvas.hidden = state !== 'canvas';
    if (certImage) certImage.hidden = state !== 'image';
    if (certIframe) certIframe.hidden = state !== 'iframe';
    if (certFallback) certFallback.hidden = state !== 'fallback';
  }

  function applyCertAspectRatio(ratio) {
    const parsed = Number(ratio);
    activeCertAspectRatio = Number.isFinite(parsed) && parsed > 0 ? parsed : 1.415;
    if (certViewer) {
      certViewer.style.setProperty('--cert-ratio', String(activeCertAspectRatio));
    }
    fitCertificateViewer();
  }

  function fitCertificateViewer() {
    if (!certViewer || !certViewer.parentElement) return;
    const modalStyles = window.getComputedStyle(certViewer.parentElement);
    const horizontalPadding = parseFloat(modalStyles.paddingLeft) + parseFloat(modalStyles.paddingRight);
    const availableWidth = Math.max(200, certViewer.parentElement.clientWidth - horizontalPadding);
    const maxHeightRatio = window.innerWidth <= 768 ? 0.56 : 0.62;
    const maxHeightPx = Math.min(window.innerHeight * maxHeightRatio, 560);
    const targetWidth = Math.min(availableWidth, maxHeightPx * activeCertAspectRatio);
    certViewer.style.width = `${Math.floor(targetWidth)}px`;
  }

  function showCertFallback(title) {
    if (certFallbackTitle) {
      certFallbackTitle.textContent = title
        ? `Vista previa no disponible para "${title}"`
        : 'Vista previa no disponible en este navegador';
    }
    setCertViewerState('fallback');
  }

  const PDFJS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  const PDFJS_WORKER_URL = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  let pdfJsLoadPromise = null;

  function ensurePdfJsLoaded() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfJsLoadPromise) return pdfJsLoadPromise;

    pdfJsLoadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = PDFJS_URL;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'no-referrer';
      script.onload = () => {
        if (window.pdfjsLib) resolve(window.pdfjsLib);
        else reject(new Error('PDF.js global not found'));
      };
      script.onerror = () => {
        pdfJsLoadPromise = null;
        reject(new Error('Failed to load PDF.js'));
      };
      document.head.appendChild(script);
    });

    return pdfJsLoadPromise;
  }

  function renderPdfWithFallback(safeUrl, title, token) {
    const isMobileLike = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;

    const cached = certPreviewCache.get(safeUrl);
    if (cached && certImage) {
      applyCertAspectRatio(cached.ratio);
      certImage.src = cached.dataUrl;
      certImage.alt = title || 'Vista previa del certificado';
      setCertViewerState('image');
      return;
    }

    const useNativeFallback = () => {
      if (token !== certRenderToken) return;
      if (isMobileLike) {
        showCertFallback(title);
      } else if (certIframe) {
        certIframe.src = `${safeUrl}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`;
        setCertViewerState('iframe');
      } else {
        showCertFallback(title);
      }
    };

    if (!certCanvas) {
      useNativeFallback();
      return;
    }

    ensurePdfJsLoaded()
      .then(pdfjsLib => {
        if (token !== certRenderToken) return null;
        pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
        return pdfjsLib.getDocument(safeUrl).promise;
      })
      .then(pdf => (pdf && token === certRenderToken ? pdf.getPage(1) : null))
      .then(page => {
        if (!page || token !== certRenderToken) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const ratio = baseViewport.width / baseViewport.height;
        applyCertAspectRatio(ratio);

        const viewerWidth = Math.max(certViewer ? certViewer.clientWidth : 640, 320);
        const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2.5);
        const renderScale = (viewerWidth / baseViewport.width) * dpr;
        const scaledViewport = page.getViewport({ scale: renderScale });

        certCanvas.width = Math.ceil(scaledViewport.width);
        certCanvas.height = Math.ceil(scaledViewport.height);
        const ctx = certCanvas.getContext('2d', { alpha: false });

        return page.render({ canvasContext: ctx, viewport: scaledViewport }).promise.then(() => {
          if (token !== certRenderToken) return;
          setCertViewerState('canvas');
          try {
            certPreviewCache.set(safeUrl, {
              dataUrl: certCanvas.toDataURL('image/png'),
              ratio
            });
          } catch {
            // Ignore canvas serialization issues if any
          }
        });
      })
      .catch(() => {
        useNativeFallback();
      });
  }

  function openCertModal(certUrl, title, aspectRatio) {
    if (!certModal || !certUrl) return;
    const token = ++certRenderToken;
    const safeUrl = encodeURI(certUrl);
    const displayTitle = title || 'Certificado Académico';

    lastFocusedElement = document.activeElement;
    if (certModalTitle) certModalTitle.textContent = displayTitle;
    if (certOpenLink) certOpenLink.href = safeUrl;
    if (certDownloadLink) certDownloadLink.href = safeUrl;
    if (certIframe) certIframe.src = 'about:blank';

    setCertViewerState('loading');
    certModal.classList.add('active');
    syncBodyScrollLock();
    applyCertAspectRatio(aspectRatio);
    if (closeCertBtn) closeCertBtn.focus();

    const isImageFile = /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(certUrl);
    if (isImageFile && certImage) {
      certImage.onload = () => {
        if (token !== certRenderToken) return;
        if (certImage.naturalWidth && certImage.naturalHeight) {
          applyCertAspectRatio(certImage.naturalWidth / certImage.naturalHeight);
        }
        setCertViewerState('image');
      };
      certImage.onerror = () => {
        if (token !== certRenderToken) return;
        showCertFallback(displayTitle);
      };
      certImage.alt = displayTitle;
      certImage.src = safeUrl;
    } else {
      renderPdfWithFallback(safeUrl, displayTitle, token);
    }
  }

  function closeCertModal() {
    if (!certModal) return;
    certRenderToken += 1;
    certModal.classList.remove('active');
    setCertViewerState('idle');
    if (certIframe) certIframe.src = 'about:blank';
    if (certImage) {
      certImage.onload = null;
      certImage.onerror = null;
      certImage.removeAttribute('src');
      certImage.alt = '';
    }
    if (certCanvas) {
      certCanvas.width = 0;
      certCanvas.height = 0;
    }
    if (certViewer) {
      certViewer.style.removeProperty('--cert-ratio');
      certViewer.style.removeProperty('width');
    }
    if (certOpenLink) certOpenLink.href = '#';
    if (certDownloadLink) certDownloadLink.href = '#';
    syncBodyScrollLock();
    restoreLastFocus();
  }

  viewCertBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openCertModal(
        btn.getAttribute('data-cert'),
        btn.getAttribute('data-title'),
        btn.getAttribute('data-aspect-ratio')
      );
    });
  });

  if (closeCertBtn) closeCertBtn.addEventListener('click', closeCertModal);
  if (closeCertBtnFooter) closeCertBtnFooter.addEventListener('click', closeCertModal);
  window.addEventListener('resize', () => {
    if (certModal && certModal.classList.contains('active')) fitCertificateViewer();
  });

  if (certModal) {
    certModal.addEventListener('click', (e) => {
      if (e.target === certModal) closeCertModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    const activeModal = getActiveModal();
    if (!activeModal) return;

    if (e.key === 'Escape') {
      if (activeModal === sisproModal) closeSisproModal();
      if (activeModal === certModal) closeCertModal();
      return;
    }

    if (e.key === 'Tab') {
      const focusables = getFocusableElements(activeModal);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // ----------------------------------------------------
  // 7. Toast Notification Utility
  // ----------------------------------------------------
  const toast = document.getElementById('toast-notification');
  const toastMsg = document.getElementById('toast-message');
  let toastTimeout;

  function showToast(message) {
    if (!toast || !toastMsg) return;
    toastMsg.textContent = message;
    toast.classList.add('active');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.remove('active');
    }, 3200);
  }

  // ----------------------------------------------------
  // 8. Robust One-Click Copy to Clipboard (Email & Phone)
  // ----------------------------------------------------
  function copyTextToClipboard(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopyText(text));
    }
    return fallbackCopyText(text);
  }

  function fallbackCopyText(text) {
    return new Promise((resolve, reject) => {
      try {
        const tempInput = document.createElement('textarea');
        tempInput.value = text;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.top = '-9999px';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(tempInput);
        if (copied) resolve();
        else reject(new Error('execCommand copy failed'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function bindCopyButton(buttonEl, valueToCopy, toastMessage) {
    if (!buttonEl) return;
    const badge = buttonEl.querySelector('.copy-action-badge');
    let resetTimer;

    buttonEl.addEventListener('click', () => {
      copyTextToClipboard(valueToCopy)
        .then(() => {
          showToast(toastMessage);
          if (badge) {
            badge.classList.add('is-copied');
            badge.innerHTML = '<i class="fa-solid fa-check"></i> <span>Copiado</span>';
            clearTimeout(resetTimer);
            resetTimer = setTimeout(() => {
              badge.classList.remove('is-copied');
              badge.innerHTML = '<i class="fa-regular fa-copy"></i> <span>Copiar</span>';
            }, 2500);
          }
        })
        .catch(() => {
          showToast(`No se pudo copiar automáticamente: ${valueToCopy}`);
        });
    });
  }

  bindCopyButton(
    document.getElementById('copy-email-btn'),
    'luismanuel1402@gmail.com',
    'Correo luismanuel1402@gmail.com copiado al portapapeles.'
  );

  bindCopyButton(
    document.getElementById('copy-phone-btn'),
    '+584244598847',
    'Teléfono (+58) 424-4598847 copiado al portapapeles.'
  );

  // ----------------------------------------------------
  // 9. Contact Form Native Direct Dispatch (FormSubmit)
  // ----------------------------------------------------
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    contactForm.addEventListener('submit', () => {
      const submitBtn = contactForm.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Enviando Correo...';
      }
    });
  }

  // ----------------------------------------------------
  // 10. PDF CV Download Notification Handlers
  // ----------------------------------------------------
  ['download-cv-btn', 'hero-download-cv-btn'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        showToast('Descargando CV completo (PDF)...');
      });
    }
  });

  // ----------------------------------------------------
  // 11. Safe Progressive Micro-Motion (NEVER hides sections or cards)
  // ----------------------------------------------------
  let suppressMotionUntil = 0;

  function suppressAnchorMotion() {
    suppressMotionUntil = Date.now() + 900;
  }

  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', suppressAnchorMotion);
  });
  window.addEventListener('hashchange', suppressAnchorMotion);

  if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
    const motionTargets = document.querySelectorAll('.glass-card, .contact-card-item');
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

    const motionObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        motionObserver.unobserve(el);

        if (Date.now() < suppressMotionUntil || prefersReducedMotion()) return;

        el.classList.add('motion-enter');
        const cleanup = () => el.classList.remove('motion-enter');
        el.addEventListener('animationend', cleanup, { once: true });
        setTimeout(cleanup, 450);
      });
    }, {
      threshold: 0.01,
      rootMargin: '40px 0px 40px 0px'
    });

    // Only observe cards initially below the fold so above-the-fold never shifts
    motionTargets.forEach(el => {
      const rect = el.getBoundingClientRect();
      if (rect.top > viewportHeight * 0.95) {
        motionObserver.observe(el);
      }
    });
  }

  // ----------------------------------------------------
  // 12. Zero-Reflow Scroll Sync & Delegated Desktop Spotlight
  // ----------------------------------------------------
  let scrollTicking = false;
  let resizeTimer = 0;

  function updateScrollProgressAndNavbar(scrollTop) {
    const maxScroll = layoutMetrics.maxScroll;
    const progress = maxScroll > 0 ? Math.min(Math.max(scrollTop / maxScroll, 0), 1) : 0;
    const rounded = Number(progress.toFixed(3));

    if (scrollProgressBar && rounded !== scrollState.progress) {
      scrollProgressBar.style.setProperty('--scroll-progress', progress.toFixed(4));
      scrollState.progress = rounded;
    }

    const isScrolled = scrollTop > 24;
    if (navbar && isScrolled !== scrollState.scrolled) {
      navbar.classList.toggle('is-scrolled', isScrolled);
      scrollState.scrolled = isScrolled;
    }
  }

  function updateBackToTopVisibility(scrollTop) {
    if (!backToTopBtn) return;
    const isPastIntro = scrollTop > 320;
    if (isPastIntro !== scrollState.backToTop) {
      backToTopBtn.classList.toggle('is-visible', isPastIntro);
      backToTopBtn.setAttribute('aria-hidden', String(!isPastIntro));
      scrollState.backToTop = isPastIntro;
    }
  }

  function updateActiveNavLink(scrollTop) {
    let current = '';
    const scrollMarker = scrollTop + 180;
    const offsets = layoutMetrics.sectionOffsets;
    for (let i = 0; i < offsets.length; i += 1) {
      if (scrollMarker >= offsets[i].top) {
        current = offsets[i].id;
      }
    }

    if (current !== scrollState.activeSection) {
      navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
      });
      scrollState.activeSection = current;
    }
  }

  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', () => {
      suppressAnchorMotion();
      if (prefersReducedMotion()) {
        window.scrollTo(0, 0);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  function runScrollSync() {
    const scrollTop = window.scrollY;
    updateScrollProgressAndNavbar(scrollTop);
    updateBackToTopVisibility(scrollTop);
    updateActiveNavLink(scrollTop);
    updateTimelineBusProgress(scrollTop);
  }

  refreshLayoutMetrics();
  runScrollSync();

  window.addEventListener('load', () => {
    refreshLayoutMetrics();
    runScrollSync();
  }, { once: true });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      refreshLayoutMetrics();
      runScrollSync();
    });
  }

  window.addEventListener('scroll', () => {
    activeSpotRect = null;
    if (!scrollTicking) {
      window.requestAnimationFrame(() => {
        runScrollSync();
        scrollTicking = false;
      });
      scrollTicking = true;
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      refreshLayoutMetrics();
      runScrollSync();
    }, 120);
  }, { passive: true });

  // Single delegated pointermove listener for desktop spotlight (zero overhead on touch)
  const mainContent = document.getElementById('main-content');
  if (mainContent && window.matchMedia('(hover: hover) and (pointer: fine)').matches && !prefersReducedMotion()) {
    let spotFrame = 0;
    let nextX = 0;
    let nextY = 0;

    mainContent.addEventListener('pointermove', (event) => {
      const card = event.target.closest('.glass-card');
      if (!card) {
        activeSpotCard = null;
        activeSpotRect = null;
        return;
      }

      if (card !== activeSpotCard || !activeSpotRect) {
        activeSpotCard = card;
        activeSpotRect = card.getBoundingClientRect();
      }

      nextX = event.clientX - activeSpotRect.left;
      nextY = event.clientY - activeSpotRect.top;
      if (!spotFrame) {
        spotFrame = window.requestAnimationFrame(() => {
          if (activeSpotCard) {
            activeSpotCard.style.setProperty('--spot-x', `${nextX}px`);
            activeSpotCard.style.setProperty('--spot-y', `${nextY}px`);
          }
          spotFrame = 0;
        });
      }
    }, { passive: true });

    mainContent.addEventListener('pointerleave', () => {
      activeSpotCard = null;
      activeSpotRect = null;
    }, { passive: true });
  }
});
