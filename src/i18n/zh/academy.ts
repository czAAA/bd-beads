import type { AcademyTranslations } from '../en/academy'

export const academy: AcademyTranslations = {
  academy: {
    title: '学院',
    notTranslated: '这篇文章还没有翻译成你的语言。',
    line: '先学会使用应用，再把你的图样编织成作品。',
    search: '搜索学院',
    noMatch: '没有与“{query}”匹配的文章。',
    clearSearch: '清除搜索',
    patternToPiece: '从图样到作品',
    theApp: '应用',
    stages: { draw: '绘制', export: '导出', weave: '编织', finish: '收尾' },
    areas: { start: '入门', draw: '绘制', colors: '颜色', frames: '边框', keep: '保存' },
    articleCount: { other: '{count} 篇文章' },
    minRead: '阅读 {count} 分钟',
    allTechniques: '全部',
    stageLabel: '{stage}，{count}',
    demos: {
      'peyote-bracelet': '演示：佩奥手链',
      'draw-frame-export': '演示：绘制、边框、导出',
      'row-done': '演示：逐行按“行已完成”',
      'keep-your-place': '演示：到下一行，再返回',
    },
    pause: '暂停',
    play: '播放',
    openFromHere: '从这里打开编辑器',
    tryInEditor: '在编辑器中试试',
    back: '上一篇',
    next: '下一篇',
    beadSizes: { height: '高', length: '长', depth: '深' },
    enlarge: '放大图片',
  },
}
