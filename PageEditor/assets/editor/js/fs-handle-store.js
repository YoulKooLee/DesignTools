/**
 * 跨 document.write / 刷新持久化 FileSystemFileHandle（同源）。
 * 供工作台引导与编辑器运行时使用（P0 单文件写回）。
 */
(function (global) {
  'use strict'

  var DB_NAME = 'pageeditor-fs'
  var DB_VERSION = 1
  var STORE = 'handles'

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('indexedDB unavailable'))
        return
      }
      var req = global.indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = function () {
        var db = req.result
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
      }
      req.onsuccess = function () { resolve(req.result) }
      req.onerror = function () { reject(req.error || new Error('idb open failed')) }
    })
  }

  function withStore(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode)
        var store = tx.objectStore(STORE)
        var result
        try {
          result = fn(store)
        } catch (err) {
          reject(err)
          return
        }
        tx.oncomplete = function () {
          try { db.close() } catch (e) {}
          resolve(result)
        }
        tx.onerror = function () {
          try { db.close() } catch (e2) {}
          reject(tx.error || new Error('idb tx failed'))
        }
        tx.onabort = function () {
          try { db.close() } catch (e3) {}
          reject(tx.error || new Error('idb tx aborted'))
        }
      })
    })
  }

  function save(sessionId, handle) {
    if (!sessionId || !handle) return Promise.reject(new Error('missing session or handle'))
    // 必须等待 IDBRequest 本身 —— FileSystemHandle 的结构化克隆可能
    // 在单个请求上失败，即便事务随后看似"已完成"。
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readwrite')
        var req = tx.objectStore(STORE).put(handle, String(sessionId))
        var settled = false
        function done(ok, err) {
          if (settled) return
          settled = true
          try { db.close() } catch (e) {}
          if (ok) resolve(true)
          else reject(err || new Error('idb put failed'))
        }
        req.onsuccess = function () { /* 等待事务完成 */ }
        req.onerror = function () { done(false, req.error) }
        tx.oncomplete = function () { done(true) }
        tx.onerror = function () { done(false, tx.error) }
        tx.onabort = function () { done(false, tx.error || new Error('idb tx aborted')) }
      })
    })
  }

  function load(sessionId) {
    if (!sessionId) return Promise.resolve(null)
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, 'readonly')
        var req = tx.objectStore(STORE).get(String(sessionId))
        req.onsuccess = function () {
          try { db.close() } catch (e) {}
          resolve(req.result || null)
        }
        req.onerror = function () {
          try { db.close() } catch (e2) {}
          reject(req.error || new Error('idb get failed'))
        }
      })
    })
  }

  function clear(sessionId) {
    if (!sessionId) return Promise.resolve()
    return withStore('readwrite', function (store) {
      store.delete(String(sessionId))
      return true
    }).catch(function () {})
  }

  function clearAll() {
    if (!global.indexedDB) return Promise.resolve(false)
    return new Promise(function (resolve) {
      var req = global.indexedDB.deleteDatabase(DB_NAME)
      req.onsuccess = function () { resolve(true) }
      req.onerror = function () { resolve(false) }
      req.onblocked = function () { resolve(false) }
    })
  }

  function supportsOpenPicker() {
    return !!(global.isSecureContext && typeof global.showOpenFilePicker === 'function')
  }

  function supportsDragHandle() {
    return !!(global.isSecureContext && global.DataTransferItem &&
      typeof DataTransferItem.prototype.getAsFileSystemHandle === 'function')
  }

  function isFileProtocol() {
    return String(global.location && global.location.protocol || '') === 'file:'
  }

  // 最近一次授权站点目录的固定键（可跨 document.write / 刷新保留）。
  var SITE_DIR_KEY = '__ve-site-dir'

  function saveSiteDir(handle) {
    return save(SITE_DIR_KEY, handle)
  }

  function loadSiteDir() {
    return load(SITE_DIR_KEY)
  }

  function clearSiteDir() {
    return clear(SITE_DIR_KEY)
  }

  global.PageEditorFsHandle = {
    save: save,
    load: load,
    clear: clear,
    clearAll: clearAll,
    SITE_DIR_KEY: SITE_DIR_KEY,
    saveSiteDir: saveSiteDir,
    loadSiteDir: loadSiteDir,
    clearSiteDir: clearSiteDir,
    supportsOpenPicker: supportsOpenPicker,
    supportsDragHandle: supportsDragHandle,
    isFileProtocol: isFileProtocol
  }
})(typeof window !== 'undefined' ? window : this)
