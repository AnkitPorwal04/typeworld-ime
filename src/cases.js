// Each update replaces the current composition. These are simplified models.
export const scenarios = Object.freeze([
  { id: 'ja-webkit', label: 'Japanese · WebKit order', lang: 'ja',
    updates: ['に', 'にほ', 'にほん', '日本'], confirm: 'after', expected: '日本' },
  { id: 'zh-pinyin', label: 'Chinese · Pinyin', lang: 'zh-Hans',
    updates: ['n', 'ni', 'nihao', '你好'], confirm: 'during', expected: '你好' },
  { id: 'ko-hangul', label: 'Korean · Hangul', lang: 'ko',
    updates: ['ㅎ', '하', '한'], confirm: 'during', expected: '한' },
  { id: 'vi-telex', label: 'Vietnamese · Telex', lang: 'vi',
    updates: ['t', 'th', 'thi', 'thí'], confirm: 'none', expected: 'thí' },
  { id: 'vi-vni', label: 'Vietnamese · VNI', lang: 'vi',
    updates: ['h', 'hu', 'hủ'], confirm: 'none', expected: 'hủ' },
  { id: 'fr-accent', label: 'French · Combining accent', lang: 'fr',
    updates: ['e', 'e\u0301'], confirm: 'none', expected: 'é' }
].map(item => Object.freeze({ ...item, updates: Object.freeze(item.updates) })));

export function getScenario(input) {
  if (typeof input === 'string') {
    const item = scenarios.find(s => s.id === input);
    if (!item) throw new RangeError('Unknown scenario: ' + input);
    return item;
  }
  if (!input || !/^[a-z][a-z0-9-]{1,47}$/.test(input.id ?? '') ||
      !Array.isArray(input.updates) || !input.updates.length || input.updates.length > 100 ||
      !input.updates.every(s => typeof s === 'string' && s.length <= 256 && !/[\r\n]/.test(s)) ||
      !['during', 'after', 'none'].includes(input.confirm) ||
      (input.confirmKeyCode !== undefined && (input.confirm !== 'during' ||
        ![13, 229].includes(input.confirmKeyCode))) ||
      typeof input.expected !== 'string' || !input.expected ||
      input.updates.at(-1).normalize() !== input.expected.normalize()) {
    throw new TypeError('Invalid IME scenario. Check id, updates, confirm and expected text.');
  }
  const item = { id: input.id, updates: [...input.updates], expected: input.expected, confirm: input.confirm };
  if (input.confirmKeyCode !== undefined) item.confirmKeyCode = input.confirmKeyCode;
  return item;
}
