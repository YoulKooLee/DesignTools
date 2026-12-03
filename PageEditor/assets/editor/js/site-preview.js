/**
 * 站点预览构建器（P1）：把相对 <link>/@import/url()/src 重写为 blob URL，
 * 并记录 CSS 源文件映射，供后续规则写回（P2）。
 */
(function (global) {
  'use strict'

  var ABSOLUTE_RE = /^(?:[a-z]+:)?\/\//i
  var SKIP_URL_RE = /^(?:data|blob|javascript|mailto|tel):/i

  // P7 基线指纹（与 editor.js 的 veTextFingerprint / bootstrap.js 同算法：长度 + djb2）。
  function veBaselineFingerprint(text) {
    var s = String(text || '')
    var h = 5381
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
    return (h >>> 0).toString(36)
  }

  function stripQuotes(value) {
    var s = String(value || '').trim()
    if ((s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') ||
        (s.charAt(0) === "'" && s.charAt(s.length - 1) === "'")) {
      return s.slice(1, -1)
    }
    return s
  }

  function isSkippableUrl(url) {
    var u = String(url || '').trim()
    if (!u || u.charAt(0) === '#') return true
    if (SKIP_URL_RE.test(u) || ABSOLUTE_RE.test(u)) return true
    return false
  }

  function tryEditorSiblingFallback(rel) {
    // lite 模板引用了授权目录之外的 ../../assets/fontawesome/...。
    // 当 PageEditor 与站点同属一个网站目录树时，把该路径映射到线上 origin。
    var cleaned = String(rel || '').replace(/\\/g, '/')
    var match = cleaned.match(/(?:^|\/)(assets\/fontawesome\/.+)$/i)
    if (!match) return null
    try {
      return new URL('../../' + match[1], global.location.href).href
    } catch (e) {
      return null
    }
  }

  function relativeHref(fromPath, toPath) {
    var from = String(fromPath || '')
    var to = String(toPath || '')
    var fromDir = from.indexOf('/') === -1 ? '' : from.replace(/\/[^/]+$/, '')
    var fromParts = fromDir ? fromDir.split('/') : []
    var toParts = to.split('/').filter(Boolean)
    var i = 0
    while (i < fromParts.length && i < toParts.length && fromParts[i] === toParts[i]) i++
    var rel = []
    for (var u = 0; u < fromParts.length - i; u++) rel.push('..')
    for (var j = i; j < toParts.length; j++) rel.push(toParts[j])
    return rel.join('/') || to
  }

  function createBuilder(store) {
    if (!store) throw new Error('SiteStore required')

    var cssCache = Object.create(null) // 路径 → { url, text, imports: [] }
    var blobUrls = []
    var urlToPath = Object.create(null)
    var sourceMap = [] // { path, blobUrl, importedBy }（CSS 源映射条目）
    var cssUsage = Object.create(null) // CSS 路径 → 引用它的页面数（元素专属规则合并判据）
    var missing = []

    function trackBlob(url, path) {
      if (url && blobUrls.indexOf(url) === -1) blobUrls.push(url)
      if (url && path) urlToPath[url] = path
      return url
    }

    function revoke() {
      blobUrls.forEach(function (url) {
        try { URL.revokeObjectURL(url) } catch (e) {}
      })
      blobUrls = []
      urlToPath = Object.create(null)
      cssCache = Object.create(null)
      sourceMap = []
      cssUsage = Object.create(null)
      missing = []
    }

    function rememberMissing(fromPath, rel, reason) {
      missing.push({ from: fromPath, ref: rel, reason: reason || 'not-in-store' })
    }

    function resolveInStore(fromPath, rel) {
      if (isSkippableUrl(rel)) return { kind: 'external', url: rel }
      var resolved = store.resolvePath(fromPath, rel)
      if (!resolved) {
        var fallback = tryEditorSiblingFallback(rel)
        if (fallback) return { kind: 'external', url: fallback }
        rememberMissing(fromPath, rel, 'bad-path')
        return { kind: 'missing', url: rel }
      }
      if (!store.has(resolved)) {
        var fb = tryEditorSiblingFallback(rel)
        if (fb) return { kind: 'external', url: fb }
        rememberMissing(fromPath, rel, 'not-in-store')
        return { kind: 'missing', url: rel, path: resolved }
      }
      return { kind: 'store', path: resolved }
    }

    function blobForPath(path) {
      return store.getObjectUrl(path).then(function (url) {
        return trackBlob(url, path)
      })
    }

    function rewriteCssText(cssPath, text) {
      var out = String(text || '')
      var imports = []

      // @import url("...") / @import "..." 形式
      out = out.replace(/@import\s+(?:url\(\s*)?(['"]?)([^'")\s]+)\1\s*\)?\s*;/gi, function (full, _q, raw) {
        var rel = stripQuotes(raw)
        if (isSkippableUrl(rel)) return full
        var hit = resolveInStore(cssPath, rel)
        if (hit.kind === 'external') {
          return '@import url("' + hit.url + '");'
        }
        if (hit.kind !== 'store') {
          return '/* pageeditor: missing import ' + rel + ' */'
        }
        imports.push(hit.path)
        // 占位符：待嵌套 CSS blob 就绪后替换。
        return '<<<VE_IMPORT:' + hit.path + '>>>'
      })

      // url(...) 形式
      out = out.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, function (full, _q, raw) {
        var rel = stripQuotes(raw)
        if (isSkippableUrl(rel)) return full
        // 跳过占位符
        if (rel.indexOf('<<<VE_IMPORT:') === 0) return full
        var hit = resolveInStore(cssPath, rel)
        if (hit.kind === 'external') return 'url("' + hit.url + '")'
        if (hit.kind !== 'store') return full
        return '<<<VE_URL:' + hit.path + '>>>'
      })

      return { text: out, imports: imports }
    }

    function buildCss(path, stack) {
      stack = stack || []
      if (cssCache[path] && cssCache[path].url) {
        return Promise.resolve(cssCache[path])
      }
      if (stack.indexOf(path) !== -1) {
        return Promise.resolve({ path: path, url: '', text: '/* pageeditor: 循环 @import */', imports: [] })
      }
      var nextStack = stack.concat([path])

      return store.loadText(path).then(function (text) {
        var rewritten = rewriteCssText(path, text)
        var needed = {}
        rewritten.text.replace(/<<<VE_(?:IMPORT|URL):([^>]+)>>>/g, function (_, p) {
          needed[p] = true
          return _
        })
        var paths = Object.keys(needed)

        var loadNested = Promise.resolve()
        paths.forEach(function (p) {
          if (/\.css$/i.test(p)) {
            loadNested = loadNested.then(function () { return buildCss(p, nextStack) })
          } else {
            loadNested = loadNested.then(function () { return blobForPath(p) })
          }
        })

        // 替换占位符前，先确保非 CSS 资源已生成 object URL。
        var ensureBins = Promise.resolve()
        paths.forEach(function (p) {
          if (/\.css$/i.test(p)) return
          ensureBins = ensureBins.then(function () { return blobForPath(p) })
        })

        return loadNested.then(function () { return ensureBins }).then(function () {
          var finalText = rewritten.text.replace(/<<<VE_IMPORT:([^>]+)>>>/g, function (_, p) {
            var entry = cssCache[p]
            return entry && entry.url ? ('@import url("' + entry.url + '");') : ('/* missing ' + p + ' */')
          }).replace(/<<<VE_URL:([^>]+)>>>/g, function (_, p) {
            if (cssCache[p] && cssCache[p].url) return 'url("' + cssCache[p].url + '")'
            var rec = store.getRecord(p)
            if (rec && rec.objectUrl) return 'url("' + trackBlob(rec.objectUrl, p) + '")'
            return 'url("' + p + '")'
          })

          var blob = new Blob([finalText], { type: 'text/css' })
          var url = trackBlob(URL.createObjectURL(blob), path)
          var entry = {
            path: path,
            url: url,
            text: text,
            rewritten: finalText,
            imports: rewritten.imports.slice()
          }
          cssCache[path] = entry
          sourceMap.push({
            path: path,
            blobUrl: url,
            imports: entry.imports.slice()
          })
          return entry
        })
      })
    }

    function rewriteSrcset(fromPath, value) {
      return String(value || '').split(',').map(function (part) {
        var bit = part.trim()
        if (!bit) return bit
        var pieces = bit.split(/\s+/)
        var url = pieces[0]
        var rest = pieces.slice(1).join(' ')
        if (isSkippableUrl(url)) return bit
        var hit = resolveInStore(fromPath, url)
        if (hit.kind === 'external') return (hit.url + (rest ? ' ' + rest : ''))
        if (hit.kind !== 'store') return bit
        return '<<<VE_ATTR:' + hit.path + '>>>' + (rest ? ' ' + rest : '')
      }).join(', ')
    }

    function collectHtmlRefs(doc, htmlPath) {
      var jobs = []

      function rewriteAttr(el, attr, path) {
        el.setAttribute(attr, '<<<VE_ATTR:' + path + '>>>')
        jobs.push(path)
      }

      function handleUrlAttr(el, attr) {
        if (!el.hasAttribute(attr)) return
        var raw = el.getAttribute(attr)
        if (isSkippableUrl(raw)) return
        var hit = resolveInStore(htmlPath, raw)
        if (hit.kind === 'external') {
          el.setAttribute(attr, hit.url)
          return
        }
        if (hit.kind !== 'store') return
        if (/\.css$/i.test(hit.path) && attr === 'href' && el.tagName === 'LINK') {
          jobs.push({ type: 'css', path: hit.path, el: el, attr: attr })
          el.setAttribute(attr, '<<<VE_CSS:' + hit.path + '>>>')
          return
        }
        rewriteAttr(el, attr, hit.path)
      }

      Array.prototype.forEach.call(doc.querySelectorAll('link[href]'), function (el) {
        handleUrlAttr(el, 'href')
      })
      Array.prototype.forEach.call(doc.querySelectorAll('script[src]'), function (el) {
        handleUrlAttr(el, 'src')
      })
      Array.prototype.forEach.call(doc.querySelectorAll('img[src], source[src], video[src], audio[src], embed[src], iframe[src]'), function (el) {
        handleUrlAttr(el, 'src')
      })
      Array.prototype.forEach.call(doc.querySelectorAll('image[href], use[href], image[xlink\\:href], use[xlink\\:href]'), function (el) {
        handleUrlAttr(el, el.hasAttribute('href') ? 'href' : 'xlink:href')
      })
      Array.prototype.forEach.call(doc.querySelectorAll('[srcset]'), function (el) {
        var next = rewriteSrcset(htmlPath, el.getAttribute('srcset'))
        el.setAttribute('srcset', next)
        next.replace(/<<<VE_ATTR:([^>]+)>>>/g, function (_, p) {
          jobs.push(p)
          return _
        })
      })
      Array.prototype.forEach.call(doc.querySelectorAll('style'), function (el) {
        var css = el.textContent || ''
        if (!css.trim()) return
        var rewritten = rewriteCssText(htmlPath, css)
        el.setAttribute('data-ve-style-pending', '1')
        el.textContent = rewritten.text
        rewritten.imports.forEach(function (p) { jobs.push({ type: 'css', path: p }) })
        rewritten.text.replace(/<<<VE_URL:([^>]+)>>>/g, function (_, p) {
          jobs.push(p)
          return _
        })
      })

      return jobs
    }

    function uniqueJobs(jobs) {
      var seen = Object.create(null)
      var out = []
      jobs.forEach(function (job) {
        if (!job) return
        if (typeof job === 'string') {
          if (seen['f:' + job]) return
          seen['f:' + job] = true
          out.push({ type: 'file', path: job })
          return
        }
        var key = job.type + ':' + job.path
        if (seen[key]) return
        seen[key] = true
        out.push(job)
      })
      return out
    }

    function resolveWorkbenchScript(fileName) {
      try {
        var url = new URL('assets/editor/js/' + fileName, global.location.href)
        url.searchParams.set('v', String(Date.now()))
        return url.href
      } catch (e) {
        return 'assets/editor/js/' + fileName
      }
    }

    // editor.js 之前必须先加载的数据文件（图标 / 英文词典 / 面板 schema），顺序敏感。
    var EDITOR_DATA_SCRIPTS = [
      '../assets/editor/data/icons.js',
      '../assets/editor/lang/en.js',
      '../assets/editor/data/style-panel.js'
    ]

    function editorDataScriptSrcs(editorSrc) {
      var base = editorSrc
      try { base = new URL(editorSrc, global.location.href).href } catch (eBase) {}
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

    // 可执行脚本类型（其余 type 为数据块：application/json、text/template、importmap 等不动）
    var EXECUTABLE_SCRIPT_TYPE_RE = /^(?:module|text\/javascript|application\/javascript|text\/ecmascript|application\/ecmascript)$/i
    var BLOCKED_SCRIPT_TYPE = 'text/x-ve-blocked'

    // 编辑态阻断页面脚本：见 injectEditorHooks 内调用处注释。
    function blockPageScriptsForEditing(doc) {
      Array.prototype.forEach.call(doc.querySelectorAll('script'), function (el) {
        if (el.hasAttribute('data-ve')) return
        var type = (el.getAttribute('type') || '').trim()
        if (type && !EXECUTABLE_SCRIPT_TYPE_RE.test(type)) return
        el.setAttribute('data-ve-orig-type', type)
        el.setAttribute('type', BLOCKED_SCRIPT_TYPE)
      })
      // 脚本被阻断后 <noscript> 里的样式不会生效（浏览器仍认为可执行脚本存在），
      // 而 FOUC 防闪模板（如 lite 壳页 body{visibility:hidden} 等脚本加类解除）
      // 会让编辑视图整页空白。把 noscript 内的样式激活为真实 <style data-ve>，
      // 导出时随编辑器标记一起剥离，原 noscript 保持不动。
      // 注意：DOMParser 文档禁用脚本，noscript 内容会被解析为真实 DOM（style 元素
      // 是子节点）；活动文档里则是原始文本——两种形态都要支持。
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

    function injectEditorHooks(doc, htmlPath, opts) {
      opts = opts || {}
      if (!opts.injectEditor || !opts.editorSrc) return

      // P7 导出白名单基线：此刻 doc 已完成资源改写、占位符填充，即最终预览形态；
      // 从该 DOMParser 文档登记 head 资源与 html/body class，供 editor.js 导出时反向剔除扩展注入。
      var baselineHead = []
      Array.prototype.forEach.call((doc.head || doc.querySelector('head') || { querySelectorAll: function () { return [] } }).querySelectorAll('style, link, script'), function (el) {
        var tag = el.tagName.toLowerCase()
        var key
        if (tag === 'link') key = 'link:' + (el.getAttribute('href') || '')
        else if (tag === 'script') {
          var src = el.getAttribute('src')
          key = src ? 'script:' + src : 'iscript:' + (el.textContent || '').length + ':' + veBaselineFingerprint(el.textContent || '')
        } else if (tag === 'style') key = 'style:' + (el.textContent || '').length + ':' + veBaselineFingerprint(el.textContent || '')
        if (key) baselineHead.push(key)
      })
      var sourceBaseline = {
        head: baselineHead,
        htmlClasses: doc.documentElement ? [].slice.call(doc.documentElement.classList || []) : [],
        bodyClasses: doc.body ? [].slice.call(doc.body.classList || []) : []
      }

      // 编辑态阻断页面自身脚本：脚本运行时注入/改写的 DOM（如 lite 壳页 mountFrame
      // 重写 innerHTML 注入侧栏顶栏）不属于源码，编辑活 DOM 保存会把它们烤进文件，
      // 造成「保存后文件损坏」。这里把可执行脚本改为不可执行 type（原始 type 记在
      // data-ve-orig-type，导出时由 editor.js 还原），编辑文档保持源码结构；
      // 页面在正常浏览时脚本照常执行，行为不受影响。
      blockPageScriptsForEditing(doc)

      // 移除源页面中已存在的编辑器运行时。
      Array.prototype.forEach.call(doc.querySelectorAll('script[src]'), function (el) {
        var src = el.getAttribute('src') || ''
        if (/(^|\/)editor\.js(?:[?#].*)?$/i.test(src) && el.parentNode) el.parentNode.removeChild(el)
      })

      var mapForPage = {}
      Object.keys(urlToPath).forEach(function (blobUrl) {
        var assetPath = urlToPath[blobUrl]
        mapForPage[blobUrl] = relativeHref(htmlPath, assetPath)
      })

      var meta = opts.siteMeta || {
        rootName: '',
        pages: [htmlPath],
        current: htmlPath,
        writable: !!opts.writable
      }
      if (!meta.current) meta.current = htmlPath
      if (!meta.pages || !meta.pages.length) meta.pages = [htmlPath]
      meta.writable = !!opts.writable

      // blobUrl → 站点相对路径，供 CSSOM 规则写回使用（P2）。
      var sourceMapPayload = sourceMap.map(function (entry) {
        return {
          path: entry.path,
          blobUrl: entry.blobUrl,
          imports: entry.imports ? entry.imports.slice() : [],
          pages: cssUsage[entry.path] || 1
        }
      })

      var boot = doc.createElement('script')
      boot.setAttribute('data-ve', '1')
      boot.textContent =
        'window.__veSiteUrlMap=' + JSON.stringify(mapForPage) + ';' +
        'window.__veSiteSourceMap=' + JSON.stringify(sourceMapPayload) + ';' +
        'window.__veSitePage=' + JSON.stringify(htmlPath) + ';' +
        'window.__veSiteWritable=' + (meta.writable ? 'true' : 'false') + ';' +
        'window.__veSiteMeta=' + JSON.stringify(meta) + ';' +
        'window.__VE_SOURCE_BASELINE=' + JSON.stringify(sourceBaseline).replace(/<\//g, '<\\/') + ';' +
        'try{sessionStorage.setItem("__ve-site-mode","1");sessionStorage.setItem("__ve-auto-edit","1");' +
        'sessionStorage.removeItem("__ve-workbench")}catch(e){}'

      var resolver = doc.createElement('script')
      resolver.setAttribute('data-ve', '1')
      resolver.async = false
      resolver.src = opts.ruleResolverSrc || resolveWorkbenchScript('rule-resolver.js')

      var patcher = doc.createElement('script')
      patcher.setAttribute('data-ve', '1')
      patcher.async = false
      patcher.src = opts.cssPatchSrc || resolveWorkbenchScript('css-text-patch.js')

      var editor = doc.createElement('script')
      editor.setAttribute('data-ve', '1')
      editor.async = false
      editor.src = opts.editorSrc

      // editor.js 依赖的三份数据文件：顺序敏感，必须在 editor 之前、同样 async=false。
      var dataSrcs = editorDataScriptSrcs(opts.editorSrc)

      var mount = doc.body || doc.documentElement
      mount.appendChild(boot)
      mount.appendChild(resolver)
      mount.appendChild(patcher)
      dataSrcs.forEach(function (src) {
        var dataScript = doc.createElement('script')
        dataScript.setAttribute('data-ve', '1')
        dataScript.async = false
        dataScript.src = src
        mount.appendChild(dataScript)
      })
      mount.appendChild(editor)
    }

    // 统计每个 CSS 文件被多少页面引用（元素专属规则「合并进既有规则」的判据：
    // 被多页共用的文件不合并，避免静默改动其它页面）。按完整路径或文件名匹配
    // HTML 文本，@import 链向被引用方传播计数。匹配宁可多计（保守方向：多计会
    // 拒绝合并走追加，不会造成跨页泄漏）。
    function computeCssUsage() {
      var paths = sourceMap.map(function (e) { return e.path })
      if (!paths.length || typeof store.listHtml !== 'function') return Promise.resolve()
      var pages = store.listHtml() || []
      return Promise.all(pages.map(function (p) {
        return store.loadText(p).then(function (text) { return String(text || '') }).catch(function () { return '' })
      })).then(function (texts) {
        var usage = Object.create(null)
        paths.forEach(function (cssPath) {
          var base = cssPath.split('/').pop()
          var count = 0
          texts.forEach(function (t) {
            if (!t) return
            if (t.indexOf(cssPath) !== -1 || (base && t.indexOf(base) !== -1)) count++
          })
          if (count) usage[cssPath] = count
        })
        var changed = true
        var guard = 0
        while (changed && guard++ < 10) {
          changed = false
          sourceMap.forEach(function (entry) {
            ;(entry.imports || []).forEach(function (imp) {
              if (usage[imp] && (!usage[entry.path] || usage[entry.path] < usage[imp])) {
                usage[entry.path] = usage[imp]
                changed = true
              }
            })
          })
        }
        cssUsage = usage
      })
    }

    function buildHtml(htmlPath, opts) {
      opts = opts || {}
      revoke()
      var key = store.normalizePath(htmlPath)
      if (!key || !store.has(key)) {
        return Promise.reject(new Error('HTML not in store: ' + htmlPath))
      }

      return store.loadText(key).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html')
        var jobs = uniqueJobs(collectHtmlRefs(doc, key))

        var chain = Promise.resolve()
        jobs.forEach(function (job) {
          if (job.type === 'css') {
            chain = chain.then(function () { return buildCss(job.path) })
          } else {
            chain = chain.then(function () { return blobForPath(job.path) })
          }
        })

        return chain.then(function () {
          return computeCssUsage()
        }).then(function () {
          // 填充 style 标签中的占位符
          Array.prototype.forEach.call(doc.querySelectorAll('style[data-ve-style-pending]'), function (el) {
            var text = el.textContent || ''
            text = text.replace(/<<<VE_IMPORT:([^>]+)>>>/g, function (_, p) {
              var entry = cssCache[p]
              return entry && entry.url ? ('@import url("' + entry.url + '");') : ('/* missing ' + p + ' */')
            }).replace(/<<<VE_URL:([^>]+)>>>/g, function (_, p) {
              if (cssCache[p] && cssCache[p].url) return 'url("' + cssCache[p].url + '")'
              var rec = store.getRecord(p)
              if (rec && rec.objectUrl) return 'url("' + rec.objectUrl + '")'
              return 'url("' + p + '")'
            })
            el.textContent = text
            el.removeAttribute('data-ve-style-pending')
          })

          function fillAttrPlaceholders(value) {
            return String(value || '')
              .replace(/<<<VE_CSS:([^>]+)>>>/g, function (_, p) {
                var entry = cssCache[p]
                return entry && entry.url ? entry.url : ''
              })
              .replace(/<<<VE_ATTR:([^>]+)>>>/g, function (_, p) {
                if (cssCache[p] && cssCache[p].url) return cssCache[p].url
                var rec = store.getRecord(p)
                return rec && rec.objectUrl ? rec.objectUrl : ''
              })
          }

          Array.prototype.forEach.call(doc.querySelectorAll('*'), function (el) {
            ;['href', 'src', 'srcset', 'xlink:href'].forEach(function (attr) {
              if (!el.hasAttribute(attr)) return
              var cur = el.getAttribute(attr)
              if (cur.indexOf('<<<VE_') === -1) return
              el.setAttribute(attr, fillAttrPlaceholders(cur))
            })
          })

          // 标记预览文档，供后续编辑器挂钩使用（P2+）
          doc.documentElement.setAttribute('data-ve-site-preview', '1')
          doc.documentElement.setAttribute('data-ve-site-page', key)

          injectEditorHooks(doc, key, opts)

          var outHtml = '<!DOCTYPE html>\n' + doc.documentElement.outerHTML
          var pageBlob = new Blob([outHtml], { type: 'text/html' })
          var pageUrl = trackBlob(URL.createObjectURL(pageBlob), key)

          return {
            path: key,
            html: outHtml,
            url: pageUrl,
            urlToPath: Object.assign({}, urlToPath),
            sourceMap: sourceMap.slice(),
            cssFiles: Object.keys(cssCache).slice(),
            missing: missing.slice(),
            revoke: revoke
          }
        })
      })
    }

    return {
      buildHtml: buildHtml,
      buildCss: buildCss,
      revoke: revoke,
      getSourceMap: function () { return sourceMap.slice() },
      getMissing: function () { return missing.slice() }
    }
  }

  global.PageEditorSitePreview = {
    create: createBuilder,
    relativeHref: relativeHref,
    tryEditorSiblingFallback: tryEditorSiblingFallback
  }
})(typeof window !== 'undefined' ? window : this)
