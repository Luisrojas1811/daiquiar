'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { Catalog } from '@/components/shop/catalog'
import { slugify, useStore } from '@/components/store'
import { cn } from '@/lib/utils'

// Página de categoría. Si es una categoría principal muestra también los productos de sus subcategorías,
// con botones arriba para filtrar por subcategoría.
export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>()
  const { products, categories, allCategories, subcategoriesOf, parentOf, categoryFamily, loading } = useStore()
  const category = allCategories.find(c => c.slug === slug)
  if (!category && !loading && allCategories.length) return <section className="mx-auto max-w-3xl px-4 py-24 text-center"><h1 className="text-3xl font-bold">Categoría no encontrada</h1><div className="mt-6 flex flex-wrap justify-center gap-2">{categories.map(c => <Link key={c.id} href={`/categoria/${c.slug}`} className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:border-primary hover:text-primary">{c.name}</Link>)}</div></section>

  const parent = category ? parentOf(category) : undefined
  const main = parent ?? category                     // la categoría principal de esta página
  const subs = main ? subcategoriesOf(main.id) : []
  const names = category ? categoryFamily(category).map(slugify) : [slug]
  const chip = (active: boolean) => cn('pop shrink-0 rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-[0.14em]', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:border-primary hover:text-primary')

  return <Catalog key={slug}
    products={products.filter(p => names.includes(slugify(p.category)))}
    title={category?.name ?? ''} description={category?.description}
    breadcrumb={[{ href: '/', label: 'Inicio' }, ...(parent ? [{ href: `/categoria/${parent.slug}`, label: parent.name }] : [])]}
    subnav={main && subs.length > 0 ? <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
      <Link href={`/categoria/${main.slug}`} className={chip(category?.id === main.id)}>Todo {main.name}</Link>
      {subs.map(s => <Link key={s.id} href={`/categoria/${s.slug}`} className={chip(category?.id === s.id)}>{s.name}</Link>)}
    </div> : undefined} />
}
