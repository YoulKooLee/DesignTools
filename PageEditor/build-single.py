# -*- coding: utf-8 -*-
"""把 PageEditor 复刻版打包成离线单文件 HTML。"""
from pathlib import Path
import base64
import re

ROOT = Path(r'C:\Users\游翔\Desktop\泛卓办公\DesignTools\思维导图\PageEditor复刻')
OUT = Path(r'C:\Users\游翔\Desktop\泛卓办公\DesignTools\思维导图\PageEditor-单文件版.html')


def b64(path: Path) -> str:
    return base64.b64encode(path.read_bytes()).decode('ascii')


def inline_font_urls(css: str, folder: Path) -> str:
    """把 CSS 里相对字体路径替换为 data URI。"""
    for woff in folder.glob('*.woff2'):
        uri = 'data:font/woff2;base64,' + b64(woff)
        # 处理 ../webfonts/xxx / ./xxx / xxx 三种写法，带或不带引号
        pattern = r"url\(\s*['\"]?(?:\.\./webfonts/|\./)?" + re.escape(woff.name) + r"['\"]?\s*\)"
        css = re.sub(pattern, 'url(' + uri + ')', css)
    return css


# ---------- 1. 收集并内联 CSS ----------
css_blocks = []

fa_css = (ROOT / 'assets/fontawesome/v7/css/all.min.css').read_text(encoding='utf-8')
fa_css = inline_font_urls(fa_css, ROOT / 'assets/fontawesome/v7/webfonts')
css_blocks.append('/* Font Awesome */\n' + fa_css)

for rel in ['assets/fonts/inter/inter.css', 'assets/fonts/plus-jakarta-sans/plus-jakarta-sans.css']:
    p = ROOT / rel
    css_blocks.append('/* ' + rel + ' */\n' + inline_font_urls(p.read_text(encoding='utf-8'), p.parent))

css_blocks.append('/* Editor runtime UI */\n' + (ROOT / 'assets/editor/css/runtime.css').read_text(encoding='utf-8'))
css_blocks.append('/* Editor feedback */\n' + (ROOT / 'assets/editor/css/feedback.css').read_text(encoding='utf-8'))

# ---------- 2. 数据脚本（必须在 editor.js 之前执行） ----------
data_js = '\n'.join(
    '/* ' + rel + ' */\n' + (ROOT / rel).read_text(encoding='utf-8')
    for rel in ['assets/editor/data/icons.js', 'assets/editor/lang/en.js', 'assets/editor/data/style-panel.js']
)

# ---------- 3. editor.js（去掉百度统计注入） ----------
editor_js = (ROOT / 'scripts/editor.js').read_text(encoding='utf-8')
editor_js = re.sub(r'\n[ \t]*injectBaiduAnalytics\(\);?', '', editor_js, count=1)

# ---------- 4. logo ----------
logo_uri = 'data:image/svg+xml;base64,' + b64(ROOT / 'assets/images/logo.svg')

# ---------- 5. 组装 demo.html ----------
html = (ROOT / 'demo.html').read_text(encoding='utf-8')
html = html.replace('href="assets/images/logo.svg"', 'href="' + logo_uri + '"')
html = html.replace('src="assets/images/logo.svg"', 'src="' + logo_uri + '"')

ui_css = """
/* 单文件版导入工具条 */
#ve-import-bar{position:fixed;top:12px;left:12px;z-index:1000000;display:flex;gap:8px;font:13px/1.4 system-ui,sans-serif}
#ve-import-bar button{cursor:pointer;border:1px solid #6BC2C1;background:#fff;color:#2b7a79;border-radius:8px;padding:8px 14px;box-shadow:0 2px 8px rgba(0,0,0,.08)}
#ve-import-bar button:hover{background:#eaf7f6}
#ve-import-modal{position:fixed;inset:0;z-index:1000001;background:rgba(0,0,0,.35);display:none;align-items:center;justify-content:center}
#ve-import-modal .box{background:#fff;border-radius:14px;width:min(720px,92vw);padding:20px;box-shadow:0 20px 60px rgba(0,0,0,.2)}
#ve-import-modal h3{margin:0 0 12px;font:600 17px system-ui,sans-serif;color:#1a1a1a}
#ve-import-modal textarea{width:100%;height:260px;box-sizing:border-box;font:12px/1.5 ui-monospace,Consolas,monospace;border:1px solid #ccc;border-radius:8px;padding:10px;resize:vertical}
#ve-import-modal .row{display:flex;align-items:center;gap:10px;margin-top:12px;justify-content:flex-end}
#ve-import-modal .row label{margin-right:auto;font-size:12px;color:#666}
#ve-import-modal button{cursor:pointer;border:0;border-radius:8px;padding:9px 18px;font:13px system-ui,sans-serif}
#ve-import-modal .go{background:#6BC2C1;color:#fff}
#ve-import-modal .cancel{background:#eee;color:#333}
#ve-edit-frame{position:fixed;inset:0;width:100vw;height:100vh;border:0;display:none;z-index:999980;background:#fff}
"""

style_block = '<style id="ve-inline-css">\n' + '\n'.join(css_blocks) + '\n' + ui_css + '</style>\n'
html = html.replace('</head>', style_block + '</head>', 1)

old_script = re.compile(r'<script src="scripts/editor\.js"[^>]*></script>')
assert old_script.search(html), '未找到 editor.js 脚本标签'
close_tag = '<' + '/script>'
inline_scripts = (
    '<script id="ve-inline-data">\n' + data_js + '\n' + close_tag + '\n'
    '<script id="ve-inline-editor">\n' + editor_js + '\n' + close_tag + '\n'
    '<script>\n'
    'window.__veSingleAssets={css:document.getElementById("ve-inline-css").textContent,'
    'data:document.getElementById("ve-inline-data").textContent,'
    'editor:document.getElementById("ve-inline-editor").textContent};\n'
    + close_tag + '\n'
)
html = old_script.sub(lambda m: inline_scripts, html, count=1)

import_ui = """
<div id="ve-import-bar">
  <button type="button" onclick="document.getElementById('ve-import-modal').style.display='flex'">导入 HTML</button>
  <button type="button" id="ve-back" style="display:none" onclick="document.getElementById('ve-edit-frame').srcdoc='';document.getElementById('ve-edit-frame').style.display='none';this.style.display='none'">返回示例</button>
</div>
<div id="ve-import-modal">
  <div class="box">
    <h3>粘贴或选择要精修的 HTML</h3>
    <textarea id="ve-import-code" placeholder="在此粘贴完整 HTML 代码…"></textarea>
    <div class="row">
      <label>也可选择本地 .html 文件<input type="file" id="ve-import-file" accept=".html,.htm,text/html"></label>
      <button type="button" class="cancel" onclick="document.getElementById('ve-import-modal').style.display='none'">取消</button>
      <button type="button" class="go" onclick="window.__veDoImport()">开始精修</button>
    </div>
  </div>
</div>
<iframe id="ve-edit-frame" title="HTML 精修"></iframe>
<script>
window.__veDoImport=function(){
  var code=document.getElementById('ve-import-code').value.trim();
  if(!code){alert('请先粘贴 HTML 代码');return}
  if(!/<html|<!doctype|<body|<div|<h[1-6]/i.test(code)){alert('这看起来不是 HTML 代码');return}
  var a=window.__veSingleAssets;
  var src=code+'\\n<style id="ve-inline-css">'+a.css+'</style>'
    +'\\n<script id="ve-inline-data">'+a.data+'<\\/script>'
    +'\\n<script id="ve-inline-editor">'+a.editor+'<\\/script>';
  var f=document.getElementById('ve-edit-frame');
  f.srcdoc=src;f.style.display='block';
  document.getElementById('ve-import-modal').style.display='none';
  document.getElementById('ve-back').style.display='block';
};
document.getElementById('ve-import-file').addEventListener('change',function(e){
  var file=e.target.files[0];if(!file)return;
  var reader=new FileReader();
  reader.onload=function(){document.getElementById('ve-import-code').value=reader.result};
  reader.readAsText(file);
});
</script>
"""
body_idx = html.rfind('</body>')
assert body_idx > 0
html = html[:body_idx] + import_ui + html[body_idx:]

OUT.write_text(html, encoding='utf-8')
print('已生成:', OUT)
print('体积: %.2f MB' % (OUT.stat().st_size / 1024 / 1024))
print('内联字体数:', len(list((ROOT / 'assets/fontawesome/v7/webfonts').glob('*.woff2')))
      + len(list((ROOT / 'assets/fonts/inter').glob('*.woff2')))
      + len(list((ROOT / 'assets/fonts/plus-jakarta-sans').glob('*.woff2'))))
