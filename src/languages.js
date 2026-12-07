import { t } from './i18n.js'

const languages = [
  ['en', '英语'],
  ['zh', '简体中文'],
  ['zh-Hant', '繁体中文'],
  ['ja', '日语'],
  ['ko', '韩语'],
  ['fr', '法语'],
  ['de', '德语'],
  ['es', '西班牙语'],
  ['pt', '葡萄牙语'],
  ['it', '意大利语'],
  ['ru', '俄语'],
  ['ar', '阿拉伯语'],
  ['hi', '印地语'],
  ['vi', '越南语'],
  ['id', '印度尼西亚语'],
  ['th', '泰语'],
  ['tr', '土耳其语'],
  ['nl', '荷兰语'],
  ['pl', '波兰语'],
  ['uk', '乌克兰语']
]

export function selectLanguage(select, saved, fallback) {
  const selected = saved?.trim() || fallback
  select.replaceChildren(...languages.map(([code, label]) => new Option(`${t(label)} (${code})`, code)))
  if (!languages.some(([code]) => code === selected)) {
    select.add(new Option(`${t('已保存的语言')} (${selected})`, selected))
  }
  select.value = selected
}
