import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { ensureSchema } from '@/lib/db/ensure'

export const slugify = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

export async function fetchCategories(onlyVisible = false) {
  await ensureSchema()
  const result = await db.execute(sql`
    SELECT c.id, c.name, c.slug, c.image, c.description, c.sort_order, c.visible, c.parent_id,
      count(p.id) FILTER (WHERE p.active)::int AS products
    FROM categories c LEFT JOIN products p ON p.category_id = c.id
    ${onlyVisible ? sql`WHERE c.visible = true` : sql``}
    GROUP BY c.id ORDER BY c.sort_order ASC, c.name ASC`)
  return result.rows.map(row => ({
    id: Number(row.id), name: String(row.name), slug: row.slug ? String(row.slug) : slugify(String(row.name)),
    image: row.image ? String(row.image) : '', description: row.description ? String(row.description) : '',
    sortOrder: Number(row.sort_order ?? 0), visible: row.visible !== false, products: Number(row.products ?? 0),
    parentId: row.parent_id == null ? null : Number(row.parent_id),
  }))
}

// Valida la categoría principal: existe, no es la misma y es de primer nivel (solo un nivel de subcategorías).
export async function validParent(parentId: unknown, selfId?: number): Promise<number | null | 'invalid'> {
  if (parentId === null || parentId === undefined || parentId === '' || parentId === 0) return null
  const id = Number(parentId)
  if (!Number.isInteger(id) || id === selfId) return 'invalid'
  const result = await db.execute(sql`SELECT parent_id FROM categories WHERE id = ${id}`)
  if (!result.rows[0] || result.rows[0].parent_id != null) return 'invalid'
  if (selfId !== undefined) {
    const children = await db.execute(sql`SELECT 1 FROM categories WHERE parent_id = ${selfId} LIMIT 1`)
    if (children.rows.length) return 'invalid' // una categoría con subcategorías no puede volverse subcategoría
  }
  return id
}
