/**
 * SiteStore —— 站点目录扫描、路径→句柄/文本、dirty 标记、批量写回（P1）。
 * 常驻持久的工作台壳；绝不依赖 document.write。
 */
(function (global) {
  'use strict'

  var TEXT_EXT = /\.(html?|css|js|mjs|json|svg|txt|md|map|xml)$/i
  var HTML_EXT = /\.html?$/i
  var CSS_EXT = /\.css$/i

  function mimeForPath(path) {
    var p = String(path || '').toLowerCase()
    if (/\.html?$/.test(p)) return 'text/html'
    if (/\.css$/.test(p)) return 'text/css'
    if (/\.js$/.test(p) || /\.mjs$/.test(p)) return 'text/javascript'
    if (/\.json$/.test(p)) return 'application/json'
    if (/\.svg$/.test(p)) return 'image/svg+xml'
    if (/\.png$/.test(p)) return 'image/png'
    if (/\.jpe?g$/.test(p)) return 'image/jpeg'
    if (/\.gif$/.test(p)) return 'image/gif'
    if (/\.webp$/.test(p)) return 'image/webp'
    if (/\.woff2$/.test(p)) return 'font/woff2'
    if (/\.woff$/.test(p)) return 'font/woff'
    if (/\.ttf$/.test(p)) return 'font/ttf'
    if (/\.otf$/.test(p)) return 'font/otf'
    if (/\.ico$/.test(p)) return 'image/x-icon'
    return 'application/octet-stream'
  }

  function normalizePath(path) {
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

  function dirname(path) {
    var n = normalizePath(path)
    if (!n) return ''
    var idx = n.lastIndexOf('/')
    return idx === -1 ? '' : n.slice(0, idx)
  }

  function resolvePath(fromPath, relative) {
    var rel = String(relative || '').trim()
    if (!rel) return null
    if (/^(?:[a-z]+:)?\/\//i.test(rel) || /^(?:data|blob|javascript):/i.test(rel)) return null
    if (rel.charAt(0) === '#') return null
    var base = dirname(fromPath)
    var joined = base ? (base + '/' + rel) : rel
    return normalizePath(joined)
  }

  function isTextPath(path) {
    return TEXT_EXT.test(path || '')
  }

  function queryPermission(handle, mode) {
    if (!handle) return Promise.resolve('denied')
    var opts = { mode: mode || 'read' }
    if (!handle.queryPermission) return Promise.resolve('granted')
    return Promise.resolve(handle.queryPermission(opts)).catch(function () { return 'denied' })
  }

  function requestPermission(handle, mode) {
    if (!handle) return Promise.resolve('denied')
    var opts = { mode: mode || 'read' }
    if (!handle.requestPermission) return queryPermission(handle, mode)
    return Promise.resolve(handle.requestPermission(opts)).catch(function () { return 'denied' })
  }

  function ensurePermission(handle, mode, interactive) {
    return queryPermission(handle, mode).then(function (status) {
      if (status === 'granted') return 'granted'
      if (!interactive) return status || 'denied'
      return requestPermission(handle, mode)
    })
  }

  function createStore() {
    var rootHandle = null
    var rootName = ''
    var writable = false
    var files = Object.create(null)
    var currentHtmlPath = null
    var listeners = []

    function emit(type, detail) {
      for (var i = 0; i < listeners.length; i++) {
        try { listeners[i]({ type: type, detail: detail || null, store: api }) } catch (e) {}
      }
    }

    function listPaths() {
      return Object.keys(files).sort()
    }

    function listHtml() {
      return listPaths().filter(function (p) { return HTML_EXT.test(p) })
    }

    function listCss() {
      return listPaths().filter(function (p) { return CSS_EXT.test(p) })
    }

    function getRecord(path) {
      var key = normalizePath(path)
      return key && files[key] ? files[key] : null
    }

    function has(path) {
      return !!getRecord(path)
    }

    function pickDefaultHtml() {
      var pages = listHtml()
      if (!pages.length) return null
      for (var i = 0; i < pages.length; i++) {
        if (/(^|\/)index\.html?$/i.test(pages[i])) return pages[i]
      }
      return pages[0]
    }

    function dirtyPaths() {
      return listPaths().filter(function (p) { return files[p] && files[p].dirty })
    }

    function clearBlobCache(rec) {
      if (!rec) return
      if (rec.objectUrl) {
        try { URL.revokeObjectURL(rec.objectUrl) } catch (e) {}
        rec.objectUrl = null
      }
    }

    function clearAll() {
      Object.keys(files).forEach(function (p) { clearBlobCache(files[p]) })
      files = Object.create(null)
      rootHandle = null
      rootName = ''
      writable = false
      currentHtmlPath = null
      emit('cleared')
    }

    function on(fn) {
      if (typeof fn === 'function') listeners.push(fn)
      return function off() {
        listeners = listeners.filter(function (x) { return x !== fn })
      }
    }

    function readEntryFile(handle, path) {
      return handle.getFile().then(function (file) {
        var rec = {
          path: path,
          name: handle.name || path.split('/').pop(),
          handle: handle,
          kind: 'file',
          mime: file.type || mimeForPath(path),
          size: file.size,
          dirty: false,
          text: null,
          buffer: null,
          objectUrl: null,
          loaded: false
        }
        files[path] = rec
        return rec
      })
    }

    function readAllEntries(dirHandle) {
      var collected = []
      var iter = dirHandle.entries()
      function step() {
        return iter.next().then(function (result) {
          if (result.done) return collected
          collected.push(result.value)
          return step()
        })
      }
      return step()
    }

    function scanDirectory(dirHandle, prefix) {
      return readAllEntries(dirHandle).then(function (entries) {
        var chain = Promise.resolve()
        entries.forEach(function (pair) {
          var name = pair[0]
          var entry = pair[1]
          if (!name || name.charAt(0) === '.') return
          var nextPath = prefix ? (prefix + '/' + name) : name
          var norm = normalizePath(nextPath)
          if (!norm) return
          if (entry.kind === 'directory') {
            chain = chain.then(function () { return scanDirectory(entry, norm) })
          } else if (entry.kind === 'file') {
            chain = chain.then(function () { return readEntryFile(entry, norm) })
          }
        })
        return chain
      })
    }

    function loadText(path) {
      var rec = getRecord(path)
      if (!rec) return Promise.reject(new Error('missing file: ' + path))
      if (rec.text != null && rec.loaded) return Promise.resolve(rec.text)
      return rec.handle.getFile().then(function (file) {
        return file.text().then(function (text) {
          rec.text = text
          rec.mime = file.type || rec.mime || mimeForPath(path)
          rec.size = file.size
          rec.loaded = true
          return rec.text
        })
      })
    }

    function loadBuffer(path) {
      var rec = getRecord(path)
      if (!rec) return Promise.reject(new Error('missing file: ' + path))
      if (rec.buffer && rec.loaded) return Promise.resolve(rec.buffer)
      return rec.handle.getFile().then(function (file) {
        return file.arrayBuffer().then(function (buf) {
          rec.buffer = buf
          rec.mime = file.type || rec.mime || mimeForPath(path)
          rec.size = file.size
          rec.loaded = true
          if (isTextPath(path) && rec.text == null) {
            try {
              rec.text = new TextDecoder('utf-8').decode(buf)
            } catch (e) {}
          }
          return rec.buffer
        })
      })
    }

    function ensureLoaded(path) {
      var rec = getRecord(path)
      if (!rec) return Promise.reject(new Error('missing file: ' + path))
      if (rec.loaded && (rec.text != null || rec.buffer)) return Promise.resolve(rec)
      if (isTextPath(path)) {
        return loadText(path).then(function () { return rec })
      }
      return loadBuffer(path).then(function () { return rec })
    }

    function getText(path) {
      var rec = getRecord(path)
      return rec && rec.text != null ? rec.text : null
    }

    function setText(path, text, opts) {
      opts = opts || {}
      var key = normalizePath(path)
      var rec = getRecord(key)
      if (!rec) return false
      rec.text = String(text == null ? '' : text)
      rec.loaded = true
      rec.buffer = null
      clearBlobCache(rec)
      if (opts.dirty !== false) rec.dirty = true
      emit('text', { path: key, dirty: rec.dirty })
      return true
    }

    function markDirty(path, flag) {
      var rec = getRecord(path)
      if (!rec) return false
      rec.dirty = flag !== false
      clearBlobCache(rec)
      emit('dirty', { path: rec.path, dirty: rec.dirty })
      return true
    }

    function getObjectUrl(path) {
      var rec = getRecord(path)
      if (!rec) return Promise.reject(new Error('missing file: ' + path))
      if (rec.objectUrl && !rec.dirty) return Promise.resolve(rec.objectUrl)
      return ensureLoaded(path).then(function () {
        clearBlobCache(rec)
        var blob
        if (rec.text != null && isTextPath(path)) {
          blob = new Blob([rec.text], { type: rec.mime || mimeForPath(path) })
        } else {
          blob = new Blob([rec.buffer], { type: rec.mime || mimeForPath(path) })
        }
        rec.objectUrl = URL.createObjectURL(blob)
        return rec.objectUrl
      })
    }

    function writeFile(path) {
      var rec = getRecord(path)
      if (!rec || !rec.handle) return Promise.reject(new Error('missing handle: ' + path))
      if (!writable) return Promise.reject(new Error('directory is read-only'))
      return ensureLoaded(path).then(function () {
        return rec.handle.createWritable()
      }).then(function (writableStream) {
        var payload = rec.text != null && isTextPath(path) ? rec.text : rec.buffer
        return writableStream.write(payload).then(function () {
          return writableStream.close()
        })
      }).then(function () {
        rec.dirty = false
        emit('written', { path: rec.path })
        return rec.path
      })
    }

    function writeDirty() {
      if (!writable) return Promise.reject(new Error('directory is read-only'))
      var paths = dirtyPaths()
      var done = []
      var chain = Promise.resolve()
      paths.forEach(function (p) {
        chain = chain.then(function () {
          return writeFile(p).then(function (path) { done.push(path) })
        })
      })
      return chain.then(function () { return done })
    }

    function openFromMap(map, opts) {
      opts = opts || {}
      clearAll()
      rootName = opts.name || 'memory-site'
      writable = !!opts.writable
      rootHandle = opts.rootHandle || null
      Object.keys(map || {}).forEach(function (rawPath) {
        var path = normalizePath(rawPath)
        if (!path) return
        var value = map[rawPath]
        var isBin = value && typeof value !== 'string' && (value.byteLength != null || value.buffer)
        files[path] = {
          path: path,
          name: path.split('/').pop(),
          handle: null,
          kind: 'file',
          mime: mimeForPath(path),
          size: isBin ? (value.byteLength || value.length || 0) : String(value || '').length,
          dirty: false,
          text: isBin ? null : String(value == null ? '' : value),
          buffer: isBin ? value : null,
          objectUrl: null,
          loaded: true
        }
      })
      currentHtmlPath = pickDefaultHtml()
      emit('opened', {
        name: rootName,
        writable: writable,
        htmlCount: listHtml().length,
        fileCount: listPaths().length
      })
      return Promise.resolve(api)
    }

    function openDirectory(dirHandle, opts) {
      opts = opts || {}
      if (!dirHandle || dirHandle.kind !== 'directory') {
        return Promise.reject(new Error('expected directory handle'))
      }
      clearAll()
      rootHandle = dirHandle
      rootName = dirHandle.name || 'site'

      var wantWrite = opts.requestWrite !== false
      var interactive = opts.interactive !== false

      function finish(canWrite) {
        writable = !!canWrite
        return scanDirectory(dirHandle, '').then(function () {
          currentHtmlPath = pickDefaultHtml()
          emit('opened', {
            name: rootName,
            writable: writable,
            htmlCount: listHtml().length,
            fileCount: listPaths().length
          })
          return api
        })
      }

      // 始终需要读权限；写权限可选（被拒时降级为只读预览）。
      return ensurePermission(dirHandle, 'read', interactive).then(function (readStatus) {
        if (readStatus !== 'granted') {
          return Promise.reject(new Error('directory read permission denied'))
        }
        if (!wantWrite) return finish(false)
        return ensurePermission(dirHandle, 'readwrite', interactive).then(function (writeStatus) {
          return finish(writeStatus === 'granted')
        })
      })
    }

    function setCurrentHtml(path) {
      var key = normalizePath(path)
      if (!key || !HTML_EXT.test(key) || !has(key)) return false
      currentHtmlPath = key
      emit('page', { path: key })
      return true
    }

    function requestWriteAccess() {
      if (writable) return Promise.resolve(true)
      if (!rootHandle) return Promise.resolve(false)
      return ensurePermission(rootHandle, 'readwrite', true).then(function (status) {
        writable = status === 'granted'
        emit('permission', { writable: writable })
        return writable
      })
    }

    var api = {
      get rootName() { return rootName },
      get rootHandle() { return rootHandle },
      get writable() { return writable },
      get currentHtmlPath() { return currentHtmlPath },
      normalizePath: normalizePath,
      resolvePath: resolvePath,
      dirname: dirname,
      mimeForPath: mimeForPath,
      isTextPath: isTextPath,
      openDirectory: openDirectory,
      openFromMap: openFromMap,
      requestWriteAccess: requestWriteAccess,
      clear: clearAll,
      on: on,
      has: has,
      getRecord: getRecord,
      listPaths: listPaths,
      listHtml: listHtml,
      listCss: listCss,
      pickDefaultHtml: pickDefaultHtml,
      setCurrentHtml: setCurrentHtml,
      ensureLoaded: ensureLoaded,
      loadText: loadText,
      loadBuffer: loadBuffer,
      getText: getText,
      setText: setText,
      markDirty: markDirty,
      dirtyPaths: dirtyPaths,
      getObjectUrl: getObjectUrl,
      writeFile: writeFile,
      writeDirty: writeDirty
    }

    return api
  }

  function supportsDirectoryPicker() {
    return !!(global.isSecureContext && typeof global.showDirectoryPicker === 'function')
  }

  function supportsDirectoryDrag() {
    return !!(global.isSecureContext && global.DataTransferItem &&
      typeof DataTransferItem.prototype.getAsFileSystemHandle === 'function')
  }

  function pickDirectory(opts) {
    opts = opts || {}
    if (!supportsDirectoryPicker()) {
      return Promise.reject(new Error('showDirectoryPicker unavailable'))
    }
    return global.showDirectoryPicker({
      id: opts.id || 'pageeditor-site',
      mode: opts.mode || 'readwrite',
      startIn: opts.startIn || 'documents'
    })
  }

  global.PageEditorSiteStore = {
    create: createStore,
    normalizePath: normalizePath,
    resolvePath: resolvePath,
    dirname: dirname,
    mimeForPath: mimeForPath,
    supportsDirectoryPicker: supportsDirectoryPicker,
    supportsDirectoryDrag: supportsDirectoryDrag,
    pickDirectory: pickDirectory
  }
})(typeof window !== 'undefined' ? window : this)
