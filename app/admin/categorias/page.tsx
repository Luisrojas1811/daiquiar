'use client'

import useSWR from 'swr'
import { useState } from 'react'
import { ArrowDown, ArrowUp, Eye, EyeOff, FolderTree, ImagePlus, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Textarea, fetcher, send } from '@/components/admin/ui'
import { uploadImages } from '@/components/admin/upload'
import type { Category } from '@/lib/types'

function CategoryForm({ category, all, defaultParent, onSaved, onCancel }: { category?: Category; all: Category[]; defaultParent?: number | null; onSaved: (list: Category[]) => void; onCancel: () => void }) {
  const [name, setName] = useState(category?.name ?? '')
  const [description, setDescription] = useState(category?.description ?? '')
  const [image, setImage] = useState(category?.image ?? '')
  const [parentId, setParentId] = useState<string>(String(category?.parentId ?? defaultParent ?? ''))
  const [busy, setBusy] = useState(''); const [error, setError] = useState('')
  // Solo un nivel: la principal tiene que ser de primer nivel, y una categoría con subcategorías no puede volverse subcategoría.
  const hasChildren = category ? all.some(c => c.parentId === category.id) : false
  const parents = all.filter(c => c.parentId == null && c.id !== category?.id)
  async function upload(files: FileList | null) { if (!files?.length) return; setBusy('upload'); try { setImage((await uploadImages(files))[0]) } catch (e) { setError(e instanceof Error ? e.message : 'Error') } finally { setBusy('') } }
  async function save() {
    setBusy('save'); setError('')
    try { onSaved(await send<Category[]>(category ? `/api/admin/categories/${category.id}` : '/api/admin/categories', category ? 'PATCH' : 'POST', { name, description, image, parentId: parentId ? Number(parentId) : null })) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar') } finally { setBusy('') }
  }
  return <div className="grid gap-5 sm:grid-cols-[160px_1fr]">
    <label className="relative flex aspect-[4/5] cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-border bg-muted text-xs text-muted-foreground hover:border-primary/40">
      {image ? <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" /> : busy === 'upload' ? <Loader2 className="animate-spin" /> : <span className="flex flex-col items-center gap-1"><ImagePlus size={20} />Foto de portada</span>}
      <input type="file" accept="image/*" className="sr-only" onChange={e => upload(e.target.files)} />
    </label>
    <div className="space-y-4">
      <Field label="Nombre"><Input value={name} onChange={e => setName(e.target.value)} placeholder="Ej.: Bodies" /></Field>
      <Field label="Pertenece a" hint={hasChildren ? 'Esta categoría tiene subcategorías, así que queda como principal.' : 'Elegí una categoría si querés que esta sea una subcategoría. Ej.: Conjuntos → Encaje.'}>
        <Select value={parentId} disabled={hasChildren} onChange={e => setParentId(e.target.value)}>
          <option value="">Ninguna (es una categoría principal)</option>
          {parents.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>
      <Field label="Descripción" hint="Aparece arriba de los productos en la página de la categoría."><Textarea value={description} onChange={e => setDescription(e.target.value)} className="min-h-20" /></Field>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-2"><Button variant="primary" loading={busy === 'save'} onClick={save} disabled={!name.trim()}>Guardar</Button><Button variant="ghost" onClick={onCancel}>Cancelar</Button></div>
    </div>
  </div>
}

export default function CategoriesPage() {
  const { data, mutate } = useSWR<Category[]>('/api/admin/categories', fetcher)
  const [editing, setEditing] = useState<number | 'new' | `new-${number}` | null>(null)
  const all = data ?? []
  const parents = all.filter(c => c.parentId == null || !all.some(p => p.id === c.parentId))
  const childrenOf = (id: number) => all.filter(c => c.parentId === id)
  const update = async (category: Category, body: Record<string, unknown>) => mutate(await send<Category[]>(`/api/admin/categories/${category.id}`, 'PATCH', body), { revalidate: false })
  // Las flechas mueven la categoría entre sus "hermanas" (principales entre sí, subcategorías dentro de su principal).
  async function move(siblings: Category[], index: number, delta: number) {
    const list = [...siblings]; const [item] = list.splice(index, 1); list.splice(index + delta, 0, item)
    for (const [order, category] of list.entries()) if (category.sortOrder !== order) await send(`/api/admin/categories/${category.id}`, 'PATCH', { sortOrder: order })
    mutate()
  }
  async function remove(category: Category) {
    const subs = childrenOf(category.id).length
    if (!window.confirm(`¿Eliminar la categoría “${category.name}”? Sus ${category.products} producto(s) quedan sin categoría (no se borran).${subs ? ` Sus ${subs} subcategoría(s) pasan a ser principales.` : ''}`)) return
    mutate(await send<Category[]>(`/api/admin/categories/${category.id}`, 'DELETE'), { revalidate: false })
  }
  const done = (list: Category[]) => { mutate(list, { revalidate: false }); setEditing(null) }

  const row = (category: Category, siblings: Category[], index: number, isSub: boolean) => <li key={category.id} className={isSub ? 'border-t border-border bg-muted/30 py-3 pr-5 pl-12' : 'px-5 py-4'}>
    {editing === category.id ? <CategoryForm category={category} all={all} onCancel={() => setEditing(null)} onSaved={done} /> :
      <div className="flex items-center gap-4">
        <div className="flex flex-col"><button disabled={index === 0} onClick={() => move(siblings, index, -1)} className="p-0.5 text-muted-foreground disabled:opacity-25" aria-label="Subir"><ArrowUp size={14} /></button><button disabled={index === siblings.length - 1} onClick={() => move(siblings, index, 1)} className="p-0.5 text-muted-foreground disabled:opacity-25" aria-label="Bajar"><ArrowDown size={14} /></button></div>
        {category.image ? <img src={category.image} alt="" className={isSub ? 'h-11 w-9 rounded-md object-cover' : 'h-14 w-12 rounded-lg object-cover'} /> : <div className={`flex items-center justify-center rounded-lg bg-muted text-muted-foreground ${isSub ? 'h-11 w-9' : 'h-14 w-12'}`}><ImagePlus size={16} /></div>}
        <div className="min-w-0 flex-1"><p className="font-medium">{isSub && <span className="mr-1 text-muted-foreground">↳</span>}{category.name} {!category.visible && <Badge>Oculta</Badge>}{isSub && <span className="ml-1"><Badge tone="brand">Subcategoría</Badge></span>}</p><p className="text-xs text-muted-foreground">{category.products} producto(s) · /categoria/{category.slug}</p></div>
        {!isSub && <Button size="sm" variant="ghost" icon={<Plus size={14} />} onClick={() => setEditing(`new-${category.id}`)}><span className="hidden md:inline">Subcategoría</span></Button>}
        <Button size="sm" variant="ghost" onClick={() => update(category, { visible: !category.visible })} icon={category.visible ? <Eye size={14} /> : <EyeOff size={14} />}><span className="hidden sm:inline">{category.visible ? 'Visible' : 'Oculta'}</span></Button>
        <Button size="sm" icon={<Pencil size={14} />} onClick={() => setEditing(category.id)}>Editar</Button>
        <button onClick={() => remove(category)} className="rounded-md p-2 text-muted-foreground hover:text-destructive" aria-label="Eliminar"><Trash2 size={15} /></button>
      </div>}
  </li>

  return <>
    <PageHeader title="Categorías" description="Organizan el menú y la portada. Podés crear subcategorías (ej.: Conjuntos → Encaje). Cambiá el orden con las flechas: así se ven en la tienda." actions={<Button variant="primary" icon={<Plus size={16} />} onClick={() => setEditing('new')}>Nueva categoría</Button>} />
    {editing === 'new' && <Card title="Nueva categoría" className="mb-6"><CategoryForm all={all} onCancel={() => setEditing(null)} onSaved={done} /></Card>}
    <Card padded={false}>
      {data && !data.length ? <EmptyState icon={<FolderTree size={20} />} title="Sin categorías" description="Creá la primera para organizar tus productos." /> :
        <ul className="divide-y divide-border">{parents.map((category, index) => <li key={category.id}>
          <ul>{row(category, parents, index, false)}
            {childrenOf(category.id).map((sub, i, subs) => row(sub, subs, i, true))}
            {editing === `new-${category.id}` && <li className="border-t border-border bg-muted/30 px-5 py-4 pl-12"><p className="mb-3 text-sm font-semibold">Nueva subcategoría de {category.name}</p><CategoryForm all={all} defaultParent={category.id} onCancel={() => setEditing(null)} onSaved={done} /></li>}
          </ul>
        </li>)}</ul>}
    </Card>
  </>
}
