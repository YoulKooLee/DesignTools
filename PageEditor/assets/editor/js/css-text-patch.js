/**
 * 忠实于源文本的 CSS 补丁（P2）。
 * 直接在 authored CSS 上编辑声明 / 自定义属性，不做整体重新序列化。
 */
(function (global) {
  'use strict'

  // 元素专属规则落盘时的标记注释；removeRule 据此连同注释一起清理。
  var OWNER_RULE_MARKER = '/* PageEditor : Element Edit */'
  // Start/End 块标记：专属规则写在配对注释之间，边界显式、手工代码放块外必然安全。
  // 删除时优先块内按选择器删规则；块内规则清空后连 Start/End 一起移除。
  var OWNER_BLOCK_START = '/* PageEditor : Element Edit - Start */'
  var OWNER_BLOCK_END = '/* PageEditor : Element Edit - End */'

  function isOwnerRuleComment(comment) {
    return String(comment || '').indexOf(OWNER_RULE_MARKER) !== -1
  }

  /**
   * 找出文本中所有「配对完整」的 Start/End 块（Start 与 End 之间无嵌套 Start）。
   * 未闭合 / 嵌套异常的块一律忽略——相关规则删除会回退到按选择器定位，不会跨界。
   */
  function findOwnerBlocks(text) {
    var out = []
    var t = String(text || '')
    var from = 0
    for (;;) {
      var s = t.indexOf(OWNER_BLOCK_START, from)
      if (s === -1) break
      var e = t.indexOf(OWNER_BLOCK_END, s + OWNER_BLOCK_START.length)
      if (e === -1) break
      var nested = t.indexOf(OWNER_BLOCK_START, s + OWNER_BLOCK_START.length)
      if (nested !== -1 && nested < e) {
        // 配对异常：跳过这个 Start，从嵌套处重新找
        from = nested
        continue
      }
      out.push({
        startStart: s,
        startEnd: s + OWNER_BLOCK_START.length,
        endStart: e,
        endEnd: e + OWNER_BLOCK_END.length
      })
      from = e + OWNER_BLOCK_END.length
    }
    return out
  }

  /** 规则区间是否落在某个块内部（fullStart 可能恰好等于 startEnd：规则前换行含在区间内）。 */
  function ownerBlockAt(blocks, pos) {
    for (var i = 0; i < blocks.length; i++) {
      if (pos >= blocks[i].startEnd && pos < blocks[i].endStart) return blocks[i]
    }
    return null
  }

  function camelToKebab(prop) {
    var s = String(prop || '')
    if (s.indexOf('--') === 0) return s
    var kebab = s.replace(/[A-Z]/g, function (ch) { return '-' + ch.toLowerCase() })
    // webkitFoo / mozFoo / msFoo / oFoo → -webkit-foo …（CSS 文件里须带前导连字符）
    if (/^(webkit|moz|ms|o)-/.test(kebab)) return '-' + kebab
    return kebab
  }

  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }

  /**
   * 在 fromIndex 之后查找最外层的 {…} 块，正确跳过字符串与注释。
   * 返回 { start, end }（start 为 `{`，end 为包含的 `}`），找不到返回 null。
   */
  function findBlock(css, fromIndex) {
    var i = fromIndex
    var n = css.length
    while (i < n && css.charAt(i) !== '{') i++
    if (i >= n) return null
    var start = i
    var depth = 0
    var mode = 'code' // code | line | block | squote | dquote（代码 / 行注释 / 块注释 / 单引号 / 双引号）
    for (; i < n; i++) {
      var ch = css.charAt(i)
      var next = css.charAt(i + 1)
      if (mode === 'line') {
        if (ch === '\n') mode = 'code'
        continue
      }
      if (mode === 'block') {
        if (ch === '*' && next === '/') { mode = 'code'; i++; }
        continue
      }
      if (mode === 'squote') {
        if (ch === '\\') { i++; continue }
        if (ch === "'") mode = 'code'
        continue
      }
      if (mode === 'dquote') {
        if (ch === '\\') { i++; continue }
        if (ch === '"') mode = 'code'
        continue
      }
      if (ch === '/' && next === '/') { mode = 'line'; i++; continue }
      if (ch === '/' && next === '*') { mode = 'block'; i++; continue }
      if (ch === "'") { mode = 'squote'; continue }
      if (ch === '"') { mode = 'dquote'; continue }
      if (ch === '{') { depth++; continue }
      if (ch === '}') {
        depth--
        if (depth === 0) return { start: start, end: i }
      }
    }
    return null
  }

  function normalizeSelector(sel) {
    return String(sel || '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .trim()
  }

  function selectorsEqual(a, b) {
    return normalizeSelector(a) === normalizeSelector(b)
  }

  /**
   * 定位选择器列表包含 `selector` 的规则体。
   * 匹配时跳过 @media / @keyframes / @supports 包装层（调用方只应请求可写规则）。
   * 返回 { prelude, bodyStart, bodyEnd, fullStart, fullEnd }。
   */
  function findRuleRange(css, selector) {
    var text = String(css || '')
    var want = normalizeSelector(selector)
    if (!want) return null
    var i = 0
    var n = text.length
    var mode = 'code'

    while (i < n) {
      var ch = text.charAt(i)
      var next = text.charAt(i + 1)
      if (mode === 'line') {
        if (ch === '\n') mode = 'code'
        i++
        continue
      }
      if (mode === 'block') {
        if (ch === '*' && next === '/') { mode = 'code'; i += 2; continue }
        i++
        continue
      }
      if (mode === 'squote') {
        if (ch === '\\') { i += 2; continue }
        if (ch === "'") mode = 'code'
        i++
        continue
      }
      if (mode === 'dquote') {
        if (ch === '\\') { i += 2; continue }
        if (ch === '"') mode = 'code'
        i++
        continue
      }
      if (ch === '/' && next === '/') { mode = 'line'; i += 2; continue }
      if (ch === '/' && next === '*') { mode = 'block'; i += 2; continue }
      if (ch === "'") { mode = 'squote'; i++; continue }
      if (ch === '"') { mode = 'dquote'; i++; continue }

      // 跳过 at 规则：整体消费其块或语句。
      if (ch === '@') {
        var atStart = i
        while (i < n && text.charAt(i) !== '{' && text.charAt(i) !== ';') i++
        if (text.charAt(i) === ';') { i++; continue }
        var atBlock = findBlock(text, i)
        if (!atBlock) return null
        // 递归进入 @media / @supports / @layer 查找嵌套规则。
        var atName = text.slice(atStart, i).replace(/\s+/g, ' ').trim().toLowerCase()
        if (/^@(?:media|supports|layer)\b/.test(atName)) {
          var inner = findRuleRange(text.slice(atBlock.start + 1, atBlock.end), selector)
          if (inner) {
            var base = atBlock.start + 1
            return {
              prelude: inner.prelude,
              bodyStart: base + inner.bodyStart,
              bodyEnd: base + inner.bodyEnd,
              fullStart: base + inner.fullStart,
              fullEnd: base + inner.fullEnd,
              nestedInAt: true
            }
          }
        }
        i = atBlock.end + 1
        continue
      }

      // 普通规则：读取 prelude 直到 `{`
      var preludeStart = i
      while (i < n && text.charAt(i) !== '{' && text.charAt(i) !== '}') {
        // 避开注释/字符串 —— 简化处理：遇到 / 或引号则中断，交由下一轮循环的分支处理
        if (text.charAt(i) === '/' || text.charAt(i) === "'" || text.charAt(i) === '"') break
        i++
      }
      if (text.charAt(i) !== '{') {
        if (i === preludeStart) i++
        continue
      }
      var prelude = text.slice(preludeStart, i)
      var block = findBlock(text, i)
      if (!block) return null

      var parts = prelude.split(',')
      for (var p = 0; p < parts.length; p++) {
        if (selectorsEqual(parts[p], want)) {
          return {
            prelude: prelude.trim(),
            bodyStart: block.start + 1,
            bodyEnd: block.end,
            fullStart: preludeStart,
            fullEnd: block.end
          }
        }
      }
      i = block.end + 1
    }
    return null
  }

  function splitDeclarations(body) {
    var decls = []
    var buf = ''
    var mode = 'code'
    for (var i = 0; i < body.length; i++) {
      var ch = body.charAt(i)
      var next = body.charAt(i + 1)
      if (mode === 'line') {
        buf += ch
        if (ch === '\n') mode = 'code'
        continue
      }
      if (mode === 'block') {
        buf += ch
        if (ch === '*' && next === '/') { buf += next; i++; mode = 'code' }
        continue
      }
      if (mode === 'squote') {
        buf += ch
        if (ch === '\\' && next) { buf += next; i++; continue }
        if (ch === "'") mode = 'code'
        continue
      }
      if (mode === 'dquote') {
        buf += ch
        if (ch === '\\' && next) { buf += next; i++; continue }
        if (ch === '"') mode = 'code'
        continue
      }
      if (ch === '/' && next === '/') { mode = 'line'; buf += ch; continue }
      if (ch === '/' && next === '*') { mode = 'block'; buf += ch; continue }
      if (ch === "'") { mode = 'squote'; buf += ch; continue }
      if (ch === '"') { mode = 'dquote'; buf += ch; continue }
      if (ch === ';') {
        decls.push(buf)
        buf = ''
        continue
      }
      buf += ch
    }
    if (buf.trim()) decls.push(buf)
    return decls
  }

  function parseDecl(raw) {
    var s = String(raw || '')
    // 只保留水平缩进（去掉 splitDeclarations 产生的前导换行）。
    var m = s.match(/^(\s*)(?:\/\*[\s\S]*?\*\/\s*)*([^:\/]+)\s*:\s*([\s\S]*)$/)
    if (!m) return null
    var name = m[2].trim()
    var valuePart = m[3]
    var important = false
    if (/!important\s*$/i.test(valuePart)) {
      important = true
      valuePart = valuePart.replace(/\s*!important\s*$/i, '')
    }
    var indent = String(m[1] || '').replace(/^\r?\n+/, '')
    if (!indent) indent = '  '
    return {
      raw: s,
      indent: indent,
      name: name,
      value: valuePart.replace(/\s+$/, ''),
      important: important
    }
  }

  function formatDecl(indent, name, value, important) {
    var lead = indent != null ? indent : '  '
    return lead + name + ': ' + value + (important ? ' !important' : '')
  }

  /**
   * 在规则体内设置或新增一条声明。
   * @returns {{ css: string, changed: boolean, action: string }}
   */
  function setDeclaration(css, selector, prop, value, opts) {
    opts = opts || {}
    var kebab = camelToKebab(prop)
    var range = findRuleRange(css, selector)
    if (!range) {
      return { css: css, changed: false, action: 'rule-not-found' }
    }
    var body = css.slice(range.bodyStart, range.bodyEnd)
    var decls = splitDeclarations(body)
    var found = -1
    var indent = '  '
    for (var i = 0; i < decls.length; i++) {
      var parsed = parseDecl(decls[i])
      if (!parsed) continue
      if (!indent && parsed.indent) indent = parsed.indent
      if (parsed.indent) indent = parsed.indent
      if (parsed.name.toLowerCase() === kebab.toLowerCase()) {
        found = i
        break
      }
    }
    var important = !!opts.important
    if (found >= 0) {
      var prev = parseDecl(decls[found])
      var nextImportant = opts.important != null ? important : !!(prev && prev.important)
      var nextVal = value == null ? '' : String(value)
      if (prev && prev.value === nextVal && !!prev.important === !!nextImportant) {
        return { css: css, changed: false, action: 'unchanged' }
      }
      if (nextVal === '' && opts.removeEmpty !== false) {
        decls.splice(found, 1)
        var outRm = css.slice(0, range.bodyStart) + rebuildBody(decls, body) + css.slice(range.bodyEnd)
        return { css: outRm, changed: true, action: 'removed' }
      }
      decls[found] = formatDecl(prev ? prev.indent : indent, kebab, nextVal, nextImportant)
      var outSet = css.slice(0, range.bodyStart) + rebuildBody(decls, body) + css.slice(range.bodyEnd)
      return { css: outSet, changed: true, action: 'updated' }
    }

    if (value == null || String(value) === '') {
      return { css: css, changed: false, action: 'missing' }
    }
    decls.push(formatDecl(indent, kebab, String(value), important))
    var outAdd = css.slice(0, range.bodyStart) + rebuildBody(decls, body) + css.slice(range.bodyEnd)
    return { css: outAdd, changed: true, action: 'added' }
  }

  /**
   * 元素专属规则的 upsert（P9 单元素 CSS 写回）：
   * 规则存在则逐条修补声明；不存在则在文件末尾追加新规则。
   * decls: [{ property, value, important }]，value 为空串表示移除该声明。
   */
  function upsertRule(css, selector, decls, opts) {
    opts = opts || {}
    var sel = normalizeSelector(selector)
    if (!sel || !decls || !decls.length) return { css: css, changed: false, action: 'invalid' }
    var range = findRuleRange(css, sel)
    if (!range) {
      var lines = []
      decls.forEach(function (d) {
        var val = d.value == null ? '' : String(d.value)
        if (val === '' && opts.removeEmpty !== false) return
        lines.push('  ' + camelToKebab(d.property) + ': ' + val + (d.important ? ' !important' : '') + ';')
      })
      if (!lines.length) return { css: css, changed: false, action: 'empty' }
      var base = String(css || '')
      var trimmed = base.replace(/\s*$/, '')
      var joiner = trimmed ? (/\n$/.test(trimmed) ? '' : '\n') : ''
      // 单标记格式：每条专属规则各自带一行标记注释，removeRule 删除时一并吸收。
      var block = '\n' + OWNER_RULE_MARKER + '\n' + sel + ' {\n' + lines.join('\n') + '\n}\n'
      return { css: trimmed + joiner + block, changed: true, action: 'rule-added' }
    }
    var cur = css
    var anyChange = false
    var lastAction = 'unchanged'
    decls.forEach(function (d) {
      var r = setDeclaration(cur, sel, d.property, d.value, { important: !!d.important, removeEmpty: opts.removeEmpty })
      if (r && r.changed) { cur = r.css; anyChange = true; lastAction = r.action }
    })
    return { css: cur, changed: anyChange, action: lastAction }
  }

  function rebuildBody(decls, originalBody) {
    var leadNl = /^\s*\n/.test(originalBody) ? '\n' : (originalBody.match(/^\s*/) || [''])[0]
    var trail = /\n\s*$/.test(originalBody) ? '\n' : ''
    // 从第一条真实声明检测缩进
    var indent = '  '
    for (var i = 0; i < decls.length; i++) {
      var p = parseDecl(decls[i])
      if (p && p.indent) { indent = p.indent; break }
    }
    var lines = []
    decls.forEach(function (d) {
      var raw = String(d)
      if (!raw.trim()) return
      var parsed = parseDecl(raw)
      if (parsed) {
        lines.push(formatDecl(parsed.indent || indent, parsed.name, parsed.value, parsed.important) + ';')
      } else {
        var t = raw.replace(/\s+$/, '')
        if (t && t.charAt(t.length - 1) !== ';') t += ';'
        lines.push(t)
      }
    })
    if (!lines.length) return trail ? '\n' : ''
    return '\n' + lines.join('\n') + (trail || '\n')
  }

  /**
   * 修补 :root / 指定选择器下的自定义属性定义（如 --wa-color-primary）。
   */
  function setCustomProperty(css, selector, name, value, opts) {
    var prop = String(name || '')
    if (prop.indexOf('--') !== 0) prop = '--' + prop
    return setDeclaration(css, selector || ':root', prop, value, opts)
  }

  /**
   * 删除整条规则（含规则块前紧邻的「PageEditor : Element Edit」标记注释）。
   * @returns {{ css: string, changed: boolean, action: string }}
   */
  function removeRule(css, selector) {
    var sel = normalizeSelector(selector)
    if (!sel) return { css: css, changed: false, action: 'invalid' }
    var range = findRuleRange(css, sel)
    if (!range) return { css: css, changed: false, action: 'rule-not-found' }
    var start = range.fullStart
    // fullEnd 指向闭括号本身，需越过它。
    var end = range.fullEnd + 1
    var tail = css.slice(end)
    var tailNl = tail.match(/^[ \t]*\r?\n/)
    if (tailNl) end += tailNl[0].length

    // Start/End 块内：按选择器删规则（区间已含规则前换行）；块内清空则整块移除。
    // 块内手工规则会阻止整块移除（块内还有内容），不会误删。
    var block = ownerBlockAt(findOwnerBlocks(css), start)
    if (block) {
      var outBlock = css.slice(0, start) + css.slice(end)
      var newEndStart = block.endStart - (end - start)
      var interior = outBlock.slice(block.startEnd, newEndStart)
      if (!/\S/.test(interior)) {
        // 块已空：连 Start/End 一起移除（含块前多余空行与块尾换行）。
        var bStart = block.startStart
        var pre = css.slice(0, bStart)
        if (/\n\s*\n$/.test(pre)) bStart -= pre.match(/\n\s*\n$/)[0].length - 1
        var bEnd = newEndStart + OWNER_BLOCK_END.length
        var afterEnd = outBlock.slice(newEndStart + OWNER_BLOCK_END.length)
        var nlAfter = afterEnd.match(/^[ \t]*\r?\n/)
        if (nlAfter) bEnd += nlAfter[0].length
        return { css: outBlock.slice(0, bStart) + outBlock.slice(bEnd), changed: true, action: 'rule-removed' }
      }
      return { css: outBlock, changed: true, action: 'rule-removed' }
    }

    // fullEnd 指向闭括号本身，需越过它。
    var end = range.fullEnd + 1
    var tail = css.slice(end)
    var tailNl = tail.match(/^[ \t]*\r?\n/)
    if (tailNl) end += tailNl[0].length

    // 规则块前紧邻的标记注释（upsertRule 追加专属规则时写入）一并删除。
    // fullStart 从注释后的换行起（换行已含在删除区间内），head 末尾即注释本体。
    var head = css.slice(0, start)
    // 注意：不能对 head 直接用 /\/\*[\s\S]*?\*\/[ \t]*$/ 惰性匹配——它会从
    // head 里最早的一个 /* 一路吞到结尾的 */，把中间所有规则当注释吸走
    // （曾导致 shared.css 整文件被清空）。改为取最后一个 /* 起的片段判定。
    var comment = null
    var lastOpen = head.lastIndexOf('/*')
    if (lastOpen !== -1) {
      var tailComment = head.slice(lastOpen)
      if (/^\/\*[\s\S]*?\*\/[ \t]*$/.test(tailComment)) comment = [tailComment]
    }
    if (comment && isOwnerRuleComment(comment[0])) {
      start = head.length - comment[0].length
      // 专属规则块删除后，把块尾残留的空行也收掉一个，避免双空行。
      var after = css.slice(end)
      var nl2 = after.match(/^[ \t]*\r?\n/)
      if (nl2) end += nl2[0].length
    }
    return { css: css.slice(0, start) + css.slice(end), changed: true, action: 'rule-removed' }
  }

  global.PageEditorCssTextPatch = {
    camelToKebab: camelToKebab,
    findRuleRange: findRuleRange,
    setDeclaration: setDeclaration,
    setCustomProperty: setCustomProperty,
    upsertRule: upsertRule,
    removeRule: removeRule
  }
})(typeof window !== 'undefined' ? window : this)
