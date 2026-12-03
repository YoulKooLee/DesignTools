/**
 * 站点模式壳控制器（P1）：承载 SiteStore + iframe 的无界面宿主。
 * 退出 / 换页 / 保存由 iframe 内的编辑器工具栏负责。
 * 目录句柄持久化在 IndexedDB，使单 HTML 拖入也能在 document.write /
 * 工作台重载后重新进入站点模式。
 */
(function (global) {
  'use strict'

  function $(id) { return document.getElementById(id) }

  function createController(opts) {
    opts = opts || {}
    var SiteStore = global.PageEditorSiteStore
    var SitePreview = global.PageEditorSitePreview
    var Fs = global.PageEditorFsHandle || null
    if (!SiteStore || !SitePreview) {
      throw new Error('SiteStore / SitePreview not loaded')
    }

    var store = SiteStore.create()
    var preview = null
    var lastBuild = null
    var busy = false
    var retainedDirHandle = null
    var retainedDirName = ''

    var entryShell = opts.entryShell || document.querySelector('main.shell')
    var siteShell = opts.siteShell || $('site-shell')
    var frame = opts.frame || $('site-frame')
    var topbar = opts.topbar || document.querySelector('.topbar')

    function resolveEditorSrc() {
      try {
        var url = new URL('scripts/editor.js', location.href)
        url.searchParams.set('v', String(Date.now()))
        return url.href
      } catch (e) {
        return 'scripts/editor.js'
      }
    }

    function showSiteUi(show) {
      if (siteShell) siteShell.hidden = !show
      if (entryShell) entryShell.hidden = !!show
      if (topbar) topbar.hidden = !!show
      document.body.classList.toggle('is-site-mode', !!show)
    }

    function revokeLast() {
      if (lastBuild && typeof lastBuild.revoke === 'function') {
        try { lastBuild.revoke() } catch (e) {}
      }
      lastBuild = null
      if (preview && typeof preview.revoke === 'function') {
        try { preview.revoke() } catch (e2) {}
      }
    }

    function persistRetainedDir(handle) {
      if (!handle || handle.kind !== 'directory') return Promise.resolve(false)
      retainedDirHandle = handle
      retainedDirName = handle.name || retainedDirName || ''
      try { sessionStorage.setItem('__ve-site-dir-name', retainedDirName) } catch (e) {}
      if (!Fs || typeof Fs.saveSiteDir !== 'function') return Promise.resolve(true)
      return Fs.saveSiteDir(handle).then(function () { return true }).catch(function () { return false })
    }

    function ensureRetainedDirectory() {
      if (retainedDirHandle && retainedDirHandle.kind === 'directory') {
        return Promise.resolve(retainedDirHandle)
      }
      if (!Fs || typeof Fs.loadSiteDir !== 'function') return Promise.resolve(null)
      return Fs.loadSiteDir().then(function (handle) {
        // IDB 加载期间可能有更新的 openDirectory 赢得了竞态。
        if (retainedDirHandle && retainedDirHandle.kind === 'directory') {
          return retainedDirHandle
        }
        if (!handle || handle.kind !== 'directory') return null
        retainedDirHandle = handle
        retainedDirName = handle.name || retainedDirName || ''
        try {
          if (!retainedDirName) retainedDirName = sessionStorage.getItem('__ve-site-dir-name') || ''
        } catch (e) {}
        return retainedDirHandle
      }).catch(function () { return null })
    }

    function ensureDirReadable(dirHandle, interactive) {
      if (!dirHandle) return Promise.resolve(false)
      var opts = { mode: 'read' }
      var query = dirHandle.queryPermission ? dirHandle.queryPermission(opts) : Promise.resolve('granted')
      return Promise.resolve(query).then(function (status) {
        if (status === 'granted') return true
        if (!interactive || !dirHandle.requestPermission) return false
        return Promise.resolve(dirHandle.requestPermission(opts)).then(function (next) {
          return next === 'granted'
        })
      }).catch(function () { return false })
    }

    /**
     * 从 IndexedDB 恢复的句柄保留身份但丢失授权（queryPermission → "prompt"），
     * 发生在重载 / document.write / 标签页休眠之后。
     * 必须在新的用户手势下调用 requestPermission。
     */
    function ensureRetainedAccess(opts) {
      opts = opts || {}
      var interactive = opts.interactive !== false
      return ensureRetainedDirectory().then(function (dir) {
        if (!dir) return { handle: null, readable: false, name: retainedDirName || '' }
        return ensureDirReadable(dir, interactive).then(function (readable) {
          return {
            handle: dir,
            readable: !!readable,
            name: retainedDirName || dir.name || ''
          }
        })
      })
    }

    function queryRetainedAccess() {
      return ensureRetainedAccess({ interactive: false })
    }

    function extractTitle(html) {
      var m = String(html || '').match(/<title[^>]*>([\s\S]*?)<\/title>/i)
      if (!m) return ''
      return m[1].replace(/\s+/g, ' ').trim()
    }

    function buildPageEntries() {
      var paths = store.listHtml()
      var chain = Promise.resolve([])
      paths.forEach(function (path) {
        chain = chain.then(function (list) {
          return store.loadText(path).then(function (html) {
            list.push({
              path: path,
              file: path.split('/').pop() || path,
              title: extractTitle(html)
            })
            return list
          }).catch(function () {
            list.push({
              path: path,
              file: path.split('/').pop() || path,
              title: ''
            })
            return list
          })
        })
      })
      return chain
    }

    function siteMeta(pageEntries) {
      return {
        rootName: store.rootName || retainedDirName || '',
        pages: pageEntries || store.listHtml().map(function (path) {
          return { path: path, file: path.split('/').pop() || path, title: '' }
        }),
        current: store.currentHtmlPath || '',
        writable: !!store.writable
      }
    }

    function loadPage(path) {
      if (busy) return Promise.resolve()
      var target = path || store.currentHtmlPath || store.pickDefaultHtml()
      if (!target) return Promise.reject(new Error('no html'))

      busy = true
      store.setCurrentHtml(target)
      revokeLast()
      try {
        sessionStorage.setItem('__ve-site-mode', '1')
        sessionStorage.setItem('__ve-auto-edit', '1')
        sessionStorage.removeItem('__ve-workbench')
      } catch (eFlag) {}

      preview = SitePreview.create(store)
      return buildPageEntries().then(function (entries) {
        return preview.buildHtml(target, {
          injectEditor: true,
          editorSrc: resolveEditorSrc(),
          writable: store.writable,
          siteMeta: siteMeta(entries)
        })
      }).then(function (built) {
        lastBuild = built
        if (frame) {
          frame.onload = function () {
            try {
              var win = frame.contentWindow
              // 若编辑器自动编辑抢先生效，工具栏已可见。
              // 否则以非静默方式点击开关，让交互提示出现 ——
              // 可写与只读的站点预览都应有此提示。
              if (win && win.document && !win.document.querySelector('.__ve-toolbar.__ve-is-visible')) {
                var toggle = win.document.querySelector('.__ve-toggle')
                if (toggle) toggle.click()
              }
            } catch (eArm) {}
            pushContextToFrame()
          }
          frame.src = built.url
        }
        busy = false
        return built
      }).catch(function (err) {
        busy = false
        throw err
      })
    }

    function pushContextToFrame() {
      if (!frame || !frame.contentWindow || !store.rootHandle) return
      try {
        frame.contentWindow.postMessage({
          source: 'pageeditor-site-host',
          type: 'site-context',
          writable: !!store.writable,
          handle: store.rootHandle
        }, '*')
      } catch (e) {}
    }

    function notifyFrame(payload) {
      if (!frame || !frame.contentWindow) return
      var msg = { source: 'pageeditor-site-host' }
      var src = payload || {}
      Object.keys(src).forEach(function (key) { msg[key] = src[key] })
      try {
        frame.contentWindow.postMessage(msg, '*')
      } catch (e) {}
    }

    function applyHtmlFromEditor(path, html, writeNow) {
      var key = store.normalizePath(path || store.currentHtmlPath)
      if (!key || !html) return Promise.reject(new Error('missing html'))
      store.setText(key, html, { dirty: true })
      if (!writeNow) return Promise.resolve([])
      if (!store.writable) return Promise.reject(new Error('directory is read-only'))
      return store.writeFile(key).then(function () { return [key] })
    }

    function applyCssPatchFromEditor(payload) {
      payload = payload || {}
      var Patch = global.PageEditorCssTextPatch
      var key = store.normalizePath(payload.path)
      if (!key || !store.has(key)) {
        return Promise.reject(new Error('css not in store: ' + (payload.path || '')))
      }
      if (!Patch) return Promise.reject(new Error('CssTextPatch not loaded'))

      return store.loadText(key).then(function (text) {
        var result
        if (payload.kind === 'append-rule') {
          result = Patch.upsertRule(text, payload.selector, [{
            property: payload.property,
            value: payload.value,
            important: !!payload.important
          }])
        } else if (payload.kind === 'remove-rule') {
          // 元素专属规则整块移除（含标记注释）。
          result = Patch.removeRule(text, payload.selector)
        } else if (payload.kind === 'custom-prop') {
          result = Patch.setCustomProperty(text, payload.selector || ':root', payload.property, payload.value, {
            important: !!payload.important
          })
        } else {
          result = Patch.setDeclaration(text, payload.selector, payload.property, payload.value, {
            important: !!payload.important
          })
        }
        if (!result || !result.changed) {
          notifyFrame({
            type: 'css-patch-result',
            ok: !!result,
            changed: false,
            action: (result && result.action) || 'unchanged',
            path: key,
            property: payload.property
          })
          return { path: key, changed: false, action: (result && result.action) || 'unchanged' }
        }
        store.setText(key, result.css, { dirty: true })
        notifyFrame({
          type: 'css-patch-result',
          ok: true,
          changed: true,
          action: result.action,
          path: key,
          property: payload.property,
          selector: payload.selector,
          label: payload.label || ''
        })
        return { path: key, changed: true, action: result.action }
      })
    }

    function saveHtmlFromEditor(path, html) {
      var key = store.normalizePath(path || store.currentHtmlPath)
      function afterAuth(ok) {
        if (!ok) {
          notifyFrame({ type: 'save-result', ok: false, reason: 'auth-denied' })
          return Promise.resolve([])
        }
        pushContextToFrame()
        // HTML 的脏状态留在内存，之后一次性冲刷所有脏 HTML/CSS。
        return applyHtmlFromEditor(key, html, false).then(function () {
          if (!store.writable) return Promise.reject(new Error('directory is read-only'))
          return store.writeDirty()
        }).then(function (done) {
          notifyFrame({ type: 'save-result', ok: true, path: key, files: done || [] })
          return done
        }).catch(function (err) {
          notifyFrame({
            type: 'save-result',
            ok: false,
            reason: 'write-failed',
            message: (err && err.message) || ''
          })
          return []
        })
      }
      if (store.writable) return afterAuth(true)
      return store.requestWriteAccess().then(afterAuth)
    }

    function enterWithHandle(dirHandle, openOpts) {
      openOpts = openOpts || {}
      if (!dirHandle || dirHandle.kind !== 'directory') {
        return Promise.reject(new Error('expected directory handle'))
      }
      return persistRetainedDir(dirHandle).then(function () {
        showSiteUi(true)
        return store.openDirectory(dirHandle, openOpts)
      }).then(function () {
        var htmlCount = store.listHtml().length
        if (!htmlCount) {
          showSiteUi(false)
          store.clear()
          return Promise.reject(new Error('目录内没有 HTML 文件'))
        }
        var startPage = openOpts.initialPage || store.pickDefaultHtml()
        if (startPage && !store.has(startPage)) startPage = store.pickDefaultHtml()
        return loadPage(startPage).then(function () { return store })
      }).catch(function (err) {
        showSiteUi(false)
        store.clear()
        throw err
      })
    }

    function resolveFileInRetainedSite(fileHandle, opts) {
      opts = opts || {}
      // 默认 interactive=true：拖放/选择器仍在用户激活期内；若不重新授权，
      // 重载后 resolve() 会抛 NotAllowedError，表现为句柄"被遗忘"。
      var interactive = opts.interactive !== false
      if (!fileHandle || fileHandle.kind !== 'file') return Promise.resolve(null)
      return ensureRetainedAccess({ interactive: interactive }).then(function (access) {
        var dir = access && access.handle
        if (!dir || typeof dir.resolve !== 'function') return null
        if (!access.readable) return null
        return dir.resolve(fileHandle).then(function (parts) {
          if (!parts || !parts.length) return null
          var path = parts.join('/')
          if (!/\.html?$/i.test(path)) return null
          return path
        })
      }).catch(function () { return null })
    }

    function openResolvedPage(relPath, opts) {
      opts = opts || {}
      var path = store.normalizePath(relPath)
      if (!path) return Promise.reject(new Error('invalid page path'))
      var interactive = opts.interactive !== false

      return ensureRetainedAccess({ interactive: interactive }).then(function (access) {
        var dir = access && access.handle
        if (!dir) return Promise.reject(new Error('no retained directory'))
        if (!access.readable) {
          return Promise.reject(new Error('directory permission required'))
        }

        // 已处于站点模式且扫描的是同一目录。
        if (siteShell && !siteShell.hidden && store.rootHandle && store.has(path)) {
          showSiteUi(true)
          return loadPage(path).then(function () { return store })
        }

        // 优先在同一用户手势（拖放/点击）下交互式打开。
        // 仅当权限已授予时才先尝试静默重试。
        return enterWithHandle(dir, {
          requestWrite: true,
          interactive: interactive,
          initialPage: path
        })
      })
    }

    function exitSite() {
      var lastPage = store.currentHtmlPath || ''
      var dirSnapshot = retainedDirHandle
      revokeLast()
      if (frame) frame.src = 'about:blank'
      store.clear()
      // 保留 retainedDirHandle 与 IndexedDB 记录，供后续单 HTML 识别。
      try {
        sessionStorage.removeItem('__ve-site-mode')
        sessionStorage.removeItem('__ve-auto-edit')
      } catch (eClr) {}
      showSiteUi(false)
      if (typeof opts.onExit === 'function') {
        opts.onExit({
          lastPage: lastPage,
          handle: dirSnapshot,
          name: retainedDirName || (dirSnapshot && dirSnapshot.name) || ''
        })
      }
    }

    function onFrameMessage(ev) {
      var data = ev && ev.data
      if (!data || data.source !== 'pageeditor-site') return
      if (frame && ev.source && frame.contentWindow && ev.source !== frame.contentWindow) return

      if (data.type === 'exit') {
        exitSite()
        return
      }
      if (data.type === 'reload') {
        var reloadChain = Promise.resolve()
        if (data.html && store.currentHtmlPath) {
          reloadChain = applyHtmlFromEditor(store.currentHtmlPath, data.html, false)
        }
        reloadChain.then(function () {
          if (store.currentHtmlPath) return loadPage(store.currentHtmlPath)
        }).catch(function () {})
        return
      }
      if (data.type === 'save-html') {
        saveHtmlFromEditor(data.path, data.html).catch(function () {})
        return
      }
      if (data.type === 'patch-css') {
        applyCssPatchFromEditor(data).catch(function (err) {
          notifyFrame({
            type: 'css-patch-result',
            ok: false,
            reason: 'patch-failed',
            message: (err && err.message) || ''
          })
        })
        return
      }
      if (data.type === 'ping-context') {
        pushContextToFrame()
        return
      }
      if (data.type === 'request-write') {
        store.requestWriteAccess().then(function (ok) {
          pushContextToFrame()
          notifyFrame({
            type: 'save-result',
            ok: !!ok,
            reason: ok ? 'auth-granted' : 'auth-denied'
          })
        })
        return
      }
      if (data.type === 'navigate') {
        var next = store.normalizePath(data.path)
        if (!next || !store.has(next)) {
          notifyFrame({
            type: 'navigate-result',
            ok: false,
            reason: 'missing-page',
            path: data.path || ''
          })
          return
        }
        var fromPath = store.currentHtmlPath
        var chain = Promise.resolve()
        if (data.html && fromPath) {
          chain = applyHtmlFromEditor(fromPath, data.html, false)
        }
        chain.then(function () {
          if (next === store.currentHtmlPath) {
            notifyFrame({ type: 'navigate-result', ok: true, path: next, same: true })
            return null
          }
          return loadPage(next).then(function () {
            notifyFrame({
              type: 'navigate-result',
              ok: true,
              path: next,
              from: fromPath || '',
              dirty: store.dirtyPaths ? store.dirtyPaths() : []
            })
          })
        }).catch(function (err) {
          notifyFrame({
            type: 'navigate-result',
            ok: false,
            reason: 'navigate-failed',
            message: (err && err.message) || ''
          })
        })
      }
    }

    window.addEventListener('message', onFrameMessage)

    window.addEventListener('beforeunload', function (e) {
      try {
        if (!store || typeof store.dirtyPaths !== 'function') return
        if (!store.dirtyPaths().length) return
        e.preventDefault()
        e.returnValue = '离开页面前请先保存，未保存的站点修改可能丢失'
      } catch (err) {}
    })

    // 工作台启动时即预热加载保留的目录。
    var restorePromise = ensureRetainedDirectory()

    return {
      store: store,
      enterWithHandle: enterWithHandle,
      exitSite: exitSite,
      loadPage: loadPage,
      resolveFileInRetainedSite: resolveFileInRetainedSite,
      openResolvedPage: openResolvedPage,
      ensureRetainedDirectory: ensureRetainedDirectory,
      ensureRetainedAccess: ensureRetainedAccess,
      queryRetainedAccess: queryRetainedAccess,
      getRetainedDirectory: function () { return retainedDirHandle },
      getRetainedDirectoryName: function () { return retainedDirName || (retainedDirHandle && retainedDirHandle.name) || '' },
      getCurrentPage: function () { return store.currentHtmlPath || '' },
      whenReady: function () { return restorePromise.then(function () { return retainedDirHandle }) },
      isActive: function () { return !!(siteShell && !siteShell.hidden && store.rootHandle) }
    }
  }

  global.PageEditorSiteShell = {
    create: createController
  }
})(typeof window !== 'undefined' ? window : this)
