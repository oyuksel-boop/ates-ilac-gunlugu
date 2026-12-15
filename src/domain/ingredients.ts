import type { Ingredient } from './types'

const SYN: Record<string, string> = {
  parasetamol: 'paracetamol', paracetamol: 'paracetamol', asetaminofen: 'paracetamol', acetaminophen: 'paracetamol',
  acetaminofen: 'paracetamol', ibuprofen: 'ibuprofen', ibuprofeni: 'ibuprofen', ibuprofene: 'ibuprofen',
}
export function ingredientKey(label: string): string {
  const s = label.trim().replace(/[İIı]/g, 'i').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ')
  return SYN[s] ?? s
}
export function parseIngredients(text: string): Ingredient[] {
  const out: Ingredient[] = []
  for (const label of text.split(/[,;\n]/).map(x => x.trim()).filter(Boolean)) {
    const key = ingredientKey(label)
    if (!out.some(i => i.key === key)) out.push({ key, label })
  }
  return out
}
