import type {
  BundledLogoAsset,
  FooterWidgetItem,
  HeaderWidgetItem,
  HeaderWidgetZone,
  PreviewColorMode,
  PreviewPage,
  WordPressThemeBlueprint,
} from '../types/theme';
import {
  resolveEffectiveFooterWidgets,
  resolveEffectiveHeaderWidgets,
  sanitizeWidgetUrl,
} from './chromeWidgets';
import {
  deriveBrandMonogram,
  escapeHtml,
  resolveBrandLogoConfig,
  resolveHeaderHeightConfig,
  resolveKadenceConfig,
  resolveRecentPostsConfig,
  resolveSeoConfig,
  sanitizeCustomCss,
} from './sanitizers';
import { buildKadencePaletteCssVars } from './kadencePalette';
import { buildGoogleFontsCssUrl, getFontFallbackStack } from './typographyPairings';
import {
  buildMegaMenuTree,
  getMegaMenuIconSvg,
  resolveEffectiveMegaMenu,
  resolveMegaMenuMobileSettings,
  sanitizeMegaMenuUrl,
  type MegaMenuTreeNode,
} from './megaMenu';

const PREVIEW_IMAGES = [
  '/src/assets/images/wp_hero_studio_1798144107641.jpg',
  '/src/assets/images/wp_card_editorial_1798144108420.jpg',
  '/src/assets/images/wp_card_workspace_1798144108807.jpg',
] as const;

const SAFE_HERO_DATA_URL_PATTERN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const SAFE_BRIDGE_TOKEN_PATTERN = /^[a-zA-Z0-9_-]{8,80}$/;

function editableAttrs(field: string, label: string, multiline = false): string {
  return `data-pf-field="${escapeHtml(field)}" data-pf-label="${escapeHtml(label)}"${multiline ? ' data-pf-multiline="true"' : ''}`;
}

function resolveNavTarget(
  label: string,
  idx: number,
): { href: string; page?: PreviewPage } {
  const lower = label.toLowerCase().trim();
  if (lower.includes('shop') || lower.includes('store') || lower.includes('product')) {
    return { href: '#shop', page: 'shop' };
  }
  if (lower.includes('course') || lower.includes('learn') || lower.includes('academy')) {
    return { href: '#courses', page: 'course' };
  }
  if (
    lower.includes('blog') ||
    lower.includes('journal') ||
    lower.includes('news') ||
    lower.includes('article') ||
    lower.includes('editorial') ||
    lower.includes('stories')
  ) {
    return { href: '#blog', page: 'blog' };
  }
  if (
    lower.includes('contact') ||
    lower.includes('inquir') ||
    lower.includes('consult') ||
    lower.includes('support')
  ) {
    return { href: '#contact-us', page: 'contact' };
  }
  if (lower === 'home' || lower.startsWith('home ')) {
    return { href: '#preview-top', page: 'home' };
  }
  if (lower.includes('work') || lower.includes('project') || idx === 0) {
    return { href: '#showcase', page: 'home' };
  }
  return { href: '#preview-top', page: 'home' };
}

function buildPreviewRuntimeScript(
  bridgeToken: string,
  slideImages: string[],
  aspectRatio: string,
): string {
  const safeTokenJson = JSON.stringify(bridgeToken);
  const safeSlidesJson = JSON.stringify(slideImages);
  const safeAspectJson = JSON.stringify(aspectRatio);

  return `<script id="pf-preview-runtime">
(function () {
  var CHANNEL = 'pressforge-preview';
  var TOKEN = ${safeTokenJson};
  var SLIDES = ${safeSlidesJson};
  var ASPECT = ${safeAspectJson};
  var slideIndex = 0;
  var cartCount = 0;
  var scrollTicking = false;

  function postToHost(type, payload) {
    try {
      window.parent.postMessage({ channel: CHANNEL, token: TOKEN, type: type, payload: payload }, '*');
    } catch (e) {}
  }

  function isEditMode() {
    return document.documentElement.getAttribute('data-pf-edit') === 'true';
  }

  function applyStylePatch(p) {
    if (!p || typeof p !== 'object') return;
    var root = document.documentElement;
    if (p.colors) {
      var c = p.colors;
      if (c.background) root.style.setProperty('--wp-bg', c.background);
      if (c.surface) root.style.setProperty('--wp-surface', c.surface);
      if (c.ink) root.style.setProperty('--wp-ink', c.ink);
      if (c.muted) root.style.setProperty('--wp-muted', c.muted);
      if (c.primary) root.style.setProperty('--wp-primary', c.primary);
      if (c.accent) root.style.setProperty('--wp-accent', c.accent);
      if (c.border) root.style.setProperty('--wp-border', c.border);
    }
    if (p.displayFontStack || p.displayFont) {
      root.style.setProperty('--wp-font-display', p.displayFontStack || ("'" + p.displayFont + "', Georgia, serif"));
    }
    if (p.bodyFontStack || p.bodyFont) {
      root.style.setProperty('--wp-font-body', p.bodyFontStack || ("'" + p.bodyFont + "', system-ui, sans-serif"));
    }
    if (typeof p.radiusPx === 'number') {
      root.style.setProperty('--wp-radius', p.radiusPx + 'px');
      root.style.setProperty('--wp-radius-sm', Math.max(2, p.radiusPx - 2) + 'px');
    }
    if (typeof p.containerMaxPx === 'number') {
      root.style.setProperty('--wp-container', p.containerMaxPx + 'px');
    }
    if (typeof p.baseSizePx === 'number') {
      root.style.setProperty('--wp-base-size', p.baseSizePx + 'px');
    }
    if (typeof p.headingWeight === 'number') {
      root.style.setProperty('--wp-heading-weight', String(p.headingWeight));
    }
    if (typeof p.headerHeightDesktopPx === 'number') {
      root.style.setProperty('--wp-header-height', p.headerHeightDesktopPx + 'px');
    }
    if (typeof p.headerHeightMobilePx === 'number') {
      root.style.setProperty('--wp-header-height-mobile', p.headerHeightMobilePx + 'px');
    }
    if (typeof p.headerShrinkHeightPx === 'number') {
      root.style.setProperty('--wp-header-shrink-height', p.headerShrinkHeightPx + 'px');
    }
    if (typeof p.headerMobileShrinkHeightPx === 'number') {
      root.style.setProperty('--wp-header-shrink-height-mobile', p.headerMobileShrinkHeightPx + 'px');
    }
    if (p.googleFontsHref) {
      var fontLink = document.getElementById('pf-google-fonts');
      if (fontLink && fontLink.getAttribute('href') !== p.googleFontsHref) {
        fontLink.setAttribute('href', p.googleFontsHref);
      }
    }
    if (typeof p.customCss === 'string') {
      var customStyle = document.getElementById('pf-live-custom-css');
      if (customStyle && customStyle.textContent !== p.customCss) {
        customStyle.textContent = p.customCss;
      }
    }
    if (p.colorMode === 'dark' || p.colorMode === 'light') {
      if (p.colorMode === 'dark') {
        root.setAttribute('data-theme', 'dark');
      } else {
        root.removeAttribute('data-theme');
      }
      var modeBtns = document.querySelectorAll('[data-pf-action="toggle-color-mode"]');
      for (var m = 0; m < modeBtns.length; m++) {
        modeBtns[m].textContent =
          p.colorMode === 'dark'
            ? modeBtns[m].getAttribute('data-label-light') || 'Light'
            : modeBtns[m].getAttribute('data-label-dark') || 'Dark';
      }
      var footerMode = document.getElementById('pf-footer-mode-label');
      if (footerMode) footerMode.textContent = p.colorMode === 'dark' ? 'Dark Mode' : 'Light Mode';
    }
  }

  function applyTextPatch(map) {
    if (!map || typeof map !== 'object') return;
    var activeEl = document.activeElement;
    var nodes = document.querySelectorAll('[data-pf-field]');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el === activeEl) continue;
      var key = el.getAttribute('data-pf-field');
      if (key && Object.prototype.hasOwnProperty.call(map, key)) {
        var nextText = String(map[key] || '');
        if (el.textContent !== nextText) {
          el.textContent = nextText;
        }
      }
    }
    if (Object.prototype.hasOwnProperty.call(map, '__brandMonogram')) {
      var monograms = document.querySelectorAll('[data-pf-monogram="true"]');
      var nextMonogram = String(map.__brandMonogram || 'S');
      for (var j = 0; j < monograms.length; j++) {
        if (monograms[j].textContent !== nextMonogram) {
          monograms[j].textContent = nextMonogram;
        }
      }
    }
  }

  var forceScrolledPreview = false;
  var lastScrollY = 0;

  function syncHeaderScrollState(scrollY) {
    var header = document.querySelector('.pf-header');
    if (!header) return;
    var mode = header.getAttribute('data-scroll-behavior') || 'none';
    if (mode === 'none') {
      header.classList.remove('is-scrolled', 'is-header-hidden');
      return;
    }
    if (forceScrolledPreview) {
      header.classList.add('is-scrolled');
      header.classList.toggle('is-header-hidden', mode === 'hide-on-scroll');
      return;
    }
    var pastThreshold = scrollY > 64;
    header.classList.toggle('is-scrolled', pastThreshold);
    if (mode === 'hide-on-scroll') {
      if (!pastThreshold) {
        header.classList.remove('is-header-hidden');
      } else if (scrollY - lastScrollY > 8) {
        header.classList.add('is-header-hidden');
      } else if (lastScrollY - scrollY > 8) {
        header.classList.remove('is-header-hidden');
      }
    } else {
      header.classList.remove('is-header-hidden');
    }
    lastScrollY = scrollY;
  }

  function applyMode(payload) {
    if (!payload) return;
    var root = document.documentElement;
    if (typeof payload.directEdit === 'boolean') {
      if (payload.directEdit) {
        root.setAttribute('data-pf-edit', 'true');
      } else {
        root.removeAttribute('data-pf-edit');
        var editing = document.querySelector('[contenteditable="true"], [contenteditable="plaintext-only"]');
        if (editing && typeof editing.blur === 'function') editing.blur();
      }
    }
    if (typeof payload.showPluginRegions === 'boolean') {
      if (payload.showPluginRegions) {
        root.setAttribute('data-pf-regions', 'true');
      } else {
        root.removeAttribute('data-pf-regions');
      }
    }
    if (typeof payload.forceScrolledPreview === 'boolean') {
      forceScrolledPreview = payload.forceScrolledPreview;
      syncHeaderScrollState(Math.round(window.scrollY || 0));
    }
    if (Object.prototype.hasOwnProperty.call(payload, 'pinnedMegaMenuId')) {
      syncPinnedMegaMenu(payload.pinnedMegaMenuId || null);
    }
  }

  var MEGA_HOVER_CLOSE_DELAY_MS = 260;
  var megaHoverTimers = {};
  var megaHoverPointerQuery = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : null;

  function getMobileBreakpointPx() {
    var bpAttr = document.body.getAttribute('data-pf-mobile-breakpoint');
    return parseInt(bpAttr, 10) || 1024;
  }

  function clearMegaHoverTimer(item) {
    if (!item) return;
    var key = item.getAttribute('data-pf-mega-item');
    if (key && megaHoverTimers[key]) {
      window.clearTimeout(megaHoverTimers[key]);
      delete megaHoverTimers[key];
    }
  }

  function clearAllMegaHoverTimers() {
    var keys = Object.keys(megaHoverTimers);
    for (var i = 0; i < keys.length; i++) {
      window.clearTimeout(megaHoverTimers[keys[i]]);
      delete megaHoverTimers[keys[i]];
    }
  }

  function closeHoverMegaMenus(exceptItem) {
    var items = document.querySelectorAll('[data-pf-mega-item].is-mega-hover');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (item === exceptItem) continue;
      clearMegaHoverTimer(item);
      item.classList.remove('is-mega-hover');
      if (!item.classList.contains('is-mega-open') && !item.classList.contains('is-mega-pinned')) {
        var btn = item.querySelector('[data-pf-action="toggle-mega-menu"]');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      }
    }
  }

  function canUseMegaHover(item) {
    if (!item || isEditMode() || isMobileMenuOpen()) return false;
    if (item.getAttribute('data-pf-mega-trigger') !== 'hover-click') return false;
    if (window.innerWidth < getMobileBreakpointPx()) return false;
    if (megaHoverPointerQuery && !megaHoverPointerQuery.matches) return false;
    return true;
  }

  function syncPinnedMegaMenu(pinnedId) {
    clearAllMegaHoverTimers();
    var items = document.querySelectorAll('[data-pf-mega-item]');
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var id = item.getAttribute('data-pf-mega-item');
      var isMatch = Boolean(pinnedId && id === pinnedId);
      item.classList.remove('is-mega-hover');
      item.classList.toggle('is-mega-pinned', isMatch);
      item.classList.toggle('is-mega-open', isMatch);
      var btn = item.querySelector('[data-pf-action="toggle-mega-menu"]');
      if (btn) btn.setAttribute('aria-expanded', isMatch ? 'true' : 'false');
    }
  }

  function closeUnpinnedMegaMenus(exceptItem) {
    clearAllMegaHoverTimers();
    var items = document.querySelectorAll('[data-pf-mega-item].is-mega-open, [data-pf-mega-item].is-mega-hover');
    for (var i = 0; i < items.length; i++) {
      if (items[i] === exceptItem || items[i].classList.contains('is-mega-pinned')) continue;
      items[i].classList.remove('is-mega-open');
      items[i].classList.remove('is-mega-hover');
      var btn = items[i].querySelector('[data-pf-action="toggle-mega-menu"]');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }
  }

  (function bindMegaHoverIntent() {
    var items = document.querySelectorAll('[data-pf-mega-item]');
    for (var i = 0; i < items.length; i++) {
      (function (item) {
        var key = item.getAttribute('data-pf-mega-item') || ('mega-' + i);
        item.addEventListener('mouseenter', function () {
          if (!canUseMegaHover(item)) return;
          clearMegaHoverTimer(item);
          closeHoverMegaMenus(item);
          closeUnpinnedMegaMenus(item);
          item.classList.add('is-mega-hover');
          var btn = item.querySelector('[data-pf-action="toggle-mega-menu"]');
          if (btn) btn.setAttribute('aria-expanded', 'true');
        });
        item.addEventListener('mouseleave', function () {
          clearMegaHoverTimer(item);
          if (!canUseMegaHover(item)) return;
          megaHoverTimers[key] = window.setTimeout(function () {
            delete megaHoverTimers[key];
            item.classList.remove('is-mega-hover');
            if (!item.classList.contains('is-mega-open') && !item.classList.contains('is-mega-pinned')) {
              var btn = item.querySelector('[data-pf-action="toggle-mega-menu"]');
              if (btn) btn.setAttribute('aria-expanded', 'false');
            }
          }, MEGA_HOVER_CLOSE_DELAY_MS);
        });
      })(items[i]);
    }
  })();

  function isMobileMenuOpen() {
    return document.body.classList.contains('pf-mobile-menu-open');
  }

  function setMobileOverlayOpen(nextOpen, restoreFocus) {
    var nav = document.getElementById('pf-primary-mobile-nav');
    var toggleBtn = document.querySelector('[data-pf-action="open-mobile-menu"]');
    var closeBtn = document.querySelector('[data-pf-action="close-mobile-menu"]');
    document.body.classList.toggle('pf-mobile-menu-open', nextOpen);
    document.body.style.overflow = nextOpen ? 'hidden' : '';
    if (nav) {
      nav.classList.toggle('is-mobile-open', nextOpen);
      if (nextOpen) {
        nav.setAttribute('role', 'dialog');
        nav.setAttribute('aria-modal', 'true');
      } else {
        nav.removeAttribute('role');
        nav.removeAttribute('aria-modal');
      }
    }
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    }
    if (nextOpen && closeBtn && typeof closeBtn.focus === 'function') {
      window.requestAnimationFrame(function () {
        closeBtn.focus();
      });
    } else if (!nextOpen) {
      closeUnpinnedMegaMenus(null);
      if (restoreFocus && toggleBtn && typeof toggleBtn.focus === 'function') {
        toggleBtn.focus();
      }
    }
  }

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      if (isMobileMenuOpen()) {
        ev.preventDefault();
        setMobileOverlayOpen(false, true);
        return;
      }
      closeUnpinnedMegaMenus(null);
      return;
    }
    if (ev.key === 'Tab' && isMobileMenuOpen()) {
      var nav = document.getElementById('pf-primary-mobile-nav');
      if (!nav) return;
      var focusables = Array.prototype.slice.call(
        nav.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter(function (el) {
        return el.offsetParent !== null;
      });
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    }
  });

  window.addEventListener('resize', function () {
    var bpNum = getMobileBreakpointPx();
    if (window.innerWidth >= bpNum && isMobileMenuOpen()) {
      setMobileOverlayOpen(false, false);
    }
    if (window.innerWidth < bpNum) {
      clearAllMegaHoverTimers();
      closeHoverMegaMenus(null);
    }
  });

  window.addEventListener('message', function (ev) {
    var msg = ev.data;
    if (!msg || msg.channel !== CHANNEL || msg.token !== TOKEN) return;
    if (msg.type === 'PATCH_STYLE_TOKENS') {
      applyStylePatch(msg.payload);
    } else if (msg.type === 'PATCH_TEXT_NODES') {
      applyTextPatch(msg.payload);
    } else if (msg.type === 'SET_MODE') {
      applyMode(msg.payload);
    } else if (msg.type === 'RESTORE_SCROLL' && msg.payload && typeof msg.payload.scrollY === 'number') {
      window.scrollTo(0, msg.payload.scrollY);
      syncHeaderScrollState(Math.round(msg.payload.scrollY));
    }
  });

  window.addEventListener('scroll', function () {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(function () {
      scrollTicking = false;
      var y = Math.round(window.scrollY || 0);
      syncHeaderScrollState(y);
      postToHost('SCROLL_CHANGED', { scrollY: y });
    });
  }, { passive: true });

  // Interactive SlideStudio Pro slider
  function updateSlide(nextIdx) {
    if (!SLIDES.length) return;
    slideIndex = ((nextIdx % SLIDES.length) + SLIDES.length) % SLIDES.length;
    var img = document.getElementById('pf-ss-img');
    var counter = document.getElementById('pf-ss-counter');
    if (img) img.setAttribute('src', SLIDES[slideIndex]);
    if (counter) {
      counter.textContent = 'Slide 0' + (slideIndex + 1) + ' / 0' + SLIDES.length + ' · ' + ASPECT;
    }
    var dots = document.querySelectorAll('[data-pf-slide-dot]');
    for (var i = 0; i < dots.length; i++) {
      if (i === slideIndex) {
        dots[i].classList.add('active');
        dots[i].setAttribute('aria-current', 'true');
      } else {
        dots[i].classList.remove('active');
        dots[i].removeAttribute('aria-current');
      }
    }
  }

  // Click delegation for interactive controls + Direct Edit activation
  document.addEventListener('click', function (ev) {
    var target = ev.target;
    if (!(target instanceof Element)) return;

    if (isEditMode()) {
      var editable = target.closest('[data-pf-field]');
      if (editable) {
        ev.preventDefault();
        ev.stopPropagation();
        activateInlineEditor(editable);
        return;
      }
    }

    var actionEl = target.closest('[data-pf-action]');
    if (actionEl) {
      var action = actionEl.getAttribute('data-pf-action');
      if (action === 'open-mobile-menu') {
        ev.preventDefault();
        setMobileOverlayOpen(true, false);
        return;
      }
      if (action === 'close-mobile-menu') {
        ev.preventDefault();
        setMobileOverlayOpen(false, true);
        return;
      }
      if (action === 'toggle-color-mode') {
        ev.preventDefault();
        postToHost('TOGGLE_COLOR_MODE');
        return;
      }
      if (action === 'toggle-search') {
        ev.preventDefault();
        var drawer = document.getElementById('pf-search-drawer');
        if (drawer) {
          var isOpen = drawer.classList.toggle('is-open');
          actionEl.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
          if (isOpen) {
            var input = drawer.querySelector('input');
            if (input) input.focus();
          }
        }
        return;
      }
      if (action === 'toggle-mega-menu') {
        ev.preventDefault();
        ev.stopPropagation();
        var megaItem = actionEl.closest('[data-pf-mega-item]');
        if (megaItem) {
          clearMegaHoverTimer(megaItem);
          var willOpen = !megaItem.classList.contains('is-mega-open');
          closeUnpinnedMegaMenus(megaItem);
          megaItem.classList.toggle('is-mega-open', willOpen);
          if (!willOpen) megaItem.classList.remove('is-mega-hover');
          actionEl.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        }
        return;
      }
      if (action === 'mega-newsletter-submit') {
        ev.preventDefault();
        var status = actionEl.parentElement && actionEl.parentElement.querySelector('.pf-mega-widget-status');
        if (status) {
          status.textContent = 'Subscribed (preview)';
          status.style.display = 'block';
        }
        return;
      }
      if (action === 'slide-prev') {
        ev.preventDefault();
        updateSlide(slideIndex - 1);
        return;
      }
      if (action === 'slide-next') {
        ev.preventDefault();
        updateSlide(slideIndex + 1);
        return;
      }
      if (action === 'slide-dot') {
        ev.preventDefault();
        var idxAttr = Number(actionEl.getAttribute('data-pf-slide-dot'));
        if (!isNaN(idxAttr)) updateSlide(idxAttr);
        return;
      }
      if (action === 'add-to-cart') {
        ev.preventDefault();
        cartCount += 1;
        var cartEl = document.getElementById('pf-header-cart');
        if (cartEl) {
          var cartPrefix = cartEl.getAttribute('data-cart-label') || 'Cart';
          cartEl.textContent = cartPrefix + ' (' + cartCount + ')';
        }
        var origText = actionEl.getAttribute('data-orig-label') || actionEl.textContent || 'Add to Cart';
        actionEl.setAttribute('data-orig-label', origText);
        actionEl.textContent = 'Added to Cart ✓';
        window.setTimeout(function () {
          actionEl.textContent = origText;
        }, 1200);
        return;
      }
      if (action === 'open-course') {
        ev.preventDefault();
        var syllabus = document.querySelector('.ld-syllabus-box');
        if (syllabus) syllabus.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      if (action === 'filter-blog-cat') {
        ev.preventDefault();
        var selectedCat = actionEl.getAttribute('data-pf-cat') || 'all';
        var filterBtns = document.querySelectorAll('[data-pf-action="filter-blog-cat"]');
        for (var fb = 0; fb < filterBtns.length; fb++) {
          var isMatch = filterBtns[fb].getAttribute('data-pf-cat') === selectedCat;
          if (isMatch) {
            filterBtns[fb].classList.add('is-active');
            filterBtns[fb].setAttribute('aria-pressed', 'true');
          } else {
            filterBtns[fb].classList.remove('is-active');
            filterBtns[fb].setAttribute('aria-pressed', 'false');
          }
        }
        var cards = document.querySelectorAll('.pf-blog-card');
        var visibleCount = 0;
        for (var c = 0; c < cards.length; c++) {
          var cardCat = cards[c].getAttribute('data-pf-cat') || '';
          var show = selectedCat === 'all' || cardCat === selectedCat;
          cards[c].style.display = show ? '' : 'none';
          if (show) visibleCount += 1;
        }
        var countEl = document.getElementById('pf-blog-count');
        if (countEl) {
          countEl.textContent =
            'Showing ' + visibleCount + ' of ' + cards.length + (cards.length === 1 ? ' article' : ' articles');
        }
        return;
      }
      if (action === 'submit-formaforge') {
        ev.preventDefault();
        var status = document.getElementById('pf-ff-status');
        if (status) {
          status.textContent = 'Message sent — Contact form validation and theme styling active.';
          status.classList.add('is-visible');
        }
        return;
      }
      if (action === 'submit-newsletter') {
        ev.preventDefault();
        var nlStatus = document.getElementById('pf-nl-status');
        var nlInput = document.getElementById('pf-nl-input');
        if (nlStatus) {
          var emailVal = nlInput && nlInput.value ? nlInput.value.trim() : '';
          nlStatus.textContent = emailVal ? 'Subscribed ' + emailVal + ' (preview simulation).' : 'Enter an email address to test subscription.';
          nlStatus.classList.add('is-visible');
        }
        return;
      }
    }

    var navEl = target.closest('[data-pf-nav-page], a[href^="#"]');
    if (navEl && !isEditMode()) {
      var href = (navEl.getAttribute('href') || '').trim();
      var isParentToggleLink =
        navEl.classList.contains('pf-nav-link') &&
        (href === '' || href === '#') &&
        navEl.closest('.pf-nav-item--has-mega, .pf-nav-item--has-dropdown');
      if (isParentToggleLink) {
        ev.preventDefault();
        ev.stopPropagation();
        var megaParent = navEl.closest('[data-pf-mega-item]');
        if (megaParent) {
          clearMegaHoverTimer(megaParent);
          var willOpen = !megaParent.classList.contains('is-mega-open');
          closeUnpinnedMegaMenus(megaParent);
          megaParent.classList.toggle('is-mega-open', willOpen);
          if (!willOpen) megaParent.classList.remove('is-mega-hover');
          var caretBtn = megaParent.querySelector('[data-pf-action="toggle-mega-menu"]');
          if (caretBtn) caretBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        }
        return;
      }

      if (isMobileMenuOpen()) {
        setMobileOverlayOpen(false, false);
      }

      var navPage = navEl.getAttribute('data-pf-nav-page');
      var href = navEl.getAttribute('href') || '';
      var currentPage = document.body.getAttribute('data-pf-page') || 'home';
      if (
        navPage === 'shop' ||
        navPage === 'course' ||
        navPage === 'blog' ||
        navPage === 'contact'
      ) {
        ev.preventDefault();
        postToHost('NAVIGATE_PAGE', { page: navPage });
        return;
      }
      if (navPage === 'home' && currentPage !== 'home') {
        ev.preventDefault();
        postToHost('NAVIGATE_PAGE', { page: 'home' });
        return;
      }
      if (href && href.charAt(0) === '#') {
        var anchorTarget = document.getElementById(href.slice(1));
        if (anchorTarget) {
          ev.preventDefault();
          anchorTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else if (navPage === 'home') {
          ev.preventDefault();
          postToHost('NAVIGATE_PAGE', { page: 'home' });
        }
      }
    }
    if (!target.closest('[data-pf-mega-item]')) {
      closeUnpinnedMegaMenus(null);
    }
  });

  function activateInlineEditor(el) {
    if (el.getAttribute('data-pf-editing') === 'true') return;
    var field = el.getAttribute('data-pf-field');
    if (!field) return;
    var multiline = el.getAttribute('data-pf-multiline') === 'true';
    var originalText = el.textContent || '';

    el.setAttribute('data-pf-editing', 'true');
    try {
      el.setAttribute('contenteditable', 'plaintext-only');
    } catch (e) {
      el.setAttribute('contenteditable', 'true');
    }
    el.focus();

    var onPaste = function (e) {
      e.preventDefault();
      var text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      document.execCommand('insertText', false, text.replace(/[\\r\\n]+/g, ' '));
    };

    var onInput = function () {
      var current = (el.textContent || '').replace(/[\\r\\n]+/g, ' ');
      postToHost('FIELD_EDITED', { field: field, value: current });
    };

    var cleanup = function () {
      el.removeAttribute('contenteditable');
      el.removeAttribute('data-pf-editing');
      el.removeEventListener('paste', onPaste);
      el.removeEventListener('input', onInput);
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('blur', onBlur);
    };

    var onKeyDown = function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        el.textContent = originalText;
        postToHost('FIELD_EDITED', { field: field, value: originalText });
        cleanup();
        el.blur();
      } else if (e.key === 'Enter' && !multiline) {
        e.preventDefault();
        cleanup();
        el.blur();
      }
    };

    var onBlur = function () {
      var finalVal = (el.textContent || '').replace(/[\\r\\n]+/g, ' ').trim();
      if (!finalVal) {
        el.textContent = originalText;
      } else {
        postToHost('FIELD_EDITED', { field: field, value: finalVal });
      }
      cleanup();
    };

    el.addEventListener('paste', onPaste);
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', onKeyDown);
    el.addEventListener('blur', onBlur);
  }

  postToHost('PREVIEW_READY');
})();
</script>`;
}

export function buildPreviewSrcDoc(
  bp: WordPressThemeBlueprint,
  options: {
    showPluginRegions?: boolean;
    page?: PreviewPage;
    heroImageDataUrl?: string | null;
    logoAsset?: BundledLogoAsset | null;
    colorMode?: PreviewColorMode;
    interactiveBridgeToken?: string;
    directEdit?: boolean;
  } = {},
): string {
  const showRegions = Boolean(options.showPluginRegions);
  const directEdit = Boolean(options.directEdit);
  const page: PreviewPage = options.page ?? 'home';
  const useDarkPalette = options.colorMode === 'dark' && bp.darkMode.strategy !== 'off';
  const activeColors = useDarkPalette ? bp.darkMode.colors : bp.colors;
  const heroSrc =
    options.heroImageDataUrl && SAFE_HERO_DATA_URL_PATTERN.test(options.heroImageDataUrl)
      ? options.heroImageDataUrl
      : PREVIEW_IMAGES[0];
  const slideImages = [heroSrc, PREVIEW_IMAGES[1], PREVIEW_IMAGES[2]];
  const safeLogoUrl =
    options.logoAsset?.dataUrl && SAFE_HERO_DATA_URL_PATTERN.test(options.logoAsset.dataUrl)
      ? options.logoAsset.dataUrl
      : null;
  const logoMaxHeight = options.logoAsset?.maxHeightPx ?? 36;
  const googleFontsHref = buildGoogleFontsCssUrl([
    bp.typography.displayFont,
    bp.typography.bodyFont,
  ]);
  const displayFontStack = getFontFallbackStack(bp.typography.displayFont);
  const bodyFontStack = getFontFallbackStack(bp.typography.bodyFont);
  const customCss = sanitizeCustomCss(bp.customCss);
  const safeBridgeToken =
    options.interactiveBridgeToken && SAFE_BRIDGE_TOKEN_PATTERN.test(options.interactiveBridgeToken)
      ? options.interactiveBridgeToken
      : null;

  const ss = bp.plugins.slideStudioPro;
  const rp = resolveRecentPostsConfig(bp.recentPostsConfig);
  const logoCfg = resolveBrandLogoConfig(bp.chrome);
  const brandMonogram = deriveBrandMonogram(bp.themeName);
  const ff = bp.plugins.formaForge;
  const wc = bp.ecosystem.woocommerce;
  const ld = bp.ecosystem.learnDash;

  const gridCols = rp.columns;
  const shopCols = wc.enabled ? wc.shopColumns : 3;
  const courseCols = ld.enabled ? ld.courseColumns : 3;

  const cardPad =
    rp.cardDensity === 'airy' ? '26px' : rp.cardDensity === 'compact' ? '14px' : '20px';
  const cardGap =
    rp.cardDensity === 'airy' ? '32px' : rp.cardDensity === 'compact' ? '16px' : '24px';

  const heroGridCss =
    bp.layoutStyle === 'minimal-studio'
      ? 'grid-template-columns: 1fr; max-width: 820px;'
      : bp.layoutStyle === 'magazine-hub'
        ? 'grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); align-items: center;'
        : 'grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); align-items: stretch;';

  const inputStyleCss =
    ff.formStyle === 'underline'
      ? 'border: 0; border-bottom: 1px solid var(--wp-border); border-radius: 0; background: transparent;'
      : ff.formStyle === 'filled'
        ? 'border: 1px solid var(--wp-border); border-radius: var(--wp-radius-sm); background: color-mix(in srgb, var(--wp-ink) 5%, var(--wp-surface));'
        : 'border: 1px solid var(--wp-border); border-radius: var(--wp-radius-sm); background: var(--wp-surface);';

  const regionTag = (label: string) =>
    `<div class="pf-region-tag">${escapeHtml(label)}</div>`;

  const kadence = resolveKadenceConfig(bp.ecosystem);
  const seo = resolveSeoConfig(bp.ecosystem);

  const buildPageTitleBandHtml = (opts: {
    eyebrow: string;
    title: string;
    subtitle?: string;
    titleEditable?: string;
    subtitleEditable?: string;
    breadcrumbLabel: string;
    metaHtml?: string;
  }) => {
    const crumbMarkup =
      seo.enabled && seo.renderBreadcrumbs
        ? `<nav class="pf-band-breadcrumbs" aria-label="Breadcrumb"><a href="#preview-top" data-pf-nav-page="home">Home</a><span aria-hidden="true"> / </span><span>${escapeHtml(opts.breadcrumbLabel)}</span></nav>`
        : '';
    return `
    <header class="pf-page-title-band" role="region" aria-label="Page Header">
      <div class="pf-container">
        <div class="pf-page-title-band__row">
          <div class="pf-page-title-band__inner">
            ${crumbMarkup}
            <div class="pf-eyebrow">${escapeHtml(opts.eyebrow)}</div>
            <h1 class="pf-page-title-band__title"${opts.titleEditable ? ` ${opts.titleEditable}` : ''}>${escapeHtml(opts.title)}</h1>
            ${
              opts.subtitle
                ? `<p class="pf-page-title-band__sub"${opts.subtitleEditable ? ` ${opts.subtitleEditable}` : ''}>${escapeHtml(opts.subtitle)}</p>`
                : ''
            }
          </div>
          ${opts.metaHtml ? `<div class="pf-page-title-band__meta">${opts.metaHtml}</div>` : ''}
        </div>
      </div>
    </header>`;
  };

  const buildFrontPageHeroHtml = () => {
    const heroRegionLabel = ss.enabled
      ? `front-page.php · homepage-hero Widget Area / SlideStudio Pro [${ss.shortcodeTag}]`
      : 'front-page.php · homepage-hero Full-Width Widget Area';

    return `
    <section class="pf-section pf-front-hero-fullwidth" data-pf-front-hero="true" aria-label="Homepage Full-Width Hero Slider">
      <div class="pf-container">
        <div class="pf-hero-grid">
          <div>
            <div class="pf-eyebrow" ${editableAttrs('hero.eyebrow', 'Hero Eyebrow')}>${escapeHtml(bp.hero.eyebrow)}</div>
            <h1 class="pf-hero-title pf-hero-editorial" ${editableAttrs('hero.headline', 'Hero Headline')}>${escapeHtml(bp.hero.headline)}</h1>
            <p class="pf-hero-lead" ${editableAttrs('hero.subheadline', 'Hero Subheadline', true)}>${escapeHtml(bp.hero.subheadline)}</p>
            <div class="pf-actions">
              <a href="#showcase" class="pf-btn pf-btn-primary" ${editableAttrs('hero.primaryCta', 'Primary CTA')}>${escapeHtml(bp.hero.primaryCta)}</a>
              <a href="#contact-us" data-pf-nav-page="contact" class="pf-btn pf-btn-secondary" ${editableAttrs('hero.secondaryCta', 'Secondary CTA')}>${escapeHtml(bp.hero.secondaryCta)}</a>
            </div>
          </div>

          <div class="pf-region-outline">
            ${regionTag(heroRegionLabel)}
            <div class="ss-stage">
              <img id="pf-ss-img" src="${heroSrc}" alt="${escapeHtml(bp.hero.headline)} homepage hero slider preview" referrerpolicy="no-referrer" />
              <div class="ss-caption-bar">
                <span id="pf-ss-counter" class="ss-counter">Slide 01 / 03 &middot; ${escapeHtml(ss.aspectRatio)}</span>
                <div class="ss-controls">
                  <button type="button" class="ss-arrow" data-pf-action="slide-prev" aria-label="Previous slide">&lsaquo;</button>
                  <div class="ss-dots">
                    <button type="button" class="ss-dot active" data-pf-action="slide-dot" data-pf-slide-dot="0" aria-label="Slide 1" aria-current="true"></button>
                    <button type="button" class="ss-dot" data-pf-action="slide-dot" data-pf-slide-dot="1" aria-label="Slide 2"></button>
                    <button type="button" class="ss-dot" data-pf-action="slide-dot" data-pf-slide-dot="2" aria-label="Slide 3"></button>
                  </div>
                  <button type="button" class="ss-arrow" data-pf-action="slide-next" aria-label="Next slide">&rsaquo;</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>`;
  };

  const buildHomeMain = () => {
    const featuresHtml = bp.features
      .map(
        (feat, idx) => `
      <div class="pf-feature-row">
        <div class="pf-feature-metric" ${editableAttrs(`features.${idx}.metric`, `Feature ${idx + 1} Metric`)}>${escapeHtml(feat.metric)}</div>
        <h3 class="pf-feature-title" ${editableAttrs(`features.${idx}.title`, `Feature ${idx + 1} Title`)}>${escapeHtml(feat.title)}</h3>
        <p class="pf-feature-desc" ${editableAttrs(`features.${idx}.description`, `Feature ${idx + 1} Description`, true)}>${escapeHtml(feat.description)}</p>
      </div>`,
      )
      .join('');

    const cardsHtml = bp.recentPostsItems
      .slice(0, rp.postCount)
      .map((item, idx) => {
        const imgSrc = PREVIEW_IMAGES[(item.imageIndex ?? idx) % PREVIEW_IMAGES.length];
        return `
      <article class="bc-card">
        <div class="bc-media">
          <img src="${imgSrc}" alt="${escapeHtml(item.title)}" referrerpolicy="no-referrer" />
        </div>
        <div class="bc-body">
          <div class="bc-meta"><span ${editableAttrs(`recentPostsItems.${idx}.category`, `Post ${idx + 1} Category`)}>${escapeHtml(item.category)}</span> &middot; ${escapeHtml(item.meta)}</div>
          <h3 class="bc-title" ${editableAttrs(`recentPostsItems.${idx}.title`, `Post ${idx + 1} Title`)}>${escapeHtml(item.title)}</h3>
          <p class="bc-excerpt" ${editableAttrs(`recentPostsItems.${idx}.excerpt`, `Post ${idx + 1} Excerpt`, true)}>${escapeHtml(item.excerpt)}</p>
        </div>
      </article>`;
      })
      .join('');

    const fieldsHtml = bp.formaForgeSection.fields
      .map((field) => {
        if (field.type === 'textarea') {
          return `
        <div class="ff-field">
          <label class="ff-label">${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
          <textarea class="ff-control" rows="3" placeholder="${escapeHtml(field.placeholder)}"></textarea>
        </div>`;
        }
        if (field.type === 'select') {
          const opts = (
            field.options && field.options.length > 0 ? field.options : ['General Inquiry']
          )
            .map((opt) => `<option>${escapeHtml(opt)}</option>`)
            .join('');
          return `
        <div class="ff-field">
          <label class="ff-label">${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
          <select class="ff-control">${opts}</select>
        </div>`;
        }
        return `
      <div class="ff-field">
        <label class="ff-label">${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
        <input class="ff-control" type="${escapeHtml(field.type)}" placeholder="${escapeHtml(field.placeholder)}" />
      </div>`;
      })
      .join('');

    return `
    ${buildFrontPageHeroHtml()}

    <section class="pf-section pf-section-bordered">
      <div class="pf-container">
        <div class="pf-features-grid">${featuresHtml}</div>
      </div>
    </section>

    ${
      rp.enabled
        ? `<section id="showcase" class="pf-section pf-section-bordered">
      <div class="pf-container pf-region-outline">
        ${regionTag(`Native WordPress Recent Posts · ${rp.columns}-col ${rp.cardDensity} grid`)}
        <div style="max-width:640px;margin-bottom:2rem;">
          <h2 style="font-size:clamp(1.6rem,3vw,2.2rem);" ${editableAttrs('recentPostsHeading', 'Recent Posts Heading')}>${escapeHtml(bp.recentPostsHeading)}</h2>
          <p style="margin:0;color:var(--wp-muted);font-size:0.9375rem;" ${editableAttrs('recentPostsSubheading', 'Recent Posts Subheading', true)}>${escapeHtml(bp.recentPostsSubheading)}</p>
        </div>
        <div class="bc-grid">${cardsHtml}</div>
      </div>
    </section>`
        : ''
    }

    ${
      ff.enabled
        ? `<section id="contact" class="pf-section pf-section-bordered">
      <div class="pf-container">
        <div class="ff-wrap pf-region-outline">
          ${regionTag(`FormaForge · [${ff.shortcodeTag}] · ${ff.formStyle}`)}
          <h2 style="font-size:clamp(1.6rem,3vw,2.2rem);" ${editableAttrs('formaForgeSection.heading', 'Form Heading')}>${escapeHtml(bp.formaForgeSection.heading)}</h2>
          <p style="margin:0 0 1.5rem;color:var(--wp-muted);font-size:0.9375rem;" ${editableAttrs('formaForgeSection.subheading', 'Form Subheading', true)}>${escapeHtml(bp.formaForgeSection.subheading)}</p>
          <form class="ff-form" onsubmit="return false;">
            ${
              ff.enableMultiStepStyles
                ? `<div class="ff-steps"><strong>01. Project Details</strong> &middot; <span>02. Scope &amp; Timeline</span> &middot; <span>03. Confirmation</span></div>`
                : ''
            }
            ${fieldsHtml}
            <div>
              <button type="button" class="ff-submit" data-pf-action="submit-formaforge" ${editableAttrs('formaForgeSection.submitLabel', 'Form Submit Button')}>${escapeHtml(bp.formaForgeSection.submitLabel)}</button>
              <div id="pf-ff-status" class="pf-inline-feedback" role="status" aria-live="polite"></div>
              <p style="margin:0.65rem 0 0;font-size:0.75rem;color:var(--wp-muted);" ${editableAttrs('formaForgeSection.consentNote', 'Form Consent Note', true)}>${escapeHtml(bp.formaForgeSection.consentNote)}</p>
            </div>
          </form>
        </div>
      </div>
    </section>`
        : ''
    }`;
  };

  const buildShopMain = () => {
    const productsHtml = bp.shopProducts
      .map((prod, idx) => {
        const imgSrc = PREVIEW_IMAGES[(prod.imageIndex ?? idx) % PREVIEW_IMAGES.length];
        return `
      <article class="wc-product-card">
        <div class="wc-media">
          ${prod.salePrice ? `<span class="wc-onsale">Sale</span>` : ''}
          <img src="${imgSrc}" alt="${escapeHtml(prod.name)}" referrerpolicy="no-referrer" />
        </div>
        <div class="wc-body">
          <div class="bc-meta" ${editableAttrs(`shopProducts.${idx}.category`, `Product ${idx + 1} Category`)}>${escapeHtml(prod.category)}</div>
          <h3 class="bc-title" ${editableAttrs(`shopProducts.${idx}.name`, `Product ${idx + 1} Name`)}>${escapeHtml(prod.name)}</h3>
          <p class="bc-excerpt" ${editableAttrs(`shopProducts.${idx}.summary`, `Product ${idx + 1} Summary`, true)}>${escapeHtml(prod.summary)}</p>
          <div class="wc-price-row">
            ${
              prod.salePrice
                ? `<span class="wc-price-old">${escapeHtml(prod.price)}</span> <span class="wc-price">${escapeHtml(prod.salePrice)}</span>`
                : `<span class="wc-price" ${editableAttrs(`shopProducts.${idx}.price`, `Product ${idx + 1} Price`)}>${escapeHtml(prod.price)}</span>`
            }
          </div>
          <button type="button" class="pf-btn pf-btn-primary wc-btn" data-pf-action="add-to-cart">Add to Cart</button>
        </div>
      </article>`;
      })
      .join('');

    return `
    <section class="pf-section">
      <div class="pf-container ${wc.enabled ? 'pf-region-outline' : ''}">
        ${wc.enabled ? regionTag(`WooCommerce Core · ${wc.shopColumns}-col grid · Gallery Zoom/Lightbox/Slider`) : ''}
        <div class="wc-grid">${productsHtml}</div>
      </div>
    </section>`;
  };

  const buildCourseMain = () => {
    const coursesHtml = bp.courseItems
      .map((course, idx) => {
        const imgSrc = PREVIEW_IMAGES[(course.imageIndex ?? idx) % PREVIEW_IMAGES.length];
        return `
      <article class="ld-course-card">
        <div class="ld-media">
          <span class="ld-ribbon" ${editableAttrs(`courseItems.${idx}.level`, `Course ${idx + 1} Level`)}>${escapeHtml(course.level)}</span>
          <img src="${imgSrc}" alt="${escapeHtml(course.title)}" referrerpolicy="no-referrer" />
        </div>
        <div class="ld-body">
          <div class="bc-meta">${course.lessons} Lessons &middot; ${escapeHtml(course.duration)}</div>
          <h3 class="bc-title" ${editableAttrs(`courseItems.${idx}.title`, `Course ${idx + 1} Title`)}>${escapeHtml(course.title)}</h3>
          <p class="bc-excerpt" ${editableAttrs(`courseItems.${idx}.summary`, `Course ${idx + 1} Summary`, true)}>${escapeHtml(course.summary)}</p>
          ${
            ld.showProgressBars
              ? `<div class="ld-progress-wrap">
                  <div class="ld-progress-meta">
                    <span>${course.progressPercent > 0 ? 'In Progress' : 'Not Started'}</span>
                    <span>${course.progressPercent}% Complete</span>
                  </div>
                  <div class="ld-progress-track">
                    <div class="ld-progress-fill" style="width:${course.progressPercent}%;"></div>
                  </div>
                </div>`
              : ''
          }
          <button type="button" class="pf-btn pf-btn-primary ld-btn" data-pf-action="open-course">
            ${course.progressPercent > 0 ? 'Continue Course' : 'Start Course'}
          </button>
        </div>
      </article>`;
      })
      .join('');

    return `
    <section class="pf-section">
      <div class="pf-container ${ld.enabled ? 'pf-region-outline' : ''}">
        ${ld.enabled ? regionTag(`LearnDash 3.0 (LD30) · ${ld.courseColumns}-col Course Grid · .learndash-wrapper`) : ''}
        <div class="ld-grid">${coursesHtml}</div>

        <div class="ld-syllabus-box">
          <div class="ld-syllabus-head">
            <h2 style="font-size:1.15rem;margin:0;">Sample Lesson Outline (.ld-item-list)</h2>
            <span class="bc-meta">LD30 Token Synced</span>
          </div>
          <div class="ld-lesson-row">
            <span>01. Foundations &amp; Course Orientation</span>
            <span class="ld-status-done">Completed</span>
          </div>
          <div class="ld-lesson-row">
            <span>02. Practical Studio Workflow &amp; Templates</span>
            <span class="ld-status-active">In Progress</span>
          </div>
          <div class="ld-lesson-row">
            <span>03. Capstone Review &amp; Assessment Quiz</span>
            <span class="bc-meta">Upcoming</span>
          </div>
        </div>
      </div>
    </section>`;
  };

  const buildBlogMain = () => {
    const categories = Array.from(
      new Set(
        bp.recentPostsItems
          .map((item) => item.category.trim())
          .filter(Boolean),
      ),
    );
    const filterButtonsHtml = [
      `<button type="button" class="pf-blog-filter is-active" data-pf-action="filter-blog-cat" data-pf-cat="all" aria-pressed="true">All Posts</button>`,
      ...categories.map((cat) => {
        const catSlug = cat.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return `<button type="button" class="pf-blog-filter" data-pf-action="filter-blog-cat" data-pf-cat="${escapeHtml(catSlug)}" aria-pressed="false">${escapeHtml(cat)}</button>`;
      }),
    ].join('');

    const cardsHtml = bp.recentPostsItems
      .map((item, idx) => {
        const imgSrc = PREVIEW_IMAGES[(item.imageIndex ?? idx) % PREVIEW_IMAGES.length];
        const catSlug = item.category.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
        return `
      <article class="bc-card pf-blog-card" data-pf-cat="${escapeHtml(catSlug)}">
        <div class="bc-media">
          <img src="${imgSrc}" alt="${escapeHtml(item.title)}" referrerpolicy="no-referrer" />
        </div>
        <div class="bc-body">
          <div class="bc-meta"><span ${editableAttrs(`recentPostsItems.${idx}.category`, `Post ${idx + 1} Category`)}>${escapeHtml(item.category)}</span> &middot; ${escapeHtml(item.meta)}</div>
          <h2 class="bc-title" ${editableAttrs(`recentPostsItems.${idx}.title`, `Post ${idx + 1} Title`)}>${escapeHtml(item.title)}</h2>
          <p class="bc-excerpt" ${editableAttrs(`recentPostsItems.${idx}.excerpt`, `Post ${idx + 1} Excerpt`, true)}>${escapeHtml(item.excerpt)}</p>
          <a href="#preview-top" class="pf-blog-readmore">Read Article &rarr;</a>
        </div>
      </article>`;
      })
      .join('');

    return `
    <section class="pf-section">
      <div class="pf-container pf-region-outline">
        ${regionTag(`Blog Index (home.php) · Native WordPress ${rp.columns}-col Grid`)}

        <nav class="pf-blog-filters" aria-label="Blog categories">
          ${filterButtonsHtml}
        </nav>

        <div class="bc-grid">${cardsHtml}</div>

        <nav class="pf-blog-pagination" aria-label="Blog pagination">
          <span class="pf-blog-page-info">Page 1 of 2</span>
          <div class="pf-blog-page-controls">
            <span class="pf-page-btn is-disabled" aria-disabled="true">&larr; Previous</span>
            <span class="pf-page-btn is-current" aria-current="page">1</span>
            <a href="#preview-top" class="pf-page-btn">2</a>
            <a href="#preview-top" class="pf-page-btn">Next &rarr;</a>
          </div>
        </nav>
      </div>
    </section>`;
  };

  const buildContactMain = () => {
    const contactFields =
      bp.formaForgeSection.fields.length > 0
        ? bp.formaForgeSection.fields
        : [
            { id: 'name', label: 'Full Name', type: 'text' as const, placeholder: 'Alex Rivera', required: true },
            { id: 'email', label: 'Email Address', type: 'email' as const, placeholder: 'alex@company.com', required: true },
            { id: 'message', label: 'Project Details', type: 'textarea' as const, placeholder: 'Tell us about your project and timeline...', required: true },
          ];

    const fieldsHtml = contactFields
      .map((field) => {
        if (field.type === 'textarea') {
          return `
        <div class="ff-field">
          <label class="ff-label">${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
          <textarea class="ff-control" rows="4" placeholder="${escapeHtml(field.placeholder)}"></textarea>
        </div>`;
        }
        if (field.type === 'select') {
          const opts = (
            field.options && field.options.length > 0 ? field.options : ['General Inquiry']
          )
            .map((opt) => `<option>${escapeHtml(opt)}</option>`)
            .join('');
          return `
        <div class="ff-field">
          <label class="ff-label">${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
          <select class="ff-control">${opts}</select>
        </div>`;
        }
        return `
      <div class="ff-field">
        <label class="ff-label">${escapeHtml(field.label)}${field.required ? ' *' : ''}</label>
        <input class="ff-control" type="${escapeHtml(field.type)}" placeholder="${escapeHtml(field.placeholder)}" />
      </div>`;
      })
      .join('');

    const studioEmail = `hello@${bp.slug || 'studio'}.com`;

    return `
    <section class="pf-section">
      <div class="pf-container">
        <div class="pf-contact-grid">
          <aside class="pf-contact-details" aria-label="Studio contact details">
            <h2 style="font-size:1.25rem;margin-bottom:0.5rem;">Studio Details</h2>
            <p style="margin:0 0 1.25rem;font-size:0.875rem;color:var(--wp-muted);line-height:1.6;" ${editableAttrs('footerTagline', 'Studio Tagline', true)}>${escapeHtml(bp.footerTagline)}</p>

            <dl class="pf-contact-meta-list">
              <div class="pf-contact-meta-row">
                <dt>Direct Email</dt>
                <dd><a href="mailto:${escapeHtml(studioEmail)}">${escapeHtml(studioEmail)}</a></dd>
              </div>
              <div class="pf-contact-meta-row">
                <dt>Studio Focus</dt>
                <dd>${escapeHtml(bp.hero.eyebrow)}</dd>
              </div>
              <div class="pf-contact-meta-row">
                <dt>Office Hours</dt>
                <dd>Mon &ndash; Fri &middot; 9:00 AM &ndash; 6:00 PM</dd>
              </div>
              <div class="pf-contact-meta-row">
                <dt>Response Time</dt>
                <dd>Within 1 business day</dd>
              </div>
            </dl>
          </aside>

          <div class="pf-contact-form-panel ${ff.enabled ? 'pf-region-outline' : ''}">
            ${ff.enabled ? regionTag(`FormaForge · [${ff.shortcodeTag}] · ${ff.formStyle}`) : ''}
            <form class="ff-form" onsubmit="return false;">
              ${
                ff.enabled && ff.enableMultiStepStyles
                  ? `<div class="ff-steps"><strong>01. Contact Info</strong> &middot; <span>02. Project Scope</span> &middot; <span>03. Confirmation</span></div>`
                  : ''
              }
              ${fieldsHtml}
              <div>
                <button type="button" class="ff-submit" data-pf-action="submit-formaforge" ${editableAttrs('formaForgeSection.submitLabel', 'Form Submit Button')}>${escapeHtml(bp.formaForgeSection.submitLabel)}</button>
                <div id="pf-ff-status" class="pf-inline-feedback" role="status" aria-live="polite"></div>
                <p style="margin:0.65rem 0 0;font-size:0.75rem;color:var(--wp-muted);" ${editableAttrs('formaForgeSection.consentNote', 'Form Consent Note', true)}>${escapeHtml(bp.formaForgeSection.consentNote)}</p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>`;
  };

  let topBandHtml = '';
  let mainContent = '';

  if (page === 'blog') {
    topBandHtml = buildPageTitleBandHtml({
      eyebrow: 'Blog & Editorial Index · Standard Page',
      title: bp.recentPostsHeading,
      subtitle: bp.recentPostsSubheading,
      titleEditable: editableAttrs('recentPostsHeading', 'Blog Heading'),
      subtitleEditable: editableAttrs('recentPostsSubheading', 'Blog Subheading', true),
      breadcrumbLabel: 'Blog',
      metaHtml: `<div id="pf-blog-count" class="wc-toolbar-meta" aria-live="polite">Showing ${bp.recentPostsItems.length} of ${bp.recentPostsItems.length} ${bp.recentPostsItems.length === 1 ? 'article' : 'articles'}</div>`,
    });
    mainContent = buildBlogMain();
  } else if (page === 'contact') {
    topBandHtml = buildPageTitleBandHtml({
      eyebrow: 'Contact Us · Standard Page',
      title: bp.formaForgeSection.heading,
      subtitle: bp.formaForgeSection.subheading,
      titleEditable: editableAttrs('formaForgeSection.heading', 'Contact Heading'),
      subtitleEditable: editableAttrs('formaForgeSection.subheading', 'Contact Subheading', true),
      breadcrumbLabel: 'Contact Us',
    });
    mainContent = buildContactMain();
  } else if (page === 'shop') {
    topBandHtml = buildPageTitleBandHtml({
      eyebrow: 'WooCommerce Storefront · Standard Page',
      title: bp.shopHeading,
      subtitle: bp.shopSubheading,
      titleEditable: editableAttrs('shopHeading', 'Shop Heading'),
      subtitleEditable: editableAttrs('shopSubheading', 'Shop Subheading', true),
      breadcrumbLabel: 'Shop',
      metaHtml: `<div class="wc-toolbar-meta">Showing 1&ndash;${bp.shopProducts.length} of ${bp.shopProducts.length} items &middot; Default sorting</div>`,
    });
    mainContent = buildShopMain();
  } else if (page === 'course') {
    topBandHtml = buildPageTitleBandHtml({
      eyebrow: 'LearnDash 3.0 Academy · Standard Page',
      title: bp.courseHeading,
      subtitle: bp.courseSubheading,
      titleEditable: editableAttrs('courseHeading', 'Academy Heading'),
      subtitleEditable: editableAttrs('courseSubheading', 'Academy Subheading', true),
      breadcrumbLabel: 'Courses',
    });
    mainContent = buildCourseMain();
  } else {
    mainContent = buildHomeMain();
  }

  const headerCfg = resolveHeaderHeightConfig(bp.chrome);
  const megaMobile = resolveMegaMenuMobileSettings(bp.megaMenu);
  const headerBehaviorCss =
    bp.chrome.headerBehavior === 'sticky'
      ? 'position: sticky; top: 0; z-index: 40; backdrop-filter: blur(8px); background: color-mix(in srgb, var(--wp-bg) 92%, transparent); border-bottom: 1px solid var(--wp-border);'
      : bp.chrome.headerBehavior === 'transparent'
        ? headerCfg.scrollBehavior !== 'none'
          ? 'position: sticky; top: 0; z-index: 40; background: transparent; border-bottom: 1px solid color-mix(in srgb, var(--wp-border) 55%, transparent);'
          : 'position: relative; background: transparent; border-bottom: 1px solid color-mix(in srgb, var(--wp-border) 55%, transparent);'
        : 'position: relative; background: var(--wp-bg); border-bottom: 1px solid var(--wp-border);';

  const siteTaglineText = (bp.footerTagline || bp.description || '').trim();
  const taglineMarkup =
    logoCfg.showSiteTagline && siteTaglineText
      ? `<span class="pf-brand-tagline" ${editableAttrs('footerTagline', 'Site Tagline')}>${escapeHtml(siteTaglineText)}</span>`
      : '';

  const brandHtml =
    logoCfg.logoDisplayMode === 'text-only'
      ? `<a href="#preview-top" data-pf-nav-page="home" data-pf-header-logo="true" data-pf-brand-mode="text-only" class="pf-brand pf-brand--text-only">
          <span class="pf-brand-text-stack">
            <span class="pf-brand-title" ${editableAttrs('themeName', 'Site Name')}>${escapeHtml(bp.themeName)}</span>
            ${taglineMarkup}
          </span>
        </a>`
      : safeLogoUrl
        ? `<a href="#preview-top" data-pf-nav-page="home" data-pf-header-logo="true" data-pf-brand-mode="custom-logo" class="pf-brand pf-brand-logo-wrap">
            <img src="${safeLogoUrl}" alt="${escapeHtml(bp.themeName)} logo" style="max-height:${logoMaxHeight}px;width:auto;display:block;" />
            ${taglineMarkup ? `<span class="pf-brand-text-stack">${taglineMarkup}</span>` : ''}
          </a>`
        : `<a href="#preview-top" data-pf-nav-page="home" data-pf-header-logo="true" data-pf-brand-mode="monogram-placeholder" class="pf-brand pf-brand--monogram">
            <span class="pf-brand-monogram" data-pf-monogram="true" aria-hidden="true">${escapeHtml(brandMonogram)}</span>
            <span class="pf-brand-text-stack">
              <span class="pf-brand-title" ${editableAttrs('themeName', 'Site Name')}>${escapeHtml(bp.themeName)}</span>
              ${taglineMarkup}
            </span>
          </a>`;

  const headerWidgets = resolveEffectiveHeaderWidgets(
    bp.chrome,
    bp.navItems,
    bp.darkMode.strategy !== 'off',
  );
  const footerWidgets = resolveEffectiveFooterWidgets(bp.chrome, bp.navItems);

  const breadcrumbHtml = '';

  const containerLabel =
    kadence.contentContainerMode === 'full-width'
      ? 'Full Width'
      : kadence.contentContainerMode === 'narrow'
        ? 'Narrow'
        : 'Normal';

  const sidebarHtml =
    kadence.defaultSidebarLayout !== 'no-sidebar'
      ? `<aside class="pf-preview-sidebar" aria-label="Primary Sidebar">
          <div class="pf-sidebar-widget">
            <h3 class="pf-sidebar-title">About ${escapeHtml(bp.themeName)}</h3>
            <p class="pf-sidebar-copy">${escapeHtml(bp.footerTagline)}</p>
          </div>
          <div class="pf-sidebar-widget">
            <h3 class="pf-sidebar-title">Quick Navigation</h3>
            <ul class="pf-sidebar-list">
              ${bp.navItems
                .map((item, idx) => {
                  const target = resolveNavTarget(item, idx);
                  return `<li><a href="${target.href}"${target.page ? ` data-pf-nav-page="${target.page}"` : ''}>${escapeHtml(item)}</a></li>`;
                })
                .join('')}
            </ul>
          </div>
          <div class="pf-sidebar-widget">
            <h3 class="pf-sidebar-title">Kadence Architecture</h3>
            <p class="pf-sidebar-copy">9-Token Palette · ${containerLabel} · ${kadence.fontDelivery === 'local-library' ? 'Local Font Library' : kadence.fontDelivery === 'system-stack' ? 'System Stack' : 'Google Fonts'}</p>
          </div>
        </aside>`
      : '';

  const previewMainHtml =
    kadence.defaultSidebarLayout !== 'no-sidebar'
      ? `<div class="pf-container pf-preview-shell pf-preview-shell--${kadence.defaultSidebarLayout}">
          <div class="pf-preview-primary">${mainContent}</div>
          ${sidebarHtml}
        </div>`
      : mainContent;

  const renderHeaderWidget = (widget: HeaderWidgetItem): string => {
    switch (widget.type) {
      case 'brand':
        return brandHtml;
      case 'nav-menu': {
        const megaCfg = resolveEffectiveMegaMenu(bp);
        const megaTree = buildMegaMenuTree(megaCfg.items);
        const navVariantClass = widget.styleVariant === 'underline' ? ' pf-nav--underline' : '';

        const renderMegaWidgetBlock = (node: MegaMenuTreeNode): string => {
          const it = node.item;
          const wType = it.widgetType || 'none';
          const heading = escapeHtml(it.widgetHeading || it.label);
          const copy = escapeHtml(it.widgetText || it.description || '');
          const btnLabel = escapeHtml(it.widgetButtonLabel || 'Explore');
          const btnHref = escapeHtml(sanitizeMegaMenuUrl(it.widgetButtonUrl || it.url, '#'));
          const slotLabel = it.widgetAreaSlot ? it.widgetAreaSlot.replace('mega-menu-', 'Mega Menu Area ') : 'Mega Menu Area 1';

          if (wType === 'search') {
            return `<div class="pf-mega-widget">
              <div class="pf-mega-widget-title">${heading}</div>
              <form class="pf-mega-search-form" onsubmit="return false;">
                <input type="search" placeholder="${copy || `Search ${escapeHtml(bp.themeName)}...`}" aria-label="${heading}" />
                <button type="button" class="pf-btn pf-btn-primary">Search</button>
              </form>
            </div>`;
          }
          if (wType === 'newsletter') {
            return `<div class="pf-mega-widget">
              <div class="pf-mega-widget-title">${heading}</div>
              ${copy ? `<p class="pf-mega-widget-copy">${copy}</p>` : ''}
              <form class="pf-mega-newsletter-form" onsubmit="return false;">
                <input type="email" placeholder="you@example.com" aria-label="Email address" />
                <button type="button" class="pf-btn pf-btn-primary" data-pf-action="mega-newsletter-submit">${btnLabel}</button>
                <div class="pf-mega-widget-status" role="status" aria-live="polite"></div>
              </form>
            </div>`;
          }
          if (wType === 'recent-posts') {
            const posts = bp.recentPostsItems.slice(0, 2);
            return `<div class="pf-mega-widget">
              <div class="pf-mega-widget-title">${heading}</div>
              <div class="pf-mega-recent-list">
                ${posts
                  .map(
                    (post) => `<a href="#blog" data-pf-nav-page="blog" class="pf-mega-recent-item">
                      <strong>${escapeHtml(post.title)}</strong>
                      <span>${escapeHtml(post.category)} · ${escapeHtml(post.meta)}</span>
                    </a>`,
                  )
                  .join('')}
              </div>
            </div>`;
          }
          if (wType === 'promo-card') {
            const imgSrc =
              it.featuredImage?.imageUrl && /^https:\/\//i.test(it.featuredImage.imageUrl)
                ? escapeHtml(it.featuredImage.imageUrl)
                : PREVIEW_IMAGES[(it.featuredImage?.imageIndex ?? 0) % PREVIEW_IMAGES.length];
            return `<div class="pf-mega-widget pf-mega-widget--promo">
              <div class="pf-mega-promo-media"><img src="${imgSrc}" alt="${heading}" referrerpolicy="no-referrer" /></div>
              <div class="pf-mega-widget-title">${heading}</div>
              ${copy ? `<p class="pf-mega-widget-copy">${copy}</p>` : ''}
              <a href="${btnHref}" class="pf-mega-cta-link">${btnLabel} &rarr;</a>
            </div>`;
          }
          if (wType === 'contact-info') {
            const studioEmail = `hello@${bp.slug || 'studio'}.com`;
            return `<div class="pf-mega-widget">
              <div class="pf-mega-widget-title">${heading}</div>
              ${copy ? `<p class="pf-mega-widget-copy">${copy}</p>` : ''}
              <a href="mailto:${escapeHtml(studioEmail)}" class="pf-mega-cta-link">${escapeHtml(studioEmail)}</a>
            </div>`;
          }
          if (wType === 'wp-widget-area') {
            return `<div class="pf-mega-widget pf-mega-widget--wparea">
              <div class="pf-mega-widget-kicker">${escapeHtml(slotLabel)}</div>
              <div class="pf-mega-widget-title">${heading}</div>
              <p class="pf-mega-widget-copy">${copy || 'Renders any Gutenberg Block or WordPress Widget assigned in Appearance → Widgets.'}</p>
            </div>`;
          }
          return `<div class="pf-mega-widget">
            <div class="pf-mega-widget-title">${heading}</div>
            ${copy ? `<p class="pf-mega-widget-copy">${copy}</p>` : ''}
            <a href="${btnHref}"${it.pageKey ? ` data-pf-nav-page="${it.pageKey}"` : ''} class="pf-mega-cta-link">${btnLabel} &rarr;</a>
          </div>`;
        };

        const renderMegaLinkItem = (node: MegaMenuTreeNode): string => {
          const it = node.item;
          if (it.widgetType && it.widgetType !== 'none') {
            return renderMegaWidgetBlock(node);
          }
          const iconSvg = getMegaMenuIconSvg(it.icon, 15);
          const href = escapeHtml(sanitizeMegaMenuUrl(it.url, '#'));
          const navAttr = it.pageKey ? ` data-pf-nav-page="${it.pageKey}"` : '';
          const badgeHtml = it.badge
            ? `<span class="pf-mega-badge">${escapeHtml(it.badge)}</span>`
            : '';

          if (it.featuredImage?.enabled) {
            const imgSrc =
              it.featuredImage.imageUrl && /^https:\/\//i.test(it.featuredImage.imageUrl)
                ? escapeHtml(it.featuredImage.imageUrl)
                : PREVIEW_IMAGES[(it.featuredImage.imageIndex ?? 0) % PREVIEW_IMAGES.length];
            return `<a href="${href}"${navAttr} class="pf-mega-featured-card">
              <div class="pf-mega-featured-thumb"><img src="${imgSrc}" alt="${escapeHtml(it.label)}" referrerpolicy="no-referrer" /></div>
              <div class="pf-mega-featured-body">
                <div class="pf-mega-link-head">
                  ${iconSvg ? `<span class="pf-mega-icon">${iconSvg}</span>` : ''}
                  <span class="pf-mega-link-title">${escapeHtml(it.label)}</span>
                  ${badgeHtml}
                </div>
                ${it.description ? `<span class="pf-mega-link-desc">${escapeHtml(it.description)}</span>` : ''}
              </div>
            </a>`;
          }

          return `<a href="${href}"${navAttr} class="pf-mega-link">
            <div class="pf-mega-link-head">
              ${iconSvg ? `<span class="pf-mega-icon">${iconSvg}</span>` : ''}
              <span class="pf-mega-link-title">${escapeHtml(it.label)}</span>
              ${badgeHtml}
            </div>
            ${it.description ? `<span class="pf-mega-link-desc">${escapeHtml(it.description)}</span>` : ''}
          </a>`;
        };

        const navItemsMarkup = megaTree
          .map((rootNode, idx) => {
            const root = rootNode.item;
            const resolvedTarget = root.pageKey
              ? { href: sanitizeMegaMenuUrl(root.url, '#'), page: root.pageKey }
              : resolveNavTarget(root.label, idx);
            const isCurrent = resolvedTarget.page === page;
            const hasChildren = rootNode.children.length > 0;
            const isMega = Boolean(megaCfg.enabled && root.isMegaMenu && (hasChildren || root.promoCard?.enabled));
            const hideMobileCls = root.hideOnMobile ? ' pf-hide-mobile' : '';

            if (!hasChildren && !isMega) {
              return `<div class="pf-nav-item${hideMobileCls}">
                <a href="${escapeHtml(resolvedTarget.href)}"${resolvedTarget.page ? ` data-pf-nav-page="${resolvedTarget.page}"` : ''} class="pf-nav-link${isCurrent ? ' is-active' : ''}"${isCurrent ? ' aria-current="page"' : ''}>${escapeHtml(root.label)}</a>
              </div>`;
            }

            if (isMega) {
              const colCount = root.columns ?? 3;
              const widthMode = root.panelWidth ?? 'container';
              const hasPromo = Boolean(root.promoCard?.enabled);
              const totalCols = Math.min(4, colCount + (hasPromo ? 1 : 0));

              const columnsHtml = rootNode.children
                .map((colNode) => {
                  const col = colNode.item;
                  if (col.widgetType && col.widgetType !== 'none') {
                    return `<div class="pf-mega-col">${renderMegaWidgetBlock(colNode)}</div>`;
                  }
                  const colIcon = getMegaMenuIconSvg(col.icon, 14);
                  const colLinksHtml =
                    colNode.children.length > 0
                      ? colNode.children.map(renderMegaLinkItem).join('')
                      : renderMegaLinkItem(colNode);
                  const showHeading = !col.hideColumnTitle && colNode.children.length > 0;
                  return `<div class="pf-mega-col">
                    ${
                      showHeading
                        ? `<div class="pf-mega-col-title">${colIcon ? `<span class="pf-mega-icon">${colIcon}</span>` : ''}<span>${escapeHtml(col.label)}</span></div>`
                        : ''
                    }
                    <div class="pf-mega-col-list">${colLinksHtml}</div>
                  </div>`;
                })
                .join('');

              const promoHtml =
                hasPromo && root.promoCard
                  ? (() => {
                      const p = root.promoCard;
                      const imgSrc =
                        p.imageUrl && /^https:\/\//i.test(p.imageUrl)
                          ? escapeHtml(p.imageUrl)
                          : PREVIEW_IMAGES[(p.imageIndex ?? 0) % PREVIEW_IMAGES.length];
                      const pHref = escapeHtml(sanitizeMegaMenuUrl(p.ctaUrl, '#'));
                      return `<div class="pf-mega-col pf-mega-col--promo">
                        <div class="pf-mega-promo-card">
                          <div class="pf-mega-promo-media"><img src="${imgSrc}" alt="${escapeHtml(p.title)}" referrerpolicy="no-referrer" /></div>
                          <div class="pf-mega-promo-eyebrow">${escapeHtml(p.eyebrow)}</div>
                          <div class="pf-mega-promo-title">${escapeHtml(p.title)}</div>
                          <p class="pf-mega-promo-desc">${escapeHtml(p.description)}</p>
                          <a href="${pHref}" class="pf-mega-cta-link">${escapeHtml(p.ctaLabel)} &rarr;</a>
                        </div>
                      </div>`;
                    })()
                  : '';

              return `<div class="pf-nav-item pf-nav-item--has-mega${hideMobileCls}" data-pf-mega-item="${escapeHtml(root.id)}" data-pf-mega-trigger="${megaCfg.triggerMode}">
                <div class="pf-nav-trigger-wrap">
                  <a href="${escapeHtml(resolvedTarget.href)}"${resolvedTarget.page ? ` data-pf-nav-page="${resolvedTarget.page}"` : ''} class="pf-nav-link${isCurrent ? ' is-active' : ''}"${isCurrent ? ' aria-current="page"' : ''}>${escapeHtml(root.label)}</a>
                  <button type="button" class="pf-mega-caret" data-pf-action="toggle-mega-menu" aria-label="Toggle ${escapeHtml(root.label)} mega menu" aria-haspopup="true" aria-expanded="false">&#9662;</button>
                </div>
                <div class="pf-mega-panel pf-mega-panel--${widthMode}" role="region" aria-label="${escapeHtml(root.label)} menu">
                  <div class="pf-mega-panel-inner" style="--pf-mega-cols:${totalCols};">
                    ${columnsHtml}
                    ${promoHtml}
                  </div>
                </div>
              </div>`;
            }

            // Standard compact nested dropdown when Mega Menu checkbox is unchecked
            const dropdownHtml = rootNode.children.map(renderMegaLinkItem).join('');
            return `<div class="pf-nav-item pf-nav-item--has-dropdown${hideMobileCls}" data-pf-mega-item="${escapeHtml(root.id)}" data-pf-mega-trigger="${megaCfg.triggerMode}">
              <div class="pf-nav-trigger-wrap">
                <a href="${escapeHtml(resolvedTarget.href)}"${resolvedTarget.page ? ` data-pf-nav-page="${resolvedTarget.page}"` : ''} class="pf-nav-link${isCurrent ? ' is-active' : ''}"${isCurrent ? ' aria-current="page"' : ''}>${escapeHtml(root.label)}</a>
                <button type="button" class="pf-mega-caret" data-pf-action="toggle-mega-menu" aria-label="Toggle ${escapeHtml(root.label)} submenu" aria-haspopup="true" aria-expanded="false">&#9662;</button>
              </div>
              <div class="pf-dropdown-panel">${dropdownHtml}</div>
            </div>`;
          })
          .join('');

        const mobileFooterUtils: string[] = [];
        if (bp.chrome.showHeaderSearch) {
          mobileFooterUtils.push(
            `<button type="button" class="pf-mobile-overlay-action" data-pf-action="toggle-search">Search Site</button>`,
          );
        }
        if (bp.ecosystem.woocommerce.enabled && bp.chrome.showHeaderCart) {
          mobileFooterUtils.push(
            `<button type="button" class="pf-mobile-overlay-action" data-pf-nav-page="shop">View Shop &amp; Cart</button>`,
          );
        }
        if (bp.darkMode.strategy !== 'off') {
          mobileFooterUtils.push(
            `<button type="button" class="pf-mobile-overlay-action" data-pf-action="toggle-color-mode" data-label-light="Switch to Light Mode" data-label-dark="Switch to Dark Mode">${useDarkPalette ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</button>`,
          );
        }

        return `
        <div class="pf-nav-shell">
          <button type="button" class="pf-mobile-menu-toggle" data-pf-action="open-mobile-menu" aria-label="Open mobile menu" aria-controls="pf-primary-mobile-nav" aria-expanded="false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            <span class="pf-mobile-menu-toggle__label">Menu</span>
          </button>
          <nav id="pf-primary-mobile-nav" class="pf-nav${navVariantClass}" aria-label="Primary navigation">
            <div class="pf-mobile-overlay-header">
              <span class="pf-mobile-overlay-brand">${escapeHtml(bp.themeName)}</span>
              <button type="button" class="pf-mobile-menu-close" data-pf-action="close-mobile-menu" aria-label="Close mobile menu">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
            <div class="pf-nav-list">${navItemsMarkup}</div>
            ${mobileFooterUtils.length > 0 ? `<div class="pf-mobile-overlay-footer">${mobileFooterUtils.join('')}</div>` : ''}
          </nav>
        </div>`;
      }
      case 'cta-button': {
        const href = sanitizeWidgetUrl(widget.url, '#contact');
        const variantClass =
          widget.styleVariant === 'outline' ? 'pf-header-cta--outline' : 'pf-header-cta--primary';
        return `<a href="${escapeHtml(href)}" data-pf-header-utility="true" class="pf-header-cta ${variantClass}">${escapeHtml(widget.label || 'Get Started')}</a>`;
      }
      case 'search': {
        if (widget.styleVariant === 'inline') {
          return `<form data-pf-header-utility="true" class="pf-header-search-inline" onsubmit="return false;"><input type="search" placeholder="${escapeHtml(widget.placeholder || 'Search site...')}" aria-label="${escapeHtml(widget.label || 'Search site')}" /></form>`;
        }
        return `<button type="button" data-pf-header-utility="true" class="pf-header-util" data-pf-action="toggle-search" aria-expanded="false">${escapeHtml(widget.label || 'Search')}</button>`;
      }
      case 'cart': {
        const cartLabel = widget.label || 'Cart';
        return `<button type="button" id="pf-header-cart" data-pf-header-utility="true" data-cart-label="${escapeHtml(cartLabel)}" class="pf-header-util" data-pf-nav-page="shop">${escapeHtml(cartLabel)} (0)</button>`;
      }
      case 'dark-toggle':
        return `<button type="button" data-pf-header-utility="true" class="pf-header-util" data-pf-action="toggle-color-mode">${useDarkPalette ? 'Light' : 'Dark'}</button>`;
      case 'social-links': {
        const channels =
          widget.items && widget.items.length > 0 ? widget.items : ['Instagram', 'LinkedIn'];
        return `<div data-pf-header-utility="true" class="pf-header-social" aria-label="Social links">${channels
          .map((ch) => `<a href="#contact" class="pf-header-social-link">${escapeHtml(ch)}</a>`)
          .join('')}</div>`;
      }
      case 'contact-info': {
        const href = sanitizeWidgetUrl(widget.url, '#contact');
        return `<a href="${escapeHtml(href)}" data-pf-header-utility="true" class="pf-header-contact">${escapeHtml(widget.label || 'hello@studio.example')}</a>`;
      }
      case 'custom-slot':
        return `<span data-pf-header-utility="true" class="pf-header-custom-slot">${escapeHtml(widget.shortcode || widget.label || 'Custom Widget')}</span>`;
    }
  };

  const zones: Record<HeaderWidgetZone, HeaderWidgetItem[]> = {
    left: headerWidgets.filter((w) => w.zone === 'left'),
    center: headerWidgets.filter((w) => w.zone === 'center'),
    right: headerWidgets.filter((w) => w.zone === 'right'),
  };

  const activeZoneCount = (['left', 'center', 'right'] as HeaderWidgetZone[]).filter(
    (z) => zones[z].length > 0,
  ).length;
  const useThreeColumnHeader =
    bp.chrome.headerLayout === 'split' ||
    (bp.chrome.headerLayout !== 'center' && activeZoneCount === 3);

  const headerZonesHtml = (['left', 'center', 'right'] as HeaderWidgetZone[])
    .map((zone) => {
      const items = zones[zone];
      if (!useThreeColumnHeader && items.length === 0) return '';
      return `<div class="pf-header-zone pf-header-zone--${zone}">${items.map(renderHeaderWidget).join('')}</div>`;
    })
    .join('');

  const toggleSearchWidget = headerWidgets.find(
    (w) => w.type === 'search' && w.styleVariant !== 'inline',
  );

  const headerLayoutClass =
    bp.chrome.headerLayout === 'center'
      ? ' pf-header-inner--center'
      : useThreeColumnHeader
        ? ' pf-header-inner--zones3'
        : '';

  const renderFooterWidget = (widget: FooterWidgetItem): string => {
    switch (widget.type) {
      case 'brand-bio':
        return `
        <div class="pf-footer-widget">
          <div class="pf-footer-heading" ${editableAttrs('themeName', 'Site Name')}>${escapeHtml(bp.themeName)}</div>
          <div class="pf-footer-copy" ${editableAttrs('footerTagline', 'Footer Tagline', true)}>${escapeHtml(widget.text || bp.footerTagline)}</div>
        </div>`;
      case 'link-list': {
        const links =
          widget.links && widget.links.length > 0
            ? widget.links
            : bp.navItems.slice(0, 4).map((label, idx) => {
                const target = resolveNavTarget(label, idx);
                return { label, url: target.href };
              });
        return `
        <div class="pf-footer-widget">
          <div class="pf-footer-heading">${escapeHtml(widget.title || 'Explore')}</div>
          <div class="pf-footer-col-links">
            ${links
              .map((link, idx) => {
                const safeUrl = sanitizeWidgetUrl(link.url, '#preview-top');
                const resolved = safeUrl.startsWith('#') ? resolveNavTarget(link.label, idx) : null;
                return `<a href="${escapeHtml(safeUrl)}"${resolved?.page ? ` data-pf-nav-page="${resolved.page}"` : ''}>${escapeHtml(link.label)}</a>`;
              })
              .join('')}
          </div>
        </div>`;
      }
      case 'newsletter':
        return `
        <div class="pf-footer-widget">
          <div class="pf-footer-heading">${escapeHtml(widget.title || 'Newsletter')}</div>
          ${widget.text ? `<p class="pf-footer-copy">${escapeHtml(widget.text)}</p>` : ''}
          <div class="pf-footer-newsletter pf-footer-newsletter--widget">
            <input id="pf-nl-input" type="email" placeholder="${escapeHtml(widget.placeholder || 'Subscribe for updates...')}" aria-label="${escapeHtml(widget.title || 'Newsletter email')}" />
            <button type="button" class="pf-btn pf-btn-primary" data-pf-action="submit-newsletter" style="min-height:38px;padding:0.45rem 0.95rem;">${escapeHtml(widget.buttonLabel || 'Subscribe')}</button>
            <span id="pf-nl-status" class="pf-inline-feedback" style="margin-top:0.2rem;width:100%;" role="status" aria-live="polite"></span>
          </div>
        </div>`;
      case 'contact-card':
        return `
        <div class="pf-footer-widget">
          <div class="pf-footer-heading">${escapeHtml(widget.title || 'Contact')}</div>
          <div class="pf-footer-contact">
            ${widget.email ? `<a href="mailto:${escapeHtml(widget.email)}">${escapeHtml(widget.email)}</a>` : ''}
            ${widget.phone ? `<a href="tel:${escapeHtml(widget.phone.replace(/[^0-9+]/g, ''))}">${escapeHtml(widget.phone)}</a>` : ''}
            ${widget.address ? `<span>${escapeHtml(widget.address)}</span>` : ''}
          </div>
        </div>`;
      case 'social-links': {
        const channels =
          widget.socialChannels && widget.socialChannels.length > 0
            ? widget.socialChannels
            : ['Instagram', 'LinkedIn', 'X'];
        return `
        <div class="pf-footer-widget">
          <div class="pf-footer-heading">${escapeHtml(widget.title || 'Follow Us')}</div>
          <div class="pf-footer-social">
            ${channels.map((ch) => `<a href="#contact" class="pf-footer-social-link">${escapeHtml(ch)}</a>`).join('')}
          </div>
        </div>`;
      }
      case 'cta-card':
        return `
        <div class="pf-footer-widget pf-footer-cta-card">
          <div class="pf-footer-heading">${escapeHtml(widget.title || 'Start a Project')}</div>
          ${widget.text ? `<p class="pf-footer-copy">${escapeHtml(widget.text)}</p>` : ''}
          <a href="${escapeHtml(sanitizeWidgetUrl(widget.buttonUrl, '#contact'))}" class="pf-btn pf-btn-primary" style="min-height:38px;padding:0.45rem 0.95rem;margin-top:0.5rem;">${escapeHtml(widget.buttonLabel || 'Get in Touch')}</a>
        </div>`;
      case 'recent-posts': {
        const count = widget.postCount ?? 3;
        const posts = bp.recentPostsItems.slice(0, count);
        return `
        <div class="pf-footer-widget">
          <div class="pf-footer-heading">${escapeHtml(widget.title || 'Latest Posts')}</div>
          <div class="pf-footer-posts">
            ${posts
              .map(
                (post) => `<a href="#showcase" class="pf-footer-post-item"><strong>${escapeHtml(post.title)}</strong><span>${escapeHtml(post.category)} &middot; ${escapeHtml(post.meta)}</span></a>`,
              )
              .join('')}
          </div>
        </div>`;
      }
      case 'custom-widget':
        return `
        <div class="pf-footer-widget">
          <div class="pf-footer-heading">${escapeHtml(widget.title || 'Custom Widget')}</div>
          ${widget.text ? `<p class="pf-footer-copy">${escapeHtml(widget.text)}</p>` : ''}
          ${widget.shortcode ? `<code class="pf-footer-shortcode">${escapeHtml(widget.shortcode)}</code>` : ''}
        </div>`;
    }
  };

  const footerColumnsHtml: string[] = [];
  for (let col = 1; col <= bp.chrome.footerColumns; col += 1) {
    const colWidgets = footerWidgets.filter((w) => w.column === col);
    footerColumnsHtml.push(
      `<div class="pf-footer-col">${
        colWidgets.length > 0
          ? colWidgets.map(renderFooterWidget).join('')
          : `<div class="pf-footer-widget"><div class="pf-footer-heading">Column ${col}</div><p class="pf-footer-copy">Drop widgets in WordPress Appearance &rarr; Widgets (footer-${col}).</p></div>`
      }</div>`,
    );
  }

  const htmlAttrs = [
    'lang="en"',
    useDarkPalette ? 'data-theme="dark"' : '',
    showRegions ? 'data-pf-regions="true"' : '',
    directEdit ? 'data-pf-edit="true"' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const bodyClasses = [
    !megaMobile.showWidgetsOnMobile ? 'pf-mobile-hide-widgets' : '',
    !megaMobile.showPromoCardsOnMobile ? 'pf-mobile-hide-promos' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cspMeta = safeBridgeToken
    ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data: blob: http: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; script-src 'unsafe-inline'; connect-src 'none'; form-action 'none';" />`
    : '';

  return `<!doctype html>
<html ${htmlAttrs}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${cspMeta}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link id="pf-google-fonts" href="${googleFontsHref}" rel="stylesheet" />
  <style id="pf-base-styles">
    :root {
      --wp-bg: ${activeColors.background};
      --wp-surface: ${activeColors.surface};
      --wp-ink: ${activeColors.ink};
      --wp-muted: ${activeColors.muted};
      --wp-primary: ${activeColors.primary};
      --wp-accent: ${activeColors.accent};
      --wp-border: ${activeColors.border};
${buildKadencePaletteCssVars(activeColors, '      ')}
      --global-content-width: ${bp.typography.containerMaxPx}px;
      --global-content-narrow-width: ${Math.min(842, Math.round(bp.typography.containerMaxPx * 0.72))}px;
      --wp-font-display: ${displayFontStack};
      --wp-font-body: ${bodyFontStack};
      --wp-base-size: ${bp.typography.baseSizePx}px;
      --wp-heading-weight: ${bp.typography.headingWeight};
      --wp-radius: ${bp.typography.radiusPx}px;
      --wp-radius-sm: ${Math.max(2, bp.typography.radiusPx - 2)}px;
      --wp-container: ${bp.typography.containerMaxPx}px;
      --wp-header-height: ${headerCfg.desktopHeightPx}px;
      --wp-header-height-mobile: ${headerCfg.mobileHeightPx}px;
      --wp-header-shrink-height: ${headerCfg.shrinkHeightPx}px;
      --wp-header-shrink-height-mobile: ${headerCfg.mobileShrinkHeightPx}px;
    }

    *, *::before, *::after { box-sizing: border-box; }

    body {
      margin: 0;
      background: var(--wp-bg);
      color: var(--wp-ink);
      font-family: var(--wp-font-body);
      font-size: var(--wp-base-size);
      line-height: 1.6;
      overflow-x: clip;
      -webkit-font-smoothing: antialiased;
    }

    h1, h2, h3 {
      font-family: var(--wp-font-display);
      font-weight: var(--wp-heading-weight);
      line-height: 1.15;
      margin: 0 0 0.75rem;
      text-wrap: balance;
    }

    .pf-container {
      max-width: ${kadence.contentContainerMode === 'full-width' ? '100%' : kadence.contentContainerMode === 'narrow' ? 'var(--global-content-narrow-width)' : 'var(--global-content-width)'};
      margin: 0 auto;
      padding: 0 clamp(1.25rem, 4vw, 2.5rem);
    }

    .pf-kadence-row {
      border-bottom: 1px solid var(--global-palette7);
      font-size: 0.78rem;
      color: var(--global-palette5);
    }
    .pf-kadence-row--top {
      background: var(--global-palette8);
      padding: 0.4rem 0;
    }
    .pf-kadence-row--bottom {
      background: var(--global-palette9);
      padding: 0.5rem 0;
    }
    .pf-kadence-row-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
    }
    .pf-footer-top-row {
      border-bottom: 1px solid var(--global-palette7);
      padding: 1.25rem 0;
      margin-bottom: 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      flex-wrap: wrap;
      font-size: 0.85rem;
      color: var(--global-palette4);
    }

    .pf-breadcrumbs {
      font-size: 0.8125rem;
      color: var(--wp-muted);
      padding-block: 0.7rem;
      border-bottom: 1px solid var(--wp-border);
      background: var(--wp-surface);
    }

    .pf-breadcrumbs a {
      color: var(--wp-ink);
      text-decoration: none;
    }

    .pf-breadcrumbs a:hover {
      color: var(--wp-primary);
      text-decoration: underline;
    }

    .pf-preview-shell {
      display: grid;
      gap: 2rem;
      align-items: start;
      padding-block: 1.5rem;
    }

    .pf-preview-shell--right-sidebar {
      grid-template-columns: minmax(0, 1fr) 280px;
    }

    .pf-preview-shell--left-sidebar {
      grid-template-columns: 280px minmax(0, 1fr);
    }

    .pf-preview-shell--left-sidebar .pf-preview-sidebar {
      order: -1;
    }

    .pf-preview-primary {
      min-width: 0;
    }

    .pf-preview-primary .pf-container {
      padding: 0;
      max-width: 100%;
    }

    .pf-preview-sidebar {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      padding-top: 1.5rem;
    }

    .pf-sidebar-widget {
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      padding: 1.15rem;
    }

    .pf-sidebar-title {
      font-size: 0.9375rem;
      margin: 0 0 0.5rem;
      color: var(--wp-ink);
    }

    .pf-sidebar-copy {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--wp-muted);
      line-height: 1.55;
    }

    .pf-sidebar-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      font-size: 0.875rem;
    }

    .pf-sidebar-list a {
      color: var(--wp-ink);
      text-decoration: none;
    }

    .pf-sidebar-list a:hover {
      color: var(--wp-primary);
      text-decoration: underline;
    }

    @media (max-width: 900px) {
      .pf-preview-shell--right-sidebar,
      .pf-preview-shell--left-sidebar {
        grid-template-columns: 1fr;
      }
      .pf-preview-shell--left-sidebar .pf-preview-sidebar {
        order: 0;
      }
    }

    .pf-announcement {
      background: var(--wp-primary);
      color: #ffffff;
      text-align: center;
      font-size: 0.75rem;
      font-weight: 500;
      padding: 0.45rem 1rem;
      max-height: 4rem;
      overflow: hidden;
      transition: max-height 180ms cubic-bezier(0.16, 1, 0.3, 1), padding 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease;
    }

    .pf-header {
      ${headerBehaviorCss}
      will-change: transform;
      transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1), background-color 180ms ease, box-shadow 180ms ease;
    }

    .pf-header.is-scrolled {
      background: color-mix(in srgb, var(--wp-bg) 96%, transparent);
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
    }

    .pf-header.is-header-hidden:not(:focus-within) {
      transform: translateY(-100%);
    }

    .pf-header-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.25rem;
      height: var(--wp-header-height);
      min-height: var(--wp-header-height);
      transition: height 180ms cubic-bezier(0.16, 1, 0.3, 1), min-height 180ms cubic-bezier(0.16, 1, 0.3, 1), padding 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .pf-header-inner--center {
      flex-direction: column;
      justify-content: center;
      height: auto;
      min-height: var(--wp-header-height);
      padding: 0.65rem 0;
      gap: 0.55rem;
    }

    .pf-header.is-scrolled[data-scroll-behavior="shrink"] .pf-header-inner {
      height: var(--wp-header-shrink-height);
      min-height: var(--wp-header-shrink-height);
    }

    .pf-header.is-scrolled[data-scroll-behavior="shrink"] .pf-header-inner--center {
      height: auto;
      min-height: var(--wp-header-shrink-height);
      padding: 0.35rem 0;
      gap: 0.35rem;
    }

    .pf-header.is-scrolled[data-scroll-behavior="shrink"] .pf-brand img,
    .pf-header.is-scrolled[data-scroll-behavior="shrink"] .pf-brand-monogram {
      transform: scale(0.88);
      transform-origin: left center;
    }

    .pf-brand img,
    .pf-brand-monogram {
      transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .pf-header .pf-kadence-row {
      max-height: 4rem;
      overflow: hidden;
      transition: max-height 180ms cubic-bezier(0.16, 1, 0.3, 1), padding 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease;
    }

    .pf-header.is-scrolled[data-hide-announcement="true"] .pf-announcement {
      max-height: 0;
      padding-top: 0;
      padding-bottom: 0;
      opacity: 0;
      pointer-events: none;
    }

    .pf-header.is-scrolled[data-hide-rows="true"] .pf-kadence-row {
      max-height: 0;
      padding-top: 0;
      padding-bottom: 0;
      opacity: 0;
      border-bottom-width: 0;
      pointer-events: none;
    }

    .pf-header [data-pf-header-utility="true"],
    .pf-header [data-pf-header-logo="true"] {
      transition: opacity 160ms ease, max-width 180ms cubic-bezier(0.16, 1, 0.3, 1);
    }

    .pf-header.is-scrolled[data-hide-utilities="true"] [data-pf-header-utility="true"] {
      opacity: 0;
      max-width: 0;
      padding-left: 0;
      padding-right: 0;
      border-width: 0;
      overflow: hidden;
      visibility: hidden;
      pointer-events: none;
    }

    .pf-header.is-scrolled[data-hide-logo="true"] [data-pf-header-logo="true"] {
      opacity: 0;
      max-width: 0;
      overflow: hidden;
      visibility: hidden;
      pointer-events: none;
    }

    @media (prefers-reduced-motion: reduce) {
      .pf-header,
      .pf-header-inner,
      .pf-announcement,
      .pf-header .pf-kadence-row,
      .pf-brand img,
      .pf-brand-monogram,
      .pf-header [data-pf-header-utility="true"],
      .pf-header [data-pf-header-logo="true"] {
        transition: none !important;
      }
    }

    .pf-header-inner--zones3 {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: center;
      gap: 1rem;
    }

    .pf-header-zone {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      flex-wrap: wrap;
      min-width: 0;
    }

    .pf-header-zone--left { justify-content: flex-start; }
    .pf-header-zone--center { justify-content: center; }
    .pf-header-zone--right { justify-content: flex-end; }
    .pf-header-inner--center .pf-header-zone { justify-content: center; }

    .pf-brand {
      font-family: var(--wp-font-display);
      font-weight: 700;
      font-size: 1.125rem;
      color: var(--wp-ink);
      text-decoration: none;
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      min-width: 0;
    }

    .pf-brand-monogram {
      width: 36px;
      height: 36px;
      border-radius: calc(var(--wp-radius-sm) + 2px);
      background: var(--wp-primary);
      color: #ffffff;
      font-family: var(--wp-font-display);
      font-weight: 700;
      font-size: 0.875rem;
      letter-spacing: 0.04em;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      user-select: none;
    }

    .pf-brand-text-stack {
      display: inline-flex;
      flex-direction: column;
      min-width: 0;
      gap: 0.1rem;
    }

    .pf-brand-title {
      line-height: 1.15;
    }

    .pf-brand-tagline {
      font-family: var(--wp-font-body);
      font-weight: 400;
      font-size: 0.72rem;
      line-height: 1.25;
      color: var(--wp-muted);
      max-width: 240px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    @media (max-width: 640px) {
      .pf-brand-tagline {
        display: none;
      }
    }

    .pf-nav {
      display: flex;
      align-items: center;
      gap: 1.25rem;
      flex-wrap: wrap;
    }

    .pf-nav-list {
      display: flex;
      align-items: center;
      gap: 1.25rem;
      flex-wrap: wrap;
    }

    .pf-nav-link {
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--wp-muted);
      text-decoration: none;
      transition: color 140ms ease;
    }

    .pf-nav-link:hover,
    .pf-nav-link.is-active { color: var(--wp-ink); }
    .pf-nav-link.is-active { font-weight: 600; }
    .pf-nav--underline .pf-nav-link {
      padding-bottom: 0.15rem;
      border-bottom: 1.5px solid transparent;
    }
    .pf-nav--underline .pf-nav-link:hover,
    .pf-nav--underline .pf-nav-link.is-active {
      border-bottom-color: var(--wp-primary);
    }

    .pf-header-cta {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 36px;
      padding: 0.35rem 0.9rem;
      border-radius: var(--wp-radius-sm);
      font-size: 0.8rem;
      font-weight: 600;
      text-decoration: none;
      white-space: nowrap;
      transition: opacity 140ms ease, border-color 140ms ease;
    }

    .pf-header-cta--primary {
      background: var(--wp-primary);
      color: #ffffff;
      border: 1px solid var(--wp-primary);
    }

    .pf-header-cta--outline {
      background: transparent;
      color: var(--wp-ink);
      border: 1px solid var(--wp-border);
    }

    .pf-header-cta:hover { opacity: 0.9; }

    .pf-header-search-inline input {
      width: 170px;
      max-width: 100%;
      min-height: 34px;
      padding: 0.3rem 0.65rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-surface);
      color: var(--wp-ink);
      font-family: var(--wp-font-body);
      font-size: 0.78rem;
    }

    .pf-header-social {
      display: inline-flex;
      align-items: center;
      gap: 0.65rem;
      flex-wrap: wrap;
    }

    .pf-header-social-link {
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--wp-muted);
      text-decoration: none;
    }

    .pf-header-social-link:hover { color: var(--wp-primary); }

    .pf-header-contact {
      font-size: 0.78rem;
      font-weight: 500;
      color: var(--wp-muted);
      text-decoration: none;
      white-space: nowrap;
    }

    .pf-header-contact:hover { color: var(--wp-ink); }

    .pf-header-custom-slot {
      font-size: 0.76rem;
      color: var(--wp-muted);
      padding: 0.25rem 0.55rem;
      border: 1px dashed var(--wp-border);
      border-radius: var(--wp-radius-sm);
      white-space: nowrap;
    }

    .pf-header-util {
      font-family: var(--wp-font-body);
      font-size: 0.72rem;
      font-weight: 600;
      color: var(--wp-ink);
      background: transparent;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      padding: 0.3rem 0.6rem;
      white-space: nowrap;
      cursor: pointer;
      font-variant-numeric: tabular-nums;
      transition: background 140ms ease, border-color 140ms ease;
    }

    .pf-header-util:hover {
      background: color-mix(in srgb, var(--wp-ink) 6%, transparent);
    }

    .pf-search-drawer {
      display: none;
      border-top: 1px solid var(--wp-border);
      background: var(--wp-surface);
      padding: 0.75rem 0;
    }

    .pf-search-drawer.is-open { display: block; }

    .pf-search-drawer input {
      width: 100%;
      max-width: 440px;
      padding: 0.5rem 0.85rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-bg);
      color: var(--wp-ink);
      font-family: var(--wp-font-body);
      font-size: 0.85rem;
    }

    .pf-section {
      padding: clamp(2.25rem, 5vw, 4rem) 0;
    }

    .pf-section-bordered {
      border-top: 1px solid var(--wp-border);
    }

    .pf-hero-grid {
      display: grid;
      ${heroGridCss}
      gap: clamp(1.75rem, 4vw, 3rem);
    }

    .pf-eyebrow {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--wp-accent);
      margin-bottom: 0.75rem;
    }

    .pf-hero-title {
      font-size: clamp(2rem, 4vw, 3.2rem);
      letter-spacing: -0.02em;
      margin-bottom: 1rem;
    }

    .pf-hero-lead {
      color: var(--wp-muted);
      font-size: 1.02rem;
      max-width: 54ch;
      margin: 0 0 1.6rem;
    }

    .pf-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    .pf-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      padding: 0.65rem 1.35rem;
      border-radius: var(--wp-radius-sm);
      font-family: var(--wp-font-body);
      font-size: 0.875rem;
      font-weight: 600;
      text-decoration: none;
      border: 1px solid transparent;
      cursor: pointer;
      transition: opacity 140ms ease, transform 140ms ease;
    }

    .pf-btn:hover { opacity: 0.92; }

    .pf-btn-primary {
      background: var(--wp-primary);
      color: #ffffff;
    }

    .pf-btn-secondary {
      background: transparent;
      color: var(--wp-ink);
      border-color: var(--wp-border);
    }

    .ss-stage {
      position: relative;
      border-radius: var(--wp-radius);
      overflow: hidden;
      border: ${ss.heroHeightMode === 'full-bleed' ? 'none' : '1px solid var(--wp-border)'};
      aspect-ratio: ${ss.aspectRatio};
      background: var(--wp-surface);
    }

    .ss-stage img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .ss-caption-bar {
      position: absolute;
      inset-inline: 0;
      bottom: 0;
      padding: 0.9rem 1.1rem;
      background: linear-gradient(180deg, transparent, rgba(15, 23, 42, 0.82));
      color: #ffffff;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      font-size: 0.8125rem;
    }

    .ss-counter { font-variant-numeric: tabular-nums; }

    .ss-controls {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
    }

    .ss-arrow {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.35);
      background: rgba(15, 23, 42, 0.45);
      color: #ffffff;
      font-size: 1rem;
      line-height: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .ss-arrow:hover { background: rgba(15, 23, 42, 0.78); }

    .ss-dots { display: flex; gap: 6px; align-items: center; }
    .ss-dot {
      width: 18px;
      height: 5px;
      padding: 0;
      border: 0;
      border-radius: 2px;
      background: rgba(255, 255, 255, 0.38);
      cursor: pointer;
    }
    .ss-dot.active { background: #ffffff; }

    /* Unified Standard Page Title Band (Zero Hero Slider) */
    .pf-page-title-band {
      background: var(--global-palette8, var(--wp-surface));
      border-bottom: 1px solid var(--global-palette7, var(--wp-border));
      padding: clamp(1.75rem, 4vw, 2.75rem) 0;
    }

    .pf-page-title-band__row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1.25rem;
    }

    .pf-page-title-band__inner {
      max-width: 44rem;
    }

    .pf-band-breadcrumbs {
      font-size: 0.78rem;
      color: var(--wp-muted);
      margin-bottom: 0.65rem;
    }

    .pf-band-breadcrumbs a {
      color: var(--wp-ink);
      text-decoration: none;
    }

    .pf-band-breadcrumbs a:hover {
      color: var(--wp-primary);
      text-decoration: underline;
    }

    .pf-page-title-band__title {
      font-size: clamp(1.85rem, 3.6vw, 2.65rem);
      line-height: 1.12;
      margin: 0 0 0.5rem;
      color: var(--global-palette3, var(--wp-ink));
    }

    .pf-page-title-band__sub {
      margin: 0;
      color: var(--global-palette5, var(--wp-muted));
      font-size: 0.95rem;
      max-width: 60ch;
    }

    .pf-page-title-band__meta {
      flex-shrink: 0;
    }

    /* Full-Width Homepage Hero Slider (front-page.php Only) */
    .pf-front-hero-fullwidth {
      width: 100%;
      max-width: 100%;
      border-bottom: 1px solid var(--global-palette7, var(--wp-border));
    }

    .pf-features-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 1.75rem;
    }

    .pf-feature-row { border-top: 1px solid var(--wp-border); padding-top: 1rem; }
    .pf-feature-metric { font-size: 0.75rem; font-weight: 600; color: var(--wp-accent); margin-bottom: 0.35rem; }
    .pf-feature-title { font-size: 1.0625rem; margin-bottom: 0.35rem; }
    .pf-feature-desc { margin: 0; font-size: 0.875rem; color: var(--wp-muted); }

    .bc-grid {
      display: grid;
      grid-template-columns: repeat(${gridCols}, minmax(0, 1fr));
      gap: ${cardGap};
    }

    .bc-card {
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .bc-media { aspect-ratio: 4 / 3; overflow: hidden; background: var(--wp-bg); }
    .bc-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .bc-body { padding: ${cardPad}; display: flex; flex-direction: column; gap: 0.4rem; }
    .bc-meta { font-size: 0.75rem; color: var(--wp-muted); }
    .bc-title { font-size: 1.0625rem; margin: 0; }
    .bc-excerpt { font-size: 0.875rem; color: var(--wp-muted); margin: 0; }

    /* Blog Index & Contact Us Templates */
    .pf-blog-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: 1.25rem;
      margin-bottom: 1.5rem;
      padding-bottom: 1.25rem;
      border-bottom: 1px solid var(--wp-border);
    }

    .pf-blog-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      margin-bottom: 1.75rem;
    }

    .pf-blog-filter {
      min-height: 36px;
      padding: 0.4rem 0.9rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-surface);
      color: var(--wp-ink);
      font-family: var(--wp-font-body);
      font-size: 0.8125rem;
      font-weight: 500;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
    }

    .pf-blog-filter:hover {
      border-color: var(--wp-primary);
      color: var(--wp-primary);
    }

    .pf-blog-filter.is-active {
      background: var(--wp-primary);
      border-color: var(--wp-primary);
      color: #ffffff;
    }

    .pf-blog-readmore {
      margin-top: auto;
      padding-top: 0.65rem;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--wp-primary);
      text-decoration: none;
    }

    .pf-blog-readmore:hover { text-decoration: underline; }

    .pf-blog-pagination {
      margin-top: 2.25rem;
      padding-top: 1.25rem;
      border-top: 1px solid var(--wp-border);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }

    .pf-blog-page-info {
      font-size: 0.8125rem;
      color: var(--wp-muted);
      font-variant-numeric: tabular-nums;
    }

    .pf-blog-page-controls {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.45rem;
    }

    .pf-page-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 36px;
      min-width: 36px;
      padding: 0.35rem 0.75rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-surface);
      color: var(--wp-ink);
      font-size: 0.8125rem;
      font-weight: 500;
      text-decoration: none;
      font-variant-numeric: tabular-nums;
    }

    .pf-page-btn.is-current {
      background: var(--wp-primary);
      border-color: var(--wp-primary);
      color: #ffffff;
      font-weight: 600;
    }

    .pf-page-btn.is-disabled {
      opacity: 0.48;
      cursor: default;
    }

    .pf-contact-grid {
      display: grid;
      grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.15fr);
      gap: clamp(1.5rem, 4vw, 2.5rem);
      align-items: start;
    }

    .pf-contact-details {
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      padding: clamp(1.35rem, 3vw, 2rem);
    }

    .pf-contact-meta-list {
      margin: 0;
      display: flex;
      flex-direction: column;
      gap: 0.95rem;
    }

    .pf-contact-meta-row {
      padding-top: 0.85rem;
      border-top: 1px solid var(--wp-border);
    }

    .pf-contact-meta-row dt {
      font-size: 0.72rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--wp-muted);
      margin-bottom: 0.2rem;
    }

    .pf-contact-meta-row dd {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 500;
      color: var(--wp-ink);
    }

    .pf-contact-meta-row dd a {
      color: var(--wp-primary);
      text-decoration: none;
    }

    .pf-contact-meta-row dd a:hover { text-decoration: underline; }

    .pf-contact-form-panel {
      min-width: 0;
    }

    /* WooCommerce Shop Preview */
    .wc-shop-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-end;
      gap: 1.25rem;
      margin-bottom: 2rem;
      padding-bottom: 1.25rem;
      border-bottom: 1px solid var(--wp-border);
    }

    .wc-toolbar-meta {
      font-size: 0.8125rem;
      color: var(--wp-muted);
      font-variant-numeric: tabular-nums;
    }

    .wc-grid {
      display: grid;
      grid-template-columns: repeat(${shopCols}, minmax(0, 1fr));
      gap: 1.75rem;
    }

    .wc-product-card {
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .wc-media {
      position: relative;
      aspect-ratio: 4 / 3;
      overflow: hidden;
      background: var(--wp-bg);
    }

    .wc-media img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .wc-onsale {
      position: absolute;
      top: 0.75rem;
      left: 0.75rem;
      background: var(--wp-accent);
      color: #ffffff;
      font-size: 0.7rem;
      font-weight: 600;
      padding: 0.25rem 0.55rem;
      border-radius: var(--wp-radius-sm);
    }

    .wc-body {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      flex: 1;
    }

    .wc-price-row {
      margin-top: auto;
      padding-top: 0.5rem;
      font-variant-numeric: tabular-nums;
    }

    .wc-price { font-size: 1rem; font-weight: 700; color: var(--wp-primary); }
    .wc-price-old { font-size: 0.85rem; color: var(--wp-muted); text-decoration: line-through; margin-right: 0.35rem; }
    .wc-btn { width: 100%; margin-top: 0.35rem; }

    /* LearnDash 3.0 Preview */
    .ld-grid {
      display: grid;
      grid-template-columns: repeat(${courseCols}, minmax(0, 1fr));
      gap: 1.75rem;
    }

    .ld-course-card {
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }

    .ld-media {
      position: relative;
      aspect-ratio: 16 / 10;
      overflow: hidden;
      background: var(--wp-bg);
    }

    .ld-media img { width: 100%; height: 100%; object-fit: cover; display: block; }

    .ld-ribbon {
      position: absolute;
      top: 0.75rem;
      left: 0.75rem;
      background: var(--wp-primary);
      color: #ffffff;
      font-size: 0.7rem;
      font-weight: 600;
      padding: 0.25rem 0.55rem;
      border-radius: var(--wp-radius-sm);
    }

    .ld-body {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      flex: 1;
    }

    .ld-progress-wrap { margin-top: auto; padding-top: 0.5rem; }
    .ld-progress-meta {
      display: flex;
      justify-content: space-between;
      font-size: 0.75rem;
      color: var(--wp-muted);
      margin-bottom: 0.35rem;
      font-variant-numeric: tabular-nums;
    }

    .ld-progress-track {
      height: 7px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--wp-ink) 10%, var(--wp-surface));
      overflow: hidden;
    }

    .ld-progress-fill {
      height: 100%;
      background: var(--wp-primary);
      border-radius: 999px;
    }

    .ld-btn { width: 100%; margin-top: 0.65rem; }

    .ld-syllabus-box {
      margin-top: 2.25rem;
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      overflow: hidden;
    }

    .ld-syllabus-head {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--wp-border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
    }

    .ld-lesson-row {
      padding: 0.9rem 1.25rem;
      border-top: 1px solid var(--wp-border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      font-size: 0.875rem;
    }

    .ld-lesson-row:first-of-type { border-top: 0; }
    .ld-status-done { font-size: 0.75rem; font-weight: 600; color: #16a34a; }
    .ld-status-active { font-size: 0.75rem; font-weight: 600; color: var(--wp-primary); }

    /* FormaForge Preview */
    .ff-wrap { max-width: 720px; margin: 0 auto; }
    .ff-form {
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      padding: clamp(1.25rem, 3vw, 2rem);
      display: grid;
      gap: 1rem;
    }

    .ff-steps {
      display: flex;
      gap: 1rem;
      font-size: 0.75rem;
      color: var(--wp-muted);
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--wp-border);
    }

    .ff-steps strong { color: var(--wp-primary); }
    .ff-field { display: flex; flex-direction: column; gap: 0.35rem; }
    .ff-label { font-size: 0.8125rem; font-weight: 600; color: var(--wp-ink); }
    .ff-control {
      width: 100%;
      padding: 0.65rem 0.8rem;
      font-family: var(--wp-font-body);
      font-size: 0.875rem;
      color: var(--wp-ink);
      ${inputStyleCss}
    }

    .ff-submit {
      align-self: flex-start;
      min-height: 44px;
      padding: 0.7rem 1.45rem;
      background: var(--wp-primary);
      color: #ffffff;
      border: 0;
      border-radius: var(--wp-radius-sm);
      font-family: var(--wp-font-body);
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
    }

    .pf-inline-feedback {
      display: none;
      margin-top: 0.65rem;
      font-size: 0.8125rem;
      font-weight: 500;
      color: var(--wp-primary);
    }

    .pf-inline-feedback.is-visible { display: block; }

    .pf-footer {
      border-top: 1px solid var(--wp-border);
      background: var(--wp-surface);
      padding: 2.5rem 0 1.75rem;
      font-size: 0.8125rem;
      color: var(--wp-muted);
    }

    .pf-footer-grid {
      display: grid;
      grid-template-columns: repeat(${bp.chrome.footerColumns}, minmax(0, 1fr));
      gap: 1.75rem;
      padding-bottom: 1.5rem;
    }

    .pf-footer-col {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
      min-width: 0;
    }

    .pf-footer-widget {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .pf-footer-heading {
      font-family: var(--wp-font-display);
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--wp-ink);
      margin-bottom: 0.2rem;
    }

    .pf-footer-copy {
      margin: 0;
      font-size: 0.8125rem;
      color: var(--wp-muted);
      line-height: 1.55;
    }

    .pf-footer-col-links,
    .pf-footer-contact,
    .pf-footer-posts {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
    }

    .pf-footer-col-links a,
    .pf-footer-contact a {
      color: var(--wp-muted);
      text-decoration: none;
    }

    .pf-footer-col-links a:hover,
    .pf-footer-contact a:hover {
      color: var(--wp-ink);
    }

    .pf-footer-social {
      display: flex;
      flex-wrap: wrap;
      gap: 0.45rem;
    }

    .pf-footer-social-link {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--wp-ink);
      text-decoration: none;
      padding: 0.25rem 0.55rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
    }

    .pf-footer-social-link:hover { border-color: var(--wp-primary); color: var(--wp-primary); }

    .pf-footer-cta-card {
      padding: 1rem;
      background: var(--wp-bg);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
    }

    .pf-footer-post-item {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      text-decoration: none;
      color: var(--wp-ink);
      padding-bottom: 0.45rem;
      border-bottom: 1px solid var(--wp-border);
    }

    .pf-footer-post-item:last-child { border-bottom: 0; padding-bottom: 0; }
    .pf-footer-post-item strong { font-size: 0.8rem; font-weight: 600; }
    .pf-footer-post-item span { font-size: 0.72rem; color: var(--wp-muted); }

    .pf-footer-shortcode {
      display: inline-block;
      margin-top: 0.25rem;
      padding: 0.25rem 0.45rem;
      background: var(--wp-bg);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      font-size: 0.72rem;
      color: var(--wp-ink);
    }

    .pf-footer-newsletter {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      padding: 1rem 0;
      border-top: 1px solid var(--wp-border);
    }

    .pf-footer-newsletter--widget {
      padding: 0.35rem 0 0;
      border-top: 0;
    }

    .pf-footer-newsletter input {
      min-height: 38px;
      padding: 0.45rem 0.75rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-bg);
      color: var(--wp-ink);
      font-size: 0.8125rem;
      flex: 1 1 150px;
      min-width: 0;
    }

    .pf-footer-bottom {
      padding-top: 1rem;
      border-top: 1px solid var(--wp-border);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.75rem;
    }

    /* Live toggleable Plugin Region outlines */
    .pf-region-outline {
      outline: none;
      outline-offset: 6px;
      position: relative;
    }

    .pf-region-tag {
      display: none;
      margin-bottom: 0.75rem;
      padding: 0.25rem 0.6rem;
      background: #2563EB;
      color: #ffffff;
      font-family: ui-monospace, monospace;
      font-size: 0.7rem;
      border-radius: 4px;
    }

    html[data-pf-regions="true"] .pf-region-outline {
      outline: 2px dashed #2563EB;
    }

    html[data-pf-regions="true"] .pf-region-tag {
      display: inline-block;
    }

    /* Direct Edit inline hover & active visual framing */
    html[data-pf-edit="true"] [data-pf-field] {
      cursor: text !important;
      outline: 1px dashed rgba(37, 99, 235, 0.38);
      outline-offset: 3px;
      border-radius: 3px;
      transition: outline-color 140ms ease, background-color 140ms ease;
    }

    html[data-pf-edit="true"] [data-pf-field]:hover {
      outline: 1.5px solid #2563EB;
      background-color: rgba(37, 99, 235, 0.06);
    }

    html[data-pf-edit="true"] [data-pf-field][data-pf-editing="true"] {
      outline: 2px solid #2563EB;
      outline-offset: 4px;
      background-color: rgba(37, 99, 235, 0.08);
    }

    /* WordPress-Style Mega Menu & Dropdown Panels */
    .pf-nav {
      position: static;
    }
    .pf-nav-item {
      position: relative;
      display: inline-flex;
      align-items: center;
    }
    .pf-nav-item--has-mega {
      position: static;
    }
    .pf-nav-trigger-wrap {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 0.2rem;
    }
    .pf-nav-trigger-wrap::after {
      content: '';
      position: absolute;
      left: -14px;
      right: -14px;
      top: 100%;
      height: 44px;
      background: transparent;
      pointer-events: none;
    }
    .pf-mega-caret {
      border: 0;
      background: transparent;
      color: var(--wp-muted);
      font-size: 0.72rem;
      line-height: 1;
      padding: 0.25rem 0.2rem;
      cursor: pointer;
      border-radius: 4px;
      transition: transform 160ms ease, color 160ms ease;
    }
    .pf-mega-caret:hover,
    .pf-nav-item.is-mega-open .pf-mega-caret,
    .pf-nav-item.is-mega-hover .pf-mega-caret {
      color: var(--wp-primary);
    }
    .pf-nav-item.is-mega-open .pf-mega-caret,
    .pf-nav-item.is-mega-hover .pf-mega-caret {
      transform: rotate(180deg);
    }

    .pf-mega-panel {
      position: absolute;
      left: 0;
      right: 0;
      top: 100%;
      z-index: 60;
      padding: 0.5rem 1.25rem 0;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transform: translateY(6px);
      transition: opacity 170ms cubic-bezier(0.16, 1, 0.3, 1), transform 170ms cubic-bezier(0.16, 1, 0.3, 1), visibility 170ms ease;
    }
    .pf-mega-panel::before {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      top: -28px;
      height: 32px;
      background: transparent;
    }
    .pf-mega-panel--full {
      padding: 0;
    }
    .pf-mega-panel--auto .pf-mega-panel-inner {
      max-width: 780px;
    }
    .pf-mega-panel-inner {
      width: min(100%, var(--wp-container));
      margin: 0 auto;
      background: var(--wp-surface);
      color: var(--wp-ink);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      box-shadow: 0 20px 44px -18px rgba(15, 23, 42, 0.22);
      padding: 1.35rem 1.5rem;
      display: grid;
      grid-template-columns: repeat(var(--pf-mega-cols, 3), minmax(0, 1fr));
      gap: 1.5rem;
      text-align: left;
    }
    .pf-mega-panel--full .pf-mega-panel-inner {
      width: 100%;
      border-radius: 0;
      border-left: 0;
      border-right: 0;
      padding: 1.5rem max(1.5rem, calc((100% - var(--wp-container)) / 2));
    }

    /* Desktop-only: hide mobile overlay chrome */
    .pf-mobile-menu-toggle,
    .pf-mobile-overlay-header,
    .pf-mobile-overlay-footer {
      display: none;
    }

    @media (min-width: ${megaMobile.mobileBreakpointPx}px) and (hover: hover) and (pointer: fine) {
      .pf-nav-item--has-mega[data-pf-mega-trigger="hover-click"]:hover > .pf-nav-trigger-wrap::after,
      .pf-nav-item--has-mega[data-pf-mega-trigger="hover-click"].is-mega-hover > .pf-nav-trigger-wrap::after,
      .pf-nav-item--has-mega[data-pf-mega-trigger="hover-click"].is-mega-open > .pf-nav-trigger-wrap::after,
      .pf-nav-item--has-mega[data-pf-mega-trigger="hover-click"].is-mega-pinned > .pf-nav-trigger-wrap::after,
      .pf-nav-item--has-dropdown[data-pf-mega-trigger="hover-click"]:hover > .pf-nav-trigger-wrap::after,
      .pf-nav-item--has-dropdown[data-pf-mega-trigger="hover-click"].is-mega-hover > .pf-nav-trigger-wrap::after,
      .pf-nav-item--has-dropdown[data-pf-mega-trigger="hover-click"].is-mega-open > .pf-nav-trigger-wrap::after {
        pointer-events: auto;
      }
      .pf-nav-item--has-mega[data-pf-mega-trigger="hover-click"]:hover .pf-mega-panel,
      .pf-nav-item--has-mega[data-pf-mega-trigger="hover-click"]:focus-within .pf-mega-panel,
      .pf-nav-item--has-mega[data-pf-mega-trigger="hover-click"].is-mega-hover .pf-mega-panel {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: translateY(0);
      }
      .pf-nav-item--has-dropdown[data-pf-mega-trigger="hover-click"]:hover .pf-dropdown-panel,
      .pf-nav-item--has-dropdown[data-pf-mega-trigger="hover-click"]:focus-within .pf-dropdown-panel,
      .pf-nav-item--has-dropdown[data-pf-mega-trigger="hover-click"].is-mega-hover .pf-dropdown-panel {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: translateY(0);
      }
    }

    .pf-nav-item--has-mega.is-mega-hover .pf-mega-panel,
    .pf-nav-item--has-mega.is-mega-open .pf-mega-panel,
    .pf-nav-item--has-mega.is-mega-pinned .pf-mega-panel {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
      transform: translateY(0);
    }

    .pf-dropdown-panel {
      position: absolute;
      top: calc(100% + 0.45rem);
      left: 0;
      min-width: 240px;
      background: var(--wp-surface);
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius);
      box-shadow: 0 16px 32px -14px rgba(15, 23, 42, 0.2);
      padding: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      z-index: 60;
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transform: translateY(6px);
      transition: opacity 160ms ease, transform 160ms ease, visibility 160ms ease;
    }
    .pf-dropdown-panel::before {
      content: '';
      position: absolute;
      left: -12px;
      right: -12px;
      top: -24px;
      height: 28px;
      background: transparent;
    }
    .pf-nav-item--has-dropdown.is-mega-hover .pf-dropdown-panel,
    .pf-nav-item--has-dropdown.is-mega-open .pf-dropdown-panel {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
      transform: translateY(0);
    }

    .pf-mega-col {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
      min-width: 0;
    }
    .pf-mega-col-title {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--wp-ink);
      padding-bottom: 0.45rem;
      border-bottom: 1px solid var(--wp-border);
    }
    .pf-mega-col-list {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }
    .pf-mega-link {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      padding: 0.45rem 0.55rem;
      border-radius: var(--wp-radius-sm);
      text-decoration: none;
      color: var(--wp-ink);
      transition: background-color 140ms ease, color 140ms ease;
    }
    .pf-mega-link:hover {
      background: color-mix(in srgb, var(--wp-primary) 7%, transparent);
    }
    .pf-mega-link-head {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      min-width: 0;
    }
    .pf-mega-icon {
      display: inline-flex;
      align-items: center;
      color: var(--wp-primary);
      flex-shrink: 0;
    }
    .pf-mega-link-title {
      font-size: 0.84rem;
      font-weight: 600;
      color: var(--wp-ink);
      line-height: 1.3;
    }
    .pf-mega-link:hover .pf-mega-link-title {
      color: var(--wp-primary);
    }
    .pf-mega-badge {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      color: var(--wp-accent);
      margin-left: auto;
      white-space: nowrap;
    }
    .pf-mega-link-desc {
      font-size: 0.75rem;
      color: var(--wp-muted);
      line-height: 1.45;
    }

    .pf-mega-featured-card {
      display: flex;
      gap: 0.65rem;
      align-items: flex-start;
      padding: 0.55rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-bg);
      text-decoration: none;
      color: var(--wp-ink);
      overflow: hidden;
      transition: border-color 140ms ease;
    }
    .pf-mega-featured-card:hover {
      border-color: var(--wp-primary);
    }
    .pf-mega-featured-thumb {
      width: 52px;
      height: 44px;
      border-radius: calc(var(--wp-radius-sm) * 0.75);
      overflow: hidden;
      flex-shrink: 0;
      background: var(--wp-border);
    }
    .pf-mega-featured-thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .pf-mega-featured-body {
      min-width: 0;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 0.18rem;
    }
    .pf-mega-featured-card .pf-mega-link-head {
      flex-wrap: wrap;
      row-gap: 0.15rem;
    }
    .pf-mega-featured-card .pf-mega-badge {
      margin-left: 0;
    }

    .pf-mega-promo-card,
    .pf-mega-widget {
      padding: 0.9rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-bg);
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }
    .pf-mega-promo-media {
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: calc(var(--wp-radius-sm) * 0.75);
      overflow: hidden;
      background: var(--wp-border);
    }
    .pf-mega-promo-media img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .pf-mega-promo-eyebrow,
    .pf-mega-widget-kicker {
      font-size: 0.68rem;
      font-weight: 700;
      color: var(--wp-accent);
      letter-spacing: 0.04em;
    }
    .pf-mega-promo-title,
    .pf-mega-widget-title {
      font-family: var(--wp-font-display);
      font-size: 0.92rem;
      font-weight: 700;
      color: var(--wp-ink);
      line-height: 1.25;
    }
    .pf-mega-promo-desc,
    .pf-mega-widget-copy {
      margin: 0;
      font-size: 0.76rem;
      color: var(--wp-muted);
      line-height: 1.5;
    }
    .pf-mega-cta-link {
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--wp-primary);
      text-decoration: none;
      margin-top: 0.15rem;
    }
    .pf-mega-cta-link:hover {
      text-decoration: underline;
    }
    .pf-mega-search-form,
    .pf-mega-newsletter-form {
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      margin-top: 0.2rem;
    }
    .pf-mega-search-form input,
    .pf-mega-newsletter-form input {
      width: 100%;
      min-height: 36px;
      padding: 0.4rem 0.65rem;
      border: 1px solid var(--wp-border);
      border-radius: var(--wp-radius-sm);
      background: var(--wp-surface);
      color: var(--wp-ink);
      font-size: 0.78rem;
    }
    .pf-mega-search-form .pf-btn,
    .pf-mega-newsletter-form .pf-btn {
      padding: 0.45rem 0.75rem;
      font-size: 0.76rem;
      width: 100%;
      justify-content: center;
    }
    .pf-mega-widget-status {
      display: none;
      font-size: 0.72rem;
      color: var(--wp-primary);
      font-weight: 600;
    }
    .pf-mega-recent-list {
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }
    .pf-mega-recent-item {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      padding-bottom: 0.45rem;
      border-bottom: 1px solid var(--wp-border);
      text-decoration: none;
      color: var(--wp-ink);
    }
    .pf-mega-recent-item:last-child {
      border-bottom: 0;
      padding-bottom: 0;
    }
    .pf-mega-recent-item strong {
      font-size: 0.78rem;
      line-height: 1.3;
    }
    .pf-mega-recent-item span {
      font-size: 0.7rem;
      color: var(--wp-muted);
    }
    .pf-mega-recent-item:hover strong {
      color: var(--wp-primary);
    }

    @media (max-width: 820px) {
      .pf-hero-grid, .pf-features-grid, .pf-contact-grid { grid-template-columns: 1fr; }
      .bc-grid, .wc-grid, .ld-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .pf-footer-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .pf-header-inner--zones3 { display: flex; flex-wrap: wrap; justify-content: space-between; }
      .pf-mega-panel-inner { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }

    @media (max-width: 640px) {
      .pf-header-inner {
        flex-wrap: wrap;
        padding: 0.45rem 0;
        row-gap: 0.5rem;
        height: auto;
        min-height: var(--wp-header-height-mobile);
      }
      .pf-header.is-scrolled[data-scroll-behavior="shrink"] .pf-header-inner {
        height: auto;
        min-height: var(--wp-header-shrink-height-mobile);
        padding: 0.3rem 0;
      }
      .pf-header-inner--center {
        flex-direction: column;
      }
      .pf-header-zone {
        width: 100%;
        justify-content: flex-start;
      }
      .pf-header-inner--center .pf-header-zone {
        justify-content: center;
      }
    }

    @media (max-width: ${megaMobile.mobileBreakpointPx - 1}px) {
      .pf-mobile-menu-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.4rem;
        min-width: 44px;
        min-height: 44px;
        padding: 0.45rem 0.8rem;
        border: 1px solid var(--wp-border);
        border-radius: var(--wp-radius-sm);
        background: var(--wp-surface);
        color: var(--wp-ink);
        font-size: 0.875rem;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background-color 150ms ease, border-color 150ms ease;
      }
      .pf-mobile-menu-toggle:hover,
      .pf-mobile-menu-toggle:focus-visible {
        border-color: var(--wp-primary);
        color: var(--wp-primary);
      }

      /* Release header transform/backdrop-filter stacking context while overlay is open */
      body.pf-mobile-menu-open .pf-header {
        transform: none !important;
        will-change: auto !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
        z-index: 9999 !important;
      }

      .pf-nav {
        position: fixed;
        inset: 0;
        z-index: 9999;
        width: 100%;
        height: 100dvh;
        background: color-mix(in srgb, var(--wp-surface) 98%, transparent);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        color: var(--wp-ink);
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 0;
        flex-wrap: nowrap;
        overflow: hidden;
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
        transform: translateY(-10px);
        transition: opacity 180ms cubic-bezier(0.16, 1, 0.3, 1), transform 180ms cubic-bezier(0.16, 1, 0.3, 1), visibility 180ms ease;
      }
      .pf-nav.is-mobile-open,
      body.pf-mobile-menu-open .pf-nav {
        opacity: 1;
        visibility: visible;
        pointer-events: auto;
        transform: translateY(0);
      }

      .pf-mobile-overlay-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 1rem;
        min-height: 60px;
        padding: 0.85rem 1.75rem;
        border-bottom: 1px solid var(--wp-border);
        background: var(--wp-surface);
        flex-shrink: 0;
      }
      .pf-mobile-overlay-brand {
        font-family: var(--wp-font-display);
        font-size: 1.0625rem;
        font-weight: 700;
        color: var(--wp-ink);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pf-mobile-menu-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 44px;
        min-height: 44px;
        border: 1px solid var(--wp-border);
        border-radius: var(--wp-radius-sm);
        background: var(--wp-bg);
        color: var(--wp-ink);
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
      }
      .pf-mobile-menu-close:hover,
      .pf-mobile-menu-close:focus-visible {
        border-color: var(--wp-primary);
        color: var(--wp-primary);
      }

      .pf-nav-list {
        flex: 1 1 auto;
        width: 100%;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        padding: 0.5rem 1.75rem 2rem;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 0;
        flex-wrap: nowrap;
      }

      .pf-nav-item,
      .pf-nav-item--has-mega,
      .pf-nav-item--has-dropdown {
        position: static;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        width: 100%;
        border-bottom: 1px solid var(--wp-border);
      }
      .pf-nav-item:last-child {
        border-bottom: 0;
      }

      .pf-nav-trigger-wrap {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        min-height: 52px;
        gap: 0.5rem;
      }
      .pf-nav-trigger-wrap::after,
      .pf-mega-panel::before,
      .pf-dropdown-panel::before {
        display: none;
      }

      .pf-nav-item > .pf-nav-link,
      .pf-nav-trigger-wrap > .pf-nav-link {
        display: flex;
        align-items: center;
        flex: 1;
        min-height: 52px;
        padding: 0.6rem 0;
        font-size: 1.0625rem;
        font-weight: 600;
        color: var(--wp-ink);
        border-bottom: 0 !important;
      }
      .pf-nav-item.is-mega-open > .pf-nav-trigger-wrap > .pf-nav-link {
        color: var(--wp-primary);
      }

      .pf-mega-caret {
        min-width: 44px;
        min-height: 44px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--wp-radius-sm);
        background: color-mix(in srgb, var(--wp-ink) 5%, transparent);
        color: var(--wp-ink);
        font-size: 0.9rem;
        flex-shrink: 0;
      }
      .pf-nav-item.is-mega-open > .pf-nav-trigger-wrap > .pf-mega-caret {
        background: color-mix(in srgb, var(--wp-primary) 12%, transparent);
        color: var(--wp-primary);
      }

      .pf-mega-panel,
      .pf-dropdown-panel {
        position: static;
        left: auto;
        right: auto;
        top: auto;
        width: 100%;
        min-width: 0;
        max-height: none;
        padding: 0 0 1rem;
        margin: 0;
        border: 0;
        background: transparent;
        box-shadow: none;
        opacity: 1;
        visibility: inherit;
        pointer-events: auto;
        transform: none !important;
        display: none;
      }
      .pf-nav-item.is-mega-open > .pf-mega-panel,
      .pf-nav-item.is-mega-pinned > .pf-mega-panel,
      .pf-nav-item.is-mega-open > .pf-dropdown-panel {
        display: block;
      }

      .pf-mega-panel-inner {
        width: 100%;
        max-width: none;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 1rem;
        align-items: start;
        padding: 1rem;
        border: 1px solid var(--wp-border);
        border-radius: var(--wp-radius-sm);
        background: var(--wp-bg);
        box-shadow: none;
      }
      .pf-mega-panel-inner > .pf-mega-col {
        min-width: 0;
      }
      .pf-mega-panel-inner > .pf-mega-col:last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
      .pf-mega-panel--full .pf-mega-panel-inner {
        padding: 1rem;
        border: 1px solid var(--wp-border);
        border-radius: var(--wp-radius-sm);
      }
      .pf-mega-link {
        min-height: 44px;
        justify-content: center;
        padding: 0.55rem 0.65rem;
      }
      .pf-mega-promo-card,
      .pf-mega-widget {
        padding: 0.75rem;
        gap: 0.4rem;
      }
      .pf-mega-promo-media {
        max-height: 120px;
      }
      .pf-mega-search-form input,
      .pf-mega-newsletter-form input,
      .pf-mega-search-form .pf-btn,
      .pf-mega-newsletter-form .pf-btn {
        min-height: 44px;
      }

      .pf-mobile-overlay-footer {
        display: flex;
        flex-wrap: wrap;
        gap: 0.65rem;
        padding: 0.9rem 1.75rem;
        border-top: 1px solid var(--wp-border);
        background: var(--wp-surface);
        flex-shrink: 0;
      }
      .pf-mobile-overlay-action {
        flex: 1 1 140px;
        min-height: 44px;
        padding: 0.55rem 0.9rem;
        border: 1px solid var(--wp-border);
        border-radius: var(--wp-radius-sm);
        background: var(--wp-bg);
        color: var(--wp-ink);
        font-family: var(--wp-font-body);
        font-size: 0.8125rem;
        font-weight: 600;
        cursor: pointer;
      }
      .pf-mobile-overlay-action:hover {
        border-color: var(--wp-primary);
        color: var(--wp-primary);
      }

      .pf-hide-mobile {
        display: none !important;
      }
      body.pf-mobile-hide-widgets .pf-mega-widget,
      body.pf-mobile-hide-widgets .pf-mega-col--widget {
        display: none !important;
      }
      body.pf-mobile-hide-promos .pf-mega-col--promo,
      body.pf-mobile-hide-promos .pf-mega-promo-card,
      body.pf-mobile-hide-promos .pf-mega-widget--promo {
        display: none !important;
      }
    }

    @media (max-width: ${Math.min(639, Math.max(320, megaMobile.mobileBreakpointPx - 1))}px) {
      .pf-mobile-overlay-header {
        padding: 0.75rem 1.25rem;
      }
      .pf-nav-list {
        padding: 0.5rem 1.25rem 1.75rem;
      }
      .pf-mobile-overlay-footer {
        padding: 0.85rem 1.25rem;
      }
      .pf-mega-panel-inner,
      .pf-mega-panel--full .pf-mega-panel-inner {
        grid-template-columns: minmax(0, 1fr);
        gap: 0.85rem;
        padding: 0.85rem;
      }
    }

    @media (hover: none), (pointer: coarse) {
      .pf-mega-caret {
        min-width: 44px;
        min-height: 44px;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .pf-mega-panel,
      .pf-dropdown-panel,
      .pf-mega-caret {
        transition: none;
      }
    }

    @media (max-width: 520px) {
      .bc-grid, .wc-grid, .ld-grid, .pf-footer-grid { grid-template-columns: 1fr; }
    }
  </style>
  <style id="pf-live-custom-css">${customCss}</style>
</head>
<body id="preview-top" data-pf-page="${page}" data-pf-mobile-breakpoint="${megaMobile.mobileBreakpointPx}"${bodyClasses ? ` class="${bodyClasses}"` : ''}>
  <header class="pf-header" data-scroll-behavior="${headerCfg.scrollBehavior}" data-hide-announcement="${headerCfg.hideOnScroll.announcementBar ? 'true' : 'false'}" data-hide-rows="${headerCfg.hideOnScroll.secondaryRows ? 'true' : 'false'}" data-hide-utilities="${headerCfg.hideOnScroll.utilities ? 'true' : 'false'}" data-hide-logo="${headerCfg.hideOnScroll.logo ? 'true' : 'false'}">
    ${
      bp.chrome.showAnnouncementBar
        ? `<div class="pf-announcement" ${editableAttrs('chrome.announcementText', 'Announcement Bar')}>${escapeHtml(bp.chrome.announcementText)}</div>`
        : ''
    }
    ${
      kadence.headerRows.topRowEnabled
        ? `<div class="pf-kadence-row pf-kadence-row--top"><div class="pf-container pf-kadence-row-inner"><span>${escapeHtml(bp.hero.eyebrow)}</span><span>${escapeHtml(bp.themeName)} · Header Top Row</span></div></div>`
        : ''
    }
    ${
      kadence.headerRows.mainRowEnabled
        ? `<div class="pf-container pf-header-inner${headerLayoutClass}">${headerZonesHtml}</div>`
        : ''
    }
    ${
      kadence.headerRows.bottomRowEnabled
        ? `<div class="pf-kadence-row pf-kadence-row--bottom"><div class="pf-container pf-kadence-row-inner"><span>Quick Sections: ${bp.navItems.slice(0, 4).map(escapeHtml).join(' · ')}</span><span>Header Bottom Row</span></div></div>`
        : ''
    }
    ${
      toggleSearchWidget
        ? `<div id="pf-search-drawer" class="pf-search-drawer">
            <div class="pf-container">
              <input type="search" placeholder="${escapeHtml(toggleSearchWidget.placeholder || `Search ${bp.themeName}...`)}" aria-label="Search site" />
            </div>
          </div>`
        : ''
    }
  </header>

  ${breadcrumbHtml}
  ${topBandHtml}
  <main>${previewMainHtml}</main>

  <footer class="pf-footer">
    <div class="pf-container">
      ${
        kadence.footerRows.topRowEnabled
          ? `<div class="pf-footer-top-row"><strong>${escapeHtml(bp.themeName)}</strong><span>${escapeHtml(bp.footerTagline)} · Footer Top Row</span></div>`
          : ''
      }
      ${
        kadence.footerRows.middleRowEnabled
          ? `<div class="pf-footer-grid">${footerColumnsHtml.join('')}</div>`
          : ''
      }
      ${
        kadence.footerRows.bottomRowEnabled
          ? `<div class="pf-footer-bottom">
              <span>&copy; ${new Date().getFullYear()} ${escapeHtml(bp.themeName)}</span>
              <span>Kadence 3-Row Footer · ${bp.chrome.footerColumns} Columns · <span id="pf-footer-mode-label">${useDarkPalette ? 'Dark Mode' : 'Light Mode'}</span></span>
            </div>`
          : ''
      }
    </div>
  </footer>
  ${safeBridgeToken ? buildPreviewRuntimeScript(safeBridgeToken, slideImages, ss.aspectRatio) : ''}
</body>
</html>`;
}
