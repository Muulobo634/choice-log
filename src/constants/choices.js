/**
 * Choice Log のカテゴリー・理由選択肢・満足度・フィードバックメッセージ定義
 * 後から文言や色を追加・調整しやすいよう、1か所にまとめています。
 */

export const CATEGORIES = [
  {
    id: 'learn',
    label: '学ぶ',
    subtitle: '読書・調べもの・知識',
    color: '#9AC6EA',
    softBg: 'rgba(154, 198, 234, 0.15)',
    placeholder: '例：気になっていた本を少し読んだ',
  },
  {
    id: 'create',
    label: '創る',
    subtitle: '制作・料理・文章・工夫',
    color: '#E8C382',
    softBg: 'rgba(232, 195, 130, 0.15)',
    placeholder: '例：夕食に新しいスープを作ってみた',
  },
  {
    id: 'connect',
    label: '交流する',
    subtitle: '会話・連絡・誰かとの時間',
    color: '#E6AAAA',
    softBg: 'rgba(230, 170, 170, 0.15)',
    placeholder: '例：友人に近況のメッセージを送った',
  },
  {
    id: 'play',
    label: '遊ぶ',
    subtitle: '散歩・趣味・音楽・息抜き',
    color: '#98D2B8',
    softBg: 'rgba(152, 210, 184, 0.15)',
    placeholder: '例：好きな音楽を聴きながら散歩した',
  },
  {
    id: 'work',
    label: '仕事',
    subtitle: '業務・作業・連絡・段取り',
    color: '#D4DCE6',
    softBg: 'rgba(212, 220, 230, 0.15)',
    placeholder: '例：溜まっていた資料の整理を終わらせた',
  },
];

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category])
);

const UNKNOWN_CATEGORY_FALLBACK = {
  id: 'other',
  label: 'その他',
  subtitle: 'その他の選択',
  color: '#B8C4D4',
  softBg: 'rgba(184, 196, 212, 0.15)',
  placeholder: '例：今日選んだ小さな行動を残す',
};

/**
 * カテゴリーIDから表示用の定義を取得する
 * 未知のIDが渡された場合でも元のデータを書き換えず、表示上のみ「その他」へフォールバックします。
 */
export function getCategoryInfo(categoryId) {
  if (
    typeof categoryId === 'string' &&
    Object.prototype.hasOwnProperty.call(CATEGORY_MAP, categoryId)
  ) {
    return CATEGORY_MAP[categoryId];
  }
  return {
    ...UNKNOWN_CATEGORY_FALLBACK,
    id: typeof categoryId === 'string' && categoryId ? categoryId : 'other',
  };
}

export const REASON_PRESETS = [
  '興味があった',
  '楽しみたかった',
  '休息したかった',
  '成長したかった',
  '人と関わりたかった',
  '必要だった',
  'なんとなく',
  '理由が分からない',
  'その他',
];

export const SATISFACTION_LEVELS = [
  { value: 1, label: '少しモヤモヤ' },
  { value: 2, label: 'ふつう' },
  { value: 3, label: '穏やか' },
  { value: 4, label: '心地よい' },
  { value: 5, label: 'とても満たされた' },
];

export const FEEDBACK_MESSAGES = [
  '今日の夜空に、新しい星がひとつ灯りました。',
  'あなたの選択が、静かな空にそっと刻まれました。',
  '小さな選択が、やさしい星の光になりました。',
  '今夜の空が、少しだけ豊かになりました。',
];
