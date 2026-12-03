(function() {
  var textarea = document.getElementById('html-input')
  var highlight = document.getElementById('html-highlight')
  var highlightCode = highlight ? highlight.querySelector('code') : null
  var fileInput = document.getElementById('file-input')
  var dropZone = document.getElementById('drop-zone')
  var btnStart = document.getElementById('btn-start')
  var status = document.getElementById('status')
  var statusText = document.getElementById('status-text')
  var tabs = document.querySelectorAll('.tab')
  var contents = document.querySelectorAll('.tab-content')
  var sessionsList = document.getElementById('sessions-list')
  var sessionsEmpty = document.getElementById('sessions-empty')
  var sessionsBadge = document.getElementById('sessions-badge')
  var entryFooter = document.getElementById('entry-footer')
  var confirmOverlay = document.getElementById('confirm-dialog')
  var confirmHeading = document.getElementById('confirm-dialog-heading')
  var confirmDesc = document.getElementById('confirm-dialog-desc')
  var confirmOk = confirmOverlay ? confirmOverlay.querySelector('[data-confirm-ok]') : null
  var confirmCancelBtns = confirmOverlay ? confirmOverlay.querySelectorAll('[data-confirm-cancel]') : []
  var confirmResolver = null
  var confirmLastFocus = null
  var highlightFrame = 0
  var pendingSourceName = ''
  var pendingFileHandle = null
  var SESSIONS_KEY = 'pageeditor_sessions'
  var MAX_SESSIONS = 12
  var dropZoneHint = document.getElementById('drop-zone-hint')
  var btnPickFile = document.getElementById('btn-pick-file')
  var btnOpenFolder = document.getElementById('btn-open-folder')
  var entryFsNote = null
  var Fs = window.PageEditorFsHandle || null
  var SiteApi = window.PageEditorSiteStore || null
  var siteShell = null
  var retainedSiteState = { name: '', readable: false, hasHandle: false }

  function refreshRetainedSiteUi(access) {
    if (access) {
      retainedSiteState = {
        name: access.name || '',
        readable: !!access.readable,
        hasHandle: !!(access.handle)
      }
    }
  }

  function describeRetainedSite() {
    if (!retainedSiteState.hasHandle) return ''
    var name = retainedSiteState.name || '站点'
    if (retainedSiteState.readable) {
      return '已记住站点「' + name + '」，拖入其中的 HTML 将优先以站点模式打开。'
    }
    return '已记住站点「' + name + '」，但浏览器已收回访问权——请再点「选择目录」或拖入该目录（会弹出授权）。'
  }

  try {
    if (window.PageEditorSiteShell && typeof window.PageEditorSiteShell.create === 'function') {
      siteShell = window.PageEditorSiteShell.create({
        onExit: function (info) {
          info = info || {}
          clearLegacyPageDraft()
          if (info.handle) {
            rememberSiteSession(info.handle, info.lastPage).catch(function () {})
          }
          if (siteShell && typeof siteShell.queryRetainedAccess === 'function') {
            siteShell.queryRetainedAccess().then(function (access) {
              refreshRetainedSiteUi(access)
              updateFsHints()
            }).catch(function () {
              updateFsHints()
            })
            return
          }
          updateFsHints()
        }
      })
      // 从 IndexedDB 恢复上次授权的目录句柄（可跨 document.write 保留）。
      // 重载后权限通常会降为 "prompt" —— 展示重新授权入口。
      if (siteShell && typeof siteShell.queryRetainedAccess === 'function') {
        siteShell.queryRetainedAccess().then(function (access) {
          refreshRetainedSiteUi(access)
          updateFsHints()
        }).catch(function () {
          updateFsHints()
        })
      } else if (siteShell && typeof siteShell.whenReady === 'function') {
        siteShell.whenReady().then(function (dir) {
          if (!dir) return
          refreshRetainedSiteUi({ handle: dir, readable: false, name: dir.name || '' })
          updateFsHints()
        }).catch(function () {})
      }
    }
  } catch (eSite) {
    siteShell = null
  }

  // 左下角状态文案固定，不随操作切换；上下文提示走拖放区 hint / 弹窗。
  // 默认文案直接取页面 #status-text 的初始内容：改文案只需改 editor.html，JS 不再硬编码。
  var statusDefaultEl = statusText || status
  var DEFAULT_STATUS = statusDefaultEl ? (statusDefaultEl.textContent || '').trim() : ''
  var statusAlertOpen = false

  function setStatus(text, type) {
    if (statusText) statusText.textContent = DEFAULT_STATUS
    else if (status) status.textContent = DEFAULT_STATUS
    if (status) status.className = 'status'
    if (type === 'error' && text && text !== DEFAULT_STATUS && !statusAlertOpen) {
      statusAlertOpen = true
      confirmDialog({
        title: '提示',
        heading: text,
        okText: '知道了',
        alertOnly: true
      }).then(function () {
        statusAlertOpen = false
      }).catch(function () {
        statusAlertOpen = false
      })
    }
  }

  function clearPendingFileHandle() {
    pendingFileHandle = null
  }

  function setPendingFileHandle(handle) {
    pendingFileHandle = handle && handle.kind === 'file' ? handle : null
  }

  function updateFsHints() {
    if (!SiteApi && window.PageEditorSiteStore) SiteApi = window.PageEditorSiteStore
    if (!Fs && window.PageEditorFsHandle) Fs = window.PageEditorFsHandle
    var fileProto = Fs && typeof Fs.isFileProtocol === 'function' ? Fs.isFileProtocol() : (location.protocol === 'file:')
    var canPicker = Fs && typeof Fs.supportsOpenPicker === 'function' && Fs.supportsOpenPicker()
    var canDir = !!(SiteApi && typeof SiteApi.supportsDirectoryPicker === 'function' && SiteApi.supportsDirectoryPicker())
      || !!(window.isSecureContext && typeof window.showDirectoryPicker === 'function')
    var dropTitle = document.querySelector('.drop-zone__title')
    // 写回提示只保留在拖放区内 —— 450px 区域下方的第二条提示会溢出到页脚，
    // 看起来像乱码叠字。
    if (entryFsNote) {
      entryFsNote.hidden = true
      entryFsNote.textContent = ''
    }
    if (dropTitle) {
      dropTitle.textContent = fileProto
        ? '拖入 HTML 文件'
        : '拖入 HTML 文件或站点目录'
    }
    if (btnPickFile) {
      btnPickFile.hidden = false
      btnPickFile.disabled = false
    }
    if (btnOpenFolder) {
      // file://：按钮仍显示但禁用，点击走弹窗；无目录 API 的浏览器才隐藏。
      btnOpenFolder.hidden = !(canDir || fileProto)
      btnOpenFolder.disabled = fileProto || !canDir
      btnOpenFolder.title = fileProto
        ? '本地打开下不可用，请用网址打开工作台'
        : ''
    }
    refreshRetainedSiteUi()
    if (dropZoneHint) {
      if (fileProto) {
        dropZoneHint.textContent = '选择或拖入 HTML 文件进行编辑；站点目录需用服务模式打开编辑'
      } else if (canDir) {
        dropZoneHint.textContent = 'HTML 文件：单页面编辑 · 站点目录：多页预览编辑并写回外联 CSS'
      } else if (canPicker) {
        dropZoneHint.textContent = '可选择或拖入 HTML 文件进行编辑 · 选择目录需 Chrome / Edge'
      } else {
        dropZoneHint.textContent = '选择或拖入 HTML 文件 · 加载后进入微调'
      }
    }
    setStatus()
  }

  function closeConfirmDialog(result) {
    if (!confirmOverlay) return
    confirmOverlay.classList.remove('is-open')
    document.body.classList.remove('dialog-open')
    setTimeout(function () {
      if (!confirmOverlay.classList.contains('is-open')) confirmOverlay.hidden = true
    }, 200)
    var resolver = confirmResolver
    confirmResolver = null
    if (resolver) resolver(!!result)
    var focusEl = confirmLastFocus
    confirmLastFocus = null
    if (focusEl && typeof focusEl.focus === 'function') {
      try { focusEl.focus() } catch (e) {}
    }
  }

  function confirmDialog(opts) {
    opts = opts || {}
    return new Promise(function (resolve) {
      if (!confirmOverlay) {
        resolve(window.confirm((opts.heading || '') + (opts.desc ? '\n' + opts.desc : '')))
        return
      }
      if (confirmResolver) {
        confirmResolver(false)
        confirmResolver = null
      }
      confirmResolver = resolve
      confirmLastFocus = document.activeElement
      // 确认框形态无标题栏：标题由正文粗标题承担。
      // 只有单行文案的提示（如错误反馈）：统一标题「操作失败」，原文案降为描述。
      // tone 'info'：中性提示（如用户主动取消），标题按原文显示，图标用信息色。
      var isInfo = opts.tone === 'info'
      var headingText = opts.heading || opts.message || ''
      var icon = document.getElementById('confirm-dialog-icon')
      if (icon) icon.className = 'vibe-dialog__icon ' + (isInfo ? 'vibe-dialog__icon--info' : 'vibe-dialog__icon--warn')
      if (opts.desc) {
        if (confirmHeading) confirmHeading.textContent = headingText
        if (confirmDesc) {
          confirmDesc.hidden = false
          confirmDesc.textContent = opts.desc
        }
      } else if (isInfo) {
        // 中性提示：单行文案直接作为标题，不显示「操作失败」。
        if (confirmHeading) confirmHeading.textContent = headingText
        if (confirmDesc) {
          confirmDesc.hidden = true
          confirmDesc.textContent = ''
        }
      } else {
        if (confirmHeading) confirmHeading.textContent = '操作失败'
        if (confirmDesc) {
          confirmDesc.hidden = false
          confirmDesc.textContent = headingText
        }
      }
      if (confirmOk) confirmOk.textContent = opts.okText || '确定'
      Array.prototype.forEach.call(confirmCancelBtns, function (btn) {
        if (btn.classList.contains('vibe-dialog__close')) {
          btn.hidden = false
          return
        }
        btn.textContent = opts.cancelText || '取消'
        // 警告式弹窗只需要「知道了」按钮（+ 头部关闭）。
        btn.hidden = !!opts.alertOnly
      })
      confirmOverlay.hidden = false
      document.body.classList.add('dialog-open')
      requestAnimationFrame(function () {
        confirmOverlay.classList.add('is-open')
        if (confirmOk) try { confirmOk.focus() } catch (e) {}
      })
    })
  }

  if (confirmOverlay) {
    confirmOverlay.addEventListener('click', function (e) {
      if (e.target === confirmOverlay) closeConfirmDialog(false)
    })
    Array.prototype.forEach.call(confirmCancelBtns, function (btn) {
      btn.addEventListener('click', function () { closeConfirmDialog(false) })
    })
    if (confirmOk) confirmOk.addEventListener('click', function () { closeConfirmDialog(true) })
    document.addEventListener('keydown', function (e) {
      if (!confirmOverlay.classList.contains('is-open')) return
      if (e.key === 'Escape') {
        e.preventDefault()
        closeConfirmDialog(false)
      }
    })
  }

  function activateTab(name) {
    var isSessions = name === 'sessions'
    Array.prototype.forEach.call(tabs, function(t) {
      var active = t.dataset.tab === name
      t.classList.toggle('active', active)
      t.setAttribute('aria-selected', active ? 'true' : 'false')
    })
    Array.prototype.forEach.call(contents, function(c) { c.classList.remove('active') })
    document.getElementById('tab-' + name).classList.add('active')
    if (entryFooter) entryFooter.hidden = isSessions
    var entryPanel = document.querySelector('.panel--entry')
    if (entryPanel) entryPanel.classList.toggle('is-sessions', isSessions)
  }

  Array.prototype.forEach.call(tabs, function(tab) {
    tab.addEventListener('click', function() { activateTab(tab.dataset.tab) })
  })
  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function(ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]
    })
  }

  function highlightHTML(source) {
    if (!source) return ''
    var parts = []
    var s = escapeHTML(source)
    s = s.replace(/(&lt;!--[\s\S]*?--&gt;)/g, function(m) {
      parts.push('<span class="tok-cmt">' + m + '</span>')
      return '\0' + (parts.length - 1) + '\0'
    })
    s = s.replace(/(&lt;\/?)(!?[\w:.-]+)([^&\0]*?)(\/?&gt;)/g, function(_, open, tag, rest, close) {
      rest = rest.replace(/(^|\s)([\w:.-]+)(?:(=)(&quot;[\s\S]*?&quot;|&#39;[\s\S]*?&#39;|[^\s\0&]*))?/g, function(__, sp, name, eq, val) {
        if (!eq) return sp + '<span class="tok-attr">' + name + '</span>'
        return sp + '<span class="tok-attr">' + name + '</span><span class="tok-pun">' + eq + '</span><span class="tok-str">' + (val || '') + '</span>'
      })
      return '<span class="tok-pun">' + open + '</span><span class="tok-tag">' + tag + '</span>' + rest + '<span class="tok-pun">' + close + '</span>'
    })
    return s.replace(/\0(\d+)\0/g, function(_, i) { return parts[Number(i)] })
  }

  function renderHighlight() {
    if (!highlightCode) return
    var value = textarea.value
    highlightCode.innerHTML = value ? highlightHTML(value) + '\n' : ''
    highlight.scrollTop = textarea.scrollTop
    highlight.scrollLeft = textarea.scrollLeft
  }

  function scheduleHighlight() {
    if (highlightFrame) cancelAnimationFrame(highlightFrame)
    highlightFrame = requestAnimationFrame(function() {
      highlightFrame = 0
      renderHighlight()
    })
  }

  function setTextareaValue(value) {
    textarea.value = value
    renderHighlight()
  }

  function checkReady() {
    var ready = !!textarea.value.trim()
    btnStart.disabled = !ready
  }
  textarea.addEventListener('input', function() {
    pendingSourceName = ''
    clearPendingFileHandle()
    scheduleHighlight()
    checkReady()
  })
  textarea.addEventListener('scroll', function() {
    if (!highlight) return
    highlight.scrollTop = textarea.scrollTop
    highlight.scrollLeft = textarea.scrollLeft
  })

  dropZone.addEventListener('click', function(e) {
    if (e.target && e.target.closest && e.target.closest('#btn-pick-file, #btn-open-folder')) return
    openHtmlFromUser()
  })
  dropZone.addEventListener('dragover', function(e) { e.preventDefault(); dropZone.classList.add('dragover') })
  dropZone.addEventListener('dragleave', function() { dropZone.classList.remove('dragover') })
  dropZone.addEventListener('drop', function(e) {
    e.preventDefault()
    dropZone.classList.remove('dragover')
    handleDrop(e)
  })
  fileInput.addEventListener('change', function() {
    if (fileInput.files[0]) {
      clearPendingFileHandle()
      readFile(fileInput.files[0], null)
    }
  })
  if (btnPickFile) {
    btnPickFile.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      openHtmlFromUser()
    })
  }
  if (btnOpenFolder) {
    btnOpenFolder.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      openDirectoryFromUser()
    })
  }

  function isFileProtocolWorkbench() {
    return Fs && typeof Fs.isFileProtocol === 'function'
      ? Fs.isFileProtocol()
      : (location.protocol === 'file:')
  }

  function rejectFileProtocolDirectory() {
    // 弹窗说明本次拦截；底部仍恢复 file:// 默认引导，不另写错误状态文案。
    updateFsHints()
    confirmDialog({
      title: '无法加载目录',
      heading: '无法加载目录',
      desc: '当前是本地文件模式，无法加载目录。请用服务模式打开工作台后再试。',
      okText: '知道了',
      alertOnly: true
    })
  }

  function looksLikeDirectoryDrop(dt) {
    if (!dt) return false
    var item = dt.items && dt.items[0]
    if (item && item.kind === 'file' && typeof item.webkitGetAsEntry === 'function') {
      try {
        var entry = item.webkitGetAsEntry()
        if (entry && entry.isDirectory) return true
      } catch (eEntry) {}
    }
    if (dt.files && dt.files.length) {
      var hasRel = false
      var i
      for (i = 0; i < dt.files.length; i++) {
        if (dt.files[i] && dt.files[i].webkitRelativePath) {
          hasRel = true
          break
        }
      }
      if (hasRel && dt.files.length > 1) return true
      // 不支持 File System Access 时拖入目录，首个条目常常无名无类型。
      var first = dt.files[0]
      if (first && !/\.html?$/i.test(first.name || '') && (!first.type || first.type === 'application/octet-stream') &&
          (first.size === 0 || !/\./.test(first.name || ''))) {
        return true
      }
    }
    return false
  }

  function openDirectoryFromUser() {
    if (isFileProtocolWorkbench()) {
      rejectFileProtocolDirectory()
      return
    }
    if (!siteShell || !SiteApi || !SiteApi.supportsDirectoryPicker()) {
      setStatus('当前浏览器不支持选择目录（常见于 Firefox / Safari）。请改用 Chrome / Edge，并用服务模式打开工作台。', 'error')
      return
    }
    SiteApi.pickDirectory({ mode: 'readwrite' }).then(function (handle) {
      if (!handle) return
      // 与拖入目录同一路径：拿到 DirectoryHandle 后都进 enterSiteMode。
      return enterSiteMode(handle)
    }).catch(function (err) {
      // 用户主动取消（AbortError）静默返回：选择器由用户亲手打开，
      // 取消意图明确，不弹「已取消」提示（与「选择文件」取消行为一致）。
      if (err && err.name === 'AbortError') return
      if (err && err.name === 'NotAllowedError') {
        confirmDialog({
          heading: '目录访问未授权',
          desc: '未进入编辑界面。重试时请在浏览器弹窗中选择「允许」。',
          tone: 'info',
          okText: '知道了',
          alertOnly: true
        })
        return
      }
      setStatus('无法选择目录：' + ((err && err.message) || '请换 Chrome / Edge 重试'), 'error')
    })
  }

  // 目录/文件在磁盘上已删除或移动（NotFoundError）：记录的唯一入口已失效，
  // 直接清掉记录本身，不弹窗打断（记录只是入口，与磁盘文件是否存在无关）。
  function isMissingEntryError(err) {
    if (!err) return false
    if (err.name === 'NotFoundError') return true
    return /could not be found|find the file|not found/i.test(String(err.message || ''))
  }

  /**
   * 站点目录唯一入口（选择目录 / 拖入目录共用）。
   * 只读与可写的用户提示由预览内 editor 统一弹出，工作台不再另弹一层。
   */
  function enterSiteMode(dirHandle, initialPage) {
    if (!siteShell) {
      setStatus('站点预览模块未加载。', 'error')
      return Promise.reject(new Error('site shell missing'))
    }
    // 防止站点 iframe 的编辑泄漏进工作台的旧版草稿。
    clearLegacyPageDraft()
    var openOpts = { requestWrite: true, interactive: true }
    if (initialPage) openOpts.initialPage = initialPage
    return siteShell.enterWithHandle(dirHandle, openOpts).then(function (store) {
      if (typeof siteShell.queryRetainedAccess === 'function') {
        siteShell.queryRetainedAccess().then(refreshRetainedSiteUi).catch(function () {})
      } else {
        refreshRetainedSiteUi({
          handle: dirHandle,
          readable: true,
          name: (dirHandle && dirHandle.name) || ''
        })
      }
      // 记录列表：保留可续用的站点条目（句柄存于 IndexedDB）。
      rememberSiteSession(dirHandle, store && store.currentHtmlPath).catch(function () {})
      updateFsHints()
      return store
    }).catch(function (err) {
      // 读权限被拒（用户在浏览器权限弹窗点了取消/关闭）时给出明确的中文反馈，
      // 而不是透传英文原始错误。
      var raw = (err && err.message) || '请重试'
      if (err && /read permission denied/i.test(raw)) {
        confirmDialog({
          heading: '目录未授权',
          desc: '未授权读取该目录，已停留在工作台、未进入编辑界面。重试时请在浏览器弹窗中选择「允许」。',
          tone: 'info',
          okText: '知道了',
          alertOnly: true
        })
        // 已就地反馈：不再重抛，避免外层 catch 再弹一层「操作失败」覆盖掉本提示。
        return null
      }
      setStatus('打开目录失败：' + raw, 'error')
      throw err
    })
  }

  function markDropZoneLoaded(name, linked, writable) {
    // file:// 工作台无法写回/另存（编辑界面只保留下载），句柄提示在此无意义。
    var note = isFileProtocolWorkbench()
      ? '当前为本地文件模式，仅支持下载 HTML；写回需用服务模式打开工作台'
      : (!linked
        ? '未绑定原文件，保存需另存为'
        : (writable
          ? '已获得写回权限，保存将覆盖原文件'
          : '已打开本地文件，保存时将请求写入授权'))
    dropZone.innerHTML =
      '<p>已加载：' + escapeHTML(name) + '</p>' +
      '<small>' + note + ' · 可切回“导入文件”重新选择</small>'
  }

  // 只查询写权限、不请求——打开文件时不弹浏览器原生授权框（与「继续」恢复
  // 的延后授权一致）：已 granted 则直接可写回；prompt 由保存时在点击栈内请求。
  function queryHandleWritable(handle) {
    if (!handle) return Promise.resolve(false)
    var opts = { mode: 'readwrite' }
    var query = handle.queryPermission ? handle.queryPermission(opts) : Promise.resolve('granted')
    return Promise.resolve(query).then(function (status) {
      return status === 'granted'
    }).catch(function () { return false })
  }

  function readFile(file, handle) {
    if (!file || !/\.(html|htm)$/i.test(file.name)) {
      setStatus('请选择需要修改的 .html 或 .htm 文件。', 'error')
      return
    }
    var startWith = function (linkedHandle, writable) {
      setPendingFileHandle(linkedHandle || null)
      var reader = new FileReader()
      reader.onload = function(e) {
        pendingSourceName = file.name
        var htmlText = e.target.result
        setTextareaValue(htmlText)
        // 停留在文件页签 —— 切到粘贴会在 document.write 前闪现源码。
        activateTab('file')
        markDropZoneLoaded(file.name, !!linkedHandle, !!writable)
        var siteHint = htmlHasLocalStylesheets(htmlText)
          ? '；站内 CSS 需「选择目录」才能写回'
          : ''
        setStatus(
          !linkedHandle
            ? ('已加载 ' + file.name + '，正在进入精修' + siteHint + '…')
            : (writable
              ? ('已加载 ' + file.name + '，正在进入精修（已获写回权限）' + siteHint + '…')
              : ('已加载 ' + file.name + '，正在进入精修（保存时需授权）' + siteHint + '…')),
          'ready'
        )
        // handleVerified: linkedHandle 已在选文件时验证过 readwrite 权限，
        // 编辑器可同步初始为可写回（同一标签页内授权保持有效）。
        startEditing({ handleVerified: !!linkedHandle && !!writable })
      }
      reader.onerror = function() {
        clearPendingFileHandle()
        setStatus('文件读取失败，请重新选择。', 'error')
      }
      reader.readAsText(file)
    }
    if (!handle) {
      startWith(null, false)
      return
    }
    // 带句柄路径（拖入 / 系统选择器）：外链 CSS 预检必须发生在浏览器原生权限
    // 弹窗（「将所做更改保存至 xxx?」）之前——否则用户先授权、跳转后才发现
    // 样式无法写回。命中即阻止打开，只给「选择目录」或「返回」两条路。
    var preCheck = new FileReader()
    preCheck.onload = function (e) {
      if (!htmlHasExternalStylesheet(String(e.target.result || ''))) {
        // 即使尚未授予写权限，也始终保留 FileSystemFileHandle。
        // 丢掉它会导致保存只能「另存为」到下载目录，原文件保持不变。
        // 写权限不在打开时请求（避免弹原生授权框）：保存时在点击栈内再要。
        queryHandleWritable(handle).then(function (writable) {
          startWith(handle, writable)
        })
        return
      }
      confirmDialog({
        heading: '该页面的样式来自外链 CSS 文件',
        desc: '当前打开方式无法把样式修改保存回 CSS 文件。建议改用「选择目录」加载站点目录，即可直接写回 CSS 文件。',
        okText: '选择目录',
        cancelText: '返回'
      }).then(function (pickDir) {
        if (pickDir) openDirectoryFromUser()
        // 返回：停留工作台，不进入该文件的编辑会话。
      })
    }
    preCheck.onerror = function () {
      // 预检读取失败不拦截，按原流程走（startWith 内部有读取失败的反馈）。
      queryHandleWritable(handle).then(function (writable) {
        startWith(handle, writable)
      })
    }
    preCheck.readAsText(file)
  }

  function openHtmlPreferSite(file, handle) {
    if (!file || !handle || handle.kind !== 'file' || !siteShell ||
        typeof siteShell.resolveFileInRetainedSite !== 'function') {
      readFile(file, handle || null)
      return
    }
    // 在本次用户手势（拖放/选择器）下重新请求目录权限。
    // 重载后 IndexedDB 仍有句柄，但权限已降为 "prompt"。
    siteShell.resolveFileInRetainedSite(handle, { interactive: true }).then(function (relPath) {
      if (!relPath) {
        if (typeof siteShell.queryRetainedAccess === 'function') {
          return siteShell.queryRetainedAccess().then(function (access) {
            refreshRetainedSiteUi(access)
            if (access && access.handle && !access.readable) {
              setStatus('站点「' + (access.name || '') + '」需要重新授权。请再点「选择目录」，或拖入该目录。')
            } else if (access && access.handle) {
              setStatus('该 HTML 不在已授权站点「' + (access.name || '') + '」内，改为单文件精修…')
            }
            readFile(file, handle)
          })
        }
        readFile(file, handle)
        return null
      }
      setStatus('已识别为已授权站点内的「' + relPath + '」，正在以站点模式打开…', 'ready')
      return siteShell.openResolvedPage(relPath, { interactive: true }).then(function () {
        if (typeof siteShell.queryRetainedAccess === 'function') {
          siteShell.queryRetainedAccess().then(refreshRetainedSiteUi).catch(function () {})
        }
        setStatus('已在站点模式打开 ' + relPath, 'ready')
      }).catch(function (err) {
        setStatus('站点模式打开失败（' + ((err && err.message) || '权限或句柄失效') + '），改为单文件精修…')
        readFile(file, handle)
      })
    }).catch(function () {
      readFile(file, handle)
    })
  }

  function openHtmlFromUser() {
    if (Fs && Fs.supportsOpenPicker && Fs.supportsOpenPicker()) {
      globalShowOpenFilePicker().then(function (handle) {
        if (!handle) return
        return handle.getFile().then(function (file) {
          openHtmlPreferSite(file, handle)
        })
      }).catch(function (err) {
        if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return
        setStatus('无法使用系统打开对话框，已改为普通选择。', 'error')
        fileInput.click()
      })
      return
    }
    fileInput.click()
  }

  function globalShowOpenFilePicker() {
    return window.showOpenFilePicker({
      multiple: false,
      types: [{
        description: 'HTML',
        accept: { 'text/html': ['.html', '.htm'] }
      }]
    }).then(function (handles) {
      return handles && handles[0] ? handles[0] : null
    })
  }

  function handleDrop(e) {
    var dt = e.dataTransfer
    if (!dt) return
    var fileProto = isFileProtocolWorkbench()
    if (fileProto && looksLikeDirectoryDrop(dt)) {
      rejectFileProtocolDirectory()
      return
    }
    var item = dt.items && dt.items[0]
    var canHandle = item && item.kind === 'file' &&
      typeof item.getAsFileSystemHandle === 'function' &&
      ((Fs && Fs.supportsDragHandle && Fs.supportsDragHandle()) ||
        (SiteApi && SiteApi.supportsDirectoryDrag && SiteApi.supportsDirectoryDrag()))
    if (canHandle) {
      item.getAsFileSystemHandle().then(function (handle) {
        if (!handle) {
          if (dt.files && dt.files[0]) readFile(dt.files[0], null)
          return
        }
        if (handle.kind === 'directory') {
          if (isFileProtocolWorkbench()) {
            rejectFileProtocolDirectory()
            return
          }
          // 与「选择目录」相同：enterSiteMode → SiteStore.openDirectory
          return enterSiteMode(handle)
        }
        if (handle.kind !== 'file') {
          if (dt.files && dt.files[0]) readFile(dt.files[0], null)
          return
        }
        return handle.getFile().then(function (file) {
          openHtmlPreferSite(file, handle)
        })
      }).catch(function () {
        if (fileProto && looksLikeDirectoryDrop(dt)) {
          rejectFileProtocolDirectory()
          return
        }
        if (dt.files && dt.files[0]) readFile(dt.files[0], null)
      })
      return
    }
    if (dt.files && dt.files[0]) readFile(dt.files[0], null)
  }

  // 编辑态阻断页面自身脚本：脚本运行时注入/改写的 DOM 不属于源码，编辑活 DOM
  // 保存会把它们烤进文件（如 lite 壳页 mountFrame 注入侧栏顶栏导致保存损坏）。
  // 原始 type 记在 data-ve-orig-type，导出时由 editor.js 还原；数据块 type 不动。
  var EXECUTABLE_SCRIPT_TYPE_RE = /^(?:module|text\/javascript|application\/javascript|text\/ecmascript|application\/ecmascript)$/i
  var BLOCKED_SCRIPT_TYPE = 'text/x-ve-blocked'

  function blockPageScriptsForEditing(doc) {
    Array.prototype.forEach.call(doc.querySelectorAll('script'), function (el) {
      if (el.hasAttribute('data-ve')) return
      var type = (el.getAttribute('type') || '').trim()
      if (type && !EXECUTABLE_SCRIPT_TYPE_RE.test(type)) return
      el.setAttribute('data-ve-orig-type', type)
      el.setAttribute('type', BLOCKED_SCRIPT_TYPE)
    })
    // 脚本被阻断后 <noscript> 样式不生效（浏览器仍认为脚本可执行），FOUC 防闪
    // 模板（body{visibility:hidden} 等脚本加类解除）会让编辑视图整页空白。
    // 激活 noscript 内的样式为真实 <style data-ve>，导出时随编辑器标记剥离。
    // DOMParser 文档禁用脚本，noscript 内容解析为真实 DOM；活动文档里是原始
    // 文本——两种形态都要支持。
    Array.prototype.forEach.call(doc.querySelectorAll('noscript'), function (ns) {
      var cssText = ''
      var styleEl = ns.querySelector ? ns.querySelector('style') : null
      if (styleEl) {
        cssText = styleEl.textContent || ''
      } else {
        var m = (ns.textContent || '').match(/<style[^>]*>([\s\S]*?)<\/style>/i)
        cssText = m ? m[1] : ''
      }
      if (!cssText.trim()) return
      var style = doc.createElement('style')
      style.setAttribute('data-ve', '1')
      style.setAttribute('data-ve-noscript-activator', '1')
      style.textContent = cssText
      var host = doc.head || doc.documentElement
      if (host) host.appendChild(style)
    })
  }

  function stripEditorArtifacts(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html')
    Array.prototype.forEach.call(doc.querySelectorAll('#__ve-root, .__ve-toggle, style[data-ve], script[data-ve]'), function(el) {
      if (el.parentNode) el.parentNode.removeChild(el)
    })
    Array.prototype.forEach.call(doc.querySelectorAll('script[src]'), function(el) {
      var src = el.getAttribute('src') || ''
      if (/(^|\/)editor\.js(?:[?#].*)?$/i.test(src) && el.parentNode) el.parentNode.removeChild(el)
    })
    Array.prototype.forEach.call(doc.querySelectorAll('[data-ve-editing], [data-ve-prev-contenteditable]'), function(el) {
      var prev = el.getAttribute('data-ve-prev-contenteditable')
      if (prev && prev !== '__ve_absent') el.setAttribute('contenteditable', prev)
      else el.removeAttribute('contenteditable')
      el.removeAttribute('data-ve-editing')
      el.removeAttribute('data-ve-prev-contenteditable')
    })
    blockPageScriptsForEditing(doc)
    return '<!DOCTYPE html>\n' + doc.documentElement.outerHTML
  }

  // editor.js 之前必须先加载的数据文件（图标 / 英文词典 / 面板 schema）。
  // 顺序敏感：icons → en → style-panel → editor，全部用 async=false 保证按插入顺序执行。
  var EDITOR_DATA_SCRIPTS = [
    '../assets/editor/data/icons.js',
    '../assets/editor/lang/en.js',
    '../assets/editor/data/style-panel.js'
  ]

  function resolveDataScriptSrcs(editorSrc) {
    var base = editorSrc
    try { base = new URL(editorSrc, location.href).href } catch (eBase) {}
    var out = []
    EDITOR_DATA_SCRIPTS.forEach(function (rel) {
      try {
        var u = new URL(rel, base)
        // 数据文件（词典/图标/schema）内容会随版本更新，加时间戳防缓存。
        u.searchParams.set('v', Date.now())
        out.push(u.href)
      } catch (e) {}
    })
    return out
  }

  // 按顺序挂载一串脚本：动态插入的 classic script 默认 async，必须显式置 false，
  // 浏览器才会把它们排进「按顺序执行」队列（site-preview.js 的注入也是这个做法）。
  function appendScriptChain(list) {
    ;(list || []).forEach(function (src) {
      if (!src) return
      var s = document.createElement('script')
      s.async = false
      s.src = src
      s.setAttribute('data-ve', '1')
      ;(document.head || document.documentElement).appendChild(s)
    })
  }

  function editorBootstrapScript(src) {
    var list = resolveDataScriptSrcs(src).concat([src])
    return '<script data-ve="1">(function(){try{sessionStorage.setItem("__ve-auto-edit","1")}catch(e){}' +
      'var list=' + JSON.stringify(list) + ';' +
      'for(var i=0;i<list.length;i++){var s=document.createElement("script");s.async=false;s.src=list[i];s.setAttribute("data-ve","1");document.head.appendChild(s)}' +
      '})();<\/script>'
  }

  function loadSessions() {
    try {
      var raw = localStorage.getItem(SESSIONS_KEY)
      var list = raw ? JSON.parse(raw) : []
      return Array.isArray(list) ? list : []
    } catch (e) {
      return []
    }
  }

  function persistSessions(list) {
    var next = list || []
    // 被挤出上限的记录同步清掉持久化句柄，避免 IDB 里遗留无法再触达的授权句柄。
    if (next.length > MAX_SESSIONS && Fs && typeof Fs.clear === 'function') {
      next.slice(MAX_SESSIONS).forEach(function (item) {
        if (item && item.id) Fs.clear(item.id).catch(function () {})
      })
    }
    while (next.length > MAX_SESSIONS) next.pop()
    try {
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(next))
      return true
    } catch (err) {
      while (next.length > 1) {
        var dropped = next.pop()
        if (dropped && dropped.id && Fs && typeof Fs.clear === 'function') {
          Fs.clear(dropped.id).catch(function () {})
        }
        try {
          localStorage.setItem(SESSIONS_KEY, JSON.stringify(next))
          return true
        } catch (err2) {}
      }
      try { localStorage.removeItem(SESSIONS_KEY) } catch (err3) {}
      return false
    }
  }

  function upsertSession(session) {
    if (!session || !session.id) return null
    var kind = session.kind === 'site' ? 'site' : 'html'
    if (kind === 'html' && !(session.html && String(session.html).trim())) return null
    var list = loadSessions().filter(function (item) { return item.id !== session.id })
    var row = {
      id: session.id,
      kind: kind,
      name: session.name || (kind === 'site' ? '站点目录' : '未命名页面'),
      updatedAt: session.updatedAt || Date.now()
    }
    if (kind === 'site') {
      row.dirName = session.dirName || session.name || ''
      if (session.lastPage) row.lastPage = String(session.lastPage)
      else if (session.lastPage === '') row.lastPage = ''
    } else {
      row.html = String(session.html)
    }
    list.unshift(row)
    persistSessions(list)
    return session.id
  }

  function getSession(id) {
    var list = loadSessions()
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i]
    }
    return null
  }

  function removeSession(id) {
    var session = getSession(id)
    persistSessions(loadSessions().filter(function (item) { return item.id !== id }))
    // 任何类型的记录都清掉持久化句柄：工具侧不再持有对该文件/目录的任何访问能力。
    // （浏览器层面的授权无法用代码撤销——File System Access 没有 revoke API，
    // 但句柄删除后工具已无从发起访问；用户可在 chrome://settings/content/fileEditing 手动移除站点级授权。）
    if (session && Fs && typeof Fs.clear === 'function') {
      Fs.clear(id).catch(function () {})
    }
    // 站点记录还需清「续用站点目录」句柄（__ve-site-dir）：rememberSiteSession
    // 会额外存一份全局目录句柄，留着它会让 migrateRetainedSiteToSession 在
    // 下次启动时把已删除的记录复活。
    if (session && session.kind === 'site' && Fs && typeof Fs.clearSiteDir === 'function') {
      Fs.clearSiteDir().catch(function () {})
    }
  }

  function handlesSameEntry(a, b) {
    if (!a || !b) return Promise.resolve(false)
    if (typeof a.isSameEntry !== 'function') {
      return Promise.resolve(!!(a.name && b.name && a.name === b.name && a.kind === b.kind))
    }
    return Promise.resolve(a.isSameEntry(b)).then(function (same) {
      return !!same
    }).catch(function () { return false })
  }

  function findSiteSessionByHandle(dirHandle) {
    if (!dirHandle || !Fs || typeof Fs.load !== 'function') return Promise.resolve(null)
    var sites = loadSessions().filter(function (item) { return item.kind === 'site' })
    if (!sites.length) return Promise.resolve(null)
    var chain = Promise.resolve(null)
    sites.forEach(function (item) {
      chain = chain.then(function (found) {
        if (found) return found
        return Fs.load(item.id).then(function (handle) {
          if (!handle || handle.kind !== 'directory') return null
          return handlesSameEntry(dirHandle, handle).then(function (same) {
            return same ? item : null
          })
        }).catch(function () { return null })
      })
    })
    return chain
  }

  function sitePageFileName(path) {
    var raw = String(path || '').replace(/\\/g, '/').replace(/^\/+/, '')
    if (!raw) return ''
    var parts = raw.split('/')
    return parts[parts.length - 1] || raw
  }

  function rememberSiteSession(dirHandle, lastPage) {
    if (!dirHandle || dirHandle.kind !== 'directory') return Promise.resolve(null)
    var name = dirHandle.name || '站点目录'
    var page = String(lastPage || '').replace(/\\/g, '/').replace(/^\/+/, '')
    return findSiteSessionByHandle(dirHandle).then(function (existing) {
      var id = existing
        ? existing.id
        : ('site-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6))
      upsertSession({
        id: id,
        kind: 'site',
        name: name,
        dirName: name,
        lastPage: page || (existing && existing.lastPage) || '',
        updatedAt: Date.now()
      })
      var tasks = []
      if (Fs && typeof Fs.save === 'function') tasks.push(Fs.save(id, dirHandle))
      if (Fs && typeof Fs.saveSiteDir === 'function') tasks.push(Fs.saveSiteDir(dirHandle))
      return Promise.all(tasks).then(function () {
        renderSessions()
        return id
      })
    })
  }

  function migrateRetainedSiteToSession() {
    if (!Fs || typeof Fs.loadSiteDir !== 'function') return
    var hasSite = loadSessions().some(function (item) { return item.kind === 'site' })
    if (hasSite) return
    Fs.loadSiteDir().then(function (handle) {
      if (!handle || handle.kind !== 'directory') return null
      return rememberSiteSession(handle)
    }).catch(function () {})
  }

  function resumeSiteSession(session) {
    if (!session || session.kind !== 'site') return
    if (!siteShell) {
      setStatus('站点预览模块未加载。', 'error')
      return
    }
    if (!Fs || typeof Fs.load !== 'function') {
      setStatus('无法恢复站点目录，请重新「选择目录」。', 'error')
      return
    }
    setStatus('正在恢复站点「' + (session.name || '站点目录') + '」…', 'ready')
    Fs.load(session.id).then(function (handle) {
      if (!handle || handle.kind !== 'directory') {
        setStatus('找不到该站点目录授权，请重新「选择目录」。', 'error')
        return null
      }
      return enterSiteMode(handle, session.lastPage || '')
    }).catch(function (err) {
      if (isMissingEntryError(err)) {
        // 目录已在磁盘上删除/移动：走默认删除确认弹窗，与手动删除记录同一提示。
        confirmDialog({
          title: '警告提示',
          heading: '确定删除修改记录？',
          desc: '删除记录不会影响本地文件。'
        }).then(function (ok) {
          if (!ok) {
            setStatus('')
            return
          }
          removeSession(session.id)
          renderSessions()
          setStatus('已删除修改记录。')
        })
        return
      }
      setStatus('恢复站点失败：' + ((err && err.message) || '请重新选择目录'), 'error')
    })
  }

  function formatSessionTime(ts) {
    var d = new Date(ts || Date.now())
    if (isNaN(d.getTime())) return ''
    var pad = function (n) { return n < 10 ? '0' + n : String(n) }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  }

  function formatBytes(html) {
    var n = (html && html.length) || 0
    if (n < 1024) return n + ' B'
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB'
    return (n / (1024 * 1024)).toFixed(1) + ' MB'
  }

  function renderSessions() {
    if (!sessionsList) return
    var list = loadSessions()
    sessionsList.innerHTML = ''
    if (sessionsBadge) {
      if (list.length) {
        sessionsBadge.hidden = false
        sessionsBadge.textContent = String(list.length)
      } else {
        sessionsBadge.hidden = true
        sessionsBadge.textContent = '0'
      }
    }
    if (!list.length) {
      sessionsList.hidden = true
      if (sessionsEmpty) sessionsEmpty.hidden = false
      return
    }
    sessionsList.hidden = false
    if (sessionsEmpty) sessionsEmpty.hidden = true
    list.forEach(function (item) {
      var isSite = item.kind === 'site'
      var li = document.createElement('li')
      li.className = 'sessions__item' + (isSite ? ' is-site' : '')
      li.innerHTML =
        '<div class="sessions__meta">' +
          '<strong class="sessions__name">' +
            '<span class="sessions__kind ' + (isSite ? 'is-site' : 'is-page') + '">' +
              '<i class="fa-solid ' + (isSite ? 'fa-folder-open' : 'fa-file') + '" aria-hidden="true"></i>' +
              '<span>' + (isSite ? '站点' : '页面') + '</span>' +
            '</span>' +
            '<span class="sessions__name-text"></span>' +
          '</strong>' +
          '<span class="sessions__sub"></span>' +
        '</div>' +
        '<div class="sessions__actions">' +
          '<button type="button" class="btn btn-primary btn-sm" data-action="resume">继续</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="delete">删除</button>' +
        '</div>'
      li.querySelector('.sessions__name-text').textContent =
        item.name || (isSite ? '站点目录' : '未命名页面')
      if (isSite) {
        var lastFile = sitePageFileName(item.lastPage)
        li.querySelector('.sessions__sub').textContent = lastFile
          ? (formatSessionTime(item.updatedAt) + ' · 最后编辑：' + lastFile)
          : (formatSessionTime(item.updatedAt) + ' · 站点目录')
      } else {
        li.querySelector('.sessions__sub').textContent =
          formatSessionTime(item.updatedAt) + ' · 文件大小：' + formatBytes(item.html)
      }
      li.querySelector('[data-action="resume"]').addEventListener('click', function () {
        resumeSession(item.id)
      })
      li.querySelector('[data-action="delete"]').addEventListener('click', function () {
        confirmDialog({
          title: '警告提示',
          heading: '确定删除修改记录？',
          desc: '删除记录不会影响本地文件。'
        }).then(function (ok) {
          if (!ok) return
          removeSession(item.id)
          renderSessions()
          setStatus('已删除修改记录。')
        })
      })
      sessionsList.appendChild(li)
    })
  }

  function clearLegacyPageDraft() {
    try {
      sessionStorage.removeItem('__ve-page-draft')
      sessionStorage.removeItem('__ve-draft-bootstrapped')
      sessionStorage.removeItem('__ve-discard-draft')
    } catch (e) {}
  }

  function migrateLegacyPageDraft() {
    try {
      // Site-mode drafts must never become「上次未完成的修改」page records.
      var siteMode = false
      try { siteMode = sessionStorage.getItem('__ve-site-mode') === '1' } catch (eSite) {}
      if (siteMode) {
        clearLegacyPageDraft()
        return
      }
      var raw = sessionStorage.getItem('__ve-page-draft')
      if (!raw) return
      var draft = JSON.parse(raw)
      var html = draft && draft.html ? String(draft.html) : ''
      // 丢弃明显来自站点预览 iframe 的草稿。
      if (html && /data-ve-site-preview\s*=\s*["']?1["']?/i.test(html)) {
        clearLegacyPageDraft()
        return
      }
      if (html.trim()) {
        upsertSession({
          id: 'migrated-' + Date.now(),
          name: '上次未完成的修改',
          updatedAt: Date.now(),
          html: html
        })
      }
      clearLegacyPageDraft()
      try { sessionStorage.removeItem('__ve-auto-edit') } catch (eAuto) {}
    } catch (e) {}
  }

  function clearWorkbenchFlags() {
    try {
      sessionStorage.removeItem('__ve-discard-draft')
      sessionStorage.removeItem('__ve-page-draft')
      sessionStorage.removeItem('__ve-draft-bootstrapped')
      sessionStorage.removeItem('__ve-workbench')
      sessionStorage.removeItem('__ve-session-id')
      sessionStorage.removeItem('__ve-session-name')
      sessionStorage.removeItem('__ve-has-file-handle')
      sessionStorage.removeItem('__ve-file-handle-name')
      sessionStorage.removeItem('__ve-site-mode')
    } catch (e) {}
  }

  function htmlHasLocalStylesheets(html) {
    try {
      var doc = new DOMParser().parseFromString(html, 'text/html')
      var links = doc.querySelectorAll('link[rel="stylesheet"][href]')
      for (var i = 0; i < links.length; i++) {
        var href = String(links[i].getAttribute('href') || '').trim()
        if (!href) continue
        if (/^(?:https?:)?\/\//i.test(href) || /^(?:data|blob):/i.test(href)) continue
        return true
      }
    } catch (e) {}
    return false
  }

  function makeSessionId() {
    return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  }

  function defaultSessionName() {
    if (pendingSourceName) return pendingSourceName
    var now = new Date()
    var pad = function (n) { return n < 10 ? '0' + n : String(n) }
    return '粘贴 HTML · ' + pad(now.getHours()) + ':' + pad(now.getMinutes())
  }

  function resolveEditorScriptSrc() {
    // 始终从工作台 URL 解析，让线上（/pageeditor/）与 localhost 共用
    // 同一路径；相对解析避免部署路径调整后脚本地址失效。
    var editorURL = new URL('scripts/editor.js', location.href)
    editorURL.searchParams.set('v', Date.now())
    return editorURL.href
  }

  function resolveFsHandleStoreSrc() {
    var url = new URL('assets/editor/js/fs-handle-store.js', location.href)
    url.searchParams.set('v', Date.now())
    return url.href
  }

  function veTextFingerprint(text) {
    var s = String(text || '')
    var h = 5381
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
    return s.length + ':' + (h >>> 0).toString(36)
  }

  // P7 导出白名单基线：从原始 HTML（DOMParser 解析，扩展不会污染该文档）登记 head 资源与 html/body class，
  // 经 window.__VE_SOURCE_BASELINE 传入编辑器；导出时不在基线内的资源视为扩展注入并剔除。
  function buildSourceBaselineJson(htmlText) {
    try {
      var doc = new DOMParser().parseFromString(htmlText, 'text/html')
      var headEl = doc.head || doc.querySelector('head')
      var head = []
      Array.prototype.forEach.call(headEl ? headEl.querySelectorAll('style, link, script') : [], function (el) {
        var tag = el.tagName.toLowerCase()
        var key
        if (tag === 'link') key = 'link:' + (el.getAttribute('href') || '')
        else if (tag === 'script') {
          var src = el.getAttribute('src')
          key = src ? 'script:' + src : 'iscript:' + veTextFingerprint(el.textContent)
        } else if (tag === 'style') key = 'style:' + veTextFingerprint(el.textContent)
        if (key) head.push(key)
      })
      function classList(el) { return el ? [].slice.call(el.classList || []) : [] }
      return JSON.stringify({
        head: head,
        htmlClasses: classList(doc.documentElement),
        bodyClasses: classList(doc.body)
      }).replace(/<\//g, '<\\/')
    } catch (e) { return null }
  }

  // 外链 CSS 预检（规则与 editor.js countExternalStyleLinks 一致：
  // 排除 data:/blob:/javascript:、编辑器自注入资源与纯字体样式表）。
  function htmlHasExternalStylesheet(html) {
    try {
      var doc = new DOMParser().parseFromString(html, 'text/html')
      var links = doc.querySelectorAll('link[rel~="stylesheet"][href]')
      for (var i = 0; i < links.length; i++) {
        var link = links[i]
        if (link.getAttribute('data-ve') || link.getAttribute('data-ve-fonts')) continue
        var href = String(link.getAttribute('href') || '').trim()
        if (!href || /^(data:|blob:|javascript:)/i.test(href)) continue
        // 纯字体样式表（@font-face/图标字体）没有可写回的布局样式，不算外链 CSS。
        if (/font|typekit/i.test(href)) continue
        return true
      }
    } catch (e) {}
    return false
  }

  function startEditing(opts) {
    opts = opts || {}
    var html = (opts.html != null ? opts.html : textarea.value).trim()
    if (!html) return
    // 跳转前就在工作台弹「外链 CSS」提示（此前是 document.write 跳转之后才弹，
    // 用户不知道为什么会突然出现）。与拖入带句柄文件同策略：阻断打开，
    // 只给「选择目录」（改用目录模式，CSS 可直接写回）或「返回」两条路，
    // 不再提供「继续编辑」——外链 CSS 的样式改动无论怎么保都落不到文件。
    if (htmlHasExternalStylesheet(html)) {
      confirmDialog({
        heading: '该页面的样式来自外链 CSS 文件',
        desc: '当前打开方式无法把样式修改保存回 CSS 文件。建议改用「选择目录」加载站点目录，即可直接写回 CSS 文件。',
        okText: '选择目录',
        cancelText: '返回'
      }).then(function (pickDir) {
        if (pickDir) openDirectoryFromUser()
        // 返回：停留工作台，不进入编辑会话。
      })
      return
    }
    startEditingBody(opts, html)
  }

  function startEditingBody(opts, html) {
    if (!html.match(/<html[\s>]/i)) {
      html = '<!DOCTYPE html>\n<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body>\n' + html + '\n</body></html>'
    }

    html = stripEditorArtifacts(html)

    var sessionId = opts.sessionId || makeSessionId()
    var sessionName = opts.name || defaultSessionName()
    upsertSession({
      id: sessionId,
      name: sessionName,
      updatedAt: Date.now(),
      html: html
    })

    var handleToPersist = opts.clearFileHandle ? null : pendingFileHandle
    if (opts.clearFileHandle) clearPendingFileHandle()

    try {
      sessionStorage.setItem('__ve-workbench', '1')
      sessionStorage.setItem('__ve-session-id', sessionId)
      sessionStorage.setItem('__ve-session-name', sessionName)
      sessionStorage.setItem('__ve-auto-edit', '1')
      sessionStorage.removeItem('__ve-page-draft')
      sessionStorage.removeItem('__ve-draft-bootstrapped')
      sessionStorage.removeItem('__ve-discard-draft')
      // 单文件路径不得继承目录模式的标志位。
      sessionStorage.removeItem('__ve-site-mode')
      if (handleToPersist) {
        sessionStorage.setItem('__ve-has-file-handle', '1')
        try {
          sessionStorage.setItem(
            '__ve-file-handle-name',
            handleToPersist.name || pendingSourceName || ''
          )
        } catch (eName) {}
      } else {
        sessionStorage.removeItem('__ve-has-file-handle')
        sessionStorage.removeItem('__ve-file-handle-name')
      }
    } catch (e) {}

    var editorSrc = resolveEditorScriptSrc()
    var storeSrc = resolveFsHandleStoreSrc()
    // 基线以 stripEditorArtifacts 之后的 html 为准（即将真正运行的源码）。
    var baselineJson = buildSourceBaselineJson(html)
    var baselineScript = baselineJson
      ? '<script data-ve="1">window.__VE_SOURCE_BASELINE=' + baselineJson + '<\/script>'
      : ''
    var script =
      baselineScript +
      '<script src="' + storeSrc + '" data-ve="1"><\/script>' +
      editorBootstrapScript(editorSrc)

    if (html.indexOf('</body>') !== -1) {
      html = html.replace('</body>', script + '</body>')
    } else if (html.indexOf('</html>') !== -1) {
      html = html.replace('</html>', script + '</html>')
    } else {
      html += script
    }

    function writeDocument() {
      var bridgeSnapshot = handleToPersist
        ? { sessionId: sessionId, handle: handleToPersist, verified: !!opts.handleVerified }
        : null
      document.open()
      document.write(html)
      document.close()
      // 某些内核下 document.open() 会丢失自定义 window 字段 —— 重新断言。
      try {
        if (bridgeSnapshot) window.__veFileHandleBridge = bridgeSnapshot
        else {
          try { delete window.__veFileHandleBridge } catch (eClr) { window.__veFileHandleBridge = null }
        }
      } catch (eBridge2) {}

      function ensureEditorMounted(tries) {
        if (document.querySelector('.__ve-toolbar.__ve-is-visible')) return
        var toggle = document.querySelector('.__ve-toggle')
        if (document.getElementById('__ve-root')) {
          if (toggle && !toggle.classList.contains('__ve-is-active')) toggle.click()
          return
        }
        try {
          sessionStorage.setItem('__ve-auto-edit', '1')
        } catch (e) {}
        if (!document.querySelector('script[data-ve][src*="editor.js"], script[src*="editor.js"]')) {
          appendScriptChain(resolveDataScriptSrcs(editorSrc).concat([editorSrc]))
        }
        if (tries > 0) setTimeout(function() { ensureEditorMounted(tries - 1) }, 250)
      }

      setTimeout(function() { ensureEditorMounted(4) }, 250)
    }

    function persistThenWrite() {
      // window 在 document.open/write 后存活；把句柄保存在此处作为主桥接。
      try {
        if (handleToPersist) {
          window.__veFileHandleBridge = { sessionId: sessionId, handle: handleToPersist, verified: !!opts.handleVerified }
        } else {
          try { delete window.__veFileHandleBridge } catch (eBridge) { window.__veFileHandleBridge = null }
        }
      } catch (eWin) {}

      if (!handleToPersist) {
        writeDocument()
        return
      }
      if (!Fs || typeof Fs.save !== 'function') {
        clearPendingFileHandle()
        writeDocument()
        return
      }
      Fs.save(sessionId, handleToPersist).then(function () {
        clearPendingFileHandle()
        writeDocument()
      }).catch(function () {
        // 保留 __ve-has-file-handle 与 window 桥接；IndexedDB 仅作备份。
        clearPendingFileHandle()
        writeDocument()
      })
    }

    persistThenWrite()
  }

  function resumeSession(id) {
    var session = getSession(id)
    if (!session) {
      setStatus('找不到这条修改记录。', 'error')
      renderSessions()
      return
    }
    if (session.kind === 'site') {
      resumeSiteSession(session)
      return
    }
    if (!session.html) {
      setStatus('找不到这条修改记录。', 'error')
      renderSessions()
      return
    }
    pendingSourceName = session.name || ''
    // 不再把 HTML 预填进粘贴页签（setTextareaValue + activateTab + checkReady）：
    // 那会造成「工作台切页签 → 整页被编辑器替换」的可见跳变。两条恢复路径
    // 都显式向 startEditing 传 html，textarea 只是手动流程的兜底。
    // 恢复持久化的文件句柄：IndexedDB 里存着上次授权的 FileSystemFileHandle。
    var optsNoHandle = { sessionId: session.id, name: session.name, html: session.html, clearFileHandle: true }
    if (!Fs || typeof Fs.load !== 'function') {
      clearPendingFileHandle()
      startEditing(optsNoHandle)
      return
    }
    setStatus('正在恢复「' + (session.name || '未命名页面') + '」…', 'ready')
    Fs.load(session.id).then(function (handle) {
      if (!handle || handle.kind !== 'file') {
        clearPendingFileHandle()
        startEditing(optsNoHandle)
        return null
      }
      // 只 query 不 request：queryPermission 永不弹窗，granted 则静默恢复写回；
      // prompt 时不借点击请求授权（避免「继续」刚点完就弹授权框），把
      // requestPermission 留给编辑器的保存点击栈（editor.js 保存路径原生支持）。
      var query = handle.queryPermission
        ? handle.queryPermission({ mode: 'readwrite' })
        : Promise.resolve('granted')
      return Promise.resolve(query).then(function (status) {
        var name = handle.name || session.name || ''
        pendingSourceName = name
        setPendingFileHandle(handle)
        if (status === 'granted') {
          setStatus('已恢复「' + (name || '未命名页面') + '」（已恢复原文件写回权限）', 'ready')
          // handleVerified: 已确认 readwrite 授权，编辑器同步初始化为可写回，
          // 保存按钮不出现「需授权后写回」的中间态。
          startEditing({ sessionId: session.id, name: session.name, html: session.html, clearFileHandle: false, handleVerified: true })
        } else {
          setStatus('已恢复「' + (name || '未命名页面') + '」，保存时将请求写回授权', 'ready')
          // 保持句柄桥接但标记未验证：保存按钮显示「保存（需授权后写回）」，
          // 点击保存时浏览器弹授权条，通过后直接写回原文件。
          startEditing({ sessionId: session.id, name: session.name, html: session.html, clearFileHandle: false })
        }
        return null
      })
    }).catch(function () {
      // 句柄读取失败不阻塞恢复：按无句柄路径继续（保存走另存为）。
      clearPendingFileHandle()
      startEditing(optsNoHandle)
    })
  }

  btnStart.addEventListener('click', function () {
    clearPendingFileHandle()
    startEditing({ clearFileHandle: true })
  })

  migrateLegacyPageDraft()
  clearWorkbenchFlags()
  updateFsHints()
  renderSessions()
  migrateRetainedSiteToSession()
})()
