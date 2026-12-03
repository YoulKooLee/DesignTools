/* 样式面板配置：控件 schema + 只读常量。
 * - window.__VE_STYLE_GROUPS(t, ICONS)：editor.js 调用后得到 GROUPS（面板按 group → controls 渲染）。
 * - window.__VE_STYLE_CONST：位置网格、代码视图默认值、属性联动分组。
 * 新增一个属性控件只改这里，不用翻 Control Renderers 那 5000 行。
 */
;(function () {
  'use strict'

  window.__VE_STYLE_GROUPS = function (t, ICONS) {
    return [
      {
        group: t('文字'), icon: ICONS.G_TEXT, collapsed: false,
        controls: [
          { prop: 'fontSize', label: t('字号'), type: 'slider', min: 8, max: 100, step: 1, unit: 'px',
            parse: function (v) { return parseFloat(v) } },
          { prop: 'lineHeight', label: t('行高'), type: 'slider', min: 0.8, max: 3.0, step: 0.05, unit: '',
            parse: function (v, el) { if (v === 'normal') return 1.4; return Math.round(parseFloat(v) / parseFloat(getComputedStyle(el).fontSize) * 100) / 100 },
            format: function (v) { return String(v) } },
          { prop: 'letterSpacing', label: t('字间距'), type: 'slider', min: -2, max: 10, step: 0.5, unit: 'px',
            parse: function (v) { return v === 'normal' ? 0 : parseFloat(v) } },
          { prop: 'textAlign', label: t('对齐'), type: 'buttonGroup',
            options: [
              { value: 'left', label: t('左对齐'), icon: ICONS.ALIGN_LEFT },
              { value: 'center', label: t('居中对齐'), icon: ICONS.ALIGN_CENTER },
              { value: 'right', label: t('右对齐'), icon: ICONS.ALIGN_RIGHT },
              { value: 'justify', label: t('两端对齐'), icon: ICONS.ALIGN_JUSTIFY }
            ] },
          { prop: 'color', label: t('文字颜色'), type: 'color', allowGradient: true, gradientMode: 'text' }
        ]
      },
      {
        group: t('尺寸'), icon: ICONS.G_SIZE, collapsed: false,
        controls: [
          { prop: 'width', label: t('宽度'), type: 'dimension', half: true },
          { prop: 'height', label: t('高度'), type: 'dimension', half: true },
          { prop: 'maxWidth', label: t('最大宽度'), type: 'dimension', half: true },
          { prop: 'minWidth', label: t('最小宽度'), type: 'dimension', half: true },
          { prop: 'maxHeight', label: t('最大高度'), type: 'dimension', half: true },
          { prop: 'minHeight', label: t('最小高度'), type: 'dimension', half: true }
        ]
      },
      {
        group: t('背景'), icon: ICONS.G_BG, collapsed: false,
        controls: [
          { prop: 'backgroundColor', label: t('背景颜色'), type: 'color', allowGradient: true, gradientMode: 'fill' },
          { prop: 'backgroundImage', label: t('背景图片'), type: 'backgroundImage' },
          { prop: 'backgroundSize', label: t('背景图尺寸'), type: 'select',
            options: [
              { value: 'auto', label: t('自动 auto') },
              { value: 'cover', label: t('填满裁切 cover') },
              { value: 'contain', label: t('完整显示 contain') },
              { value: '100% 100%', label: t('拉伸 100%') }
            ],
            parse: function (v) {
              var s = String(v || '').trim().toLowerCase()
              if (s === 'cover' || s === 'contain' || s === 'auto') return s
              if (s === '100% 100%') return '100% 100%'
              return 'auto'
            } },
          { prop: 'backgroundPosition', label: t('背景图位置'), type: 'positionGrid' },
          { prop: 'backgroundRepeat', label: t('背景图重复'), type: 'select',
            options: [
              { value: 'no-repeat', label: t('不重复 no-repeat') },
              { value: 'repeat', label: t('平铺 repeat') },
              { value: 'repeat-x', label: t('横向平铺 repeat-x') },
              { value: 'repeat-y', label: t('纵向平铺 repeat-y') }
            ] }
        ]
      },
      {
        group: t('间距'), icon: ICONS.G_SPACE, collapsed: false,
        controls: [
          { prop: 'padding', label: t('内边距'), type: 'spacing' },
          { prop: 'margin', label: t('外边距'), type: 'spacing' }
        ]
      },
      {
        group: t('定位'), icon: ICONS.G_POS, collapsed: true,
        controls: [
          { prop: 'position', label: t('定位方式'), type: 'select',
            options: [
              { value: 'static', label: t('默认 static') }, { value: 'relative', label: t('相对 relative') },
              { value: 'absolute', label: t('绝对 absolute') }, { value: 'fixed', label: t('固定 fixed') },
              { value: 'sticky', label: t('粘性 sticky') }
            ] },
          { prop: 'top', label: t('上偏移'), type: 'dimension', half: true },
          { prop: 'right', label: t('右偏移'), type: 'dimension', half: true },
          { prop: 'bottom', label: t('下偏移'), type: 'dimension', half: true },
          { prop: 'left', label: t('左偏移'), type: 'dimension', half: true },
          { prop: 'zIndex', label: t('层级'), type: 'slider', min: -10, max: 100, step: 1, unit: '',
            parse: function (v) { return v === 'auto' ? 0 : parseInt(v) || 0 },
            format: function (v) { return String(Math.round(v)) } }
        ]
      },
      {
        group: t('边框'), icon: ICONS.G_BORDER, collapsed: true,
        controls: [
          { label: t('边框边'), type: 'borderSides' },
          { prop: 'borderRadius', label: t('圆角'), type: 'slider', min: 0, max: 100, step: 1, unit: 'px',
            parse: function (v) { return parseFloat(v) || 0 } },
          { prop: 'borderWidth', label: t('粗细'), type: 'slider', min: 0, max: 20, step: 1, unit: 'px',
            parse: function (v) { return parseFloat(v) || 0 } },
          { prop: 'borderStyle', label: t('样式'), type: 'select',
            options: [
              { value: 'none', label: t('无 none') }, { value: 'solid', label: t('实线 solid') },
              { value: 'dashed', label: t('虚线 dashed') }, { value: 'dotted', label: t('点线 dotted') },
              { value: 'double', label: t('双线 double') }
            ] },
          { prop: 'borderColor', label: t('颜色'), type: 'color' }
        ]
      },
      {
        group: t('字体'), icon: ICONS.G_FONT, collapsed: true,
        controls: [
          { prop: 'fontFamily', label: t('字体'), type: 'fontFamily', half: true },
          { prop: 'fontWeight', label: t('字重'), type: 'select', half: true,
            options: [
              { value: '100', label: t('极细 100') }, { value: '300', label: t('细体 300') },
              { value: '400', label: t('常规 400') }, { value: '500', label: t('中等 500') },
              { value: '600', label: t('半粗 600') }, { value: '700', label: t('粗体 700') },
              { value: '900', label: t('极粗 900') }
            ],
            parse: function (v) { return String(Math.round(parseFloat(v))) } },
          { label: t('文字样式'), type: 'textStyle' },
          { prop: 'textIndent', label: t('首行缩进'), type: 'slider', min: 0, max: 80, step: 1, unit: 'px',
            parse: function (v) { return parseFloat(v) || 0 } },
          { prop: 'whiteSpace', label: t('换行方式'), type: 'select',
            options: [
              { value: 'normal', label: t('自动 normal') }, { value: 'nowrap', label: t('不换 nowrap') },
              { value: 'pre-wrap', label: t('保留换行 pre-wrap') }, { value: 'pre-line', label: t('合并空白 pre-line') }
            ] },
          { prop: 'wordSpacing', label: t('词间距'), type: 'slider', min: -5, max: 20, step: 0.5, unit: 'px',
            parse: function (v) { return v === 'normal' ? 0 : parseFloat(v) } }
        ]
      },
      {
        group: t('布局'), icon: ICONS.G_LAYOUT, collapsed: true,
        controls: [
          { prop: 'display', label: t('显示'), type: 'select',
            options: [
              { value: 'block', label: t('块级 block') }, { value: 'inline', label: t('行内 inline') },
              { value: 'inline-block', label: t('行内块 inline-block') }, { value: 'flex', label: t('弹性 flex') },
              { value: 'inline-flex', label: t('行内弹性 inline-flex') }, { value: 'grid', label: t('网格 grid') },
              { value: 'none', label: t('隐藏 none') }
            ] },
          { prop: 'justifyContent', label: t('主轴对齐'), type: 'select',
            options: [
              { value: 'flex-start', label: t('起点 start') }, { value: 'center', label: t('居中 center') },
              { value: 'flex-end', label: t('终点 end') }, { value: 'space-between', label: t('两端 between') },
              { value: 'space-around', label: t('环绕 around') }, { value: 'space-evenly', label: t('均匀 evenly') }
            ] },
          { prop: 'alignItems', label: t('交叉轴对齐'), type: 'select',
            options: [
              { value: 'stretch', label: t('拉伸 stretch') }, { value: 'flex-start', label: t('起点 start') },
              { value: 'center', label: t('居中 center') }, { value: 'flex-end', label: t('终点 end') },
              { value: 'baseline', label: t('基线 baseline') }
            ] },
          { prop: 'flexWrap', label: t('Flex 换行'), type: 'buttonGroup',
            options: [{ value: 'nowrap', label: t('不换') }, { value: 'wrap', label: t('换行') }] },
          { prop: 'flexDirection', label: t('Flex 方向'), type: 'select',
            options: [
              { value: 'row', label: t('横向 row') }, { value: 'column', label: t('纵向 column') },
              { value: 'row-reverse', label: t('横向反向 row-reverse') },
              { value: 'column-reverse', label: t('纵向反向 column-reverse') }
            ] },
          { prop: 'gap', label: t('子项间距'), type: 'slider', min: 0, max: 60, step: 1, unit: 'px',
            parse: function (v) { return parseFloat(v) || 0 } },
          { prop: 'overflow', label: t('溢出'), type: 'select',
            options: [
              { value: 'visible', label: t('显示 visible') }, { value: 'hidden', label: t('隐藏 hidden') },
              { value: 'scroll', label: t('滚动 scroll') }, { value: 'auto', label: t('自动 auto') }
            ] }
        ]
      },
      {
        group: t('阴影'), icon: ICONS.G_SHADOW, collapsed: true,
        controls: [
          { prop: 'boxShadow', label: t('盒阴影'), type: 'shadow', hasSpread: true },
          { prop: 'textShadow', label: t('文字阴影'), type: 'shadow', hasSpread: false }
        ]
      },
      {
        group: t('效果'), icon: ICONS.G_FX, collapsed: true,
        controls: [
          { prop: 'opacity', label: t('不透明度'), type: 'slider', min: 0, max: 1, step: 0.05, unit: '',
            parse: function (v) { return parseFloat(v) },
            format: function (v) { return String(v) } },
          { prop: 'filter', subFn: 'blur', label: t('模糊'), type: 'compoundSlider', min: 0, max: 20, step: 0.5, unit: 'px', defaultVal: 0 },
          { prop: 'filter', subFn: 'brightness', label: t('亮度'), type: 'compoundSlider', min: 0, max: 3, step: 0.05, unit: '', defaultVal: 1 },
          { prop: 'filter', subFn: 'contrast', label: t('对比度'), type: 'compoundSlider', min: 0, max: 3, step: 0.05, unit: '', defaultVal: 1 },
          { prop: 'filter', subFn: 'saturate', label: t('饱和度'), type: 'compoundSlider', min: 0, max: 3, step: 0.05, unit: '', defaultVal: 1 },
          { prop: 'filter', subFn: 'grayscale', label: t('灰度'), type: 'compoundSlider', min: 0, max: 1, step: 0.05, unit: '', defaultVal: 0 },
          { prop: 'backdropFilter', subFn: 'blur', label: t('背景模糊'), type: 'compoundSlider', min: 0, max: 30, step: 1, unit: 'px', defaultVal: 0 }
        ]
      },
      {
        group: t('变换'), icon: ICONS.G_XFORM, collapsed: true,
        controls: [
          { prop: 'transform', subFn: 'rotate', label: t('旋转'), type: 'compoundSlider', min: -180, max: 180, step: 1, unit: 'deg', defaultVal: 0 },
          { prop: 'transform', subFn: 'scale', label: t('缩放'), type: 'compoundSlider', min: 0.1, max: 3, step: 0.05, unit: '', defaultVal: 1 },
          { prop: 'transform', subFn: 'translateX', label: t('水平位移'), type: 'compoundSlider', min: -200, max: 200, step: 1, unit: 'px', defaultVal: 0 },
          { prop: 'transform', subFn: 'translateY', label: t('垂直位移'), type: 'compoundSlider', min: -200, max: 200, step: 1, unit: 'px', defaultVal: 0 }
        ]
      }
    ]
  }

  window.__VE_STYLE_CONST = {
    POSITION_GRID_OPTIONS: [
      { value: 'left top', labelKey: '左上' },
      { value: 'center top', labelKey: '上中' },
      { value: 'right top', labelKey: '右上' },
      { value: 'left center', labelKey: '左中' },
      { value: 'center center', labelKey: '居中' },
      { value: 'right center', labelKey: '右中' },
      { value: 'left bottom', labelKey: '左下' },
      { value: 'center bottom', labelKey: '下中' },
      { value: 'right bottom', labelKey: '右下' }
    ],
    CODE_STYLE_DEFAULTS: {
      color: 'rgb(0, 0, 0)',
      backgroundColor: 'rgba(0, 0, 0, 0)',
      backgroundImage: 'none',
      backgroundSize: 'auto',
      backgroundPosition: '0% 0%',
      borderRadius: '0px',
      boxShadow: 'none',
      padding: '0px',
      margin: '0px',
      fontFamily: 'auto',
      fontSize: '16px',
      fontWeight: '400',
      textAlign: 'start',
      textShadow: 'none',
      textTransform: 'none',
      lineHeight: 'normal',
      letterSpacing: 'normal',
      display: 'block',
      alignItems: 'normal',
      justifyContent: 'normal',
      flexDirection: 'row',
      flexWrap: 'nowrap',
      flexBasis: 'auto',
      fill: 'rgb(0, 0, 0)',
      stroke: 'none',
      gridTemplateColumns: 'none',
      gridAutoColumns: 'auto',
      gridTemplateRows: 'none',
      gridAutoRows: 'auto',
      gridTemplateAreas: 'none',
      gridArea: 'auto',
      gap: 'normal',
      gridAutoFlow: 'row'
    },
    STYLE_PROP_GROUPS: {
      borderColor: ['borderColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor'],
      borderWidth: ['borderWidth', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth'],
      borderStyle: ['borderStyle', 'borderTopStyle', 'borderRightStyle', 'borderBottomStyle', 'borderLeftStyle'],
      borderRadius: [
        'borderRadius',
        'borderTopLeftRadius', 'borderTopRightRadius',
        'borderBottomRightRadius', 'borderBottomLeftRadius'
      ]
    }
  }
})()
