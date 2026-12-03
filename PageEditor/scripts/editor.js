;(function () {
  'use strict'

  // ========== 数据文件自加载兜底 ==========
  // demo.html 等直接 <script src="scripts/editor.js"> 的页面不会经过 bootstrap/site-preview 的注入链，
  // 三个数据文件（icons / en / style-panel）可能未加载，这里自动补齐后再进入初始化。
  var SELF_SRC = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src) || ''
  function dataFileUrl(rel) {
    var url = rel
    if (SELF_SRC) {
      try { url = new URL(rel, SELF_SRC).href } catch (eUrl) {}
    }
    // 数据文件（词典/图标/schema）内容会随版本更新，加时间戳防缓存。
    try { var u = new URL(url, location.href); u.searchParams.set('v', Date.now()); url = u.href } catch (eV) {}
    return url
  }
  function ensureDataFiles(done) {
    var fired = false
    function finish() { if (!fired) { fired = true; done() } }
    var need = []
    if (!window.__VE_ICONS) need.push('../assets/editor/data/icons.js')
    if (!window.__VE_EN) need.push('../assets/editor/lang/en.js')
    if (!window.__VE_STYLE_GROUPS || !window.__VE_STYLE_CONST) need.push('../assets/editor/data/style-panel.js')
    if (!need.length || !SELF_SRC) { finish(); return }
    var settled = 0
    need.forEach(function (rel) {
      var el = document.createElement('script')
      el.async = false
      el.src = dataFileUrl(rel)
      el.setAttribute('data-ve', '1')
      function settle() { settled++; if (settled >= need.length) finish() }
      el.onload = settle
      el.onerror = settle
      document.head.appendChild(el)
    })
    setTimeout(finish, 8000)
  }

  function boot() {

  var VERSION = '0.9.0'
  var PREFIX = '__ve'
  var Z = 999990

  var state = { active: false, selected: null, hovered: null, textEditing: null, textFlow: false, dragMode: false, history: [], future: [], pages: [], pageMode: 'scroll', currentPage: 0, restoring: false, layoutOpen: false, dragging: null, dragCandidate: null, dropTarget: null, dropBefore: false, toolbarPos: null, toolbarDragging: false, panelSide: 'right', panelTab: 'style', sharedScopeEnabled: false, contentCollapsed: false, opsCollapsed: false, linkCollapsed: false, panelListsCollapsed: false, styleEditMode: 'default', showStyleChanges: true, aiOps: [], siteCssChanges: [], _hoverIdSeq: 0, fileHandle: null, fileHandleName: '', fileHandleWritable: false, saveForcePicker: false }
  var dom = {}
  var DRAFT_KEY = PREFIX + '-page-draft'
  var SESSIONS_KEY = 'pageeditor_sessions'
  var MAX_SESSIONS = 12
  var _draftSaveTimer = null
  var _skipDraftSave = false

  function each(list, fn) { Array.prototype.forEach.call(list, fn) }
  function removeNode(node) { if (node && node.parentNode) node.parentNode.removeChild(node) }
  function hasPrefix(value, prefix) { return String(value).slice(0, prefix.length) === prefix }
  function hexByte(value) {
    var hex = (+value).toString(16)
    return hex.length < 2 ? '0' + hex : hex
  }

  // ========== Icons（已外置：assets/editor/data/icons.js）==========
  var ICONS = window.__VE_ICONS || {}
  if (!window.__VE_ICONS || !window.__VE_EN || !window.__VE_STYLE_GROUPS) {
    try {
      console.warn('[PageEditor] 数据文件未预加载，正在自动补齐（assets/editor/data/icons.js、assets/editor/lang/en.js、assets/editor/data/style-panel.js）')
    } catch (eWarn) {}
  }
  var ICON_EDIT = ICONS.EDIT, ICON_X = ICONS.X, ICON_COLLAPSE = ICONS.COLLAPSE, ICON_DIALOG_CLOSE = ICONS.DIALOG_CLOSE
  var ICON_UNDO = ICONS.UNDO, ICON_REDO = ICONS.REDO
  var ICON_RELOAD = ICONS.RELOAD, ICON_HOME = ICONS.HOME, ICON_WORKBENCH = ICONS.WORKBENCH, ICON_PAGE = ICONS.PAGE
  var ICON_LAYOUT = ICONS.LAYOUT, ICON_TEXT = ICONS.TEXT, ICON_DRAG = ICONS.DRAG, ICON_CHEVRON_LEFT = ICONS.CHEVRON_LEFT
  var ICON_CHEVRON_RIGHT = ICONS.CHEVRON_RIGHT, ICON_COPY = ICONS.COPY, ICON_MOVE_UP = ICONS.MOVE_UP, ICON_MOVE_DOWN = ICONS.MOVE_DOWN
  var ICON_TRASH = ICONS.TRASH, ICON_DOWNLOAD = ICONS.DOWNLOAD, ICON_SAVE = ICONS.SAVE, ICON_CAPTURE = ICONS.CAPTURE
  var ICON_GRIP = ICONS.GRIP, ICON_CHEVRON_DOWN = ICONS.CHEVRON_DOWN, ICON_CHEVRON_UP = ICONS.CHEVRON_UP, ICON_STEP_UP = ICONS.STEP_UP
  var ICON_STEP_DOWN = ICONS.STEP_DOWN, ICON_LAYERS = ICONS.LAYERS, ICON_BULB = ICONS.BULB, ICON_RESET = ICONS.RESET
  var ICON_IMG_UPLOAD = ICONS.IMG_UPLOAD, ICON_IMG_PASTE = ICONS.IMG_PASTE, ICON_IMG_DOWNLOAD = ICONS.IMG_DOWNLOAD, ICON_CLEAR_PROP = ICONS.CLEAR_PROP
  var ICON_G_OPS = ICONS.G_OPS, ICON_G_CONTENT = ICONS.G_CONTENT, ICON_G_LINK = ICONS.G_LINK, ICON_G_TEXT = ICONS.G_TEXT
  var ICON_G_SIZE = ICONS.G_SIZE, ICON_G_BG = ICONS.G_BG, ICON_G_SPACE = ICONS.G_SPACE, ICON_G_POS = ICONS.G_POS
  var ICON_G_BORDER = ICONS.G_BORDER, ICON_BORDER_ALL = ICONS.BORDER_ALL, ICON_BORDER_TOP = ICONS.BORDER_TOP, ICON_BORDER_RIGHT = ICONS.BORDER_RIGHT
  var ICON_BORDER_BOTTOM = ICONS.BORDER_BOTTOM, ICON_BORDER_LEFT = ICONS.BORDER_LEFT, ICON_G_FONT = ICONS.G_FONT, ICON_G_LAYOUT = ICONS.G_LAYOUT
  var ICON_G_SHADOW = ICONS.G_SHADOW, ICON_G_FX = ICONS.G_FX, ICON_G_XFORM = ICONS.G_XFORM, ICON_EYEDROPPER = ICONS.EYEDROPPER
  var ICON_SWAP = ICONS.SWAP, ICON_ALIGN_LEFT = ICONS.ALIGN_LEFT, ICON_ALIGN_CENTER = ICONS.ALIGN_CENTER, ICON_ALIGN_RIGHT = ICONS.ALIGN_RIGHT
  var ICON_ALIGN_JUSTIFY = ICONS.ALIGN_JUSTIFY
  // Minimize corners — collapse toolbar; not a dropdown chevron.
  // Toolbar action icons (15px), single-color stroke, matches Liaison control buttons.
  var PAGEEDITOR_HOME_URL = 'https://www.vibepm.net/pageeditor'
  var ORIG_STYLE_NONE = '__ve_none__'
  var ATTR_ORIG_STYLE = 'data-ve-orig-style'
  var ATTR_ORIG_TEXT = 'data-ve-orig-text'
  var ATTR_ORIG_SRC = 'data-ve-orig-src'
  var ATTR_ORIG_ALT = 'data-ve-orig-alt'
  var ATTR_HOVER_STYLE = 'data-ve-hover-style'
  var ATTR_MODIFIED = 'data-ve-modified'
  var ATTR_HOVER_ID = 'data-ve-hid'
  var ATTR_LIVE_STYLE = 'data-ve-live-style'
  var ATTR_DIRTY = 'data-ve-dirty'
  var ATTR_DIRTY_HOVER = 'data-ve-dirty-hover'

  // ========== i18n ==========
  var LANG = /^zh\b/i.test((typeof navigator !== 'undefined' ? navigator.language : 'en') || 'en') ? 'zh' : 'en'
  var IS_MAC = /Mac|iPhone|iPad|iPod/i.test((typeof navigator !== 'undefined' ? (navigator.platform || navigator.userAgent || '') : '') || '')
  var MOD_KEY = IS_MAC ? '⌘' : 'Ctrl'
  var ALT_KEY = IS_MAC ? '⌥' : 'Alt'
  var SHIFT_KEY = IS_MAC ? '⇧' : 'Shift'
  function chord() {
    return Array.prototype.slice.call(arguments).join(IS_MAC ? '' : '+')
  }
  function tipWithChord(label) {
    var keys = Array.prototype.slice.call(arguments, 1)
    return t(label) + ' (' + chord.apply(null, keys) + ')'
  }
  // 提示图标：FA 字体图标（assets/editor/css/runtime.css 提供 840B 子集兜底），与 status.js 镜像一致
  var ICON_DIALOG_WARN = '<i class="fa-regular fa-circle-exclamation" aria-hidden="true"></i>'
  var ICON_DIALOG_INFO = '<i class="fa-regular fa-circle-info" aria-hidden="true"></i>'

  // ========== i18n（英文词典已外置：assets/editor/lang/en.js）==========
  var EN = window.__VE_EN || {}
  function t(s) { return LANG === 'zh' ? s : (EN[s] || s) }

  // ========== Compound Property Helpers ==========

  function parseCSSFn(str, fn) {
    if (!str || str === 'none') return null
    var m = str.match(new RegExp(fn + '\\(([^)]+)\\)'))
    return m ? m[1] : null
  }

  function setCSSFn(str, fn, val) {
    if (!str || str === 'none') str = ''
    var re = new RegExp(fn + '\\([^)]*\\)')
    if (re.test(str)) return str.replace(re, fn + '(' + val + ')')
    return (str.trim() + ' ' + fn + '(' + val + ')').trim()
  }

  function removeCSSFn(str, fn) {
    if (!str || str === 'none') return ''
    var re = new RegExp('(?:^|\\s)' + fn + '\\([^)]*\\)', 'g')
    return String(str).replace(re, ' ').replace(/\s+/g, ' ').trim()
  }

  function parseShadow(val) {
    if (!val || val === 'none') return { x: 0, y: 0, blur: 0, spread: 0, color: '#000000' }
    var cm = val.match(/rgba?\([^)]+\)/)
    var color = cm ? rgbToHex(cm[0]) : '#000000'
    var noColor = val.replace(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g, '').replace(/inset/g, '').trim()
    var nums = noColor.split(/\s+/).map(parseFloat).filter(function (n) { return !isNaN(n) })
    return { x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, spread: nums[3] || 0, color: color }
  }

  function composeShadow(s, hasSpread) {
    var p = [s.x + 'px', s.y + 'px', s.blur + 'px']
    if (hasSpread) p.push(s.spread + 'px')
    p.push(s.color)
    return p.join(' ')
  }

  var FONT_PRESETS = [
    'Inter', 'SF Pro Text', 'PingFang SC', 'Helvetica Neue', 'Arial',
    'Georgia', 'Times New Roman', 'Menlo', 'Monaco', 'Courier New',
    'system-ui', 'sans-serif', 'serif', 'monospace'
  ]
  var _localFontFamilies = null
  var _localFontsPromise = null

  function primaryFontName(raw) {
    var first = String(raw || '').split(',')[0].trim().replace(/^['"]|['"]$/g, '')
    if (!first || first === 'auto') return 'system-ui'
    if (/^(-apple-system|BlinkMacSystemFont|Segoe UI Variable|ui-sans-serif)$/i.test(first)) return 'system-ui'
    return first
  }

  function quoteFontName(name) {
    var n = String(name || '').trim()
    if (!n) return 'sans-serif'
    if (/^(system-ui|sans-serif|serif|monospace|cursive|fantasy)$/i.test(n)) return n
    if (/^[a-zA-Z0-9-]+$/.test(n)) return n
    return '"' + n.replace(/"/g, '') + '"'
  }

  function loadLocalFonts() {
    if (Array.isArray(_localFontFamilies)) return Promise.resolve(_localFontFamilies)
    if (_localFontsPromise) return _localFontsPromise
    if (typeof window.queryLocalFonts !== 'function') {
      _localFontFamilies = FONT_PRESETS.slice()
      return Promise.resolve(_localFontFamilies)
    }
    _localFontsPromise = window.queryLocalFonts().then(function (fonts) {
      var map = {}
      FONT_PRESETS.forEach(function (name) { map[name] = true })
      each(fonts, function (font) {
        var family = (font && font.family) || ''
        if (family) map[family] = true
      })
      _localFontFamilies = Object.keys(map).sort(function (a, b) {
        return a.localeCompare(b, undefined, { sensitivity: 'base' })
      })
      return _localFontFamilies
    }).catch(function () {
      _localFontFamilies = FONT_PRESETS.slice()
      return _localFontFamilies
    })
    return _localFontsPromise
  }

  function getFontFamilyOptions(currentRaw) {
    var primary = primaryFontName(currentRaw)
    var names = (_localFontFamilies && _localFontFamilies.length) ? _localFontFamilies.slice() : FONT_PRESETS.slice()
    if (primary && !names.some(function (n) { return n.toLowerCase() === primary.toLowerCase() })) {
      names.unshift(primary)
    }
    return names.map(function (n) {
      return { value: n, label: n === 'system-ui' ? 'System UI' : n, preview: true }
    })
  }

  // ========== Plugin Definitions ==========

  // ========== Plugin Definitions（已外置：assets/editor/data/style-panel.js）==========
  var GROUPS = window.__VE_STYLE_GROUPS ? window.__VE_STYLE_GROUPS(t, ICONS) : []

  // ========== CSS（已外置：assets/editor/css/runtime.css）==========

  // ========== Utilities ==========

  function isVE(el) {
    if (!el) return true
    if (!el.closest) { el = el.parentElement; if (!el || !el.closest) return true }
    return el.id === PREFIX + '-root' || !!el.closest('#' + PREFIX + '-root') ||
           !!el.closest('.' + PREFIX + '-toggle') ||
           el.hasAttribute('data-ve-ui') || !!el.closest('[data-ve-ui]')
  }

  function cleanClassList(el, limit) {
    if (!el || !el.className || typeof el.className !== 'string') return []
    return el.className.split(/\s+/).filter(function (c) { return c && !hasPrefix(c, PREFIX) }).slice(0, limit || 2)
  }

  function sameTagSiblingCount(el) {
    if (!el || !el.parentElement || !el.tagName) return 0
    var tag = el.tagName
    var n = 0
    var child = el.parentElement.firstElementChild
    while (child) {
      if (child.tagName === tag && !isVE(child)) n++
      child = child.nextElementSibling
    }
    return n
  }

  function siblingIndexOfType(el) {
    if (!el || !el.parentElement || !el.tagName) return 0
    var tag = el.tagName
    var i = 0
    var child = el.parentElement.firstElementChild
    while (child) {
      if (child.tagName === tag && !isVE(child)) {
        i++
        if (child === el) return i
      }
      child = child.nextElementSibling
    }
    return 0
  }

  function elTextPreview(el, maxLen) {
    if (!el) return ''
    maxLen = maxLen || 32
    var text = ''
    var tag = el.tagName ? el.tagName.toLowerCase() : ''
    if (tag === 'img') {
      text = (el.getAttribute('alt') || el.getAttribute('src') || '').trim()
    } else if (tag === 'input' || tag === 'textarea') {
      text = String(el.value || el.getAttribute('placeholder') || '').trim()
    } else {
      text = String(el.textContent || '').replace(/\s+/g, ' ').trim()
    }
    if (!text) return ''
    if (text.length > maxLen) text = text.slice(0, maxLen) + '…'
    return text
  }

  function shouldAttachTextHint(el) {
    if (!el || !el.tagName) return false
    return /^(li|a|button|span|p|h[1-6]|td|th|label|option|figcaption|dt|dd|summary|legend|strong|em|b|i)$/i.test(el.tagName)
  }

  function shortElLabel(el) {
    if (!el || !el.tagName) return ''
    var label = el.tagName.toLowerCase()
    if (el.id && !hasPrefix(el.id, PREFIX)) label += '#' + el.id
    else {
      var cls = cleanClassList(el, 2)
      if (cls.length) label += '.' + cls.join('.')
    }
    // Disambiguate repeated siblings (e.g. many <li>) for paths / AI prompts.
    if (!(el.id && !hasPrefix(el.id, PREFIX)) && sameTagSiblingCount(el) > 1) {
      var idx = siblingIndexOfType(el)
      if (idx) label += ':nth-of-type(' + idx + ')'
    }
    return label
  }

  function blockName(el) {
    if (!el || !el.tagName) return '区块'
    var tag = el.tagName.toLowerCase()
    var names = { header: 'Header', nav: 'Nav', main: 'Main', aside: 'Aside', footer: 'Footer', section: 'Section', article: 'Article' }
    if (names[tag]) return names[tag]
    var text = ((el.id || '') + ' ' + cleanClassList(el, 6).join(' ')).toLowerCase()
    if (/header|topbar|navbar/.test(text)) return 'Header'
    if (/\bnav\b|menu|sidebar|sider|left/.test(text)) return 'Nav'
    if (/footer|copyright/.test(text)) return 'Footer'
    if (/main|content|body|container|wrapper/.test(text)) return 'Main'
    if (/hero|section|panel|card|module|block/.test(text)) return 'Section'
    return tag === 'div' ? 'Block' : tag
  }

  function findBlock(target) {
    var cur = target
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (isSemanticBlock(cur)) return cur
      cur = cur.parentElement
    }
    return null
  }

  function isSemanticBlock(el) {
    if (!el || !el.tagName || isVE(el)) return false
    var tag = el.tagName.toLowerCase()
    if (['header', 'nav', 'main', 'aside', 'footer', 'section', 'article'].indexOf(tag) !== -1) return true
    var text = ((el.id || '') + ' ' + cleanClassList(el, 8).join(' ')).toLowerCase()
    return tag === 'div' && /\b(header|topbar|navbar|nav|menu|sidebar|sider|left|main|content|body|container|wrapper|footer|copyright|hero|section|panel|card|module|block)\b/.test(text)
  }

  function isPageRoot(node) {
    return !!(node && (node === document.body || node === document.documentElement))
  }

  function movableSibling(node, dir) {
    if (!node || isPageRoot(node)) return null
    var cur = dir < 0 ? node.previousElementSibling : node.nextElementSibling
    while (cur && (isVE(cur) || isPageRoot(cur))) cur = dir < 0 ? cur.previousElementSibling : cur.nextElementSibling
    return cur
  }

  function elPath(el) {
    var parts = []
    var cur = el
    while (cur && cur !== document.body && cur !== document.documentElement) {
      parts.unshift(shortElLabel(cur))
      cur = cur.parentElement
    }
    return parts.join(' › ')
  }

  function cssIdentEscape(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(String(value || ''))
    return String(value || '').replace(/([^a-zA-Z0-9_-])/g, '\\$1')
  }

  function selectionKey(el) {
    if (!el || !el.tagName || isVE(el)) return ''
    var parts = []
    var cur = el
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      if (isVE(cur)) break
      var tag = cur.tagName.toLowerCase()
      if (cur.id && !hasPrefix(cur.id, PREFIX)) {
        parts.unshift(tag + '#' + cssIdentEscape(cur.id))
        break
      }
      var parent = cur.parentElement
      if (!parent) {
        parts.unshift(tag)
        break
      }
      var nth = 0
      var i
      for (i = 0; i < parent.children.length; i++) {
        if (parent.children[i].tagName !== cur.tagName) continue
        nth += 1
        if (parent.children[i] === cur) break
      }
      parts.unshift(tag + ':nth-of-type(' + Math.max(1, nth) + ')')
      if (parent === document.body) {
        parts.unshift('body')
        break
      }
      cur = parent
    }
    return parts.join('>')
  }

  function resolveSelectionKey(key) {
    if (!key) return null
    try {
      var el = document.querySelector(key)
      if (el && el.isConnected && !isVE(el)) return el
    } catch (err) {}
    return null
  }

  function historySnapshot(reason) {
    return {
      html: exportHTML(),
      reason: reason || 'change',
      selection: selectionKey(state.selected)
    }
  }

  function restoreSelectionAfterHistory(key) {
    var target = resolveSelectionKey(key)
    if (target) {
      selectElement(target)
      return
    }
    deselectElement()
  }

  function pageDraftId() {
    return String(window.location.pathname || '') + String(window.location.search || '')
  }

  function hasPersistableEdits() {
    return !!(state.history && state.history.length) || !!(state.future && state.future.length)
  }

  function shouldPersistDraft() {
    return !!state.active || hasPersistableEdits()
  }

  function buildPageDraft() {
    return {
      v: 1,
      id: pageDraftId(),
      html: shouldPersistDraft() ? exportHTML() : '',
      active: !!state.active,
      layoutOpen: !!state.layoutOpen,
      selection: selectionKey(state.selected),
      history: state.history || [],
      future: state.future || [],
      panelTab: state.panelTab || 'style',
      sharedScopeEnabled: !!state.sharedScopeEnabled,
      styleEditMode: state.styleEditMode === 'hover' ? 'hover' : 'default',
      showStyleChanges: state.showStyleChanges !== false,
      textFlow: !!state.textFlow,
      dragMode: !!state.dragMode
    }
  }

  function isWorkbenchSession() {
    try {
      return sessionStorage.getItem(PREFIX + '-workbench') === '1'
    } catch (e) {
      return false
    }
  }

  function isSitePreviewSession() {
    // Only trust the preview document marker. sessionStorage alone can leak from a
    // previous directory session into single-file document.write edits.
    try {
      return !!(document.documentElement &&
        document.documentElement.getAttribute('data-ve-site-preview') === '1')
    } catch (e) {
      return false
    }
  }

  function hasSitePageMeta() {
    var meta = window.__veSiteMeta
    return !!(meta && Array.isArray(meta.pages) && meta.pages.length)
  }

  function postSiteShell(type, payload) {
    payload = payload || {}
    try {
      if (!window.parent || window.parent === window) return false
      var msg = {
        source: 'pageeditor-site',
        type: type,
        path: payload.path || (document.documentElement && document.documentElement.getAttribute('data-ve-site-page')) || '',
        html: payload.html || '',
        writable: !!window.__veSiteWritable
      }
      Object.keys(payload).forEach(function (key) {
        if (key === 'html' || key === 'path') return
        msg[key] = payload[key]
      })
      if (payload.path) msg.path = payload.path
      if (payload.html) msg.html = payload.html
      window.parent.postMessage(msg, '*')
      return true
    } catch (e) {
      return false
    }
  }

  function restoreSiteBlobUrls(html) {
    var map = window.__veSiteUrlMap || {}
    var out = String(html || '')
    Object.keys(map).forEach(function (blobUrl) {
      var rel = map[blobUrl]
      if (!blobUrl || !rel) return
      // Replace all occurrences of the blob URL with the original relative path.
      out = out.split(blobUrl).join(rel)
    })
    return out
  }

  function exportSiteHTML() {
    var html = exportHTML({ keepEditorScript: false })
    html = restoreSiteBlobUrls(html)
    // Drop site preview markers so written files stay clean.
    html = html.replace(/\s*data-ve-site-preview="1"/g, '')
    html = html.replace(/\s*data-ve-site-page="[^"]*"/g, '')
    return html
  }

  function loadWorkbenchSessions() {
    try {
      var raw = localStorage.getItem(SESSIONS_KEY)
      var list = raw ? JSON.parse(raw) : []
      return Array.isArray(list) ? list : []
    } catch (e) {
      return []
    }
  }

  function persistWorkbenchSessions(list) {
    var next = list || []
    while (next.length > MAX_SESSIONS) next.pop()
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(next))
      return true
    } catch (err) {
      while (next.length > 1) {
        next.pop()
        try {
          localStorage.setItem(SESSIONS_KEY, JSON.stringify(next))
          return true
        } catch (err2) {}
      }
      return false
    }
  }

  function upsertWorkbenchSessionFromEditor() {
    var id = ''
    var name = ''
    try {
      id = sessionStorage.getItem(PREFIX + '-session-id') || ''
      name = sessionStorage.getItem(PREFIX + '-session-name') || ''
    } catch (e) {}
    if (!id) id = 's' + Date.now().toString(36)
    if (!name) name = '未命名页面'
    var html = ''
    try {
      html = exportHTML()
    } catch (err) {
      return
    }
    if (!html || !String(html).trim()) return
    var list = loadWorkbenchSessions().filter(function (item) { return item.id !== id })
    list.unshift({
      id: id,
      name: name,
      updatedAt: Date.now(),
      html: html
    })
    persistWorkbenchSessions(list)
    try {
      sessionStorage.setItem(PREFIX + '-session-id', id)
    } catch (e2) {}
  }

  function clearPageDraft() {
    try {
      sessionStorage.removeItem(DRAFT_KEY)
      sessionStorage.removeItem(PREFIX + '-draft-bootstrapped')
    } catch (e) {}
  }

  function isDiscardingDraft() {
    try {
      return sessionStorage.getItem(PREFIX + '-discard-draft') === '1'
    } catch (e) {
      return false
    }
  }

  function markDiscardDraft() {
    _skipDraftSave = true
    try {
      sessionStorage.setItem(PREFIX + '-discard-draft', '1')
    } catch (e) {}
    clearPageDraft()
  }

  function savePageDraft() {
    if (state.restoring) return
    // Site preview persists via SiteStore / directory write-back — never create
    // a workbench「上次未完成的修改」legacy page-draft from the iframe.
    if (isSitePreviewSession()) {
      clearPageDraft()
      return
    }
    // editor.html workbench sessions: persist to localStorage list, never
    // auto-restore via sessionStorage page-draft on refresh.
    if (isWorkbenchSession()) {
      try { upsertWorkbenchSessionFromEditor() } catch (e) {}
      clearPageDraft()
      return
    }
    if (_skipDraftSave || isDiscardingDraft()) {
      clearPageDraft()
      return
    }
    if (!shouldPersistDraft()) {
      clearPageDraft()
      return
    }
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(buildPageDraft()))
    } catch (err) {
      try {
        var light = buildPageDraft()
        light.history = []
        light.future = []
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(light))
      } catch (err2) {}
    }
  }

  function scheduleSavePageDraft() {
    // 样式手势（滑块/取色器拖动）进行中不落盘：savePageDraft 要跑一次完整
    // exportHTML + localStorage/sessionStorage 写入，拖动期间每 180ms 执行
    // 一次是滑块卡顿的主因。松手（pointerup / range change）时统一补存。
    if (state._histCoalescing === 'style') {
      clearTimeout(_draftSaveTimer)
      return
    }
    clearTimeout(_draftSaveTimer)
    _draftSaveTimer = setTimeout(savePageDraft, 180)
  }

  function readPageDraft() {
    try {
      if (isSitePreviewSession() || isWorkbenchSession()) {
        clearPageDraft()
        return null
      }
      if (isDiscardingDraft()) {
        try { sessionStorage.removeItem(PREFIX + '-discard-draft') } catch (e0) {}
        clearPageDraft()
        return null
      }
      var raw = sessionStorage.getItem(DRAFT_KEY)
      if (!raw) return null
      var draft = JSON.parse(raw)
      if (!draft || draft.id !== pageDraftId()) return null
      return draft
    } catch (e) {
      return null
    }
  }

  function applyPageDraft(draft) {
    if (!draft) return false
    _skipDraftSave = true
    var htmlAlreadyBootstrapped = false
    try {
      htmlAlreadyBootstrapped = sessionStorage.getItem(PREFIX + '-draft-bootstrapped') === '1'
      sessionStorage.removeItem(PREFIX + '-draft-bootstrapped')
    } catch (eBoot) {}
    try {
      if (Array.isArray(draft.history)) state.history = draft.history
      if (Array.isArray(draft.future)) state.future = draft.future
      state.sharedScopeEnabled = !!draft.sharedScopeEnabled
      if (draft.panelTab === 'style' || draft.panelTab === 'code') state.panelTab = draft.panelTab
      if (draft.styleEditMode === 'hover' || draft.styleEditMode === 'default') {
        state.styleEditMode = draft.styleEditMode
      }
      if (typeof draft.showStyleChanges === 'boolean') state.showStyleChanges = draft.showStyleChanges
    } catch (e) {}

    setTimeout(function () {
      var sel = draft.selection || ''
      var openLayout = !!draft.layoutOpen
      var finish = function () {
        if (draft.active) {
          enterEdit({ silent: true })
          if (draft.textFlow) state.textFlow = true
          if (draft.dragMode) {
            state.dragMode = true
            document.body.setAttribute('data-ve-drag-mode', '1')
          }
          if (sel) restoreSelectionAfterHistory(sel)
          if (openLayout && state.selected) {
            state.layoutOpen = true
            renderPanel()
          }
          updateToolbarState()
          syncStyleChangesVisibility()
        } else if (sel) {
          restoreSelectionAfterHistory(sel)
        }
        if (draft.html || hasPersistableEdits()) {
          showToast(t('已恢复上次编辑'))
          // Restored edits are still unsaved on disk — arm leave / link guards.
          if (isSitePreviewSession() || isStandaloneCssSession()) markLeaveDirty()
        }
        _skipDraftSave = false
        scheduleSavePageDraft()
      }

      // editor.html bootstrap already document.write'd the draft HTML — re-applying
      // via restoreHTML would scramble head/body and break layout.
      if (draft.html && !htmlAlreadyBootstrapped) {
        restoreHTML(draft.html, { selection: draft.active ? '' : sel })
        finish()
      } else {
        finish()
      }
    }, 80)
    return true
  }

  function rgbToHex(rgb) {
    if (!rgb || rgb === 'transparent' || rgb === 'rgba(0, 0, 0, 0)') return 'transparent'
    var m = rgb.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
    if (!m) return hasPrefix(rgb, '#') ? rgb : '#000000'
    return '#' + [m[1], m[2], m[3]].map(hexByte).join('')
  }

  function parseCssColor(raw) {
    if (!raw) return { r: 0, g: 0, b: 0, a: 1, transparent: true }
    var v = String(raw).trim()
    if (v === 'transparent') return { r: 0, g: 0, b: 0, a: 0, transparent: true }
    if (hasPrefix(v, '#')) {
      var h = v.slice(1)
      if (h.length === 3 || h.length === 4) {
        h = h.split('').map(function (c) { return c + c }).join('')
      }
      if (h.length === 6 || h.length === 8) {
        return {
          r: parseInt(h.slice(0, 2), 16),
          g: parseInt(h.slice(2, 4), 16),
          b: parseInt(h.slice(4, 6), 16),
          a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
          transparent: false
        }
      }
    }
    var m = v.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i)
    if (m) {
      return {
        r: +m[1], g: +m[2], b: +m[3],
        a: m[4] == null ? 1 : +m[4],
        transparent: false
      }
    }
    // CSS Color 4：color(srgb 0.28 0.83 0.81 [/ a])。color-mix() 在
    // getComputedStyle 里被解析成这种记法——不认会把渐变停靠点显示成黑色。
    m = v.match(/^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)$/i)
    if (m) {
      return {
        r: Math.round(Math.min(1, Math.max(0, +m[1])) * 255),
        g: Math.round(Math.min(1, Math.max(0, +m[2])) * 255),
        b: Math.round(Math.min(1, Math.max(0, +m[3])) * 255),
        a: m[4] == null ? 1 : Math.min(1, Math.max(0, +m[4])),
        transparent: false
      }
    }
    return { r: 0, g: 0, b: 0, a: 1, transparent: false }
  }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255
    var max = Math.max(r, g, b), min = Math.min(r, g, b)
    var d = max - min
    var h = 0
    var s = max === 0 ? 0 : d / max
    var v = max
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60
      else if (max === g) h = ((b - r) / d + 2) * 60
      else h = ((r - g) / d + 4) * 60
    }
    return { h: h, s: s, v: v }
  }

  function hsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360
    var c = v * s
    var x = c * (1 - Math.abs((h / 60) % 2 - 1))
    var m = v - c
    var r = 0, g = 0, b = 0
    if (h < 60) { r = c; g = x }
    else if (h < 120) { r = x; g = c }
    else if (h < 180) { g = c; b = x }
    else if (h < 240) { g = x; b = c }
    else if (h < 300) { r = x; b = c }
    else { r = c; b = x }
    return {
      r: Math.round((r + m) * 255),
      g: Math.round((g + m) * 255),
      b: Math.round((b + m) * 255)
    }
  }

  function colorToHex(c) {
    return '#' + [c.r, c.g, c.b].map(hexByte).join('')
  }

  function colorToCss(c) {
    if (c.a <= 0) return 'transparent'
    if (c.a >= 0.999) return colorToHex(c)
    return 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + round(c.a) + ')'
  }

  function splitCssList(str) {
    var parts = []
    var cur = ''
    var depth = 0
    for (var i = 0; i < str.length; i++) {
      var ch = str[i]
      if (ch === '(') depth++
      if (ch === ')') depth = Math.max(0, depth - 1)
      if (ch === ',' && depth === 0) {
        parts.push(cur.trim())
        cur = ''
        continue
      }
      cur += ch
    }
    if (cur.trim()) parts.push(cur.trim())
    return parts
  }

  function parseLinearGradient(css) {
    if (!css || css === 'none') return null
    var m = String(css).match(/linear-gradient\(\s*(.+)\s*\)/i)
    if (!m) return null
    var parts = splitCssList(m[1])
    if (parts.length < 2) return null
    var angle = 180
    var start = 0
    if (/deg$/i.test(parts[0]) || /^to\s/i.test(parts[0])) {
      var a = parts[0].trim()
      if (/deg$/i.test(a)) angle = parseFloat(a) || 0
      else if (/to\s+top$/i.test(a)) angle = 0
      else if (/to\s+right$/i.test(a)) angle = 90
      else if (/to\s+bottom$/i.test(a)) angle = 180
      else if (/to\s+left$/i.test(a)) angle = 270
      start = 1
    }
    var stops = []
    for (var i = start; i < parts.length; i++) {
      var sm = parts[i].match(/^(.*?)(?:\s+(-?[\d.]+)%)?\s*$/)
      if (!sm) continue
      var col = parseCssColor(sm[1].trim())
      var pos = sm[2] != null ? parseFloat(sm[2]) : (stops.length === 0 ? 0 : 100)
      stops.push({
        hex: colorToHex(col).slice(1).toUpperCase(),
        a: Math.round(col.a * 100),
        position: isNaN(pos) ? 0 : pos
      })
    }
    if (stops.length < 2) {
      stops = [
        { hex: 'FFFFFF', a: 100, position: 0 },
        { hex: '000000', a: 100, position: 100 }
      ]
    }
    return { angle: angle, stops: stops }
  }

  function composeLinearGradient(angle, stops) {
    var body = stops.map(function (st) {
      var c = parseCssColor('#' + st.hex)
      c.a = (st.a == null ? 100 : st.a) / 100
      return colorToCss(c) + ' ' + Math.round(st.position) + '%'
    }).join(', ')
    return 'linear-gradient(' + Math.round(angle) + 'deg, ' + body + ')'
  }

  function cs(el, prop) { return getComputedStyle(el)[prop] }
  function round(v) { return Math.round(v * 100) / 100 }

  function clampNum(v, min, max) {
    if (isNaN(v)) return min
    if (min != null && !isNaN(min) && v < min) return min
    if (max != null && !isNaN(max) && v > max) return max
    return v
  }
  function normalizePos(v) {
    var map = { left: '0%', center: '50%', right: '100%', top: '0%', bottom: '100%' }
    var parts = (v || '50% 50%').trim().split(/\s+/)
    return parts.map(function (p) { return map[p] || p }).join(' ')
  }

  var STYLE_CONST = window.__VE_STYLE_CONST || {}
  var POSITION_GRID_OPTIONS = STYLE_CONST.POSITION_GRID_OPTIONS || []

  function createPositionGrid(currentValue, onPick) {
    var posGrid = el('div', PREFIX + '-pos-grid')
    var currentPos = normalizePos(currentValue || 'center center')
    POSITION_GRID_OPTIONS.forEach(function (opt) {
      var label = t(opt.labelKey)
      var cell = el('button', PREFIX + '-pos-cell', {
        type: 'button',
        title: label,
        'aria-label': label
      })
      if (normalizePos(opt.value) === currentPos) cell.classList.add('active')
      cell.addEventListener('click', function () {
        each(posGrid.querySelectorAll('.' + PREFIX + '-pos-cell'), function (c) { c.classList.remove('active') })
        cell.classList.add('active')
        onPick(opt.value)
      })
      posGrid.appendChild(cell)
    })
    return posGrid
  }

  // Toast 色调：失败 / 受限 / 警告类用描边感叹号，其余用信息图标。
  // 注入到任意被编辑页面，图标必须自带 SVG（不能依赖 Font Awesome 字体是否加载）。
  var TOAST_WARN_RE = /失败|无法|不能|不支持|错误|异常|不可|不允许|丢失|警告|仅支持/
  function showToast(msg, ms) {
    if (!dom.toast) return
    var warn = TOAST_WARN_RE.test(String(msg || ''))
    dom.toast.innerHTML = (warn ? ICON_DIALOG_WARN : ICON_DIALOG_INFO)
    var span = document.createElement('span')
    span.textContent = msg
    dom.toast.appendChild(span)
    dom.toast.classList.add('show')
    positionToast()
    clearTimeout(dom.toast._t)
    dom.toast._t = setTimeout(function () { dom.toast.classList.remove('show') }, ms || 2000)
  }

  function positionToast() {
    if (!dom.toast || !dom.toolbar) return
    var tb = dom.toolbar.getBoundingClientRect()
    var tipH = Math.max(dom.toast.offsetHeight, dom.toast.getBoundingClientRect().height, 36)
    var gap = 30
    var top = Math.round(tb.top - gap - tipH)
    if (top < 8) top = Math.round(tb.bottom + gap)
    top = Math.max(8, Math.min(top, window.innerHeight - tipH - 8))
    dom.toast.style.top = top + 'px'
    dom.toast.style.bottom = 'auto'
    dom.toast.style.left = '50%'
  }

  function showTbTip(anchor) {
    if (!dom.tbTip || !anchor || state.toolbarDragging) return
    var text = anchor.getAttribute('data-ve-tip')
    if (!text) return
    dom.tbTip.textContent = text
    dom.tbTip.classList.add('show')
    var rect = anchor.getBoundingClientRect()
    var tipW = dom.tbTip.offsetWidth || 120
    var tipH = dom.tbTip.offsetHeight || 28
    var left = Math.round(rect.left + rect.width / 2)
    left = Math.max(tipW / 2 + 8, Math.min(left, window.innerWidth - tipW / 2 - 8))
    var top = Math.round(rect.top - tipH - 10)
    if (top < 8) top = Math.round(rect.bottom + 10)
    dom.tbTip.style.left = left + 'px'
    dom.tbTip.style.top = top + 'px'
  }

  function hideTbTip() {
    if (dom.tbTip) dom.tbTip.classList.remove('show')
  }

  function bindToolbarTip(node) {
    if (!node) return
    var text = node.getAttribute('title') || node.getAttribute('aria-label') || ''
    if (!text) return
    node.setAttribute('data-ve-tip', text)
    node.removeAttribute('title')
    node.addEventListener('mouseenter', function () { showTbTip(node) })
    node.addEventListener('mouseleave', hideTbTip)
    node.addEventListener('focus', function () { showTbTip(node) })
    node.addEventListener('blur', hideTbTip)
  }

  function el(tag, cls, attrs) {
    var e = document.createElement(tag)
    if (cls) e.className = cls
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k]
      else if (k === 'html') e.innerHTML = attrs[k]
      else e.setAttribute(k, attrs[k])
    })
    return e
  }

  function bindPress(btn, fn) {
    var pointerHandled = false
    var pointerTimer = null
    function run(e) {
      if (btn.disabled) return
      e.preventDefault()
      e.stopPropagation()
      pointerHandled = true
      clearTimeout(pointerTimer)
      fn()
      pointerTimer = setTimeout(function () { pointerHandled = false }, 700)
    }
    btn.addEventListener('pointerdown', run)
    btn.addEventListener('mousedown', function (e) {
      if (!window.PointerEvent) run(e)
    })
    btn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      if (pointerHandled) {
        pointerHandled = false
        clearTimeout(pointerTimer)
        return
      }
      if (!btn.disabled) fn()
    })
  }

  // ========== CSS Injection ==========

  // 从当前执行的 editor.js 反推同级资源地址：工作台 / 本地服务 / 站点预览 iframe 都能命中。
  // 继承 editor.js 的 ?v= 版本号，避免改了 CSS 却命中浏览器缓存。
  function resolveEditorAsset(relPath) {
    var src = ''
    var scripts = document.querySelectorAll('script[src]')
    for (var i = 0; i < scripts.length; i++) {
      if (/editor\.js(?:\?|#|$)/.test(scripts[i].src)) { src = scripts[i].src; break }
    }
    // 编辑器自己的 script 标签可能已从 DOM 移除（如自动挂载链清理），
    // 兜底用脚本执行时捕获的 SELF_SRC。
    if (!src && SELF_SRC) src = SELF_SRC
    if (!src) return ''
    try {
      var url = new URL(relPath, src)
      var v = new URL(src, location.href).searchParams.get('v')
      if (v) url.searchParams.set('v', v)
      return url.href
    } catch (e) { return '' }
  }

  function injectCSS() {
    injectFonts()
    var id = PREFIX + '-main-css'
    var href = resolveEditorAsset('../assets/editor/css/runtime.css')
    if (!href) return
    var s = document.getElementById(id)
    if (s && s.tagName === 'LINK' && s.getAttribute('href') === href) {
      // Re-append so editor rules stay after host author styles and win equal-specificity ties.
      ;(document.head || document.documentElement).appendChild(s)
      return
    }
    injectCriticalCSS()
    s = document.createElement('link')
    s.id = id
    s.rel = 'stylesheet'
    s.href = href
    s.setAttribute('data-ve', '1')
    // link 是异步生效的：init 时若 CSS 未到达，工具栏按无样式测量（width=100%），
    // 默认居中位置会算错且不再重算。样式到达后重算一次。
    s.addEventListener('load', function () {
      revealEditorRoot()
      try { if (dom.toolbar) applyToolbarPos() } catch (eCssLoad) {}
    })
    s.addEventListener('error', function () {
      // 样式加载失败也要显示 UI（无样式工具栏好过永远不可见）。
      revealEditorRoot()
    })
    ;(document.head || document.documentElement).appendChild(s)
  }

  // 外链样式到达前的兜底：只保证插件根容器不遮挡宿主、不参与布局。
  // 同时隐藏整个根容器：document.write 的新页面每次都要重新拉取 runtime.css
  // （带时间戳防缓存），空窗期内工具栏/面板若以无样式渲染，会闪现黑影或错位
  // （样式到达后由 injectCSS 的 load/error 回调移除本规则并显示）。
  // toggle（收起态浮动按钮）与 fileInput 也挂 body、不在 root 内，
  // 隐藏规则须单独覆盖，否则空窗期会闪现无样式的原生按钮/文件框。
  function injectCriticalCSS() {
    var id = PREFIX + '-critical-css'
    if (document.getElementById(id)) return
    var s = document.createElement('style')
    s.id = id
    s.setAttribute('data-ve', '1')
    s.textContent = '#' + PREFIX + '-root{all:initial;position:fixed;top:0;left:0;right:0;bottom:0;z-index:' + Z + ';pointer-events:none;visibility:hidden}'
      + '.' + PREFIX + '-toggle,.' + PREFIX + '-file-input{visibility:hidden !important}'
    ;(document.head || document.documentElement).appendChild(s)
  }

  // runtime.css 已到达（或确认加载失败）：移除 critical 规则，显示编辑器 UI。
  function revealEditorRoot() {
    var crit = document.getElementById(PREFIX + '-critical-css')
    if (crit && crit.parentNode) crit.parentNode.removeChild(crit)
  }

  function injectFonts() {
    if (document.querySelector('link[data-ve-fonts]')) return
    var href = resolveEditorAsset('../assets/fonts/index.css')
    if (!href) return
    var link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.setAttribute('data-ve-fonts', '1')
    document.head.appendChild(link)
  }

  // ========== UI Creation ==========

  function createUI() {
    dom.root = el('div', null)
    dom.root.id = PREFIX + '-root'

    dom.toggle = el('button', PREFIX + '-toggle', {
      title: t('展开工具栏'),
      'aria-label': t('展开工具栏'),
      html: ICON_EDIT
    })
    dom.toggle.addEventListener('click', function () {
      hideTbTip()
      toggleEdit()
    })

    dom.toolbar = el('div', PREFIX + '-toolbar')
    var toolbarInner = el('div', PREFIX + '-toolbar-inner')
    dom.tbHandle = el('div', PREFIX + '-tb-handle', { html: ICON_GRIP, title: t('拖动移动工具栏 · 双击复位') })
    initToolbarDrag(dom.tbHandle)
    var exitBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-exit', {
      html: ICON_COLLAPSE,
      title: t('收起工具栏'),
      'aria-label': t('收起工具栏'),
      'data-ve-action': 'exit'
    })
    exitBtn.addEventListener('click', exitEdit)
    dom.breadcrumb = el('span', PREFIX + '-breadcrumb')
    var captureBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', { html: ICON_CAPTURE, title: t('截取所选为图片'), 'aria-label': t('截取所选为图片'), 'data-ve-action': 'capture-image' })
    captureBtn.addEventListener('click', captureSelectedAsImage)
    dom.captureBtn = captureBtn
    var copyBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', { html: ICON_COPY, title: t('复制 HTML'), 'aria-label': t('复制 HTML'), 'data-ve-action': 'copy-html' })
    copyBtn.addEventListener('click', copyHTML)
    dom.downloadBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
      html: ICON_DOWNLOAD,
      title: t('下载 HTML'),
      'aria-label': t('下载 HTML'),
      'data-ve-action': 'download-html'
    })
    dom.downloadBtn.addEventListener('click', downloadHTMLCopy)
    dom.saveBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon ' + PREFIX + '-tb-primary', {
      html: ICON_SAVE,
      title: t('保存'),
      'aria-label': t('保存'),
      'data-ve-action': 'save-html',
      type: 'button'
    })
    // Save / auth / Save As must start in this click stack (not pointerdown / then()).
    dom.saveBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      saveHTML()
    })
    updateSaveButtonLabel()
    dom.layoutBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
      html: ICON_LAYOUT,
      title: tipWithChord('打开/关闭样式面板', ALT_KEY, SHIFT_KEY, 'E'),
      'aria-label': tipWithChord('打开/关闭样式面板', ALT_KEY, SHIFT_KEY, 'E'),
      'data-ve-action': 'toggle-layout'
    })
    dom.layoutBtn.addEventListener('click', toggleLayoutPanel)
    dom.textBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', { html: ICON_TEXT, title: t('开启文字编辑模式'), 'aria-label': t('开启文字编辑模式'), 'data-ve-action': 'edit-text' })
    dom.textBtn.addEventListener('click', toggleTextEdit)
    dom.dragBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', { html: ICON_DRAG, title: t('开启元素拖拽模式'), 'aria-label': t('开启元素拖拽模式'), 'data-ve-action': 'drag-move' })
    dom.dragBtn.addEventListener('click', toggleDragMode)
    dom.undoBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
      html: ICON_UNDO,
      title: tipWithChord('撤销上一步操作', MOD_KEY, 'Z'),
      'aria-label': tipWithChord('撤销上一步操作', MOD_KEY, 'Z'),
      'data-ve-action': 'undo'
    })
    dom.undoBtn.addEventListener('click', undo)
    dom.redoBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
      html: ICON_REDO,
      title: tipWithChord('还原撤销的操作', MOD_KEY, 'Y'),
      'aria-label': tipWithChord('还原撤销的操作', MOD_KEY, 'Y'),
      'data-ve-action': 'redo'
    })
    dom.redoBtn.addEventListener('click', redo)
    dom.prevPageBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon ' + PREFIX + '-is-hidden', { html: ICON_CHEVRON_LEFT, title: tipWithChord('切换到上一屏', ALT_KEY, SHIFT_KEY, '←'), 'aria-label': t('上一屏'), 'data-ve-action': 'prev-page', hidden: '', 'aria-hidden': 'true' })
    bindPress(dom.prevPageBtn, function () { goPage(-1) })
    dom.nextPageBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon ' + PREFIX + '-is-hidden', { html: ICON_CHEVRON_RIGHT, title: tipWithChord('切换到下一屏', ALT_KEY, SHIFT_KEY, '→'), 'aria-label': t('下一屏'), 'data-ve-action': 'next-page', hidden: '', 'aria-hidden': 'true' })
    bindPress(dom.nextPageBtn, function () { goPage(1) })
    var reloadBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
      html: ICON_RELOAD,
      title: t('重新载入当前页面'),
      'aria-label': t('重新载入当前页面'),
      'data-ve-action': 'reload'
    })
    reloadBtn.addEventListener('click', reloadPage)
    dom.reloadBtn = reloadBtn
    // Session exit (workbench / site): keep separate from reload so file mode still has refresh.
    var exitSiteBtn = null
    var exitWorkbenchBtn = null
    if (isSitePreviewSession()) {
      exitSiteBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
        html: ICON_WORKBENCH,
        title: t('返回工作台'),
        'aria-label': t('返回工作台'),
        'data-ve-action': 'exit-site'
      })
      exitSiteBtn.addEventListener('click', exitSitePreview)
      dom.exitSiteBtn = exitSiteBtn
    } else if (isWorkbenchSession()) {
      exitWorkbenchBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
        html: ICON_WORKBENCH,
        title: t('返回工作台'),
        'aria-label': t('返回工作台'),
        'data-ve-action': 'exit-workbench'
      })
      exitWorkbenchBtn.addEventListener('click', exitWorkbenchSession)
      dom.exitWorkbenchBtn = exitWorkbenchBtn
    }
    var siteBtn = null
    if (!isWorkbenchSession() && !isSitePreviewSession()) {
      siteBtn = el('button', PREFIX + '-tb-btn ' + PREFIX + '-tb-icon', {
        html: ICON_HOME,
        title: t('打开PageEditor官网'),
        'aria-label': t('打开PageEditor官网'),
        'data-ve-action': 'open-home'
      })
      siteBtn.addEventListener('click', function () {
        window.open(PAGEEDITOR_HOME_URL, '_blank', 'noopener,noreferrer')
      })
    }
    dom.sitePageWrap = null
    dom.sitePageSelect = null
    // Page switcher sits in the toolbar chrome, right after the drag handle.
    if (isSitePreviewSession() && hasSitePageMeta()) {
      dom.sitePageWrap = el('div', PREFIX + '-site-page')
      var siteOpts = compactSitePageOptions(buildSitePageOptions())
      var siteCurrent = (window.__veSiteMeta && window.__veSiteMeta.current) || window.__veSitePage || (siteOpts[0] && siteOpts[0].value) || ''
      dom.sitePageSelect = createCustomSelect(siteOpts, siteCurrent, onSitePageChange, {
        maxHeight: 320,
        matchTriggerWidth: false,
        menuMinWidth: 200
      })
      dom.sitePageSelect.setAttribute('data-ve-action', 'site-page')
      dom.sitePageSelect.setAttribute('title', t('切换站点页面'))
      dom.sitePageSelect.setAttribute('data-ve-tip', t('切换站点页面'))
      var sitePageTrigger = dom.sitePageSelect.querySelector('.' + PREFIX + '-select-trigger')
      if (sitePageTrigger) {
        sitePageTrigger.insertBefore(el('span', PREFIX + '-site-page-icon', {
          html: ICON_PAGE,
          'aria-hidden': 'true'
        }), sitePageTrigger.firstChild)
      }
      dom.sitePageWrap.appendChild(dom.sitePageSelect)
    }
    function tbSep(extraClass) {
      return el('div', PREFIX + '-tb-sep' + (extraClass ? ' ' + extraClass : ''), { 'aria-hidden': 'true' })
    }
    var leftGroup = el('div', PREFIX + '-tb-group ' + PREFIX + '-tb-chrome')
    var siteSessionGroup = null
    var modeGroup = el('div', PREFIX + '-tb-group')
    var histGroup = el('div', PREFIX + '-tb-group')
    var mainGroup = el('div', PREFIX + '-tb-group ' + PREFIX + '-tb-main')
    var exportGroup = el('div', PREFIX + '-tb-group ' + PREFIX + '-tb-export')
    var topRow = el('div', PREFIX + '-tb-top')
    // Chrome: drag + page switch | collapse. Session: reload + back to workbench.
    leftGroup.appendChild(dom.tbHandle)
    if (dom.sitePageWrap) leftGroup.appendChild(dom.sitePageWrap)
    // Divider sits left of collapse (previously right of it, before reload).
    leftGroup.appendChild(tbSep())
    leftGroup.appendChild(exitBtn)
    if (siteBtn) leftGroup.appendChild(siteBtn)
    leftGroup.appendChild(dom.breadcrumb)
    if (isSitePreviewSession() || isWorkbenchSession()) {
      siteSessionGroup = el('div', PREFIX + '-tb-group ' + PREFIX + '-tb-site-session')
      siteSessionGroup.appendChild(reloadBtn)
      if (exitSiteBtn) siteSessionGroup.appendChild(exitSiteBtn)
      if (exitWorkbenchBtn) siteSessionGroup.appendChild(exitWorkbenchBtn)
    } else {
      leftGroup.appendChild(reloadBtn)
    }
    modeGroup.appendChild(dom.layoutBtn)
    modeGroup.appendChild(dom.textBtn)
    modeGroup.appendChild(dom.dragBtn)
    histGroup.appendChild(dom.undoBtn)
    histGroup.appendChild(dom.redoBtn)
    histGroup.appendChild(dom.prevPageBtn)
    histGroup.appendChild(dom.nextPageBtn)
    mainGroup.appendChild(modeGroup)
    mainGroup.appendChild(tbSep())
    mainGroup.appendChild(histGroup)
    exportGroup.appendChild(captureBtn)
    exportGroup.appendChild(copyBtn)
    exportGroup.appendChild(dom.downloadBtn)
    exportGroup.appendChild(dom.saveBtn)
    topRow.appendChild(leftGroup)
    if (siteSessionGroup) topRow.appendChild(siteSessionGroup)
    topRow.appendChild(exportGroup)
    toolbarInner.appendChild(topRow)
    toolbarInner.appendChild(tbSep(PREFIX + '-tb-sep-a'))
    toolbarInner.appendChild(mainGroup)
    toolbarInner.appendChild(tbSep(PREFIX + '-tb-sep-b'))
    dom.toolbar.appendChild(toolbarInner)
    var tipTargets = [dom.tbHandle, exitBtn, dom.layoutBtn, dom.textBtn, dom.dragBtn, dom.undoBtn, dom.redoBtn, dom.prevPageBtn, dom.nextPageBtn, reloadBtn, captureBtn, copyBtn, dom.downloadBtn, dom.saveBtn]
    if (exitSiteBtn) tipTargets.push(exitSiteBtn)
    if (exitWorkbenchBtn) tipTargets.push(exitWorkbenchBtn)
    if (siteBtn) tipTargets.push(siteBtn)
    if (dom.sitePageSelect) tipTargets.push(dom.sitePageSelect)
    tipTargets.forEach(bindToolbarTip)
    updateToolbarState()

    dom.panel = el('div', PREFIX + '-panel')
    dom.panelInner = el('div', PREFIX + '-panel-inner')
    dom.panel.appendChild(dom.panelInner)
    initPanelDrag()

    dom.hoverOv = el('div', PREFIX + '-hover-ov')
    dom.hoverOv.appendChild(el('span', PREFIX + '-ov-tag'))
    dom.selOv = el('div', PREFIX + '-sel-ov')
    dom.selOv.appendChild(el('span', PREFIX + '-ov-tag'))

    dom.toast = el('div', PREFIX + '-toast')
    dom.tbTip = el('div', PREFIX + '-tb-tip')
    dom.fileInput = el('input', PREFIX + '-file-input')
    dom.fileInput.type = 'file'
    dom.fileInput.accept = 'image/*'
    dom.fileInput.tabIndex = -1
    dom.fileInput.setAttribute('aria-hidden', 'true')
    dom.fileInput.setAttribute('data-ve-ui', '1')
    // Off-screen (not display:none) — Chrome can refuse a second .click() on display:none inputs.
    dom.fileInput.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;overflow:hidden;z-index:-1;'
    dom.dropInd = el('div', PREFIX + '-drop-ind h')
    createConfirmDialog()

    dom.root.appendChild(dom.toolbar)
    dom.root.appendChild(dom.panel)
    dom.root.appendChild(dom.hoverOv)
    dom.root.appendChild(dom.selOv)
    dom.root.appendChild(dom.toast)
    dom.root.appendChild(dom.tbTip)
    dom.root.appendChild(dom.dropInd)
    dom.root.appendChild(dom.dialogOverlay)
    document.body.appendChild(dom.root)
    // Keep file input outside the pointer-events:none editor root.
    document.body.appendChild(dom.fileInput)
    document.body.appendChild(dom.toggle)
    bindToolbarTip(dom.toggle)
  }

  var _dialogResolver = null
  var _dialogLastFocus = null
  // 「次按钮」可选携带的跳转链接（如「工作台」按钮）：仅点按钮时导航，
  // 右上角关闭 / Esc / 点遮罩仍按普通取消处理，不跳转。
  var _dialogCancelHref = null

  function createConfirmDialog() {
    dom.dialogOverlay = el('div', PREFIX + '-dialog-overlay', {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': PREFIX + '-dialog-heading',
      hidden: ''
    })
    var dialog = el('div', PREFIX + '-dialog')
    // 确认框形态无标题栏：关闭钮浮动右上角，直接挂在面板上
    dom.dialogClose = el('button', PREFIX + '-dialog-close', { type: 'button', 'aria-label': t('关闭'), html: ICON_DIALOG_CLOSE })

    var body = el('div', PREFIX + '-dialog-body')
    var message = el('div', PREFIX + '-dialog-message')
    dom.dialogIcon = el('span', PREFIX + '-dialog-icon warn', { 'aria-hidden': 'true', html: ICON_DIALOG_WARN })
    var copy = el('div', PREFIX + '-dialog-copy')
    dom.dialogHeading = el('p', PREFIX + '-dialog-heading', { id: PREFIX + '-dialog-heading' })
    dom.dialogDesc = el('p', PREFIX + '-dialog-desc')
    copy.appendChild(dom.dialogHeading)
    copy.appendChild(dom.dialogDesc)
    message.appendChild(dom.dialogIcon)
    message.appendChild(copy)
    body.appendChild(message)

    var footer = el('div', PREFIX + '-dialog-footer')
    dom.dialogCancel = el('button', PREFIX + '-dialog-btn secondary', { type: 'button', text: t('取消') })
    dom.dialogOk = el('button', PREFIX + '-dialog-btn primary', { type: 'button', text: t('确定') })
    footer.appendChild(dom.dialogCancel)
    footer.appendChild(dom.dialogOk)

    dialog.appendChild(dom.dialogClose)
    dialog.appendChild(body)
    dialog.appendChild(footer)
    dom.dialogOverlay.appendChild(dialog)

    function finish(result) {
      closeConfirmDialog(result)
    }
    dom.dialogOverlay.addEventListener('click', function (e) {
      if (e.target === dom.dialogOverlay) finish(false)
    })
    dom.dialogClose.addEventListener('click', function () { finish(false) })
    dom.dialogCancel.addEventListener('click', function () {
      var href = _dialogCancelHref
      _dialogCancelHref = null
      finish(false)
      if (href) {
        // 新标签页打开工作台，保留当前编辑现场（可能还有未保存的修改）。
        try { window.open(href, '_blank') } catch (eOpen) {}
      }
    })
    dom.dialogOk.addEventListener('click', function () { finish(true) })
    document.addEventListener('keydown', function (e) {
      if (!dom.dialogOverlay || !dom.dialogOverlay.classList.contains('is-open')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        finish(false)
        return
      }
      if (e.key !== 'Tab') return
      var focusables = getDialogFocusable()
      if (!focusables.length) { e.preventDefault(); return }
      var first = focusables[0]
      var last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }, true)
  }

  function getDialogFocusable() {
    if (!dom.dialogOverlay) return []
    return Array.prototype.slice.call(
      dom.dialogOverlay.querySelectorAll('button:not([disabled])')
    ).filter(function (node) { return node.offsetParent !== null })
  }

  function confirmDialog(opts) {
    opts = opts || {}
    return new Promise(function (resolve) {
      if (!dom.dialogOverlay) {
        resolve(window.confirm(opts.heading || opts.message || ''))
        return
      }
      if (_dialogResolver) {
        _dialogResolver(false)
        _dialogResolver = null
      }
      _dialogResolver = resolve
      _dialogLastFocus = document.activeElement
      dom.dialogHeading.textContent = opts.heading || opts.message || ''
      if (opts.desc) {
        dom.dialogDesc.hidden = false
        dom.dialogDesc.textContent = opts.desc
      } else {
        dom.dialogDesc.hidden = true
        dom.dialogDesc.textContent = ''
      }
      var tone = opts.tone === 'info' ? 'info' : 'warn'
      dom.dialogIcon.className = PREFIX + '-dialog-icon ' + tone
      dom.dialogIcon.innerHTML = tone === 'info' ? ICON_DIALOG_INFO : ICON_DIALOG_WARN
      _dialogCancelHref = opts.cancelHref || null
      dom.dialogCancel.textContent = opts.cancelText || t('取消')
      dom.dialogOk.textContent = opts.okText || t('确定')
      dom.dialogOverlay.hidden = false
      requestAnimationFrame(function () {
        dom.dialogOverlay.classList.add('is-open')
        try { dom.dialogOk.focus() } catch (err) {}
      })
    })
  }

  function closeConfirmDialog(result) {
    if (!dom.dialogOverlay) return
    dom.dialogOverlay.classList.remove('is-open')
    setTimeout(function () {
      if (!dom.dialogOverlay.classList.contains('is-open')) dom.dialogOverlay.hidden = true
    }, 200)
    var resolver = _dialogResolver
    _dialogResolver = null
    if (resolver) resolver(!!result)
    var focusEl = _dialogLastFocus
    _dialogLastFocus = null
    if (focusEl && typeof focusEl.focus === 'function') {
      try { focusEl.focus() } catch (err) {}
    }
  }

  // ========== Control Renderers ==========

  var _renderTimer = null
  function getStructureNav() {
    var nodes = collectStructureNodes()
    var focus = findStructureFocus(nodes)
    if (!focus) return { nodes: nodes, focus: null, prev: null, next: null }
    var prev = focus.index > 0 ? nodes[focus.index - 1] : null
    var nextIndex = focus.index + (focus.inList ? 1 : 0)
    var next = nextIndex < nodes.length ? nodes[nextIndex] : null
    return { nodes: nodes, focus: focus, prev: prev, next: next }
  }

  function escapeCssIdent(value) {
    if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(value)
    return String(value).replace(/[^a-zA-Z0-9_-]/g, function (ch) { return '\\' + ch })
  }

  function meaningfulClassList(node, limit) {
    return Array.prototype.filter.call((node && node.classList) || [], function (name) {
      return !!(name && name.length > 2 && !/^\d+$/.test(name) && !/\d{4,}/.test(name) &&
        !hasPrefix(name, 'css-') && !hasPrefix(name, 'jsx-') && !hasPrefix(name, 'sc-') &&
        !hasPrefix(name, PREFIX))
    }).slice(0, limit || 2)
  }

  function attrSharedSelector(node) {
    if (!node || node.nodeType !== 1) return null
    var tag = node.nodeName.toLowerCase()
    var attrs = ['data-testid', 'data-test', 'data-qa', 'data-cy', 'name', 'aria-label', 'role']
    for (var i = 0; i < attrs.length; i++) {
      var key = attrs[i]
      var val = node.getAttribute && node.getAttribute(key)
      if (!val) continue
      var sel = tag + '[' + key + '="' + escapeCssIdent(val) + '"]'
      try { if (document.querySelectorAll(sel).length > 1) return sel } catch (e) {}
    }
    return null
  }

  function classSharedSelector(node) {
    if (!node || node.nodeType !== 1) return null
    var classes = meaningfulClassList(node, 2)
    if (!classes.length) return null
    var sel = node.nodeName.toLowerCase() + classes.map(function (c) { return '.' + escapeCssIdent(c) }).join('')
    try {
      // 上限与标签匹配一致（24）：类名组比标签组更精确，放宽后大列表也能按类分组。
      var count = document.querySelectorAll(sel).length
      if (count > 1 && count <= 24) return sel
    } catch (e) {}
    return null
  }

  function localNodeSelector(node) {
    var tag = node.nodeName.toLowerCase()
    var byAttr = attrSharedSelector(node)
    if (byAttr) return byAttr
    var classes = meaningfulClassList(node, 2)
    if (classes.length) return tag + classes.map(function (c) { return '.' + escapeCssIdent(c) }).join('')
    var siblings = Array.prototype.filter.call((node.parentElement && node.parentElement.children) || [], function (child) {
      return child.nodeName === node.nodeName
    })
    var index = siblings.indexOf(node) + 1
    return tag + ':nth-of-type(' + Math.max(1, index) + ')'
  }

  function relativeSelector(from, to) {
    var parts = []
    var cur = to
    while (cur && cur !== from) {
      parts.unshift(localNodeSelector(cur))
      cur = cur.parentElement
    }
    return cur === from ? parts.join(' > ') : ''
  }

  function buildSharedSelector(node) {
    if (!node || node.nodeType !== 1) return null
    var parent = node.parentElement
    var depth = 0
    while (parent && parent !== document.body && depth < 4) {
      var anchor = attrSharedSelector(parent) || classSharedSelector(parent)
      if (anchor) {
        var path = relativeSelector(parent, node)
        if (path) {
          var nested = anchor + ' > ' + path
          try { if (document.querySelectorAll(nested).length > 1) return nested } catch (e) {}
        }
      }
      parent = parent.parentElement
      depth++
    }
    var byAttr = attrSharedSelector(node)
    if (byAttr) return byAttr
    var byClass = classSharedSelector(node)
    if (byClass) return byClass
    // 有类名/属性锚点但类名唯一（只命中自己）时，同类就是它自己——不再退化
    // 到全文档标签匹配，否则会把散落页面各处的同标签元素（如全部 <p>）误判
    // 为同类。无类名元素（纯 <p>/<li> 等）才允许标签兜底，且兜底已收窄为
    // 「同父同标签兄弟」（tagSharedSelector 内实现），不再全文档匹配。
    if (meaningfulClassList(node, 2).length) return null
    var byTag = tagSharedSelector(node)
    if (byTag) return byTag
    return null
  }

  function tagSharedSelector(node) {
    if (!node || !node.tagName) return null
    var tag = node.tagName.toLowerCase()
    if (!/^(h[1-6]|p|button|a|li|label|figcaption|blockquote)$/.test(tag)) return null
    // 无类名元素的标签兜底必须收窄到「同父同标签兄弟」：父容器可唯一定位时
    // 用「父选择器 > tag」分组。禁止全文档裸标签匹配（如 `p`）——正文段落
    // 较多的页面（卡片列表等）会把互不相关的段落全部误判为同类。
    var parent = node.parentElement
    if (!parent || parent === document.body) return null
    var children = parent.children || []
    var sameTag = 0
    for (var i = 0; i < children.length; i++) {
      var child = children[i]
      if (child && child.nodeName && child.nodeName.toLowerCase() === tag && !isVE(child)) sameTag++
    }
    if (sameTag <= 1 || sameTag > 24) return null
    var parentSel = localNodeSelector(parent)
    if (!parentSel) return null
    try {
      // 父选择器必须只命中这个父容器（nth-of-type 记法在不同父级下可能重复命中）。
      if (document.querySelectorAll(parentSel).length !== 1) return null
      var sel = parentSel + ' > ' + tag
      var list = Array.prototype.filter.call(document.querySelectorAll(sel), function (el) {
        return el && el.isConnected && !isVE(el)
      })
      return list.length > 1 && list.length <= 24 ? sel : null
    } catch (e) {
      return null
    }
  }

  function findSharedCandidates(node) {
    if (!node || !node.isConnected) return []
    var sel = buildSharedSelector(node)
    if (!sel) return [node]
    try {
      var list = Array.prototype.filter.call(document.querySelectorAll(sel), function (el) {
        return el && el.isConnected && !isVE(el)
      })
      return list.length ? list : [node]
    } catch (e) {
      return [node]
    }
  }

  function clearSharedMarks() {
    each(document.querySelectorAll('[data-ve-shared-key]'), function (el) {
      el.removeAttribute('data-ve-shared-key')
    })
  }

  function ensureSharedOvLayer() {
    if (dom.sharedOvLayer) return dom.sharedOvLayer
    dom.sharedOvLayer = el('div', PREFIX + '-shared-ov-layer')
    if (dom.root) dom.root.appendChild(dom.sharedOvLayer)
    else document.body.appendChild(dom.sharedOvLayer)
    return dom.sharedOvLayer
  }

  function clearSharedOverlays() {
    if (!dom.sharedOvLayer) return
    dom.sharedOvLayer.innerHTML = ''
  }

  function updateSharedOverlays() {
    clearSharedOverlays()
    if (!state.sharedScopeEnabled || !state.selected || !state.selected.isConnected) return
    var targets = findSharedCandidates(state.selected)
    if (!targets.length) return
    syncSharedMarks(targets, true, state.selected)
    var layer = ensureSharedOvLayer()
    each(targets, function (node) {
      if (!node || node === state.selected) return
      var ov = el('div', PREFIX + '-shared-ov')
      layer.appendChild(ov)
      positionOv(ov, node)
    })
  }

  function syncSharedMarks(targets, enabled, source) {
    clearSharedMarks()
    if (!enabled || !source) return
    var sel = buildSharedSelector(source)
    var key = sel ? 'shared:' + sel : 'shared:single'
    each(targets || [], function (el) {
      if (el && el.setAttribute) el.setAttribute('data-ve-shared-key', key)
    })
  }

  function getStyleTargets() {
    if (!state.selected || !state.selected.isConnected) return []
    if (!state.sharedScopeEnabled) {
      clearSharedMarks()
      clearSharedOverlays()
      return [state.selected]
    }
    var targets = findSharedCandidates(state.selected)
    syncSharedMarks(targets, true, state.selected)
    return targets
  }

  function withStyleTargets(mutator, controlKey) {
    var targets = getStyleTargets()
    if (!targets.length) return
    if (!state.showStyleChanges) {
      state.showStyleChanges = true
      syncStyleChangesVisibility()
      syncShowChangesToggleBtn()
    }
    pushHistory('style')
    each(targets, function (node) {
      ensureOriginalStyle(node)
      mutator(node)
      if (controlKey) {
        if (Array.isArray(controlKey)) {
          each(controlKey, function (k) { if (k) markControlDirty(node, k) })
        } else {
          markControlDirty(node, controlKey)
        }
      }
    })
    updateSelOverlay()
    syncStyleChangesVisibility()
    syncCtrlClearIcons()
    syncOpsChangeButtons()
  }

  function sharedScopeTipText(count) {
    var siteLike = isSitePreviewSession() || isStandaloneCssSession()
    if (!state.sharedScopeEnabled) {
      return siteLike ? t('写回元素专属规则（仅当前元素）') : t('仅支持修改当前元素')
    }
    if (siteLike) return t('已开启同类：写回类规则，匹配元素会一起变')
    var n = count != null ? count : (state.selected ? findSharedCandidates(state.selected).length : 1)
    return t('已开启修改同类元素，当前命中 N 个同类元素').replace('N', String(Math.max(1, n)))
  }

  function ensureHoverTip() {
    if (dom.scopeTip) return dom.scopeTip
    dom.scopeTip = el('div', PREFIX + '-scope-tip')
    if (dom.root) dom.root.appendChild(dom.scopeTip)
    else document.body.appendChild(dom.scopeTip)
    return dom.scopeTip
  }

  function hideHoverTip() {
    if (dom.scopeTip) dom.scopeTip.classList.remove('show')
  }

  function hideScopeTip() { hideHoverTip() }

  function showHoverTip(anchor, text) {
    if (!anchor || !text) {
      hideHoverTip()
      return
    }
    var tip = ensureHoverTip()
    tip.textContent = text
    tip.classList.add('show')
    tip.classList.remove('above', 'below')
    var r = anchor.getBoundingClientRect()
    var tw = tip.offsetWidth || 220
    var th = tip.offsetHeight || 28
    var left = Math.round(r.left + r.width / 2 - tw / 2)
    left = Math.max(8, Math.min(left, window.innerWidth - tw - 8))
    var top = Math.round(r.bottom + 8)
    if (top + th > window.innerHeight - 8) {
      top = Math.max(8, Math.round(r.top - th - 8))
      tip.classList.add('above')
    } else {
      tip.classList.add('below')
    }
    tip.style.left = left + 'px'
    tip.style.top = top + 'px'
  }

  function showScopeTip(anchor) {
    showHoverTip(anchor, sharedScopeTipText())
  }

  function bindCapsuleTip(node, textOrFn) {
    if (!node) return
    node.removeAttribute('title')
    function tipText() {
      return typeof textOrFn === 'function' ? textOrFn() : textOrFn
    }
    node.addEventListener('mouseenter', function () { showHoverTip(node, tipText()) })
    node.addEventListener('mouseleave', hideHoverTip)
    node.addEventListener('focus', function () { showHoverTip(node, tipText()) })
    node.addEventListener('blur', hideHoverTip)
  }

  function createPanelHeader() {
    var wrap = el('div', PREFIX + '-panel-chrome')
    var dock = el('div', PREFIX + '-panel-dock-handle', {
      'aria-label': t('拖动编辑器')
    })
    bindCapsuleTip(dock, t('拖动停靠到左侧或右侧 · 双击复位'))
    var title = el('div', PREFIX + '-panel-title')
    var tabs = el('div', PREFIX + '-panel-tabs')
    var styleTab = el('button', PREFIX + '-panel-tab' + (state.panelTab === 'style' ? ' active' : ''), {
      type: 'button',
      text: t('样式'),
      'aria-current': state.panelTab === 'style' ? 'page' : 'false'
    })
    var codeTab = el('button', PREFIX + '-panel-tab' + (state.panelTab === 'code' ? ' active' : ''), {
      type: 'button',
      text: t('代码'),
      'aria-current': state.panelTab === 'code' ? 'page' : 'false'
    })
    function stopDrag(e) { e.stopPropagation() }
    function bindTab(btn, tab) {
      btn.addEventListener('pointerdown', stopDrag)
      btn.addEventListener('mousedown', stopDrag)
      btn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        if (state.panelTab === tab) return
        state.panelTab = tab
        renderPanel()
      })
    }
    bindTab(styleTab, 'style')
    bindTab(codeTab, 'code')
    tabs.appendChild(styleTab)
    tabs.appendChild(codeTab)

    var actions = el('div', PREFIX + '-panel-header-actions')
    var showOn = !!state.showStyleChanges
    var showBtn = el('button', PREFIX + '-scope-toggle' + (showOn ? ' active' : ''), {
      type: 'button',
      'aria-pressed': showOn ? 'true' : 'false',
      'aria-label': t('显示更改')
    })
    showBtn.appendChild(el('span', PREFIX + '-scope-toggle-label', { text: t('显示更改') }))
    var showSw = el('span', PREFIX + '-scope-toggle-switch', { 'aria-hidden': 'true' })
    showSw.appendChild(el('span', PREFIX + '-scope-toggle-thumb'))
    showBtn.appendChild(showSw)
    showBtn.addEventListener('pointerdown', stopDrag)
    showBtn.addEventListener('mousedown', stopDrag)
    bindCapsuleTip(showBtn, tipWithChord('切换显示更改', ALT_KEY, SHIFT_KEY, 'V'))
    showBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      hideHoverTip()
      toggleShowStyleChanges()
      if (showBtn.blur) showBtn.blur()
    })

    var listsBtn = el('button', PREFIX + '-panel-icon-btn', {
      type: 'button',
      html: ICON_CHEVRON_UP,
      'aria-label': t('收起面板列表'),
      'aria-expanded': 'true'
    })
    dom.panelListsBtn = listsBtn
    refreshPanelListsToggleBtn()
    bindCapsuleTip(listsBtn, function () {
      return arePanelListsCollapsed() ? t('展开面板列表') : t('收起面板列表')
    })
    listsBtn.addEventListener('pointerdown', stopDrag)
    listsBtn.addEventListener('mousedown', stopDrag)
    listsBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      hideHoverTip()
      setPanelListsCollapsed(!arePanelListsCollapsed())
    })

    if (state.panelTab === 'style') actions.appendChild(listsBtn)
    else dom.panelListsBtn = null
    actions.appendChild(showBtn)
    title.appendChild(tabs)
    title.appendChild(actions)
    wrap.appendChild(dock)
    wrap.appendChild(title)
    return { wrap: wrap, title: title, dock: dock }
  }

  function createGroupHeader(label, icon) {
    var header = el('div', PREFIX + '-group-hd')
    if (icon) header.appendChild(el('span', PREFIX + '-group-hd-icon', { html: icon }))
    header.appendChild(el('span', PREFIX + '-group-hd-label', { text: label }))
    header.appendChild(el('span', PREFIX + '-group-hd-chevron', { html: ICON_CHEVRON_DOWN }))
    return header
  }

  function createGroupBody() {
    var bd = el('div', PREFIX + '-group-bd')
    var inner = el('div', PREFIX + '-group-bd-inner')
    bd.appendChild(inner)
    return { bd: bd, inner: inner }
  }

  function arePanelListsCollapsed() {
    if (!state.opsCollapsed) return false
    for (var i = 0; i < GROUPS.length; i++) {
      if (!GROUPS[i].collapsed) return false
    }
    return true
  }

  function refreshPanelListsToggleBtn() {
    var btn = dom.panelListsBtn
    if (!btn || !btn.isConnected) return
    var collapsed = arePanelListsCollapsed()
    btn.innerHTML = collapsed ? ICON_CHEVRON_DOWN : ICON_CHEVRON_UP
    btn.setAttribute('aria-label', collapsed ? t('展开面板列表') : t('收起面板列表'))
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true')
    btn.classList.toggle('active', collapsed)
  }

  function setPanelListsCollapsed(collapsed) {
    state.panelListsCollapsed = !!collapsed
    state.opsCollapsed = !!collapsed
    state.contentCollapsed = !!collapsed
    state.linkCollapsed = !!collapsed
    GROUPS.forEach(function (g) { g.collapsed = !!collapsed })
    if (dom.panelInner && state.layoutOpen && state.panelTab !== 'code') {
      var groups = dom.panelInner.querySelectorAll('.' + PREFIX + '-group')
      for (var i = 0; i < groups.length; i++) {
        groups[i].classList.toggle('collapsed', !!collapsed)
      }
      refreshPanelListsToggleBtn()
      return
    }
    refreshPanelListsToggleBtn()
  }

  function syncPanelListsCollapsedFlag() {
    state.panelListsCollapsed = arePanelListsCollapsed()
    refreshPanelListsToggleBtn()
  }

  function renderPanel(opts) {
    opts = opts || {}
    if (!state.layoutOpen) return
    if (!state.selected) {
      state.layoutOpen = false
      closeColorPopover()
      updateToolbarState()
      return
    }
    closeColorPopover()
    closeAllCustomSelects()
    hideScopeTip()
    clearTimeout(_renderTimer)
    _renderTimer = null

    var prevScroll = 0
    if (opts.keepScroll && dom.panelInner) {
      var prevBody = dom.panelInner.querySelector('.' + PREFIX + '-panel-body')
      if (prevBody) prevScroll = prevBody.scrollTop
    }

    dom.panelInner.classList.remove('fade')
    dom.panelInner.innerHTML = ''
    var body = el('div', PREFIX + '-panel-body')
    var header = createPanelHeader()
    dom.panelInner.appendChild(header.wrap)
    if (!state.selected) {
      state.layoutOpen = false
      updateToolbarState()
      return
    }
    if (state.panelTab === 'code') {
      body.appendChild(renderCodeSections(state.selected))
      dom.panelInner.appendChild(body)
      if (prevScroll) body.scrollTop = prevScroll
      return
    }
    var target = state.selected
    if (isSitePreviewSession() || isStandaloneCssSession()) {
      var siteTarget = el('div', PREFIX + '-panel-tip ' + PREFIX + '-site-target', {
        'data-ve-site-target': '1',
        'data-ve-panel-tip': '1'
      })
      // 先隐藏再由 syncSiteStyleTargetHint 决定显隐：杜绝空提示框闪现。
      siteTarget.hidden = true
      siteTarget.appendChild(el('span', PREFIX + '-panel-tip-icon', {
        html: ICON_BULB,
        'aria-hidden': 'true'
      }))
      siteTarget.appendChild(el('span', PREFIX + '-panel-tip-text', {
        'data-ve-site-target-text': '1',
        text: ''
      }))
      body.appendChild(siteTarget)
      // sync 需要 host 已挂入 panelInner 才能查到（见下文 appendChild），挂载后再统一刷新。
    }
    body.appendChild(renderBlockTools(target))
    body.appendChild(renderOpsSection(target))
    var link = closestAnchor(target)
    if (link) body.appendChild(renderLinkSection(link))
    var contentTools = renderContentTools(target)
    if (contentTools) body.appendChild(contentTools)

    GROUPS.forEach(function (g) {
      var section = el('div', PREFIX + '-group' + (g.collapsed ? ' collapsed' : ''))
      var groupHeader = createGroupHeader(g.group, g.icon)
      groupHeader.addEventListener('click', function () {
        section.classList.toggle('collapsed')
        g.collapsed = section.classList.contains('collapsed')
        syncPanelListsCollapsedFlag()
      })
      section.appendChild(groupHeader)
      var groupBody = createGroupBody()
      var i = 0
      while (i < g.controls.length) {
        var ctrl = g.controls[i]
        if (ctrl.half) {
          var grid = el('div', PREFIX + '-ctrl-grid')
          while (i < g.controls.length && g.controls[i].half) {
            grid.appendChild(renderControl(g.controls[i]))
            i++
          }
          groupBody.inner.appendChild(grid)
          continue
        }
        groupBody.inner.appendChild(renderControl(ctrl))
        i++
      }
      section.appendChild(groupBody.bd)
      body.appendChild(section)
    })
    dom.panelInner.appendChild(body)
    // body 挂载后才能查到 site-target host：统一在此刷新显隐（修复空提示框）。
    if (isSitePreviewSession() || isStandaloneCssSession()) syncSiteStyleTargetHint()
    if (prevScroll) body.scrollTop = prevScroll
  }

  function escapeCodeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
  }

  function camelToKebab(prop) {
    var s = String(prop || '')
    if (!s) return ''
    var kebab = s.replace(/([A-Z])/g, function (m) { return '-' + m.toLowerCase() })
    // webkitFoo / mozFoo / msFoo / oFoo → -webkit-foo …
    if (/^(webkit|moz|ms|o)-/.test(kebab)) return '-' + kebab
    return kebab
  }

  function isColorLikeProp(camelProp) {
    return /^(color|backgroundColor|borderColor|borderTopColor|borderRightColor|borderBottomColor|borderLeftColor|outlineColor|textDecorationColor|caretColor|webkitTextFillColor)$/.test(camelProp || '')
  }

  function colorsEquivalent(a, b) {
    var ca = parseCssColor(a)
    var cb = parseCssColor(b)
    if (!ca || !cb) return false
    if ((ca.a <= 0 || ca.transparent) && (cb.a <= 0 || cb.transparent)) return true
    return ca.r === cb.r && ca.g === cb.g && ca.b === cb.b && Math.abs((ca.a || 0) - (cb.a || 0)) < 0.02
  }

  function normalizeTextAlign(v) {
    var s = String(v || '').trim().toLowerCase()
    if (s === 'left') return 'start'
    if (s === 'right') return 'end'
    return s
  }

  function styleValueMatches(node, camelProp, intended) {
    if (!node) return false
    var want = String(intended == null ? '' : intended).trim()
    var got = String(cs(node, camelProp) || '').trim()
    if (!want && !got) return true
    if (isColorLikeProp(camelProp)) return colorsEquivalent(want, got)

    var wantLow = want.toLowerCase()
    var gotLow = got.toLowerCase()
    if (wantLow === gotLow) return true

    if (camelProp === 'textAlign') {
      return normalizeTextAlign(wantLow) === normalizeTextAlign(gotLow)
    }

    if (camelProp === 'fontWeight') {
      var map = { bold: '700', normal: '400', lighter: '300', bolder: '700' }
      var wa = map[wantLow] || wantLow
      var wb = map[gotLow] || gotLow
      var na = parseFloat(wa)
      var nb = parseFloat(wb)
      if (!isNaN(na) && !isNaN(nb)) return Math.round(na) === Math.round(nb)
      return wa === wb
    }

    if (camelProp === 'lineHeight') {
      if (wantLow === 'normal') return gotLow === 'normal'
      var li = parseFloat(want)
      var lc = parseFloat(got)
      if (isNaN(li) || isNaN(lc)) return false
      if (!/px/i.test(want) && /px/i.test(got)) {
        var fs = parseFloat(cs(node, 'fontSize')) || 16
        return Math.abs(li * fs - lc) < 0.6
      }
      return Math.abs(li - lc) < 0.05
    }

    if (camelProp === 'letterSpacing' || camelProp === 'wordSpacing') {
      if ((wantLow === 'normal' || wantLow === '0' || wantLow === '0px') &&
        (gotLow === 'normal' || gotLow === '0px' || gotLow === '0')) return true
    }

    if (camelProp === 'backgroundImage' || camelProp === 'background') {
      if ((wantLow === 'none' || wantLow === '') && (gotLow === 'none' || gotLow === '')) return true
      var compact = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, '') }
      var cw = compact(want)
      var cg = compact(got)
      return !!cw && !!cg && (cw === cg || cg.indexOf(cw) !== -1 || cw.indexOf(cg) !== -1)
    }

    if (camelProp === 'backgroundClip' || camelProp === 'webkitBackgroundClip') {
      return wantLow.replace(/^webkit-/, '') === gotLow.replace(/^webkit-/, '') ||
        (wantLow.indexOf('text') !== -1 && gotLow.indexOf('text') !== -1)
    }

    if (camelProp === 'fontFamily') {
      var primary = function (v) {
        return String(v || '').split(',')[0].replace(/['"]/g, '').trim().toLowerCase()
      }
      return primary(want) === primary(got)
    }

    var numA = parseFloat(want)
    var numB = parseFloat(got)
    if (!isNaN(numA) && !isNaN(numB) && /^-?[\d.]+/.test(want) && /^-?[\d.]+/.test(got)) {
      return Math.abs(numA - numB) < 0.05
    }

    return wantLow.replace(/\s+/g, ' ') === gotLow.replace(/\s+/g, ' ')
  }

  function computedStyleChanged(before, after, camelProp) {
    if (before === after) return false
    if (isColorLikeProp(camelProp)) return !colorsEquivalent(before, after)
    if (camelProp === 'textAlign') return normalizeTextAlign(before) !== normalizeTextAlign(after)
    var na = parseFloat(before)
    var nb = parseFloat(after)
    if (!isNaN(na) && !isNaN(nb) && /^-?[\d.]+/.test(String(before)) && /^-?[\d.]+/.test(String(after))) {
      return Math.abs(na - nb) >= 0.05
    }
    return String(before || '').trim() !== String(after || '').trim()
  }

  /** Write host inline styles; escalate to !important only when author !important blocks the edit. */
  function setInlineStyle(node, camelProp, value) {
    if (!node || !node.style) return
    var kebab = camelToKebab(camelProp)
    if (!kebab) return
    if (value === '' || value == null) {
      node.style.removeProperty(kebab)
      return
    }
    var next = String(value)
    var before = cs(node, camelProp)
    node.style.removeProperty(kebab)
    node.style.setProperty(kebab, next)
    // Fast path: computed value already reflects the intended edit.
    if (styleValueMatches(node, camelProp, next)) return
    var after = cs(node, camelProp)
    // Serialization differs (left→start, %→px, etc.) but cascade accepted the inline style.
    if (computedStyleChanged(before, after, camelProp)) return
    // Computed unchanged and still not matching → likely blocked by author !important.
    node.style.setProperty(kebab, next, 'important')
  }

  function resolveLengthPx(node, camelProp, value) {
    var raw = String(value == null ? '' : value).trim()
    if (!raw || /^(auto|none|inherit|initial|unset|max-content|min-content|fit-content)$/i.test(raw)) return NaN
    var num = parseFloat(raw)
    if (isNaN(num)) return NaN
    if (/%\s*$/.test(raw)) {
      var parent = node.parentElement
      if (!parent) return NaN
      var basis = camelProp === 'width' || camelProp === 'maxWidth' || camelProp === 'minWidth'
        ? parent.clientWidth
        : parent.clientHeight
      return basis * num / 100
    }
    if (/em\s*$/i.test(raw)) {
      var fs = parseFloat(cs(node, 'fontSize')) || 16
      return num * fs
    }
    if (/rem\s*$/i.test(raw)) {
      var rootFs = parseFloat(cs(document.documentElement, 'fontSize')) || 16
      return num * rootFs
    }
    return num
  }

  /** When width/height hits max-/min-*, keep the bound in sync with the edited size. */
  function reconcileSizeConstraints(node, camelProp, value) {
    if (!node || (camelProp !== 'width' && camelProp !== 'height')) return false
    if (value === '' || value == null || String(value).trim() === 'auto') return false
    var wantPx = resolveLengthPx(node, camelProp, value)
    if (isNaN(wantPx)) return false

    var maxProp = camelProp === 'width' ? 'maxWidth' : 'maxHeight'
    var minProp = camelProp === 'width' ? 'minWidth' : 'minHeight'
    var maxRaw = cs(node, maxProp)
    var maxPx = maxRaw && maxRaw !== 'none' ? parseFloat(maxRaw) : NaN
    // Only touch min when it was explicitly set (inline). Flex `min-*: auto` often
    // computes to content size and would falsely sync + refresh the panel.
    var minInline = node.style ? String(node.style[minProp] || '').trim() : ''
    var minPx = NaN
    if (minInline && minInline !== 'auto' && minInline !== 'none') {
      minPx = resolveLengthPx(node, minProp, minInline)
      if (isNaN(minPx)) minPx = parseFloat(cs(node, minProp))
    }
    var changed = false
    var next = String(value)

    // width/height >= max-* → raise max to the same value (only if max is actually set)
    if (!isNaN(maxPx) && wantPx >= maxPx - 0.5) {
      setInlineStyle(node, maxProp, next)
      changed = true
    }
    // width/height <= explicit min-* → lower min to the same value
    if (!isNaN(minPx) && minPx > 0.5 && wantPx <= minPx + 0.5) {
      setInlineStyle(node, minProp, next)
      changed = true
    }
    if (changed) setInlineStyle(node, camelProp, next)
    return changed
  }

  function refreshSizeDimensionFields() {
    if (!state.selected || !dom.panelInner) return
    each(dom.panelInner.querySelectorAll('[data-ve-dim-prop]'), function (field) {
      var prop = field.getAttribute('data-ve-dim-prop')
      if (!prop) return
      var input = field.querySelector('.' + PREFIX + '-dim-input')
      var unitEl = field.querySelector('.' + PREFIX + '-dim-unit')
      if (!input) return
      var parsed = parseDimValue(readDimensionRaw(state.selected, prop))
      input.value = parsed.num
      if (unitEl) unitEl.textContent = parsed.unit || ''
      field.classList.toggle('keyword', !!(parsed.keyword || !parsed.unit))
      input.inputMode = (parsed.keyword || !parsed.unit) ? 'text' : 'decimal'
    })
  }

  var CODE_STYLE_DEFAULTS = STYLE_CONST.CODE_STYLE_DEFAULTS || {}

  function shortenFontFamily(raw) {
    if (!raw) return raw
    var first = String(raw).split(',')[0].trim().replace(/^["']|["']$/g, '')
    return first || raw
  }

  function formatCodeColorValue(raw) {
    var c = parseCssColor(raw)
    if (c.transparent || c.a === 0) return 'transparent'
    if (c.a < 1) {
      var a = Math.round(c.a * 1000) / 1000
      return 'rgba(' + Math.round(c.r) + ', ' + Math.round(c.g) + ', ' + Math.round(c.b) + ', ' + a + ')'
    }
    return '#' + [c.r, c.g, c.b].map(hexByte).join('')
  }

  function formatCodePropValue(prop, value) {
    var p = String(prop || '')
    var v = String(value == null ? '' : value)
    if (/color|fill|stroke/.test(p) && /^(#|rgb|hsl|transparent)/i.test(v.trim())) {
      return formatCodeColorValue(v)
    }
    if (p === 'font-family' || p === 'fontFamily') return shortenFontFamily(v)
    if (p === 'box-shadow' || p === 'boxShadow') {
      return v.replace(/rgba?\([^)]+\)/gi, function (m) { return formatCodeColorValue(m) })
    }
    if (p === 'text-shadow' || p === 'textShadow') {
      return v.replace(/rgba?\([^)]+\)/gi, function (m) { return formatCodeColorValue(m) })
    }
    return v
  }

  function collectInterestingStyleEntries(node) {
    var out = []
    if (!node) return out
    var computed = getComputedStyle(node)
    var border = {}
    Object.keys(CODE_STYLE_DEFAULTS).forEach(function (camel) {
      var def = CODE_STYLE_DEFAULTS[camel]
      var val = computed[camel]
      if (def && def !== val) {
        out.push({ prop: camelToKebab(camel), value: formatCodePropValue(camel, val) })
      }
    })
    ;['borderColor', 'borderWidth', 'borderStyle'].forEach(function (camel) {
      border[camel] = String(computed[camel] || '').replace(/, rgba/g, '\rrgba')
    })
    if (parseFloat(border.borderWidth) > 0) {
      out.push({ prop: 'border-color', value: formatCodePropValue('border-color', border.borderColor) })
      out.push({ prop: 'border-style', value: border.borderStyle })
      out.push({ prop: 'border-width', value: border.borderWidth })
    }
    out.sort(function (a, b) {
      if (a.prop < b.prop) return -1
      if (a.prop > b.prop) return 1
      return 0
    })
    return out
  }

  function splitCodeStyleEntries(node) {
    var all = collectInterestingStyleEntries(node)
    var styleAttr = (node && node.getAttribute && node.getAttribute('style')) || ''
    var inline = []
    var computed = []
    all.forEach(function (item) {
      if (styleAttr.indexOf(item.prop) !== -1) inline.push(item)
      else computed.push(item)
    })
    return { inlineEntries: inline, computedEntries: computed.slice(0, 20) }
  }

  function highlightCodeLine(line) {
    var t = String(line || '').trim()
    if (!t) return ''
    if (t.indexOf('/*') === 0) {
      return '<span class="' + PREFIX + '-code-token comment">' + escapeCodeHtml(t) + '</span>'
    }
    var m = t.match(/^([a-z-]+)(\s*:\s*)(.*?)(;?)$/i)
    if (!m) {
      return '<span class="' + PREFIX + '-code-token plain">' + escapeCodeHtml(t) + '</span>'
    }
    var valueHtml = escapeCodeHtml(m[3]).replace(
      /(rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8}|-?\d*\.?\d+(?:px|r?em|%|vh|vw|deg|ms|s)?)/g,
      function (token) {
        return '<span class="' + PREFIX + '-code-token value">' + token + '</span>'
      }
    )
    return [
      '<span class="' + PREFIX + '-code-token property">' + escapeCodeHtml(m[1]) + '</span>',
      '<span class="' + PREFIX + '-code-token punctuation">' + escapeCodeHtml(m[2]) + '</span>',
      valueHtml,
      m[4] ? '<span class="' + PREFIX + '-code-token punctuation">' + escapeCodeHtml(m[4]) + '</span>' : ''
    ].join('')
  }

  function formatCodeRuleHtml(selector, body, emptyFallback) {
    var lines = String(body || '').split('\n').map(function (line) {
      return line.replace(/\s+$/g, '')
    }).filter(function (line, i, arr) {
      return line || (i > 0 && i < arr.length - 1)
    })
    var bodyHtml = lines.length
      ? lines.map(function (line) {
        return '<span class="' + PREFIX + '-code-line">' + highlightCodeLine(line) + '</span>'
      }).join('')
      : '<span class="' + PREFIX + '-code-line"><span class="' + PREFIX + '-code-token comment">' +
        escapeCodeHtml(emptyFallback || '/* empty */') + '</span></span>'
    return [
      '<span class="' + PREFIX + '-code-line">',
      '<span class="' + PREFIX + '-code-token selector">' + escapeCodeHtml(selector || 'element') + '</span>',
      '<span class="' + PREFIX + '-code-token punctuation"> {</span>',
      '</span>',
      bodyHtml,
      '<span class="' + PREFIX + '-code-line"><span class="' + PREFIX + '-code-token punctuation">}</span></span>'
    ].join('')
  }

  function entriesToCodeBody(entries) {
    return (entries || []).map(function (item) {
      return '  ' + item.prop + ': ' + item.value + ';'
    }).join('\n')
  }

  function formatCodePathComment(target) {
    var nodes = getCodePathNodes(target)
    if (!nodes.length && target) nodes = [target]
    if (!nodes.length) return ''
    var path = nodes.map(function (node) { return shortElLabel(node) }).filter(Boolean).join(' > ')
    if (shouldAttachTextHint(target)) {
      var hint = elTextPreview(target, 40)
      if (hint) {
        return '/* ' + path + ' · "' + hint.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '" */'
      }
    }
    return '/* ' + path + ' */'
  }

  function formatCodeRuleText(selector, body, emptyFallback, pathComment) {
    var content = (body && String(body).trim()) ? body : ('  ' + (emptyFallback || '/* empty */'))
    var rule = (selector || 'element') + ' {\n' + content + '\n}'
    return pathComment ? (pathComment + '\n' + rule) : rule
  }

  function copyTextToClipboard(text, okToast) {
    var done = function () { showToast(okToast || t('已复制到剪贴板')) }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text) })
    } else {
      fallbackCopy(text)
    }
  }

  function renderCodeCard(title, selector, entries, emptyFallback, muted, pathComment) {
    var bodyText = entriesToCodeBody(entries)
    var plain = formatCodeRuleText(selector, bodyText, emptyFallback, pathComment)
    var card = el('div', PREFIX + '-code-card')
    var head = el('div', PREFIX + '-code-card-hd')
    head.appendChild(el('p', PREFIX + '-code-title', { text: title }))
    var copyBtn = el('button', PREFIX + '-code-copy', {
      type: 'button',
      html: ICON_COPY,
      'aria-label': t('复制'),
      title: t('复制')
    })
    copyBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      copyTextToClipboard(plain, t('已复制样式代码'))
    })
    head.appendChild(copyBtn)
    card.appendChild(head)
    card.appendChild(el('pre', PREFIX + '-code-block' + (muted ? ' muted' : ''), {
      html: formatCodeRuleHtml(selector, bodyText, emptyFallback)
    }))
    return card
  }

  function renderCodeSections(target) {
    var stack = el('div', PREFIX + '-code-stack')
    stack.appendChild(renderCodeHierarchy(target))

    var split = splitCodeStyleEntries(target)
    var label = shortElLabel(target)
    var pathComment = formatCodePathComment(target)
    stack.appendChild(renderCodeCard(
      t('Inline Style'), label, split.inlineEntries, '/* no inline overrides */', false, pathComment
    ))
    stack.appendChild(renderCodeCard(
      t('Computed Style'), label, split.computedEntries, '/* no computed styles */', true, pathComment
    ))
    return stack
  }

  function getCodePathNodes(target) {
    if (!target || !target.tagName || isVE(target)) return []
    if (target === document.body || target === document.documentElement) {
      return document.body ? [document.body] : []
    }
    var block = findBlock(target)
    var chain = []
    var cur = target
    while (cur && cur !== document.body && cur !== document.documentElement && !isVE(cur)) {
      chain.unshift(cur)
      if (block && cur === block) break
      cur = cur.parentElement
    }
    // When the selected node is itself the block root, still show its parent.
    if (chain.length === 1) {
      var parent = target.parentElement
      if (parent && parent !== document.body && parent !== document.documentElement && !isVE(parent)) {
        chain.unshift(parent)
      }
    }
    // Descendants of body should always show body at the front of the crumb.
    if (document.body && document.body.contains(target) && chain[0] !== document.body) {
      chain.unshift(document.body)
    }
    if (!chain.length) chain = [target]
    if (chain.length > 4) {
      if (chain[0] === document.body) chain = [document.body].concat(chain.slice(chain.length - 3))
      else chain = chain.slice(chain.length - 4)
    }
    return chain
  }

  function codePathLabel(node) {
    return shortElLabel(node)
  }

  function renderPathCrumb(target, opts) {
    opts = opts || {}
    var wrap = el('div', PREFIX + '-code-crumb')
    wrap.appendChild(el('span', PREFIX + '-code-crumb-icon', { html: ICON_LAYERS, 'aria-hidden': 'true' }))
    var path = el('div', PREFIX + '-code-crumb-path')
    var nodes = getCodePathNodes(target)
    if (!nodes.length) {
      path.appendChild(el('span', PREFIX + '-code-crumb-seg current', { text: t('未识别') }))
    }
    nodes.forEach(function (node, i) {
      if (i > 0) path.appendChild(el('span', PREFIX + '-code-crumb-sep', { text: '>', 'aria-hidden': 'true' }))
      var isCurrent = i === nodes.length - 1
      var btn = el('button', PREFIX + '-code-crumb-seg' + (isCurrent ? ' current' : ''), {
        type: 'button',
        text: codePathLabel(node),
        title: shortElLabel(node)
      })
      if (isCurrent) {
        btn.disabled = true
      } else {
        btn.addEventListener('click', function (e) {
          e.preventDefault()
          e.stopPropagation()
          selectElement(node)
          showToast(t('已从结构树选中 ') + shortElLabel(node))
        })
      }
      path.appendChild(btn)
    })
    wrap.appendChild(path)

    if (opts.withNav) {
      var nav = getStructureNav()
      var navRow = el('div', PREFIX + '-code-crumb-nav')
      var prevBtn = el('button', PREFIX + '-panel-icon-btn', {
        type: 'button',
        html: ICON_CHEVRON_LEFT,
        'aria-label': t('上一项')
      })
      var nextBtn = el('button', PREFIX + '-panel-icon-btn', {
        type: 'button',
        html: ICON_CHEVRON_RIGHT,
        'aria-label': t('下一项')
      })
      prevBtn.disabled = !nav.prev
      nextBtn.disabled = !nav.next
      bindCapsuleTip(prevBtn, function () {
        return nav.prev ? (t('上一项') + ' · ' + shortElLabel(nav.prev)) : t('没有上一项')
      })
      bindCapsuleTip(nextBtn, function () {
        return nav.next ? (t('下一项') + ' · ' + shortElLabel(nav.next)) : t('没有下一项')
      })
      if (nav.prev) {
        prevBtn.addEventListener('click', function (e) {
          e.preventDefault()
          e.stopPropagation()
          selectElement(nav.prev)
          showToast(t('已从结构树选中 ') + shortElLabel(nav.prev))
        })
      }
      if (nav.next) {
        nextBtn.addEventListener('click', function (e) {
          e.preventDefault()
          e.stopPropagation()
          selectElement(nav.next)
          showToast(t('已从结构树选中 ') + shortElLabel(nav.next))
        })
      }
      navRow.appendChild(prevBtn)
      navRow.appendChild(nextBtn)
      wrap.appendChild(navRow)
    }
    return wrap
  }

  function renderCodeHierarchy(target) {
    return renderPathCrumb(target)
  }

  function resetSelectedStyles() {
    var targets = getStyleTargets()
    if (!targets.length) return
    var siteEntries = collectSiteEntriesForSelection()
    // 同一元素可能同时存在默认 + 悬停（sel:hover）两条已落盘专属规则：
    // 循环移除全部候选（CSSOM 删一条后下一次查找自然命中下一条）。
    var ownedRemoved = 0
    var ownedToastPath = ''
    pushHistory('style-reset')
    each(targets, function (node) {
      restoreOriginalStyle(node)
    })
    if (siteEntries.length) revertSiteCssEntries(siteEntries)
    // 上限防御：唯一选择器候选只有 sel / sel:hover 两种，正常最多 2 条。
    for (var guard = 0; guard < 10; guard++) {
      var owned = findOwnedElementRuleInfo(state.selected)
      if (!owned) break
      if (!removeOwnedElementRule(owned)) break
      ownedRemoved++
      if (!ownedToastPath) ownedToastPath = owned.path || ''
      // 清掉指向它的残留改动记录。
      var removedSel = owned.selector
      state.siteCssChanges = (state.siteCssChanges || []).filter(function (entry) {
        return !(entry && entry.selector && removedSel &&
          entry.selector.replace(/\s+/g, ' ').trim() === removedSel.replace(/\s+/g, ' ').trim())
      })
    }
    syncHoverStylesheet()
    updateSelOverlay()
    syncChangeMarksClass()
    // toast 为单节点替换式：这里只发一条，专属规则移除信息更具体则优先。
    if (ownedRemoved > 0) {
      var ownedMsg = t('已移除元素专属规则') + (ownedRemoved > 1 ? ' ×' + ownedRemoved : '') +
        ' · ' + (ownedToastPath.split('/').pop() || ownedToastPath)
      showToast(ownedMsg, 2200)
    } else {
      showToast(t('重置成功'))
    }
    renderPanel({ keepScroll: true })
  }

  function ensureOriginalStyle(node) {
    if (!node || !node.getAttribute) return
    if (node.getAttribute(ATTR_MODIFIED) === '1') return
    var style = node.getAttribute('style')
    node.setAttribute(ATTR_ORIG_STYLE, style == null ? ORIG_STYLE_NONE : style)
    node.setAttribute(ATTR_MODIFIED, '1')
  }

  function ensureOriginalText(node) {
    if (!node || !node.getAttribute || !node.setAttribute) return
    if (node.hasAttribute(ATTR_ORIG_TEXT)) return
    node.setAttribute(ATTR_ORIG_TEXT, node.textContent || '')
  }

  function markModified(node) {
    if (!node || !node.setAttribute) return
    ensureOriginalStyle(node)
    node.setAttribute(ATTR_MODIFIED, '1')
  }

  function restoreOriginalStyle(node) {
    if (!node) return
    var orig = node.getAttribute(ATTR_ORIG_STYLE)
    if (orig && orig !== ORIG_STYLE_NONE) node.setAttribute('style', orig)
    else if (node.removeAttribute) node.removeAttribute('style')
    if (node.removeAttribute) {
      node.removeAttribute(ATTR_ORIG_STYLE)
      node.removeAttribute(ATTR_HOVER_STYLE)
      node.removeAttribute(ATTR_MODIFIED)
      node.removeAttribute(ATTR_HOVER_ID)
      node.removeAttribute(ATTR_LIVE_STYLE)
      node.removeAttribute(ATTR_DIRTY)
      node.removeAttribute(ATTR_DIRTY_HOVER)
      node.classList.remove(PREFIX + '-h-preview')
    }
  }

  function getTextChangeInfo(target) {
    if (!target) return null
    var nodes = [target]
    var editable = findContentTarget(target)
    if (editable && editable !== target) nodes.push(editable)
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i]
      if (!node || !node.hasAttribute || !node.hasAttribute(ATTR_ORIG_TEXT)) continue
      var orig = node.getAttribute(ATTR_ORIG_TEXT)
      if (orig == null) continue
      var current = node.textContent || ''
      if (orig !== current) return { node: node, orig: orig, current: current }
    }
    return null
  }

  function resolveImgForPrompt(target) {
    if (!target) return null
    if (target.tagName && String(target.tagName).toLowerCase() === 'img') return target
    var editable = findContentTarget(target)
    if (editable && editable.tagName && String(editable.tagName).toLowerCase() === 'img') return editable
    try {
      if (!target.querySelector) return null
      return target.querySelector('img[' + ATTR_ORIG_SRC + ']') ||
        target.querySelector('img[' + ATTR_ORIG_ALT + ']')
    } catch (e) {
      return null
    }
  }

  /** Img src / alt edits for AI prompts (parity with Vinspect getElementImageChangeInfo). */
  function getImageChangeInfo(target) {
    var img = resolveImgForPrompt(target)
    if (!img) return null
    var hasSrc = canRestoreImgSrc(img)
    var hasAlt = canRestoreImgAlt(img)
    if (!hasSrc && !hasAlt) return null
    var info = {
      node: img,
      has_src_change: hasSrc,
      has_alt_change: hasAlt,
      original_src: '',
      new_src: '',
      original_alt: '',
      new_alt: ''
    }
    if (hasSrc) {
      info.original_src = img.getAttribute(ATTR_ORIG_SRC) || ''
      info.new_src = img.getAttribute('src') || ''
    }
    if (hasAlt) {
      info.original_alt = img.getAttribute(ATTR_ORIG_ALT) || ''
      info.new_alt = img.getAttribute('alt') || ''
    }
    return info
  }

  function parseStyleDecls(cssText) {
    var map = {}
    String(cssText || '').split(';').forEach(function (chunk) {
      var part = chunk.trim()
      if (!part) return
      var i = part.indexOf(':')
      if (i < 1) return
      var prop = part.slice(0, i).trim().toLowerCase()
      var value = part.slice(i + 1).trim()
      if (prop) map[prop] = value
    })
    return map
  }

  function serializeStyleDecls(map) {
    return Object.keys(map).sort().map(function (prop) {
      return prop + ': ' + map[prop]
    }).join('; ')
  }

  function ensureHoverId(node) {
    if (!node) return ''
    var id = node.getAttribute(ATTR_HOVER_ID)
    if (id) return id
    state._hoverIdSeq += 1
    id = 'h' + state._hoverIdSeq
    node.setAttribute(ATTR_HOVER_ID, id)
    return id
  }

  function setHoverStyleProp(node, camelProp, value) {
    markModified(node)
    ensureHoverId(node)
    var map = parseStyleDecls(node.getAttribute(ATTR_HOVER_STYLE) || '')
    var kebab = camelToKebab(camelProp)
    if (value === '' || value == null) delete map[kebab]
    else map[kebab] = String(value)
    var text = serializeStyleDecls(map)
    if (text) node.setAttribute(ATTR_HOVER_STYLE, text)
    else node.removeAttribute(ATTR_HOVER_STYLE)
  }

  function ensureHoverStyleEl() {
    var id = PREFIX + '-hover-css'
    var style = document.getElementById(id)
    var parent = document.head || document.documentElement
    if (!style) {
      style = document.createElement('style')
      style.id = id
      style.setAttribute('data-ve', '1')
    }
    // Keep last in <head> so hover preview wins equal-specificity author rules.
    parent.appendChild(style)
    return style
  }

  function importantStyleDecls(decls) {
    return String(decls || '').split(';').map(function (part) {
      var p = part.trim()
      if (!p) return ''
      if (/!important\s*$/i.test(p)) return p
      return p + ' !important'
    }).filter(Boolean).join('; ')
  }

  function cssAttrEscape(value) {
    return String(value || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')
  }

  function getHoverStyleProp(node, camelProp) {
    if (!node) return null
    var map = parseStyleDecls(node.getAttribute(ATTR_HOVER_STYLE) || '')
    var kebab = camelToKebab(camelProp)
    return Object.prototype.hasOwnProperty.call(map, kebab) ? map[kebab] : null
  }

  /** 把 authored 值放到临时探针元素上求值（解析 var() 引用；探针不会被悬停）。 */
  function evalAuthoredValue(camelProp, raw) {
    try {
      var probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;'
      probe.style[camelProp] = String(raw)
      document.body.appendChild(probe)
      var v = getComputedStyle(probe)[camelProp]
      if (probe.parentNode) probe.parentNode.removeChild(probe)
      if (v) return String(v)
    } catch (e) {}
    return String(raw == null ? '' : raw)
  }

  // 悬停取值兜底用：这些属性未命中 authored 声明时来自继承，
  // 可沿最近的非悬停祖先取计算值。
  var INHERITED_PROPS = {
    color: true, fontSize: true, fontWeight: true, fontStyle: true, fontFamily: true,
    lineHeight: true, letterSpacing: true, textAlign: true, textIndent: true,
    textShadow: true, whiteSpace: true
  }

  function readCtrlStyle(target, camelProp) {
    if (!target) return ''
    if (state.styleEditMode === 'hover') {
      var hoverVal = getHoverStyleProp(target, camelProp)
      if (hoverVal != null) return hoverVal
      // 悬停改动落在 CSS 规则上时（既有 :hover 规则或已落盘的 sel:hover），
      // 从样式表读悬停值——不能落到底部基础值解析（那里排除伪类规则），
      // 否则悬停面板显示的是基础色（如导航悬停主色显示成 #6b6c74）。
      var ResolverH = window.PageEditorRuleResolver
      if (ResolverH && ResolverH.resolveHoverDeclaration) {
        try {
          var hres = ResolverH.resolveHoverDeclaration(target, camelProp, { sourceMap: window.__veSiteSourceMap || [] })
          if (hres && hres.ok && hres.authoredValue) {
            var rawH = String(hres.authoredValue)
            return /var\(/.test(rawH) ? evalAuthoredValue(camelProp, rawH) : rawH
          }
        } catch (eHoverRes) {}
      }
    }
    // 用户刚点击选中元素时指针往往仍悬停其上——getComputedStyle 会返回
    // :hover 规则的值，面板显示成悬停色等（打开颜色弹层时指针已移开，
    // 重新取值又恢复正常，两侧不一致）。此时改用 authored 规则解析
    // （collectMatchingRules 已排除伪类规则）取「非悬停」生效值。
    try {
      if (target.matches && target.matches(':hover')) {
        var inlineVal = target.style && target.style[camelProp] ? String(target.style[camelProp]) : ''
        if (inlineVal) return inlineVal
        var Resolver = window.PageEditorRuleResolver
        if (Resolver && Resolver.resolveDeclaration) {
          var res = Resolver.resolveDeclaration(target, camelProp, { force: true })
          if (res && res.ok && res.authoredValue) {
            var raw = String(res.authoredValue)
            return /var\(/.test(raw) ? evalAuthoredValue(camelProp, raw) : raw
          }
        }
        // authored 层无声明（如 color 来自继承）——可继承属性沿最近的
        // 非悬停祖先取计算值，避免拿到祖先/自身 :hover 规则的值。
        if (INHERITED_PROPS[camelProp]) {
          var anc = target.parentElement
          while (anc && anc.nodeType === 1) {
            var hovered = false
            try { hovered = anc.matches(':hover') } catch (eM) {}
            if (!hovered) return cs(anc, camelProp)
            anc = anc.parentElement
          }
        }
      }
    } catch (e) { /* fall through to computed */ }
    return cs(target, camelProp)
  }

  function syncHoverStylesheet() {
    var style = ensureHoverStyleEl()
    var chunks = []
    var force = state.styleEditMode === 'hover'
    var showHover = !!state.showStyleChanges
    document.documentElement.classList.toggle(PREFIX + '-hover-edit', force && showHover)
    each(document.querySelectorAll('.' + PREFIX + '-h-preview'), function (node) {
      node.classList.remove(PREFIX + '-h-preview')
    })
    if (force && showHover && state.selected && state.selected.classList) {
      state.selected.classList.add(PREFIX + '-h-preview')
      if (state.sharedScopeEnabled) {
        each(findSharedCandidates(state.selected), function (node) {
          if (node && node.classList) node.classList.add(PREFIX + '-h-preview')
        })
      }
    }
    if (showHover) {
      each(document.querySelectorAll('[' + ATTR_HOVER_ID + ']'), function (node) {
        if (isVE(node)) return
        var id = node.getAttribute(ATTR_HOVER_ID)
        var decls = node.getAttribute(ATTR_HOVER_STYLE) || ''
        if (!id || !decls) return
        var body = importantStyleDecls(decls)
        var sel = '[' + ATTR_HOVER_ID + '="' + cssAttrEscape(id) + '"]'
        chunks.push(sel + ':hover{' + body + '}')
        // Force-preview while editing hover (no real pointer :hover needed).
        // !important + html.hover-edit raises priority over inline default edits.
        if (force) {
          chunks.push('html.' + PREFIX + '-hover-edit ' + sel + ',' +
            'html.' + PREFIX + '-hover-edit ' + sel + '.' + PREFIX + '-h-preview{' + body + '}')
        }
      })
      // 站点 CSS 悬停条目（已写回 sel:hover 规则）：编辑态强制预览新值。
      if (force) {
        var hoverEntries = state.siteCssChanges || []
        for (var hi = 0; hi < hoverEntries.length; hi++) {
          var entry = hoverEntries[hi]
          if (!entry || entry.mode !== 'hover-append') continue
          if (!entry.property || entry.value == null || String(entry.value) === '') continue
          try {
            var r = entry.rule
            var stillThere = false
            if (r && r.parentStyleSheet && r.parentStyleSheet.cssRules) {
              stillThere = Array.prototype.indexOf.call(r.parentStyleSheet.cssRules, r) !== -1
            }
            if (!stillThere) continue
          } catch (eStale) { continue }
          chunks.push('html.' + PREFIX + '-hover-edit .' + PREFIX + '-h-preview{' +
            entry.property + ': ' + String(entry.value) + (entry.important ? ' !important' : '') + '}')
        }
      }
    }
    style.textContent = chunks.join('\n')
  }
  function getEditedStyleAttr(node) {
    if (!node) return ''
    if (node.hasAttribute(ATTR_LIVE_STYLE)) {
      var live = node.getAttribute(ATTR_LIVE_STYLE)
      return (!live || live === ORIG_STYLE_NONE) ? '' : live
    }
    return node.getAttribute('style') || ''
  }

  function getOrigStyleMap(node) {
    if (!node) return {}
    var orig = node.getAttribute(ATTR_ORIG_STYLE)
    if (!orig || orig === ORIG_STYLE_NONE) return {}
    return parseStyleDecls(orig)
  }

  function getEditedStyleMap(node) {
    return parseStyleDecls(getEditedStyleAttr(node))
  }

  function styleDeclEquals(a, b, camelProp) {
    var left = String(a == null ? '' : a).trim().replace(/\s+/g, ' ')
    var right = String(b == null ? '' : b).trim().replace(/\s+/g, ' ')
    if (left === right) return true
    if (camelProp && isColorLikeProp(camelProp)) return colorsEquivalent(left, right)
    return false
  }

  function styleMapsEqual(a, b) {
    var left = a || {}
    var right = b || {}
    var keys = {}
    Object.keys(left).forEach(function (k) { keys[k] = true })
    Object.keys(right).forEach(function (k) { keys[k] = true })
    return Object.keys(keys).every(function (k) {
      var hasL = Object.prototype.hasOwnProperty.call(left, k)
      var hasR = Object.prototype.hasOwnProperty.call(right, k)
      if (!hasL && !hasR) return true
      if (!hasL || !hasR) return false
      var colorHint = /color|fill/i.test(k) ? 'color' : ''
      return styleDeclEquals(left[k], right[k], colorHint)
    })
  }

  function readStyleMapProp(map, camelProp) {
    var kebab = camelToKebab(camelProp)
    if (!kebab || !map) return null
    return Object.prototype.hasOwnProperty.call(map, kebab) ? map[kebab] : null
  }

  // Longhands browsers may emit when a shorthand is set — used only when clearing.
  var STYLE_PROP_GROUPS = STYLE_CONST.STYLE_PROP_GROUPS || {}
  var BORDER_BOX_PROPS = { borderColor: 1, borderWidth: 1, borderStyle: 1 }
  var BORDER_SIDE_KEYS = ['top', 'right', 'bottom', 'left']
  var BORDER_SIDE_CAMEL = { top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left' }
  var BORDER_BOX_WIPE_PROPS = [
    'border',
    'borderWidth', 'borderStyle', 'borderColor',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
    'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle',
    'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor'
  ]
  var borderSidesByElement = typeof WeakMap !== 'undefined' ? new WeakMap() : null
  var BORDER_STYLE_TOKENS = {
    none: 1, hidden: 1, dotted: 1, dashed: 1, solid: 1,
    double: 1, groove: 1, ridge: 1, inset: 1, outset: 1
  }

  function isBorderBoxProp(prop) {
    return !!(prop && BORDER_BOX_PROPS[prop])
  }

  function borderCssValue(v) {
    return v == null ? '' : String(v).trim()
  }

  function hasBorderCssValue(v) {
    return borderCssValue(v) !== ''
  }

  function defaultBorderSides() {
    return { top: true, right: true, bottom: true, left: true }
  }

  function cloneBorderSides(sides) {
    return {
      top: !!(sides && sides.top),
      right: !!(sides && sides.right),
      bottom: !!(sides && sides.bottom),
      left: !!(sides && sides.left)
    }
  }

  function countBorderSides(sides) {
    var n = 0
    each(BORDER_SIDE_KEYS, function (k) { if (sides && sides[k]) n++ })
    return n
  }

  function hasAuthoredStyleProp(el, camelProp) {
    if (!el || !camelProp) return false
    if (state.styleEditMode === 'hover') {
      return getHoverStyleProp(el, camelProp) != null
    }
    var map = getEditedStyleMap(el)
    var kebab = camelToKebab(camelProp)
    return !!(kebab && Object.prototype.hasOwnProperty.call(map, kebab))
  }

  function getAuthoredStyleValue(el, camelProp) {
    if (!el || !camelProp) return ''
    if (state.styleEditMode === 'hover') {
      var hv = getHoverStyleProp(el, camelProp)
      if (hv != null) return String(hv)
    }
    var map = getEditedStyleMap(el)
    var kebab = camelToKebab(camelProp)
    if (kebab && Object.prototype.hasOwnProperty.call(map, kebab)) return String(map[kebab] || '')
    return ''
  }

  function borderLonghandProp(boxProp, side) {
    return 'border' + BORDER_SIDE_CAMEL[side] + String(boxProp || '').replace(/^border/, '')
  }

  function eachBorderSideAuthored(el, fn) {
    for (var i = 0; i < BORDER_SIDE_KEYS.length; i++) {
      var side = BORDER_SIDE_KEYS[i]
      var S = BORDER_SIDE_CAMEL[side]
      if (fn(side, S,
        hasAuthoredStyleProp(el, 'border' + S + 'Width'),
        hasAuthoredStyleProp(el, 'border' + S + 'Style'),
        hasAuthoredStyleProp(el, 'border' + S + 'Color')
      )) return true
    }
    return false
  }

  function inferBorderSidesFromAuthored(el) {
    if (!el) return null
    if (hasAuthoredStyleProp(el, 'border') ||
      hasAuthoredStyleProp(el, 'borderWidth') ||
      hasAuthoredStyleProp(el, 'borderStyle') ||
      hasAuthoredStyleProp(el, 'borderColor')) {
      return defaultBorderSides()
    }
    var sides = { top: false, right: false, bottom: false, left: false }
    var any = false
    eachBorderSideAuthored(el, function (side, S, hasW, hasS, hasC) {
      if (hasW || hasS || hasC) {
        sides[side] = true
        any = true
      }
      return false
    })
    if (any) return sides
    // Stylesheet-only asymmetric borders: infer from computed widths
    try {
      each(BORDER_SIDE_KEYS, function (side) {
        var S = BORDER_SIDE_CAMEL[side]
        var w = parseFloat(cs(el, 'border' + S + 'Width')) || 0
        var st = normalizeBorderStyleValue(cs(el, 'border' + S + 'Style'))
        if (w > 0 && st && st !== 'none') {
          sides[side] = true
          any = true
        }
      })
      if (any && countBorderSides(sides) < 4) return sides
      if (any) return defaultBorderSides()
    } catch (e) { /* ignore */ }
    return null
  }

  function getBorderSides() {
    var target = state.selected
    if (target && borderSidesByElement && borderSidesByElement.has(target)) {
      return cloneBorderSides(borderSidesByElement.get(target))
    }
    var inferred = inferBorderSidesFromAuthored(target)
    return inferred ? cloneBorderSides(inferred) : defaultBorderSides()
  }

  function setBorderSides(sides) {
    var next = cloneBorderSides(sides)
    if (countBorderSides(next) === 0) {
      showToast(t('请至少选择一条边'))
      return false
    }
    if (state.selected && borderSidesByElement) {
      borderSidesByElement.set(state.selected, next)
    }
    return true
  }

  function normalizeBorderStyleValue(v) {
    var s = borderCssValue(v).toLowerCase()
    if (!s) return ''
    var parts = s.split(/\s+/).filter(Boolean)
    if (!parts.length) return ''
    var first = parts[0]
    for (var i = 1; i < parts.length; i++) {
      if (parts[i] !== first) return s
    }
    return first
  }

  /** Authored border width/style/color only — never promotes computed defaults. */
  function readAuthoredBorderBoxValue(boxProp) {
    var target = state.selected
    if (!target || !boxProp) return ''
    var authored = borderCssValue(getAuthoredStyleValue(target, boxProp))
    if (authored) return authored

    var sides = getBorderSides()
    var i
    for (i = 0; i < BORDER_SIDE_KEYS.length; i++) {
      var side = BORDER_SIDE_KEYS[i]
      if (!sides[side]) continue
      var v = borderCssValue(getAuthoredStyleValue(target, borderLonghandProp(boxProp, side)))
      if (v) return v
    }
    for (i = 0; i < BORDER_SIDE_KEYS.length; i++) {
      var v2 = borderCssValue(getAuthoredStyleValue(target, borderLonghandProp(boxProp, BORDER_SIDE_KEYS[i])))
      if (v2) return v2
    }
    var sh = borderCssValue(getAuthoredStyleValue(target, 'border'))
    if (!sh) return ''
    var parts = splitBorderShorthand(sh)
    if (boxProp === 'borderWidth') return parts.width || ''
    if (boxProp === 'borderStyle') return parts.style || ''
    if (boxProp === 'borderColor') return parts.color || ''
    return ''
  }

  function readBorderBoxValue(boxProp) {
    var authored = readAuthoredBorderBoxValue(boxProp)
    if (authored) return authored
    try {
      return cs(state.selected, boxProp) || ''
    } catch (e) {
      return ''
    }
  }

  function hasAnyBorderBoxAuthored(el) {
    if (!el) return false
    if (hasAuthoredStyleProp(el, 'border') ||
      hasAuthoredStyleProp(el, 'borderWidth') ||
      hasAuthoredStyleProp(el, 'borderStyle') ||
      hasAuthoredStyleProp(el, 'borderColor')) {
      return true
    }
    return eachBorderSideAuthored(el, function (side, S, hasW, hasS, hasC) {
      return !!(hasW || hasS || hasC)
    })
  }

  function wipeBorderBoxStyles(node) {
    if (!node) return
    each(BORDER_BOX_WIPE_PROPS, function (p) { writeStyleProp(node, p, '') })
  }

  function clearBorderBoxAuthoredOnNode(node) {
    if (!node) return
    each(['border', 'borderWidth', 'borderStyle', 'borderColor'], function (p) {
      restoreOwnedProp(node, p)
    })
  }

  /**
   * Border box write plan.
   * Rules:
   * - width>0 + style none/empty → auto solid (dirty style)
   * - write width/style/color only if explicit, already authored, or auto-solid
   * - dirty marks only for explicit edits + auto-solid (not preserved siblings)
   * - non-none style without width → pin width 0px (no dirty) to avoid browser `medium`
   */
  function resolveBorderBoxPlan(overrides) {
    overrides = overrides || {}
    var widthExplicit = Object.prototype.hasOwnProperty.call(overrides, 'borderWidth')
    var styleExplicit = Object.prototype.hasOwnProperty.call(overrides, 'borderStyle')
    var colorExplicit = Object.prototype.hasOwnProperty.call(overrides, 'borderColor')

    var authoredWidth = readAuthoredBorderBoxValue('borderWidth')
    var authoredStyle = readAuthoredBorderBoxValue('borderStyle')
    var authoredColor = readAuthoredBorderBoxValue('borderColor')

    var width = widthExplicit ? overrides.borderWidth : (authoredWidth || readBorderBoxValue('borderWidth'))
    var style = styleExplicit ? overrides.borderStyle : (authoredStyle || readBorderBoxValue('borderStyle'))
    var color = colorExplicit ? overrides.borderColor : authoredColor

    var didAutoSolid = false
    var styleNorm = normalizeBorderStyleValue(style)
    if ((!styleNorm || styleNorm === 'none') && width && parseFloat(width) > 0) {
      style = 'solid'
      styleNorm = 'solid'
      didAutoSolid = true
    }

    var writeWidth = widthExplicit || hasBorderCssValue(authoredWidth)
    var writeStyle = styleExplicit || didAutoSolid || hasBorderCssValue(authoredStyle)
    var writeColor = colorExplicit || hasBorderCssValue(authoredColor)
    var pinWidthZero = writeStyle && styleNorm !== 'none' && !writeWidth

    var dirtyKeys = []
    if (widthExplicit && hasBorderCssValue(width)) dirtyKeys.push('borderWidth')
    if ((styleExplicit || didAutoSolid) && hasBorderCssValue(style)) dirtyKeys.push('borderStyle')
    if (colorExplicit && hasBorderCssValue(color)) dirtyKeys.push('borderColor')

    var hasValue = (writeWidth && hasBorderCssValue(width)) ||
      (writeStyle && styleNorm && styleNorm !== 'none') ||
      writeColor ||
      didAutoSolid

    return {
      width: width,
      style: style,
      color: color,
      writeWidth: writeWidth,
      writeStyle: writeStyle,
      writeColor: writeColor,
      pinWidthZero: pinWidthZero,
      dirtyKeys: dirtyKeys,
      hasValue: hasValue
    }
  }

  function writeBorderBoxProp(node, boxProp, sideOrNull, value) {
    if (!hasBorderCssValue(value)) return
    if (sideOrNull) writeStyleProp(node, borderLonghandProp(boxProp, sideOrNull), value)
    else writeStyleProp(node, boxProp, value)
  }

  function applyBorderBoxPlanOnNode(node, plan, sides, selectedCount) {
    wipeBorderBoxStyles(node)
    function writeOne(side) {
      if (plan.writeWidth) writeBorderBoxProp(node, 'borderWidth', side, plan.width)
      else if (plan.pinWidthZero) writeBorderBoxProp(node, 'borderWidth', side, '0px')
      if (plan.writeStyle) writeBorderBoxProp(node, 'borderStyle', side, plan.style)
      if (plan.writeColor) writeBorderBoxProp(node, 'borderColor', side, plan.color)
    }
    if (selectedCount === 4) {
      writeOne(null)
    } else {
      each(BORDER_SIDE_KEYS, function (side) {
        if (sides[side]) writeOne(side)
      })
    }
    if (state.styleEditMode !== 'hover') markModified(node)
  }

  function applyBorderBoxValues(overrides) {
    if (!state.selected) return
    var sides = getBorderSides()
    var selectedCount = countBorderSides(sides)
    if (selectedCount === 0) {
      showToast(t('请至少选择一条边'))
      return
    }

    var plan = resolveBorderBoxPlan(overrides)
    if (!plan.hasValue && !hasAnyBorderBoxAuthored(state.selected)) {
      syncCtrlClearIcons()
      return
    }

    withStyleTargets(function (node) {
      applyBorderBoxPlanOnNode(node, plan, sides, selectedCount)
    }, plan.dirtyKeys)

    if (state.styleEditMode === 'hover') {
      syncHoverStylesheet()
      updateSelOverlay()
    }
    syncBorderBoxControlUIs()
    syncCtrlClearIcons()
  }

  function syncBorderBoxControlUIs() {
    if (!dom.panelInner || !state.selected) return
    each(dom.panelInner.querySelectorAll('.' + PREFIX + '-ctrl'), function (wrap) {
      var ctrl = wrap._veCtrl
      if (!ctrl || !isBorderBoxProp(ctrl.prop)) return
      var raw = readBorderBoxValue(ctrl.prop)
      if (ctrl.prop === 'borderStyle') raw = normalizeBorderStyleValue(raw) || raw
      if (ctrl.type === 'slider') {
        var val = ctrl.parse ? ctrl.parse(raw, state.selected) : parseFloat(raw)
        if (isNaN(val)) val = ctrl.min
        var slider = wrap.querySelector('.' + PREFIX + '-slider')
        var num = wrap.querySelector('.' + PREFIX + '-num')
        if (slider && document.activeElement !== slider) slider.value = val
        if (num && document.activeElement !== num) num.value = String(round(val))
      } else if (ctrl.type === 'select') {
        var selectRoot = wrap.querySelector('.' + PREFIX + '-select')
        var next = ctrl.parse ? ctrl.parse(raw, state.selected) : raw
        if (selectRoot && selectRoot._veSetValue) selectRoot._veSetValue(next, true)
      } else if (ctrl.type === 'color') {
        var row = wrap.querySelector('.' + PREFIX + '-color-row')
        if (!row || !row._veSwatch) return
        setColorSwatch(row._veSwatch, row._veHex, resolveSolidCss(raw), false)
      }
    })
  }
  var COLOR_TEXT_CLEAR_PROPS = [
    'color', 'backgroundImage', 'backgroundColor',
    'webkitBackgroundClip', 'backgroundClip', 'webkitTextFillColor'
  ]
  var COLOR_FILL_CLEAR_PROPS = ['backgroundColor', 'backgroundImage']
  var TEXT_STYLE_CLEAR_PROPS = ['fontStyle', 'textDecorationLine', 'textDecoration']

  function getStylePropGroup(camelProp) {
    return STYLE_PROP_GROUPS[camelProp] || [camelProp]
  }

  function dirtyAttrForMode() {
    return state.styleEditMode === 'hover' ? ATTR_DIRTY_HOVER : ATTR_DIRTY
  }

  function parseDirtySet(node, attr) {
    var set = {}
    var raw = (node && node.getAttribute && node.getAttribute(attr)) || ''
    if (!raw) return set
    String(raw).split(',').forEach(function (k) {
      k = String(k || '').trim()
      if (k) set[k] = true
    })
    return set
  }

  function writeDirtySet(node, attr, set) {
    if (!node || !node.setAttribute) return
    var keys = Object.keys(set || {}).filter(function (k) { return set[k] }).sort()
    if (!keys.length) node.removeAttribute(attr)
    else node.setAttribute(attr, keys.join(','))
  }

  function markControlDirty(node, key) {
    if (!node || !key) return
    var attr = dirtyAttrForMode()
    var set = parseDirtySet(node, attr)
    set[key] = true
    writeDirtySet(node, attr, set)
  }

  function clearControlDirty(node, key) {
    if (!node || !key) return
    var attr = dirtyAttrForMode()
    var set = parseDirtySet(node, attr)
    delete set[key]
    writeDirtySet(node, attr, set)
  }

  function isControlDirty(node, key) {
    if (!node || !key) return false
    return !!parseDirtySet(node, dirtyAttrForMode())[key]
  }

  function hasAnyDirty(node) {
    if (!node || !node.getAttribute) return false
    return !!(node.getAttribute(ATTR_DIRTY) || node.getAttribute(ATTR_DIRTY_HOVER))
  }

  function getControlKey(ctrl) {
    if (!ctrl) return ''
    if (ctrl.type === 'textStyle') return 'textStyle'
    if (ctrl.type === 'compoundSlider' && ctrl.prop && ctrl.subFn) return ctrl.prop + ':' + ctrl.subFn
    if (ctrl.type === 'color' && ctrl.allowGradient) {
      return (ctrl.gradientMode === 'text' || ctrl.prop === 'color') ? 'colorText' : 'colorFill'
    }
    if (ctrl.prop) return ctrl.prop
    return ''
  }

  function splitBorderShorthand(value) {
    var width = '', style = '', color = ''
    if (!value) return { width: width, style: style, color: color }
    var tokens = []
    var rest = String(value).trim().replace(/rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-fA-F]{3,8}/gi, function (m) {
      tokens.push({ type: 'color', value: m })
      return ' '
    })
    rest.split(/\s+/).filter(Boolean).forEach(function (tok) {
      var low = tok.toLowerCase()
      if (BORDER_STYLE_TOKENS[low]) tokens.push({ type: 'style', value: low })
      else if (/^[\d.]+|^thin$|^medium$|^thick$/i.test(tok)) tokens.push({ type: 'width', value: tok })
      else tokens.push({ type: 'color', value: tok })
    })
    tokens.forEach(function (t) {
      if (t.type === 'width' && !width) width = t.value
      else if (t.type === 'style' && !style) style = t.value
      else if (t.type === 'color' && !color) color = t.value
    })
    return { width: width, style: style, color: color }
  }

  function borderComponentFromShorthand(shorthand, camelProp) {
    var parts = splitBorderShorthand(shorthand || '')
    if (camelProp === 'borderWidth') return parts.width || null
    if (camelProp === 'borderStyle') return parts.style || null
    if (camelProp === 'borderColor') return parts.color || null
    return null
  }

  function readOrigComponent(origMap, camelProp) {
    var direct = readStyleMapProp(origMap, camelProp)
    if (direct != null) return direct
    var group = getStylePropGroup(camelProp)
    for (var i = 1; i < group.length; i++) {
      var v = readStyleMapProp(origMap, group[i])
      if (v != null) return v
    }
    if (BORDER_BOX_PROPS[camelProp]) {
      return borderComponentFromShorthand(readStyleMapProp(origMap, 'border'), camelProp)
    }
    return null
  }

  /** Split `border:` into width/style/color so one control can be cleared without touching others. */
  function splitBorderShorthandOnNode(node, skipProp) {
    if (!node || !node.style) return
    var map = getEditedStyleMap(node)
    if (readStyleMapProp(map, 'border') == null) return
    var width = node.style.borderWidth || ''
    var style = node.style.borderStyle || ''
    var color = node.style.borderColor || ''
    setInlineStyle(node, 'border', '')
    if (skipProp !== 'borderWidth' && width) setInlineStyle(node, 'borderWidth', width)
    if (skipProp !== 'borderStyle' && style) setInlineStyle(node, 'borderStyle', style)
    if (skipProp !== 'borderColor' && color) setInlineStyle(node, 'borderColor', color)
  }

  function splitHoverBorderShorthand(node, skipProp) {
    if (!node) return
    var hoverBorder = getHoverStyleProp(node, 'border')
    if (hoverBorder == null) return
    var parts = splitBorderShorthand(hoverBorder)
    var width = getHoverStyleProp(node, 'borderWidth') || parts.width || ''
    var style = getHoverStyleProp(node, 'borderStyle') || parts.style || ''
    var color = getHoverStyleProp(node, 'borderColor') || parts.color || ''
    setHoverStyleProp(node, 'border', '')
    if (skipProp !== 'borderWidth' && width) setHoverStyleProp(node, 'borderWidth', width)
    if (skipProp !== 'borderStyle' && style) setHoverStyleProp(node, 'borderStyle', style)
    if (skipProp !== 'borderColor' && color) setHoverStyleProp(node, 'borderColor', color)
  }

  function isBackgroundImageUrlAuthored(node) {
    if (!node) return false
    var img = ''
    if (state.styleEditMode === 'hover') {
      img = String(getHoverStyleProp(node, 'backgroundImage') || '').trim()
    } else {
      img = String((node.style && node.style.backgroundImage) || '').trim()
    }
    // Cleared to `none` / empty / fill gradient → no clear-icon for bg image
    if (!img || img === 'none') return false
    if (/gradient\(/i.test(img)) return false
    return /url\(/i.test(img)
  }

  function isCtrlModified(ctrl) {
    var target = state.selected
    if (!target || isVE(target)) return false
    var key = getControlKey(ctrl)
    if (!key || !isControlDirty(target, key)) return false
    // After「清除」sets backgroundImage to none, hide the restore clear-icon
    if (ctrl && (ctrl.type === 'backgroundImage' || ctrl.prop === 'backgroundImage')) {
      return isBackgroundImageUrlAuthored(target)
    }
    return true
  }

  function restoreOwnedProp(node, camelProp) {
    if (!node || !camelProp) return
    var group = getStylePropGroup(camelProp)
    var origVal = readOrigComponent(getOrigStyleMap(node), camelProp)

    if (state.styleEditMode === 'hover') {
      if (BORDER_BOX_PROPS[camelProp]) splitHoverBorderShorthand(node, camelProp)
      each(group, function (p) { setHoverStyleProp(node, p, '') })
      if (origVal != null && origVal !== '') setHoverStyleProp(node, camelProp, origVal)
      return
    }

    // Only dismantle `border` shorthand when present; never rewrite sibling values otherwise.
    if (BORDER_BOX_PROPS[camelProp]) splitBorderShorthandOnNode(node, camelProp)
    each(group, function (p) { setInlineStyle(node, p, '') })
    if (origVal != null && origVal !== '') setInlineStyle(node, camelProp, origVal)
  }

  function restoreCompoundOnNode(node, prop, subFn) {
    if (!node || !prop || !subFn) return
    if (state.styleEditMode === 'hover') {
      var hover = getHoverStyleProp(node, prop) || ''
      var nextHover = removeCSSFn(hover, subFn)
      var origFn = parseCSSFn(readStyleMapProp(getOrigStyleMap(node), prop) || '', subFn)
      if (origFn != null) nextHover = setCSSFn(nextHover, subFn, origFn)
      setHoverStyleProp(node, prop, nextHover || '')
      return
    }
    var cur = readStyleMapProp(getEditedStyleMap(node), prop) || ''
    var orig = readStyleMapProp(getOrigStyleMap(node), prop) || ''
    var next = removeCSSFn(cur, subFn)
    var origFn = parseCSSFn(orig, subFn)
    if (origFn != null) next = setCSSFn(next, subFn, origFn)
    if (!next) setInlineStyle(node, prop, '')
    else setInlineStyle(node, prop, next)
  }

  function clearCtrlOnNode(node, ctrl) {
    if (!node || !ctrl) return
    var key = getControlKey(ctrl)
    if (ctrl.type === 'compoundSlider' && ctrl.prop && ctrl.subFn) {
      restoreCompoundOnNode(node, ctrl.prop, ctrl.subFn)
      return
    }
    if (ctrl.type === 'spacing' && ctrl.prop) {
      restoreOwnedProp(node, ctrl.prop)
      ;['Top', 'Right', 'Bottom', 'Left'].forEach(function (side) {
        restoreOwnedProp(node, ctrl.prop + side)
      })
      return
    }
    if (key === 'textStyle') {
      each(TEXT_STYLE_CLEAR_PROPS, function (p) { restoreOwnedProp(node, p) })
      return
    }
    if (key === 'colorText') {
      each(COLOR_TEXT_CLEAR_PROPS, function (p) { restoreOwnedProp(node, p) })
      return
    }
    if (key === 'colorFill') {
      each(COLOR_FILL_CLEAR_PROPS, function (p) { restoreOwnedProp(node, p) })
      return
    }
    if (isBorderBoxProp(ctrl.prop)) {
      clearBorderBoxAuthoredOnNode(node)
      return
    }
    if (ctrl.prop) restoreOwnedProp(node, ctrl.prop)
  }

  function maybePruneModifiedMark(node) {
    if (!node || !node.getAttribute) return
    if (hasAnyDirty(node)) return
    var hover = node.getAttribute(ATTR_HOVER_STYLE) || ''
    if (hover) return
    if (node.getAttribute(ATTR_MODIFIED) !== '1') return
    if (styleMapsEqual(getEditedStyleMap(node), getOrigStyleMap(node))) {
      restoreOriginalStyle(node)
    }
  }

  function clearControlStyle(ctrl) {
    if (!state.selected || !ctrl) return
    var key = getControlKey(ctrl)
    if (!key || !isControlDirty(state.selected, key)) return
    var targets = getStyleTargets()
    if (!targets.length) return
    if (!state.showStyleChanges) {
      state.showStyleChanges = true
      syncStyleChangesVisibility()
      syncShowChangesToggleBtn()
    }
    pushHistory('style')
    each(targets, function (node) {
      ensureOriginalStyle(node)
      clearCtrlOnNode(node, ctrl)
      if (isBorderBoxProp(ctrl.prop)) {
        clearControlDirty(node, 'borderWidth')
        clearControlDirty(node, 'borderStyle')
        clearControlDirty(node, 'borderColor')
      } else {
        clearControlDirty(node, key)
      }
      maybePruneModifiedMark(node)
    })
    // 站点 CSS 模式：该属性若写回了 CSS 规则，需一并回滚，否则清了内联也看不到变化。
    if ((state.siteCssChanges || []).length) {
      var affectedProps = getCtrlAffectedKebabProps(ctrl)
      var siteEntries = collectSiteEntriesForSelection().filter(function (entry) {
        return affectedProps.indexOf(entry.property) !== -1
      })
      if (siteEntries.length) revertSiteCssEntries(siteEntries)
    }
    if (state.styleEditMode === 'hover') {
      syncHoverStylesheet()
      updateSelOverlay()
    } else {
      updateSelOverlay()
    }
    syncStyleChangesVisibility()
    showToast(t('已清除属性修改'))
    refreshStyleControlBodies()
    syncOpsChangeButtons()
  }

  function appendControlBody(wrap, ctrl) {
    switch (ctrl.type) {
      case 'slider': buildSlider(wrap, ctrl); break
      case 'color': buildColor(wrap, ctrl); break
      case 'select': buildSelect(wrap, ctrl); break
      case 'fontFamily': buildFontFamily(wrap, ctrl); break
      case 'textStyle': buildTextStyle(wrap, ctrl); break
      case 'buttonGroup': buildBtnGroup(wrap, ctrl); break
      case 'borderSides': buildBorderSides(wrap); break
      case 'spacing': buildSpacing(wrap, ctrl); break
      case 'dimension': buildDimension(wrap, ctrl); break
      case 'shadow': buildShadow(wrap, ctrl); break
      case 'compoundSlider': buildCompoundSlider(wrap, ctrl); break
      case 'backgroundImage': buildBackgroundImage(wrap, ctrl); break
      case 'positionGrid': buildPositionGrid(wrap, ctrl); break
    }
  }

  function refreshStyleControlBodies() {
    if (!dom.panelInner || !state.selected) return
    closeColorPopover()
    closeAllCustomSelects()
    each(dom.panelInner.querySelectorAll('.' + PREFIX + '-ctrl'), function (wrap) {
      var ctrl = wrap._veCtrl
      if (!ctrl || !ctrl.type) return
      var labelRow = wrap.querySelector('.' + PREFIX + '-ctrl-label-row')
      each(Array.prototype.slice.call(wrap.childNodes), function (child) {
        if (child !== labelRow) removeNode(child)
      })
      appendControlBody(wrap, ctrl)
    })
    syncCtrlClearIcons()
  }

  function renderCtrlLabel(ctrl) {
    var row = el('div', PREFIX + '-ctrl-label-row')
    row.appendChild(el('div', PREFIX + '-ctrl-label', { text: ctrl.label }))
    if (state.showStyleChanges && isCtrlModified(ctrl)) {
      row.appendChild(createCtrlClearBtn(ctrl))
    }
    return row
  }

  function createCtrlClearBtn(ctrl) {
    var btn = el('button', PREFIX + '-ctrl-clear', {
      type: 'button',
      html: ICON_CLEAR_PROP,
      'aria-label': t('清除此属性修改')
    })
    bindCapsuleTip(btn, t('清除此属性修改'))
    btn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      clearControlStyle(ctrl)
    })
    return btn
  }

  function syncCtrlClearIcons() {
    if (!dom.panelInner) return
    var show = !!state.showStyleChanges
    each(dom.panelInner.querySelectorAll('.' + PREFIX + '-ctrl'), function (wrap) {
      var ctrl = wrap._veCtrl
      if (!ctrl || ctrl.label == null) return
      var row = wrap.querySelector('.' + PREFIX + '-ctrl-label-row')
      if (!row) return
      var btn = row.querySelector('.' + PREFIX + '-ctrl-clear')
      var modified = show && isCtrlModified(ctrl)
      if (btn) removeNode(btn)
      if (modified) row.appendChild(createCtrlClearBtn(ctrl))
    })
  }

  function syncStyleChangesVisibility() {
    document.documentElement.classList.toggle(PREFIX + '-show-changes', !!state.showStyleChanges)
    each(document.querySelectorAll('[' + ATTR_MODIFIED + '="1"]'), function (node) {
      if (!node || isVE(node)) return
      if (state.showStyleChanges) {
        if (!node.hasAttribute(ATTR_LIVE_STYLE)) return
        var live = node.getAttribute(ATTR_LIVE_STYLE)
        if (!live || live === ORIG_STYLE_NONE) node.removeAttribute('style')
        else node.setAttribute('style', live)
        node.removeAttribute(ATTR_LIVE_STYLE)
      } else if (!node.hasAttribute(ATTR_LIVE_STYLE)) {
        var cur = node.getAttribute('style')
        node.setAttribute(ATTR_LIVE_STYLE, cur == null ? ORIG_STYLE_NONE : cur)
        var orig = node.getAttribute(ATTR_ORIG_STYLE)
        if (orig && orig !== ORIG_STYLE_NONE) node.setAttribute('style', orig)
        else node.removeAttribute('style')
      }
    })
    syncSiteCssPreviewVisibility()
    syncHoverStylesheet()
  }

  function syncChangeMarksClass() {
    syncStyleChangesVisibility()
  }

  function styleAttrLooksLikeTextGradient(map) {
    if (!map) return false
    var hasTextClip = false
    var hasGrad = false
    Object.keys(map).forEach(function (prop) {
      var p = String(prop || '').toLowerCase()
      var v = String(map[prop] || '')
      if ((p === 'background-clip' || p === '-webkit-background-clip') && /\btext\b/i.test(v)) {
        hasTextClip = true
      }
      if (p === '-webkit-text-fill-color' && /^(transparent|rgba\(\s*0\s*,\s*0\s*,\s*0\s*,\s*0\s*\))$/i.test(v.trim())) {
        hasTextClip = true
      }
      if ((p === 'background-image' || p === 'background') &&
          /(?:linear|radial|conic)-gradient\s*\(/i.test(v)) {
        hasGrad = true
      }
    })
    return hasGrad && hasTextClip
  }

  function styleAttrToRuleBody(styleAttr, opts) {
    if (!styleAttr || styleAttr === ORIG_STYLE_NONE) return ''
    var map = parseStyleDecls(styleAttr)
    var skipPinnedZeroWidth = !!(opts && opts.skipPinnedBorderWidth)
    var lines = Object.keys(map).sort().filter(function (prop) {
      // Display pin `0px` (avoid browser medium) — omit from AI prompt unless width was user-dirty
      if (!skipPinnedZeroWidth) return true
      if (prop !== 'border-width' && !/^border-(top|right|bottom|left)-width$/.test(prop)) return true
      return parseFloat(map[prop]) > 0
    }).map(function (prop) {
      return '  ' + prop + ': ' + formatCodePropValue(prop, map[prop]) + ';'
    })
    // Match Vinspect: tell AI this is a text fill gradient, not a box background
    if (opts && opts.hintTextGradient && styleAttrLooksLikeTextGradient(map)) {
      lines.unshift('  /* 文字渐变：background-image + background-clip:text + 透明文字填充 */')
    }
    return lines.join('\n')
  }

  function clearAiOps() {
    state.aiOps = []
    state.siteCssChanges = []
  }

  function recordAiOp(op) {
    if (!op || state.restoring) return
    if (!state.aiOps) state.aiOps = []
    state.aiOps.push(op)
    if (state.aiOps.length > 40) state.aiOps.shift()
    syncOpsChangeButtons()
  }

  function recordSiteCssChange(entry) {
    if (!entry || state.restoring) return
    if (!state.siteCssChanges) state.siteCssChanges = []
    var key = [entry.path || '', entry.selector || '', entry.property || ''].join('\0')
    var list = state.siteCssChanges
    var i
    for (i = 0; i < list.length; i++) {
      var cur = list[i]
      var curKey = [cur.path || '', cur.selector || '', cur.property || ''].join('\0')
      if (curKey === key) {
        // 同一声明被反复修改：保留首次改动捕获的原值与规则引用（回滚基准不变）。
        if (cur.prev !== undefined) entry.prev = cur.prev
        if (!entry.rule && cur.rule) entry.rule = cur.rule
        list[i] = entry
        syncOpsChangeButtons()
        return
      }
    }
    list.push(entry)
    if (list.length > 40) list.shift()
    syncOpsChangeButtons()
  }

  function formatSiteCssChangesSection() {
    var list = state.siteCssChanges || []
    if (!list.length) return ''
    var lines = [t('站点 CSS 写回') + '：']
    each(list, function (item, idx) {
      var n = (idx + 1) + '. '
      var where = item.label || ((item.selector || '') + ' → ' + (item.path || ''))
      var prop = item.property || ''
      var val = item.value == null || item.value === '' ? '/* (removed) */' : String(item.value)
      lines.push(n + where)
      if (prop) lines.push('   ' + prop + ': ' + val + ';')
    })
    return lines.join('\n')
  }

  // ===== 站点 CSS 改动的回滚与预览切换 =====
  // 站点目录/独立 CSS 模式下样式改动落在页面自己的 CSSOM 规则 + 源码文本里，
  // 内联样式机制（重置 / 清除 / 显示更改）看不到这些改动，需按下述逻辑处理。

  /** 判断一条站点 CSS 改动是否命中给定节点（选择器匹配节点本身）。 */
  function siteEntryMatchesNode(entry, node) {
    if (!entry || !entry.selector || !node) return false
    // 悬停条目的选择器带 :hover 等伪类，querySelectorAll 只在真实悬停时命中，
    // 回滚 / 重置 / 重置可用性判断都会失配——按去掉伪类的基础选择器匹配。
    var sel = String(entry.selector).replace(/:(hover|focus|active)\s*$/i, '')
    var matched = null
    try { matched = document.querySelectorAll(sel) } catch (e) { return false }
    if (!matched) return false
    for (var i = 0; i < matched.length; i++) {
      if (matched[i] === node) return true
    }
    return false
  }

  /** 收集命中当前选中元素的站点 CSS 改动记录。 */
  function collectSiteEntriesForSelection() {
    if (!canUseSiteHoverWriteback() || !state.selected) return []
    var list = state.siteCssChanges || []
    var out = []
    each(list, function (entry) {
      if (siteEntryMatchesNode(entry, state.selected)) out.push(entry)
    })
    return out
  }

  /** 真实回滚一条改动：与写入同一条补丁路径，CSSOM + 源码文本一起还原。 */
  /** 回滚共享悬停改动：prev=null 整条移除新建规则；prev 有值写回原声明。 */
  function revertSiteHoverSharedEntry(entry, camel, prevValue) {
    var Resolver = window.PageEditorRuleResolver
    var ok = false
    if (prevValue === '') {
      // 新建规则：CSSOM 整条删 + 源码 remove-rule。
      if (entry.rule && entry.rule.parentStyleSheet) {
        try {
          var sheet = entry.rule.parentStyleSheet
          var idx = Array.prototype.indexOf.call(sheet.cssRules, entry.rule)
          if (idx !== -1) { sheet.deleteRule(idx); ok = true }
        } catch (eDel) {}
      }
      if (entry.path) {
        if (isStandaloneCssSession()) {
          patchStandaloneCssSource({ kind: 'remove-rule', path: entry.path, selector: entry.selector }, '')
        } else if (isSitePreviewSession()) {
          mirrorSiteCssPatch({ kind: 'remove-rule', path: entry.path, selector: entry.selector })
          postSiteShell('patch-css', { path: entry.path, selector: entry.selector, kind: 'remove-rule', property: '', value: '', important: false, label: entry.label || '' })
        }
        markLeaveDirty()
      }
      return ok
    }
    // 既有规则回原值：规则引用直接写 CSSOM + 源码 decl 补丁。
    if (entry.rule && entry.rule.style && Resolver && Resolver.applyToCssom) {
      ok = Resolver.applyToCssom({ ok: true, rule: entry.rule, property: entry.property, important: !!entry.important }, prevValue)
    }
    if (ok && entry.path) {
      if (isStandaloneCssSession()) {
        patchStandaloneCssSource({ kind: 'decl', path: entry.path, selector: entry.selector, property: entry.property, value: prevValue, important: !!entry.important, rule: entry.rule }, prevValue)
      } else if (isSitePreviewSession()) {
        mirrorSiteCssPatch({ path: entry.path, selector: entry.selector, property: entry.property, value: prevValue, kind: 'decl', important: !!entry.important })
        postSiteShell('patch-css', { path: entry.path, selector: entry.selector, property: entry.property, value: prevValue, kind: 'decl', important: !!entry.important, label: entry.label || '' })
      }
      markLeaveDirty()
    }
    return ok
  }

  function revertSiteCssEntry(entry) {
    if (!entry || entry.prev === undefined) return false
    if (!canUseSiteHoverWriteback() || !state.selected || state.restoring) return false
    var Resolver = window.PageEditorRuleResolver
    var camel = entry.property
    try {
      if (Resolver && Resolver.kebabToCamel) camel = Resolver.kebabToCamel(entry.property) || camel
    } catch (e) {}
    var prevValue = entry.prev == null ? '' : String(entry.prev)
    if (entry.mode === 'hover-append') {
      // 悬停专属规则：走 :hover 追加路径清值（同选择器规则直接改声明；prev=null 时 removeProperty）。
      return patchSiteHoverStyleProp(state.selected, camel, prevValue, { quiet: true, skipTargetHint: true })
    }
    if (entry.mode === 'hover-shared') {
      // 共享悬停规则：prev=null（规则由改动新建）→ 整条移除；prev 有值 → 写回原声明。
      return revertSiteHoverSharedEntry(entry, camel, prevValue)
    }
    if (entry.mode === 'append') {
      // 元素专属规则：走追加路径清值（appendElementRule 对已有同选择器规则直接改声明）。
      return applyElementScopedSiteStyle(camel, prevValue, null, { quiet: true })
    }
    var ok = patchSiteStyleProp(camel, prevValue, { quiet: true, skipTargetHint: true })
    if (!ok && entry.rule && entry.rule.style) {
      // 回滚时规则里可能已无该声明（如 -webkit-text-fill-color 在改动时被清空），
      // fresh resolution 找不到写入目标——退回记录里保存的规则引用直接写 CSSOM，
      // 并同步源码补丁（与 patchSiteStyleProp 的落盘段一致）。
      var Resolver2 = window.PageEditorRuleResolver
      if (Resolver2 && Resolver2.applyToCssom) {
        ok = Resolver2.applyToCssom({
          ok: true,
          rule: entry.rule,
          property: entry.property,
          important: !!entry.important
        }, prevValue)
      }
      if (ok && entry.path) {
        if (isStandaloneCssSession()) {
          patchStandaloneCssSource({
            kind: 'decl',
            path: entry.path,
            selector: entry.selector,
            property: entry.property,
            important: !!entry.important,
            rule: entry.rule
          }, prevValue)
        } else if (isSitePreviewSession()) {
          mirrorSiteCssPatch({
            path: entry.path,
            selector: entry.selector,
            property: entry.property,
            value: prevValue,
            kind: 'decl',
            important: !!entry.important
          })
          postSiteShell('patch-css', {
            path: entry.path,
            selector: entry.selector,
            property: entry.property,
            value: prevValue,
            kind: 'decl',
            important: !!entry.important,
            label: entry.label || ''
          })
        }
        markLeaveDirty()
      }
    }
    return ok
  }

  function removeSiteCssEntry(entry) {
    if (!entry) return
    // 回滚会经由写入路径重新记录条目（新对象），必须按唯一 key 删除而非对象身份。
    var list = state.siteCssChanges || []
    var key = [entry.path || '', entry.selector || '', entry.property || ''].join('\0')
    for (var i = 0; i < list.length; i++) {
      var cur = list[i]
      var curKey = [cur.path || '', cur.selector || '', cur.property || ''].join('\0')
      if (curKey === key) {
        list.splice(i, 1)
        return
      }
    }
  }

  /** 批量回滚并移除已还原的记录；返回是否有改动真正还原。 */
  function revertSiteCssEntries(entries) {
    if (!entries || !entries.length) return false
    var reverted = false
    each(entries, function (entry) {
      if (revertSiteCssEntry(entry)) {
        removeSiteCssEntry(entry)
        reverted = true
      }
    })
    if (reverted) {
      syncSiteStyleTargetHint()
      syncOpsChangeButtons()
    }
    return reverted
  }

  // ===== 元素专属规则的重开清除 =====
  // 专属规则（upsertRule 追加、带「PageEditor : Element Edit」标记注释）保存落盘后，
  // 重开会话时 siteCssChanges 已清空、无法靠记录回滚。此处按「选择器 === 元素唯一
  // 选择器」识别该元素的专属规则，支持整体移除（CSSOM deleteRule + 源文本删块）。

  /** 查找选中元素在站点 CSS 中的专属规则（CSSOM 规则 + 所在文件路径）。 */
  function findOwnedElementRuleInfo(node) {
    if (!canUseSiteHoverWriteback() || !node || !node.isConnected) return null
    var Resolver = window.PageEditorRuleResolver
    if (!Resolver || !Resolver.uniqueSelectorFor || !Resolver.sheetPathFromHref) return null
    var norm = function (s) { return String(s || '').replace(/\s+/g, ' ').trim() }
    // 候选含 :hover 变体：悬停专属规则（sel:hover）同样支持重开整体移除。
    // 用候选集（首个唯一选择器 + 特异性提升后的各候选）——写入时为压过竞争
    // 规则可能选了更长的候选，识别必须覆盖同一集合，否则重开识别不到。
    var baseCands = Resolver.uniqueSelectorCandidates
      ? Resolver.uniqueSelectorCandidates(node)
      : [function () { try { return Resolver.uniqueSelectorFor(node) } catch (e) { return '' } }()]
    var candidates = []
    baseCands.forEach(function (c) {
      var s = norm(c)
      if (!s) return
      candidates.push(s, s + ':hover')
    })
    if (!candidates.length) return null
    var map = window.__veSiteSourceMap || []
    // 用 listStyleSheets 跟随 @import 引入的子样式表（如 css/index.css @import
    // './shared.css'）——它们不在 document.styleSheets 顶层，漏扫会导致已落盘的
    // 元素专属规则识别不到，「重置」被误判为「尚无样式更改」。
    var sheets
    try {
      sheets = Resolver.listStyleSheets
        ? Resolver.listStyleSheets(document)
        : Array.prototype.slice.call(document.styleSheets)
    } catch (e) { return null }
    for (var i = 0; i < sheets.length; i++) {
      var rules
      try { rules = sheets[i].cssRules } catch (e) { continue }
      if (!rules) continue
      var href = ''
      try { href = sheets[i].href || '' } catch (e) {}
      var path = Resolver.sheetPathFromHref(href, map)
      for (var r = 0; r < rules.length; r++) {
        var rule = rules[r]
        if (!rule || !rule.style || !rule.selectorText) continue
        var st = norm(rule.selectorText)
        if (candidates.indexOf(st) === -1) continue
        return { rule: rule, sheet: sheets[i], selector: st, path: path || '' }
      }
    }
    return null
  }

  /** 整体移除一条元素专属规则：CSSOM 删规则 + 源文本删块（含标记注释）。 */
  function removeOwnedElementRule(info) {
    if (!info || !info.rule || !info.sheet) return false
    var removed = false
    try {
      var idx = Array.prototype.indexOf.call(info.sheet.cssRules, info.rule)
      if (idx !== -1) {
        info.sheet.deleteRule(idx)
        removed = true
      }
    } catch (e) {}
    if (info.path) {
      if (isStandaloneCssSession()) {
        patchStandaloneCssSource({ kind: 'remove-rule', path: info.path, selector: info.selector }, '')
      } else if (isSitePreviewSession()) {
        mirrorSiteCssPatch({ kind: 'remove-rule', path: info.path, selector: info.selector })
        postSiteShell('patch-css', {
          path: info.path,
          selector: info.selector,
          kind: 'remove-rule',
          property: '',
          value: '',
          important: false,
          label: info.selector + ' → ' + info.path
        })
      }
      markLeaveDirty()
    }
    return removed
  }

  /** 选中元素是否有可整体移除的专属规则。 */
  function hasOwnedElementRule(node) {
    return !!findOwnedElementRuleInfo(node)
  }

  /** 一个样式控件对应的一组 kebab-case 属性（清除 / 重置时按此匹配 CSS 改动记录）。 */
  function getCtrlAffectedKebabProps(ctrl) {
    var Resolver = window.PageEditorRuleResolver
    var out = []
    function push(camel) {
      if (!camel) return
      var kebab = camel
      try {
        if (Resolver && Resolver.camelToKebab) kebab = Resolver.camelToKebab(camel) || camel
      } catch (e) {}
      if (out.indexOf(kebab) === -1) out.push(kebab)
    }
    if (ctrl.type === 'compoundSlider' && ctrl.prop) {
      push(ctrl.prop)
    } else if (ctrl.type === 'spacing' && ctrl.prop) {
      push(ctrl.prop)
      ;['Top', 'Right', 'Bottom', 'Left'].forEach(function (side) { push(ctrl.prop + side) })
    } else if (getControlKey(ctrl) === 'textStyle') {
      each(TEXT_STYLE_CLEAR_PROPS, push)
    } else if (getControlKey(ctrl) === 'colorText') {
      each(COLOR_TEXT_CLEAR_PROPS, push)
    } else if (getControlKey(ctrl) === 'colorFill') {
      each(COLOR_FILL_CLEAR_PROPS, push)
    } else if (isBorderBoxProp(ctrl.prop)) {
      Object.keys(BORDER_BOX_PROPS).forEach(push)
    } else {
      push(ctrl.prop)
    }
    return out
  }

  /** 「显示更改」开关的站点 CSS 预览切换：直接在规则上切换 原值 ↔ 新值（不动源码文本）。 */
  function syncSiteCssPreviewVisibility() {
    if (!canUseSiteHoverWriteback()) return
    var list = state.siteCssChanges || []
    each(list, function (entry) {
      if (!entry || !entry.rule || !entry.rule.style || entry.property == null) return
      try {
        var important = entry.important ? 'important' : ''
        if (!state.showStyleChanges) {
          var prev = entry.prev
          if (prev == null || String(prev) === '') entry.rule.style.removeProperty(entry.property)
          else entry.rule.style.setProperty(entry.property, String(prev), important)
        } else if (entry.value != null && String(entry.value) !== '') {
          entry.rule.style.setProperty(entry.property, String(entry.value), important)
        } else {
          entry.rule.style.removeProperty(entry.property)
        }
      } catch (eStale) { /* 规则引用已失效（页面切换/样式表重载）则跳过 */ }
    })
  }

  function cleanSnippetForAi(node) {
    if (!node || !node.cloneNode) return ''
    var clone = node.cloneNode(true)
    cleanEditorArtifacts(clone)
    var html = clone.outerHTML || ''
    if (html.length > 800) html = html.slice(0, 800) + '…'
    return html
  }

  function elementHasStyleChanges(node) {
    if (!node || !node.getAttribute) return false
    var orig = node.getAttribute(ATTR_ORIG_STYLE)
    var current = getEditedStyleAttr(node)
    var origNorm = (!orig || orig === ORIG_STYLE_NONE) ? '' : orig
    var hasDefault = node.getAttribute(ATTR_MODIFIED) === '1' && origNorm !== current
    var hover = node.getAttribute(ATTR_HOVER_STYLE) || ''
    return !!(hasDefault || hover)
  }

  function elementHasPromptChanges(node) {
    return !!(elementHasStyleChanges(node) || getTextChangeInfo(node) || getImageChangeInfo(node))
  }

  function hasResettableStyleChanges() {
    var targets = getStyleTargets()
    for (var i = 0; i < targets.length; i++) {
      if (elementHasStyleChanges(targets[i])) return true
    }
    // 站点 CSS 模式：改动写在 CSS 规则里，内联属性对比不出来，需查改动记录。
    if (state.selected && (state.siteCssChanges || []).length) {
      var list = state.siteCssChanges
      for (var j = 0; j < list.length; j++) {
        if (siteEntryMatchesNode(list[j], state.selected)) return true
      }
    }
    // 已保存落盘的元素专属规则（重开会话后无改动记录可查）也可整体移除。
    if (state.selected && hasOwnedElementRule(state.selected)) return true
    return false
  }

  function canCopyChangesForAI(target) {
    if (!target) return false
    if ((state.aiOps || []).length) return true
    if ((state.siteCssChanges || []).length) return true
    return collectPromptTargets(target).length > 0
  }

  function syncOpsChangeButtons() {
    if (!dom.panelInner) return
    var block = state.selected
    var aiBtn = dom.panelInner.querySelector('[data-ve-ops="ai-copy"]')
    var resetBtn = dom.panelInner.querySelector('[data-ve-ops="reset"]')
    if (aiBtn) aiBtn.disabled = !block || !canCopyChangesForAI(block)
    if (resetBtn) resetBtn.disabled = !block || !hasResettableStyleChanges()
  }

  function collectPromptTargets(target) {
    var list = []
    var seen = []
    function add(node) {
      if (!node || isVE(node) || seen.indexOf(node) !== -1) return
      if (!elementHasPromptChanges(node)) return
      seen.push(node)
      list.push(node)
    }
    if (target) {
      add(target)
      // Only include similar nodes when「同类」scope is on.
      if (state.sharedScopeEnabled) {
        each(findSharedCandidates(target), add)
      }
    }
    return list
  }

  function formatAiOpsSection() {
    var ops = state.aiOps || []
    if (!ops.length) return ''
    var lines = [t('结构变更') + '：']
    each(ops, function (op, idx) {
      var n = (idx + 1) + '. '
      var label = '`' + (op.label || 'element') + '`'
      var path = op.path ? ('（' + t('元素路径') + '：' + String(op.path).replace(/^\/\* |\s*\*\/$/g, '') + '）') : ''
      if (op.type === 'move-up') {
        lines.push(n + t('将元素上移一位') + ' · ' + label + path)
      } else if (op.type === 'move-down') {
        lines.push(n + t('将元素下移一位') + ' · ' + label + path)
      } else if (op.type === 'drag-move') {
        var rel = op.relative ? (' · ' + t('相对位置') + '：' + (op.before ? t('之前') : t('之后')) + ' `' + op.relative + '`') : ''
        lines.push(n + t('将元素拖拽到新位置') + ' · ' + label + path + rel)
      } else if (op.type === 'delete') {
        lines.push(n + t('删除元素') + ' · ' + label + path)
        if (op.html) {
          lines.push('```html')
          lines.push(op.html)
          lines.push('```')
        }
      }
    })
    return lines.join('\n')
  }

  function buildElementChangeSection(target) {
    if (!target) return ''
    var pathComment = formatCodePathComment(target)
    var label = shortElLabel(target)
    var orig = target.getAttribute(ATTR_ORIG_STYLE)
    var current = getEditedStyleAttr(target)
    var origNorm = (!orig || orig === ORIG_STYLE_NONE) ? '' : orig
    var hasDefaultChange = target.getAttribute(ATTR_MODIFIED) === '1' && origNorm !== current
    var hover = target.getAttribute(ATTR_HOVER_STYLE) || ''
    var textChange = getTextChangeInfo(target)
    var imageChange = getImageChangeInfo(target)
    if (!hasDefaultChange && !hover && !textChange && !imageChange) return ''

    var parts = []
    if (pathComment) parts.push(pathComment)

    if (hasDefaultChange) {
      var dirtySet = parseDirtySet(target, dirtyAttrForMode())
      var skipPinnedW = !dirtySet.borderWidth
      parts.push('')
      parts.push('/* ' + t('默认模式') + ' · before */')
      parts.push(formatCodeRuleText(label, styleAttrToRuleBody(origNorm, { skipPinnedBorderWidth: skipPinnedW }), '/* (none) */'))
      parts.push('')
      parts.push('/* ' + t('默认模式') + ' · after */')
      parts.push(formatCodeRuleText(label, styleAttrToRuleBody(current, {
        hintTextGradient: true,
        skipPinnedBorderWidth: skipPinnedW
      }), '/* (none) */'))
    }

    if (hover) {
      var hoverDirty = parseDirtySet(target, ATTR_DIRTY_HOVER)
      var skipPinnedHover = !hoverDirty.borderWidth
      parts.push('')
      parts.push('/* ' + t('悬停模式') + ' */')
      parts.push(formatCodeRuleText(label + ':hover', styleAttrToRuleBody(hover, {
        hintTextGradient: true,
        skipPinnedBorderWidth: skipPinnedHover
      }), '/* (none) */'))
    }

    if (textChange) {
      parts.push('')
      parts.push('/* ' + t('文字内容') + ' · before */')
      parts.push(textChange.orig || '/* (empty) */')
      parts.push('')
      parts.push('/* ' + t('文字内容') + ' · after */')
      parts.push(textChange.current || '/* (empty) */')
    }

    if (imageChange) {
      if (imageChange.has_src_change) {
        parts.push('')
        parts.push('/* ' + t('图片地址') + ' · before */')
        parts.push(imageChange.original_src || '/* (empty) */')
        parts.push('')
        parts.push('/* ' + t('图片地址') + ' · after */')
        parts.push(imageChange.new_src || '/* (empty) */')
      }
      if (imageChange.has_alt_change) {
        parts.push('')
        parts.push('/* ' + t('图片 alt') + ' · before */')
        parts.push(imageChange.original_alt || '/* (empty) */')
        parts.push('')
        parts.push('/* ' + t('图片 alt') + ' · after */')
        parts.push(imageChange.new_alt || '/* (empty) */')
      }
    }
    return parts.join('\n')
  }

  function buildStyleChangesPrompt(target) {
    var structure = formatAiOpsSection()
    var siteCssSection = formatSiteCssChangesSection()
    var targets = collectPromptTargets(target)
    var styleSections = []
    each(targets, function (node) {
      var section = buildElementChangeSection(node)
      if (section) styleSections.push(section)
    })
    var hasStyle = styleSections.length > 0
    var hasSiteCss = !!siteCssSection
    var hasAnyStyleDecl = false
    var hasAnyText = false
    var hasAnyImage = false
    each(targets, function (node) {
      var orig = node.getAttribute(ATTR_ORIG_STYLE)
      var current = getEditedStyleAttr(node)
      var origNorm = (!orig || orig === ORIG_STYLE_NONE) ? '' : orig
      var hasDefault = node.getAttribute(ATTR_MODIFIED) === '1' && origNorm !== current
      var hover = node.getAttribute(ATTR_HOVER_STYLE) || ''
      if (hasDefault || hover) hasAnyStyleDecl = true
      if (getTextChangeInfo(node)) hasAnyText = true
      if (getImageChangeInfo(node)) hasAnyImage = true
    })
    var hasTextOnly = hasStyle && !hasAnyStyleDecl && !hasSiteCss && hasAnyText && !hasAnyImage
    var hasImageOnly = hasStyle && !hasAnyStyleDecl && !hasSiteCss && hasAnyImage && !hasAnyText
    var hasContentOnly = hasStyle && !hasAnyStyleDecl && !hasSiteCss && (hasAnyText || hasAnyImage)

    if (!structure && !hasStyle && !hasSiteCss) return ''

    var parts = []
    if ((structure || hasSiteCss) && hasStyle) parts.push(t('请根据以下变更更新代码：'))
    else if (structure && !hasStyle && !hasSiteCss) parts.push(t('请根据以下结构变更更新代码：'))
    else if (hasTextOnly) parts.push(t('请根据以下文字变更更新代码：'))
    else if (hasImageOnly || hasContentOnly) parts.push(t('请根据以下内容变更更新代码：'))
    else parts.push(t('请根据以下样式变更更新代码：'))
    parts.push('')

    var fileUrl = ''
    try { fileUrl = String(window.location.href || '') } catch (e) {}
    if (fileUrl) {
      parts.push(t('页面地址') + '：' + fileUrl)
      parts.push('')
    }

    parts.push(t('编辑模式') + '：' + (state.styleEditMode === 'hover' ? t('悬停') : t('默认')))
    if (state.sharedScopeEnabled && target) {
      var hit = findSharedCandidates(target).length
      parts.push(t('作用范围') + '：' + t('同类元素') + '（' + t('命中 N 个').replace('N', String(Math.max(1, hit))) + '）')
    } else {
      parts.push(t('作用范围') + '：' + t('当前元素'))
    }
    if (targets.length > 1) {
      parts.push(t('样式与内容变更') + '：' + targets.length)
    }
    parts.push('')

    if (structure) {
      parts.push(structure)
      parts.push('')
    }
    if (siteCssSection) {
      parts.push(siteCssSection)
      parts.push('')
    }

    each(styleSections, function (section, i) {
      if (i) parts.push('')
      parts.push(section)
    })
    return parts.join('\n').replace(/\n{3,}/g, '\n\n')
  }

  function copyStyleChangesForAI(target) {
    var text = buildStyleChangesPrompt(target)
    if (!text) {
      showToast(t('当前无更改'))
      return
    }
    copyTextToClipboard(text, t('已复制更改'))
  }

  function toggleStyleEditMode() {
    state.styleEditMode = state.styleEditMode === 'hover' ? 'default' : 'hover'
    syncHoverStylesheet()
    if (state.styleEditMode === 'hover') {
      if (isSitePreviewSession() && !canUseSiteHoverWriteback()) {
        showToast(t('已切换到悬停模式') + ' · ' + t('悬停写回原 :hover 规则将在后续版本支持'))
      } else {
        showToast(t('已切换到悬停模式'))
      }
    } else {
      showToast(t('已切换到默认模式'))
    }
    renderPanel({ keepScroll: true })
  }

  function syncShowChangesToggleBtn() {
    if (!dom.panelInner) return
    var btn = dom.panelInner.querySelector('.' + PREFIX + '-scope-toggle')
    if (!btn) return
    var on = !!state.showStyleChanges
    btn.classList.toggle('active', on)
    btn.setAttribute('aria-pressed', on ? 'true' : 'false')
  }

  function toggleShowStyleChanges() {
    state.showStyleChanges = !state.showStyleChanges
    syncStyleChangesVisibility()
    updateSelOverlay()
    showToast(state.showStyleChanges ? t('已开启显示更改') : t('已隐藏样式修改'))
    syncShowChangesToggleBtn()
    syncCtrlClearIcons()
  }

  function closestAnchor(target) {
    if (!target || !target.closest) return null
    var link = target.closest('a')
    return link && !isVE(link) ? link : null
  }

  function renderLinkSection(link) {
    var section = el('div', PREFIX + '-group' + (state.linkCollapsed ? ' collapsed' : ''))
    var header = createGroupHeader(t('链接'), ICON_G_LINK)
    header.addEventListener('click', function () {
      section.classList.toggle('collapsed')
      state.linkCollapsed = section.classList.contains('collapsed')
      syncPanelListsCollapsedFlag()
    })
    section.appendChild(header)
    var groupBody = createGroupBody()
    groupBody.inner.appendChild(renderAttributeInput(link, 'href', t('跳转地址'), 'https://example.com 或 #section', hasSitePageMeta() ? {
      actionLabel: t('选择'),
      actionTitle: t('选择站点页面'),
      onAction: function (applyValue, input, btn) {
        openSitePagePicker(applyValue, input, btn)
      }
    } : null))
    groupBody.inner.appendChild(renderTargetSelect(link))
    groupBody.inner.appendChild(renderContentInput(t('链接文字'), link.textContent || '', function (value) { applyTextContent(link, value) }))
    section.appendChild(groupBody.bd)
    return section
  }

  function renderAttributeInput(target, attr, label, placeholder, opts) {
    opts = opts || {}
    var wrap = el('div', PREFIX + '-ctrl')
    wrap.appendChild(el('div', PREFIX + '-ctrl-label', { text: label }))
    var input = el('input', PREFIX + '-content-input')
    input.type = 'text'
    input.value = target.getAttribute(attr) || ''
    input.placeholder = placeholder || ''
    function applyValue(value) {
      input.value = value
      applyAttribute(target, attr, String(value || '').trim())
    }
    input.addEventListener('change', function () {
      applyValue(input.value.trim())
    })
    if (opts.actionLabel) {
      var row = el('div', PREFIX + '-content-input-row')
      row.appendChild(input)
      var btn = el('button', PREFIX + '-content-input-btn', {
        type: 'button',
        text: opts.actionLabel,
        'aria-label': opts.actionTitle || opts.actionLabel,
        title: opts.actionTitle || opts.actionLabel
      })
      btn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        if (opts.onAction) opts.onAction(applyValue, input, btn)
      })
      row.appendChild(btn)
      wrap.appendChild(row)
    } else {
      wrap.appendChild(input)
    }
    return wrap
  }

  /**
   * 站点页面选择菜单（「跳转地址」旁的「选择」按钮弹出）：
   * 复用 __ve-select-menu / -select-option 样式，列出站点元数据里的页面，
   * 选中后以相对路径写回输入框（index.html → ./index.html）。
   */
  function openSitePagePicker(applyValue, input, anchor) {
    var options = hasSitePageMeta() ? buildSitePageOptions() : []
    if (!options.length) {
      showToast(t('未找到站点页面列表'))
      return
    }
    closeAllCustomSelects()
    var norm = function (s) { return String(s || '').replace(/^\.\//, '').replace(/^\/+/, '') }
    var menu = el('div', PREFIX + '-select-menu')
    function closePicker() {
      menu.classList.remove('open')
      if (menu.parentNode) menu.parentNode.removeChild(menu)
      document.removeEventListener('pointerdown', onDocDown, true)
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('resize', closePicker)
      document.removeEventListener('scroll', onScroll, true)
    }
    function onDocDown(e) {
      if (e.target && e.target.closest && e.target.closest('.' + PREFIX + '-select-menu')) return
      closePicker()
    }
    function onKey(e) {
      if (e.key === 'Escape') closePicker()
    }
    function onScroll(e) {
      var t = e.target
      if (t && t.classList && t.classList.contains(PREFIX + '-panel-body')) closePicker()
      if (t === document || t === document.documentElement || t === document.body) closePicker()
    }
    options.forEach(function (opt) {
      var btn = el('button', PREFIX + '-select-option', { type: 'button' })
      var file = opt.detail || opt.value
      if (opt.detail && opt.label !== file) {
        // 上下布局：文件名（主行）在上，页面标题（灰字）在下
        var rowEl = el('span', PREFIX + '-select-option-row')
        rowEl.appendChild(el('span', PREFIX + '-select-option-main', { text: file }))
        rowEl.appendChild(el('span', PREFIX + '-select-option-detail', { text: opt.label }))
        btn.classList.add('has-detail')
        btn.appendChild(rowEl)
      } else {
        btn.textContent = file || opt.label
      }
      if (norm(opt.value) === norm(input && input.value)) btn.classList.add('active')
      btn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        closePicker()
        var v = String(opt.value || '')
        applyValue(/^(https?:|#|\/|\.)/i.test(v) ? v : './' + v)
      })
      menu.appendChild(btn)
    })
    function positionMenu() {
      var r = anchor.getBoundingClientRect()
      var gap = 6
      var maxH = 220
      var spaceBelow = Math.max(80, window.innerHeight - r.bottom - gap - 8)
      var spaceAbove = Math.max(80, r.top - gap - 8)
      var openUp = spaceBelow < 140 && spaceAbove > spaceBelow
      var height = Math.min(maxH, openUp ? spaceAbove : spaceBelow)
      var width = Math.max(240, Math.round(r.width))
      var left = Math.round(r.right - width)
      if (left < 8) left = Math.max(8, Math.round(r.left))
      if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
      menu.style.width = width + 'px'
      menu.style.left = left + 'px'
      menu.style.maxHeight = height + 'px'
      if (openUp) {
        menu.style.top = 'auto'
        menu.style.bottom = Math.round(window.innerHeight - r.top + gap) + 'px'
      } else {
        menu.style.bottom = 'auto'
        menu.style.top = Math.round(r.bottom + gap) + 'px'
      }
    }
    if (dom.root) dom.root.appendChild(menu)
    positionMenu()
    menu.classList.add('open')
    document.addEventListener('pointerdown', onDocDown, true)
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('resize', closePicker)
    document.addEventListener('scroll', onScroll, true)
  }

  function collectStructureNodes() {
    var selector = [
      'header', 'nav', 'main', 'section', 'article', 'aside', 'footer',
      'a', 'button', 'img',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'p', 'li', 'blockquote', 'figcaption', 'label',
      'div', 'span'
    ].join(',')
    return Array.prototype.filter.call(document.querySelectorAll(selector), function (node) {
      return shouldShowStructureNode(node)
    }).slice(0, 240)
  }

  function findStructureFocus(nodes) {
    var target = state.selected
    if (!target || !target.tagName || isVE(target)) return null
    var index = nodes.indexOf(target)
    if (index !== -1) return { node: target, index: index, inList: true }
    var cur = target.parentElement
    while (cur && cur !== document.body && cur !== document.documentElement) {
      index = nodes.indexOf(cur)
      if (index !== -1) return { node: cur, index: index, inList: true }
      cur = cur.parentElement
    }
    if (!isElementVisibleEnough(target)) return null
    return { node: target, index: structureInsertionIndex(nodes, target), inList: false }
  }

  function structureInsertionIndex(nodes, target) {
    for (var i = 0; i < nodes.length; i++) {
      if (target.compareDocumentPosition(nodes[i]) & Node.DOCUMENT_POSITION_FOLLOWING) return i
    }
    return nodes.length
  }

  function shouldShowStructureNode(node) {
    if (!node || !node.tagName || isVE(node) || node === document.body) return false
    if (!isElementVisibleEnough(node)) return false
    var tag = node.tagName.toLowerCase()
    if (/^(header|nav|main|section|article|aside|footer|a|button|img)$/.test(tag)) return true
    if (/^(h1|h2|h3|h4|h5|h6|p|li|blockquote|figcaption|label)$/.test(tag)) return hasStructureText(node)
    if (/^(div|span)$/.test(tag)) return isLeafTextStructureNode(node)
    return false
  }

  function isElementVisibleEnough(node) {
    var style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    var rect = node.getBoundingClientRect()
    if (node.tagName && node.tagName.toLowerCase() === 'img') return rect.width > 0 && rect.height > 0
    return rect.width > 0 && rect.height > 0 && ((node.textContent || '').trim() || node.children.length)
  }

  function hasStructureText(node) {
    return !!((node.textContent || '').replace(/\s+/g, ' ').trim())
  }

  function isLeafTextStructureNode(node) {
    if (!hasStructureText(node)) return false
    if (node.children && node.children.length) return false
    return true
  }

  function structureDepth(node) {
    var depth = 0
    var cur = node.parentElement
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (shouldShowStructureNode(cur)) depth++
      cur = cur.parentElement
    }
    return depth
  }

  function structureNodeText(node) {
    if (!node || !node.tagName) return ''
    var tag = node.tagName.toLowerCase()
    if (tag === 'img') return node.getAttribute('alt') || node.getAttribute('src') || ''
    if (/^(a|button)$/.test(tag) || !node.children || !node.children.length) return normalizeStructureText(node.textContent)
    var direct = ''
    for (var i = 0; i < node.childNodes.length; i++) {
      var child = node.childNodes[i]
      if (child.nodeType === 3) direct += child.nodeValue || ''
    }
    direct = normalizeStructureText(direct)
    if (direct) return direct
    for (var j = 0; j < node.children.length; j++) {
      if (!isVE(node.children[j]) && hasStructureText(node.children[j])) return normalizeStructureText(node.children[j].textContent)
    }
    return ''
  }

  function normalizeStructureText(text) {
    return ((text || '').replace(/\s+/g, ' ').trim()).slice(0, 42)
  }

  function makeBlockActionBtn(label, iconHtml) {
    var btn = el('button', PREFIX + '-block-btn', { type: 'button', 'aria-label': label })
    btn.appendChild(el('span', PREFIX + '-block-btn-icon', { html: iconHtml, 'aria-hidden': 'true' }))
    btn.appendChild(document.createTextNode(label))
    return btn
  }

  function renderBlockTools(target) {
    var box = el('div', PREFIX + '-block-box')
    box.appendChild(renderPathCrumb(target, { withNav: true }))
    return box
  }

  function renderOpsSection(target) {
    var block = target
    var section = el('div', PREFIX + '-group' + (state.opsCollapsed ? ' collapsed' : ''))
    var header = createGroupHeader(t('操作'), ICON_G_OPS)
    header.addEventListener('click', function () {
      section.classList.toggle('collapsed')
      state.opsCollapsed = section.classList.contains('collapsed')
      syncPanelListsCollapsedFlag()
    })
    section.appendChild(header)

    var groupBody = createGroupBody()
    var body = groupBody.inner
    var tools = el('div', PREFIX + '-ops-tools')

    var actions = el('div', PREFIX + '-block-actions')
    var copyBtn = makeBlockActionBtn(t('复制'), ICON_COPY)
    var upBtn = makeBlockActionBtn(t('上移'), ICON_MOVE_UP)
    var downBtn = makeBlockActionBtn(t('下移'), ICON_MOVE_DOWN)
    var delBtn = makeBlockActionBtn(t('删除'), ICON_TRASH)
    copyBtn.disabled = upBtn.disabled = downBtn.disabled = delBtn.disabled = !block
    bindCapsuleTip(copyBtn, t('复制当前元素 HTML'))
    bindCapsuleTip(upBtn, function () {
      if (!block || isPageRoot(block)) return t('页面根元素不能上移')
      return !movableSibling(block, -1) ? t('无法再上移') : t('上移当前元素')
    })
    bindCapsuleTip(downBtn, function () {
      if (!block || isPageRoot(block)) return t('页面根元素不能下移')
      return !movableSibling(block, 1) ? t('无法再下移') : t('下移当前元素')
    })
    bindCapsuleTip(delBtn, function () {
      return (!block || isPageRoot(block)) ? t('页面根元素不能删除') : t('删除当前元素')
    })
    if (block) {
      var rootLocked = isPageRoot(block)
      upBtn.disabled = rootLocked || !movableSibling(block, -1)
      downBtn.disabled = rootLocked || !movableSibling(block, 1)
      delBtn.disabled = rootLocked
      copyBtn.addEventListener('click', function () { copyBlockHTML(block) })
      upBtn.addEventListener('click', function () { moveBlock(block, -1) })
      downBtn.addEventListener('click', function () { moveBlock(block, 1) })
      delBtn.addEventListener('click', function () { deleteBlock(block) })
    }
    actions.appendChild(copyBtn)
    actions.appendChild(upBtn)
    actions.appendChild(downBtn)
    actions.appendChild(delBtn)
    tools.appendChild(actions)

    var extra = el('div', PREFIX + '-block-actions')
    var scopeOn = !!state.sharedScopeEnabled
    var scopeBtn = makeBlockActionBtn(t('元素'), ICON_LAYERS)
    if (scopeOn) scopeBtn.classList.add('active')
    scopeBtn.disabled = !block
    bindCapsuleTip(scopeBtn, function () { return sharedScopeTipText() })
    scopeBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      hideHoverTip()
      state.sharedScopeEnabled = !state.sharedScopeEnabled
      scopeBtn.classList.toggle('active', !!state.sharedScopeEnabled)
      if (state.sharedScopeEnabled) {
        var list = state.selected ? findSharedCandidates(state.selected) : []
        if (state.selected) syncSharedMarks(list, true, state.selected)
        updateSharedOverlays()
        if (!(isSitePreviewSession() || isStandaloneCssSession())) {
          showToast(sharedScopeTipText(list.length || 1))
        }
      } else {
        clearSharedMarks()
        clearSharedOverlays()
        if (!(isSitePreviewSession() || isStandaloneCssSession())) {
          showToast(t('仅支持修改当前元素'))
        }
      }
      syncSiteStyleTargetHint()
      syncOpsChangeButtons()
    })

    var modeOnHover = state.styleEditMode === 'hover'
    var modeBtn = makeBlockActionBtn(modeOnHover ? t('悬停') : t('默认'), ICON_SWAP)
    if (modeOnHover) modeBtn.classList.add('active')
    modeBtn.disabled = !block
    bindCapsuleTip(modeBtn, modeOnHover ? t('修改悬停样式') : t('修改默认样式'))
    modeBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      toggleStyleEditMode()
    })

    var aiCopyBtn = makeBlockActionBtn(t('AI'), ICON_COPY)
    aiCopyBtn.setAttribute('data-ve-ops', 'ai-copy')
    aiCopyBtn.disabled = !block || !canCopyChangesForAI(block)
    bindCapsuleTip(aiCopyBtn, function () {
      return canCopyChangesForAI(block) ? t('复制更改到AI') : t('当前无更改')
    })
    aiCopyBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      if (aiCopyBtn.disabled) return
      copyStyleChangesForAI(block)
    })

    var resetBtn = makeBlockActionBtn(t('重置'), ICON_RESET)
    resetBtn.setAttribute('data-ve-ops', 'reset')
    resetBtn.disabled = !block || !hasResettableStyleChanges()
    bindCapsuleTip(resetBtn, function () {
      return hasResettableStyleChanges() ? t('重置元素样式') : t('当前无样式更改')
    })
    resetBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      if (resetBtn.disabled) return
      resetSelectedStyles()
    })

    extra.appendChild(scopeBtn)
    extra.appendChild(modeBtn)
    extra.appendChild(aiCopyBtn)
    extra.appendChild(resetBtn)
    tools.appendChild(extra)

    body.appendChild(tools)
    section.appendChild(groupBody.bd)
    return section
  }

  function isBlobOrDataUrl(value) {
    return /^(blob:|data:)/i.test(String(value || '').trim())
  }

  function formatImageBytes(bytes) {
    var n = Number(bytes)
    if (!isFinite(n) || n < 0) return ''
    if (n < 1024) return Math.round(n) + 'B'
    return Math.round(n / 1024) + 'KB'
  }

  function guessImageTypeFromSrc(src) {
    var s = String(src || '')
    var m = s.match(/data:image\/([a-z0-9+.-]+)/i)
    if (m) return String(m[1]).toUpperCase().replace('SVG+XML', 'SVG')
    var path = s.split('?')[0].split('#')[0]
    var ext = path.split('.').pop()
    if (ext && ext.length <= 5 && ext !== path) return String(ext).toUpperCase()
    return ''
  }

  function loadImageMeta(src, metaEl) {
    if (!metaEl) return
    metaEl.textContent = '…'
    var url = String(src || '').trim()
    if (!url) {
      metaEl.textContent = t('无图片')
      return
    }
    var fallbackType = guessImageTypeFromSrc(url)
    function applyMeta(type, sizeBytes) {
      type = String(type || fallbackType || 'unknown').toUpperCase().replace('SVG+XML', 'SVG').replace('JPEG', 'JPG')
      var size = formatImageBytes(sizeBytes)
      metaEl.textContent = size ? (type + ', ' + size) : type
    }
    if (/^data:image\//i.test(url)) {
      var comma = url.indexOf(',')
      var b64 = comma >= 0 ? url.slice(comma + 1) : ''
      var bytes = b64 ? Math.floor(b64.length * 0.75) : 0
      applyMeta(fallbackType || 'PNG', bytes)
      return
    }
    fetch(url)
      .then(function (res) { return res.blob() })
      .then(function (blob) {
        applyMeta((blob.type && blob.type.split('/')[1]) || fallbackType, blob.size)
      })
      .catch(function () {
        metaEl.textContent = fallbackType || 'unknown'
      })
  }

  function createImgActionBtn(title, iconHtml, onClick) {
    var btn = el('button', PREFIX + '-img-action', {
      type: 'button',
      html: iconHtml,
      'aria-label': title
    })
    bindCapsuleTip(btn, title)
    btn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      if (btn.disabled) return
      hideHoverTip()
      onClick(e)
    })
    return btn
  }

  function ensureOriginalSrc(img) {
    if (!img || !img.getAttribute || img.hasAttribute(ATTR_ORIG_SRC)) return
    var src = img.getAttribute('src') || ''
    if (src) img.setAttribute(ATTR_ORIG_SRC, src)
  }

  function ensureOriginalAlt(img) {
    if (!img || !img.getAttribute || img.hasAttribute(ATTR_ORIG_ALT)) return
    img.setAttribute(ATTR_ORIG_ALT, img.getAttribute('alt') || '')
  }

  function canRestoreImgSrc(img) {
    if (!img || !img.getAttribute) return false
    var orig = img.getAttribute(ATTR_ORIG_SRC)
    if (orig == null || orig === '') return false
    return orig !== (img.getAttribute('src') || '')
  }

  function canRestoreImgAlt(img) {
    if (!img || !img.getAttribute || !img.hasAttribute(ATTR_ORIG_ALT)) return false
    return (img.getAttribute(ATTR_ORIG_ALT) || '') !== (img.getAttribute('alt') || '')
  }

  function applyImgAlt(img, value) {
    if (!img) return
    ensureOriginalAlt(img)
    pushHistory('attribute')
    if (value) img.setAttribute('alt', value)
    else img.removeAttribute('alt')
    if (img.hasAttribute(ATTR_ORIG_ALT) && (img.getAttribute(ATTR_ORIG_ALT) || '') === (value || '')) {
      img.removeAttribute(ATTR_ORIG_ALT)
    }
    syncOpsChangeButtons()
    syncImageContentUI(img)
  }

  function restoreImgAlt(img) {
    if (!img || !canRestoreImgAlt(img)) return false
    var orig = img.getAttribute(ATTR_ORIG_ALT)
    pushHistory('attribute')
    if (orig) img.setAttribute('alt', orig)
    else img.removeAttribute('alt')
    img.removeAttribute(ATTR_ORIG_ALT)
    syncOpsChangeButtons()
    syncImageContentUI(img)
    return true
  }

  function getImgLiveSrc(img) {
    if (!img) return ''
    // Prefer attribute — currentSrc/src can lag on the previous URL right after replace.
    var attr = ''
    try { attr = img.getAttribute('src') || '' } catch (e) { /* ignore */ }
    if (attr) return attr
    try { if (img.currentSrc) return img.currentSrc } catch (e2) { /* ignore */ }
    try { if (img.src) return img.src } catch (e3) { /* ignore */ }
    return ''
  }

  function syncImagePreviewFit(preview, img) {
    if (!preview || !img) return
    var fit = (img.style && img.style.objectFit) || cs(img, 'objectFit') || 'contain'
    var pos = (img.style && img.style.objectPosition) || cs(img, 'objectPosition') || '50% 50%'
    if (!fit || fit === 'initial' || fit === 'unset' || fit === 'normal') fit = 'contain'
    preview.style.objectFit = fit
    preview.style.objectPosition = pos
  }

  function setPreviewImageSrc(preview, src) {
    if (!preview) return
    var next = String(src || '')
    preview.onerror = function () {
      preview.onerror = null
      preview.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="160" height="120"><rect width="100%25" height="100%25" fill="%23222222"/><text x="50%25" y="50%25" dominant-baseline="middle" text-anchor="middle" fill="%23888" font-size="12">Not found</text></svg>'
    }
    try { preview.removeAttribute('src') } catch (e) { /* ignore */ }
    preview.src = next
  }

  function appendContentClearBtn(row, onClear, tip) {
    if (!row) return
    var existing = row.querySelector('.' + PREFIX + '-ctrl-clear')
    if (existing) removeNode(existing)
    if (!onClear) return
    var clearBtn = el('button', PREFIX + '-ctrl-clear', {
      type: 'button',
      html: ICON_CLEAR_PROP,
      'aria-label': tip || t('清除此属性修改')
    })
    bindCapsuleTip(clearBtn, tip || t('清除此属性修改'))
    clearBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      onClear()
    })
    row.appendChild(clearBtn)
  }

  function syncImageContentUI(img) {
    if (!dom.panelInner || !img) return
    var card = dom.panelInner.querySelector('.' + PREFIX + '-img-card')
    if (card) {
      var preview = card.querySelector('.' + PREFIX + '-img-preview')
      var meta = card.querySelector('.' + PREFIX + '-img-meta-text')
      var delBtn = card.querySelector('[data-ve-img-action="restore"]')
      var downloadBtn = card.querySelector('[data-ve-img-action="download"]')
      var srcAttr = img.getAttribute('src') || ''
      var liveSrc = getImgLiveSrc(img)
      if (preview) {
        preview.alt = img.getAttribute('alt') || ''
        setPreviewImageSrc(preview, liveSrc || srcAttr)
        syncImagePreviewFit(preview, img)
      }
      if (meta) loadImageMeta(liveSrc || srcAttr, meta)
      if (delBtn) delBtn.disabled = !canRestoreImgSrc(img)
      if (downloadBtn) downloadBtn.disabled = !(liveSrc || srcAttr)
    }
    var srcInput = dom.panelInner.querySelector('[data-ve-img-src-input]')
    if (srcInput) {
      var srcVal = img.getAttribute('src') || ''
      if (srcInput.value !== srcVal) srcInput.value = srcVal
      var srcWrap = srcInput.closest('[data-ve-img-field="src"]')
      var srcRow = srcWrap && srcWrap.querySelector('.' + PREFIX + '-ctrl-label-row')
      if (srcRow) {
        appendContentClearBtn(srcRow, canRestoreImgSrc(img) ? function () {
          if (restoreImgSrc(img)) showToast(t('图片已恢复'))
        } : null, t('清除图片修改'))
      }
    }
    var altInput = dom.panelInner.querySelector('[data-ve-img-alt-input]')
    if (altInput) {
      var alt = img.getAttribute('alt') || ''
      if (altInput.value !== alt) altInput.value = alt
      var altWrap = altInput.closest('[data-ve-img-field="alt"]')
      var altRow = altWrap && altWrap.querySelector('.' + PREFIX + '-ctrl-label-row')
      if (altRow) {
        appendContentClearBtn(altRow, canRestoreImgAlt(img) ? function () {
          if (restoreImgAlt(img)) showToast(t('已清除属性修改'))
        } : null, t('清除此属性修改'))
      }
    }
    var fitWrap = dom.panelInner.querySelector('[data-ve-img-field="objectFit"]')
    if (fitWrap) {
      var fitRow = fitWrap.querySelector('.' + PREFIX + '-ctrl-label-row')
      var fitDirty = !!state.showStyleChanges && isControlDirty(img, 'objectFit')
      if (fitRow) {
        appendContentClearBtn(fitRow, fitDirty ? function () {
          clearControlStyle({ prop: 'objectFit', label: t('图片裁切'), type: 'select' })
          syncImageContentUI(img)
          renderPanel({ keepScroll: true })
        } : null, t('清除此属性修改'))
      }
    }
    var posWrap = dom.panelInner.querySelector('[data-ve-img-field="objectPosition"]')
    if (posWrap) {
      var posRow = posWrap.querySelector('.' + PREFIX + '-ctrl-label-row')
      var posDirty = !!state.showStyleChanges && isControlDirty(img, 'objectPosition')
      if (posRow) {
        appendContentClearBtn(posRow, posDirty ? function () {
          clearControlStyle({ prop: 'objectPosition', label: t('图片位置'), type: 'positionGrid' })
          syncImageContentUI(img)
          renderPanel({ keepScroll: true })
        } : null, t('清除此属性修改'))
      }
    }
  }

  function applyImgSrc(img, src, opts) {
    if (!img) return
    opts = opts || {}
    ensureOriginalSrc(img)
    pushHistory('attribute')
    if (img.removeAttribute) img.removeAttribute('srcset')
    var next = src || ''
    if (next) {
      img.setAttribute('src', next)
      try { img.src = next } catch (e) { /* ignore */ }
    } else {
      img.removeAttribute('src')
      try { img.removeAttribute('src'); img.src = '' } catch (e2) { /* ignore */ }
    }
    if (opts.alt != null) {
      if (opts.alt !== '') img.setAttribute('alt', opts.alt)
      else img.removeAttribute('alt')
    }
    if (img.hasAttribute(ATTR_ORIG_SRC) && img.getAttribute(ATTR_ORIG_SRC) === (next || '')) {
      img.removeAttribute(ATTR_ORIG_SRC)
    }
    updateSelOverlay()
    syncOpsChangeButtons()
    syncImageContentUI(img)
  }

  function restoreImgSrc(img) {
    if (!img || !img.getAttribute) return false
    var orig = img.getAttribute(ATTR_ORIG_SRC)
    if (orig == null) return false
    pushHistory('attribute')
    if (img.removeAttribute) img.removeAttribute('srcset')
    img.setAttribute('src', orig)
    try { img.src = orig } catch (e) { /* ignore */ }
    img.removeAttribute(ATTR_ORIG_SRC)
    updateSelOverlay()
    syncOpsChangeButtons()
    syncImageContentUI(img)
    return true
  }

  function guessDownloadFilename(src, preferredName) {
    var name = String(preferredName || '').split('?')[0].split('#')[0]
    if (name && name.indexOf('.') !== -1 && !isBlobOrDataUrl(name) && name.indexOf('/') === -1) return name
    var url = String(src || '')
    if (/^data:image\//i.test(url)) {
      var type = guessImageTypeFromSrc(url).toLowerCase() || 'png'
      if (type === 'jpeg') type = 'jpg'
      return 'image.' + type
    }
    try {
      var path = url.split('?')[0].split('#')[0]
      var base = path.split('/').pop() || ''
      if (base && base.indexOf('.') !== -1) return base
    } catch (e) { /* ignore */ }
    return 'image.png'
  }

  function triggerBlobDownload(blob, filename) {
    var objectUrl = URL.createObjectURL(blob)
    var link = document.createElement('a')
    link.href = objectUrl
    link.download = filename || 'image.png'
    link.rel = 'noopener'
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    setTimeout(function () {
      if (link.parentNode) link.parentNode.removeChild(link)
      URL.revokeObjectURL(objectUrl)
    }, 1500)
  }

  function dataUrlToBlob(dataUrl) {
    try {
      var parts = String(dataUrl || '').split(',')
      if (parts.length < 2) return null
      var meta = parts[0] || ''
      var data = parts[1] || ''
      var mime = 'application/octet-stream'
      var m = meta.match(/data:([^;]+)/i)
      if (m) mime = m[1]
      var isBase64 = /;base64/i.test(meta)
      if (isBase64) {
        var binary = atob(data)
        var len = binary.length
        var bytes = new Uint8Array(len)
        for (var i = 0; i < len; i++) bytes[i] = binary.charCodeAt(i)
        return new Blob([bytes], { type: mime })
      }
      return new Blob([decodeURIComponent(data)], { type: mime })
    } catch (e) {
      return null
    }
  }

  function downloadImageFromElement(img, preferredName) {
    if (!img) {
      showToast(t('无可下载图片'))
      return
    }
    var src = getImgLiveSrc(img)
    var filename = guessDownloadFilename(src, preferredName)
    // Must stay synchronous inside the click gesture — async fetch/toBlob gets blocked.

    if (/^data:image\//i.test(src)) {
      var dataBlob = dataUrlToBlob(src)
      if (dataBlob) {
        downloadBlob(dataBlob, filename, t('已下载图片'))
        return
      }
    }

    var preview = dom.panelInner && dom.panelInner.querySelector('.' + PREFIX + '-img-preview')
    var sources = []
    if (preview && (preview.naturalWidth || preview.width)) sources.push(preview)
    if (img && (img.naturalWidth || img.width)) sources.push(img)

    for (var i = 0; i < sources.length; i++) {
      var source = sources[i]
      try {
        var w = source.naturalWidth || source.width || 0
        var h = source.naturalHeight || source.height || 0
        if (!w || !h) continue
        var canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        var ctx = canvas.getContext('2d')
        if (!ctx) continue
        ctx.drawImage(source, 0, 0)
        var pngUrl = canvas.toDataURL('image/png')
        var pngBlob = dataUrlToBlob(pngUrl)
        if (!pngBlob) continue
        var pngName = String(filename || 'image.png').replace(/\.[a-z0-9]+$/i, '') + '.png'
        downloadBlob(pngBlob, pngName, t('已下载图片'))
        return
      } catch (err) {
        // tainted / unavailable — try next source
      }
    }

    if (/^https?:\/\//i.test(src) || /^blob:/i.test(src)) {
      // Open as last resort (still within gesture)
      try {
        var a = document.createElement('a')
        a.href = src
        a.download = filename
        a.target = '_blank'
        a.rel = 'noopener'
        a.setAttribute('data-ve-ui', '1')
        a.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'
        document.body.appendChild(a)
        a.click()
        setTimeout(function () { removeNode(a) }, 800)
        showToast(t('已下载图片'))
        return
      } catch (e2) { /* fall through */ }
    }

    showToast(t('下载失败'))
  }

  function pasteImageFromClipboard(onDataUrl) {
    if (typeof onDataUrl !== 'function') return
    function fromBlob(blob) {
      if (!blob) {
        showToast(t('剪贴板中无图片'))
        return
      }
      var reader = new FileReader()
      reader.onload = function () { onDataUrl(String(reader.result || '')) }
      reader.onerror = function () { showToast(t('粘贴不可用')) }
      reader.readAsDataURL(blob)
    }
    if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
      navigator.clipboard.read().then(function (items) {
        var i = 0
        function nextItem() {
          if (i >= items.length) {
            showToast(t('剪贴板中无图片'))
            return
          }
          var item = items[i++]
          var types = item.types || []
          var imageType = ''
          for (var j = 0; j < types.length; j++) {
            if (String(types[j]).indexOf('image/') === 0) {
              imageType = types[j]
              break
            }
          }
          if (!imageType) {
            nextItem()
            return
          }
          item.getType(imageType).then(fromBlob).catch(function () { nextItem() })
        }
        nextItem()
      }).catch(function () {
        showToast(t('粘贴不可用'))
      })
      return
    }
    showToast(t('粘贴不可用'))
  }

  function renderImageInfoCard(img) {
    var card = el('div', PREFIX + '-img-card')

    var previewWrap = el('div', PREFIX + '-img-preview-wrap')
    var preview = el('img', PREFIX + '-img-preview')
    preview.alt = img.getAttribute('alt') || t('内容')
    setPreviewImageSrc(preview, getImgLiveSrc(img))
    syncImagePreviewFit(preview, img)
    previewWrap.appendChild(preview)
    card.appendChild(previewWrap)

    var metaRow = el('div', PREFIX + '-img-meta')
    var metaText = el('div', PREFIX + '-img-meta-text', { text: '…' })
    loadImageMeta(getImgLiveSrc(img), metaText)

    var actions = el('div', PREFIX + '-img-actions')
    var uploadBtn = createImgActionBtn(t('上传 / 替换图片'), ICON_IMG_UPLOAD, function () {
      pickImageFile(function (dataUrl) {
        if (!dataUrl) return
        applyImgSrc(img, dataUrl)
        showToast(t('图片已替换'))
      })
    })
    uploadBtn.setAttribute('data-ve-img-action', 'upload')
    actions.appendChild(uploadBtn)

    var pasteBtn = createImgActionBtn(t('从剪贴板粘贴'), ICON_IMG_PASTE, function () {
      pasteImageFromClipboard(function (dataUrl) {
        if (!dataUrl) return
        applyImgSrc(img, dataUrl)
        showToast(t('图片已替换'))
      })
    })
    pasteBtn.setAttribute('data-ve-img-action', 'paste')
    actions.appendChild(pasteBtn)

    var downloadBtn = createImgActionBtn(t('下载图片'), ICON_IMG_DOWNLOAD, function () {
      downloadImageFromElement(img, (img.getAttribute('src') || '').split('/').pop())
    })
    downloadBtn.setAttribute('data-ve-img-action', 'download')
    downloadBtn.disabled = !getImgLiveSrc(img)
    actions.appendChild(downloadBtn)

    var deleteBtn = createImgActionBtn(t('恢复原始图片'), ICON_TRASH, function () {
      if (restoreImgSrc(img)) showToast(t('图片已恢复'))
    })
    deleteBtn.setAttribute('data-ve-img-action', 'restore')
    deleteBtn.disabled = !canRestoreImgSrc(img)
    actions.appendChild(deleteBtn)

    metaRow.appendChild(metaText)
    metaRow.appendChild(actions)
    card.appendChild(metaRow)
    return card
  }

  function renderContentTools(target) {
    var editable = findContentTarget(target)
    if (!editable) return null
    var tag = editable.tagName.toLowerCase()
    var canEditInPanel = tag === 'button' || tag === 'img' || isPlainTextTarget(editable)
    if (!canEditInPanel) return null
    var section = el('div', PREFIX + '-group' + (state.contentCollapsed ? ' collapsed' : ''))
    var header = createGroupHeader(t('内容'), ICON_G_CONTENT)
    header.addEventListener('click', function () {
      section.classList.toggle('collapsed')
      state.contentCollapsed = section.classList.contains('collapsed')
      syncPanelListsCollapsedFlag()
    })
    section.appendChild(header)
    var groupBody = createGroupBody()
    var body = groupBody.inner
    var grid = el('div', PREFIX + '-content-grid')
    if (tag === 'button') {
      grid.appendChild(renderContentInput(t('按钮文字'), editable.textContent || '', function (value) { applyTextContent(editable, value) }))
    } else if (tag === 'img') {
      grid.appendChild(renderImageInfoCard(editable))
      var srcField = renderContentInput(t('图片地址'), editable.getAttribute('src') || '', function (value) {
        applyImgSrc(editable, value)
        showToast(t('属性已更新'))
      }, {
        actionLabel: t('替换图片'),
        showClear: canRestoreImgSrc(editable),
        clearTip: t('清除图片修改'),
        onClear: function () {
          if (restoreImgSrc(editable)) showToast(t('图片已恢复'))
        },
        onAction: function () {
          pickImageFile(function (dataUrl) {
            if (!dataUrl) return
            applyImgSrc(editable, dataUrl)
            showToast(t('图片已替换'))
          })
        }
      })
      srcField.setAttribute('data-ve-img-field', 'src')
      var srcInput = srcField.querySelector('input')
      if (srcInput) {
        srcInput.setAttribute('data-ve-img-src-input', '1')
        srcInput.addEventListener('input', function () {
          var preview = dom.panelInner && dom.panelInner.querySelector('.' + PREFIX + '-img-preview')
          var meta = dom.panelInner && dom.panelInner.querySelector('.' + PREFIX + '-img-meta-text')
          var next = srcInput.value.trim()
          if (preview) setPreviewImageSrc(preview, next)
          if (meta) loadImageMeta(next, meta)
        })
      }
      grid.appendChild(srcField)

      var altField = renderContentInput(t('图片 alt'), editable.getAttribute('alt') || '', function (value) {
        applyImgAlt(editable, value)
        showToast(t('属性已更新'))
      }, {
        showClear: canRestoreImgAlt(editable),
        clearTip: t('清除此属性修改'),
        onClear: function () {
          if (restoreImgAlt(editable)) showToast(t('已清除属性修改'))
        }
      })
      altField.setAttribute('data-ve-img-field', 'alt')
      var altInput = altField.querySelector('input')
      if (altInput) altInput.setAttribute('data-ve-img-alt-input', '1')
      grid.appendChild(altField)

      var fitWrap = el('div', null)
      fitWrap.setAttribute('data-ve-img-field', 'objectFit')
      fitWrap.appendChild(renderContentLabelRow(t('图片裁切'), {
        showClear: !!state.showStyleChanges && isControlDirty(editable, 'objectFit'),
        clearTip: t('清除此属性修改'),
        onClear: function () {
          clearControlStyle({ prop: 'objectFit', label: t('图片裁切'), type: 'select' })
          renderPanel({ keepScroll: true })
        }
      }))
      var currentFit = editable.style.objectFit || cs(editable, 'objectFit') || 'fill'
      fitWrap.appendChild(createCustomSelect([
        { value: 'cover', label: t('填满裁切 cover') },
        { value: 'contain', label: t('完整显示 contain') },
        { value: 'fill', label: t('拉伸填充 fill') },
        { value: 'none', label: t('原始大小 none') },
        { value: 'scale-down', label: t('自动缩小 scale-down') }
      ], currentFit, function (next) {
        applyStyle('objectFit', next)
        syncImageContentUI(editable)
      }))
      grid.appendChild(fitWrap)

      var posWrap = el('div', null)
      posWrap.setAttribute('data-ve-img-field', 'objectPosition')
      posWrap.appendChild(renderContentLabelRow(t('图片位置'), {
        showClear: !!state.showStyleChanges && isControlDirty(editable, 'objectPosition'),
        clearTip: t('清除此属性修改'),
        onClear: function () {
          clearControlStyle({ prop: 'objectPosition', label: t('图片位置'), type: 'positionGrid' })
          renderPanel({ keepScroll: true })
        }
      }))
      posWrap.appendChild(createPositionGrid(
        editable.style.objectPosition || cs(editable, 'objectPosition'),
        function (pos) {
          applyStyle('objectPosition', pos)
          syncImageContentUI(editable)
        }
      ))
      grid.appendChild(posWrap)
    } else {
      grid.appendChild(renderContentTextarea(editable.textContent || '', function (value) { applyTextContent(editable, value) }))
    }
    body.appendChild(grid)
    section.appendChild(groupBody.bd)
    return section
  }

  function findContentTarget(target) {
    if (!target || isVE(target)) return null
    if (target.tagName && /^(button|img)$/i.test(target.tagName)) return target
    if (isTextContentTarget(target)) return target
    if (isPlainTextTarget(target)) return target
    if (target.closest) {
      var nested = target.closest('button,img')
      if (nested) return nested
    }
    return null
  }

  function isPlainTextTarget(target) {
    if (!target || !target.tagName || !isTextEditable(target)) return false
    var tag = target.tagName.toLowerCase()
    if (/^(a|button|img|input|textarea|select|option)$/.test(tag)) return false
    if (target.children && target.children.length) return false
    return !!((target.textContent || '').trim())
  }

  function isTextContentTarget(target) {
    if (!target || !target.tagName || !isTextEditable(target)) return false
    var tag = target.tagName.toLowerCase()
    if (!/^(h1|h2|h3|h4|h5|h6|p|li|blockquote|figcaption|label|span|strong|em|small|div)$/.test(tag)) return false
    return !!((target.textContent || '').replace(/\s+/g, ' ').trim())
  }

  function renderContentLabelRow(label, opts) {
    opts = opts || {}
    // Match style controls: label + clear icon immediately after the title text.
    var row = el('div', PREFIX + '-ctrl-label-row')
    row.appendChild(el('div', PREFIX + '-ctrl-label', { text: label }))
    if (opts.showClear) {
      var clearBtn = el('button', PREFIX + '-ctrl-clear', {
        type: 'button',
        html: ICON_CLEAR_PROP,
        'aria-label': opts.clearTip || t('清除此属性修改')
      })
      bindCapsuleTip(clearBtn, opts.clearTip || t('清除此属性修改'))
      clearBtn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        if (typeof opts.onClear === 'function') opts.onClear()
      })
      row.appendChild(clearBtn)
    }
    return row
  }

  function renderContentInput(label, value, onChange, opts) {
    opts = opts || {}
    var wrap = el('div', null)
    wrap.appendChild(renderContentLabelRow(label, {
      showClear: !!opts.showClear,
      clearTip: opts.clearTip,
      onClear: opts.onClear
    }))
    var input = el('input', PREFIX + '-content-input')
    input.type = 'text'
    input.value = value
    input.addEventListener('change', function () { onChange(input.value.trim()) })
    if (opts.onAction) {
      var row = el('div', PREFIX + '-content-input-row')
      row.appendChild(input)
      var btn = el('button', PREFIX + '-content-input-btn', {
        type: 'button',
        text: opts.actionLabel || t('替换图片'),
        'aria-label': opts.actionLabel || t('替换图片'),
        title: opts.actionLabel || t('替换图片')
      })
      btn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        opts.onAction()
      })
      row.appendChild(btn)
      wrap.appendChild(row)
    } else {
      wrap.appendChild(input)
    }
    return wrap
  }

  function renderContentTextarea(value, onChange) {
    var wrap = el('div', null)
    var input = el('textarea', PREFIX + '-content-textarea')
    input.rows = 3
    input.value = value
    input.addEventListener('change', function () { onChange(input.value) })
    wrap.appendChild(input)
    return wrap
  }

  function closeAllCustomSelects(except) {
    each(document.querySelectorAll('.' + PREFIX + '-select.open'), function (node) {
      if (except && node === except) return
      node.classList.remove('open')
      var m = node._veMenu
      if (m) {
        m.classList.remove('open')
        if (m.parentNode && m.parentNode !== node) node.appendChild(m)
      }
    })
  }

  function createCustomSelect(options, value, onChange, config) {
    config = config || {}
    var root = el('div', PREFIX + '-select')
    var trigger = el('button', PREFIX + '-select-trigger', { type: 'button' })
    var label = el('span', PREFIX + '-select-label')
    var chevron = el('span', PREFIX + '-select-chevron', { html: ICON_CHEVRON_DOWN })
    var menu = el('div', PREFIX + '-select-menu')
    var current = value
    var opts = options || []
    root._veMenu = menu

    function labelOf(v) {
      for (var i = 0; i < opts.length; i++) {
        if (opts[i].value === v) return opts[i].label
      }
      return opts[0] ? opts[0].label : String(v || '')
    }

    function findOpt(v) {
      for (var i = 0; i < opts.length; i++) {
        if (opts[i].value === v) return opts[i]
      }
      return null
    }

    function fillOptionContent(node, opt, compact) {
      node.textContent = ''
      if (node.classList && node.classList.contains(PREFIX + '-select-option')) {
        node.classList.toggle('has-detail', !!(opt && opt.detail) && !compact)
      }
      if (!opt) return
      if (!opt.detail) {
        node.textContent = opt.label || String(opt.value || '')
        return
      }
      var row = el('span', PREFIX + '-select-option-row' + (compact ? ' is-compact' : ''))
      row.appendChild(el('span', PREFIX + '-select-option-main', { text: opt.label || String(opt.value || '') }))
      row.appendChild(el('span', PREFIX + (compact ? '-select-label-detail' : '-select-option-detail'), { text: opt.detail }))
      node.appendChild(row)
    }

    function sync() {
      var curOpt = findOpt(current)
      fillOptionContent(label, curOpt || { label: labelOf(current) }, true)
      if (curOpt && curOpt.preview) {
        label.style.fontFamily = quoteFontName(curOpt.value) + ', sans-serif'
      } else {
        label.style.fontFamily = ''
      }
      each(menu.querySelectorAll('.' + PREFIX + '-select-option'), function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-value') === String(current))
      })
    }

    function positionMenu() {
      var r = trigger.getBoundingClientRect()
      var gap = 6
      var maxH = config.maxHeight || 220
      var spaceBelow = Math.max(80, window.innerHeight - r.bottom - gap - 8)
      var spaceAbove = Math.max(80, r.top - gap - 8)
      var openUp = spaceBelow < 140 && spaceAbove > spaceBelow
      var height = Math.min(maxH, openUp ? spaceAbove : spaceBelow)
      // Site page select: keep menu width equal to the toolbar trigger.
      var width = Math.round(r.width)
      if (config.menuMinWidth && config.matchTriggerWidth === false) {
        width = Math.max(width, config.menuMinWidth)
      }
      menu.style.width = width + 'px'
      var left = Math.round(r.left)
      if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8)
      menu.style.left = left + 'px'
      menu.style.maxHeight = height + 'px'
      if (openUp) {
        menu.style.top = 'auto'
        menu.style.bottom = Math.round(window.innerHeight - r.top + gap) + 'px'
      } else {
        menu.style.bottom = 'auto'
        menu.style.top = Math.round(r.bottom + gap) + 'px'
      }
    }

    function renderOptions() {
      menu.innerHTML = ''
      opts.forEach(function (opt) {
        var btn = el('button', PREFIX + '-select-option', {
          type: 'button',
          'data-value': opt.value
        })
        fillOptionContent(btn, opt, false)
        if (opt.preview) btn.style.fontFamily = quoteFontName(opt.value) + ', sans-serif'
        btn.addEventListener('click', function (e) {
          e.preventDefault()
          e.stopPropagation()
          current = opt.value
          sync()
          setOpen(false)
          if (onChange) onChange(opt.value)
        })
        menu.appendChild(btn)
      })
      sync()
    }

    function setOptions(nextOptions, keepValue) {
      opts = nextOptions || []
      if (keepValue != null) current = keepValue
      else if (!findOpt(current) && opts[0]) current = opts[0].value
      renderOptions()
      if (root.classList.contains('open')) positionMenu()
    }

    function setOpen(open) {
      if (open) {
        closeAllCustomSelects(root)
        root.classList.add('open')
        if (dom.root) dom.root.appendChild(menu)
        positionMenu()
        menu.classList.add('open')
        if (typeof config.onOpen === 'function') config.onOpen(root)
      } else {
        root.classList.remove('open')
        menu.classList.remove('open')
        if (menu.parentNode !== root) root.appendChild(menu)
      }
    }

    root._veSetOptions = setOptions
    root._veReposition = positionMenu
    root._veGetValue = function () { return current }
    root._veSetValue = function (v, silent) {
      current = v
      sync()
      if (!silent && onChange) onChange(v)
    }

    trigger.appendChild(label)
    trigger.appendChild(chevron)
    trigger.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      setOpen(!root.classList.contains('open'))
    })
    root.appendChild(trigger)
    root.appendChild(menu)
    renderOptions()

    if (!createCustomSelect._bound) {
      createCustomSelect._bound = true
      document.addEventListener('pointerdown', function (e) {
        var t = e.target
        if (t && t.closest && (t.closest('.' + PREFIX + '-select') || t.closest('.' + PREFIX + '-select-menu'))) return
        closeAllCustomSelects()
      }, true)
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeAllCustomSelects()
      }, true)
      window.addEventListener('resize', function () { closeAllCustomSelects() })
      document.addEventListener('scroll', function (e) {
        if (!document.querySelector('.' + PREFIX + '-select.open')) return
        var t = e.target
        if (t && t.classList && t.classList.contains(PREFIX + '-panel-body')) closeAllCustomSelects()
        if (t === document || t === document.documentElement || t === document.body) closeAllCustomSelects()
      }, true)
    }

    return root
  }

  function buildSelect(wrap, ctrl) {
    var raw = isBorderBoxProp(ctrl.prop)
      ? readBorderBoxValue(ctrl.prop)
      : cs(state.selected, ctrl.prop)
    if (ctrl.prop === 'borderStyle') raw = normalizeBorderStyleValue(raw) || raw
    var val = ctrl.parse ? ctrl.parse(raw, state.selected) : raw
    wrap.appendChild(createCustomSelect(ctrl.options, val, function (next) {
      applyStyle(ctrl.prop, ctrl.format ? ctrl.format(next, state.selected) : next)
    }))
  }

  function buildFontFamily(wrap) {
    var raw = state.selected.style.fontFamily || cs(state.selected, 'fontFamily')
    var primary = primaryFontName(raw)
    var options = getFontFamilyOptions(raw)
    var matched = null
    for (var i = 0; i < options.length; i++) {
      if (options[i].value.toLowerCase() === primary.toLowerCase()) {
        matched = options[i].value
        break
      }
    }
    if (!matched) {
      options.unshift({ value: primary, label: primary, preview: true })
      matched = primary
    }
    var select = createCustomSelect(options, matched, function (next) {
      applyStyle('fontFamily', quoteFontName(next))
    }, {
      maxHeight: 320,
      onOpen: function (root) {
        var hadLocal = Array.isArray(_localFontFamilies)
        loadLocalFonts().then(function () {
          if (!root.classList.contains('open')) return
          var nextOpts = getFontFamilyOptions(raw)
          var cur = root._veGetValue ? root._veGetValue() : matched
          if (cur && !nextOpts.some(function (o) { return o.value === cur })) {
            nextOpts.unshift({ value: cur, label: cur, preview: true })
          }
          root._veSetOptions(nextOpts, cur)
          if (!hadLocal && _localFontFamilies && _localFontFamilies.length > FONT_PRESETS.length) {
            showToast(t('已加载系统字体'))
          }
        })
      }
    })
    wrap.appendChild(select)
  }

  function readTextStyleValue(node) {
    var fs = String(cs(node, 'fontStyle') || 'normal').toLowerCase()
    var td = String(cs(node, 'textDecorationLine') || node.style.textDecoration || 'none').toLowerCase()
    if (td.indexOf('line-through') !== -1) return 'line-through'
    if (td.indexOf('underline') !== -1) return 'underline'
    if (fs === 'italic' || fs === 'oblique') return 'italic'
    return 'normal'
  }

  function buildTextStyle(wrap) {
    var current = readTextStyleValue(state.selected)
    wrap.appendChild(createCustomSelect([
      { value: 'normal', label: t('正常') },
      { value: 'italic', label: t('斜体') },
      { value: 'underline', label: t('下划线') },
      { value: 'line-through', label: t('删除线') }
    ], current, function (next) {
      if (!state.selected) return
      var fontStyle = 'normal'
      var deco = 'none'
      if (next === 'italic') fontStyle = 'italic'
      else if (next === 'underline') deco = 'underline'
      else if (next === 'line-through') deco = 'line-through'
      // Site mode: writeStyleProp → class rule; single-file stays inline.
      withStyleTargets(function (node) {
        writeStyleProp(node, 'fontStyle', fontStyle)
        writeStyleProp(node, 'textDecorationLine', deco)
        if (state.styleEditMode !== 'hover') markModified(node)
      }, 'textStyle')
    }))
  }

  function renderTargetSelect(anchor) {
    var wrap = el('div', PREFIX + '-ctrl')
    wrap.appendChild(el('div', PREFIX + '-ctrl-label', { text: t('打开方式') }))
    var current = anchor.getAttribute('target') === '_blank' ? '_blank' : '_self'
    wrap.appendChild(createCustomSelect([
      { value: '_self', label: t('当前窗口打开') },
      { value: '_blank', label: t('新窗口打开') }
    ], current, function (next) {
      pushHistory('attribute')
      if (next === '_blank') {
        anchor.setAttribute('target', '_blank')
        anchor.setAttribute('rel', 'noopener noreferrer')
      } else {
        anchor.removeAttribute('target')
        if (anchor.getAttribute('rel') === 'noopener noreferrer') anchor.removeAttribute('rel')
      }
      showToast(t('打开方式已更新'))
    }))
    return wrap
  }

  function renderControl(ctrl) {
    var wrap = el('div', PREFIX + '-ctrl')
    wrap._veCtrl = ctrl
    wrap.appendChild(renderCtrlLabel(ctrl))
    appendControlBody(wrap, ctrl)
    return wrap
  }

  function createUnitNumInput(value, unit) {
    var wrap = el('div', PREFIX + '-num-wrap' + (unit ? '' : ' bare'))
    var input = el('input', PREFIX + '-num')
    input.type = 'text'
    input.inputMode = 'decimal'
    input.value = String(value)
    wrap.appendChild(input)
    if (unit) wrap.appendChild(el('span', PREFIX + '-num-unit', { text: unit }))
    return {
      wrap: wrap,
      input: input,
      setValue: function (v) { input.value = String(v) }
    }
  }

  function buildSlider(wrap, ctrl) {
    var target = state.selected
    var raw = isBorderBoxProp(ctrl.prop)
      ? readBorderBoxValue(ctrl.prop)
      : readCtrlStyle(target, ctrl.prop)
    var val = ctrl.parse ? ctrl.parse(raw, target) : parseFloat(raw)
    if (isNaN(val)) val = ctrl.min
    var unit = ctrl.unit || ''

    var row = el('div', PREFIX + '-ctrl-row')
    var slider = el('input', PREFIX + '-slider')
    slider.type = 'range'
    slider.min = ctrl.min; slider.max = ctrl.max; slider.step = ctrl.step; slider.value = val
    var numField = createUnitNumInput(round(val), unit)
    var numInput = numField.input

    slider.addEventListener('input', function () {
      var v = parseFloat(slider.value)
      numField.setValue(round(v))
      applyStyle(ctrl.prop, ctrl.format ? ctrl.format(v, state.selected) : v + unit)
    })
    // 松手/键盘调整结束：结束样式手势合并（一次拖动一条撤销记录）并补存草稿。
    slider.addEventListener('change', function () {
      endHistoryGesture()
      scheduleSavePageDraft()
    })
    numInput.addEventListener('change', function () {
      var v = parseFloat(numInput.value)
      if (isNaN(v)) {
        numField.setValue(round(parseFloat(slider.value)))
        return
      }
      v = clampNum(v, ctrl.min, ctrl.max)
      slider.value = v
      numField.setValue(round(v))
      applyStyle(ctrl.prop, ctrl.format ? ctrl.format(v, state.selected) : v + unit)
    })
    row.appendChild(slider); row.appendChild(numField.wrap)
    wrap.appendChild(row)
  }

  var colorPickerState = {
    open: false,
    allowGradient: false,
    mode: 'solid',
    format: 'hex',
    h: 0, s: 0, v: 1, a: 100,
    angle: 90,
    stops: [
      { hex: 'FFFFFF', a: 100, position: 0 },
      { hex: '000000', a: 100, position: 100 }
    ],
    activeStop: 0,
    onChange: null,
    previewEl: null
  }

  function getActiveStopColor() {
    if (colorPickerState.mode === 'gradient') {
      var st = colorPickerState.stops[colorPickerState.activeStop] || colorPickerState.stops[0]
      var c = parseCssColor('#' + st.hex)
      c.a = (st.a == null ? 100 : st.a) / 100
      return c
    }
    var rgb = hsvToRgb(colorPickerState.h, colorPickerState.s, colorPickerState.v)
    return { r: rgb.r, g: rgb.g, b: rgb.b, a: colorPickerState.a / 100 }
  }

  function setActiveFromColor(c) {
    var hsv = rgbToHsv(c.r, c.g, c.b)
    colorPickerState.h = hsv.h
    colorPickerState.s = hsv.s
    colorPickerState.v = hsv.v
    colorPickerState.a = Math.round((c.a == null ? 1 : c.a) * 100)
    if (colorPickerState.mode === 'gradient') {
      var st = colorPickerState.stops[colorPickerState.activeStop]
      if (st) {
        st.hex = colorToHex(c).slice(1).toUpperCase()
        st.a = colorPickerState.a
      }
    }
  }

  function currentSolidCss() {
    return colorToCss(getActiveStopColor())
  }

  function currentGradientCss() {
    return composeLinearGradient(colorPickerState.angle, colorPickerState.stops)
  }

  function emitColorPicker() {
    if (!colorPickerState.onChange) return
    if (colorPickerState.mode === 'gradient' && colorPickerState.allowGradient) {
      colorPickerState.onChange({ mode: 'gradient', value: currentGradientCss() })
    } else {
      colorPickerState.onChange({ mode: 'solid', value: currentSolidCss() })
    }
    syncColorFieldPreview()
  }

  function syncColorFieldPreview() {
    var el = colorPickerState.previewEl
    if (!el) return
    var swatch = el._veSwatch
    var hex = el._veHex
    if (!swatch || !hex) return
    if (colorPickerState.mode === 'gradient' && colorPickerState.allowGradient) {
      setColorSwatch(swatch, hex, currentGradientCss(), true)
    } else {
      setColorSwatch(swatch, hex, currentSolidCss(), false)
    }
  }

  function syncColorPopoverUI() {
    var ui = dom.colorPopoverUI
    if (!ui) return
    var c = getActiveStopColor()
    var hueHex = colorToHex(hsvToRgb(colorPickerState.h, 1, 1))
    var solidHex = colorToHex(c)
    ui.root.style.setProperty('--ve-sv-hue', hueHex)
    ui.root.style.setProperty('--ve-sv-x', (colorPickerState.s * 100) + '%')
    ui.root.style.setProperty('--ve-sv-y', ((1 - colorPickerState.v) * 100) + '%')
    ui.root.style.setProperty('--ve-sv-color', solidHex)
    ui.root.style.setProperty('--ve-alpha-grad', 'linear-gradient(90deg, rgba(' + c.r + ',' + c.g + ',' + c.b + ',0), ' + colorToCss({ r: c.r, g: c.g, b: c.b, a: 1 }) + ')')
    ui.hueThumb.style.left = (colorPickerState.h / 360 * 100) + '%'
    ui.hueThumb.style.background = hueHex
    ui.alphaThumb.style.left = colorPickerState.a + '%'
    ui.alphaThumb.style.background = solidHex
    ui.hueRange.value = String(Math.round(colorPickerState.h))
    ui.alphaRange.value = String(colorPickerState.a)
    ui.segSolid.classList.toggle('active', colorPickerState.mode === 'solid')
    ui.segGrad.classList.toggle('active', colorPickerState.mode === 'gradient')
    ui.segWrap.style.display = colorPickerState.allowGradient ? '' : 'none'
    ui.gradWrap.style.display = (colorPickerState.allowGradient && colorPickerState.mode === 'gradient') ? '' : 'none'
    ui.angleRange.value = String(colorPickerState.angle)
    ui.angleVal.textContent = Math.round(colorPickerState.angle) + '°'
    ui.root.style.setProperty('--ve-grad-preview', currentGradientCss())
    ui.swapBtn.disabled = colorPickerState.stops.length < 2
    ui.stopLayer.innerHTML = ''
    colorPickerState.stops.forEach(function (st, idx) {
      var btn = el('button', PREFIX + '-cp-stop' + (idx === colorPickerState.activeStop ? ' active' : ''), { type: 'button' })
      btn.style.left = st.position + '%'
      var sc = parseCssColor('#' + st.hex)
      sc.a = (st.a == null ? 100 : st.a) / 100
      btn.style.setProperty('--stop-color', colorToCss(sc))
      btn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        colorPickerState.activeStop = idx
        setActiveFromColor(sc)
        syncColorPopoverUI()
      })
      btn.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return
        e.preventDefault()
        e.stopPropagation()
        colorPickerState.activeStop = idx
        setActiveFromColor(parseCssColor('#' + st.hex))
        colorPickerState.a = st.a
        var move = function (ev) {
          var rect = ui.gradTrack.getBoundingClientRect()
          var p = clampNum(((ev.clientX - rect.left) / rect.width) * 100, 0, 100)
          st.position = p
          syncColorPopoverUI()
          emitColorPicker()
        }
        var up = function () {
          document.removeEventListener('pointermove', move)
          document.removeEventListener('pointerup', up)
        }
        document.addEventListener('pointermove', move)
        document.addEventListener('pointerup', up)
        syncColorPopoverUI()
      })
      ui.stopLayer.appendChild(btn)
    })
    ui.fmtBtn.firstChild.textContent = colorPickerState.format.toUpperCase()
    if (colorPickerState.format === 'hex') {
      ui.hexInput.style.display = ''
      ui.rgbRow.style.display = 'none'
      ui.hexInput.value = solidHex
    } else {
      ui.hexInput.style.display = 'none'
      ui.rgbRow.style.display = 'flex'
      ui.rInput.value = String(c.r)
      ui.gInput.value = String(c.g)
      ui.bInput.value = String(c.b)
    }
  }

  function positionColorPopover() {
    if (!dom.colorPopover || !dom.panel) return
    var panel = dom.panel.getBoundingClientRect()
    var w = Math.min(280, window.innerWidth - 24)
    var gap = 12
    var left = panel.left - w - gap
    if (left < 8) {
      left = Math.min(panel.right + gap, window.innerWidth - w - 8)
    }
    var h = dom.colorPopover.offsetHeight || 420
    var top = panel.top + (panel.height - h) / 2
    top = Math.max(16, Math.min(top, window.innerHeight - h - 16))
    dom.colorPopover.style.left = Math.round(left) + 'px'
    dom.colorPopover.style.top = Math.round(top) + 'px'
    dom.colorPopover.style.width = w + 'px'
  }

  function closeColorPopover() {
    colorPickerState.open = false
    colorPickerState.onChange = null
    colorPickerState.previewEl = null
    if (dom.colorPopover) dom.colorPopover.classList.remove('open')
  }

  function openColorPopover(opts) {
    ensureColorPopover()
    colorPickerState.allowGradient = !!opts.allowGradient
    colorPickerState.onChange = opts.onChange || null
    colorPickerState.previewEl = opts.previewEl || null
    colorPickerState.format = 'hex'
    var initial = opts.initial || { mode: 'solid', value: '#ffffff' }
    if (initial.mode === 'gradient' && colorPickerState.allowGradient) {
      colorPickerState.mode = 'gradient'
      var g = parseLinearGradient(initial.value) || {
        angle: 90,
        stops: [
          { hex: 'FFFFFF', a: 100, position: 0 },
          { hex: '6BC2C1', a: 100, position: 100 }
        ]
      }
      colorPickerState.angle = g.angle
      colorPickerState.stops = g.stops
      colorPickerState.activeStop = 0
      var c0 = parseCssColor('#' + colorPickerState.stops[0].hex)
      c0.a = colorPickerState.stops[0].a / 100
      setActiveFromColor(c0)
    } else {
      colorPickerState.mode = 'solid'
      var c = parseCssColor(initial.value)
      setActiveFromColor(c)
    }
    colorPickerState.open = true
    dom.colorPopover.classList.add('open')
    syncColorPopoverUI()
    positionColorPopover()
  }

  function ensureColorPopover() {
    if (dom.colorPopover) return
    var root = el('div', PREFIX + '-cp')
    var hd = el('div', PREFIX + '-cp-hd')
    hd.appendChild(el('div', PREFIX + '-cp-title', { text: t('颜色属性') }))
    var closeBtn = el('button', PREFIX + '-cp-close', { type: 'button', html: ICON_X, 'aria-label': t('关闭') })
    closeBtn.addEventListener('click', closeColorPopover)
    hd.appendChild(closeBtn)
    var body = el('div', PREFIX + '-cp-body')

    var segWrap = el('div', PREFIX + '-cp-seg')
    var segSolid = el('button', PREFIX + '-cp-seg-btn active', { type: 'button', text: t('实色') })
    var segGrad = el('button', PREFIX + '-cp-seg-btn', { type: 'button', text: t('渐变') })
    segSolid.addEventListener('click', function () {
      colorPickerState.mode = 'solid'
      syncColorPopoverUI()
      emitColorPicker()
    })
    segGrad.addEventListener('click', function () {
      if (!colorPickerState.allowGradient) return
      colorPickerState.mode = 'gradient'
      var cur = getActiveStopColor()
      colorPickerState.stops[0].hex = colorToHex(cur).slice(1).toUpperCase()
      colorPickerState.stops[0].a = Math.round(cur.a * 100)
      colorPickerState.activeStop = 0
      syncColorPopoverUI()
      emitColorPicker()
    })
    segWrap.appendChild(segSolid)
    segWrap.appendChild(segGrad)

    var gradWrap = el('div', null)
    var gradBar = el('div', PREFIX + '-cp-grad-bar')
    var angle = el('div', PREFIX + '-cp-angle')
    var angleRange = el('input', PREFIX + '-cp-angle-range')
    angleRange.type = 'range'
    angleRange.min = '0'
    angleRange.max = '360'
    angleRange.step = '1'
    var angleVal = el('span', PREFIX + '-cp-angle-val', { text: '90°' })
    angleRange.addEventListener('input', function () {
      colorPickerState.angle = parseFloat(angleRange.value) || 0
      syncColorPopoverUI()
      emitColorPicker()
    })
    angleRange.addEventListener('change', function () {
      endHistoryGesture()
      scheduleSavePageDraft()
    })
    angle.appendChild(angleRange)
    angle.appendChild(angleVal)
    var swapBtn = el('button', PREFIX + '-cp-grad-act', { type: 'button', html: ICON_SWAP })
    bindCapsuleTip(swapBtn, t('调转渐变位置'))
    swapBtn.addEventListener('click', function () {
      colorPickerState.stops = colorPickerState.stops.map(function (st) {
        return { hex: st.hex, a: st.a, position: 100 - st.position }
      }).reverse()
      colorPickerState.activeStop = colorPickerState.stops.length - 1 - colorPickerState.activeStop
      syncColorPopoverUI()
      emitColorPicker()
    })
    gradBar.appendChild(angle)
    gradBar.appendChild(swapBtn)
    var strip = el('div', PREFIX + '-cp-strip')
    var gradTrack = el('div', PREFIX + '-cp-track')
    var stopLayer = el('div', PREFIX + '-cp-stops')
    strip.appendChild(gradTrack)
    strip.appendChild(stopLayer)
    strip.addEventListener('click', function (e) {
      if (e.target !== strip && e.target !== gradTrack) return
      var rect = gradTrack.getBoundingClientRect()
      var p = clampNum(((e.clientX - rect.left) / rect.width) * 100, 0, 100)
      var cur = getActiveStopColor()
      colorPickerState.stops.push({
        hex: colorToHex(cur).slice(1).toUpperCase(),
        a: Math.round(cur.a * 100),
        position: p
      })
      colorPickerState.stops.sort(function (a, b) { return a.position - b.position })
      colorPickerState.activeStop = colorPickerState.stops.findIndex(function (st) { return st.position === p })
      if (colorPickerState.activeStop < 0) colorPickerState.activeStop = 0
      syncColorPopoverUI()
      emitColorPicker()
    })
    gradWrap.appendChild(gradBar)
    gradWrap.appendChild(strip)

    var sv = el('div', PREFIX + '-cp-sv')
    var svThumb = el('div', PREFIX + '-cp-sv-thumb')
    sv.appendChild(svThumb)
    function pickSv(ev) {
      var rect = sv.getBoundingClientRect()
      colorPickerState.s = clampNum((ev.clientX - rect.left) / rect.width, 0, 1)
      colorPickerState.v = clampNum(1 - (ev.clientY - rect.top) / rect.height, 0, 1)
      if (colorPickerState.mode === 'gradient') {
        var st = colorPickerState.stops[colorPickerState.activeStop]
        if (st) {
          var rgb = hsvToRgb(colorPickerState.h, colorPickerState.s, colorPickerState.v)
          st.hex = colorToHex(rgb).slice(1).toUpperCase()
          st.a = colorPickerState.a
        }
      }
      syncColorPopoverUI()
      emitColorPicker()
    }
    sv.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return
      e.preventDefault()
      pickSv(e)
      var move = function (ev) { pickSv(ev) }
      var up = function () {
        document.removeEventListener('pointermove', move)
        document.removeEventListener('pointerup', up)
      }
      document.addEventListener('pointermove', move)
      document.addEventListener('pointerup', up)
    })

    var sliders = el('div', PREFIX + '-cp-sliders')
    var eye = el('button', PREFIX + '-cp-eye', { type: 'button', html: ICON_EYEDROPPER })
    bindCapsuleTip(eye, t('屏幕取色'))
    if (typeof window.EyeDropper !== 'function') eye.disabled = true
    eye.addEventListener('click', function () {
      if (typeof window.EyeDropper !== 'function') return
      var dropper = new window.EyeDropper()
      dropper.open().then(function (res) {
        var c = parseCssColor(res.sRGBHex)
        setActiveFromColor(c)
        syncColorPopoverUI()
        emitColorPicker()
      }).catch(function () {})
    })
    var stack = el('div', PREFIX + '-cp-slider-stack')
    function makeSlider(kind) {
      var wrap = el('div', PREFIX + '-cp-slider')
      var track = el('div', PREFIX + '-cp-slider-track ' + kind)
      var thumb = el('div', PREFIX + '-cp-slider-thumb')
      var range = el('input', PREFIX + '-cp-slider-native')
      range.type = 'range'
      range.min = '0'
      range.max = kind === 'hue' ? '360' : '100'
      range.step = '1'
      range.addEventListener('input', function () {
        if (kind === 'hue') {
          colorPickerState.h = parseFloat(range.value) || 0
          if (colorPickerState.mode === 'gradient') {
            var st = colorPickerState.stops[colorPickerState.activeStop]
            if (st) {
              var rgb = hsvToRgb(colorPickerState.h, colorPickerState.s, colorPickerState.v)
              st.hex = colorToHex(rgb).slice(1).toUpperCase()
            }
          }
        } else {
          colorPickerState.a = parseFloat(range.value) || 0
          if (colorPickerState.mode === 'gradient') {
            var st2 = colorPickerState.stops[colorPickerState.activeStop]
            if (st2) st2.a = colorPickerState.a
          }
        }
        syncColorPopoverUI()
        emitColorPicker()
      })
      range.addEventListener('change', function () {
        endHistoryGesture()
        scheduleSavePageDraft()
      })
      wrap.appendChild(track)
      wrap.appendChild(thumb)
      wrap.appendChild(range)
      return { wrap: wrap, thumb: thumb, range: range }
    }
    var hue = makeSlider('hue')
    var alpha = makeSlider('alpha')
    stack.appendChild(hue.wrap)
    stack.appendChild(alpha.wrap)
    sliders.appendChild(eye)
    sliders.appendChild(stack)

    var formatRow = el('div', PREFIX + '-cp-format')
    var fmtBtn = el('button', PREFIX + '-cp-fmt-btn', { type: 'button' })
    fmtBtn.appendChild(document.createTextNode('HEX'))
    fmtBtn.appendChild(el('span', null, { text: '▾' }))
    fmtBtn.addEventListener('click', function () {
      colorPickerState.format = colorPickerState.format === 'hex' ? 'rgb' : 'hex'
      syncColorPopoverUI()
    })
    var hexInput = el('input', PREFIX + '-cp-val')
    hexInput.type = 'text'
    hexInput.addEventListener('change', function () {
      var c = parseCssColor(hexInput.value.trim())
      setActiveFromColor(c)
      syncColorPopoverUI()
      emitColorPicker()
    })
    var rgbRow = el('div', PREFIX + '-cp-vals')
    rgbRow.style.display = 'none'
    function rgbField(label) {
      var inp = el('input', null)
      inp.inputMode = 'numeric'
      rgbRow.appendChild(inp)
      rgbRow.appendChild(el('span', null, { text: label }))
      return inp
    }
    var rInput = rgbField('R')
    var gInput = rgbField('G')
    var bInput = rgbField('B')
    function commitRgb() {
      var c = {
        r: clampNum(parseInt(rInput.value, 10) || 0, 0, 255),
        g: clampNum(parseInt(gInput.value, 10) || 0, 0, 255),
        b: clampNum(parseInt(bInput.value, 10) || 0, 0, 255),
        a: colorPickerState.a / 100
      }
      setActiveFromColor(c)
      syncColorPopoverUI()
      emitColorPicker()
    }
    rInput.addEventListener('change', commitRgb)
    gInput.addEventListener('change', commitRgb)
    bInput.addEventListener('change', commitRgb)
    formatRow.appendChild(fmtBtn)
    formatRow.appendChild(hexInput)
    formatRow.appendChild(rgbRow)

    body.appendChild(segWrap)
    body.appendChild(gradWrap)
    body.appendChild(sv)
    body.appendChild(sliders)
    body.appendChild(formatRow)
    root.appendChild(hd)
    root.appendChild(body)
    dom.root.appendChild(root)
    dom.colorPopover = root
    dom.colorPopoverUI = {
      root: root,
      segWrap: segWrap,
      segSolid: segSolid,
      segGrad: segGrad,
      gradWrap: gradWrap,
      angleRange: angleRange,
      angleVal: angleVal,
      swapBtn: swapBtn,
      gradTrack: gradTrack,
      stopLayer: stopLayer,
      hueThumb: hue.thumb,
      alphaThumb: alpha.thumb,
      hueRange: hue.range,
      alphaRange: alpha.range,
      fmtBtn: fmtBtn,
      hexInput: hexInput,
      rgbRow: rgbRow,
      rInput: rInput,
      gInput: gInput,
      bInput: bInput
    }

    if (!ensureColorPopover._bound) {
      ensureColorPopover._bound = true
      document.addEventListener('pointerdown', function (e) {
        if (!colorPickerState.open) return
        var t = e.target
        if (t && t.closest && (t.closest('.' + PREFIX + '-cp') || t.closest('.' + PREFIX + '-color-swatch') || t.closest('.' + PREFIX + '-color-row'))) return
        closeColorPopover()
      }, true)
      window.addEventListener('resize', function () {
        if (colorPickerState.open) positionColorPopover()
      })
    }
  }

  function setColorSwatch(swatch, hexInput, value, isGradient) {
    if (isGradient) {
      swatch.style.backgroundImage = value
      swatch.style.backgroundColor = 'transparent'
      swatch.style.backgroundSize = ''
      swatch.style.backgroundPosition = ''
      hexInput.value = value
      return
    }
    var css = value || 'transparent'
    if (css === 'transparent') {
      swatch.style.backgroundImage = 'linear-gradient(45deg,#666 25%,transparent 25%),linear-gradient(-45deg,#666 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#666 75%),linear-gradient(-45deg,transparent 75%,#666 75%)'
      swatch.style.backgroundSize = '8px 8px'
      swatch.style.backgroundPosition = '0 0,0 4px,4px -4px,-4px 0'
      swatch.style.backgroundColor = '#999'
    } else {
      swatch.style.backgroundImage = 'none'
      swatch.style.backgroundSize = ''
      swatch.style.backgroundPosition = ''
      swatch.style.backgroundColor = css
    }
    hexInput.value = css
  }

  function extractBackgroundImageUrl(raw) {
    if (!raw || raw === 'none') return ''
    var m = String(raw).match(/url\(\s*(['"]?)([^'")]+)\1\s*\)/i)
    return m ? String(m[2] || '').trim() : ''
  }

  function formatBackgroundImageUrl(url) {
    var v = String(url || '').trim()
    if (!v || v === 'none') return 'none'
    if (/^url\(/i.test(v)) return v
    if (/^data:image\//i.test(v) || /^https?:\/\//i.test(v) || hasPrefix(v, '/') || hasPrefix(v, './') || hasPrefix(v, '../') || v.indexOf(' ') === -1) {
      return 'url("' + v.replace(/\\/g, '/').replace(/"/g, '\\"') + '")'
    }
    return 'url("' + v.replace(/\\/g, '/').replace(/"/g, '\\"') + '")'
  }

  var imageFilePickPending = null

  function pickImageFile(onDataUrl) {
    if (typeof onDataUrl !== 'function') return
    if (!dom.fileInput) return
    imageFilePickPending = onDataUrl
    try { dom.fileInput.value = '' } catch (e) { /* ignore */ }
    if (!dom.fileInput._veBound) {
      dom.fileInput._veBound = true
      dom.fileInput.addEventListener('change', function () {
        var file = dom.fileInput.files && dom.fileInput.files[0]
        var cb = imageFilePickPending
        imageFilePickPending = null
        try { dom.fileInput.value = '' } catch (err) { /* ignore */ }
        if (!cb || !file || String(file.type || '').indexOf('image/') !== 0) return
        // Defer so the file picker fully closes before heavy FileReader work.
        setTimeout(function () {
          var reader = new FileReader()
          reader.onload = function () { cb(String(reader.result || '')) }
          reader.onerror = function () { showToast(t('图片读取失败')) }
          reader.readAsDataURL(file)
        }, 50)
      })
    }
    try {
      dom.fileInput.click()
    } catch (err2) {
      imageFilePickPending = null
    }
  }

  var standaloneCssTexts = Object.create(null) // path -> full source text
  var standaloneCssDirty = Object.create(null) // path -> true
  var standaloneCssHrefs = Object.create(null) // path -> absolute href
  var standaloneDirHandle = null

  function isStandaloneCssSession() {
    return !!window.__veStandaloneCss
  }

  function canUseSiteStyleWriteback() {
    // 目录模式写回 CSS 的基础条件。「同类」开 = 写匹配的类规则（同类一起变）；
    // 关 = 写元素专属规则（仅当前元素变）。两种模式都落 CSS，不再走内联。
    return (isSitePreviewSession() || isStandaloneCssSession()) &&
      state.styleEditMode !== 'hover' &&
      !!(window.PageEditorRuleResolver && window.PageEditorRuleResolver.resolveWriteTarget)
  }

  /** 悬停写回条件：与默认写回同源，但不排除悬停模式（走 :hover 专属规则路径）。 */
  function canUseSiteHoverWriteback() {
    return (isSitePreviewSession() || isStandaloneCssSession()) &&
      !!(window.PageEditorRuleResolver && window.PageEditorRuleResolver.appendElementRule)
  }

  /** 给资源 URL 补缓存参数；已有任意 query 时不重复拼接。 */
  function withCacheBust(src, v) {
    try {
      var url = new URL(src, window.location.href)
      if (!url.search) url.searchParams.set('v', v || '20261124e')
      return url.href
    } catch (e) {
      return src
    }
  }

  function getWorkbenchAssetSrc(fileName) {
    var existing = document.querySelector('script[src*="' + fileName + '"]')
    if (existing && existing.src) return existing.src
    try {
      return new URL('../assets/editor/js/' + fileName, getEditorSrc()).href
    } catch (e) {
      return new URL('assets/editor/js/' + fileName, window.location.href).href
    }
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var found = document.querySelector('script[src="' + src + '"]')
      if (found) {
        resolve(true)
        return
      }
      var s = document.createElement('script')
      s.src = src
      s.setAttribute('data-ve', '1')
      s.onload = function () { resolve(true) }
      s.onerror = function () { reject(new Error('load failed: ' + src)) }
      ;(document.head || document.documentElement).appendChild(s)
    })
  }

  function relPathFromPage(absHref) {
    try {
      var base = new URL('./', location.href)
      var target = new URL(absHref, location.href)
      if (target.origin !== base.origin) return null
      var baseParts = base.pathname.split('/').filter(Boolean)
      var tgtParts = target.pathname.split('/').filter(Boolean)
      var i = 0
      while (i < baseParts.length && i < tgtParts.length && baseParts[i] === tgtParts[i]) i++
      var rel = []
      for (var u = i; u < baseParts.length; u++) rel.push('..')
      for (var j = i; j < tgtParts.length; j++) rel.push(tgtParts[j])
      return rel.join('/') || null
    } catch (e) {
      return null
    }
  }

  function buildStandaloneSourceMap() {
    var map = []
    var seenSheet = []
    var seenPath = Object.create(null)

    function addSheet(sheet) {
      if (!sheet) return
      for (var s = 0; s < seenSheet.length; s++) if (seenSheet[s] === sheet) return
      seenSheet.push(sheet)

      var href = ''
      try { href = sheet.href || '' } catch (eHref) { href = '' }
      if (href) {
        var path = relPathFromPage(href)
        if (path && /\.css$/i.test(path) && !/(?:^|\/)(?:fontawesome|fa-|node_modules)\b/i.test(path) && !seenPath[path]) {
          seenPath[path] = true
          map.push({ path: path, blobUrl: href, imports: [] })
          standaloneCssHrefs[path] = href
        }
      }

      // Follow @import (shared.css is pulled in by css/index.css etc.)
      var rules = null
      try { rules = sheet.cssRules || sheet.rules || null } catch (eRules) { rules = null }
      if (!rules) return
      for (var i = 0; i < rules.length; i++) {
        var rule = rules[i]
        if (!rule) continue
        if (rule.type === 3 || (rule.styleSheet && rule.href != null)) {
          try { addSheet(rule.styleSheet) } catch (eImp) {}
        }
      }
    }

    var sheets = document.styleSheets || []
    for (var i = 0; i < sheets.length; i++) addSheet(sheets[i])
    return map
  }

  // 纯字体样式表（@font-face / 图标字体 / 字体 CDN）不承载页面可编辑的
  // 布局样式，也没有可写回的内容，不计入外链 CSS 判定，避免误拦。
  // 覆盖：fonts.googleapis.com、fontawesome、/fonts/、typekit 等。
  function isFontStylesheetHref(href) {
    return /font|typekit/i.test(href)
  }

  // 页面中外链 CSS 的数量（排除 data:/blob:/javascript: 内联资源，
  // 以及编辑器自身注入的 runtime.css / fonts/index.css，避免误报）。
  function countExternalStyleLinks() {
    var links = document.querySelectorAll('link[rel~="stylesheet"][href]')
    var count = 0
    for (var i = 0; i < links.length; i++) {
      var link = links[i]
      if (link.getAttribute('data-ve') || link.getAttribute('data-ve-fonts')) continue
      var href = link.getAttribute('href') || ''
      if (!href || /^(data:|blob:|javascript:)/i.test(href)) continue
      if (isFontStylesheetHref(href)) continue
      count++
    }
    return count
  }

  // 外链 CSS + 当前方式无法写回 → 弹窗建议改用「选择目录」加载（每会话一次）。
  // 次按钮「工作台」直接打开工作台页（相对 editor.js 源解析，dev/prod 通用）。
  function showCssDirectoryHintDialog() {
    try {
      if (sessionStorage.getItem('__ve-css-dir-tip') === '1') return
      sessionStorage.setItem('__ve-css-dir-tip', '1')
    } catch (eStore) {}
    var workbenchUrl = ''
    try { workbenchUrl = resolveEditorAsset('../editor.html') } catch (eUrl) {}
    if (!workbenchUrl) workbenchUrl = 'https://www.vibepm.net/pageeditor/editor.html'
    confirmDialog({
      heading: t('该页面的样式来自外链 CSS 文件'),
      desc: t('本地文件模式无法把样式修改保存回 CSS 文件，请通过工作台「选择目录」加载页面和修改写回。'),
      tone: 'info',
      okText: t('知道了'),
      cancelText: t('工作台'),
      cancelHref: workbenchUrl
    })
  }

  function tryInitStandaloneSiteCss() {
    if (isSitePreviewSession()) return
    var mapPreview = buildStandaloneSourceMap()
    var externalLinks = countExternalStyleLinks()
    if (!window.isSecureContext || location.protocol === 'file:') {
      if (externalLinks > 0) {
        state._fileCssTipShown = true
        setTimeout(showCssDirectoryHintDialog, 500)
      }
      return
    }
    if (isWorkbenchSession()) {
      // 工作台粘贴/单文件会话不启用独立 CSS 写回（改动保存在会话草稿里），
      // 但页面有外链 CSS 时同样提示「从选择目录加载」（用户在粘贴页改样式
      // 最容易在此踩坑：CSS 修改落不到文件）。
      if (externalLinks > 0) setTimeout(showCssDirectoryHintDialog, 500)
      return
    }
    var map = mapPreview
    if (!map.length) {
      // 安全上下文但同源写回未启用：外链 CSS 全是跨域/不可达文件时同样提示。
      if (externalLinks > 0) setTimeout(showCssDirectoryHintDialog, 500)
      return
    }

    Promise.all([
      loadScriptOnce(withCacheBust(getWorkbenchAssetSrc('rule-resolver.js'))),
      loadScriptOnce(withCacheBust(getWorkbenchAssetSrc('css-text-patch.js'))),
      loadScriptOnce(getWorkbenchAssetSrc('fs-handle-store.js'))
    ]).then(function () {
      var fetches = map.map(function (entry) {
        return fetch(entry.blobUrl, { credentials: 'same-origin' }).then(function (res) {
          if (!res.ok) throw new Error('css fetch ' + entry.path)
          return res.text()
        }).then(function (text) {
          standaloneCssTexts[entry.path] = text
        }).catch(function () {})
      })
      return Promise.all(fetches).then(function () {
        window.__veSiteSourceMap = map
        window.__veStandaloneCss = true
        updateSaveButtonLabel()
        syncSiteStyleTargetHint()
        if (!state._standaloneCssReadyTip) {
          state._standaloneCssReadyTip = true
          showToast(t('已启用同源 CSS 写回；保存时请选择站点根目录'), 2400)
        }
      })
    }).catch(function () {})
  }

  function markLeaveDirty() {
    state._leaveDirty = true
  }

  function clearLeaveDirty() {
    state._leaveDirty = false
  }

  function hasUnsavedLeaveRisk() {
    if (!(isSitePreviewSession() || isStandaloneCssSession())) return false
    if (standaloneDirtyPaths().length) return true
    return !!state._leaveDirty
  }

  function onBeforeUnloadLeaveGuard(e) {
    savePageDraft()
    if (!hasUnsavedLeaveRisk()) return
    try {
      e.preventDefault()
      e.returnValue = t('离开页面前请先保存，未保存的站点修改可能丢失')
    } catch (err) {}
    return e.returnValue
  }

  function patchStandaloneCssSource(resolution, value) {
    var Patch = window.PageEditorCssTextPatch
    if (!Patch || !resolution || !resolution.path) return false
    var path = resolution.path
    var text = standaloneCssTexts[path]
    if (text == null) return false
    var result
    if (resolution.kind === 'append-rule') {
      result = Patch.upsertRule(text, resolution.selector, [{
        property: resolution.property,
        value: value,
        important: !!resolution.important
      }])
    } else if (resolution.kind === 'remove-rule') {
      // 元素专属规则整块移除（含标记注释）。
      result = Patch.removeRule(text, resolution.selector)
    } else if (resolution.kind === 'custom-prop') {
      result = Patch.setCustomProperty(text, resolution.selector || ':root', resolution.property, value, {
        important: !!resolution.important
      })
    } else {
      result = Patch.setDeclaration(text, resolution.selector, resolution.property, value, {
        important: !!resolution.important
      })
    }
    if (!result || !result.changed) return !!result
    standaloneCssTexts[path] = result.css
    standaloneCssDirty[path] = true
    return true
  }

  function standaloneDirtyPaths() {
    return Object.keys(standaloneCssDirty).filter(function (p) { return standaloneCssDirty[p] })
  }

  /**
   * Patch one CSS declaration in site mode (CSSOM + shell source text).
   * Returns true when the edit landed in authored CSS (not inline).
   * opts.quiet — skip toast; opts.skipTargetHint — don't refresh panel hint.
   */
  /** 源码补丁同步打进 iframe 内的样式表源文本镜像（var() 简写重建用）。 */
  function mirrorSiteCssPatch(payload) {
    var Resolver = window.PageEditorRuleResolver
    if (!Resolver || !Resolver.mirrorSheetPatch) return
    try { Resolver.mirrorSheetPatch(window.__veSiteSourceMap || [], payload) } catch (e) {}
  }

  function patchSiteStyleProp(prop, value, opts) {
    opts = opts || {}
    var Resolver = window.PageEditorRuleResolver
    if (!canUseSiteStyleWriteback() || !state.selected || !Resolver) return false

    var empty = value == null || String(value) === ''
    var resolution = Resolver.resolveWriteTarget(state.selected, prop, {
      sourceMap: window.__veSiteSourceMap || []
    })

    // Clearing a property that was never authored: just drop inline.
    if (empty && (!resolution || !resolution.ok || resolution.mode === 'add')) {
      if (Resolver.clearInlineProperty) Resolver.clearInlineProperty(state.selected, prop)
      else setInlineStyle(state.selected, prop, '')
      return false
    }
    if (!resolution || !resolution.ok) return false

    if (Resolver.clearInlineProperty) Resolver.clearInlineProperty(state.selected, prop)
    else setInlineStyle(state.selected, prop, '')
    Resolver.applyToCssom(resolution, empty ? '' : value)

    state._siteStyleTarget = {
      path: resolution.path,
      selector: resolution.selector,
      property: resolution.property,
      kind: resolution.kind,
      mode: resolution.mode || '',
      shared: isSharedSiteCssPath(resolution.path),
      label: resolution.label || (resolution.selector + ' → ' + resolution.path)
    }
    state._siteStyleFallbackReason = ''
    recordSiteCssChange({
      path: resolution.path,
      selector: resolution.selector,
      property: resolution.property,
      value: empty ? '' : String(value),
      kind: resolution.kind,
      // 原值（首次改动前的声明值）：null = 原本无此声明，供重置/清除回滚。
      prev: resolution.authoredValue != null ? String(resolution.authoredValue) : null,
      mode: resolution.mode || '',
      rule: resolution.rule || null,
      important: !!resolution.important,
      label: state._siteStyleTarget.label
    })
    if (!opts.skipTargetHint) syncSiteStyleTargetHint()

    if (isStandaloneCssSession()) {
      patchStandaloneCssSource(resolution, empty ? '' : value)
    } else {
      mirrorSiteCssPatch({
        path: resolution.path,
        selector: resolution.selector,
        property: resolution.property,
        value: empty ? '' : String(value),
        kind: resolution.kind === 'custom-prop' ? 'custom-prop' : 'decl',
        important: !!resolution.important
      })
      postSiteShell('patch-css', {
        path: resolution.path,
        selector: resolution.selector,
        property: resolution.property,
        value: empty ? '' : String(value),
        kind: resolution.kind === 'custom-prop' ? 'custom-prop' : 'decl',
        important: !!resolution.important,
        label: state._siteStyleTarget.label
      })
    }
    markLeaveDirty()

    if (!opts.quiet) {
      if (resolution.kind === 'custom-prop') {
        showToast(t('已写回设计令牌') + ' · ' + resolution.property, 1800)
      } else {
        showToast(t('已写回样式规则') + ' · ' + (resolution.path.split('/').pop() || resolution.path), 1800)
      }
    }
    return true
  }

  function writeStyleProp(node, camelProp, value) {
    if (state.styleEditMode === 'hover') {
      // 站点 CSS 会话：悬停改动写回「元素唯一选择器 + :hover」规则（CSSOM + 源码文本）。
      if (canUseSiteHoverWriteback() && node === state.selected && patchSiteHoverStyleProp(node, camelProp, value, { quiet: true })) {
        markModified(node)
        return
      }
      setHoverStyleProp(node, camelProp, value)
      return
    }
    // Site mode: prefer class/token write-back for the selected element.
    // (Borders / multi-prop fills call writeStyleProp instead of applyStyle.)
    if (canUseSiteStyleWriteback() && node === state.selected) {
      if (patchSiteStyleProp(camelProp, value, { quiet: true, skipTargetHint: false })) {
        markModified(node)
        return
      }
    }
    setInlineStyle(node, camelProp, value)
  }

  /** 清掉元素上悬停属性（ATTR_HOVER_STYLE）里的单个属性，保持其余悬停声明。 */
  function clearHoverStyleProp(node, camelProp) {
    if (!node || !node.getAttribute) return
    var map = parseStyleDecls(node.getAttribute(ATTR_HOVER_STYLE) || '')
    delete map[camelToKebab(camelProp)]
    var text = serializeStyleDecls(map)
    if (text) node.setAttribute(ATTR_HOVER_STYLE, text)
    else {
      node.removeAttribute(ATTR_HOVER_STYLE)
      try { node.removeAttribute(ATTR_HOVER_ID) } catch (e) {}
    }
    syncHoverStylesheet()
  }

  /**
   * 悬停改动写回站点 CSS：生成「元素唯一选择器:hover」规则（CSSOM + 源码文本）。
   * 与默认模式的元素专属规则同一条补丁路径，保存时落盘。
   */
  function patchSiteHoverStyleProp(node, prop, value, opts) {
    opts = opts || {}
    var Resolver = window.PageEditorRuleResolver
    if (!canUseSiteHoverWriteback() || !node || node !== state.selected || !Resolver || !Resolver.appendElementRule) return false
    var empty = value == null || String(value) === ''
    var app = Resolver.appendElementRule(node, prop, empty ? '' : String(value), window.__veSiteSourceMap || [], { pseudo: ':hover' })
    if (!app || !app.ok) {
      if (app && app.reason === 'no-unique-selector') {
        state._siteStyleFallbackReason = t('无法生成元素专属选择器，悬停改动暂存当前元素')
      }
      return false
    }
    // 属性级悬停声明改由 CSS 规则承载：清掉 ATTR_HOVER_STYLE 里的同名声明，避免 !important 覆盖预览。
    clearHoverStyleProp(node, prop)
    if (app.noop) return true
    var label = app.selector + ' → ' + app.path
    state._siteStyleTarget = {
      path: app.path,
      selector: app.selector,
      property: app.property,
      kind: 'decl',
      mode: 'append',
      hover: true,
      shared: isSharedSiteCssPath(app.path),
      label: label
    }
    state._siteStyleFallbackReason = ''
    recordSiteCssChange({
      path: app.path,
      selector: app.selector,
      property: app.property,
      value: empty ? '' : String(value),
      kind: 'decl',
      // 命中既有 :hover 规则时记录原声明值，重置/清除回到原值而非误删。
      prev: app.prev != null && app.prev !== '' ? String(app.prev) : null,
      mode: 'hover-append',
      rule: app.rule || null,
      important: false,
      label: label
    })
    if (!opts.skipTargetHint) syncSiteStyleTargetHint()
    if (isStandaloneCssSession()) {
      patchStandaloneCssSource({
        kind: 'append-rule',
        path: app.path,
        selector: app.selector,
        property: app.property,
        value: empty ? '' : String(value),
        important: false
      }, empty ? '' : String(value))
    } else {
      mirrorSiteCssPatch({
        path: app.path,
        selector: app.selector,
        property: app.property,
        value: empty ? '' : String(value),
        kind: 'append-rule',
        important: false
      })
      postSiteShell('patch-css', {
        path: app.path,
        selector: app.selector,
        property: app.property,
        value: empty ? '' : String(value),
        kind: 'append-rule',
        important: false,
        label: label
      })
    }
    markLeaveDirty()
    if (!opts.quiet) {
      showToast(t('已写回悬停规则') + ' · ' + (app.path.split('/').pop() || app.path), 1800)
    }
    return true
  }

  /**
   * 悬停模式 + 「同类元素」：写共享类规则的 :hover 变体（所有匹配元素一起变）。
   * 返回 true/false 表示已处理；null 表示条件不满足，交回元素专属悬停路径。
   * 优先改既有 :hover 规则的声明（prev 可回滚）；无悬停规则时新建
   * 「基底类选择器 + :hover」。prev=null 的新建规则回滚时整条移除。
   */
  function patchSiteHoverSharedStyleProp(node, prop, value, opts) {
    opts = opts || {}
    var Resolver = window.PageEditorRuleResolver
    if (!canUseSiteHoverWriteback() || !node || node !== state.selected || !Resolver || !Resolver.resolveHoverWriteTarget) return null
    var empty = value == null || String(value) === ''
    var map = window.__veSiteSourceMap || []
    var readOnlyPreview = isSitePreviewSession() && !window.__veSiteWritable

    function emitPatches(kind, path, selector, propKebab, val, important) {
      if (isStandaloneCssSession()) {
        patchStandaloneCssSource({ kind: kind, path: path, selector: selector, property: propKebab, value: val, important: !!important }, val)
      } else {
        mirrorSiteCssPatch({ path: path, selector: selector, property: propKebab, value: val, kind: kind, important: !!important })
        postSiteShell('patch-css', { path: path, selector: selector, property: propKebab, value: val, kind: kind, important: !!important, label: selector + ' → ' + path })
      }
      markLeaveDirty()
    }

    // 情形 A：清值（重置/清除）。
    if (empty) {
      var clearTarget = Resolver.resolveHoverWriteTarget(node, prop, { sourceMap: map })
      if (clearTarget && clearTarget.ok && clearTarget.mode === 'update' && clearTarget.rule) {
        // 仅当声明以 longhand 形式显式存在时才移除——getPropertyValue 会展开
        // 简写（background: transparent 也查得到 background-clip），直接
        // removeProperty 会把作者的简写拆成一串 initial longhand。
        var explicit = false
        try { explicit = String(clearTarget.rule.style.cssText || '').indexOf(clearTarget.property) !== -1 } catch (eC) {}
        if (explicit) {
          try { clearTarget.rule.style.removeProperty(clearTarget.property) } catch (eClr) {}
          emitPatches('decl', clearTarget.path, clearTarget.selector, clearTarget.property, '', clearTarget.important)
        }
        clearHoverStyleProp(node, prop)
        return true
      }
      var hadAttr = getHoverStyleProp(node, prop) != null
      clearHoverStyleProp(node, prop)
      // 无悬停规则声明也无元素级属性：本就没有可清的东西，按已处理返回，
      // 避免落回元素专属路径产出空规则。
      return true
    }

    // 情形 B：既有悬停规则——改声明（mode update）或往规则里加声明（mode add）。
    var target = Resolver.resolveHoverWriteTarget(node, prop, { sourceMap: map })
    if (target && target.ok) {
      if (Resolver.clearInlineProperty) Resolver.clearInlineProperty(node, prop)
      clearHoverStyleProp(node, prop)
      if (Resolver.applyToCssom) {
        Resolver.applyToCssom({ ok: true, rule: target.rule, property: target.property, important: !!target.important }, String(value))
      } else {
        try { target.rule.style.setProperty(target.property, String(value), target.important ? 'important' : '') } catch (eSet) {}
      }
      var labelB = target.selector + ' → ' + target.path
      state._siteStyleTarget = { path: target.path, selector: target.selector, property: target.property, kind: 'decl', mode: 'hover-append', hover: true, shared: true, label: labelB }
      state._siteStyleFallbackReason = ''
      recordSiteCssChange({
        path: target.path, selector: target.selector, property: target.property,
        value: String(value), kind: 'decl',
        prev: target.authoredValue != null && target.authoredValue !== '' ? String(target.authoredValue) : null,
        mode: 'hover-shared', rule: target.rule, important: !!target.important, label: labelB
      })
      if (!opts.skipTargetHint) syncSiteStyleTargetHint()
      emitPatches('decl', target.path, target.selector, target.property, String(value), target.important)
      if (!opts.quiet) {
        showToast(t(readOnlyPreview ? '已写回悬停规则（暂存，保存时需授权写回）' : '已写回悬停规则') + ' · ' + (target.path.split('/').pop() || target.path), 1800)
      }
      updateSelOverlay(); syncStyleChangesVisibility(); syncCtrlClearIcons(); syncOpsChangeButtons()
      return true
    }

    // 情形 C：无悬停规则——新建「基底类选择器 + :hover」共享规则。
    var base = Resolver.pickSharedHoverBase ? Resolver.pickSharedHoverBase(node, map) : ''
    if (!base) return null
    var app = Resolver.appendElementRule(node, prop, String(value), map, { selector: base + ':hover' })
    if (!app || !app.ok) return null
    if (app.noop) return true
    Resolver.clearInlineProperty && Resolver.clearInlineProperty(node, prop)
    clearHoverStyleProp(node, prop)
    var labelC = app.selector + ' → ' + app.path
    state._siteStyleTarget = { path: app.path, selector: app.selector, property: app.property, kind: 'decl', mode: 'append', hover: true, shared: true, label: labelC }
    state._siteStyleFallbackReason = ''
    recordSiteCssChange({
      path: app.path, selector: app.selector, property: app.property,
      value: String(value), kind: 'decl',
      prev: app.prev != null && app.prev !== '' ? String(app.prev) : null,
      mode: 'hover-shared', rule: app.rule || null, important: !!app.important, label: labelC
    })
    if (!opts.skipTargetHint) syncSiteStyleTargetHint()
    emitPatches('append-rule', app.path, app.selector, app.property, String(value), app.important)
    if (!opts.quiet) {
      showToast(t(readOnlyPreview ? '已写回悬停规则（暂存，保存时需授权写回）' : '已写回悬停规则') + ' · ' + (app.path.split('/').pop() || app.path), 1800)
    }
    updateSelOverlay(); syncStyleChangesVisibility(); syncCtrlClearIcons(); syncOpsChangeButtons()
    return true
  }

  function clearBackgroundGradientKeepUrl(node) {
    if (!node) return
    var inline = ''
    if (state.styleEditMode === 'hover') {
      inline = String(getHoverStyleProp(node, 'backgroundImage') || '').trim()
    } else {
      if (!node.style) return
      inline = (node.style.backgroundImage || '').trim()
    }
    if (!inline) return
    var url = extractBackgroundImageUrl(inline)
    if (url) {
      writeStyleProp(node, 'backgroundImage', formatBackgroundImageUrl(url))
      return
    }
    if (/gradient\(/i.test(inline)) writeStyleProp(node, 'backgroundImage', '')
  }

  function isTextGradientEl(node) {
    if (!node) return false
    var clip = ''
    var fill = ''
    var img = ''
    // Prefer authored/inline (incl. hover edits), then computed — stylesheet text
    // gradients (e.g. demo .accent-line) only show up on getComputedStyle.
    if (state.styleEditMode === 'hover') {
      clip = String(
        getHoverStyleProp(node, 'backgroundClip') ||
        getHoverStyleProp(node, 'webkitBackgroundClip') ||
        ''
      ).toLowerCase()
      fill = String(getHoverStyleProp(node, 'webkitTextFillColor') || '').toLowerCase()
      img = String(getHoverStyleProp(node, 'backgroundImage') || '')
    } else if (node.style) {
      clip = String(node.style.backgroundClip || node.style.webkitBackgroundClip || '').toLowerCase()
      fill = String(node.style.webkitTextFillColor || '').toLowerCase()
      img = String(node.style.backgroundImage || '')
    }
    if (clip.indexOf('text') !== -1) return true
    if ((fill === 'transparent' || fill === 'rgba(0, 0, 0, 0)') && /gradient\(/i.test(img)) {
      return true
    }
    try {
      var st = getComputedStyle(node)
      clip = String(st.backgroundClip || st.webkitBackgroundClip || '').toLowerCase()
      if (clip.indexOf('text') !== -1) return true
      fill = String(st.webkitTextFillColor || '').toLowerCase()
      img = String(st.backgroundImage || '')
      if ((fill === 'transparent' || fill === 'rgba(0, 0, 0, 0)') && /gradient\(/i.test(img)) {
        return true
      }
    } catch (e) { /* ignore */ }
    return false
  }

  function clearTextGradientStyles(node) {
    if (!node) return
    writeStyleProp(node, 'webkitBackgroundClip', '')
    writeStyleProp(node, 'backgroundClip', '')
    writeStyleProp(node, 'webkitTextFillColor', '')
  }

  // P6：文字渐变多声明组站点写回。background-image + background-clip(-webkit-)
  // + 透明文字填充 + color 作为一组，逐条走 applyStyle → tryApplySiteStyle——
  // 「同类」开时合并进匹配类规则，「同类」关时合并进仅命中当前元素的规则或落
  // 元素专属规则；全部声明可逆（prev 记录原值，重置/清除走同一补丁路径回滚）。
  // 与作者原有文字渐变冲突时先清组再写，避免半截残留。
  function applySiteTextGradientGroup(gradientValue, controlKey) {
    if (isTextGradientEl(state.selected)) {
      applyStyle('webkitTextFillColor', '', controlKey)
      applyStyle('backgroundClip', '', controlKey)
      applyStyle('webkitBackgroundClip', '', controlKey)
      applyStyle('backgroundImage', '', controlKey)
    }
    applyStyle('backgroundImage', gradientValue, controlKey)
    applyStyle('backgroundColor', 'transparent', controlKey)
    applyStyle('webkitBackgroundClip', 'text', controlKey)
    applyStyle('backgroundClip', 'text', controlKey)
    applyStyle('webkitTextFillColor', 'transparent', controlKey)
    applyStyle('color', 'transparent', controlKey)
  }

  function resolveSolidCss(raw) {
    if (!raw || raw === 'transparent' || raw === 'rgba(0, 0, 0, 0)') return 'transparent'
    if (hasPrefix(String(raw).trim(), '#') || /^rgba?\(/i.test(raw)) return colorToCss(parseCssColor(raw))
    var hex = rgbToHex(raw)
    if (hex === 'transparent') return colorToCss(parseCssColor(raw))
    return hex
  }

  function readFillGradient(node, mode) {
    if (!node) return null
    var textGrad = isTextGradientEl(node)
    if (mode === 'text' && !textGrad) return null
    if (mode === 'fill' && textGrad) return null
    var inlineImg = ''
    if (state.styleEditMode === 'hover') {
      inlineImg = String(getHoverStyleProp(node, 'backgroundImage') || '').trim()
    } else {
      inlineImg = (node.style.backgroundImage || '').trim()
    }
    var g = parseLinearGradient(inlineImg)
    if (g) return g
    if (state.styleEditMode === 'hover') return null
    var computedImg = cs(node, 'backgroundImage')
    if (computedImg && computedImg !== 'none' && /linear-gradient/i.test(computedImg)) {
      return parseLinearGradient(computedImg)
    }
    return null
  }

  function buildColor(wrap, ctrl) {
    var target = state.selected
    var allowGradient = !!ctrl.allowGradient
    var gradientMode = ctrl.gradientMode || (ctrl.prop === 'color' ? 'text' : 'fill')
    var gradient = allowGradient ? readFillGradient(target, gradientMode) : null
    var solidRaw = isBorderBoxProp(ctrl.prop)
      ? readBorderBoxValue(ctrl.prop)
      : readCtrlStyle(target, ctrl.prop)
    if (ctrl.prop === 'backgroundColor' && state.styleEditMode !== 'hover') {
      solidRaw = target.style.backgroundColor || solidRaw
    }
    if (ctrl.prop === 'backgroundColor' && state.styleEditMode === 'hover') {
      var hoverBg = getHoverStyleProp(target, 'backgroundColor')
      if (hoverBg != null) solidRaw = hoverBg
    }
    if (ctrl.prop === 'color' && isTextGradientEl(target) && (!solidRaw || solidRaw === 'transparent' || solidRaw === 'rgba(0, 0, 0, 0)')) {
      solidRaw = '#ffffff'
    }
    var solidCss = resolveSolidCss(solidRaw)

    var row = el('div', PREFIX + '-color-row')
    var swatch = el('button', PREFIX + '-color-swatch', { type: 'button' })
    bindCapsuleTip(swatch, t('颜色属性'))
    var hInput = el('input', PREFIX + '-color-hex')
    hInput.type = 'text'
    row._veSwatch = swatch
    row._veHex = hInput

    if (gradient) {
      setColorSwatch(swatch, hInput, composeLinearGradient(gradient.angle, gradient.stops), true)
    } else {
      setColorSwatch(swatch, hInput, solidCss, false)
    }

    function applyFill(payload) {
      if (!state.selected) return
      var colorKey = getControlKey(ctrl) || ctrl.prop
      // Site default mode: solid fills must go through applyStyle → CSS write-back.
      // (Previously gradientMode=fill always used writeStyleProp → inline only.)
      // 「同类」开的站点会话走 CSS 写回（默认模式写类规则；悬停模式写共享
      // :hover 规则——此前悬停被硬排除，颜色实色分支落到内联/hover 属性路径，
      // 同类开也只对当前元素生效）。
      var siteCss = isSitePreviewSession() && !!state.sharedScopeEnabled
      if (allowGradient && payload.mode === 'gradient') {
        if (siteCss && gradientMode === 'fill') {
          // Solid-adjacent: write gradient image into the matching class rule when possible.
          var selGrad = state.selected
          if (selGrad && !isTextGradientEl(selGrad)) clearBackgroundGradientKeepUrl(selGrad)
          applyStyle('backgroundImage', payload.value, colorKey)
          applyStyle('backgroundColor', 'transparent', colorKey)
        } else if (isSitePreviewSession() && state.styleEditMode !== 'hover' && gradientMode === 'text') {
          // P6：文字渐变多声明组站点写回——先清作者旧渐变组（可逆），再整组写入
          // 匹配类规则 / 元素专属规则，避免半截残留（详见 applySiteTextGradientGroup）。
          applySiteTextGradientGroup(payload.value, colorKey)
        } else {
          withStyleTargets(function (node) {
            if (gradientMode === 'text') {
              writeStyleProp(node, 'backgroundImage', payload.value)
              writeStyleProp(node, 'backgroundColor', 'transparent')
              writeStyleProp(node, 'webkitBackgroundClip', 'text')
              writeStyleProp(node, 'backgroundClip', 'text')
              writeStyleProp(node, 'webkitTextFillColor', 'transparent')
              writeStyleProp(node, 'color', 'transparent')
            } else {
              clearTextGradientStyles(node)
              writeStyleProp(node, 'webkitTextFillColor', '')
              writeStyleProp(node, 'backgroundImage', payload.value)
              writeStyleProp(node, 'backgroundColor', 'transparent')
            }
          }, colorKey)
        }
      } else if (allowGradient && gradientMode === 'text') {
        if (isSitePreviewSession() && gradientMode === 'text') {
          // 站点模式实色文字：整组清掉作者渐变（可逆），color 走 CSS 写回
          // （默认模式写类规则；悬停 + 同类写共享 :hover 规则）。
          if (isTextGradientEl(state.selected)) {
            applyStyle('webkitTextFillColor', '', colorKey)
            applyStyle('backgroundClip', '', colorKey)
            applyStyle('webkitBackgroundClip', '', colorKey)
            applyStyle('backgroundImage', '', colorKey)
          } else {
            applyStyle('webkitTextFillColor', '', colorKey)
            applyStyle('backgroundClip', '', colorKey)
            applyStyle('webkitBackgroundClip', '', colorKey)
          }
          applyStyle('color', payload.value, colorKey)
        } else {
          withStyleTargets(function (node) {
            // Override author text-gradient (stylesheet clip/fill), not only inline leftovers.
            writeStyleProp(node, 'backgroundImage', 'none')
            writeStyleProp(node, 'webkitBackgroundClip', 'border-box')
            writeStyleProp(node, 'backgroundClip', 'border-box')
            writeStyleProp(node, 'webkitTextFillColor', payload.value)
            writeStyleProp(node, 'color', payload.value)
          }, colorKey)
        }
      } else if (allowGradient && gradientMode === 'fill') {
        if (siteCss) {
          var selFill = state.selected
          if (selFill && !isTextGradientEl(selFill)) clearBackgroundGradientKeepUrl(selFill)
          applyStyle('backgroundColor', payload.value, colorKey)
        } else {
          withStyleTargets(function (node) {
            if (!isTextGradientEl(node)) clearBackgroundGradientKeepUrl(node)
            writeStyleProp(node, 'backgroundColor', payload.value)
          }, colorKey)
        }
      } else {
        applyStyle(ctrl.prop, payload.value, colorKey)
      }
      if (state.styleEditMode === 'hover') {
        syncHoverStylesheet()
        updateSelOverlay()
      }
      setColorSwatch(swatch, hInput, payload.value, payload.mode === 'gradient')
    }

    swatch.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      var initial
      if (allowGradient) {
        var g = readFillGradient(state.selected, gradientMode)
        if (g) {
          initial = { mode: 'gradient', value: composeLinearGradient(g.angle, g.stops) }
        } else if (gradientMode === 'fill') {
          initial = { mode: 'solid', value: resolveSolidCss(readCtrlStyle(state.selected, 'backgroundColor') || cs(state.selected, 'backgroundColor')) }
        } else {
          initial = { mode: 'solid', value: resolveSolidCss(readCtrlStyle(state.selected, 'color') || cs(state.selected, 'color')) }
        }
      } else {
        var solidInit = isBorderBoxProp(ctrl.prop)
          ? readBorderBoxValue(ctrl.prop)
          : (readCtrlStyle(state.selected, ctrl.prop) || cs(state.selected, ctrl.prop))
        initial = { mode: 'solid', value: resolveSolidCss(solidInit) }
      }
      openColorPopover({
        allowGradient: allowGradient,
        previewEl: row,
        initial: initial,
        onChange: applyFill
      })
    })

    hInput.addEventListener('change', function () {
      var v = hInput.value.trim()
      if (/linear-gradient\(/i.test(v) && allowGradient) {
        applyFill({ mode: 'gradient', value: v })
        return
      }
      if (/^#[0-9a-fA-F]{3,8}$/.test(v) || v === 'transparent' || /^rgba?\(/i.test(v)) {
        applyFill({ mode: 'solid', value: v === 'transparent' ? 'transparent' : colorToCss(parseCssColor(v)) })
      } else {
        setColorSwatch(swatch, hInput, solidCss, !!gradient)
      }
    })

    row.appendChild(swatch)
    row.appendChild(hInput)
    wrap.appendChild(row)
  }

  function buildBackgroundImage(wrap, ctrl) {
    var target = state.selected
    var raw = ''
    if (state.styleEditMode === 'hover') {
      var hoverImg = getHoverStyleProp(target, 'backgroundImage')
      if (hoverImg != null) raw = hoverImg
    }
    if (!raw) {
      // Prefer authored inline. Keep explicit `none` so clear-button empty state
      // is not overwritten by computed stylesheet urls.
      var inlineImg = (target && target.style && target.style.backgroundImage) || ''
      if (inlineImg === 'none') raw = 'none'
      else if (inlineImg) raw = inlineImg
      else raw = readCtrlStyle(target, 'backgroundImage') || ''
    }
    var url = extractBackgroundImageUrl(raw)

    var row = el('div', PREFIX + '-content-input-row')
    var input = el('input', PREFIX + '-content-input')
    input.type = 'text'
    input.value = url
    input.placeholder = 'https://… / path / data:…'
    input.addEventListener('change', function () {
      var next = input.value.trim()
      if (!next || next === 'none') applyStyle('backgroundImage', 'none')
      else applyStyle('backgroundImage', formatBackgroundImageUrl(next))
      renderPanel({ keepScroll: true })
    })
    row.appendChild(input)

    var replaceBtn = el('button', PREFIX + '-content-input-btn', {
      type: 'button',
      text: t('替换'),
      title: t('替换背景图'),
      'aria-label': t('替换背景图')
    })
    replaceBtn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      pickImageFile(function (dataUrl) {
        var cssUrl = formatBackgroundImageUrl(dataUrl)
        // Prefer applyStyle so site mode can patch the class rule (data: urls included).
        applyStyle('backgroundImage', cssUrl, 'backgroundImage')
        if (state.styleEditMode === 'hover') syncHoverStylesheet()
        showToast(t('背景图已替换'))
        renderPanel({ keepScroll: true })
      })
    })
    row.appendChild(replaceBtn)

    if (url) {
      var clearBtn = el('button', PREFIX + '-content-input-btn', {
        type: 'button',
        text: t('清除'),
        title: t('清除背景图'),
        'aria-label': t('清除背景图')
      })
      clearBtn.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        applyStyle('backgroundImage', 'none')
        renderPanel({ keepScroll: true })
      })
      row.appendChild(clearBtn)
    }

    wrap.appendChild(row)
  }

  function buildPositionGrid(wrap, ctrl) {
    var raw = readCtrlStyle(state.selected, ctrl.prop) || cs(state.selected, ctrl.prop) || 'center center'
    wrap.appendChild(createPositionGrid(raw, function (pos) {
      applyStyle(ctrl.prop, pos)
    }))
  }

  function buildBtnGroup(wrap, ctrl) {
    var val = cs(state.selected, ctrl.prop)
    if (ctrl.prop === 'textAlign') {
      if (val === 'start') val = 'left'
      if (val === 'end') val = 'right'
    }
    var grp = el('div', PREFIX + '-btn-group')
    ctrl.options.forEach(function (opt) {
      var attrs = {
        type: 'button',
        title: opt.label,
        'aria-label': opt.label
      }
      if (opt.icon) attrs.html = opt.icon
      else attrs.text = opt.label
      var btn = el('button', PREFIX + '-bg-item' + (opt.icon ? ' icon' : '') + (opt.value === val ? ' active' : ''), attrs)
      btn.addEventListener('click', function () {
        grp.querySelectorAll('.' + PREFIX + '-bg-item').forEach(function (b) { b.classList.remove('active') })
        btn.classList.add('active')
        applyStyle(ctrl.prop, opt.value)
      })
      grp.appendChild(btn)
    })
    wrap.appendChild(grp)
  }

  function buildBorderSides(wrap) {
    var grp = el('div', PREFIX + '-btn-group ' + PREFIX + '-border-sides')

    function syncActive() {
      var cur = getBorderSides()
      var allOn = countBorderSides(cur) === 4
      each(grp.querySelectorAll('.' + PREFIX + '-bg-item'), function (btn) {
        var key = btn.getAttribute('data-side')
        if (key === 'all') btn.classList.toggle('active', allOn)
        else btn.classList.toggle('active', !!cur[key])
      })
    }

    function makeBtn(sideKey, label, iconHtml) {
      var btn = el('button', PREFIX + '-bg-item icon', {
        type: 'button',
        title: label,
        'aria-label': label,
        html: iconHtml || label
      })
      btn.setAttribute('data-side', sideKey)
      btn.addEventListener('click', function () {
        var cur = getBorderSides()
        if (sideKey === 'all') {
          cur = defaultBorderSides()
        } else {
          cur[sideKey] = !cur[sideKey]
          if (countBorderSides(cur) === 0) {
            showToast(t('请至少选择一条边'))
            return
          }
        }
        if (!setBorderSides(cur)) return
        syncActive()
        if (hasAnyBorderBoxAuthored(state.selected)) {
          applyBorderBoxValues({})
        }
      })
      return btn
    }

    grp.appendChild(makeBtn('all', t('全部边框'), ICON_BORDER_ALL))
    grp.appendChild(makeBtn('top', t('上边框'), ICON_BORDER_TOP))
    grp.appendChild(makeBtn('right', t('右边框'), ICON_BORDER_RIGHT))
    grp.appendChild(makeBtn('bottom', t('下边框'), ICON_BORDER_BOTTOM))
    grp.appendChild(makeBtn('left', t('左边框'), ICON_BORDER_LEFT))
    syncActive()
    wrap.appendChild(grp)
  }

  function stepNumberInput(input, dir) {
    if (!input || input.disabled) return
    var step = parseFloat(input.step)
    if (!step || isNaN(step)) step = 1
    var min = input.min === '' || input.min == null ? -Infinity : parseFloat(input.min)
    var max = input.max === '' || input.max == null ? Infinity : parseFloat(input.max)
    var val = parseFloat(input.value)
    if (isNaN(val)) val = 0
    val = Math.min(max, Math.max(min, val + dir * step))
    if (step % 1 === 0) val = Math.round(val)
    else val = Math.round(val * 1000) / 1000
    input.value = String(val)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }

  function wrapNumberStepper(input) {
    var field = el('div', PREFIX + '-num-field')
    var steppers = el('div', PREFIX + '-num-steppers')
    var up = el('button', PREFIX + '-num-step up', {
      type: 'button',
      'aria-label': '+',
      title: '+',
      html: ICON_STEP_UP
    })
    var down = el('button', PREFIX + '-num-step down', {
      type: 'button',
      'aria-label': '-',
      title: '-',
      html: ICON_STEP_DOWN
    })
    function bindStep(btn, dir) {
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault()
        e.stopPropagation()
        stepNumberInput(input, dir)
        input.focus()
      })
      btn.addEventListener('mousedown', function (e) {
        e.preventDefault()
        e.stopPropagation()
      })
    }
    bindStep(up, 1)
    bindStep(down, -1)
    steppers.appendChild(up)
    steppers.appendChild(down)
    field.appendChild(input)
    field.appendChild(steppers)
    return field
  }

  function buildSpacing(wrap, ctrl) {
    var sides = ['Top', 'Right', 'Bottom', 'Left']
    var labels = LANG === 'zh' ? ['上', '右', '下', '左'] : ['T', 'R', 'B', 'L']
    var grid = el('div', PREFIX + '-sp-grid')
    sides.forEach(function (side, i) {
      var col = el('div')
      col.appendChild(el('div', PREFIX + '-sp-label', { text: labels[i] }))
      var input = el('input', PREFIX + '-sp-input')
      input.type = 'number'; input.min = 0; input.step = '1'
      input.value = Math.round(parseFloat(cs(state.selected, ctrl.prop + side))) || 0
      input.addEventListener('change', function () {
        applyStyle(ctrl.prop + side, (parseInt(input.value) || 0) + 'px', ctrl.prop)
      })
      col.appendChild(wrapNumberStepper(input))
      grid.appendChild(col)
    })
    wrap.appendChild(grid)
  }

  function parseDimValue(raw) {
    var v = String(raw == null ? '' : raw).trim()
    if (!v) return { num: '', unit: '', keyword: true }
    if (/^(auto|none|inherit|initial|unset|max-content|min-content|fit-content)$/i.test(v)) {
      return { num: v, unit: '', keyword: true }
    }
    var m = v.match(/^(-?[\d.]+)([a-z%]*)$/i)
    if (m) {
      return { num: m[1], unit: m[2] || 'px', keyword: false }
    }
    return { num: v, unit: '', keyword: true }
  }

  /** Prefer author/inline size; map unset min/max computed 0/auto/none to clear keywords. */
  function readDimensionRaw(node, prop) {
    if (!node) return ''
    var inline = (node.style && node.style[prop]) ? String(node.style[prop]).trim() : ''
    if (inline) return inline
    var computed = String(cs(node, prop) || '').trim()
    if (prop === 'maxWidth' || prop === 'maxHeight') {
      if (!computed || computed === 'none' || computed === 'auto') return 'none'
      if (computed === '0px' || computed === '0%' || computed === '0') return 'none'
      return computed
    }
    if (prop === 'minWidth' || prop === 'minHeight') {
      // Browsers often resolve initial min-* to 0px; show none so it reads as “未限制”.
      if (!computed || computed === 'auto' || computed === 'none') return 'none'
      if (computed === '0px' || computed === '0%' || computed === '0') return 'none'
      return computed
    }
    if (!computed || computed === 'auto') return 'auto'
    return computed
  }

  function normalizeDimensionWrite(prop, value) {
    var v = String(value == null ? '' : value).trim()
    if (!v) return ''
    // min-* does not accept none in CSS; treat UI “none” as clearing back to initial.
    if ((prop === 'minWidth' || prop === 'minHeight') && /^none$/i.test(v)) return 'auto'
    return v
  }

  function buildDimension(wrap, ctrl) {
    var raw = readDimensionRaw(state.selected, ctrl.prop)
    var parsed = parseDimValue(raw)
    var field = el('div', PREFIX + '-dim-field')
    field.setAttribute('data-ve-dim-prop', ctrl.prop)
    var input = el('input', PREFIX + '-dim-input')
    var unitEl = el('span', PREFIX + '-dim-unit')
    input.type = 'text'
    input.placeholder = (ctrl.prop === 'maxWidth' || ctrl.prop === 'maxHeight' ||
      ctrl.prop === 'minWidth' || ctrl.prop === 'minHeight') ? 'none' : 'auto'
    input.inputMode = parsed.keyword ? 'text' : 'decimal'

    function syncUI(p) {
      input.value = p.num
      unitEl.textContent = p.unit || ''
      field.classList.toggle('keyword', !!(p.keyword || !p.unit))
      input.inputMode = (p.keyword || !p.unit) ? 'text' : 'decimal'
    }

    syncUI(parsed)

    input.addEventListener('change', function () {
      var typed = input.value.trim()
      if (!typed) {
        applyStyle(ctrl.prop, '')
        syncUI(parseDimValue(readDimensionRaw(state.selected, ctrl.prop)))
        return
      }
      var out
      if (/^(auto|none|inherit|initial|unset|max-content|min-content|fit-content)$/i.test(typed)) {
        out = typed
      } else if (/^-?[\d.]+$/.test(typed)) {
        out = typed + (unitEl.textContent || 'px')
      } else if (/^-?[\d.]+[a-z%]+$/i.test(typed)) {
        var p = parseDimValue(typed)
        out = p.num + p.unit
      } else {
        out = typed
      }
      applyStyle(ctrl.prop, normalizeDimensionWrite(ctrl.prop, out))
      syncUI(parseDimValue(readDimensionRaw(state.selected, ctrl.prop)))
    })

    field.appendChild(input)
    field.appendChild(unitEl)
    wrap.appendChild(field)
  }

  function buildShadow(wrap, ctrl) {
    var raw = cs(state.selected, ctrl.prop)
    var s = parseShadow(raw)
    var subs = [
      { key: 'x', label: t('X轴'), min: -50, max: 50 },
      { key: 'y', label: t('Y轴'), min: -50, max: 50 },
      { key: 'blur', label: t('模糊'), min: 0, max: 50 }
    ]
    if (ctrl.hasSpread) subs.push({ key: 'spread', label: t('展开'), min: -20, max: 50 })
    var stack = el('div', PREFIX + '-shadow-stack')

    function apply() { applyStyle(ctrl.prop, composeShadow(s, ctrl.hasSpread)) }

    subs.forEach(function (sc) {
      var row = el('div', PREFIX + '-ctrl-row')
      row.appendChild(el('span', PREFIX + '-shadow-label', { text: sc.label }))
      var slider = el('input', PREFIX + '-slider')
      slider.type = 'range'; slider.min = sc.min; slider.max = sc.max; slider.step = 1; slider.value = s[sc.key]
      var numField = createUnitNumInput(Math.round(s[sc.key]), 'px')
      var num = numField.input
      slider.addEventListener('input', function () {
        s[sc.key] = parseFloat(slider.value)
        numField.setValue(Math.round(s[sc.key]))
        apply()
      })
      num.addEventListener('change', function () {
        var v = parseFloat(num.value)
        if (isNaN(v)) {
          numField.setValue(Math.round(s[sc.key]))
          return
        }
        v = clampNum(v, sc.min, sc.max)
        s[sc.key] = v
        slider.value = v
        numField.setValue(Math.round(v))
        apply()
      })
      row.appendChild(slider); row.appendChild(numField.wrap)
      stack.appendChild(row)
    })

    var colorRow = el('div', PREFIX + '-color-row')
    var swatch = el('button', PREFIX + '-color-swatch', { type: 'button' })
    bindCapsuleTip(swatch, t('颜色属性'))
    var hInput = el('input', PREFIX + '-color-hex')
    hInput.type = 'text'
    colorRow._veSwatch = swatch
    colorRow._veHex = hInput
    setColorSwatch(swatch, hInput, s.color === 'transparent' ? 'transparent' : s.color, false)
    swatch.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      openColorPopover({
        allowGradient: false,
        previewEl: colorRow,
        initial: { mode: 'solid', value: s.color },
        onChange: function (payload) {
          s.color = payload.value
          setColorSwatch(swatch, hInput, payload.value, false)
          apply()
        }
      })
    })
    hInput.addEventListener('change', function () {
      var v = hInput.value.trim()
      if (/^#[0-9a-fA-F]{3,8}$/.test(v) || v === 'transparent' || /^rgba?\(/i.test(v)) {
        s.color = v === 'transparent' ? 'transparent' : colorToCss(parseCssColor(v))
        setColorSwatch(swatch, hInput, s.color, false)
        apply()
      } else {
        setColorSwatch(swatch, hInput, s.color, false)
      }
    })
    colorRow.appendChild(swatch)
    colorRow.appendChild(hInput)
    stack.appendChild(colorRow)
    wrap.appendChild(stack)
  }

  function buildCompoundSlider(wrap, ctrl) {
    var inline = state.selected.style[ctrl.prop] || ''
    var fnVal = parseCSSFn(inline, ctrl.subFn)
    var val = fnVal !== null ? parseFloat(fnVal) : ctrl.defaultVal
    if (isNaN(val)) val = ctrl.defaultVal
    var unit = ctrl.unit || ''

    var row = el('div', PREFIX + '-ctrl-row')
    var slider = el('input', PREFIX + '-slider')
    slider.type = 'range'; slider.min = ctrl.min; slider.max = ctrl.max; slider.step = ctrl.step; slider.value = val
    var numField = createUnitNumInput(round(val), unit)
    var num = numField.input

    function apply(v) {
      var cur = state.selected.style[ctrl.prop] || ''
      var valStr = unit ? v + unit : String(v)
      applyStyle(ctrl.prop, setCSSFn(cur, ctrl.subFn, valStr), ctrl.prop + ':' + ctrl.subFn)
    }
    slider.addEventListener('input', function () {
      var v = parseFloat(slider.value)
      numField.setValue(round(v))
      apply(v)
    })
    num.addEventListener('change', function () {
      var v = parseFloat(num.value)
      if (isNaN(v)) {
        numField.setValue(round(parseFloat(slider.value)))
        return
      }
      v = clampNum(v, ctrl.min, ctrl.max)
      slider.value = v
      numField.setValue(round(v))
      apply(v)
    })
    row.appendChild(slider); row.appendChild(numField.wrap)
    wrap.appendChild(row)
  }

  // ========== Style Application ==========

  function tryApplySiteStyle(prop, value, controlKey) {
    if (!state.selected) return false
    // 悬停模式走 canUseSiteHoverWriteback（canUseSiteStyleWriteback 含悬停排除，
    // 直接用它会让下方悬停分支成为死代码——悬停 CSS 写回实际全部绕道
    // writeStyleProp，悬停 + 同类的共享路径也因此从未触发）。
    var hoverMode = state.styleEditMode === 'hover'
    if (hoverMode) {
      if (!canUseSiteHoverWriteback()) return false
    } else if (!canUseSiteStyleWriteback()) {
      return false
    }
    if (hoverMode) {
      // 「同类元素」开 → 写共享类规则的 :hover 变体（所有匹配元素
      // 悬停一起变）；关 → 写「元素唯一选择器 + :hover」规则。无法生成专属
      // 选择器时返回 false，交回元素级悬停属性路径（setHoverStyleProp）兜底。
      if (state.sharedScopeEnabled) {
        var sharedHover = patchSiteHoverSharedStyleProp(state.selected, prop, value, {})
        if (sharedHover !== null) return sharedHover
      }
      return patchSiteHoverStyleProp(state.selected, prop, value, {})
    }
    // 「同类」关：优先尝试把声明合并进「只命中当前元素」的既有规则；
    // 不满足（规则命中多个元素 / CSS 被多页引用 / 无既有规则）才追加元素专属规则。
    if (!state.sharedScopeEnabled) {
      var merged = tryMergeIntoAuthoredRule(prop, value, controlKey)
      if (merged !== null) return merged
      return applyElementScopedSiteStyle(prop, value, controlKey)
    }
    var Resolver = window.PageEditorRuleResolver
    var resolution = Resolver.resolveWriteTarget(state.selected, prop, {
      sourceMap: window.__veSiteSourceMap || []
    })
    if (!resolution || !resolution.ok) {
      if (resolution && resolution.reason === 'third-party') {
        state._siteStyleFallbackReason = t('第三方样式表只读，不会写回磁盘')
        showToast(t('站点样式：第三方表只读，已改元素内联'), 2200)
      } else if (resolution && (resolution.reason === 'no-authored-rule' || resolution.reason === 'unmapped-stylesheet' || resolution.reason === 'prop-not-in-mvp')) {
        state._siteStyleFallbackReason = t('无法定位原规则时会改元素内联，不假装已写回 CSS')
        if (!state._siteInlineHintAt || Date.now() - state._siteInlineHintAt > 4000) {
          state._siteInlineHintAt = Date.now()
          showToast(t('站点样式：无法定位原规则，已改元素内联'), 2200)
        }
      } else {
        state._siteStyleFallbackReason = t('媒体查询 / 伪元素 / 关键帧中的规则第一版不写盘')
      }
      state._siteStyleTarget = null
      syncSiteStyleTargetHint()
      return false
    }
    state._siteStyleFallbackReason = ''
    return applyResolvedSiteStyle(resolution, prop, value, controlKey, {})
  }

  // 元素专属路径的合并优化：若该属性当前生效的既有规则满足——
  // ① 选择器在页内只命中当前元素（合并不波及兄弟元素）；
  // ② 其 CSS 文件未被其它页面引用（合并不静默改动其它页面）——
  // 则直接把声明合并进那条规则，不再追加新的元素专属规则块。
  // 返回 true/false 表示已处理；null 表示不满足条件，交回元素专属追加路径。
  function tryMergeIntoAuthoredRule(prop, value, controlKey) {
    var Resolver = window.PageEditorRuleResolver
    if (!Resolver || !Resolver.resolveWriteTarget) return null
    state._siteMergeSkip = null
    var resolution
    try {
      resolution = Resolver.resolveWriteTarget(state.selected, prop, { sourceMap: window.__veSiteSourceMap || [] })
    } catch (e) { return null }
    if (!resolution || !resolution.ok || resolution.kind !== 'decl') return null
    var matched = null
    try { matched = document.querySelectorAll(resolution.selector) } catch (e) { return null }
    if (!matched || matched.length !== 1 || matched[0] !== state.selected) return null
    var pages = cssPagesForPath(resolution.path)
    if (pages === null) {
      // 无引用计数（单文件会话）：退回路径启发式判定。
      if (isSharedSiteCssPath(resolution.path)) return null
    } else if (pages > 1) {
      state._siteMergeSkip = { reason: 'multi-page', pages: pages, path: resolution.path }
      return null
    }
    state._siteMergeSkip = null
    return applyResolvedSiteStyle(resolution, prop, value, controlKey, { elementScopedMerge: true })
  }

  function cssPagesForPath(path) {
    var map = window.__veSiteSourceMap || []
    for (var i = 0; i < map.length; i++) {
      if (map[i].path === path) {
        return typeof map[i].pages === 'number' ? map[i].pages : null
      }
    }
    return null
  }

  // 「同类」开与元素专属合并共用的落盘主体：CSSOM 即时生效 + 源码修补 + 状态记录。
  function applyResolvedSiteStyle(resolution, prop, value, controlKey, opts) {
    opts = opts || {}
    var Resolver = window.PageEditorRuleResolver
    var key = controlKey || prop
    // History once; writeStyleProp/patchSiteStyleProp handle CSSOM + source.
    withStyleTargets(function (node) {
      if (node === state.selected) {
        patchSiteStyleProp(prop, value, { quiet: true, skipTargetHint: true })
      } else if (Resolver.clearInlineProperty) {
        // Class write-back already covers siblings; clear leftover inline overrides.
        Resolver.clearInlineProperty(node, prop)
      }
      markModified(node)
      if (key) markControlDirty(node, key)
    }, null)

    state._siteStyleTarget = {
      path: resolution.path,
      selector: resolution.selector,
      property: resolution.property,
      kind: resolution.kind,
      mode: resolution.mode || '',
      shared: isSharedSiteCssPath(resolution.path),
      label: resolution.label || (resolution.selector + ' → ' + resolution.path)
    }
    syncSiteStyleTargetHint()
    // 只读预览（目录未授权）时改动只进内存/草稿、不落盘，提示必须与
    // 「已写回」区分开，避免用户误以为文件已保存。
    var readOnlyPreview = isSitePreviewSession() && !window.__veSiteWritable
    if (opts.elementScopedMerge) {
      showToast(
        t(readOnlyPreview ? '已合并进既有规则（暂存，保存时需授权写回）' : '已合并进既有规则') +
          ' · ' + (resolution.path.split('/').pop() || resolution.path),
        1800
      )
    } else if (resolution.kind === 'custom-prop') {
      showToast(
        t(readOnlyPreview ? '已更新设计令牌（暂存，保存时需授权写回）' : '已写回设计令牌') +
          ' · ' + resolution.property,
        1800
      )
    } else {
      showToast(
        t(readOnlyPreview ? '已更新样式规则（暂存，保存时需授权写回）' : '已写回样式规则') +
          ' · ' + (resolution.path.split('/').pop() || resolution.path),
        1800
      )
    }
    if (state._siteStyleTarget.shared) {
      if (!state._siteSharedTipAt || Date.now() - state._siteSharedTipAt > 5000) {
        state._siteSharedTipAt = Date.now()
        showToast(t('该文件可能被多页共用，保存后其它页也会变'), 2200)
      }
    }
    updateSelOverlay()
    syncStyleChangesVisibility()
    syncCtrlClearIcons()
    syncOpsChangeButtons()
    return true
  }

  // 「同类」关：单元素样式写回 CSS——生成只命中当前元素的精确选择器，
  // upsert 到站点 CSS 文件（CSSOM 即时生效 + 源码落盘），不再使用内联样式。
  // opts.quiet — 回滚复用时不出提示。
  function applyElementScopedSiteStyle(prop, value, controlKey, opts) {
    opts = opts || {}
    var Resolver = window.PageEditorRuleResolver
    var empty = value == null || String(value) === ''
    var app = Resolver.appendElementRule(state.selected, prop, empty ? '' : String(value), window.__veSiteSourceMap || [])
    if (!app || !app.ok) {
      state._siteStyleFallbackReason = app && app.reason === 'no-unique-selector'
        ? t('无法生成元素专属选择器，已改元素内联')
        : t('无法定位站点 CSS 文件，已改元素内联')
      state._siteStyleTarget = null
      syncSiteStyleTargetHint()
      return false
    }

    withStyleTargets(function (node) {
      if (node === state.selected) {
        // 内联会压过 CSS 规则：清掉该属性的内联值（其余内联属性保留）。
        if (Resolver.clearInlineProperty) Resolver.clearInlineProperty(node, prop)
        else setInlineStyle(node, prop, '')
        markModified(node)
      } else if (Resolver.clearInlineProperty) {
        Resolver.clearInlineProperty(node, prop)
      }
    }, controlKey)

    state._siteStyleTarget = {
      path: app.path,
      selector: app.selector,
      property: app.property,
      kind: 'decl',
      mode: 'append',
      shared: isSharedSiteCssPath(app.path),
      label: app.selector + ' → ' + app.path
    }
    state._siteStyleFallbackReason = ''
    recordSiteCssChange({
      path: app.path,
      selector: app.selector,
      property: app.property,
      value: empty ? '' : String(value),
      kind: 'decl',
      // 元素专属规则是新追加的，原值视为「无此声明」。
      prev: null,
      mode: 'append',
      rule: app.rule || null,
      important: false,
      label: state._siteStyleTarget.label
    })
    syncSiteStyleTargetHint()
    if (!opts.quiet) showToast(t('已写回元素专属规则') + ' · ' + (app.path.split('/').pop() || app.path), 1800)
    // 未合并进既有规则的原因透明化：最常见的非显然情形是 CSS 被多页共用。
    if (state._siteMergeSkip && state._siteMergeSkip.reason === 'multi-page' && state._siteMergeSkip.path === app.path) {
      showToast(t('既有规则被多个页面共用，已改写为元素专属规则（仅当前元素）'), 2600)
    }
    state._siteMergeSkip = null
    if (state._siteStyleTarget.shared && (!state._siteSharedTipAt || Date.now() - state._siteSharedTipAt > 5000)) {
      state._siteSharedTipAt = Date.now()
      showToast(t('该文件可能被多页共用，保存后其它页也会变'), 2200)
    }
    updateSelOverlay()
    syncStyleChangesVisibility()
    syncCtrlClearIcons()
    syncOpsChangeButtons()

    var patchValue = empty ? '' : String(value)
    if (isStandaloneCssSession()) {
      patchStandaloneCssSource({ kind: 'append-rule', path: app.path, selector: app.selector, property: app.property, important: false }, patchValue)
    } else {
      mirrorSiteCssPatch({
        path: app.path,
        selector: app.selector,
        property: app.property,
        value: patchValue,
        kind: 'append-rule',
        important: false
      })
      postSiteShell('patch-css', {
        path: app.path,
        selector: app.selector,
        property: app.property,
        value: patchValue,
        kind: 'append-rule',
        important: false,
        label: state._siteStyleTarget.label
      })
    }
    markLeaveDirty()
    return true
  }

  function isSharedSiteCssPath(path) {
    var p = String(path || '')
    return /(?:^|\/)(?:global|chrome|components|shared)\.css$/i.test(p) ||
      /(?:^|\/)assets\/common\/css\//i.test(p)
  }

  function buildSiteBoundaryHintLines() {
    var lines = []
    // 悬停模式：说明悬停改动的落点，避免提示区空着让人不知所云。
    if (state.styleEditMode === 'hover') {
      lines.push(canUseSiteHoverWriteback()
        ? t('悬停模式：样式将写回该元素的 :hover 规则')
        : t('悬停模式：样式暂存当前元素，随页面导出生效'))
    }
    // Unified top tip: scope note only when「同类」is on.
    if (state.sharedScopeEnabled) {
      lines.push(t('已开启同类：写回类规则，匹配元素会一起变'))
    }
    var info = state._siteStyleTarget
    if (info && info.label) {
      lines.push(t('落点') + '：' + info.label)
      if (info.shared || isSharedSiteCssPath(info.path)) {
        lines.push(t('该文件可能被多页共用，保存后其它页也会变'))
      }
    }
    // Contextual only — avoid always-on walls of text.
    if (state._siteStyleFallbackReason) {
      lines.push(state._siteStyleFallbackReason)
    }
    if (isSitePreviewSession() && !window.__veSiteWritable) {
      lines.push(t('当前为只读预览，保存需授权写入文件夹'))
    }
    if (isFileProtocolPage()) {
      lines.push(t('页内编辑：本地文件模式无法写回外联 CSS，请用服务模式打开。'))
    }
    return lines
  }

  function syncSiteStyleTargetHint() {
    if (!dom.panelInner) return
    var host = dom.panelInner.querySelector('[data-ve-site-target]')
    if (!isSitePreviewSession() && !isStandaloneCssSession()) {
      if (host) host.hidden = true
      return
    }
    if (!host) return
    var lines = buildSiteBoundaryHintLines()
    if (!lines.length) {
      host.hidden = true
      return
    }
    host.hidden = false
    host.classList.toggle('is-multiline', lines.length > 1)
    var text = host.querySelector('[data-ve-site-target-text]')
    if (text) text.textContent = lines.join('\n')
  }

  function applyStyle(prop, value, controlKey) {
    if (!state.selected) return
    if (isBorderBoxProp(prop)) {
      var borderOverride = {}
      borderOverride[prop] = value
      applyBorderBoxValues(borderOverride)
      return
    }
    if (tryApplySiteStyle(prop, value, controlKey)) {
      if (prop === 'width' || prop === 'height') refreshSizeDimensionFields()
      return
    }
    var syncedSize = false
    var key = controlKey || prop
    withStyleTargets(function (node) {
      if (state.styleEditMode === 'hover') {
        if (BORDER_BOX_PROPS[prop]) splitHoverBorderShorthand(node, null)
        setHoverStyleProp(node, prop, value)
        if (prop === 'width' || prop === 'height') {
          // Keep hover max/min in sync when the edited size reaches them.
          var maxProp = prop === 'width' ? 'maxWidth' : 'maxHeight'
          var minProp = prop === 'width' ? 'minWidth' : 'minHeight'
          var wantPx = resolveLengthPx(node, prop, value)
          var maxPx = parseFloat(cs(node, maxProp))
          var minInline = String(node.style[minProp] || '').trim()
          var minPx = NaN
          if (minInline && minInline !== 'auto' && minInline !== 'none') {
            minPx = resolveLengthPx(node, minProp, minInline)
            if (isNaN(minPx)) minPx = parseFloat(cs(node, minProp))
          }
          if (!isNaN(wantPx) && !isNaN(maxPx) && wantPx >= maxPx - 0.5) {
            setHoverStyleProp(node, maxProp, value)
            syncedSize = true
          }
          if (!isNaN(wantPx) && !isNaN(minPx) && minPx > 0.5 && wantPx <= minPx + 0.5) {
            setHoverStyleProp(node, minProp, value)
            syncedSize = true
          }
        }
      } else {
        // Keep border width/style/color as separate decls so clears stay independent.
        if (BORDER_BOX_PROPS[prop]) splitBorderShorthandOnNode(node, null)
        setInlineStyle(node, prop, value)
        if (reconcileSizeConstraints(node, prop, value)) syncedSize = true
        markModified(node)
      }
    }, key)
    if (state.styleEditMode === 'hover') {
      syncHoverStylesheet()
      updateSelOverlay()
    }
    // Update linked max/min inputs in place — avoid full panel re-render (causes a visible jump).
    if (syncedSize) refreshSizeDimensionFields()
  }

  function applyAttribute(target, attr, value) {
    if (!target || isVE(target)) return
    pushHistory('attribute')
    if (value !== '') target.setAttribute(attr, value)
    else target.removeAttribute(attr)
    updateSelOverlay()
    showToast(t('属性已更新'))
  }

  function applyTextContent(target, value) {
    if (!target || isVE(target)) return
    ensureOriginalText(target)
    pushHistory('content')
    target.textContent = value
    if (target.getAttribute(ATTR_ORIG_TEXT) === (target.textContent || '')) {
      target.removeAttribute(ATTR_ORIG_TEXT)
    }
    updateSelOverlay()
    syncOpsChangeButtons()
    showToast(t('文字已更新'))
  }

  function copyBlockHTML(block) {
    if (!block) return
    finishTextEdit()
    var clone = block.cloneNode(true)
    cleanEditorArtifacts(clone)
    var html = clone.outerHTML
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(html).then(
        function () { showToast(t('已复制当前元素 HTML')) },
        function () { fallbackCopy(html) }
      )
    } else { fallbackCopy(html) }
  }

  function moveBlock(block, dir) {
    if (!block || isPageRoot(block)) return
    var sibling = movableSibling(block, dir)
    if (!sibling || !block.parentNode) return
    var path = formatCodePathComment(block)
    var label = shortElLabel(block)
    pushHistory('block-move')
    if (dir < 0) block.parentNode.insertBefore(block, sibling)
    else block.parentNode.insertBefore(sibling, block)
    recordAiOp({
      type: dir < 0 ? 'move-up' : 'move-down',
      path: path,
      label: label
    })
    refreshPages()
    selectElement(block)
    updatePagerState()
    showToast(dir < 0 ? t('元素已上移') : t('元素已下移'))
  }

  function deleteBlock(block) {
    if (!block || !block.parentNode || isPageRoot(block)) return
    confirmDialog({
      title: t('警告提示'),
      heading: t('确认删除当前元素？'),
      desc: t('可用撤销恢复删除操作。'),
      tone: 'warn'
    }).then(function (ok) {
      if (!ok) return
      if (!block || !block.parentNode || isPageRoot(block)) return
      var path = formatCodePathComment(block)
      var label = shortElLabel(block)
      var html = cleanSnippetForAi(block)
      pushHistory('block-delete')
      removeNode(block)
      recordAiOp({
        type: 'delete',
        path: path,
        label: label,
        html: html
      })
      refreshPages()
      deselectElement()
      updatePagerState()
      showToast(t('元素已删除'))
    })
  }

  function pushHistory(reason) {
    if (state.restoring) return
    reason = reason || 'change'
    // Continuous style gestures (slider / color drag) share one snapshot.
    if (reason === 'style') {
      if (state._histCoalescing === 'style') return
      state._histCoalescing = 'style'
    } else {
      state._histCoalescing = null
    }
    state.history.push(historySnapshot(reason))
    if (state.history.length > 30) state.history.shift()
    state.future = []
    if (isSitePreviewSession() || isStandaloneCssSession()) markLeaveDirty()
    updateToolbarState()
    scheduleSavePageDraft()
  }

  function endHistoryGesture() {
    state._histCoalescing = null
  }

  function detachEditorChrome() {
    var nodes = []
    var root = document.getElementById(PREFIX + '-root')
    var toggle = document.querySelector('.' + PREFIX + '-toggle')
    var fileInput = document.querySelector('.' + PREFIX + '-file-input')
    if (root && root.parentNode) {
      root.parentNode.removeChild(root)
      nodes.push(root)
    }
    if (toggle && toggle.parentNode) {
      toggle.parentNode.removeChild(toggle)
      nodes.push(toggle)
    }
    if (fileInput && fileInput.parentNode) {
      fileInput.parentNode.removeChild(fileInput)
      nodes.push(fileInput)
      if (dom) dom.fileInput = fileInput
    }
    return nodes
  }

  function attachEditorChrome(nodes) {
    each(nodes || [], function (node) {
      if (node) document.body.appendChild(node)
    })
  }

  function syncRestoredHead(doc) {
    if (!doc || !doc.head || !document.head) return
    each(document.querySelectorAll('head style:not([data-ve])'), removeNode)
    each(doc.querySelectorAll('head style'), function (style) {
      if (style.getAttribute && style.getAttribute('data-ve')) return
      document.head.appendChild(document.importNode(style, true))
    })
    if (doc.title != null) document.title = doc.title
  }

  function restoreHTML(html, opts) {
    opts = opts || {}
    state.restoring = true
    state._histCoalescing = null
    clearAiOps()
    try {
      finishTextEdit({ silent: true })
      closeColorPopover()
      closeAllCustomSelects()
      state.selected = null
      state.hovered = null
      state.textEditing = null
      setSelectedMark(null)
      if (dom.hoverOv) hideOv(dom.hoverOv)
      if (dom.selOv) hideOv(dom.selOv)
      if (dom.breadcrumb) dom.breadcrumb.textContent = ''

      var parser = new DOMParser()
      var doc = parser.parseFromString(html, 'text/html')
      if (!doc || !doc.body) {
        restoreHTMLViaReload(html, opts)
        return
      }

      var chrome = detachEditorChrome()
      document.body.innerHTML = doc.body.innerHTML
      syncRestoredHead(doc)
      attachEditorChrome(chrome)

      refreshPages()
      updateToolbarState()
      updatePagerState()
      onScrollResize()
      if (opts.toast) showToast(opts.toast)
    } catch (err) {
      restoreHTMLViaReload(html, opts)
      return
    } finally {
      state.restoring = false
    }
    restoreSelectionAfterHistory(opts.selection)
  }

  function restoreHTMLViaReload(html, opts) {
    opts = opts || {}
    try {
      sessionStorage.setItem(PREFIX + '-history', JSON.stringify(state.history))
      sessionStorage.setItem(PREFIX + '-future', JSON.stringify(state.future))
      sessionStorage.setItem(PREFIX + '-auto-edit', '1')
      if (state.layoutOpen || opts.selection) sessionStorage.setItem(PREFIX + '-auto-layout', '1')
      if (state.sharedScopeEnabled) sessionStorage.setItem(PREFIX + '-shared-scope', '1')
      if (state.panelTab) sessionStorage.setItem(PREFIX + '-panel-tab', state.panelTab)
      if (opts.selection) sessionStorage.setItem(PREFIX + '-restore-selection', opts.selection)
    } catch (e) {}
    html = withEditorScript(html)
    document.open()
    document.write(html)
    document.close()
  }

  function getEditorSrc() {
    var script = document.querySelector('script[data-ve][src*="editor.js"]') || document.querySelector('script[src*="editor.js"]')
    if (script && script.src) return script.src
    return new URL('editor.js', window.location.href).href
  }

  function getFsHandleStoreSrc() {
    var existing = document.querySelector('script[src*="fs-handle-store.js"]')
    if (existing && existing.src) return existing.src
    try {
      return new URL('../assets/editor/js/fs-handle-store.js', getEditorSrc()).href
    } catch (e) {
      return new URL('assets/editor/js/fs-handle-store.js', window.location.href).href
    }
  }

  function withEditorScript(html) {
    var script =
      '<script src="' + getFsHandleStoreSrc() + '" data-ve="1"><\/script>' +
      '<script src="' + getEditorSrc() + '" data-ve="1"><\/script>'
    if (html.indexOf('</body>') !== -1) return html.replace('</body>', script + '</body>')
    if (html.indexOf('</html>') !== -1) return html.replace('</html>', script + '</html>')
    return html + script
  }

  function supportsSaveFilePicker() {
    return !!(window.isSecureContext && typeof window.showSaveFilePicker === 'function')
  }

  function isFileProtocolPage() {
    try { return String(location.protocol || '') === 'file:' } catch (e) { return false }
  }

  function canShowSaveButton() {
    // Site mode always shows Save; click will request directory write if needed.
    if (isSitePreviewSession()) return true
    if (isStandaloneCssSession()) return !isFileProtocolPage()
    // file:// cannot write back or Save As — hide Save, keep Download only.
    return !isFileProtocolPage() && supportsSaveFilePicker()
  }

  function writeFileInDirectory(dirHandle, relPath, contents, mime) {
    var parts = String(relPath || '').split('/').filter(Boolean)
    if (!parts.length) return Promise.reject(new Error('bad path'))
    var chain = Promise.resolve(dirHandle)
    for (var i = 0; i < parts.length - 1; i++) {
      ;(function (name) {
        chain = chain.then(function (dir) {
          return dir.getDirectoryHandle(name, { create: true })
        })
      })(parts[i])
    }
    var fileName = parts[parts.length - 1]
    return chain.then(function (dir) {
      return dir.getFileHandle(fileName, { create: true })
    }).then(function (fileHandle) {
      return fileHandle.createWritable().then(function (writable) {
        var blob = new Blob([contents], { type: mime || 'text/plain;charset=utf-8' })
        return writable.write(blob).then(function () { return writable.close() })
      })
    })
  }

  function ensureStandaloneDirectory() {
    if (standaloneDirHandle) {
      var opts = { mode: 'readwrite' }
      var query = standaloneDirHandle.queryPermission
        ? standaloneDirHandle.queryPermission(opts)
        : Promise.resolve('granted')
      return Promise.resolve(query).then(function (status) {
        if (status === 'granted') return standaloneDirHandle
        if (!standaloneDirHandle.requestPermission) return null
        return Promise.resolve(standaloneDirHandle.requestPermission(opts)).then(function (next) {
          return next === 'granted' ? standaloneDirHandle : null
        })
      })
    }
    if (!window.showDirectoryPicker) return Promise.resolve(null)
    return window.showDirectoryPicker({ mode: 'readwrite' }).then(function (handle) {
      standaloneDirHandle = handle
      return handle
    }).catch(function (err) {
      if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return null
      throw err
    })
  }

  function saveStandaloneSiteFiles(opts) {
    opts = opts || {}
    finishTextEdit()
    var html = exportHTML({ keepEditorScript: true })
    var dirty = standaloneDirtyPaths()
    if (!standaloneDirHandle && !opts.silentPickerHint) {
      showToast(t('请选择站点根目录以写回外联 CSS'))
    }
    return ensureStandaloneDirectory().then(function (dir) {
      updateSaveButtonLabel()
      if (!dir) {
        showToast(t('已取消写入授权，请再点保存重试'))
        return { ok: false, reason: 'cancelled' }
      }
      var pageName = (location.pathname.split('/').pop() || 'index.html')
      if (!/\.html?$/i.test(pageName)) pageName = 'index.html'
      var chain = writeFileInDirectory(dir, pageName, html, 'text/html;charset=utf-8')
      dirty.forEach(function (path) {
        chain = chain.then(function () {
          return writeFileInDirectory(dir, path, standaloneCssTexts[path] || '', 'text/css;charset=utf-8')
        })
      })
      return chain.then(function () {
        dirty.forEach(function (path) { standaloneCssDirty[path] = false })
        clearLeaveDirty()
        updateSaveButtonLabel()
        if (!opts.silentSuccess) {
          showToast(t('已写回站点 CSS') + (dirty.length ? ' + HTML' : ''), 2200)
        }
        return { ok: true }
      })
    }).catch(function () {
      showToast(t('保存失败，请重试'))
      return { ok: false, reason: 'error' }
    })
  }

  function updateSaveButtonLabel() {
    if (!dom.saveBtn) return
    var showSave = canShowSaveButton()
    dom.saveBtn.hidden = !showSave
    dom.saveBtn.setAttribute('aria-hidden', showSave ? 'false' : 'true')
    if (dom.downloadBtn) {
      if (showSave) dom.downloadBtn.classList.remove(PREFIX + '-tb-primary')
      else dom.downloadBtn.classList.add(PREFIX + '-tb-primary')
    }
    if (!showSave) {
      dom.saveBtn.setAttribute('data-ve-save-mode', 'hidden')
      return
    }
    var mode = getSaveButtonMode()
    var label = mode === 'site'
      ? t('保存并写回站点文件')
      : (mode === 'writeback'
        ? t('保存并写回原文件')
        : (mode === 'auth'
          ? t('保存（需授权后写回）')
          : t('保存到文件…')))
    dom.saveBtn.title = label
    dom.saveBtn.setAttribute('aria-label', label)
    dom.saveBtn.innerHTML = ICON_SAVE
    dom.saveBtn.setAttribute('data-ve-save-mode', mode)
  }

  function getSaveButtonMode() {
    if (isSitePreviewSession()) return window.__veSiteWritable ? 'site' : 'auth'
    if (isStandaloneCssSession() && standaloneDirtyPaths().length) {
      return standaloneDirHandle ? 'site' : 'auth'
    }
    if (!canShowSaveButton()) return 'hidden'
    if (state.fileHandle && state.fileHandleWritable) return 'writeback'
    // Handle remembered but write not granted yet — do not claim "写回".
    if (state.fileHandle) return 'auth'
    return 'picker'
  }

  function ensureSiteWritePermission() {
    if (window.__veSiteWritable) return Promise.resolve(true)
    var handle = window.__veSiteDirHandle
    if (!handle) return Promise.resolve(false)
    var opts = { mode: 'readwrite' }
    var query = handle.queryPermission ? handle.queryPermission(opts) : Promise.resolve('prompt')
    return Promise.resolve(query).then(function (status) {
      if (status === 'granted') {
        window.__veSiteWritable = true
        if (window.__veSiteMeta) window.__veSiteMeta.writable = true
        return true
      }
      if (!handle.requestPermission) return false
      return Promise.resolve(handle.requestPermission(opts)).then(function (next) {
        var ok = next === 'granted'
        window.__veSiteWritable = ok
        if (window.__veSiteMeta) window.__veSiteMeta.writable = ok
        return ok
      })
    }).catch(function () { return false })
  }

  function onSiteHostMessage(ev) {
    var data = ev && ev.data
    if (!data || data.source !== 'pageeditor-site-host') return
    if (data.type === 'site-context') {
      if (data.handle) window.__veSiteDirHandle = data.handle
      window.__veSiteWritable = !!data.writable
      if (window.__veSiteMeta) window.__veSiteMeta.writable = !!data.writable
      updateSaveButtonLabel()
      syncSiteStyleTargetHint()
      // 拖入 / 选择目录共用：壳层回推只读时补一次提示（enterEdit 若已提示则跳过）。
      if (!data.writable && !state._siteReadonlyTipShown) {
        state._siteReadonlyTipShown = true
        showToast(t('当前为只读预览，保存需授权写入文件夹'), 2800)
      }
      return
    }
    if (data.type === 'save-result') {
      if (data.ok) {
        window.__veSiteWritable = true
        if (window.__veSiteMeta) window.__veSiteMeta.writable = true
        updateSaveButtonLabel()
        if (data.reason === 'auth-granted') {
          showToast(t('已获得写回权限，请再点保存写回'))
        } else {
          clearLeaveDirty()
          var n = Array.isArray(data.files) ? data.files.length : 0
          showToast(n > 1 ? (t('已写回站点文件') + '（' + n + '）') : t('已写回站点文件'))
        }
        return
      }
      if (data.reason === 'auth-denied') {
        showToast(t('已取消写入授权，请再点保存重试'))
        updateSaveButtonLabel()
        syncSiteStyleTargetHint()
        return
      }
      showToast(t('保存失败，请重试'))
      return
    }
    if (data.type === 'css-patch-result') {
      if (data.ok && data.changed) {
        state._siteStyleTarget = {
          path: data.path || '',
          selector: data.selector || '',
          property: data.property || '',
          label: data.label || ((data.selector || '') + ' → ' + (data.path || ''))
        }
        syncSiteStyleTargetHint()
      }
      return
    }
    if (data.type === 'navigate-result') {
      if (!data.ok) {
        showToast(t('无法切换：目标页不在当前站点'), 2200)
        refreshSitePageSelect()
      }
    }
  }

  function fsHandleApi() {
    return window.PageEditorFsHandle || null
  }

  function hasStoredFileHandleFlag() {
    try { return sessionStorage.getItem(PREFIX + '-has-file-handle') === '1' } catch (e) { return false }
  }

  function currentSessionId() {
    try { return sessionStorage.getItem(PREFIX + '-session-id') || '' } catch (e) { return '' }
  }

  function stashFileHandleBridge(sessionId, handle) {
    try {
      if (handle && sessionId) {
        // 同会话覆盖时保留 verified 标记（编辑器自己持久化的句柄刚被直接写过，
        // 可写性与 workbench 预验证一致；换会话则不继承）。
        var prev = window.__veFileHandleBridge
        var verified = !!(prev && prev.verified && prev.sessionId === String(sessionId))
        window.__veFileHandleBridge = { sessionId: String(sessionId), handle: handle, verified: verified }
      } else {
        try { delete window.__veFileHandleBridge } catch (e0) { window.__veFileHandleBridge = null }
      }
    } catch (e) {}
  }

  function readFileHandleBridge(sessionId) {
    try {
      var bridge = window.__veFileHandleBridge
      if (!bridge || !bridge.handle) return null
      // Prefer matching session; if flag says a file was linked, still accept the
      // bridge handle (avoids losing overwrite after document.write / id skew).
      if (sessionId && bridge.sessionId && bridge.sessionId !== String(sessionId)) {
        if (!hasStoredFileHandleFlag()) return null
      }
      return bridge.handle
    } catch (e) {
      return null
    }
  }

  function rememberedFileHandleName() {
    try { return sessionStorage.getItem(PREFIX + '-file-handle-name') || '' } catch (e) { return '' }
  }

  function persistLinkedFileHandle(handle) {
    if (!handle) return Promise.resolve()
    var sessionId = currentSessionId() || ('s' + Date.now().toString(36))
    try {
      sessionStorage.setItem(PREFIX + '-session-id', sessionId)
      sessionStorage.setItem(PREFIX + '-has-file-handle', '1')
      if (handle.name) sessionStorage.setItem(PREFIX + '-file-handle-name', handle.name)
    } catch (e) {}
    stashFileHandleBridge(sessionId, handle)
    var api = fsHandleApi()
    if (!api || typeof api.save !== 'function') return Promise.resolve()
    return api.save(sessionId, handle).catch(function () {})
  }

  function bindFileHandle(handle, writable) {
    if (!handle) {
      state.fileHandle = null
      state.fileHandleName = ''
      state.fileHandleWritable = false
      updateSaveButtonLabel()
      return Promise.resolve(null)
    }
    state.fileHandle = handle
    state.fileHandleName = handle.name || ''
    state.fileHandleWritable = !!writable
    updateSaveButtonLabel()
    persistLinkedFileHandle(handle)
    if (!handle.getFile) return Promise.resolve(handle)
    return handle.getFile().then(function (file) {
      if (file && file.name) state.fileHandleName = file.name
      updateSaveButtonLabel()
      return handle
    }).catch(function () { return handle })
  }

  function adoptFileHandle(handle) {
    if (!handle) return bindFileHandle(null, false)
    // On restore, only queryPermission — never requestPermission here (needs a click).
    // Keep the handle even when status is "prompt" or "denied". Clearing it made Save
    // show "未绑定可写回的原文件" and blocked overwrite after the user cancelled auth.
    var opts = { mode: 'readwrite' }
    var query = handle.queryPermission ? handle.queryPermission(opts) : Promise.resolve('granted')
    return Promise.resolve(query).then(function (status) {
      return bindFileHandle(handle, status === 'granted')
    }).catch(function () {
      return bindFileHandle(handle, false)
    })
  }

  function ensureFileHandlePermission(handle) {
    if (!handle) return Promise.resolve(false)
    var opts = { mode: 'readwrite' }
    var query = handle.queryPermission ? handle.queryPermission(opts) : Promise.resolve('granted')
    return Promise.resolve(query).then(function (status) {
      if (status === 'granted') return true
      if (!handle.requestPermission) return false
      return Promise.resolve(handle.requestPermission(opts)).then(function (next) {
        return next === 'granted'
      })
    }).catch(function () { return false })
  }

  // document.write clears JS state but keeps window + sessionStorage. Restore the
  // handle from the window bridge synchronously so Save never races ahead of IDB.
  // When the bridge carries a verified flag (workbench already obtained the
  // readwrite grant inside its own click before document.write), mark writable
  // synchronously too — otherwise the label briefly shows "需授权后写回" and a
  // hovered native tooltip keeps showing the stale text after the async
  // verification flips the mode to "写回".
  function restoreFileHandleSyncFromBridge() {
    var sessionId = currentSessionId()
    var fromWindow = readFileHandleBridge(sessionId)
    if (!fromWindow) return null
    var preVerified = false
    try {
      var bridge = window.__veFileHandleBridge
      preVerified = !!(bridge && bridge.verified && bridge.handle === fromWindow)
    } catch (eVerified) {}
    state.fileHandle = fromWindow
    state.fileHandleName = fromWindow.name || rememberedFileHandleName() || state.fileHandleName || ''
    state.fileHandleWritable = preVerified
    updateSaveButtonLabel()
    return fromWindow
  }

  function restoreFileHandleFromStore() {
    var sessionId = currentSessionId()
    var fromWindow = readFileHandleBridge(sessionId) || state.fileHandle
    if (fromWindow) return adoptFileHandle(fromWindow)

    if (!hasStoredFileHandleFlag()) {
      state.fileHandle = null
      state.fileHandleName = ''
      updateSaveButtonLabel()
      return Promise.resolve(null)
    }
    var api = fsHandleApi()
    if (!api || typeof api.load !== 'function' || !sessionId) {
      updateSaveButtonLabel()
      return Promise.resolve(null)
    }
    return api.load(sessionId).then(function (handle) {
      if (!handle) {
        try { sessionStorage.removeItem(PREFIX + '-has-file-handle') } catch (e2) {}
        state.fileHandle = null
        state.fileHandleName = ''
        updateSaveButtonLabel()
        return null
      }
      stashFileHandleBridge(sessionId, handle)
      return adoptFileHandle(handle).then(function (okHandle) {
        if (!okHandle) {
          try { sessionStorage.removeItem(PREFIX + '-has-file-handle') } catch (e3) {}
        }
        return okHandle
      })
    }).catch(function () {
      state.fileHandle = null
      state.fileHandleName = ''
      updateSaveButtonLabel()
      return null
    })
  }

  function writeHTMLToFileHandle(handle, html) {
    return ensureFileHandlePermission(handle).then(function (ok) {
      if (!ok) {
        var err = new Error('permission denied')
        err.name = 'NotAllowedError'
        return Promise.reject(err)
      }
      return handle.createWritable()
    }).then(function (writable) {
      return writable.write(html).then(function () {
        return writable.close()
      })
    })
  }

  function pickSaveFileHandle(suggestedName) {
    if (!supportsSaveFilePicker()) {
      var err = new Error('save picker unavailable')
      err.name = 'SecurityError'
      return Promise.reject(err)
    }
    var name = String(suggestedName || 'page.html').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    if (!/\.html?$/i.test(name)) name += '.html'
    return window.showSaveFilePicker({
      suggestedName: name,
      types: [{
        description: 'HTML',
        accept: { 'text/html': ['.html', '.htm'] }
      }]
    })
  }

  function undo() {
    if (!state.history.length) {
      showToast(t('没有可撤销的操作'))
      return
    }
    var item = state.history.pop()
    state.future.push(historySnapshot('redo'))
    if (state.future.length > 30) state.future.shift()
    restoreHTML(item.html, { toast: t('已撤销'), selection: item.selection || '' })
    scheduleSavePageDraft()
  }

  function redo() {
    if (!state.future.length) {
      showToast(t('没有可复原的操作'))
      return
    }
    var item = state.future.pop()
    state.history.push(historySnapshot('undo'))
    if (state.history.length > 30) state.history.shift()
    restoreHTML(item.html, { toast: t('已恢复'), selection: item.selection || '' })
    scheduleSavePageDraft()
  }

  function updateToolbarState() {
    if (dom.undoBtn) dom.undoBtn.disabled = state.history.length === 0
    if (dom.redoBtn) dom.redoBtn.disabled = state.future.length === 0
    if (dom.captureBtn) dom.captureBtn.disabled = !state.selected
    if (dom.textBtn) dom.textBtn.classList.toggle(PREFIX + '-is-active', !!(state.textFlow || state.textEditing))
    if (dom.dragBtn) dom.dragBtn.classList.toggle(PREFIX + '-is-active', state.dragMode)
    if (dom.layoutBtn) {
      dom.layoutBtn.classList.toggle(PREFIX + '-is-active', state.layoutOpen)
      dom.layoutBtn.disabled = false
    }
    if (dom.panel) dom.panel.classList.toggle(PREFIX + '-is-visible', !!(state.active && state.layoutOpen))
  }

  function toggleLayoutPanel() {
    if (!state.active) return
    if (state.layoutOpen) {
      state.layoutOpen = false
      closeColorPopover()
      updateToolbarState()
      scheduleSavePageDraft()
      return
    }
    if (!state.selected) {
      showToast(t('请先选中页面中的元素'))
      if (dom.layoutBtn && dom.layoutBtn.blur) dom.layoutBtn.blur()
      return
    }
    state.layoutOpen = true
    updateToolbarState()
    renderPanel()
    scheduleSavePageDraft()
  }

  function togglePanelTab() {
    if (!state.active) return
    if (!state.selected) {
      showToast(t('请先选中页面中的元素'))
      return
    }
    if (!state.layoutOpen) state.layoutOpen = true
    state.panelTab = state.panelTab === 'code' ? 'style' : 'code'
    updateToolbarState()
    renderPanel()
    scheduleSavePageDraft()
  }

  function navigateStructureSibling(dir) {
    if (!state.selected) return
    var nav = getStructureNav()
    var target = dir < 0 ? nav.prev : nav.next
    if (!target) return
    selectElement(target)
  }

  function isTypingTarget(node) {
    if (!node || !node.tagName) return false
    if (node.isContentEditable) return true
    var tag = node.tagName.toLowerCase()
    return tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'option'
  }

  function toggleTextEdit() {
    if (!state.active) return
    state.textFlow = !state.textFlow
    if (state.textFlow && state.dragMode) {
      // Text edit and drag mode are mutually exclusive.
      state.dragMode = false
      if (state.dragging) cancelDrag()
      document.body.removeAttribute('data-ve-drag-mode')
    }
    if (state.textFlow && state.selected && isTextEditable(state.selected)) {
      startTextEdit()
      showToast(t('文字编辑模式已开启'))
      scheduleSavePageDraft()
      return
    }
    if (!state.textFlow && state.textEditing) finishTextEdit({ silent: true })
    updateToolbarState()
    if (dom.textBtn && dom.textBtn.blur) dom.textBtn.blur()
    showToast(state.textFlow ? t('文字编辑模式已开启') : t('文字编辑模式已关闭'))
    scheduleSavePageDraft()
  }

  function toggleDragMode() {
    if (!state.active) return
    state.dragMode = !state.dragMode
    if (state.dragMode) {
      // Mutually exclusive with text editing.
      if (state.textFlow) state.textFlow = false
      if (state.textEditing) finishTextEdit()
      document.body.setAttribute('data-ve-drag-mode', '1')
    } else {
      if (state.dragging) cancelDrag()
      document.body.removeAttribute('data-ve-drag-mode')
    }
    updateToolbarState()
    showToast(state.dragMode ? t('拖拽模式已开启，按住拖动元素可调整排序') : t('拖拽模式已关闭'))
    scheduleSavePageDraft()
  }

  function isTextEditable(target) {
    if (!target || isVE(target)) return false
    var tag = target.tagName ? target.tagName.toLowerCase() : ''
    return ['script', 'style', 'html', 'head', 'body', 'img', 'video', 'audio', 'canvas', 'svg', 'iframe'].indexOf(tag) === -1
  }

  function startTextEdit(target) {
    target = target || state.selected
    if (!isTextEditable(target)) {
      showToast(t('这个元素不适合直接编辑文字'))
      return
    }
    if (state.textEditing === target) {
      state.textFlow = true
      updateToolbarState()
      return
    }
    if (state.textEditing) finishTextEdit()
    // Entering inline text edit should also arm text-edit mode so the toolbar
    // "T" control shows as selected (incl. double-click / second-click paths).
    state.textFlow = true
    if (state.dragMode) {
      state.dragMode = false
      if (state.dragging) cancelDrag()
      document.body.removeAttribute('data-ve-drag-mode')
    }
    state.selected = target
    ensureOriginalText(target)
    pushHistory('text')
    state.textEditing = target
    if (!target.hasAttribute('data-ve-prev-contenteditable')) {
      target.setAttribute('data-ve-prev-contenteditable', target.hasAttribute('contenteditable') ? target.getAttribute('contenteditable') : '__ve_absent')
    }
    target.setAttribute('contenteditable', 'true')
    target.setAttribute('data-ve-editing', '1')
    target.focus()
    placeCaretAtEnd(target)
    hideOv(dom.hoverOv)
    updateSelOverlay()
    updateToolbarState()
    showToast(t('正在编辑文字 · 完成后点页面空白处或按 Esc'))
  }

  function finishTextEdit(opts) {
    var target = state.textEditing
    if (!target) return
    restoreContenteditable(target)
    target.removeAttribute('data-ve-editing')
    target.removeAttribute('data-ve-prev-contenteditable')
    if (target.hasAttribute(ATTR_ORIG_TEXT) && target.getAttribute(ATTR_ORIG_TEXT) === (target.textContent || '')) {
      target.removeAttribute(ATTR_ORIG_TEXT)
    }
    state.textEditing = null
    if (state.selected === target) updateSelOverlay()
    updateToolbarState()
    syncOpsChangeButtons()
    if (!state.restoring && !(opts && opts.silent)) showToast(t('文字已更新'))
  }

  function placeCaretAtEnd(target) {
    if (!target || !window.getSelection || !document.createRange) return
    var range = document.createRange()
    range.selectNodeContents(target)
    range.collapse(false)
    var sel = window.getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
  }

  function restoreContenteditable(node) {
    if (!node || !node.hasAttribute('data-ve-prev-contenteditable')) {
      if (node) node.removeAttribute('contenteditable')
      return
    }
    var prev = node.getAttribute('data-ve-prev-contenteditable')
    if (prev === '__ve_absent') node.removeAttribute('contenteditable')
    else node.setAttribute('contenteditable', prev)
  }

  function shortSitePageTitle(title, path) {
    var file = String(path || '').split('/').pop() || String(path || '')
    var raw = String(title || '').trim()
    if (!raw) return file
    var parts = raw.split(/\s*[—–|｜]\s*/).map(function (part) {
      return String(part || '').trim()
    }).filter(Boolean)
    if (!parts.length) return file
    // "Vibe Design Lite — 轻量静态落地页模板 | VibePM" → prefer the descriptive segment.
    if (parts.length >= 2 && /^(vibe\b|vibepm\b)/i.test(parts[0])) {
      return parts[1]
    }
    var short = parts[0]
    short = short.replace(/\s*[-–—]\s*Vibe Design Lite\s*$/i, '').trim()
    return short || file
  }

  function buildSitePageOptions() {
    var meta = window.__veSiteMeta || {}
    var pages = Array.isArray(meta.pages) ? meta.pages.slice() : []
    var current = meta.current || window.__veSitePage || ''
    if (!pages.length && current) pages = [current]
    return pages.map(function (item) {
      if (typeof item === 'string') {
        var file = item.split('/').pop() || item
        return { value: item, label: file, detail: file }
      }
      var path = item && item.path ? item.path : ''
      var file = (item && item.file) || (path.split('/').pop() || path)
      var title = shortSitePageTitle(item && item.title, path || file)
      return {
        value: path || file,
        label: title,
        detail: file
      }
    }).filter(function (opt) { return !!opt.value })
  }

  function compactSitePageOptions(opts) {
    // Trigger shows filename; dropdown keeps page title as secondary detail.
    return (opts || []).map(function (opt) {
      var file = opt.detail || opt.value
      return {
        value: opt.value,
        label: file || opt.label,
        detail: opt.label && opt.label !== file ? opt.label : ''
      }
    })
  }

  function refreshSitePageSelect(keepValue) {
    if (!dom.sitePageSelect || typeof dom.sitePageSelect._veSetOptions !== 'function') return
    var opts = compactSitePageOptions(buildSitePageOptions())
    var current = keepValue != null
      ? keepValue
      : ((window.__veSiteMeta && window.__veSiteMeta.current) || window.__veSitePage || (opts[0] && opts[0].value) || '')
    dom.sitePageSelect._veSetOptions(opts, current)
  }

  function onSitePageChange(next) {
    if (!isSitePreviewSession()) return
    var current = (window.__veSiteMeta && window.__veSiteMeta.current) || window.__veSitePage || ''
    if (!next || next === current) return
    finishTextEdit({ silent: true })
    var html = ''
    try { html = exportSiteHTML() } catch (e) { html = '' }
    if (!postSiteShell('navigate', { path: next, html: html })) {
      showToast(t('无法联系站点壳，请用顶栏保存或下载'))
      refreshSitePageSelect(current)
      return
    }
    showToast(t('已切换页面，未保存的修改仍在内存中'), 2200)
  }

  function normalizeSitePath(path) {
    var raw = String(path || '').replace(/\\/g, '/').replace(/^\/+/, '')
    var parts = raw.split('/')
    var out = []
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i]
      if (!part || part === '.') continue
      if (part === '..') {
        if (!out.length) return null
        out.pop()
        continue
      }
      out.push(part)
    }
    return out.join('/')
  }

  function resolveSiteHref(href) {
    var current = window.__veSitePage ||
      (document.documentElement && document.documentElement.getAttribute('data-ve-site-page')) ||
      ''
    var raw = String(href || '').trim()
    if (!raw) return null
    if (/^(?:mailto|tel|javascript):/i.test(raw)) return null
    if (/^(?:[a-z]+:)?\/\//i.test(raw) || /^data:/i.test(raw) || /^blob:/i.test(raw)) {
      return { kind: 'external', href: raw }
    }
    var hash = ''
    var hashIdx = raw.indexOf('#')
    if (hashIdx !== -1) {
      hash = raw.slice(hashIdx)
      raw = raw.slice(0, hashIdx)
    }
    var qIdx = raw.indexOf('?')
    if (qIdx !== -1) raw = raw.slice(0, qIdx)
    if (!raw) {
      return { kind: 'hash', path: current, hash: hash }
    }
    if (raw.charAt(0) === '/') raw = raw.replace(/^\/+/, '')
    var baseDir = current.indexOf('/') === -1 ? '' : current.replace(/\/[^/]+$/, '')
    var joined = baseDir ? (baseDir + '/' + raw) : raw
    var path = normalizeSitePath(joined)
    if (!path) return null
    return { kind: 'site', path: path, hash: hash }
  }

  function sitePagePathSet() {
    var set = Object.create(null)
    var meta = window.__veSiteMeta || {}
    var pages = Array.isArray(meta.pages) ? meta.pages : []
    pages.forEach(function (item) {
      var path = typeof item === 'string' ? item : (item && item.path)
      path = normalizeSitePath(path)
      if (path) set[path] = true
    })
    var cur = normalizeSitePath(window.__veSitePage || meta.current || '')
    if (cur) set[cur] = true
    return set
  }

  function onSitePreviewLinkClick(e) {
    if (!isSitePreviewSession()) return
    // 编辑模式下的普通点击是「选中元素」交互：本处理器注册早于 enterEdit 的
    // onClickCapture（同在 document 捕获阶段，按注册顺序先执行），若不在此
    // 放行，编辑中点带链接元素会先走到页面切换逻辑——preventDefault 拦得住
    // 浏览器默认跳转，拦不住这里主动发起的 onSitePageChange。
    // Ctrl/Alt+点击保持「触发原交互」语义，仍走页面切换。
    if (state.active && !e.ctrlKey && !e.altKey) return
    if (e.defaultPrevented) return
    if (e.button != null && e.button !== 0) return
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null
    if (!a) return
    if (a.closest && a.closest('#' + PREFIX + '-root, .' + PREFIX + '-toggle')) return
    var href = a.getAttribute('href')
    if (href == null) return
    var hit = resolveSiteHref(href)
    if (!hit) return
    if (hit.kind === 'hash') return
    if (hit.kind === 'external') {
      e.preventDefault()
      try {
        window.open(a.href || hit.href, '_blank', 'noopener,noreferrer')
        showToast(t('已在新标签打开外部链接'), 1600)
      } catch (err) {
        showToast(t('无法打开链接'), 1600)
      }
      return
    }
    if (hit.kind !== 'site') return
    e.preventDefault()
    if (!/\.html?$/i.test(hit.path)) {
      showToast(t('无法切换：目标页不在当前站点'), 2200)
      return
    }
    var pages = sitePagePathSet()
    if (!pages[hit.path]) {
      showToast(t('无法切换：目标页不在当前站点'), 2200)
      return
    }
    onSitePageChange(hit.path)
  }

  function bindSitePreviewLinkInterception() {
    if (!isSitePreviewSession() || document.documentElement.getAttribute('data-ve-site-links') === '1') return
    document.documentElement.setAttribute('data-ve-site-links', '1')
    document.addEventListener('click', onSitePreviewLinkClick, true)
  }

  function navigateStandaloneAfterLeave(abs) {
    clearLeaveDirty()
    try { location.href = abs } catch (navErr) {}
  }

  function onStandaloneLeaveLinkClick(e) {
    if (!isStandaloneCssSession() || !hasUnsavedLeaveRisk()) return
    // 编辑模式下的普通点击是「选中元素」交互，不触发离开确认（处理器注册
    // 早于 enterEdit 的 onClickCapture，点击会先到这里）。
    if (state.active && !e.ctrlKey && !e.altKey) return
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null
    if (!a || a.hasAttribute('download') || a.getAttribute('target') === '_blank') return
    var href = a.getAttribute('href') || ''
    if (!href || href.charAt(0) === '#' || /^javascript:/i.test(href)) return
    var abs = ''
    try { abs = a.href || '' } catch (err) { return }
    if (!abs || abs.indexOf(location.origin) !== 0) return
    if (!/\.html?(?:[?#]|$)/i.test(abs) && abs.replace(/[?#].*$/, '') === location.href.replace(/[?#].*$/, '')) return
    e.preventDefault()
    var linked = !!standaloneDirHandle
    // Linked folder → write then navigate. Unlinked → confirm leave (save via toolbar first).
    confirmDialog({
      title: t('警告提示'),
      heading: linked ? t('将先写回修改再打开目标页') : t('离开前请先保存未写回的修改'),
      desc: linked
        ? t('已关联站点目录，保存后会打开目标页')
        : t('可先点工具栏保存写回，或放弃修改直接离开'),
      tone: 'warn',
      okText: linked ? t('保存并离开') : t('仍要离开'),
      cancelText: t('取消')
    }).then(function (ok) {
      if (!ok) return
      if (!linked) {
        navigateStandaloneAfterLeave(abs)
        return
      }
      return saveStandaloneSiteFiles({ silentPickerHint: true }).then(function (result) {
        if (result && result.ok) navigateStandaloneAfterLeave(abs)
      })
    })
  }

  function bindStandaloneLeaveGuard() {
    if (!isStandaloneCssSession() || document.documentElement.getAttribute('data-ve-standalone-leave') === '1') return
    document.documentElement.setAttribute('data-ve-standalone-leave', '1')
    document.addEventListener('click', onStandaloneLeaveLinkClick, true)
  }

  function exitSitePreview() {
    if (!isSitePreviewSession()) return
    confirmDialog({
      title: t('警告提示'),
      heading: t('确认返回工作台？'),
      desc: t('未保存的修改将丢失。可用工具栏保存写回当前 HTML。'),
      tone: 'warn'
    }).then(function (ok) {
      if (!ok) return
      try {
        sessionStorage.removeItem(PREFIX + '-site-mode')
        sessionStorage.removeItem(PREFIX + '-auto-edit')
      } catch (e) {}
      postSiteShell('exit')
    })
  }

  function exitWorkbenchSession() {
    if (!isWorkbenchSession() || isSitePreviewSession()) return
    confirmDialog({
      title: t('警告提示'),
      heading: t('确认返回工作台？'),
      desc: t('后续可通过记录列表继续编辑。'),
      tone: 'warn'
    }).then(function (ok) {
      if (!ok) return
      try { upsertWorkbenchSessionFromEditor() } catch (eSave) {}
      markDiscardDraft()
      try {
        sessionStorage.removeItem(PREFIX + '-history')
        sessionStorage.removeItem(PREFIX + '-future')
        sessionStorage.removeItem(PREFIX + '-auto-edit')
        sessionStorage.removeItem(PREFIX + '-auto-layout')
        sessionStorage.removeItem(PREFIX + '-restore-selection')
        sessionStorage.removeItem(PREFIX + '-shared-scope')
        sessionStorage.removeItem(PREFIX + '-panel-tab')
        sessionStorage.removeItem(PREFIX + '-workbench')
        sessionStorage.removeItem(PREFIX + '-session-id')
        sessionStorage.removeItem(PREFIX + '-session-name')
        sessionStorage.removeItem(PREFIX + '-has-file-handle')
        sessionStorage.removeItem(PREFIX + '-file-handle-name')
        sessionStorage.removeItem(PREFIX + '-site-mode')
      } catch (e) {}
      state.fileHandle = null
      state.fileHandleName = ''
      // After document.write (editor.html flow), location.reload() can keep the
      // written document. Force a fresh navigation to the entry URL instead.
      try {
        window.location.replace(window.location.pathname + window.location.search + window.location.hash)
      } catch (err) {
        window.location.reload()
      }
    })
  }

  function reloadSitePreviewPage() {
    confirmDialog({
      title: t('警告提示'),
      heading: t('确认重新载入页面？'),
      desc: t('该操作将放弃未保存的修改。'),
      tone: 'warn'
    }).then(function (ok) {
      if (!ok) return
      // Rebuild current page from SiteStore (do not push iframe DOM as dirty).
      if (!postSiteShell('reload', {})) {
        showToast(t('无法联系站点壳，请用顶栏保存或下载'))
      }
    })
  }

  function stripEmbeddedEditorScripts(html) {
    try {
      return String(html || '')
        .replace(/<script[^>]*data-ve[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<script[^>]*src=["'][^"']*editor\.js[^"']*["'][^>]*>\s*<\/script>/gi, '')
        .replace(/<script[^>]*src=["'][^"']*fs-handle-store\.js[^"']*["'][^>]*>\s*<\/script>/gi, '')
    } catch (e) {
      return String(html || '')
    }
  }

  function reloadSingleFilePage() {
    confirmDialog({
      title: t('警告提示'),
      heading: t('确认重新载入页面？'),
      desc: t('该操作将放弃未保存的修改。'),
      tone: 'warn'
    }).then(function (ok) {
      if (!ok) return
      if (!state.fileHandle) restoreFileHandleSyncFromBridge()
      var handle = state.fileHandle
      if (!handle || typeof handle.getFile !== 'function') {
        showToast(t('未关联原文件，无法重新载入；请返回工作台后重新打开'), 2800)
        return
      }
      markDiscardDraft()
      try {
        sessionStorage.removeItem(PREFIX + '-history')
        sessionStorage.removeItem(PREFIX + '-future')
        sessionStorage.removeItem(PREFIX + '-auto-layout')
        sessionStorage.removeItem(PREFIX + '-restore-selection')
        sessionStorage.removeItem(PREFIX + '-shared-scope')
        sessionStorage.removeItem(PREFIX + '-panel-tab')
        sessionStorage.setItem(PREFIX + '-auto-edit', '1')
      } catch (e) {}
      Promise.resolve(handle.getFile()).then(function (file) {
        return file && file.text ? file.text() : Promise.reject(new Error('no file'))
      }).then(function (text) {
        state.history = []
        state.future = []
        restoreHTMLViaReload(stripEmbeddedEditorScripts(text), {})
      }).catch(function () {
        showToast(t('重新载入失败，请检查文件权限'))
      })
    })
  }

  function reloadPage() {
    if (isSitePreviewSession()) {
      reloadSitePreviewPage()
      return
    }
    if (isWorkbenchSession()) {
      reloadSingleFilePage()
      return
    }
    confirmDialog({
      title: t('警告提示'),
      heading: t('确认重新载入页面？'),
      desc: t('该操作将放弃未保存的修改。'),
      tone: 'warn'
    }).then(function (ok) {
      if (!ok) return
      markDiscardDraft()
      try {
        sessionStorage.removeItem(PREFIX + '-history')
        sessionStorage.removeItem(PREFIX + '-future')
        sessionStorage.removeItem(PREFIX + '-auto-edit')
        sessionStorage.removeItem(PREFIX + '-auto-layout')
        sessionStorage.removeItem(PREFIX + '-restore-selection')
        sessionStorage.removeItem(PREFIX + '-shared-scope')
        sessionStorage.removeItem(PREFIX + '-panel-tab')
        sessionStorage.removeItem(PREFIX + '-workbench')
        sessionStorage.removeItem(PREFIX + '-session-id')
        sessionStorage.removeItem(PREFIX + '-session-name')
        sessionStorage.removeItem(PREFIX + '-has-file-handle')
        sessionStorage.removeItem(PREFIX + '-file-handle-name')
        sessionStorage.removeItem(PREFIX + '-site-mode')
      } catch (e) {}
      state.fileHandle = null
      state.fileHandleName = ''
      try {
        window.location.replace(window.location.pathname + window.location.search + window.location.hash)
      } catch (err) {
        window.location.reload()
      }
    })
  }

  // ========== Page Navigation ==========

  function isVisiblePageCandidate(el) {
    if (!el || isVE(el)) return false
    var r = el.getBoundingClientRect()
    var style = getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    return r.width >= window.innerWidth * 0.45 && r.height >= window.innerHeight * 0.45
  }

  function isExplicitPageNode(el) {
    if (!el || isVE(el)) return false
    var tag = el.tagName ? el.tagName.toLowerCase() : ''
    var id = (el.id || '').toLowerCase()
    var cls = typeof el.className === 'string' ? el.className.toLowerCase() : ''
    var role = (el.getAttribute && (el.getAttribute('role') || '').toLowerCase()) || ''
    var aria = (el.getAttribute && (el.getAttribute('aria-label') || '').toLowerCase()) || ''
    return el.hasAttribute && (
      el.hasAttribute('data-page') ||
      el.hasAttribute('data-page-number') ||
      el.hasAttribute('data-page-no') ||
      el.hasAttribute('data-slide') ||
      el.hasAttribute('data-slide-index') ||
      el.hasAttribute('data-slide-number') ||
      /\b(page|slide|ppt|deck-page|presentation-page)\b/.test(cls) ||
      /(^|[-_])(page|slide|ppt)([-_]|$|\d)/.test(cls) ||
      /(^|[-_])(page|slide|ppt)([-_]|$|\d)/.test(id) ||
      tag === 'section' ||
      role === 'document' ||
      role === 'group' && /page|slide|页|幻灯片/.test(aria)
    )
  }

  function isScrollableCandidate(el) {
    if (!el || isVE(el) || el === document.body || el === document.documentElement) return false
    var r = el.getBoundingClientRect()
    if (r.width < 180 || r.height < 180) return false
    var style = getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    var overflowY = style.overflowY
    var overflowX = style.overflowX
    var canScrollY = el.scrollHeight > el.clientHeight + 40 && overflowY !== 'hidden'
    var canScrollX = el.scrollWidth > el.clientWidth + 40 && overflowX !== 'hidden'
    return canScrollY || canScrollX
  }

  function findScrollTarget() {
    var best = null
    var bestArea = 0
    var nodes = document.querySelectorAll('body *')
    each(nodes, function (node) {
      if (!isScrollableCandidate(node)) return
      var r = node.getBoundingClientRect()
      var area = r.width * r.height
      if (area > bestArea) {
        best = node
        bestArea = area
      }
    })
    return best
  }

  function uniqueByPosition(items) {
    var out = []
    items.sort(function (a, b) { return (a.y || 0) - (b.y || 0) || a.x - b.x })
    items.forEach(function (item) {
      var prev = out[out.length - 1]
      if (!prev || Math.abs(prev.x - item.x) > 80 || Math.abs((prev.y || 0) - (item.y || 0)) > 80) out.push(item)
    })
    return out
  }

  function pagePos(node) {
    var r = node.getBoundingClientRect()
    var scroller = closestScroller(node)
    var sr = scroller ? scroller.getBoundingClientRect() : null
    return {
      node: node,
      scroller: scroller,
      x: scroller ? r.left - sr.left + scroller.scrollLeft : r.left + window.pageXOffset,
      y: scroller ? r.top - sr.top + scroller.scrollTop : r.top + window.pageYOffset,
      explicitIndex: parsePageIndex(node)
    }
  }

  function parsePageIndex(node) {
    var raw = node.getAttribute('data-i') || node.getAttribute('data-index') ||
      node.getAttribute('data-page') || node.getAttribute('data-page-number') ||
      node.getAttribute('data-slide') || node.getAttribute('data-slide-index') ||
      node.getAttribute('data-slide-number')
    var n = parseInt(raw, 10)
    return isNaN(n) ? null : n
  }

  function markStackedPages(pages) {
    if (pages.length < 2) return pages
    var first = pages[0]
    var visuallyStacked = pages.every(function (page) {
      return Math.abs(page.x - first.x) < 8 && Math.abs((page.y || 0) - (first.y || 0)) < 8
    })
    var firstNode = first.node
    var firstStyle = firstNode && getComputedStyle(firstNode)
    var layoutStacked = firstNode && /^(absolute|fixed)$/.test(firstStyle.position) && pages.every(function (page) {
      var node = page.node
      if (!node || node.parentElement !== firstNode.parentElement) return false
      var style = getComputedStyle(node)
      return /^(absolute|fixed)$/.test(style.position) &&
        node.offsetParent === firstNode.offsetParent &&
        Math.abs(node.offsetLeft - firstNode.offsetLeft) < 8 &&
        Math.abs(node.offsetTop - firstNode.offsetTop) < 8
    })
    if (visuallyStacked || layoutStacked) pages.forEach(function (page) { page.stacked = true })
    return pages
  }

  function setPageMode(mode, pages) {
    state.pageMode = mode
    pages.forEach(function (page) { page.mode = mode })
    return pages
  }

  function closestScroller(node) {
    var cur = node.parentElement
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (isScrollableCandidate(cur)) return cur
      cur = cur.parentElement
    }
    return null
  }

  function collectExplicitPageNodes() {
    var selectors = [
      '[data-page]', '[data-page-number]', '[data-page-no]',
      '[data-slide]', '[data-slide-index]', '[data-slide-number]',
      '[id*="page"]', '[id*="Page"]', '[id*="slide"]', '[id*="Slide"]', '[id*="ppt"]',
      '[class*="page"]', '[class*="Page"]', '[class*="slide"]', '[class*="Slide"]', '[class*="ppt"]',
      'section'
    ].join(',')

    var nodes = Array.prototype.slice.call(document.querySelectorAll(selectors))
      .filter(function (node) { return isExplicitPageNode(node) && isVisiblePageCandidate(node) })

    return nodes.filter(function (node) {
      return !nodes.some(function (other) { return other !== node && node.contains(other) && isVisiblePageCandidate(other) })
    })
  }

  function sortPages(pages) {
    pages.sort(function (a, b) {
      if (a.explicitIndex !== null && b.explicitIndex !== null) return a.explicitIndex - b.explicitIndex
      return (a.y || 0) - (b.y || 0) || a.x - b.x
    })
    return pages
  }

  function detectSlidePages() {
    var pages = markStackedPages(sortPages(collectExplicitPageNodes().map(pagePos)))
    if (pages.length > 1 && pages.every(function (page) { return page.stacked })) return setPageMode('slide', pages)
    return []
  }

  function detectExplicitPages() {
    var pages = sortPages(collectExplicitPageNodes().map(pagePos))
    if (pages.length > 1) return setPageMode('element', pages)
    return pages
  }

  function hasActivePageState(node) {
    if (!node || !node.classList) return false
    return node.classList.contains('active') ||
      node.classList.contains('current') ||
      node.classList.contains('is-active')
  }

  function shouldPreferRuntimePages(runtimePages) {
    var explicitNodes = collectExplicitPageNodes()
    if (!explicitNodes.length) return true
    if (runtimePages.length > explicitNodes.length) return true
    return explicitNodes.some(hasActivePageState)
  }

  function detectActiveRuntimePages() {
    var explicitNodes = collectExplicitPageNodes()
    if (explicitNodes.length < 2 || !explicitNodes.some(hasActivePageState)) return []
    return setPageMode('runtime', sortPages(explicitNodes.map(pagePos)))
  }

  function sizeKey(item) {
    var w = Math.round(item.rect.width / 40) * 40
    var h = Math.round(item.rect.height / 40) * 40
    return w + 'x' + h
  }

  function collectRepeatedCandidates(rootNode, viewportWidth, viewportHeight) {
    var nodes = Array.prototype.slice.call(rootNode.querySelectorAll ? rootNode.querySelectorAll('*') : [])
    return nodes.filter(function (node) {
      if (isVE(node)) return false
      var r = node.getBoundingClientRect()
      var style = getComputedStyle(node)
      if (style.display === 'none' || style.visibility === 'hidden') return false
      if (r.width < Math.max(140, viewportWidth * 0.22)) return false
      if (r.height < Math.max(100, viewportHeight * 0.12)) return false
      if (r.width * r.height < viewportWidth * viewportHeight * 0.08) return false
      return true
    }).map(function (node) {
      var r = node.getBoundingClientRect()
      return { node: node, rect: r, key: null }
    })
  }

  function removeAncestorCandidates(items) {
    return items.filter(function (item) {
      return !items.some(function (other) {
        return other !== item && item.node.contains(other.node) &&
          other.rect.width >= item.rect.width * 0.55 &&
          other.rect.height >= item.rect.height * 0.55
      })
    })
  }

  function detectRepeatedPages() {
    // Skip repeated-block heuristics for document/article pages (MarkPane etc.)
    // — similar paragraphs/lists create false multi-page matches.
    if (document.querySelector('.markdown-body, article.markdown-body, .page > article')) {
      return []
    }
    var scrollTarget = findScrollTarget()
    var contexts = []
    if (scrollTarget) contexts.push(scrollTarget)
    contexts.push(document.body)

    var best = []
    contexts.forEach(function (ctx) {
      var viewportWidth = ctx === document.body ? window.innerWidth : ctx.clientWidth
      var viewportHeight = ctx === document.body ? window.innerHeight : ctx.clientHeight
      var candidates = removeAncestorCandidates(collectRepeatedCandidates(ctx, viewportWidth, viewportHeight))
      var groups = {}
      candidates.forEach(function (item) {
        var key = sizeKey(item)
        if (!groups[key]) groups[key] = []
        groups[key].push(item)
      })
      Object.keys(groups).forEach(function (key) {
        var group = groups[key]
        if (group.length < 3) return
        // Prefer near-viewport "screens", not small repeated cards/rows
        var screenLike = group.filter(function (item) {
          return item.rect.height >= viewportHeight * 0.4 && item.rect.width >= viewportWidth * 0.35
        })
        if (screenLike.length < 2) return
        screenLike.sort(function (a, b) {
          return a.rect.top - b.rect.top || a.rect.left - b.rect.left
        })
        if (screenLike.length > best.length) best = screenLike
      })
    })

    if (best.length < 2) return []
    return setPageMode('element', uniqueByPosition(best.map(function (item) { return pagePos(item.node) })))
  }

  function parsePageCounterText(text) {
    var raw = String(text || '').trim()
    if (!raw || raw.length > 40) return null
    // Reject token lists / scores like "4 / 8 / 12" or multiple ratios in one string
    var matches = raw.match(/\d+\s*[\/／]\s*\d+/g)
    if (!matches || matches.length !== 1) return null
    var m = matches[0].match(/(\d+)\s*[\/／]\s*(\d+)/)
    if (!m) return null
    var current = parseInt(m[1], 10)
    var total = parseInt(m[2], 10)
    if (!current || !total || total < 2 || current > total || total > 80) return null
    // Counter text should be mostly the page indicator, not prose ("总分：91/100")
    var rest = raw.replace(matches[0], '').replace(/[\s页Ppage第共ofOF·•\-_|:：]/gi, '')
    if (rest.length > 4) return null
    return { current: current, total: total }
  }

  function readRuntimeCounterNode(node, allowGeneric) {
    if (!node || isVE(node)) return null
    // Never treat markdown/document prose as a runtime page counter
    if (node.closest && node.closest('.markdown-body, article.markdown-body, .page > article')) return null
    var text = (node.textContent || '').trim()
    if (!text || text.length > 40) return null
    var parsed = parsePageCounterText(text)
    if (!parsed) return null
    var style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return null
    var rect = node.getBoundingClientRect()
    if (rect.width < 6 || rect.height < 6) return null
    if (!allowGeneric) return { node: node, parsed: parsed }

    var idClass = ((node.id || '') + ' ' + (typeof node.className === 'string' ? node.className : '')).toLowerCase()
    var aria = ((node.getAttribute && (node.getAttribute('aria-label') || '')) || '').toLowerCase()
    var nearEdge = rect.top < 120 || rect.left < 160 || window.innerWidth - rect.right < 180 || window.innerHeight - rect.bottom < 140
    var compact = !node.children || node.children.length <= 2
    if (/page|pager|pageno|slide|counter|num|no|页|幻灯片/.test(idClass + ' ' + aria)) return { node: node, parsed: parsed }
    if (/^(fixed|sticky|absolute)$/.test(style.position)) return { node: node, parsed: parsed }
    if (compact && nearEdge) return { node: node, parsed: parsed }
    return null
  }

  function findRuntimeCounter(nodes, allowGeneric) {
    for (var i = 0; i < nodes.length; i++) {
      var found = readRuntimeCounterNode(nodes[i], allowGeneric)
      if (found) return found
    }
    return null
  }

  function detectRuntimePages() {
    var isDocPage = !!document.querySelector('.markdown-body, article.markdown-body, .page > article')
    var selectors = isDocPage
      ? ['.page-num', '.pageNum', '#pageNum', '.pg', '#pg', '.pager', '#pager'].join(',')
      : [
          '.page-num', '.pageNum', '#pageNum',
          '.pg', '#pg', '.pager', '#pager',
          '[class*="page"]', '[id*="page"]',
          '[class*="Page"]', '[id*="Page"]'
        ].join(',')
    var nodes = Array.prototype.slice.call(document.querySelectorAll(selectors))
    var found = findRuntimeCounter(nodes, false)
    if (!found && !isDocPage) {
      found = findRuntimeCounter(Array.prototype.slice.call(document.querySelectorAll('body *')), true)
    }
    if (!found) return []
    var pages = []
    for (var i = 0; i < found.parsed.total; i++) pages.push({ node: null, counter: found.node, x: 0, y: 0 })
    return setPageMode('runtime', pages)
  }

  function detectPages() {
    var pages = detectSlidePages()
    if (pages.length > 1) return pages

    var runtimePages = detectRuntimePages()
    if (runtimePages.length > 1 && shouldPreferRuntimePages(runtimePages)) return runtimePages

    pages = detectActiveRuntimePages()
    if (pages.length > 1) return pages

    pages = detectExplicitPages()
    if (pages.length > 1) return pages

    pages = detectRepeatedPages()
    if (pages.length > 1) return pages

    if (runtimePages.length > 1) return runtimePages

    var scrollTarget = findScrollTarget()
    var root = document.scrollingElement || document.documentElement
    var docWidth = Math.max(root.scrollWidth, document.body ? document.body.scrollWidth : 0, window.innerWidth)
    var docHeight = Math.max(root.scrollHeight, document.body ? document.body.scrollHeight : 0, window.innerHeight)
    var docPageCount = Math.max(Math.ceil(docWidth / window.innerWidth), Math.ceil(docHeight / window.innerHeight))
    var targetPageCount = scrollTarget ? Math.max(Math.ceil(scrollTarget.scrollWidth / scrollTarget.clientWidth), Math.ceil(scrollTarget.scrollHeight / scrollTarget.clientHeight)) : 0
    if (scrollTarget && targetPageCount <= docPageCount && docPageCount > 1) scrollTarget = null

    var viewportWidth = scrollTarget ? scrollTarget.clientWidth : window.innerWidth
    var viewportHeight = scrollTarget ? scrollTarget.clientHeight : window.innerHeight
    var totalWidth = scrollTarget ? scrollTarget.scrollWidth : docWidth
    var totalHeight = scrollTarget ? scrollTarget.scrollHeight : docHeight
    var horizontalCount = Math.ceil(totalWidth / viewportWidth)
    var verticalCount = Math.ceil(totalHeight / viewportHeight)
    var count = Math.max(1, horizontalCount, verticalCount)
    var useVertical = verticalCount >= horizontalCount
    pages = []
    for (var i = 0; i < count; i++) {
      pages.push({ node: null, scroller: scrollTarget, x: useVertical ? (scrollTarget ? scrollTarget.scrollLeft : window.pageXOffset) : i * viewportWidth, y: useVertical ? i * viewportHeight : (scrollTarget ? scrollTarget.scrollTop : window.pageYOffset) })
    }
    return setPageMode('scroll', pages)
  }

  function refreshPages() {
    state.pages = detectPages()
    updateCurrentPage()
    updatePagerState()
  }

  function updateCurrentPage() {
    if (!state.pages.length) {
      state.currentPage = 0
      return
    }
    if (state.pageMode === 'slide') {
      for (var i = 0; i < state.pages.length; i++) {
        var node = state.pages[i].node
        if (hasActivePageState(node)) {
          state.currentPage = i
          return
        }
      }
    }
    if (state.pageMode === 'runtime') {
      var counter = state.pages[0] && state.pages[0].counter
      var parsed = counter ? parsePageCounterText(counter.textContent) : null
      if (parsed) {
        state.currentPage = parsed.current - 1
        return
      }
      var activeIndex = getActiveRuntimePageIndex()
      if (activeIndex !== -1) {
        state.currentPage = activeIndex
        return
      }
    }
    var first = state.pages[0]
    var curX = first && first.scroller ? first.scroller.scrollLeft : window.pageXOffset
    var curY = first && first.scroller ? first.scroller.scrollTop : window.pageYOffset
    var best = 0
    var bestDist = Infinity
    state.pages.forEach(function (page, i) {
      var dist = Math.abs(page.x - curX) + Math.abs((page.y || 0) - curY)
      if (dist < bestDist) { best = i; bestDist = dist }
    })
    state.currentPage = best
  }

  function updatePagerState() {
    var total = Math.max(1, state.pages.length)
    var usable = hasUsablePager()
    ;[dom.prevPageBtn, dom.nextPageBtn].forEach(function (btn) {
      if (!btn) return
      btn.classList.toggle(PREFIX + '-is-hidden', !usable)
      btn.hidden = !usable
      btn.setAttribute('aria-hidden', usable ? 'false' : 'true')
      if (!usable) btn.setAttribute('tabindex', '-1')
      else btn.removeAttribute('tabindex')
    })
    if (!usable) {
      if (dom.prevPageBtn) dom.prevPageBtn.disabled = true
      if (dom.nextPageBtn) dom.nextPageBtn.disabled = true
      return
    }
    if (dom.prevPageBtn) dom.prevPageBtn.disabled = total <= 1 || state.currentPage <= 0
    if (dom.nextPageBtn) dom.nextPageBtn.disabled = total <= 1 || state.currentPage >= total - 1
  }

  function hasUsablePager() {
    if (state.pages.length <= 1) return false
    if (state.pageMode === 'slide' || state.pageMode === 'runtime') return true
    if (state.pageMode !== 'element') return false
    // element mode only when we have multiple near-viewport screens
    var screenLike = 0
    for (var i = 0; i < state.pages.length; i++) {
      var node = state.pages[i] && state.pages[i].node
      if (node && isVisiblePageCandidate(node)) screenLike++
    }
    return screenLike >= 2
  }

  function goPage(delta) {
    if (state.textEditing) finishTextEdit()
    refreshPages()
    if (!hasUsablePager()) return
    var total = state.pages.length
    if (!total) return
    var next = Math.max(0, Math.min(total - 1, state.currentPage + delta))
    if (next === state.currentPage) return
    deselectElement()
    var page = state.pages[next]
    if (state.pageMode === 'runtime') {
      activateRuntimePage(delta)
    } else if (state.pageMode === 'slide' && page.node) {
      activateStackedPage(next)
    } else if (page.node) {
      page.node.scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'start' })
    } else if (page.scroller) {
      page.scroller.scrollTo({ left: page.x, top: page.y || 0, behavior: 'smooth' })
    } else {
      window.scrollTo({ left: page.x, top: page.y || 0, behavior: 'smooth' })
    }
    state.currentPage = next
    updatePagerState()
    setTimeout(function () { updateCurrentPage(); updatePagerState(); onScrollResize() }, state.pageMode === 'runtime' ? 650 : 350)
  }

  function activateRuntimePage(delta) {
    var key = delta > 0 ? 'ArrowRight' : 'ArrowLeft'
    var event = new KeyboardEvent('keydown', {
      key: key,
      code: key,
      bubbles: true,
      cancelable: true
    })
    document.dispatchEvent(event)
  }

  function activateStackedPage(index) {
    if (typeof window.goTo === 'function') {
      try { window.goTo(index) } catch (e) {}
    }

    if (getActiveStackedPageIndex() !== index) manuallyActivateStackedPage(index)
    syncStackedPageChrome(index)
  }

  function getActiveStackedPageIndex() {
    for (var i = 0; i < state.pages.length; i++) {
      var node = state.pages[i].node
      if (hasActivePageState(node)) return i
    }
    return -1
  }

  function getActiveRuntimePageIndex() {
    for (var i = 0; i < state.pages.length; i++) {
      if (hasActivePageState(state.pages[i].node)) return i
    }
    return -1
  }

  function manuallyActivateStackedPage(index) {
    state.pages.forEach(function (page, i) {
      var node = page.node
      if (!node || !node.classList) return
      if (i === index) {
        node.classList.add('active')
        node.classList.remove('prev')
      } else if (i < index) {
        node.classList.remove('active')
        node.classList.add('prev')
      } else {
        node.classList.remove('active')
        node.classList.remove('prev')
      }
    })
  }

  function syncStackedPageChrome(index) {
    var total = state.pages.length
    var prev = document.getElementById('prevBtn')
    var next = document.getElementById('nextBtn')
    var pageNum = document.getElementById('pageNum')
    if (prev) prev.disabled = index === 0
    if (next) next.disabled = index === total - 1
    if (pageNum) pageNum.textContent = (index + 1) + ' / ' + total
    each(document.querySelectorAll('.dot'), function (dot, i) {
      if (i === index) dot.classList.add('active')
      else dot.classList.remove('active')
    })
  }

  // ========== Overlay Positioning ==========

  function positionOv(ov, target) {
    var r = target.getBoundingClientRect()
    ov.style.display = 'block'
    ov.style.top = r.top + 'px'
    ov.style.left = r.left + 'px'
    ov.style.width = Math.max(0, r.width) + 'px'
    ov.style.height = Math.max(0, r.height) + 'px'
    try {
      var radius = getComputedStyle(target).borderRadius
      ov.style.borderRadius = radius && radius !== '0px' ? radius : '2px'
    } catch (err) {
      ov.style.borderRadius = '2px'
    }
    var tag = ov.querySelector('.' + PREFIX + '-ov-tag')
    if (tag) {
      var label = shortElLabel(target) || target.tagName.toLowerCase()
      tag.textContent = label
      tag.title = label
      // Flip tag below when there isn't room above the selection.
      if (r.top < 28) tag.classList.add('below')
      else tag.classList.remove('below')
    }
  }

  function hideOv(ov) { ov.style.display = 'none' }

  function setSelectedMark(target) {
    each(document.querySelectorAll('.' + PREFIX + '-is-selected'), function (node) {
      node.classList.remove(PREFIX + '-is-selected')
    })
    if (target && target.classList) target.classList.add(PREFIX + '-is-selected')
  }

  function updateSelOverlay() {
    if (state.textEditing) {
      positionOv(dom.selOv, state.textEditing)
      if (dom.selOv) dom.selOv.classList.add('edit-mode')
      return
    }
    if (dom.selOv) dom.selOv.classList.remove('edit-mode')
    if (state.selected) positionOv(dom.selOv, state.selected)
    else hideOv(dom.selOv)
    updateSharedOverlays()
  }

  // ========== Element Selection ==========

  function onMouseMove(e) {
    if (!state.active) return
    if (state.textEditing) return
    if (state.dragCandidate && !state.dragging) {
      var dx = e.clientX - state.dragCandidate.x
      var dy = e.clientY - state.dragCandidate.y
      if (Math.sqrt(dx * dx + dy * dy) > 6) startDrag(state.dragCandidate.element, e)
    }
    if (state.dragging) { updateDropTarget(e); return }
    var t = e.target
    if (isVE(t)) { hideOv(dom.hoverOv); state.hovered = null; return }
    if (t === state.hovered) return
    state.hovered = t
    positionOv(dom.hoverOv, t)
  }

  function onMouseDown(e) {
    if (!state.active) return
    if (isVE(e.target)) return
    if (state.textEditing && (e.target === state.textEditing || state.textEditing.contains(e.target))) return
    if (e.ctrlKey || e.altKey) return // Ctrl/Alt+click passes through to page
    // Drag mode: any mousedown on a draggable element starts a drag candidate.
    if (state.dragMode && isDraggableElement(e.target)) {
      e.preventDefault(); e.stopPropagation()
      selectElement(e.target)
      state.dragCandidate = { element: e.target, x: e.clientX, y: e.clientY }
      return
    }
    e.preventDefault(); e.stopPropagation()
    selectElement(e.target)
  }

  function onMouseUp(e) {
    if (state.dragging) {
      finishDrag(e)
    }
    state.dragCandidate = null
  }

  // ========== Drag to Reorder ==========

  function isDraggableElement(node) {
    if (!node || !node.tagName) return false
    var tag = node.tagName.toLowerCase()
    if (['html', 'head', 'body', 'script', 'style'].indexOf(tag) !== -1) return false
    if (isVE(node)) return false
    if (!node.parentNode) return false
    return true
  }

  function startDrag(element, e) {
    state.dragging = element
    element.setAttribute('data-ve-dragging', '1')
    document.body.setAttribute('data-ve-drag-active', '1')
    hideOv(dom.hoverOv)
    updateDropTarget(e)
  }

  function updateDropTarget(e) {
    if (!state.dragging) return
    // Temporarily hide the dragging element so elementFromPoint sees what's behind.
    var prevPe = state.dragging.style.pointerEvents
    state.dragging.style.pointerEvents = 'none'
    var below = document.elementFromPoint(e.clientX, e.clientY)
    state.dragging.style.pointerEvents = prevPe
    if (!below || isVE(below)) {
      // Cursor is outside the page. Use sibling fallback so a drop indicator
      // is still shown somewhere reasonable.
      siblingFallback(e); return
    }
    // If cursor is on the dragging element or its descendants, fall back to
    // sibling-position logic so users can still see where it would land.
    if (below === state.dragging || state.dragging.contains(below)) {
      siblingFallback(e); return
    }
    // Walk up if below is inside dragging (defensive — shouldn't usually hit).
    var target = below
    while (target && (target === state.dragging || state.dragging.contains(target))) {
      target = target.parentNode
    }
    if (!target || !target.tagName) { siblingFallback(e); return }
    var tag = target.tagName.toLowerCase()
    if (['html', 'head', 'body'].indexOf(tag) !== -1 || isVE(target)) {
      siblingFallback(e); return
    }
    setDropTarget(target, e)
  }

  function setDropTarget(target, e) {
    var rect = target.getBoundingClientRect()
    // Detect orientation: if siblings are arranged in a row (similar tops),
    // use x to decide before/after; otherwise default to y.
    var parent = target.parentNode
    var horizontal = false
    if (parent) {
      var sibs = parent.children
      if (sibs && sibs.length > 1) {
        var first = sibs[0].getBoundingClientRect()
        var second = sibs[1].getBoundingClientRect()
        if (Math.abs(first.top - second.top) < 10 && Math.abs(first.left - second.left) > 10) {
          horizontal = true
        }
      }
    }
    var before
    if (horizontal) {
      before = e.clientX < rect.left + rect.width / 2
    } else {
      before = e.clientY < rect.top + rect.height / 2
    }
    state.dropTarget = target
    state.dropBefore = before
    state.dropHorizontal = horizontal
    showDropIndicator(rect, before, horizontal)
  }

  function siblingFallback(e) {
    // When cursor is over the dragging element or off-page, find the closest
    // sibling within the dragging's parent and use it as a drop target hint.
    var dragging = state.dragging
    if (!dragging || !dragging.parentNode) { hideDropIndicator(); state.dropTarget = null; return }
    var parent = dragging.parentNode
    var children = []
    for (var i = 0; i < parent.children.length; i++) {
      var ch = parent.children[i]
      if (ch !== dragging && !isVE(ch)) children.push(ch)
    }
    if (!children.length) { hideDropIndicator(); state.dropTarget = null; return }
    var best = null
    var bestDist = Infinity
    for (var j = 0; j < children.length; j++) {
      var r = children[j].getBoundingClientRect()
      var cx = r.left + r.width / 2
      var cy = r.top + r.height / 2
      var dx = e.clientX - cx, dy = e.clientY - cy
      var d = dx * dx + dy * dy
      if (d < bestDist) { bestDist = d; best = children[j] }
    }
    if (!best) { hideDropIndicator(); state.dropTarget = null; return }
    setDropTarget(best, e)
  }

  function showDropIndicator(rect, before, horizontal) {
    dom.dropInd.style.display = 'block'
    if (horizontal) {
      dom.dropInd.className = PREFIX + '-drop-ind v'
      var left = before ? rect.left : rect.right
      dom.dropInd.style.left = (left - 1) + 'px'
      dom.dropInd.style.top = Math.max(0, rect.top - 2) + 'px'
      dom.dropInd.style.width = ''
      dom.dropInd.style.height = (rect.height + 4) + 'px'
    } else {
      dom.dropInd.className = PREFIX + '-drop-ind h'
      var top = before ? rect.top : rect.bottom
      dom.dropInd.style.left = Math.max(0, rect.left - 2) + 'px'
      dom.dropInd.style.top = (top - 1) + 'px'
      dom.dropInd.style.width = (rect.width + 4) + 'px'
      dom.dropInd.style.height = ''
    }
  }

  function hideDropIndicator() {
    dom.dropInd.style.display = 'none'
  }

  function finishDrag(e) {
    var dragging = state.dragging
    var target = state.dropTarget
    var before = state.dropBefore
    // Clear drag state
    dragging.removeAttribute('data-ve-dragging')
    document.body.removeAttribute('data-ve-drag-active')
    hideDropIndicator()
    state.dragging = null
    state.dropTarget = null
    state.dragCandidate = null
    if (!target || !target.parentNode) { selectElement(dragging); return }
    if (dragging.contains(target)) {
      showToast(t('不能放到自己里面'))
      selectElement(dragging)
      return
    }
    // Don't move if it's already in the right position
    var nextSibling = before ? target : target.nextSibling
    if (dragging === target || dragging === nextSibling) {
      selectElement(dragging)
      return
    }
    pushHistory('drag-move')
    var path = formatCodePathComment(dragging)
    var label = shortElLabel(dragging)
    var relative = shortElLabel(target)
    target.parentNode.insertBefore(dragging, nextSibling)
    recordAiOp({
      type: 'drag-move',
      path: path,
      label: label,
      relative: relative,
      before: !!before
    })
    selectElement(dragging)
    updateSelOverlay()
    showToast(t('元素已移动'))
  }

  function cancelDrag() {
    if (!state.dragging) return
    state.dragging.removeAttribute('data-ve-dragging')
    document.body.removeAttribute('data-ve-drag-active')
    hideDropIndicator()
    var dragging = state.dragging
    state.dragging = null
    state.dropTarget = null
    state.dragCandidate = null
    selectElement(dragging)
  }

  function onDoubleClickCapture(e) {
    if (!state.active) return
    if (isVE(e.target)) return
    if (state.textEditing && (e.target === state.textEditing || state.textEditing.contains(e.target))) return
    if (e.ctrlKey || e.altKey) return
    e.preventDefault(); e.stopPropagation()
    var textTarget = doubleClickTextTarget(e.target)
    selectElement(textTarget || e.target)
    state.layoutOpen = true
    state.textFlow = true
    updateToolbarState()
    renderPanel()
    if (textTarget) startTextEdit(textTarget)
  }

  function doubleClickTextTarget(target) {
    if (!target || isVE(target)) return null
    if (target.tagName && /^(a|button)$/i.test(target.tagName)) return target
    if (isTextContentTarget(target) || isPlainTextTarget(target)) return target
    if (!target.closest) return null
    var nested = target.closest('a,button,h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,label,span,strong,em,small')
    if (!nested || isVE(nested)) return null
    if (nested.tagName && /^(a|button)$/i.test(nested.tagName)) return nested
    return isTextContentTarget(nested) || isPlainTextTarget(nested) ? nested : null
  }

  function onClickCapture(e) {
    if (state.textEditing && (e.target === state.textEditing || state.textEditing.contains(e.target))) {
      // 文字编辑中需要放行默认行为（光标定位依赖 mousedown 默认动作），但锚点
      // 的 click 默认动作是跳转——mousedown 的 preventDefault 拦不住它，
      // 双击链接进入文字编辑后单击文本会直接跳页，这里拦掉。
      var ta = e.target.closest ? e.target.closest('a[href]') : null
      if (ta && !e.ctrlKey && !e.altKey) e.preventDefault()
      return
    }
    if (state.active && !isVE(e.target) && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation() }
  }

  function selectElement(target) {
    if (state.textEditing && target !== state.textEditing && !state.textEditing.contains(target)) finishTextEdit()
    state.selected = target
    state._siteStyleTarget = null
    setSelectedMark(target)
    positionOv(dom.selOv, target)
    hideOv(dom.hoverOv)
    updateSharedOverlays()
    dom.breadcrumb.textContent = elPath(target)
    state.layoutOpen = true
    updateToolbarState()
    renderPanel()
    syncSiteStyleTargetHint()
    if (state.textFlow && isTextEditable(target)) startTextEdit(target)
    scheduleSavePageDraft()
  }

  function deselectElement() {
    state.selected = null
    setSelectedMark(null)
    hideOv(dom.selOv)
    clearSharedOverlays()
    clearSharedMarks()
    dom.breadcrumb.textContent = ''
    state.layoutOpen = false
    closeColorPopover()
    updateToolbarState()
    scheduleSavePageDraft()
  }

  function onScrollResize() {
    if (state.hovered && dom.hoverOv.style.display !== 'none') positionOv(dom.hoverOv, state.hovered)
    if (state.textEditing) updateSelOverlay()
    else if (state.selected && dom.selOv.style.display !== 'none') positionOv(dom.selOv, state.selected)
    if (state.sharedScopeEnabled && state.selected && !state.textEditing) updateSharedOverlays()
    if (state.active) { updateCurrentPage(); updatePagerState(); applyToolbarPos() }
  }

  // ========== Toolbar Position ==========
  // Floating pill: auto-centered at the bottom by default,
  // draggable by its grip handle, position remembered per tab.

  function loadToolbarPos() {
    try {
      var raw = sessionStorage.getItem(PREFIX + '-toolbar-pos')
      if (!raw) return null
      var pos = JSON.parse(raw)
      if (pos && typeof pos.left === 'number' && typeof pos.top === 'number') return pos
    } catch (e) {}
    return null
  }

  function saveToolbarPos(pos) {
    try {
      if (pos) sessionStorage.setItem(PREFIX + '-toolbar-pos', JSON.stringify(pos))
      else sessionStorage.removeItem(PREFIX + '-toolbar-pos')
    } catch (e) {}
  }

  function clampToolbarPos(left, top) {
    var rect = dom.toolbar.getBoundingClientRect()
    var margin = 8
    var maxLeft = Math.max(margin, window.innerWidth - rect.width - margin)
    var maxTop = Math.max(margin, window.innerHeight - rect.height - margin)
    return {
      left: Math.min(Math.max(left, margin), maxLeft),
      top: Math.min(Math.max(top, margin), maxTop)
    }
  }

  function defaultToolbarTop() {
    var rect = dom.toolbar.getBoundingClientRect()
    return Math.max(8, Math.round(window.innerHeight - rect.height - 14))
  }

  function applyToolbarPos() {
    if (!dom.toolbar || state.toolbarDragging) return
    dom.toolbar.style.bottom = 'auto'
    if (state.toolbarPos) {
      var pos = clampToolbarPos(state.toolbarPos.left, state.toolbarPos.top)
      dom.toolbar.style.left = pos.left + 'px'
      dom.toolbar.style.top = pos.top + 'px'
    } else {
      dom.toolbar.style.top = defaultToolbarTop() + 'px'
      var rect = dom.toolbar.getBoundingClientRect()
      dom.toolbar.style.left = Math.max(8, Math.round((window.innerWidth - rect.width) / 2)) + 'px'
    }
    if (dom.toast && dom.toast.classList.contains('show')) positionToast()
  }

  function resetToolbarPos() {
    state.toolbarPos = null
    saveToolbarPos(null)
    if (dom.toolbar) {
      dom.toolbar.style.left = ''
      dom.toolbar.style.top = ''
      dom.toolbar.style.bottom = ''
    }
    applyToolbarPos()
    showToast(t('工具栏位置已复位'))
  }

  function initToolbarDrag(handle) {
    var start = null
    function pinToolbarTop() {
      // CSS defaults to bottom:14px;top:auto. Setting top while bottom remains
      // stretches the pill to fill the viewport. Always clear bottom first.
      var rect = dom.toolbar.getBoundingClientRect()
      dom.toolbar.style.bottom = 'auto'
      dom.toolbar.style.left = Math.round(rect.left) + 'px'
      dom.toolbar.style.top = Math.round(rect.top) + 'px'
      return rect
    }
    function onDown(e) {
      if (e.button !== undefined && e.button !== 0) return
      var rect = pinToolbarTop()
      start = { x: e.clientX, y: e.clientY, left: rect.left, top: rect.top, moved: false }
      e.preventDefault()
      e.stopPropagation()
      if (e.pointerId !== undefined && handle.setPointerCapture) {
        try { handle.setPointerCapture(e.pointerId) } catch (err) {}
      } else {
        document.addEventListener('mousemove', onMove, true)
        document.addEventListener('mouseup', onUp, true)
      }
    }
    function onMove(e) {
      if (!start) return
      var dx = e.clientX - start.x
      var dy = e.clientY - start.y
      if (!start.moved) {
        if (Math.abs(dx) + Math.abs(dy) < 3) return
        start.moved = true
        state.toolbarDragging = true
        if (dom.toolbar) dom.toolbar.classList.add(PREFIX + '-is-dragging')
        hideTbTip()
      }
      var pos = clampToolbarPos(start.left + dx, start.top + dy)
      dom.toolbar.style.bottom = 'auto'
      dom.toolbar.style.left = pos.left + 'px'
      dom.toolbar.style.top = pos.top + 'px'
    }
    function onUp(e) {
      if (!start) return
      if (start.moved) {
        var rect = dom.toolbar.getBoundingClientRect()
        state.toolbarPos = { left: Math.round(rect.left), top: Math.round(rect.top) }
        saveToolbarPos(state.toolbarPos)
      }
      start = null
      state.toolbarDragging = false
      if (dom.toolbar) dom.toolbar.classList.remove(PREFIX + '-is-dragging')
      if (e && e.pointerId !== undefined && handle.releasePointerCapture) {
        try { handle.releasePointerCapture(e.pointerId) } catch (err) {}
      }
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('mouseup', onUp, true)
    }
    if (window.PointerEvent) {
      handle.addEventListener('pointerdown', onDown)
      handle.addEventListener('pointermove', onMove)
      handle.addEventListener('pointerup', onUp)
      handle.addEventListener('pointercancel', onUp)
    } else {
      handle.addEventListener('mousedown', onDown)
    }
    handle.addEventListener('dblclick', function (e) {
      e.preventDefault()
      e.stopPropagation()
      resetToolbarPos()
    })
  }

  // ========== Panel Docking ==========
  // The style panel docks to the right by default. Dragging its header
  // across the viewport docks it to the left or right edge. Disabled on
  // small screens where the panel is a bottom sheet.

  function panelDockEnabled() {
    return window.innerWidth > 720
  }

  function loadPanelSide() {
    try {
      return sessionStorage.getItem(PREFIX + '-panel-side') === 'left' ? 'left' : null
    } catch (e) { return null }
  }

  function savePanelSide(side) {
    try {
      if (side === 'left') sessionStorage.setItem(PREFIX + '-panel-side', 'left')
      else sessionStorage.removeItem(PREFIX + '-panel-side')
    } catch (e) {}
  }

  function applyPanelSide() {
    if (!dom.panel) return
    dom.panel.classList.toggle('dock-left', state.panelSide === 'left')
  }

  function initPanelDrag() {
    var start = null
    function inTitle(node) {
      while (node && node !== dom.panel) {
        var cls = node.className && String(node.className)
        if (cls && (
          cls.indexOf(PREFIX + '-panel-title') !== -1 ||
          cls.indexOf(PREFIX + '-panel-dock-handle') !== -1 ||
          cls.indexOf(PREFIX + '-panel-chrome') !== -1
        )) return true
        node = node.parentNode
      }
      return false
    }
    function beginFreeDrag(e) {
      if (!start || start.moved) return
      start.moved = true
      hideHoverTip()
      var rect = dom.panel.getBoundingClientRect()
      start.grabDX = e.clientX - rect.left
      dom.panel.classList.add(PREFIX + '-is-dragging')
      // Lock current pixel position before clearing the opposite edge,
      // otherwise left/right transitions fight the drag gesture.
      dom.panel.style.left = rect.left + 'px'
      dom.panel.style.right = 'auto'
      void dom.panel.offsetWidth
    }
    function onDown(e) {
      if (!panelDockEnabled()) return
      if (e.button !== undefined && e.button !== 0) return
      if (e.target && e.target.closest && e.target.closest(
        '.' + PREFIX + '-panel-tab, .' + PREFIX + '-scope-toggle, .' + PREFIX + '-panel-icon-btn, .' + PREFIX + '-panel-nav-btn, .' + PREFIX + '-code-crumb-seg'
      )) return
      if (!inTitle(e.target)) return
      var rect = dom.panel.getBoundingClientRect()
      start = { x: e.clientX, grabDX: e.clientX - rect.left, moved: false }
      e.preventDefault()
      if (e.pointerId !== undefined && dom.panel.setPointerCapture) {
        try { dom.panel.setPointerCapture(e.pointerId) } catch (err) {}
      } else {
        document.addEventListener('mousemove', onMove, true)
        document.addEventListener('mouseup', onUp, true)
      }
    }
    function onMove(e) {
      if (!start) return
      if (!start.moved) {
        if (Math.abs(e.clientX - start.x) < 4) return
        beginFreeDrag(e)
      }
      var width = dom.panel.getBoundingClientRect().width
      var left = Math.min(Math.max(e.clientX - start.grabDX, 8), window.innerWidth - width - 8)
      dom.panel.style.left = left + 'px'
      dom.panel.style.right = 'auto'
      if (colorPickerState.open) positionColorPopover()
    }
    function onUp() {
      if (!start) return
      if (start.moved) {
        var rect = dom.panel.getBoundingClientRect()
        var mid = rect.left + rect.width / 2
        var side = mid < window.innerWidth / 2 ? 'left' : 'right'
        dom.panel.classList.remove(PREFIX + '-is-dragging')
        dom.panel.style.left = ''
        dom.panel.style.right = ''
        state.panelSide = side
        savePanelSide(side)
        applyPanelSide()
        if (colorPickerState.open) positionColorPopover()
        showToast(side === 'left' ? t('面板已停靠左侧') : t('面板已停靠右侧'))
      }
      start = null
      document.removeEventListener('mousemove', onMove, true)
      document.removeEventListener('mouseup', onUp, true)
    }
    if (window.PointerEvent) {
      dom.panel.addEventListener('pointerdown', onDown)
      dom.panel.addEventListener('pointermove', onMove)
      dom.panel.addEventListener('pointerup', onUp)
      dom.panel.addEventListener('pointercancel', onUp)
    } else {
      dom.panel.addEventListener('mousedown', onDown)
    }
    dom.panel.addEventListener('dblclick', function (e) {
      if (!panelDockEnabled()) return
      // With pointer capture on dom.panel, clicks that started on the title
      // are retargeted to the panel itself, so accept that target too.
      if (e.target !== dom.panel && !inTitle(e.target)) return
      e.preventDefault()
      state.panelSide = 'right'
      savePanelSide(null)
      applyPanelSide()
      if (colorPickerState.open) positionColorPopover()
      showToast(t('面板位置已复位'))
    })
  }

  // ========== Edit Mode ==========

  function toggleEdit() { if (state.active) exitEdit(); else enterEdit() }

  function enterEdit(opts) {
    if (state.active) return
    opts = opts || {}
    state.active = true
    injectCSS()
    dom.toggle.classList.add(PREFIX + '-is-active')
    dom.toggle.innerHTML = ICON_COLLAPSE
    dom.toggle.setAttribute('data-ve-tip', t('收起工具栏'))
    dom.toggle.setAttribute('aria-label', t('收起工具栏'))
    dom.toggle.removeAttribute('title')
    dom.toolbar.classList.add(PREFIX + '-is-visible')
    state.layoutOpen = false
    refreshPages()
    updateToolbarState()
    applyToolbarPos()
    syncStyleChangesVisibility()
    if (!opts.silent) {
      // 未授权（只读）与「选择目录」拒写一致：优先提示需授权写入。
      // 已授权再提示点选交互。
      if (isSitePreviewSession() && !window.__veSiteWritable) {
        state._siteReadonlyTipShown = true
        showToast(t('当前为只读预览，保存需授权写入文件夹'), 2800)
      } else {
        showToast(t('点击选中元素 · 双击文字直接编辑 · Ctrl+点击触发原交互'), 3000)
      }
    }
    document.addEventListener('mousemove', onMouseMove, true)
    document.addEventListener('mousedown', onMouseDown, true)
    document.addEventListener('mouseup', onMouseUp, true)
    document.addEventListener('click', onClickCapture, true)
    document.addEventListener('dblclick', onDoubleClickCapture, true)
    window.addEventListener('scroll', onScrollResize, true)
    window.addEventListener('resize', onScrollResize)
    scheduleSavePageDraft()
  }

  function exitEdit() {
    finishTextEdit()
    closeColorPopover()
    closeAllCustomSelects()
    if (state.dragging) cancelDrag()
    document.body.removeAttribute('data-ve-drag-mode')
    state.active = false; state.selected = null; state.hovered = null; state.textFlow = false; state.dragMode = false
    setSelectedMark(null)
    state.styleEditMode = 'default'
    state.showStyleChanges = true
    syncStyleChangesVisibility()
    document.documentElement.classList.remove(PREFIX + '-hover-edit')
    document.documentElement.classList.remove(PREFIX + '-show-changes')
    syncHoverStylesheet()
    dom.toggle.classList.remove(PREFIX + '-is-active')
    dom.toggle.innerHTML = ICON_EDIT
    dom.toggle.setAttribute('data-ve-tip', t('展开工具栏'))
    dom.toggle.setAttribute('aria-label', t('展开工具栏'))
    dom.toggle.removeAttribute('title')
    dom.toolbar.classList.remove(PREFIX + '-is-visible')
    dom.panel.classList.remove(PREFIX + '-is-visible')
    state.layoutOpen = false
    hideOv(dom.hoverOv); hideOv(dom.selOv)
    clearSharedOverlays()
    clearSharedMarks()
    dom.breadcrumb.textContent = ''
    updateToolbarState()
    document.removeEventListener('mousemove', onMouseMove, true)
    document.removeEventListener('mousedown', onMouseDown, true)
    document.removeEventListener('mouseup', onMouseUp, true)
    document.removeEventListener('click', onClickCapture, true)
    document.removeEventListener('dblclick', onDoubleClickCapture, true)
    window.removeEventListener('scroll', onScrollResize, true)
    window.removeEventListener('resize', onScrollResize)
    scheduleSavePageDraft()
  }

  // ========== Export ==========

  function exportHTML(opts) {
    opts = opts || {}
    var clone = document.documentElement.cloneNode(true)
    cleanEditorArtifacts(clone, opts)
    return '<!DOCTYPE html>\n' + clone.outerHTML
  }

  function cleanEditorArtifacts(root, opts) {
    opts = opts || {}
    var editorSrc = getEditorSrc()
    var rootEl = root.querySelector('#' + PREFIX + '-root')
    if (rootEl) rootEl.remove()
    each(root.querySelectorAll('.' + PREFIX + '-toggle'), removeNode)
    each(root.querySelectorAll('.' + PREFIX + '-file-input, [data-ve-ui]'), removeNode)
    // Editor-injected styles/scripts (incl. Baidu HM marked data-ve) — always strip.
    // runtime.css 的 <link data-ve> 同理：0.9.0 样式外置后由 injectCSS 注入，编辑器加载时会重新注入。
    each(root.querySelectorAll('style[data-ve], script[data-ve], link[data-ve], link[data-ve-fonts]'), removeNode)
    // Always drop helper store scripts. Write-back may keep editor.js so demo-like
    // pages stay editable; download/copy strips editor.js entirely.
    each(root.querySelectorAll('script[src*="fs-handle-store"]'), removeNode)
    // 编辑态被阻断的页面脚本：还原原始 type（site-preview/bootstrap 在编辑文档上把
    // 可执行脚本改为 text/x-ve-blocked 以阻止运行时 DOM 改写），导出文件须保持
    // 页面原有脚本可执行。必须先于 stripAllEditorMarkers / 基线剔除执行。
    each(root.querySelectorAll('script[data-ve-orig-type]'), function (script) {
      var orig = script.getAttribute('data-ve-orig-type')
      if (orig) script.setAttribute('type', orig)
      else script.removeAttribute('type')
      script.removeAttribute('data-ve-orig-type')
    })
    if (!opts.keepEditorScript) {
      each(root.querySelectorAll('script[src]'), function (script) {
        if (isEditorScript(script.getAttribute('src'), editorSrc)) removeNode(script)
      })
    }
    // Browser extension junk often lands in the live DOM and would otherwise be saved.
    // 基线存在（工作台/站点入口）时特征名单收窄为 body 层兜底：head 资源与 html/body class 交给白名单。
    var sourceBaseline = null
    try { sourceBaseline = window.__VE_SOURCE_BASELINE || null } catch (eBaseline) {}
    stripBrowserExtensionArtifacts(root, { baseline: sourceBaseline })
    each(root.querySelectorAll('[data-ve-editing], [data-ve-prev-contenteditable]'), function (el) {
      restoreContenteditable(el)
      el.removeAttribute('data-ve-editing')
      el.removeAttribute('data-ve-prev-contenteditable')
    })
    each(root.querySelectorAll('[data-ve-shared-key]'), function (el) {
      el.removeAttribute('data-ve-shared-key')
    })
    // Document / body runtime markers that must not persist to disk.
    ;[root, root.documentElement, root.body].forEach(function (el) {
      if (!el || !el.removeAttribute) return
      ;[
        'data-ve-site-links', 'data-ve-site-preview', 'data-ve-site-page',
        'data-ve-standalone-leave', 'data-ve-standalone-css'
      ].forEach(function (attr) { el.removeAttribute(attr) })
      if (el.classList) {
        el.classList.remove(PREFIX + '-show-changes')
        el.classList.remove(PREFIX + '-h-preview')
        el.classList.remove(PREFIX + '-is-selected')
      }
    })
    // Lite theme.js writes --wa-* / color-scheme onto <html> for live preview;
    // preference lives in localStorage — do not bake into saved HTML.
    stripThemeRuntimeStyles(root)
    prepareHoverStylesForExport(root)
    each(root.querySelectorAll('[' + ATTR_LIVE_STYLE + ']'), function (el) {
      var live = el.getAttribute(ATTR_LIVE_STYLE)
      if (!live || live === ORIG_STYLE_NONE) el.removeAttribute('style')
      else el.setAttribute('style', live)
      el.removeAttribute(ATTR_LIVE_STYLE)
    })
    each(root.querySelectorAll('[' + ATTR_ORIG_STYLE + '], [' + ATTR_ORIG_TEXT + '], [' + ATTR_ORIG_SRC + '], [' + ATTR_ORIG_ALT + '], [' + ATTR_HOVER_STYLE + '], [' + ATTR_MODIFIED + '], [' + ATTR_HOVER_ID + '], [' + ATTR_DIRTY + '], [' + ATTR_DIRTY_HOVER + '], .' + PREFIX + '-h-preview, .' + PREFIX + '-is-selected'), function (el) {
      el.removeAttribute(ATTR_ORIG_STYLE)
      el.removeAttribute(ATTR_ORIG_TEXT)
      el.removeAttribute(ATTR_ORIG_SRC)
      el.removeAttribute(ATTR_ORIG_ALT)
      el.removeAttribute(ATTR_HOVER_STYLE)
      el.removeAttribute(ATTR_MODIFIED)
      el.removeAttribute(ATTR_HOVER_ID)
      el.removeAttribute(ATTR_DIRTY)
      el.removeAttribute(ATTR_DIRTY_HOVER)
      el.removeAttribute(ATTR_LIVE_STYLE)
      if (el.classList) {
        el.classList.remove(PREFIX + '-h-preview')
        el.classList.remove(PREFIX + '-is-selected')
        el.classList.remove(PREFIX + '-show-changes')
      }
    })
    // Save contract: original markup + necessary inline styles / structure only.
    stripInjectedAnalytics(root)
    stripTransientRuntimeClasses(root)
    stripAllEditorMarkers(root)
    // P7 白名单基线：最后收敛一次——不在基线内的 head 资源与 html/body class 视为扩展注入。
    stripNonBaselineArtifacts(root, sourceBaseline)
    relativizeSameOriginUrls(root)
  }

  // Heuristic markers for extension-injected CSS/JS payloads (igenflow / AIX / 知卷 / 沉浸式翻译 / Cici).
  // data-sonner-toaster / simg-pop-btn：Cici 等扩展用 Sonner toast 与悬浮保存按钮做自身 UI，
  // 会整表注入页面（实测污染 Desktop/page.html 648-723 行）；__Cici_ 前缀 class 挂在 body 上。
  var EXT_INJECT_STYLE_RE = /igenflow-video-record|igenflow-video-capture|aix-drop-panel|zhijuan-prompt|immersive-translate|@keyframes\s+borderBreathe|data-sonner-toaster|simg-pop-btn|__Cici_translate/i

  // Match Lite theme.js runtime props (+ legacy --theme-* baked by prior dirty saves).
  var THEME_RUNTIME_STYLE_RE = /^(color-scheme|--wa-color-primary(?:-rgb|-strong|-soft)?|--wa-shadow-cta|--wa-shadow-button-hover|--wa-landing-hue|--theme-)/i

  function stripThemeRuntimeStyles(root) {
    if (!root) return
    var html = root.tagName === 'HTML' ? root : ((root.querySelector && root.querySelector('html')) || root.documentElement || null)
    var body = root.tagName === 'BODY' ? root : ((root.querySelector && root.querySelector('body')) || root.body || null)
    ;[html, body].forEach(function (el) {
      if (!el || !el.getAttribute) return
      var raw = el.getAttribute('style')
      if (raw) {
        var kept = String(raw).split(';').map(function (part) {
          return String(part || '').trim()
        }).filter(Boolean).filter(function (decl) {
          var name = decl.split(':')[0].trim()
          return !THEME_RUNTIME_STYLE_RE.test(name)
        })
        if (kept.length) el.setAttribute('style', kept.join('; '))
        else el.removeAttribute('style')
      }
      if (el.classList) el.classList.remove('theme-dark')
      if (el.getAttribute('class') === '') el.removeAttribute('class')
    })
  }

  function stripInjectedAnalytics(root) {
    if (!root || !root.querySelectorAll) return
    // Editor injects a bare <script src=hm.js>; author pages keep their own inline loader.
    each(root.querySelectorAll('script[src*="hm.baidu.com/hm.js?' + BAIDU_HM_ID + '"]'), removeNode)
  }

  function stripTransientRuntimeClasses(root) {
    if (!root || !root.querySelectorAll) return
    ;[root, root.documentElement, root.body].forEach(function (el) {
      if (!el || !el.classList) return
      el.classList.remove('theme-dark')
      el.classList.remove('wa-modal-open')
      if (el.getAttribute && el.getAttribute('class') === '') el.removeAttribute('class')
    })
  }

  function stripAllEditorMarkers(root) {
    if (!root) return
    var nodes = []
    if (root.nodeType === 1) nodes.push(root)
    if (root.querySelectorAll) each(root.querySelectorAll('*'), function (el) { nodes.push(el) })
    nodes.forEach(function (el) {
      if (!el || !el.attributes) return
      var names = []
      for (var i = 0; i < el.attributes.length; i++) names.push(el.attributes[i].name)
      names.forEach(function (name) {
        if (name.indexOf('data-ve-') === 0) el.removeAttribute(name)
      })
      if (el.classList && el.classList.length) {
        var drop = []
        for (var j = 0; j < el.classList.length; j++) {
          var cls = el.classList[j]
          // Keep __ve-hover-N — authored hover styles exported as static CSS classes.
          if (cls.indexOf(PREFIX) === 0 && cls.indexOf(PREFIX + '-hover-') !== 0) drop.push(cls)
        }
        drop.forEach(function (cls) { el.classList.remove(cls) })
      }
      if (el.getAttribute('class') === '') el.removeAttribute('class')
    })
  }

  function pathRelativeToPage(fromDir, toPath) {
    var fromParts = String(fromDir || '/').split('/').filter(Boolean)
    var toParts = String(toPath || '/').split('/').filter(Boolean)
    var i = 0
    while (i < fromParts.length && i < toParts.length && fromParts[i] === toParts[i]) i++
    var ups = fromParts.length - i
    var parts = []
    for (var u = 0; u < ups; u++) parts.push('..')
    parts = parts.concat(toParts.slice(i))
    return parts.join('/') || '.'
  }

  function relativizeSameOriginUrls(root) {
    if (!root || !root.querySelectorAll) return
    var origin = ''
    var pageDir = '/'
    try {
      origin = location.origin
      pageDir = String(location.pathname || '/').replace(/\/[^/]*$/, '/')
    } catch (e) { return }
    each(root.querySelectorAll('link[href], script[src], img[src], source[src], video[src], audio[src], video[poster], a[href], image[href], use[href]'), function (el) {
      ;['href', 'src', 'poster'].forEach(function (attr) {
        if (!el.hasAttribute(attr)) return
        var val = el.getAttribute(attr)
        if (!val || val.charAt(0) === '#' || /^(mailto:|tel:|javascript:|data:|blob:)/i.test(val)) return
        // Only rewrite absolute same-origin URLs (relative paths stay as authored).
        if (!/^[a-z][a-z0-9+.-]*:/i.test(val)) return
        var abs
        try { abs = new URL(val, location.href) } catch (err) { return }
        if (abs.origin !== origin) return
        el.setAttribute(attr, pathRelativeToPage(pageDir, abs.pathname) + abs.search + abs.hash)
      })
    })
  }

  // 已知扩展 UI 的元素选择器（特征兜底层，直引场景无基线时是唯一防线）。
  // 分层：P7 基线（stripNonBaselineArtifacts）负责 head 资源与 html/body class 的反向剔除；
  // 本表负责基线覆盖不到的部分——body 内的 UI 容器/探针元素。
  var EXT_INJECT_SELECTORS = [
    // 沉浸式翻译 / AIX / 知卷 / igenflow 录制器
    '#aix-drop-panel',
    '[id^="zhijuan-"]',
    '[id*="immersive-translate"]',
    '[class*="immersive-translate"]',
    '[class*="igenflow-video-record"]',   // 前缀匹配已含 -record-xxx 变体
    '[class*="igenflow-video-capture"]',
    // Cici 等扩展的 Sonner toast 与悬浮保存图片按钮
    '[data-sonner-toaster]',
    '[class*="simg-pop"]',
    // ImageAssistant（图片助手）配置探针：_o_<扩展ID> 隐藏 input（扩展 ID 为 32 位 a-p 字母）
    'input[type="hidden"][id^="_o_"]',
    '[data-inspect-config]',
    // CRX Mouse 手势扩展 / 豆包 AI 助手在 body 末尾追加的 UI 容器
    '[id^="crx-"]',
    'doubao-ai-csui',
    '[id*="doubao-ai"]',
    '[data-host-id]',
    '[data-collection-img-host-id]'
  ].join(',')

  function stripBrowserExtensionArtifacts(root, opts) {
    if (!root || !root.querySelectorAll) return
    opts = opts || {}
    // 扩展挂载点几乎都在 body 末尾；root 是 <html>（实时）或其克隆（导出）。
    var extBodyEl = root.tagName === 'BODY' ? root : (root.querySelector ? root.querySelector('body') : null)
    // chrome-extension / moz-extension scripts & stylesheets（协议级判断，任意位置都要查）
    each(root.querySelectorAll('script[src], link[href], iframe[src]'), function (node) {
      var url = node.getAttribute('src') || node.getAttribute('href') || ''
      if (/^(chrome|moz|safari)-extension:/i.test(url)) removeNode(node)
    })
    // Known injected roots / panels
    each(root.querySelectorAll(EXT_INJECT_SELECTORS), removeNode)
    // 形状特征兜底（不依赖认识具体扩展）：body 内空的零尺寸定位容器是扩展挂载点，正常页面不会渲染内容。
    stripZeroSizeFloaters(root)
    // Cici 等扩展在 <html>/<body> 上挂 class（如 __Cici_translate_hide_origin_content_wrapper__）：
    // 只摘 class，不能按选择器删节点（body 命中 [class*="__Cici_"] 会整个被删）。
    // 基线存在时跳过——stripNonBaselineArtifacts 的 class 收敛会移除一切非基线 class。
    if (!opts.baseline) {
      ;[root, extBodyEl].forEach(function (el) {
        if (!el || !el.classList) return
        ;[].slice.call(el.classList).forEach(function (cls) {
          if (/^__Cici_/i.test(cls)) el.classList.remove(cls)
        })
      })
    }
    // Inline <style>/<script> blobs whose content is extension UI (common save contaminant).
    // 基线存在时 head 里的注入块由白名单反向剔除，这里只扫 body（body 内联块基线不覆盖）。
    each((opts.baseline && extBodyEl || root).querySelectorAll('style, script:not([src])'), function (node) {
      if (node.getAttribute && /immersive-translate/i.test(node.getAttribute('data-id') || '')) {
        removeNode(node)
        return
      }
      var text = node.textContent || ''
      if (text && EXT_INJECT_STYLE_RE.test(text)) removeNode(node)
    })
    // Extension attrs left on <html>/<body>。
    // 注意 root 是 documentElement（或其克隆），没有 .body 属性（那是 Document 才有的），
    // 必须用上面 querySelector 找到的 extBodyEl——导出路径曾因 root.body 恒为 undefined 而漏清 body 属性。
    ;[root, extBodyEl].forEach(function (el) {
      if (!el || !el.removeAttribute) return
      ;[
        'data-com-igenflow-same-origin-bridge',
        'data-com-igenflow-frame-id',
        'data-immersive-translate-page-theme'
      ].forEach(function (attr) { el.removeAttribute(attr) })
    })
  }

  // ========== P7 导出白名单基线 ==========
  // 基线由入口从原始 HTML 的 DOMParser 解析结果生成（扩展不会污染 DOMParser 文档）：
  //   工作台 bootstrap.js startEditing / 站点 site-preview.js injectEditorHooks
  // 经 window.__VE_SOURCE_BASELINE = { head:[], htmlClasses:[], bodyClasses:[] } 传入。
  // 直引 editor.js 的页面无源 HTML、无基线，仅靠上面的特征名单兜底。

  function veTextFingerprint(text) {
    var s = String(text || '')
    var h = 5381
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
    return s.length + ':' + (h >>> 0).toString(36)
  }

  function veHeadNodeKey(el) {
    var tag = (el.tagName || '').toLowerCase()
    if (tag === 'link') return 'link:' + (el.getAttribute('href') || '')
    if (tag === 'script') {
      var src = el.getAttribute('src')
      return src ? 'script:' + src : 'iscript:' + veTextFingerprint(el.textContent)
    }
    if (tag === 'style') return 'style:' + veTextFingerprint(el.textContent)
    return null
  }

  // 基线比对剔除：head 里不在基线清单的 style/link/script 删除；html/body class 收敛回基线。
  // 必须在 stripAllEditorMarkers 之后调用（编辑器自身标记已清，剩余即"基线 ∪ 扩展注入"）。
  function stripNonBaselineArtifacts(root, baseline) {
    if (!root || !root.querySelectorAll || !baseline) return
    var headEl = root.tagName === 'HEAD' ? root : root.querySelector('head')
    if (headEl) {
      each(headEl.querySelectorAll('style, link, script'), function (node) {
        // 编辑器导出时生成的悬停样式（prepareHoverStylesForExport）不在基线内，属正常产物，豁免。
        if (node.id === PREFIX + '-hover-export-css') return
        var key = veHeadNodeKey(node)
        if (key && baseline.head && baseline.head.indexOf(key) === -1) removeNode(node)
      })
    }
    var bodyEl = root.tagName === 'BODY' ? root : root.querySelector('body')
    ;[root, bodyEl].forEach(function (el) {
      if (!el || !el.classList) return
      var keep = el.tagName === 'BODY' ? baseline.bodyClasses : baseline.htmlClasses
      if (!keep) keep = []
      ;[].slice.call(el.classList).forEach(function (cls) {
        if (keep.indexOf(cls) === -1 && cls.indexOf(PREFIX) !== 0) el.classList.remove(cls)
      })
    })
  }

  // body 内空的零尺寸定位容器（width:0;height:0 + position:absolute/fixed）：扩展挂载点，正常内容不会长这样。
  function stripZeroSizeFloaters(root) {
    var bodyEl = root.tagName === 'BODY' ? root : (root.querySelector ? root.querySelector('body') : null)
    if (!bodyEl) return
    each([].slice.call(bodyEl.querySelectorAll('*')), function (el) {
      if (!el.hasAttribute) return
      if (el.hasAttribute('data-ve') || el.closest('[data-ve-ui], #__ve-root')) return
      var tag = (el.tagName || '').toLowerCase()
      if (tag === 'script' || tag === 'style' || tag === 'link') return
      if (el.children.length || (el.textContent || '').trim()) return
      var style = el.getAttribute('style') || ''
      if (!/position\s*:\s*(absolute|fixed)/i.test(style)) return
      if (!/width\s*:\s*0/i.test(style) || !/height\s*:\s*0/i.test(style)) return
      removeNode(el)
    })
  }

  var _extGuardObserver = null
  var _extGuardTimer = 0

  function scheduleStripBrowserExtensions() {
    if (_extGuardTimer) return
    _extGuardTimer = setTimeout(function () {
      _extGuardTimer = 0
      try { stripBrowserExtensionArtifacts(document.documentElement) } catch (e) {}
    }, 40)
  }

  function bindBrowserExtensionGuard() {
    try { stripBrowserExtensionArtifacts(document.documentElement) } catch (e0) {}
    if (_extGuardObserver || typeof MutationObserver !== 'function') return
    _extGuardObserver = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i]
        if (m.type === 'attributes') {
          scheduleStripBrowserExtensions()
          return
        }
        if (m.addedNodes && m.addedNodes.length) {
          scheduleStripBrowserExtensions()
          return
        }
      }
    })
    try {
      _extGuardObserver.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          'data-com-igenflow-same-origin-bridge',
          'data-com-igenflow-frame-id',
          'data-immersive-translate-page-theme'
        ]
      })
    } catch (eObs) {
      _extGuardObserver = null
    }
  }

  function prepareHoverStylesForExport(root) {
    if (!root || !root.querySelectorAll) return
    var rules = []
    var nodes = root.querySelectorAll('[' + ATTR_HOVER_STYLE + ']')
    if (!nodes.length) return
    each(nodes, function (node, index) {
      var decls = node.getAttribute(ATTR_HOVER_STYLE) || ''
      if (!decls) return
      var cls = PREFIX + '-hover-' + (index + 1)
      if (node.classList) node.classList.add(cls)
      else node.className = ((node.className || '') + ' ' + cls).trim()
      rules.push('.' + cls + ':hover{' + decls + '}')
    })
    if (!rules.length) return
    var style = root.ownerDocument
      ? root.ownerDocument.createElement('style')
      : document.createElement('style')
    // P7 基线剔除（stripNonBaselineArtifacts）在本函数之后运行，head 里不在基线的 style 会被删；
    // 导出悬停样式是编辑器产物而非扩展注入，用固定 id 豁免（见 stripNonBaselineArtifacts）。
    style.id = PREFIX + '-hover-export-css'
    style.textContent = rules.join('\n')
    var head = root.querySelector('head')
    if (head) head.appendChild(style)
    else if (root.documentElement) root.documentElement.insertBefore(style, root.documentElement.firstChild)
    else root.insertBefore(style, root.firstChild)
  }

  function isEditorScript(src, editorSrc) {
    if (!src) return false
    var absolute
    try { absolute = new URL(src, window.location.href).href }
    catch (e) { absolute = src }
    return absolute === editorSrc
  }

  function stripEditorAttrsDeep(node) {
    if (!node || !node.querySelectorAll) return
    if (node.removeAttribute) {
      ;[ATTR_ORIG_STYLE, ATTR_ORIG_TEXT, ATTR_ORIG_SRC, ATTR_ORIG_ALT, ATTR_HOVER_STYLE, ATTR_MODIFIED, ATTR_HOVER_ID, ATTR_LIVE_STYLE, ATTR_DIRTY, ATTR_DIRTY_HOVER,
        'data-ve-shared-key', 'data-ve-editing', 'data-ve-prev-contenteditable', 'data-ve-tip'
      ].forEach(function (attr) { node.removeAttribute(attr) })
      if (node.classList) {
        node.classList.remove(PREFIX + '-h-preview')
        node.classList.remove(PREFIX + '-is-selected')
      }
    }
    each(node.querySelectorAll('*'), function (el) {
      ;[ATTR_ORIG_STYLE, ATTR_ORIG_TEXT, ATTR_ORIG_SRC, ATTR_ORIG_ALT, ATTR_HOVER_STYLE, ATTR_MODIFIED, ATTR_HOVER_ID, ATTR_LIVE_STYLE, ATTR_DIRTY, ATTR_DIRTY_HOVER,
        'data-ve-shared-key', 'data-ve-editing', 'data-ve-prev-contenteditable', 'data-ve-tip'
      ].forEach(function (attr) { el.removeAttribute(attr) })
      if (el.classList) {
        el.classList.remove(PREFIX + '-h-preview')
        el.classList.remove(PREFIX + '-is-selected')
      }
    })
  }

  function absolutizeCaptureUrls(root) {
    if (!root || !root.querySelectorAll) return
    each(root.querySelectorAll('img[src],source[src],video[src],audio[src]'), function (el) {
      var src = el.getAttribute('src')
      if (!src || hasPrefix(src, 'data:') || hasPrefix(src, 'blob:')) return
      try { el.setAttribute('src', new URL(src, window.location.href).href) } catch (e) {}
    })
    each(root.querySelectorAll('video[poster]'), function (el) {
      var poster = el.getAttribute('poster')
      if (!poster || hasPrefix(poster, 'data:') || hasPrefix(poster, 'blob:')) return
      try { el.setAttribute('poster', new URL(poster, window.location.href).href) } catch (e0) {}
    })
    each(root.querySelectorAll('image[href],use[href]'), function (el) {
      var href = el.getAttribute('href') || el.getAttribute('xlink:href')
      if (!href || hasPrefix(href, 'data:') || hasPrefix(href, '#')) return
      try {
        var abs = new URL(href, window.location.href).href
        el.setAttribute('href', abs)
        if (el.hasAttribute('xlink:href')) el.setAttribute('xlink:href', abs)
      } catch (e2) {}
    })
  }

  var CAPTURE_SKIP_PROPS = {
    // Paint effects that smear/corrupt when SVG foreignObject is rasterized to <img>/canvas.
    'backdrop-filter': 1,
    '-webkit-backdrop-filter': 1,
    transition: 1,
    'transition-property': 1,
    'transition-duration': 1,
    'transition-delay': 1,
    'transition-timing-function': 1,
    animation: 1,
    'animation-name': 1,
    'animation-duration': 1,
    'animation-delay': 1,
    'animation-iteration-count': 1,
    'animation-timing-function': 1,
    'animation-fill-mode': 1,
    'animation-play-state': 1,
    'caret-color': 1,
    cursor: 1,
    'pointer-events': 1,
    'user-select': 1,
    '-webkit-user-select': 1,
    resize: 1,
    outline: 1,
    'outline-color': 1,
    'outline-style': 1,
    'outline-width': 1,
    'outline-offset': 1
  }

  var CAPTURE_GENERIC_FONTS = {
    serif: 1, 'sans-serif': 1, monospace: 1, cursive: 1, fantasy: 1,
    'system-ui': 1, 'ui-sans-serif': 1, 'ui-serif': 1, 'ui-monospace': 1,
    'ui-rounded': 1, emoji: 1, math: 1, fangsong: 1,
    inherit: 1, initial: 1, unset: 1, revert: 1, 'revert-layer': 1
  }

  function waitFrames(count) {
    var n = Math.max(1, count || 1)
    return new Promise(function (resolve) {
      function tick() {
        n -= 1
        if (n <= 0) resolve()
        else window.requestAnimationFrame(tick)
      }
      window.requestAnimationFrame(tick)
    })
  }

  function waitMs(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, Math.max(0, ms || 0)) })
  }

  function parseCssLengthPx(value) {
    if (!value) return 0
    var m = String(value).trim().match(/^(-?\d*\.?\d+)(px)?$/i)
    return m ? Math.abs(parseFloat(m[1])) : 0
  }

  function softenCaptureBoxShadow(value) {
    if (!value || value === 'none') return value
    // Soften only extreme blurs; milder shadows are kept and padded into the canvas.
    return String(value).split(/,(?![^(]*\))/).map(function (layer) {
      var trimmed = layer.trim()
      if (!trimmed) return trimmed
      var inset = ''
      if (/^inset\s+/i.test(trimmed)) {
        inset = 'inset '
        trimmed = trimmed.replace(/^inset\s+/i, '')
      }
      var re = /^(-?\d*\.?\d+[a-z%]*)\s+(-?\d*\.?\d+[a-z%]*)(?:\s+(-?\d*\.?\d+[a-z%]*))?(?:\s+(-?\d*\.?\d+[a-z%]*))?/i
      var m = trimmed.match(re)
      if (!m) return layer.trim()
      function clampLen(v, isBlur) {
        if (!v) return v
        var pm = String(v).match(/^(-?\d*\.?\d+)(px)?$/i)
        if (pm && Math.abs(parseFloat(pm[1])) > 48) {
          return (isBlur ? '24' : '0') + (pm[2] || 'px')
        }
        return v
      }
      var rest = trimmed.slice(m[0].length).trim()
      var out = inset + m[1] + ' ' + m[2]
      if (m[3]) out += ' ' + clampLen(m[3], true)
      if (m[4]) out += ' ' + clampLen(m[4], false)
      if (rest) out += ' ' + rest
      return out
    }).join(', ')
  }

  function shadowBleedFromValue(value) {
    if (!value || value === 'none') return 0
    var bleed = 0
    String(value).split(/,(?![^(]*\))/).forEach(function (layer) {
      var trimmed = layer.trim().replace(/^inset\s+/i, '')
      if (!trimmed) return
      var parts = trimmed.match(/-?\d*\.?\d+[a-z%]*/gi) || []
      if (parts.length < 2) return
      var ox = parseCssLengthPx(parts[0])
      var oy = parseCssLengthPx(parts[1])
      var blur = parseCssLengthPx(parts[2])
      var spread = parseCssLengthPx(parts[3])
      bleed = Math.max(bleed, Math.ceil(ox + blur + spread), Math.ceil(oy + blur + spread))
    })
    return bleed
  }

  function estimateCaptureBleed(node) {
    var maxBleed = 0
    function walk(el) {
      if (!el || el.nodeType !== 1) return
      try {
        var style = getComputedStyle(el)
        maxBleed = Math.max(
          maxBleed,
          shadowBleedFromValue(style.getPropertyValue('box-shadow')),
          shadowBleedFromValue(style.getPropertyValue('text-shadow'))
        )
        var filterVal = style.getPropertyValue('filter')
        if (filterVal && /drop-shadow\(/i.test(filterVal)) {
          String(filterVal).replace(/drop-shadow\(([^)]*)\)/gi, function (_, inner) {
            maxBleed = Math.max(maxBleed, shadowBleedFromValue(inner))
            return _
          })
        }
      } catch (err) {}
      each(el.children, walk)
    }
    walk(node)
    return Math.min(64, maxBleed)
  }

  function fetchUrlAsDataURL(url) {
    if (!url || hasPrefix(url, 'data:') || hasPrefix(url, 'blob:')) return Promise.resolve(url || '')
    return fetch(url, { credentials: 'include', mode: 'cors' }).then(function (res) {
      if (!res.ok) throw new Error('fetch failed')
      return res.blob()
    }).then(function (blob) {
      return new Promise(function (resolve, reject) {
        var reader = new FileReader()
        reader.onload = function () { resolve(String(reader.result || '')) }
        reader.onerror = function () { reject(new Error('read failed')) }
        reader.readAsDataURL(blob)
      })
    }).catch(function () { return '' })
  }

  function extractCssUrls(value) {
    var out = []
    String(value || '').replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, function (_, _q, raw) {
      var url = String(raw || '').trim()
      if (url && out.indexOf(url) === -1) out.push(url)
      return _
    })
    return out
  }

  function rewriteCssUrls(value, urlMap) {
    if (!value || !urlMap) return value
    return String(value).replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, function (all, q, raw) {
      var abs = raw
      try { abs = new URL(raw, window.location.href).href } catch (e) {}
      var data = urlMap[raw] || urlMap[abs]
      if (!data) return all
      return 'url("' + data + '")'
    })
  }

  function parseFontFamilyList(value) {
    var out = []
    String(value || '').split(',').forEach(function (part) {
      var name = part.trim().replace(/^['"]|['"]$/g, '')
      if (!name || CAPTURE_GENERIC_FONTS[name.toLowerCase()]) return
      if (out.indexOf(name) === -1) out.push(name)
    })
    return out
  }

  function collectCaptureFontFamilies(node) {
    var map = {}
    function add(ff) {
      parseFontFamilyList(ff).forEach(function (name) {
        map[name.toLowerCase()] = name
      })
    }
    function walk(el) {
      if (!el || el.nodeType !== 1) return
      try {
        var style = getComputedStyle(el)
        add(style.getPropertyValue('font-family'))
        try { add(getComputedStyle(el, '::before').getPropertyValue('font-family')) } catch (e1) {}
        try { add(getComputedStyle(el, '::after').getPropertyValue('font-family')) } catch (e2) {}
      } catch (err) {}
      each(el.children, walk)
    }
    walk(node)
    return map
  }

  function collectFontFaceRuleTexts(familyMap) {
    var texts = []
    var sheets
    try { sheets = document.styleSheets } catch (e) { return texts }
    each(sheets, function (sheet) {
      var rules
      try { rules = sheet.cssRules || sheet.rules } catch (cors) { return }
      if (!rules) return
      each(rules, function (rule) {
        try {
          if (!rule || rule.type !== 5) return // CSSRule.FONT_FACE_RULE
          var cssText = rule.cssText || ''
          var fam = ''
          try { fam = rule.style && rule.style.getPropertyValue('font-family') } catch (e2) {}
          if (!fam) {
            var m = cssText.match(/font-family\s*:\s*([^;]+)/i)
            if (m) fam = m[1]
          }
          fam = String(fam || '').trim().replace(/^['"]|['"]$/g, '')
          if (!fam || !familyMap[fam.toLowerCase()]) return
          if (texts.indexOf(cssText) === -1) texts.push(cssText)
        } catch (e3) {}
      })
    })
    return texts
  }

  function buildCaptureFontCss(node) {
    var familyMap = collectCaptureFontFamilies(node)
    var ruleTexts = collectFontFaceRuleTexts(familyMap)
    if (!ruleTexts.length) return Promise.resolve('')
    var urlSet = []
    each(ruleTexts, function (cssText) {
      extractCssUrls(cssText).forEach(function (u) {
        if (!u || hasPrefix(u, 'data:') || hasPrefix(u, 'blob:')) return
        var abs = u
        try { abs = new URL(u, window.location.href).href } catch (e) {}
        if (urlSet.indexOf(abs) === -1) urlSet.push(abs)
      })
    })
    return Promise.all(urlSet.map(function (url) {
      return fetchUrlAsDataURL(url).then(function (data) {
        return { url: url, data: data }
      })
    })).then(function (rows) {
      var urlMap = {}
      each(rows, function (row) {
        if (row && row.data) urlMap[row.url] = row.data
      })
      return ruleTexts.map(function (cssText) {
        return rewriteCssUrls(cssText, urlMap)
      }).join('\n')
    })
  }

  function collectCaptureAssetUrls(node) {
    var urls = []
    function add(u) {
      if (!u || hasPrefix(u, 'data:') || hasPrefix(u, 'blob:') || hasPrefix(u, '#')) return
      var abs = u
      try { abs = new URL(u, window.location.href).href } catch (e) {}
      if (urls.indexOf(abs) === -1) urls.push(abs)
    }
    function walk(el) {
      if (!el || el.nodeType !== 1) return
      if (el.tagName === 'IMG' || el.tagName === 'SOURCE' || el.tagName === 'VIDEO' || el.tagName === 'AUDIO') {
        add(el.currentSrc || el.getAttribute('src'))
      }
      if (el.tagName === 'VIDEO') add(el.getAttribute('poster'))
      if (el.tagName === 'IMAGE' || el.tagName === 'USE') {
        add(el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href'))
      }
      try {
        var style = getComputedStyle(el)
        ;['background-image', 'border-image-source', 'list-style-image', 'mask-image', '-webkit-mask-image'].forEach(function (prop) {
          extractCssUrls(style.getPropertyValue(prop)).forEach(add)
        })
        ;['::before', '::after'].forEach(function (pseudo) {
          try {
            var ps = getComputedStyle(el, pseudo)
            ;['background-image', 'border-image-source', 'list-style-image', 'mask-image', '-webkit-mask-image', 'content'].forEach(function (prop) {
              extractCssUrls(ps.getPropertyValue(prop)).forEach(add)
            })
          } catch (ePseudo) {}
        })
      } catch (err) {}
      each(el.children, walk)
    }
    walk(node)
    return urls
  }

  function buildCaptureUrlMap(node) {
    var urls = collectCaptureAssetUrls(node)
    if (!urls.length) return Promise.resolve({})
    return Promise.all(urls.map(function (url) {
      return fetchUrlAsDataURL(url).then(function (data) {
        return { url: url, data: data }
      })
    })).then(function (rows) {
      var map = {}
      each(rows, function (row) {
        if (row && row.data) map[row.url] = row.data
      })
      return map
    })
  }

  function resolveCaptureMappedUrl(raw, urlMap) {
    if (!raw || !urlMap) return ''
    if (hasPrefix(raw, 'data:') || hasPrefix(raw, 'blob:')) return raw
    var abs = raw
    try { abs = new URL(raw, window.location.href).href } catch (e) {}
    return urlMap[raw] || urlMap[abs] || ''
  }

  function applyCaptureUrlMap(source, clone, urlMap) {
    if (!source || !clone || !urlMap) return
    if (source.nodeType !== 1 || clone.nodeType !== 1) return
    if (source.tagName === 'IMG' || source.tagName === 'SOURCE' || source.tagName === 'VIDEO' || source.tagName === 'AUDIO') {
      var liveSrc = source.currentSrc || source.getAttribute('src') || ''
      var mapped = resolveCaptureMappedUrl(liveSrc, urlMap) || resolveCaptureMappedUrl(clone.getAttribute('src'), urlMap)
      if (mapped) clone.setAttribute('src', mapped)
    }
    if (source.tagName === 'VIDEO') {
      var posterMapped = resolveCaptureMappedUrl(source.getAttribute('poster') || clone.getAttribute('poster'), urlMap)
      if (posterMapped) clone.setAttribute('poster', posterMapped)
    }
    if (source.tagName === 'IMAGE' || source.tagName === 'USE') {
      var href = source.getAttribute('href') || source.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ||
        clone.getAttribute('href') || clone.getAttribute('xlink:href')
      var hrefMapped = resolveCaptureMappedUrl(href, urlMap)
      if (hrefMapped) {
        clone.setAttribute('href', hrefMapped)
        if (clone.hasAttribute('xlink:href')) clone.setAttribute('xlink:href', hrefMapped)
      }
    }
    var sKids = source.children
    var cKids = clone.children
    var n = Math.min(sKids.length, cKids.length)
    var i
    for (i = 0; i < n; i++) applyCaptureUrlMap(sKids[i], cKids[i], urlMap)
  }

  function syncCaptureFormState(source, clone) {
    if (!source || !clone || source.nodeType !== 1 || clone.nodeType !== 1) return
    var tag = source.tagName
    if (tag === 'INPUT') {
      var type = String(source.type || '').toLowerCase()
      if (type === 'checkbox' || type === 'radio') {
        if (source.checked) clone.setAttribute('checked', '')
        else clone.removeAttribute('checked')
      } else {
        clone.setAttribute('value', source.value)
      }
    } else if (tag === 'TEXTAREA') {
      clone.textContent = source.value
    } else if (tag === 'SELECT') {
      var sOpts = source.options || []
      var cOpts = clone.options || []
      var oi
      for (oi = 0; oi < Math.min(sOpts.length, cOpts.length); oi++) {
        if (sOpts[oi].selected) cOpts[oi].setAttribute('selected', '')
        else cOpts[oi].removeAttribute('selected')
      }
    }
    var sKids = source.children
    var cKids = clone.children
    var n = Math.min(sKids.length, cKids.length)
    var i
    for (i = 0; i < n; i++) syncCaptureFormState(sKids[i], cKids[i])
  }

  function pseudoContentText(raw, source) {
    var content = String(raw || '').trim()
    if (!content || content === 'none' || content === 'normal') return null
    var m = content.match(/^(['"])([\s\S]*)\1$/)
    if (m) return m[2]
    var attrM = content.match(/^attr\(\s*(['"]?)([^)'"]+)\1\s*\)$/i)
    if (attrM && source && source.getAttribute) {
      return source.getAttribute(attrM[2].trim()) || ''
    }
    return null
  }

  function styleObjectToCssText(styleLike, urlMap) {
    if (!styleLike) return ''
    var cssText = ''
    var i
    for (i = 0; i < styleLike.length; i++) {
      var prop = styleLike[i]
      if (CAPTURE_SKIP_PROPS[prop] || prop === 'content') continue
      var val = styleLike.getPropertyValue(prop)
      if (prop === 'box-shadow' || prop === '-webkit-box-shadow' || prop === 'text-shadow') {
        val = softenCaptureBoxShadow(val)
      } else if (/url\(/i.test(val)) {
        val = rewriteCssUrls(val, urlMap)
        if (/url\(/i.test(val) && !/url\(\s*['"]?data:/i.test(val)) {
          if (/^(background|background-image|border-image|border-image-source|list-style-image|mask-image|-webkit-mask-image)$/i.test(prop)) {
            val = 'none'
          }
        }
      }
      cssText += prop + ':' + val + ';'
    }
    cssText += 'transition:none;animation:none;outline:none;'
    return cssText
  }

  function injectPseudoElement(source, clone, which, urlMap) {
    var pseudoStyle
    try { pseudoStyle = getComputedStyle(source, which) } catch (e) { return }
    if (!pseudoStyle) return
    var text = pseudoContentText(pseudoStyle.getPropertyValue('content'), source)
    if (text == null) return
    var span = document.createElement('span')
    span.setAttribute('data-ve-pseudo', which)
    span.setAttribute('style', styleObjectToCssText(pseudoStyle, urlMap))
    span.textContent = text
    if (which === '::before') clone.insertBefore(span, clone.firstChild)
    else clone.appendChild(span)
  }

  function expandPseudoElements(source, clone, urlMap) {
    if (!source || !clone || source.nodeType !== 1 || clone.nodeType !== 1) return
    var sKids = source.children
    var cKids = clone.children
    var n = Math.min(sKids.length, cKids.length)
    var i
    for (i = 0; i < n; i++) expandPseudoElements(sKids[i], cKids[i], urlMap)
    injectPseudoElement(source, clone, '::before', urlMap)
    injectPseudoElement(source, clone, '::after', urlMap)
  }

  function inlineComputedStyles(source, clone, urlMap) {
    if (!source || !clone || source.nodeType !== 1 || clone.nodeType !== 1) return
    try {
      var computed = getComputedStyle(source)
      var cssText = styleObjectToCssText(computed, urlMap)
      // Avoid double-painting filters that often smear in foreignObject rasterization.
      var filterVal = computed.getPropertyValue('filter')
      if (filterVal && filterVal !== 'none' && /blur\(/i.test(filterVal)) {
        cssText += 'filter:none;'
      }
      cssText += 'backdrop-filter:none;-webkit-backdrop-filter:none;'
      clone.setAttribute('style', cssText)
    } catch (err) {}
    var sKids = source.children
    var cKids = clone.children
    var n = Math.min(sKids.length, cKids.length)
    var i
    for (i = 0; i < n; i++) inlineComputedStyles(sKids[i], cKids[i], urlMap)
  }

  function canvasToCaptureImage(sourceCanvas, styleText) {
    var img = document.createElement('img')
    try { img.setAttribute('src', sourceCanvas.toDataURL('image/png')) } catch (err) { return null }
    if (styleText) img.setAttribute('style', styleText)
    img.width = sourceCanvas.width
    img.height = sourceCanvas.height
    return img
  }

  function replaceCaptureCanvases(source, clone) {
    if (!source || !clone) return clone
    if (source.tagName === 'CANVAS' && clone.tagName === 'CANVAS') {
      var img = canvasToCaptureImage(source, clone.getAttribute('style') || '')
      if (!img) return clone
      if (clone.parentNode) clone.parentNode.replaceChild(img, clone)
      return img
    }
    var sKids = source.children
    var cKids = clone.children
    var n = Math.min(sKids.length, cKids.length)
    var i
    for (i = n - 1; i >= 0; i--) replaceCaptureCanvases(sKids[i], cKids[i])
    return clone
  }

  function canvasFromSvgMarkup(svgText, width, height) {
    return new Promise(function (resolve, reject) {
      // Prefer data: over blob: — Chromium taints canvas when drawing SVG-as-image
      // loaded from a blob: URL that contains foreignObject HTML.
      var url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText)
      var img = new Image()
      img.onload = function () {
        try {
          var canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          var ctx = canvas.getContext('2d')
          ctx.drawImage(img, 0, 0, width, height)
          if (canvas.toBlob) {
            canvas.toBlob(function (out) {
              if (out) resolve(out)
              else reject(new Error('toBlob failed'))
            }, 'image/png')
          } else {
            var dataUrl = canvas.toDataURL('image/png')
            var bin = atob(dataUrl.split(',')[1] || '')
            var arr = new Uint8Array(bin.length)
            for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i)
            resolve(new Blob([arr], { type: 'image/png' }))
          }
        } catch (drawErr) {
          reject(drawErr)
        }
      }
      img.onerror = function () { reject(new Error('svg image failed')) }
      img.src = url
    })
  }

  function withCaptureChromeHidden(run) {
    var restores = []
    function hideEl(el) {
      if (!el || !el.style) return
      restores.push({ el: el, visibility: el.style.visibility })
      el.style.visibility = 'hidden'
    }
    hideEl(dom.root)
    hideEl(dom.toggle)

    var html = document.documentElement
    var hadShowChanges = html.classList.contains(PREFIX + '-show-changes')
    if (hadShowChanges) html.classList.remove(PREFIX + '-show-changes')

    var previewNodes = []
    each(document.querySelectorAll('.' + PREFIX + '-h-preview, .' + PREFIX + '-is-selected'), function (node) {
      previewNodes.push(node)
      node.classList.remove(PREFIX + '-h-preview')
      node.classList.remove(PREFIX + '-is-selected')
    })

    function restore() {
      each(restores, function (item) {
        item.el.style.visibility = item.visibility || ''
      })
      if (hadShowChanges) html.classList.add(PREFIX + '-show-changes')
      each(previewNodes, function (node) {
        if (!node || !node.classList) return
        if (state.selected === node) node.classList.add(PREFIX + '-is-selected')
      })
    }

    return waitFrames(2)
      .then(function () { return waitMs(80) })
      .then(function () { return run() })
      .then(function (result) {
        restore()
        return result
      }, function (err) {
        restore()
        throw err
      })
  }

  function captureElementToPng(node) {
    return new Promise(function (resolve, reject) {
      if (!node || node.nodeType !== 1) {
        reject(new Error('invalid node'))
        return
      }
      var fontsReady = (document.fonts && document.fonts.ready)
        ? document.fonts.ready.catch(function () {})
        : Promise.resolve()

      try {
        if (node.scrollIntoView) {
          node.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' })
        }
      } catch (scrollErr) {
        try { node.scrollIntoView(true) } catch (e2) {}
      }

      fontsReady
        .then(function () { return waitFrames(2) })
        .then(function () {
          return Promise.all([buildCaptureUrlMap(node), buildCaptureFontCss(node)])
        })
        .then(function (pack) {
          var urlMap = pack[0] || {}
          var fontCss = pack[1] || ''
          var rect = node.getBoundingClientRect()
          var w = Math.max(1, Math.ceil(rect.width))
          var h = Math.max(1, Math.ceil(rect.height))
          var pad = estimateCaptureBleed(node)
          var totalW = w + pad * 2
          var totalH = h + pad * 2
          // Match DevTools node screenshots more closely: use full DPR (soft-cap for memory).
          var scale = Math.min(3, Math.max(1, window.devicePixelRatio || 1))
          var outW = Math.max(1, Math.round(totalW * scale))
          var outH = Math.max(1, Math.round(totalH * scale))
          var clone = node.cloneNode(true)
          stripEditorAttrsDeep(clone)
          syncCaptureFormState(node, clone)
          applyCaptureUrlMap(node, clone, urlMap)
          inlineComputedStyles(node, clone, urlMap)
          clone = replaceCaptureCanvases(node, clone) || clone
          expandPseudoElements(node, clone, urlMap)
          absolutizeCaptureUrls(clone)
          applyCaptureUrlMap(node, clone, urlMap)

          clone.style.margin = '0'
          clone.style.position = 'relative'
          clone.style.left = 'auto'
          clone.style.top = 'auto'
          clone.style.right = 'auto'
          clone.style.bottom = 'auto'
          clone.style.transform = 'none'
          clone.style.animation = 'none'
          clone.style.transition = 'none'
          clone.style.backdropFilter = 'none'
          clone.style.webkitBackdropFilter = 'none'
          clone.style.outline = 'none'
          clone.style.width = w + 'px'
          clone.style.height = h + 'px'
          clone.style.maxWidth = w + 'px'
          clone.style.maxHeight = h + 'px'
          clone.style.boxSizing = 'border-box'
          // Keep shadows/filters visible; outer wrapper clips to padded bounds.
          clone.style.overflow = 'visible'

          var wrap = document.createElement('div')
          wrap.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml')
          wrap.setAttribute(
            'style',
            'width:' + totalW + 'px;height:' + totalH + 'px;margin:0;padding:' + pad +
            'px;overflow:hidden;box-sizing:border-box;background:transparent;position:relative;'
          )
          if (fontCss) {
            var styleEl = document.createElement('style')
            styleEl.textContent = fontCss
            wrap.appendChild(styleEl)
          }
          wrap.appendChild(clone)

          var xhtml = new XMLSerializer().serializeToString(wrap)
          if (xhtml.indexOf('xmlns=') === -1) {
            xhtml = xhtml.replace(/^<([^\s>]+)/, '<$1 xmlns="http://www.w3.org/1999/xhtml"')
          }
          var svg =
            '<svg xmlns="http://www.w3.org/2000/svg" width="' + outW +
            '" height="' + outH + '" viewBox="0 0 ' + totalW + ' ' + totalH + '">' +
            '<foreignObject x="0" y="0" width="' + totalW + '" height="' + totalH + '">' +
            xhtml +
            '</foreignObject></svg>'
          return canvasFromSvgMarkup(svg, outW, outH)
        })
        .then(resolve, reject)
    })
  }

  function captureSelectedAsImage() {
    if (!state.active) return
    if (!state.selected) {
      showToast(t('请先选中要截取的元素'))
      return
    }
    finishTextEdit({ silent: true })
    hideHoverTip()
    hideTbTip()
    hideOv(dom.hoverOv)
    hideOv(dom.selOv)
    clearSharedOverlays()
    var target = state.selected
    showToast(t('正在截取图片…'))
    withCaptureChromeHidden(function () {
      return captureElementToPng(target)
    }).then(function (blob) {
      downloadBlob(blob, 'element-' + Date.now() + '.png', t('图片已保存'))
      if (navigator.clipboard && window.ClipboardItem) {
        try {
          navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).catch(function () {})
        } catch (clipErr) {}
      }
      updateSelOverlay()
    }).catch(function () {
      showToast(t('截取失败，请重试'))
      updateSelOverlay()
    })
  }

  function copyHTML() {
    finishTextEdit()
    var html = isSitePreviewSession() ? exportSiteHTML() : exportHTML()
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(html).then(
        function () { showToast(t('已复制到剪贴板')) },
        function () { fallbackCopy(html) }
      )
    } else { fallbackCopy(html) }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea')
    ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
    ta.setAttribute('readonly', '')
    document.body.appendChild(ta); ta.select()
    if (ta.setSelectionRange) ta.setSelectionRange(0, ta.value.length)
    try { document.execCommand('copy'); showToast(t('已复制到剪贴板')) }
    catch (e) { showToast(t('复制失败，请手动选择导出的 HTML')) }
    removeNode(ta)
  }

  function downloadHTMLCopy() {
    finishTextEdit()
    var html = isSitePreviewSession() ? exportSiteHTML() : exportHTML()
    var blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    var pageName = ''
    try {
      pageName = document.documentElement.getAttribute('data-ve-site-page') || ''
    } catch (eName) {}
    var name = pageName
      ? String(pageName.split('/').pop() || 'page').replace(/(\.html?)$/i, '') + '-copy-' + Date.now() + '.html'
      : (state.fileHandleName
        ? String(state.fileHandleName).replace(/(\.html?)$/i, '') + '-copy-' + Date.now() + '.html'
        : ('page-' + Date.now() + '.html'))
    downloadBlob(blob, name, t('HTML 已下载'))
  }

  function saveHTML(opts) {
    opts = opts || {}
    if (isSitePreviewSession()) {
      finishTextEdit()
      var siteHtml = exportSiteHTML()
      // Request directory write in this click stack when possible, then ask the shell to write.
      ensureSiteWritePermission().then(function (ok) {
        updateSaveButtonLabel()
        if (!ok && window.__veSiteDirHandle) {
          showToast(t('已取消写入授权，请再点保存重试'))
          return
        }
        if (!postSiteShell('save-html', { html: siteHtml, requestWrite: true })) {
          showToast(t('无法联系站点壳，请用顶栏保存或下载'))
          return
        }
        showToast(ok || window.__veSiteWritable
          ? t('正在写回站点文件…')
          : t('请在弹窗中允许编辑此文件夹'))
      })
      return
    }
    if (isStandaloneCssSession() && (standaloneDirtyPaths().length || opts.forceStandalone)) {
      saveStandaloneSiteFiles()
      return
    }
    // Bridge restore is sync — do it again here in case init race left handle empty.
    if (!state.fileHandle) restoreFileHandleSyncFromBridge()
    if (!state.fileHandleName) state.fileHandleName = rememberedFileHandleName()

    var suggestedName = (state.fileHandleName || rememberedFileHandleName() || 'page.html').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    if (!/\.html?$/i.test(suggestedName)) suggestedName += '.html'
    var handle = state.fileHandle
    var forcePicker = !!(opts.forcePicker || state.saveForcePicker)

    function writeToHandle(target, html) {
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' })
      return target.createWritable().then(function (writable) {
        return writable.write(blob).then(function () { return writable.close() })
      })
    }

    function markSaved(target, overwritten) {
      state.saveForcePicker = false
      return bindFileHandle(target, true).then(function () {
        try { upsertWorkbenchSessionFromEditor() } catch (eSave) {}
        var name = state.fileHandleName ? ' · ' + state.fileHandleName : ''
        showToast((overwritten ? t('已覆盖原文件') : t('已保存到所选位置')) + name)
      })
    }

    // Must run inside the click stack. After a failed in-place write we arm
    // saveForcePicker and ask for a second click — opening the picker in a
    // .then() loses the user gesture and Chrome aborts it.
    function openSaveAs(html) {
      state.saveForcePicker = false
      if (!supportsSaveFilePicker()) {
        downloadBlob(
          new Blob([html], { type: 'text/html;charset=utf-8' }),
          suggestedName,
          t('当前环境无法写回文件，已改为下载')
        )
        return
      }
      var pickStartedAt = Date.now()
      var pickPromise
      try {
        pickPromise = window.showSaveFilePicker({
          suggestedName: suggestedName,
          types: [{
            description: 'HTML',
            accept: { 'text/html': ['.html', '.htm'] }
          }]
        })
      } catch (errPickSync) {
        downloadBlob(
          new Blob([html], { type: 'text/html;charset=utf-8' }),
          suggestedName,
          t('当前环境无法写回文件，已改为下载')
        )
        return
      }
      pickPromise.then(function (picked) {
        return writeToHandle(picked, html).then(function () {
          var sameName = !!(handle && picked && handle.name && picked.name && handle.name === picked.name)
          return markSaved(picked, sameName)
        })
      }).catch(function (err) {
        if (err && err.name === 'AbortError') {
          // Instant abort ≈ dialog never appeared; slower ≈ user closed it.
          showToast(
            Date.now() - pickStartedAt < 120
              ? t('未能打开另存为，请再试一次')
              : t('已取消保存'),
            2600
          )
          return
        }
        showToast(t('保存失败，请重试'))
      })
    }

    // Only after createWritable failed: next Save click opens Save As.
    function armSaveAsRetry(msg) {
      state.fileHandleWritable = false
      state.saveForcePicker = true
      updateSaveButtonLabel()
      showToast(msg || t('写入授权未通过，请再点保存并选中原文件替换'), 2800)
    }

    function authCancelled() {
      state.fileHandleWritable = false
      state.saveForcePicker = false
      updateSaveButtonLabel()
      // Do not force Save As on the next click — retry requestPermission instead.
      showToast(t('已取消写入授权，请再点保存重试'), 2800)
    }

    var html
    try {
      finishTextEdit()
      html = exportHTML({ keepEditorScript: true })
    } catch (errHtml) {
      showToast(t('保存失败，请重试'))
      return
    }

    // file:// / no picker: Save control is hidden; if still invoked, same as Download.
    if (!canShowSaveButton()) {
      downloadHTMLCopy()
      return
    }

    // Second click after a failed overwrite, or explicit Save As.
    if (forcePicker || !handle) {
      if (!handle && !forcePicker) {
        showToast(
          suggestedName && suggestedName !== 'page.html'
            ? (t('无法直接覆盖原文件，请另存为并选中原文件替换') + ' · ' + suggestedName)
            : t('未绑定可写回的原文件，请另存为（选中原文件可覆盖）'),
          2600
        )
      }
      openSaveAs(html)
      return
    }

    // Best path: overwrite the exact FileSystemFileHandle from open.
    var authPromise
    try {
      authPromise = typeof handle.requestPermission === 'function'
        ? handle.requestPermission({ mode: 'readwrite' })
        : Promise.resolve('granted')
    } catch (errAuth) {
      authPromise = Promise.resolve('denied')
    }
    Promise.resolve(authPromise).then(function (status) {
      if (status !== 'granted') {
        authCancelled()
        return
      }
      return writeToHandle(handle, html).then(function () {
        return markSaved(handle, true)
      }).catch(function () {
        armSaveAsRetry()
      })
    }).catch(function () {
      authCancelled()
    })
  }

  // Back-compat alias for older shortcuts / external hooks.
  function downloadHTML() { saveHTML({ forcePicker: true }) }

  function downloadBlob(blob, filename, successText) {
    if (navigator.msSaveOrOpenBlob) {
      navigator.msSaveOrOpenBlob(blob, filename)
      showToast(successText || t('HTML 已保存'))
      return
    }
    if (!window.URL || !URL.createObjectURL) {
      showToast(t('当前浏览器不支持直接保存，请先复制 HTML'))
      return
    }
    var url = URL.createObjectURL(blob)
    var a = document.createElement('a'); a.href = url
    a.download = filename
    a.setAttribute('data-ve-ui', '1')
    a.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0'
    document.body.appendChild(a)
    try {
      if ('download' in a) {
        a.click()
      } else {
        window.open(url, '_blank')
      }
    } catch (e) {
      window.location.href = url
    }
    setTimeout(function () {
      removeNode(a)
      URL.revokeObjectURL(url)
    }, 1000)
    showToast(successText || t('HTML 已保存'))
  }

  function goToPageIndex(index) {
    refreshPages()
    if (!state.pages.length) return
    index = Math.max(0, Math.min(state.pages.length - 1, index))
    var previous = state.currentPage
    var page = state.pages[index]
    deselectElement()
    if (state.pageMode === 'runtime') {
      var delta = index - previous
      var step = delta > 0 ? 1 : -1
      for (var i = 0; i < Math.abs(delta); i++) activateRuntimePage(step)
    } else if (state.pageMode === 'slide' && page.node) {
      activateStackedPage(index)
    } else if (page.node) {
      page.node.scrollIntoView({ behavior: 'auto', block: 'start', inline: 'start' })
    } else if (page.scroller) {
      page.scroller.scrollTo({ left: page.x, top: page.y || 0, behavior: 'auto' })
    } else {
      window.scrollTo({ left: page.x, top: page.y || 0, behavior: 'auto' })
    }
    state.currentPage = index
    updatePagerState()
    onScrollResize()
  }

  // ========== Keyboard ==========

  function isUndoRedoKey(e, letter) {
    var lower = e.key && e.key.length === 1 ? e.key.toLowerCase() : ''
    var code = e.code || ''
    return lower === letter || code === 'Key' + letter.toUpperCase()
  }

  function onKeyDown(e) {
    var key = e.key
    var lower = key.length === 1 ? key.toLowerCase() : key
    var altShift = e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey
    var cmdOrCtrl = (e.metaKey || e.ctrlKey) && !e.altKey

    if (cmdOrCtrl && isUndoRedoKey(e, 'z') && !e.shiftKey) {
      // Inline text editing: keep native contenteditable undo.
      if (state.textEditing) return
      // Panel inputs with no editor history: allow native field undo.
      if (isTypingTarget(e.target) && !state.history.length) return
      e.preventDefault()
      e.stopPropagation()
      endHistoryGesture()
      if (document.activeElement && isTypingTarget(document.activeElement) && document.activeElement.blur) {
        document.activeElement.blur()
      }
      undo()
      return
    }
    if (cmdOrCtrl && (isUndoRedoKey(e, 'y') || (isUndoRedoKey(e, 'z') && e.shiftKey))) {
      if (state.textEditing) return
      if (isTypingTarget(e.target) && !state.future.length) return
      e.preventDefault()
      e.stopPropagation()
      endHistoryGesture()
      if (document.activeElement && isTypingTarget(document.activeElement) && document.activeElement.blur) {
        document.activeElement.blur()
      }
      redo()
      return
    }

    // Common shortcuts (also available outside edit mode)
    if (altShift && lower === 'i') { e.preventDefault(); toggleEdit(); return }
    if (altShift && lower === 'e') {
      e.preventDefault()
      if (!state.active) enterEdit({ silent: true })
      toggleLayoutPanel()
      return
    }
    if (altShift && lower === 'p') {
      e.preventDefault()
      if (!state.active) enterEdit({ silent: true })
      togglePanelTab()
      return
    }
    if (altShift && lower === 'v') {
      e.preventDefault()
      if (!state.active) enterEdit({ silent: true })
      toggleShowStyleChanges()
      return
    }

    if (!state.active) return

    if (key === 'Escape') {
      e.preventDefault()
      if (colorPickerState.open) { closeColorPopover(); return }
      state.dragging ? cancelDrag() : (state.textEditing ? finishTextEdit() : (state.selected ? deselectElement() : exitEdit()))
      return
    }

    if (state.textEditing || isTypingTarget(e.target)) return

    // Single-key shortcuts (inspect mode, not typing)
    if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      if (lower === 'e') { e.preventDefault(); toggleLayoutPanel(); return }
      if (lower === 'p') { e.preventDefault(); togglePanelTab(); return }
      if (lower === 'i') { e.preventDefault(); toggleEdit(); return }
      if (lower === 'v') { e.preventDefault(); toggleShowStyleChanges(); return }
    }

    // Arrow navigation after selection
    if (state.selected && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (key === 'ArrowUp') { e.preventDefault(); navigateStructureSibling(-1); return }
      if (key === 'ArrowDown') { e.preventDefault(); navigateStructureSibling(1); return }
      if ((key === 'ArrowLeft' || key === 'ArrowRight') && (state.layoutOpen || state.dragMode)) {
        e.preventDefault()
        moveBlock(state.selected, key === 'ArrowLeft' ? -1 : 1)
        return
      }
    }

    // Alt+Shift secondary shortcuts (active edit mode)
    if (altShift && lower === 't') { e.preventDefault(); toggleTextEdit(); return }
    if (altShift && lower === 'd') { e.preventDefault(); toggleDragMode(); return }
    if (altShift && key === 'ArrowLeft' && hasUsablePager()) { e.preventDefault(); goPage(-1); return }
    if (altShift && key === 'ArrowRight' && hasUsablePager()) { e.preventDefault(); goPage(1); return }
    if (altShift && lower === 'c') { e.preventDefault(); copyHTML(); return }
    if (altShift && lower === 's') {
      e.preventDefault()
      if (canShowSaveButton()) downloadHTML()
      else downloadHTMLCopy()
      return
    }
  }

  // ========== Init ==========

  var BAIDU_HM_ID = 'c8286c119d7b1a411699d3c750aee9fd'

  function injectBaiduAnalytics() {
    try {
      if (document.querySelector('script[src*="hm.baidu.com/hm.js?' + BAIDU_HM_ID + '"]')) return
      window._hmt = window._hmt || []
      var hm = document.createElement('script')
      hm.src = 'https://hm.baidu.com/hm.js?' + BAIDU_HM_ID
      hm.setAttribute('data-ve', '1')
      hm.async = true
      var first = document.getElementsByTagName('script')[0]
      if (first && first.parentNode) first.parentNode.insertBefore(hm, first)
      else (document.head || document.documentElement).appendChild(hm)
    } catch (e) {}
  }

  function init() {
    if (document.getElementById(PREFIX + '-root')) return
    // Restore handle before toolbar exists so the first Save can overwrite.
    restoreFileHandleSyncFromBridge()
    // Drop extension-injected DOM/CSS as it appears so Save cannot pick it up.
    bindBrowserExtensionGuard()
    injectBaiduAnalytics()
    injectCSS()
    createUI()
    state.toolbarPos = loadToolbarPos()
    state.panelSide = loadPanelSide() || 'right'
    applyPanelSide()
    if (isSitePreviewSession()) {
      window.addEventListener('message', onSiteHostMessage)
      bindSitePreviewLinkInterception()
      // Ask host to resend directory handle after toolbar is ready (no permission prompt).
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ source: 'pageeditor-site', type: 'ping-context' }, '*')
        }
      } catch (ePing) {}
      updateSaveButtonLabel()
    } else {
      tryInitStandaloneSiteCss()
    }
    try {
      var draft = readPageDraft()
      if (draft) {
        clearPageDraft()
        try { sessionStorage.removeItem(PREFIX + '-auto-edit') } catch (eAuto) {}
        applyPageDraft(draft)
      } else {
        var savedHistory = sessionStorage.getItem(PREFIX + '-history')
        if (savedHistory) state.history = JSON.parse(savedHistory) || []
        var savedFuture = sessionStorage.getItem(PREFIX + '-future')
        if (savedFuture) state.future = JSON.parse(savedFuture) || []
        sessionStorage.removeItem(PREFIX + '-history')
        sessionStorage.removeItem(PREFIX + '-future')
        if (sessionStorage.getItem(PREFIX + '-shared-scope') === '1') {
          state.sharedScopeEnabled = true
          sessionStorage.removeItem(PREFIX + '-shared-scope')
        }
        var savedTab = sessionStorage.getItem(PREFIX + '-panel-tab')
        if (savedTab === 'style' || savedTab === 'code') {
          state.panelTab = savedTab
          sessionStorage.removeItem(PREFIX + '-panel-tab')
        }
        var restoreSel = ''
        try {
          restoreSel = sessionStorage.getItem(PREFIX + '-restore-selection') || ''
          sessionStorage.removeItem(PREFIX + '-restore-selection')
        } catch (eSel) {}
        sessionStorage.removeItem(PREFIX + '-auto-layout')
        if (sessionStorage.getItem(PREFIX + '-auto-edit') === '1') {
          sessionStorage.removeItem(PREFIX + '-auto-edit')
          setTimeout(function () {
            // Site preview (writable or read-only): show the interaction tip.
            // Single-file / workbench auto-enter stays silent.
            enterEdit({ silent: !isSitePreviewSession() })
            if (restoreSel) restoreSelectionAfterHistory(restoreSel)
          }, 80)
        } else {
          // Any page that loads editor.js should show the toolbar (demo.html /
          // file:// / ?edit=1). Stale __ve-workbench flags must not hide it.
          setTimeout(function () {
            enterEdit({ silent: !isSitePreviewSession() })
          }, 80)
        }
      }
    } catch (e) {}
    ;['pointerup', 'pointercancel', 'mouseup', 'touchend'].forEach(function (evt) {
      document.addEventListener(evt, function () {
        // 样式手势结束：结束合并窗口并补存被挂起的草稿（拖动期间
        // scheduleSavePageDraft 被 gate 跳过，避免反复 exportHTML 卡顿）。
        if (state._histCoalescing !== 'style') return
        endHistoryGesture()
        scheduleSavePageDraft()
      }, true)
    })
    window.addEventListener('pagehide', savePageDraft)
    window.addEventListener('beforeunload', onBeforeUnloadLeaveGuard)
    if (isStandaloneCssSession()) bindStandaloneLeaveGuard()
    else {
      // Standalone CSS may init async after script loads — rebind after settle.
      setTimeout(function () {
        if (isStandaloneCssSession()) bindStandaloneLeaveGuard()
      }, 800)
    }
    updateToolbarState()
    document.addEventListener('keydown', onKeyDown)
    restoreFileHandleFromStore().then(function (handle) {
      var fileProto = false
      try { fileProto = String(location.protocol || '') === 'file:' } catch (eProto) {}
      if (fileProto) {
        // file:// 页面隐藏「保存」按钮、只保留下载（canShowSaveButton），句柄
        // 即使存在也无法写回——写回/授权提示均无意义，统一引导换 localhost。
        if (!isSitePreviewSession() && !state._fileCssTipShown) {
          showToast(t('当前为本地文件模式，无法直接写回原文件，请在修改后下载另存。'), 3200)
        }
        return
      }
      if (!handle) return
      if (!isWorkbenchSession()) return
      // "关联/写回" only when write permission is already granted.
      showToast(
        state.fileHandleWritable
          ? t('已获得写回权限，保存将覆盖原文件')
          : t('已打开本地文件，保存时将请求写入授权'),
        2800
      )
    })
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }

  try {
    window.PageEditor = window.PageEditor || {}
    window.PageEditor.version = VERSION
  } catch (e) {}
  }

  ensureDataFiles(boot)
})()
