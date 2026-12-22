import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import { setCurrentAppTheme } from './theme'
import OpenSourceAcknowledgements from './OpenSourceAcknowledgements'
import ContainerScene, { type View } from './components/ContainerScene'
import CargoProperties from './components/CargoProperties'
import CargoCatalogModal from './components/CargoCatalogModal'
import CenterOfGravity from './components/CenterOfGravity'
import { containerTemplates } from './data/containerTemplates'
import { cargoTemplates } from './data/cargoTemplates'
import type {
  Cargo,
  CargoType,
  Container,
  PlacedCargo,
  SecuringItem,
  SecuringMaterialType,
} from './types'
import { autoPackAsync } from './packing/packer'
import { dims, supportMetrics, validatePlacement } from './packing/geometry'
import { analyzeWeight } from './analysis/weight'
import { cbm } from './utils'
import { createDocxWithPlanImages, extractZipEntry } from './utils/docxTemplate'

type Lang = 'zh' | 'en'

const MAX_CARGO_VOLUME_CBM = 120

const T = {
  zh: {
    title: '铁路集装箱装柜规划',
    cargo: '货物列表',
    add: '添加货物',
    carton: '纸箱',
    pallet: '托盘',
    crate: '木箱',
    auto: '自动装柜',
    clear: '清除未锁定',
    properties: '货物属性',
    weight: '重量分析',
    secure: '加固方案',
    view: '视图',
    iso: '等轴',
    top: '顶视图',
    front: '柜头视图',
    rear: '柜门视图',
    left: '左视图',
    right: '右视图',
    reset: '重置视图',
    lang: '语言',
    custom: '自定义集装箱',
    import: '',
    export: '导出三视图',
    exportPlan: '导出装箱方案',
    autoQuality: '自动',
    lowQuality: '性能',
    standardQuality: '标准',
    ultraQuality: '极致',
    securingMode: '加固模式',
    exitSecuringMode: '退出加固',
    materials: '加固材料',
    triangle: '三角木',
    belt: '紧固带',
    airbag: '充气袋',
    net: '柜门网',
    materialCount: '材料统计',
    empty: '选择货物后显示货物数据',
    payload: '最大载重',
    door: '柜门',
    internal: '内部尺寸',
    external: '外部尺寸',
    items: '货物项',
    quantity: '数量',
    unitWeight: '单件重量',
    length: '长度',
    width: '宽度',
    height: '高度',
    stack: '可堆叠',
    loadBearing: '可承重',
    rotate: '允许旋转',
    color: '颜色',
    showName: '3D 显示货物名称',
    type: '类型',
    position: '位置',
    lock: '锁定位置',
    rotate90: '旋转 90°',
    snap: '吸附 100 mm',
    delete: '删除',
    units: '件',
    placed: '已放置',
    grid: '友情链接',
    dragHint: '默认自由视角；开启“自由摆放”后可拖动货物',
    axis: 'X 长度 → · Y 宽度 → · Z 高度 ↑',
    none: '无',
    frontWeight: '柜头侧',
    doorWeight: '柜门侧',
    leftWeight: '左侧',
    rightWeight: '右侧',
    fourCorners: '四角重量',
    balance: '平衡度',
    customApply: '应用',
    volumeLimit: `输入数据后总体积不得超过 ${MAX_CARGO_VOLUME_CBM} CBM`,
    invalidPlacement: '超出集装箱内部尺寸',
    collision: '与其他货物发生碰撞',
    support: '支撑面积不足',
    floating: '货物处于悬空位置，请检查支撑',
    freePlacement: '自由摆放',
    singleSelect: '单选',
    boxSelect: '框选',
    stopPlacement: '结束摆放',
    securingHint: '从 3D 左侧工具栏选择加固材料。',
    planningAid: '仅作为装载规划辅助，不代表加固认证。',
    cargoType: '货物类型',
    name: '名称',
    volume: '总体积',
    total: '总计',
  },

  en: {
    title: 'Rail LoadForge',
    cargo: 'Cargo List',
    add: 'Add Cargo',
    carton: 'Carton',
    pallet: 'Pallet',
    crate: 'Wood Crate',
    auto: 'Auto Pack',
    clear: 'Clear Unlocked',
    properties: 'Cargo',
    weight: 'Weight Analysis',
    secure: 'Securing',
    view: 'View',
    iso: 'ISO',
    top: 'TOP VIEW',
    front: 'FRONT VIEW',
    rear: 'DOOR VIEW',
    left: 'LEFT VIEW',
    right: 'RIGHT VIEW',
    reset: 'RESET VIEW',
    lang: 'Language',
    custom: 'Custom Container',
    import: '',
    export: 'Export 3 Views',
    exportPlan: 'Export Loading Plan',
    autoQuality: 'Auto',
    lowQuality: 'Performance',
    standardQuality: 'Standard',
    ultraQuality: 'Ultra',
    securingMode: 'Securing Mode',
    exitSecuringMode: 'Exit Securing',
    materials: 'Securing Materials',
    triangle: 'Triangle Wood',
    belt: 'Lashing Belt',
    airbag: 'Air Bag',
    net: 'Door Net',
    materialCount: 'Material Summary',
    empty: 'Select a cargo to show cargo data',
    payload: 'Payload',
    door: 'Door',
    internal: 'Internal Dimensions',
    external: 'External Dimensions',
    items: 'cargo items',
    quantity: 'Qty',
    unitWeight: 'Unit Weight',
    length: 'Length',
    width: 'Width',
    height: 'Height',
    stack: 'Stackable',
    loadBearing: 'Load-bearing',
    rotate: 'Rotatable',
    color: 'Color',
    showName: 'Show cargo name in 3D',
    type: 'Type',
    position: 'Position',
    lock: 'Lock position',
    rotate90: 'Rotate 90°',
    snap: 'Snap 100 mm',
    delete: 'Delete',
    units: 'units',
    placed: 'placed',
    grid: 'Partner Website',
    dragHint: 'Free camera by default; enable Free Placement to drag cargo',
    axis: 'X Length → · Y Width → · Z Height ↑',
    none: 'None',
    frontWeight: 'Front side',
    doorWeight: 'Door side',
    leftWeight: 'Left side',
    rightWeight: 'Right side',
    fourCorners: 'Four Corners',
    balance: 'Balance',
    customApply: 'Apply',
    volumeLimit: `Total volume must not exceed ${MAX_CARGO_VOLUME_CBM} CBM after input`,
    invalidPlacement: 'Outside container internal dimensions',
    collision: 'Collision with another cargo',
    support: 'Insufficient support area',
    floating: 'Cargo is floating; check support',
    freePlacement: 'Free Placement',
    singleSelect: 'Single Select',
    boxSelect: 'Box Select',
    stopPlacement: 'Stop Placement',
    securingHint: 'Choose securing materials from the 3D toolbar.',
    planningAid: 'Planning aid only; not a securing certification.',
    cargoType: 'Cargo Type',
    name: 'Name',
    volume: 'Total Volume',
    total: 'Total',
  },
}

const materialNames: Record<
  SecuringMaterialType,
  { zh: string; en: string }
> = {
  triangleWood: {
    zh: '三角木',
    en: 'Triangle Wood',
  },
  lashingBelt: {
    zh: '紧固带',
    en: 'Lashing Belt',
  },
  airBag: {
    zh: '充气袋',
    en: 'Air Bag',
  },
  doorNet: {
    zh: '柜门网',
    en: 'Door Net',
  },
}

function makeCustom(
  base: Container,
  length: number,
  width: number,
  height: number,
): Container {
  return {
    ...base,
    id: 'CUSTOM',
    name: 'CUSTOM',
    length,
    width,
    height,
    outerLength: length + 160,
    outerWidth: width + 86,
    outerHeight: height + 198,
    doorWidth: Math.max(500, width - 12),
    doorHeight: Math.max(500, height - 100),
  }
}

function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const browserLanguages = typeof navigator === 'undefined'
      ? []
      : (navigator.languages?.length ? navigator.languages : [navigator.language])
    return browserLanguages.some((value) => value.toLowerCase().startsWith('zh')) ? 'zh' : 'en'
  })
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark'
    return window.localStorage.getItem('rail-loadforge-theme') === 'light' ? 'light' : 'dark'
  })
  const [showAcknowledgements, setShowAcknowledgements] = useState(false)
  const [showCargoCatalog, setShowCargoCatalog] = useState(false)
  const [kfcCopy, setKfcCopy] = useState('正在获取文案…')
  const [kfcCopies, setKfcCopies] = useState<string[]>([])
  const [kfcLoading, setKfcLoading] = useState(false)
  const tr = T[lang]

  // SEO metadata is defined by the route's static HTML. UI language changes
  // must not rewrite title, description, or document language for crawlers.

  const [containerId, setContainerId] = useState('40HQ')

  const [custom, setCustom] = useState({
    length: 12032,
    width: 2352,
    height: 2698,
  })

  const base = containerTemplates.find((c) => c.id === '40HQ')!

  const container =
    containerId === 'CUSTOM'
      ? makeCustom(
          base,
          custom.length,
          custom.width,
          custom.height,
        )
      : containerTemplates.find((c) => c.id === containerId)!

  const [cargo, setCargo] = useState<Cargo[]>(
    cargoTemplates.map((x) => ({
      ...x,
      locked: false,
      showName: false,
    })),
  )

  const [placed, setPlaced] = useState<PlacedCargo[]>([])


  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [selectionMode, setSelectionMode] = useState<'single'|'box'>('single')
  const [batchCargoId, setBatchCargoId] = useState('')
  const [batchMode, setBatchMode] = useState(false)

  const [tab, setTab] = useState<'cargo' | 'analysis' | 'secure'>('cargo')

  const [view, setView] = useState<View>('iso')

  const [dragging, setDragging] = useState(false)

  const [freePlacement, setFreePlacement] = useState(false)

  const [message, setMessage] = useState('')
  const [rawNumericInputs, setRawNumericInputs] = useState<Record<string, string>>({})

  const [securingMode, setSecuringMode] = useState(false)
  const [showDimensions, setShowDimensions] = useState(false)
  const [airBagStretch] = useState(false)
  const [packingProgress, setPackingProgress] = useState<number | null>(null)
  const packingControllerRef = useRef<AbortController | null>(null)


  const [materials, setMaterials] = useState<SecuringItem[]>([])

  const refreshKfcCopy = async () => {
    setKfcLoading(true)
    try {
      let copies = kfcCopies

      // The V50 README also documents using its JSON file directly via CDN
      // or GitHub Raw. This avoids the rate-limited /random API entirely.
      if (copies.length === 0) {
        const sources = [
          'https://cdn.jsdelivr.net/gh/vikiboss/v50@main/static/v50.json',
          'https://raw.githubusercontent.com/vikiboss/v50/refs/heads/main/static/v50.json',
        ]

        for (const source of sources) {
          try {
            const response = await fetch(source)
            if (!response.ok) continue
            const data: unknown = await response.json()
            if (!Array.isArray(data)) continue
            copies = data.filter(
              (entry): entry is string =>
                typeof entry === 'string' && entry.trim().length > 0,
            )
            if (copies.length > 0) break
          } catch {
            // Try the next documented source if this CDN is unavailable.
          }
        }

        if (copies.length === 0) throw new Error('V50 copy list unavailable')
        setKfcCopies(copies)
      }

      setKfcCopy(copies[Math.floor(Math.random() * copies.length)])
    } catch {
      setKfcCopy('文案加载失败，请稍后点击鸡腿重试。')
    } finally {
      setKfcLoading(false)
    }
  }

  useEffect(() => {
    void refreshKfcCopy()
  }, [])

  useEffect(() => {
    if (packingProgress === null) return
    // The packing overlay blocks pointer input; also prevent keyboard shortcuts
    // from editing cargo or changing selection while the worker is running.
    const blockWorkspaceKeys = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', blockWorkspaceKeys, true)
    return () => window.removeEventListener('keydown', blockWorkspaceKeys, true)
  }, [packingProgress])

  useEffect(() => {
    if (!message) return

    const timer = window.setTimeout(() => {
      setMessage('')
    }, 2600)

    return () => window.clearTimeout(timer)
  }, [message])

  const totals = useMemo(
    () => ({
      q: cargo.reduce((s, c) => s + c.quantity, 0),
      v: cargo.reduce(
        (s, c) =>
          s + cbm(c.length, c.width, c.height, c.quantity),
        0,
      ),
      w: cargo.reduce(
        (s, c) => s + c.weight * c.quantity,
        0,
      ),
    }),
    [cargo],
  )

  const isCargoInsideContainer = useCallback((p: PlacedCargo) => {
    const d = dims(p)
    return p.x >= -0.5 && p.y >= -0.5 && p.z >= -0.5
      && p.x + d.length <= container.length + 0.5
      && p.y + d.width <= container.width + 0.5
      && p.z + p.height <= container.height + 0.5
  }, [container.length, container.width, container.height])

  const loadedPlaced = useMemo(
    () => placed.filter(isCargoInsideContainer),
    [placed, isCargoInsideContainer],
  )
  const outsidePlacedCount = placed.length - loadedPlaced.length

  const analysis = useMemo(
    () => analyzeWeight(loadedPlaced, container, cargo),
    [loadedPlaced, container, cargo],
  )

  const placementWarnings = useMemo(() => {
    const warnings: string[] = []
    if (outsidePlacedCount > 0) {
      warnings.push(lang === 'zh'
        ? `有 ${outsidePlacedCount} 件货物未装进集装箱`
        : `${outsidePlacedCount} cargo item(s) are outside the container`)
    }
    const floating = loadedPlaced.some((p) =>
      p.z > 0.5 && !supportMetrics(p, loadedPlaced.filter((q) => q.id !== p.id)).stable
    )
    if (floating) warnings.push(lang === 'zh' ? '有货物悬空' : 'Some cargo is floating')
    return warnings
  }, [loadedPlaced, outsidePlacedCount, lang])

  const placedByCargo = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of placed) map[p.cargoId] = (map[p.cargoId] || 0) + 1
    return map
  }, [placed])

  // Overflow is a snapshot of the last successful auto-pack result. Editing
  // cargo definitions must not populate the overflow stage in real time.
  const [overflowItems, setOverflowItems] = useState<PlacedCargo[]>([])
  const overflowCount = overflowItems.length
  const unloadedCount = overflowCount + outsidePlacedCount

  const buildOverflowSnapshot = (sourceCargo: Cargo[], packedItems: PlacedCargo[]) => {
    const result: PlacedCargo[] = []
    const counts: Record<string, number> = {}
    for (const item of packedItems) counts[item.cargoId] = (counts[item.cargoId] || 0) + 1
    for (const c of sourceCargo) {
      const missing = Math.max(0, Math.floor(c.quantity) - (counts[c.id] || 0))
      for (let i = 0; i < missing && result.length < 48; i += 1) {
        result.push({
          id: `overflow-${c.id}-${i + 1}`,
          cargoId: c.id,
          cargoType: c.type,
          x: 0,
          y: 0,
          z: 0,
          length: c.length,
          width: c.width,
          height: c.height,
          rotation: 0,
          weight: c.weight,
          color: c.color,
          placementMode: 'manual',
          locked: false,
        })
      }
    }
    return result
  }

  const selected = placed.find((p) => p.id === selectedId)

  const selectedCargo = cargo.find(
    (c) => c.id === selected?.cargoId,
  )

  const selectOne = (id: string | null) => {
    if (batchMode && id) {
      const item = placed.find((p) => p.id === id)
      if (item) {
        selectCargoBatch(item.cargoId)
        return
      }
    }
    setSelectedId(id)
    setSelectedIds(id ? [id] : [])
  }

  const selectMany = (ids: string[]) => {
    setSelectedIds(ids)
    setSelectedId(ids[0] ?? null)
  }

  // Select every placed unit of one SKU and recursively include cargo resting
  // on that batch. Moving a foundation must never leave another SKU suspended.
  const selectCargoBatch = (cargoId: string) => {
    setBatchCargoId(cargoId)
    if (!cargoId) {
      setSelectionMode('single')
      selectMany([])
      setFreePlacement(false)
      return
    }

    const batch = placed.filter((item) => item.cargoId === cargoId)
    if (batch.length === 0) {
      selectMany([])
      return
    }

    const ids = new Set(batch.map((item) => item.id))
    let changed = true
    while (changed) {
      changed = false
      for (const upper of placed) {
        if (ids.has(upper.id) || upper.z <= 0.5) continue
        const directSupports = supportMetrics(
          upper,
          placed.filter((item) => item.id !== upper.id),
        ).supporters
        if (directSupports.some((support) => ids.has(support.id))) {
          ids.add(upper.id)
          changed = true
        }
      }
    }

    const group = placed.filter((item) => ids.has(item.id))
    if (group.some((item) => item.locked)) {
      setMessage(lang === 'zh'
        ? '该批次包含锁定货物，请先解除锁定后再整体移动'
        : 'This batch contains locked cargo. Unlock it before moving the group.')
      setBatchCargoId('')
      selectMany([])
      setFreePlacement(false)
      return
    }

    setSelectionMode('box')
    setBatchMode(true)
    setFreePlacement(true)
    selectMany(group.map((item) => item.id))
    const dependentCount = Math.max(0, group.length - batch.length)
    setMessage(lang === 'zh'
      ? `已选中 ${batch.length} 件同 SKU 货物${dependentCount ? `，并包含其上方 ${dependentCount} 件承载货物` : ''}`
      : `Selected ${batch.length} units of this SKU${dependentCount ? ` plus ${dependentCount} supported item(s)` : ''}`)
  }

  const setP = (
    id: string,
    patch: Partial<PlacedCargo>,
  ) => {
    setPlaced((items) => {
      const current = items.find((p) => p.id === id)

      if (!current) {
        return items
      }

      if (
        current.locked &&
        patch.locked === undefined
      ) {
        return items
      }

      const next: PlacedCargo = {
        ...current,
        ...patch,
        placementMode: 'manual',
      }

      const cargoById = new Map(cargo.map((c) => [c.id, c]))
      const validation = validatePlacement(
        next,
        container,
        items,
        cargoById,
        true,
      )

      if (!validation.ok) {
        const translated = validation.errors.map(
          (error) => {
            if (lang === 'zh') {
              return error
            }

            if (error === '超出集装箱内部尺寸') {
              return 'Outside container internal dimensions'
            }

            if (error === '与其他货物发生碰撞') {
              return 'Collision with another cargo'
            }

            return error
          },
        )

        setMessage(translated.join(' · '))

        return items
      }

      setMessage('')

      return items.map((p) =>
        p.id === id ? next : p,
      )
    })
  }

  const move = (
    id: string,
    x: number,
    y: number,
    z: number,
  ) => {
    setP(id, {
      x,
      y,
      z,
    })
  }

  // Manual transforms are committed atomically after packing. The packing
  // algorithm is not re-entered here: `placed` is the single source of truth
  // for the finished loading plan, weight analysis, and all view exports.
  const moveMany = (
    updates: Array<{ id: string; x: number; y: number; z: number; rotation?: number }>,
  ) => {
    if (updates.length === 0) return
    setPlaced((items) => {
      const ids = new Set(updates.map((u) => u.id))
      const next = items.map((p) => {
        const u = updates.find((x) => x.id === p.id)
        if (!u || p.locked) return p
        return {
          ...p,
          x: u.x,
          y: u.y,
          z: u.z,
          rotation: u.rotation == null
            ? p.rotation
            : ((Math.round(u.rotation / 90) * 90) % 360 + 360) % 360,
          placementMode: 'manual' as const,
        }
      })

      for (const p of next) {
        if (!ids.has(p.id)) continue
        const cargoById = new Map(cargo.map((c) => [c.id, c]))
        const validation = validatePlacement(
          p,
          container,
          next.filter((q) => q.id !== p.id),
          cargoById,
          true,
        )
        if (!validation.ok) {
          const translated = validation.errors.map((error) => {
            if (lang === 'zh') return error
            if (error === '超出集装箱内部尺寸') return 'Outside container internal dimensions'
            if (error === '与其他货物发生碰撞') return 'Collision with another cargo'
            return error
          })
          setMessage(translated.join(' · '))
          return items
        }
      }

      setMessage('')
      return next
    })
  }

  const rotateCargo = (id: string, rotation: number) => {
    setP(id, { rotation: ((Math.round(rotation / 90) * 90) % 360 + 360) % 360 })
  }

  const add = () => {
    const n = cargo.length + 1

    const newCargo: Cargo = {
      id: `NEW-${n}`,
      name: `NEW-${n}`,
      type: 'carton',
      quantity: 1,
      length: 600,
      width: 400,
      height: 400,
      weight: 10,
      color: '#b88b5a',
      showName: false,
      locked: false,
      stackable: true,
      loadBearing: true,
      rotatable: true,
      maxStackLayers: 0,
      maxLoadOnTop: 0,
      breakablePallet: false,
    }

    setCargo((items) => [...items, newCargo])
  }

  const update = (
    id: string,
    key: keyof Cargo,
    value: unknown,
  ) => {
    setCargo((items) =>
      items.map((c) =>
        c.id === id
          ? {
              ...c,
              [key]: value,
            }
          : c,
      ),
    )

    if (key === 'color') {
      setPlaced((items) =>
        items.map((p) =>
          p.cargoId === id ? { ...p, color: String(value) } : p,
        ),
      )
    }

    // Physical properties are shared cargo definitions. Keep the cached
    // properties on already placed units synchronized so changing
    // Stackable/Load-bearing immediately changes validation and manual moves.
    if (key === 'stackable' || key === 'loadBearing' || key === 'maxStackLayers' || key === 'maxLoadOnTop' || key === 'rotatable') {
      setPlaced((items) =>
        items.map((p) =>
          p.cargoId === id ? {
            ...p,
            ...(key === 'stackable' ? { stackable: Boolean(value) } : {}),
            ...(key === 'loadBearing' ? { loadBearing: Boolean(value) } : {}),
            ...(key === 'maxStackLayers' ? { maxStackLayers: Number(value) } : {}),
            ...(key === 'maxLoadOnTop' ? { maxLoadOnTop: Number(value) } : {}),
            ...(key === 'rotatable' ? { rotatable: Boolean(value) } : {}),
          } : p,
        ),
      )
    }

    if (key === 'type') {
      setPlaced((items) =>
        items.map((p) =>
          p.cargoId === id
            ? {
                ...p,
                cargoType: value as CargoType,
              }
            : p,
        ),
      )
    }

    if (key === 'locked') {
      setPlaced((items) =>
        items.map((p) =>
          p.cargoId === id
            ? {
                ...p,
                locked: Boolean(value),
              }
            : p,
        ),
      )
    }
  }

  type NumericKey = 'quantity'|'length'|'width'|'height'|'weight'

  const updateNumber = (id: string, key: NumericKey, raw: string | number) => {
    const text = String(raw)
    const isIntermediate = text === '' || text === '-' || text === '.'
    const invalidFormat = /^0\d/.test(text) || /[^0-9.\-]/.test(text) || (text.match(/\./g) ?? []).length > 1
    const value = Number(text)
    if (isIntermediate || invalidFormat || !Number.isFinite(value)) {
      setRawNumericInputs(items => ({ ...items, [id + ':' + key]: text }))
      return
    }
    const min = key === 'weight' ? 0.001 : 1
    if (value < min) {
      setRawNumericInputs(items => ({ ...items, [id + ':' + key]: text }))
      return
    }
    setRawNumericInputs(items => {
      const next = { ...items }
      delete next[id + ':' + key]
      return next
    })
    setCargo(items => items.map(c => c.id === id ? { ...c, [key]: key === 'quantity' ? Math.floor(value) : value } : c))
  }

  const limitsFor=(c:Cargo)=>({maxQuantity:c.type==='pallet'?50:600,maxVolume:MAX_CARGO_VOLUME_CBM})
  const inputInvalid=(c:Cargo,key:'quantity'|'length'|'width'|'height'|'weight')=>{
    const raw = rawNumericInputs[c.id + ':' + key]
    if (raw !== undefined) return true
    const lim=limitsFor(c); const vol=cbm(c.length,c.width,c.height,c.quantity)
    if (key === 'weight') return !Number.isFinite(c.weight) || c.weight <= 0
    return !Number.isFinite(c[key]) || c[key] <= 0 || (key==='quantity' ? c.quantity>lim.maxQuantity || vol>lim.maxVolume : vol>lim.maxVolume)
  }

  const hasInvalidCargoInput = cargo.some(c =>
    (['quantity','length','width','height','weight'] as NumericKey[]).some(key => inputInvalid(c,key))
  )

  const remove = (id: string) => {
    setCargo((items) =>
      items.filter((c) => c.id !== id),
    )

    setPlaced((items) =>
      items.filter((p) => p.cargoId !== id),
    )

    setSelectedId(null)
    setSelectedIds([])
    setMessage('')
  }

  const changeType = (
    id: string,
    type: CargoType,
  ) => {
    const current = cargo.find((item) => item.id === id)
    if (!current) return
    if (type === 'pallet') {
      setCargo(items => items.map(item => item.id === id ? {
        ...item, type, length: 1200, width: 1100, height: 1000,
        color: '#b88b5a',
      } : item))
      setPlaced(items => items.map(item => item.cargoId === id ? {
        ...item, cargoType: type, length: 1200, width: 1100, height: 1000, color: '#b88b5a',
      } : item))
      return
    }
    if (current.type === 'pallet' && current.length === 1200 && current.width === 1100 && current.height === 1000) {
      setCargo(items => items.map(item => item.id === id ? {
        ...item, type, length: 600, width: 400, height: 400,
      } : item))
      setPlaced(items => items.map(item => item.cargoId === id ? {
        ...item, cargoType: type, length: 600, width: 400, height: 400,
      } : item))
      return
    }
    update(id, 'type', type)
  }

  const addPresetCargo = (preset: { id: string; name: string; type: CargoType; length: number; width: number; height: number; weight: number; color: string; stackable?: boolean; loadBearing?: boolean; rotatable?: boolean }) => {
    const n = cargo.length + 1
    const newCargo: Cargo = {
      id: `PRESET-${preset.id}-${n}`,
      name: preset.name,
      type: preset.type,
      quantity: 1,
      length: preset.length,
      width: preset.width,
      height: preset.height,
      weight: preset.weight,
      color: preset.color,
      isCatalogPreset: true,
      showName: false,
      locked: false,
      stackable: preset.stackable ?? ['carton', 'woodCrate', 'pallet', 'ibc'].includes(preset.type),
      loadBearing: preset.loadBearing ?? ['pallet', 'woodCrate', 'ibc'].includes(preset.type),
      rotatable: preset.rotatable ?? !['vehicle', 'pipe'].includes(preset.type),
      maxStackLayers: 0,
      maxLoadOnTop: 0,
      breakablePallet: false,
    }
    setCargo(items => [...items, newCargo])
    setShowCargoCatalog(false)
    setMessage(lang === 'zh' ? `已添加货物预设：${preset.name}。尺寸和重量可在列表中修改。` : `Added preset: ${preset.name}. You can edit its dimensions and weight.`)
  }

  const runPacking = async (nextContainer = container) => {
    if (packingProgress !== null) return
    if (hasInvalidCargoInput) {
      setMessage(lang === 'zh' ? '货物数据无效，请检查红色输入框（重量、尺寸、数量必须为有效正数）' : 'Invalid cargo data. Check the red fields.')
      return
    }
    const locked = placed.filter((p) => p.locked)
    const controller = new AbortController()
    packingControllerRef.current = controller
    setPackingProgress(0)
    setMessage('')
    let lastProgress = -1
    try {
      const result = await autoPackAsync(cargo, nextContainer, locked, (percent) => {
        const safePercent = Math.min(100, Math.max(0, Math.round(percent)))
        if (safePercent !== lastProgress) {
          lastProgress = safePercent
          setPackingProgress(safePercent)
        }
      }, { signal: controller.signal })
      if (controller.signal.aborted) return
      setPlaced(result)
      setOverflowItems(buildOverflowSnapshot(cargo, result))
      setSelectedId(null)
      setSelectedIds([])
      setMessage(lang === 'zh' ? '自动装柜完成' : 'Auto packing complete')
    } catch (error) {
      if (!controller.signal.aborted) {
        console.error(error)
        setMessage(lang === 'zh' ? '装柜计算失败，请重试' : 'Packing calculation failed')
      }
    } finally {
      if (packingControllerRef.current === controller) packingControllerRef.current = null
      setPackingProgress(null)
    }
  }

  const cancelPacking = () => {
    packingControllerRef.current?.abort()
    setPackingProgress(null)
    setMessage(lang === 'zh' ? '已取消装柜计算' : 'Packing cancelled')
  }

  const addMaterial = (
    type: SecuringMaterialType,
  ): string => {
    const n = materials.length + 1

    const material: SecuringItem = {
      id: `${type}-${n}`,
      type,
      x: type === 'doorNet' ? Math.max(0, container.length - 40) : Math.max(0, Math.round(container.length / 2 - 500)),
      y: 0,
      z: 0,
      length:
        type === 'triangleWood'
          ? 150
          : type === 'lashingBelt'
            ? 3000
            : type === 'doorNet'
              ? 40
              : 1000,
      width:
        type === 'triangleWood'
          ? 150
          : type === 'lashingBelt'
            ? 4
            : type === 'doorNet'
              ? container.width
              : type === 'airBag'
                ? 400
                : 1000,
      height:
        type === 'triangleWood'
          ? 150
          : type === 'lashingBelt'
            ? 4
            : type === 'doorNet'
              ? container.height
              : 1800,
      rotation: 0,
    }

    setMaterials((items) => [...items, material])
    return material.id
  }

  const updateMaterialPath = (id: string, path: Array<{ x: number; y: number; z: number }>) => {
    setMaterials((items) => items.map((m) => m.id === id ? { ...m, path: path.map((p) => ({ ...p })) } : m))
  }

  const moveMaterial = (
    id: string,
    x: number,
    y: number,
  ) => {
    setMaterials((items) =>
      items.map((m) =>
        m.id === id
          ? {
              ...m,
              x,
              y,
            }
          : m,
      ),
    )
  }

  const deleteMaterial = (id:string) => {
    setMaterials(items => items.filter(m => m.id !== id))
    setSelectedId(null)
    setSelectedIds([])
  }

  const scaleMaterial = (id:string, factors:{x:number;y:number;z:number}) => {
    const clamp=(value:number)=>Math.max(.25,Math.min(4,value))
    const fx=clamp(factors.x),fy=clamp(factors.y),fz=clamp(factors.z)
    setMaterials(items=>items.map(m=>{
      if(m.id!==id)return m
      const length=Math.max(100,Math.round(m.length*fx/10)*10),width=Math.max(100,Math.round(m.width*fy/10)*10),height=Math.max(80,Math.round(m.height*fz/10)*10)
      // Scale around the TransformControls pivot (the material centre), not its lower corner.
      return {...m,x:Math.round((m.x+(m.length-length)/2)/10)*10,y:Math.round((m.y+(m.width-width)/2)/10)*10,z:Math.round((m.z+(m.height-height)/2)/10)*10,length,width,height}
    }))
  }

  const materialCounts = useMemo(
    () =>
      materials.reduce(
        (result, material) => ({
          ...result,
          [material.type]:
            (result[material.type] || 0) + 1,
        }),
        {} as Record<string, number>,
      ),
    [materials],
  )

  const triangleProjectionPoints=(m:SecuringItem,plane:'top'|'side'|'front')=>{
    const L=Math.max(1,m.length),W=Math.max(1,m.width),H=Math.max(1,m.height),a=m.rotation*Math.PI/180
    const cx=m.x+L/2,cy=m.y+W/2,cz=m.z+H/2
    const section:[number,number][]=[[-L/2,-H/2],[-L/2,H/2],[L/2,-H/2]]
    const points:Array<[number,number]>=[]
    for(const [x,z] of section)for(const y of [-W/2,W/2]){
      const rx=x*Math.cos(a)-y*Math.sin(a),ry=x*Math.sin(a)+y*Math.cos(a)
      const wx=cx+rx,wy=cy+ry,wz=cz+z
      points.push(plane==='top'?[wx,wy]:plane==='side'?[wx,wz]:[wy,wz])
    }
    points.sort((p,q)=>p[0]-q[0]||p[1]-q[1])
    const cross=(o:[number,number],p:[number,number],q:[number,number])=>(p[0]-o[0])*(q[1]-o[1])-(p[1]-o[1])*(q[0]-o[0])
    const lower:Array<[number,number]>=[]
    for(const p of points){while(lower.length>=2&&cross(lower[lower.length-2],lower[lower.length-1],p)<=0)lower.pop();lower.push(p)}
    const upper:Array<[number,number]>=[]
    for(let i=points.length-1;i>=0;i--){const p=points[i];while(upper.length>=2&&cross(upper[upper.length-2],upper[upper.length-1],p)<=0)upper.pop();upper.push(p)}
    return lower.slice(0,-1).concat(upper.slice(0,-1))
  }

  // Technical-plan rendering is deliberately richer than the live 3D strap.
  // All projected points still come from the same editable lashing path.
  const lashingProjection = (points: Array<[number, number]>) => {
    if (!points.length) return ''
    const coords = points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
    let stitchMarks = ''
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, y1] = points[i]
      const [x2, y2] = points[i + 1]
      const dx = x2 - x1, dy = y2 - y1
      const length = Math.hypot(dx, dy)
      if (length < 12) continue
      const nx = -dy / length, ny = dx / length
      const count = Math.min(90, Math.floor(length / 7))
      for (let j = 1; j < count; j++) {
        const t = j / count
        const x = x1 + dx * t, y = y1 + dy * t
        stitchMarks += `<line x1="${(x - nx * 2.4).toFixed(2)}" y1="${(y - ny * 2.4).toFixed(2)}" x2="${(x + nx * 2.4).toFixed(2)}" y2="${(y + ny * 2.4).toFixed(2)}" stroke="#7d3b20" stroke-width=".8" opacity=".82"/>`
      }
    }
    const outerEdge = `<polyline points="${coords}" fill="none" stroke="#58301f" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`
    const shadowEdge = `<polyline points="${coords}" fill="none" stroke="#a94e22" stroke-width="9.4" stroke-linecap="round" stroke-linejoin="round"/>`
    const webbing = `<polyline points="${coords}" fill="none" stroke="#e8792e" stroke-width="7.4" stroke-linecap="round" stroke-linejoin="round"/>`
    const edgeHighlight = `<polyline points="${coords}" fill="none" stroke="#ffc58e" stroke-width="1" stroke-dasharray="1 2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    const wovenTexture = `<polyline points="${coords}" fill="none" stroke="#b95626" stroke-width="2" stroke-dasharray=".7 2.7" stroke-linecap="butt" stroke-linejoin="round" opacity=".9"/>`
    const seams = `<g>${stitchMarks}</g>`
    const reinforced = points.slice(1, -1).map(([x, y], index) =>
      `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${index % 2 ? 90 : 0})"><rect x="-5.4" y="-4.4" width="10.8" height="8.8" rx="1.2" fill="#cf672b" stroke="#70391f" stroke-width="1"/><path d="M-3.8 -2.5 L3.8 -2.5 M-3.8 0 L3.8 0 M-3.8 2.5 L3.8 2.5" stroke="#f6b77d" stroke-width=".7"/></g>`
    ).join('')
    const makeHook = (point: [number, number], neighbor: [number, number], reverse: boolean) => {
      const angle = Math.atan2(neighbor[1] - point[1], neighbor[0] - point[0]) * 180 / Math.PI + (reverse ? 180 : 0)
      return `<g transform="translate(${point[0].toFixed(2)} ${point[1].toFixed(2)}) rotate(${angle.toFixed(1)})">
        <ellipse cx="0" cy="0" rx="5.5" ry="4.2" fill="#dfe5e8" stroke="#56616a" stroke-width="1.2"/>
        <ellipse cx="0" cy="0" rx="2.5" ry="1.8" fill="#fff" stroke="#7b8790" stroke-width=".8"/>
        <path d="M2 -1 C5 -5 10 -5 11 -1 C12 2 9 4 6 3 L4 2" fill="none" stroke="#68747c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M2 -1 C5 -5 10 -5 11 -1" fill="none" stroke="#e8edf0" stroke-width=".8" stroke-linecap="round"/>
        <circle cx="4" cy="2" r="1.1" fill="#a9b2b8" stroke="#56616a" stroke-width=".6"/>
      </g>`
    }
    const anchors = points.length > 1
      ? makeHook(points[0], points[1], false) + makeHook(points[points.length - 1], points[points.length - 2], true)
      : makeHook(points[0], [points[0][0] + 1, points[0][1]], false)
    // Detailed ratchet assembly placed on a straight strap segment, not at a crossing.
    const buckle = points.length >= 3 ? (() => {
      const a = points[1], b = points[2], t = .58
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI
      return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle.toFixed(1)})">
        <path d="M-11 -4 L-8 -7 L7 -7 L11 -3 L10 5 L-9 5 Z" fill="#64717a" stroke="#303a42" stroke-width="1.5" stroke-linejoin="round"/>
        <rect x="-7.5" y="-4.5" width="15" height="7.5" rx="1.1" fill="#b8c2c8" stroke="#4c5860" stroke-width=".9"/>
        <circle cx="-3.5" cy="-0.5" r="2.7" fill="#737f87" stroke="#35414a" stroke-width=".8"/>
        <circle cx="-3.5" cy="-0.5" r="1.1" fill="#dce2e5"/>
        <path d="M-7 -4 L-4 -6 L4 -6 L7 -4" fill="none" stroke="#eef2f4" stroke-width=".8"/>
        <path d="M1 -5 L4 -10 L9 -13 L11 -11 L7 -6" fill="#9da8af" stroke="#46525a" stroke-width="1.1" stroke-linejoin="round"/>
        <rect x="8" y="-14" width="7" height="3.3" rx="1" fill="#4e5961" stroke="#303a42" stroke-width=".7"/>
        <path d="M-8 6 L8 6" stroke="#f0f3f5" stroke-width=".8"/>
        <path d="M-6 7 L-3 9 L4 9 L7 7" fill="none" stroke="#69767e" stroke-width="1"/>
      </g>`
    })() : ''
    return outerEdge + shadowEdge + webbing + edgeHighlight + wovenTexture + seams + reinforced + anchors + buckle
  }

  const makeTopViewSvg=(W:number,H:number)=>{
    const ratio=container.length/container.width
    const boxH=Math.min(H-70,(W-80)/ratio),boxW=boxH*ratio,bx=(W-boxW)/2,by=50
    const rect=(x:number,y:number,w:number,h:number,c:string)=>`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${c}" fill-opacity=".82" stroke="#243b4b" stroke-width="1.2"/>`
    const poly=(pts:Array<[number,number]>,fill:string)=>`<polygon points="${pts.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join(' ')}" fill="${fill}" stroke="#243b4b" stroke-width="1.2"/>`
    let shapes=''
    for(const p of placed){
      const d=p.rotation%180===0?{l:p.length,w:p.width}:{l:p.width,w:p.length}
      const x=bx+p.x/container.length*boxW,y=by+p.y/container.width*boxH,w=d.l/container.length*boxW,h=d.w/container.width*boxH
      shapes+=rect(x,y,w,h,p.color)
      if(p.cargoType==='pallet'){
        // Deck slats make a pallet recognizable in the plan view without adding heavy SVG detail.
        for(const t of [.22,.5,.78]) shapes+=`<line x1="${x+2}" y1="${y+h*t}" x2="${x+w-2}" y2="${y+h*t}" stroke="#704b2d" stroke-width="1.4" opacity=".9"/>`
        shapes+=`<line x1="${x+2}" y1="${y+2}" x2="${x+w-2}" y2="${y+2}" stroke="#e1c49c" stroke-width="1"/>`
      }
    }
    for(const m of [...materials].sort((a,b)=>Number(a.type==='doorNet')-Number(b.type==='doorNet'))){
      const rotated=m.rotation%180!==0,footL=rotated?m.width:m.length,footW=rotated?m.length:m.width
      const mx=bx+(m.x+m.length/2-footL/2)/container.length*boxW,my=by+(m.y+m.width/2-footW/2)/container.width*boxH,mw=Math.max(2,footL/container.length*boxW),mh=Math.max(2,footW/container.width*boxH)
      if(m.type==='lashingBelt'&&m.path?.length){const clipId=`lash-top-${String(m.id).replace(/[^a-zA-Z0-9_-]/g,'')}`;shapes+=`<defs><clipPath id="${clipId}"><rect x="${bx+2}" y="${by+2}" width="${boxW-4}" height="${boxH-4}"/></clipPath></defs><g clip-path="url(#${clipId})">${lashingProjection(m.path.map(p=>[bx+p.x/container.length*boxW,by+p.y/container.width*boxH] as [number,number]))}</g>`}
      else if(m.type==='triangleWood'){const pts=triangleProjectionPoints(m,'top').map(([x,y])=>[bx+x/container.length*boxW,by+y/container.width*boxH] as [number,number]);shapes+=poly(pts,'#3979b8')}
      else if(m.type==='airBag')shapes+=`<rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="3" fill="#3fa36b"/>`
      else if(m.type==='lashingBelt'){const x=bx+(m.x+m.length/2)/container.length*boxW;shapes+=`<line x1="${x}" y1="${by}" x2="${x}" y2="${by+boxH}" stroke="#ed762b" stroke-width="7" stroke-linecap="butt"/>`}
      else if(m.type==='doorNet'){const x=bx+(m.x+m.length/2)/container.length*boxW;shapes+=`<line x1="${x}" y1="${by}" x2="${x}" y2="${by+boxH}" stroke="#4d5964" stroke-width="3" stroke-dasharray="5 3"/>`}
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#fff"/><text x="${W/2}" y="25" text-anchor="middle" font-size="17" font-weight="700" fill="#17354d">${container.name} · ${lang==='zh'?'俯视示意图':'TOP VIEW'}</text><rect x="${bx}" y="${by}" width="${boxW}" height="${boxH}" fill="#eef4f7" stroke="#17354d" stroke-width="5" stroke-linejoin="round"/>${shapes}</svg>`
  }

  const makeSideFrontSvg=(W:number,H:number)=>{
    const fit=(x:number,y:number,maxW:number,maxH:number,ratio:number)=>{const w=Math.min(maxW,maxH*ratio),h=w/ratio;return{x:x+(maxW-w)/2,y:y+(maxH-h)/2,w,h}}
    const gap=34,side=fit(25,48,W*.63-gap/2,H-80,container.length/container.height),front=fit(W*.63+gap/2,48,W*.37-25-gap/2,H-80,container.width/container.height)
    const rect=(x:number,y:number,w:number,h:number,c:string)=>`<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="${c}" fill-opacity=".82" stroke="#243b4b" stroke-width="1.1"/>`
    const poly=(pts:Array<[number,number]>,fill:string)=>`<polygon points="${pts.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join(' ')}" fill="${fill}" stroke="#243b4b" stroke-width="1.2"/>`
    let left='',frontShapes=''
    for(const p of placed){
      const d=p.rotation%180===0?{l:p.length,w:p.width}:{l:p.width,w:p.length}
      const sx=side.x+p.x/container.length*side.w,sy=side.y+(1-(p.z+p.height)/container.height)*side.h,sw=d.l/container.length*side.w,sh=p.height/container.height*side.h
      const fx=front.x+p.y/container.width*front.w,fy=front.y+(1-(p.z+p.height)/container.height)*front.h,fw=d.w/container.width*front.w,fh=p.height/container.height*front.h
      left+=rect(sx,sy,sw,sh,p.color)
      frontShapes+=rect(fx,fy,fw,fh,p.color)
      if(p.cargoType==='pallet'){
        const deckH=Math.max(3,p.height*.08/container.height*side.h)
        const baseY=side.y+(1-p.z/container.height)*side.h-deckH
        left+=`<rect x="${sx}" y="${baseY}" width="${sw}" height="${deckH}" fill="#9a7049" stroke="#704b2d" stroke-width=".8"/>`
        for(const t of [.2,.5,.8]){
          const px=sx+sw*t,footW=Math.max(2,sw*.09),footH=Math.max(2,deckH*.62)
          left+=`<rect x="${px-footW/2}" y="${baseY+deckH-footH}" width="${footW}" height="${footH}" fill="#76502f" stroke="#553a24" stroke-width=".5"/>`
        }
        const frontDeckH=Math.max(3,p.height*.08/container.height*front.h)
        const frontBaseY=front.y+(1-p.z/container.height)*front.h-frontDeckH
        frontShapes+=`<rect x="${fx}" y="${frontBaseY}" width="${fw}" height="${frontDeckH}" fill="#9a7049" stroke="#704b2d" stroke-width=".8"/>`
        for(const t of [.2,.5,.8]){
          const px=fx+fw*t,footW=Math.max(2,fw*.13),footH=Math.max(2,frontDeckH*.72)
          frontShapes+=`<rect x="${px-footW/2}" y="${frontBaseY+frontDeckH-footH}" width="${footW}" height="${footH}" fill="#76502f" stroke="#553a24" stroke-width=".5"/>`
        }
      }
    }
    for(const m of [...materials].sort((a,b)=>Number(a.type==='doorNet')-Number(b.type==='doorNet'))){
      const rotated=m.rotation%180!==0,footL=rotated?m.width:m.length,footW=rotated?m.length:m.width
      const sx=side.x+(m.x+m.length/2)/container.length*side.w,sy=side.y+(1-(m.z+m.height)/container.height)*side.h,sh=Math.max(2,m.height/container.height*side.h),fx=front.x+(m.y+m.width/2-footW/2)/container.width*front.w,fy=side.y+(1-(m.z+m.height)/container.height)*side.h,fw=Math.max(2,footW/container.width*front.w)
      if(m.type==='lashingBelt'&&m.path?.length){const sidePts=m.path.map(p=>[side.x+p.x/container.length*side.w,side.y+(1-p.z/container.height)*side.h] as [number,number]);const frontPts=m.path.map(p=>[front.x+p.y/container.width*front.w,front.y+(1-p.z/container.height)*front.h] as [number,number]);const sid=`lash-side-${String(m.id).replace(/[^a-zA-Z0-9_-]/g,'')}`,fid=`lash-front-${String(m.id).replace(/[^a-zA-Z0-9_-]/g,'')}`;left+=`<defs><clipPath id="${sid}"><rect x="${side.x+2}" y="${side.y+2}" width="${side.w-4}" height="${side.h-4}"/></clipPath></defs><g clip-path="url(#${sid})">${lashingProjection(sidePts)}</g>`;frontShapes+=`<defs><clipPath id="${fid}"><rect x="${front.x+2}" y="${front.y+2}" width="${front.w-4}" height="${front.h-4}"/></clipPath></defs><g clip-path="url(#${fid})">${lashingProjection(frontPts)}</g>`}
      else if(m.type==='triangleWood'){
        const sidePts=triangleProjectionPoints(m,'side').map(([x,z])=>[side.x+x/container.length*side.w,side.y+(1-z/container.height)*side.h] as [number,number])
        const frontPts=triangleProjectionPoints(m,'front').map(([y,z])=>[front.x+y/container.width*front.w,front.y+(1-z/container.height)*front.h] as [number,number])
        left+=poly(sidePts,'#3979b8');frontShapes+=poly(frontPts,'#3979b8')
      }else if(m.type==='airBag'){const airX=side.x+(m.x+m.length/2-footL/2)/container.length*side.w,airW=Math.max(2,footL/container.length*side.w),airY=side.y+(1-(m.z+m.height)/container.height)*side.h,airH=Math.max(2,m.height/container.height*side.h),frontAirY=front.y+(1-(m.z+m.height)/container.height)*front.h,frontAirH=Math.max(2,m.height/container.height*front.h);left+=`<rect x="${airX}" y="${airY}" width="${airW}" height="${airH}" rx="4" fill="#3fa36b"/>`;frontShapes+=`<rect x="${fx}" y="${frontAirY}" width="${fw}" height="${frontAirH}" rx="4" fill="#3fa36b"/>`}
      else if(m.type==='lashingBelt'){
        left+=`<line x1="${sx}" y1="${side.y+side.h}" x2="${sx}" y2="${side.y}" stroke="#d5a23c" stroke-width="7" stroke-linecap="round"/>`
        const x1=front.x, y1=front.y, x2=front.x+front.w, y2=front.y+front.h
        frontShapes+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ed762b" stroke-width="6" stroke-linejoin="miter"/><line x1="${x1}" y1="${y2}" x2="${x2}" y2="${y1}" stroke="#d5a23c" stroke-width="6"/><line x1="${x1}" y1="${y2}" x2="${x2}" y2="${y2}" stroke="#d5a23c" stroke-width="6"/>`
      }else if(m.type==='doorNet'){
        left+=`<line x1="${sx}" y1="${side.y}" x2="${sx}" y2="${side.y+side.h}" stroke="#4d5964" stroke-width="2.5" stroke-dasharray="5 3"/>`
        const clipId=`door-net-${String(m.id).replace(/[^a-zA-Z0-9_-]/g,'')}`;let netLines=''
        for(let k=-front.h;k<=front.w;k+=Math.max(10,front.w/12)){netLines+=`<line x1="${front.x+k}" y1="${front.y}" x2="${front.x+k+front.h}" y2="${front.y+front.h}" stroke="#4d5964" stroke-width="1.6"/><line x1="${front.x+k}" y1="${front.y+front.h}" x2="${front.x+k+front.h}" y2="${front.y}" stroke="#4d5964" stroke-width="1.6"/>`}
        frontShapes+=`<defs><clipPath id="${clipId}"><rect x="${front.x}" y="${front.y}" width="${front.w}" height="${front.h}"/></clipPath></defs><g clip-path="url(#${clipId})">${netLines}</g><rect x="${front.x}" y="${front.y}" width="${front.w}" height="${front.h}" fill="none" stroke="#4d5964" stroke-width="2.5"/>`
      }else{left+=`<rect x="${sx}" y="${sy}" width="2" height="${sh}" fill="none" stroke="#737b82" stroke-width="2" stroke-dasharray="6 5"/>`;frontShapes+=`<rect x="${fx}" y="${fy}" width="${fw}" height="${sh}" fill="none" stroke="#737b82" stroke-width="2" stroke-dasharray="6 5"/>`}
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#fff"/><text x="${side.x+side.w/2}" y="30" text-anchor="middle" font-size="15" font-weight="700" fill="#17354d">${lang==='zh'?'侧视示意图':'SIDE VIEW'}</text><text x="${front.x+front.w/2}" y="30" text-anchor="middle" font-size="15" font-weight="700" fill="#17354d">${lang==='zh'?'正视示意图':'FRONT VIEW'}</text><rect x="${side.x}" y="${side.y}" width="${side.w}" height="${side.h}" fill="#eef4f7" stroke="#17354d" stroke-width="5" stroke-linejoin="round"/>${left}<rect x="${front.x}" y="${front.y}" width="${front.w}" height="${front.h}" fill="#eef4f7" stroke="#17354d" stroke-width="5" stroke-linejoin="round"/>${frontShapes}</svg>`
  }

  const svgToPng=async(svg:string,W:number,H:number)=>{
    const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}))
    try{const img=await new Promise<HTMLImageElement>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url});const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');ctx.drawImage(img,0,0,W,H);const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/png'));if(!blob)throw new Error('PNG export failed');return new Uint8Array(await blob.arrayBuffer())}finally{URL.revokeObjectURL(url)}
  }

  const exportThree=async()=>{
    const top=await svgToPng(makeTopViewSvg(1000,420),1000,420),sf=await svgToPng(makeSideFrontSvg(1000,430),1000,430)
    const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=950;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas unavailable');ctx.fillStyle='#fff';ctx.fillRect(0,0,1600,950)
    const a1=await createImageBitmap(new Blob([top],{type:'image/png'})),a2=await createImageBitmap(new Blob([sf],{type:'image/png'}));
    const fit=(bmp:ImageBitmap,x:number,y:number,w:number,h:number)=>{const r=Math.min(w/bmp.width,h/bmp.height);const dw=bmp.width*r,dh=bmp.height*r;ctx.drawImage(bmp,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}
    fit(a1,40,30,1520,420);fit(a2,40,480,1520,440);a1.close();a2.close()
    const blob=await new Promise<Blob|null>(r=>canvas.toBlob(r,'image/png'));if(!blob)throw new Error('PNG export failed');const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=`${container.name}-three-views.png`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)
  }

  const setCellText=(cell:Element,text:string)=>{
    const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';const texts=Array.from(cell.getElementsByTagNameNS(ns,'t'));if(texts.length){texts[0].textContent=text;for(let i=1;i<texts.length;i++)texts[i].textContent=''}
  }

  const exportPlan=async()=>{
    try{
      const response=await fetch('/装箱方案模板.docx');if(!response.ok)throw new Error('Template not found');const template=await response.arrayBuffer();const templateBytes=new Uint8Array(template);const xmlBytes=await extractZipEntry(templateBytes,'word/document.xml');const xmlText=new TextDecoder().decode(xmlBytes)
      const parser=new DOMParser();const doc=parser.parseFromString(xmlText,'application/xml');const w='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
// Remove the obsolete Wuhan Station notice while preserving other template content.
      for(const paragraph of Array.from(doc.getElementsByTagNameNS(w,'p'))){const text=Array.from(paragraph.getElementsByTagNameNS(w,'t')).map(node=>node.textContent||'').join('');if(text.includes('2025.2.19武汉中心站最新要求'))paragraph.parentElement?.removeChild(paragraph)}
      const tables=Array.from(doc.getElementsByTagNameNS(w,'tbl'));const cargoTable=tables[0],infoTable=tables[1];if(!cargoTable||!infoTable)throw new Error('Template tables not found');for(const table of tables){let borders=table.getElementsByTagNameNS(w,'tblBorders')[0];if(!borders){borders=doc.createElementNS(w,'w:tblBorders');const pr=table.getElementsByTagNameNS(w,'tblPr')[0]||table.insertBefore(doc.createElementNS(w,'w:tblPr'),table.firstChild);pr.appendChild(borders)}for(const edge of ['top','left','bottom','right','insideH','insideV']){let el=borders.getElementsByTagNameNS(w,edge)[0];if(!el){el=doc.createElementNS(w,'w:'+edge);borders.appendChild(el)}el.setAttributeNS(w,'w:val','single');el.setAttributeNS(w,'w:sz','8');el.setAttributeNS(w,'w:space','0');el.setAttributeNS(w,'w:color','555555')}}
      const rows=Array.from(cargoTable.getElementsByTagNameNS(w,'tr'));const containerCells=Array.from(rows[0].getElementsByTagNameNS(w,'tc'));if(containerCells[1])setCellText(containerCells[1],container.id==='CUSTOM'?'自定义集装箱':`${container.id}标准集装箱`);if(containerCells[3])setCellText(containerCells[3],lang==='zh'?'均匀布满箱底':'Uniformly fill the container floor')
      const loadedById=new Map<string,PlacedCargo[]>();for(const p of placed){const a=loadedById.get(p.cargoId)||[];a.push(p);loadedById.set(p.cargoId,a)};const loaded=cargo.filter(c=>(loadedById.get(c.id)?.length||0)>0);const totalWeight=placed.reduce((sum,p)=>sum+p.weight,0);const cargoLines=loaded.map(c=>`${c.name} × ${(loadedById.get(c.id)||[]).length}`).join('；');const dimsLines=loaded.map(c=>{const p=(loadedById.get(c.id)||[])[0];const d=p.rotation%180===0?{l:p.length,w:p.width}:{l:p.width,w:p.length};return `${d.l}×${d.w}×${p.height}`}).join('；');const typeLines=loaded.map(c=>c.type==='pallet'?tr.pallet:c.type==='woodCrate'?tr.crate:tr.carton).join('；');const first=Array.from(rows[2]?.getElementsByTagNameNS(w,'tc')||[]);for(const r0 of rows.slice(3)){for(const cell of Array.from(r0.getElementsByTagNameNS(w,'tc')))setCellText(cell,'')};if(first.length>=7){setCellText(first[1],cargoLines||'-');setCellText(first[2],String(placed.length));setCellText(first[3],loaded.map(c=>(c.weight||0).toFixed(1)).join('；')||'-');setCellText(first[4],totalWeight.toFixed(1));setCellText(first[5],dimsLines||'-');setCellText(first[6],typeLines||'-')}
      const infoRows=Array.from(infoTable.getElementsByTagNameNS(w,'tr'));if(infoRows[2]){const c=Array.from(infoRows[2].getElementsByTagNameNS(w,'tc'));if(c[1])setCellText(c[1],lang==='zh'?`根据货物尺寸，重量，将货物沿集装箱自箱后壁端依次并排向箱门方向均匀装载，满箱${loadedPlaced.length}件货物。紧凑均匀装载`:`Load cargo evenly in parallel rows from the rear wall toward the doors according to cargo dimensions and weight; ${placed.length} units loaded. Compact and even loading.`)}if(infoRows[3]){const c=Array.from(infoRows[3].getElementsByTagNameNS(w,'tc'));if(c[1])setCellText(c[1],lang==='zh'?`1、箱内货物紧密码靠，装载均匀、稳定、对称、配载合理。\n2、箱内货物总重心落在集装箱纵横中心线交叉点上（箱底板中央）。\n3、货物装箱后不影响箱门关闭。`:`1. Cargo must be tightly packed, evenly, stably, symmetrically and reasonably distributed.\n2. The total cargo center of gravity must lie at the intersection of the container's longitudinal and transverse centerlines (center of the floor).\n3. Cargo must not prevent the container doors from closing.`)}if(infoRows[4]){const c=Array.from(infoRows[4].getElementsByTagNameNS(w,'tc'));if(c[1])setCellText(c[1],lang==='zh'?'按当前装载结果配置三角木、紧固带、气袋及其他需要的加固材料，防止运输过程中位移。':'Place securing materials at gaps and required positions to prevent movement.')}if(infoRows[5]){const c=Array.from(infoRows[5].getElementsByTagNameNS(w,'tc'));const materialText=Object.entries(materialCounts).map(([k,v])=>`${materialNames[k as SecuringMaterialType][lang]} × ${v}`).join('、')|| (lang==='zh'?'暂无加固材料':'No securing materials');if(c[1])setCellText(c[1],materialText)}
      const updatedXml=new XMLSerializer().serializeToString(doc);const top=await svgToPng(makeTopViewSvg(1000,420),1000,420);const sf=await svgToPng(makeSideFrontSvg(1000,430),1000,430);const output=await createDocxWithPlanImages(template,updatedXml,top,sf);const blob=new Blob([output],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=`${container.name}-装箱方案.docx`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);setMessage(lang==='zh'?'已按 Word 模板导出装箱方案':'Loading plan exported from Word template')
    }catch(error){console.error(error);setMessage(lang==='zh'?'装箱方案模板导出失败，请检查模板文件':'Loading plan template export failed')}
  }

  if (showAcknowledgements) {
    return <OpenSourceAcknowledgements lang={lang} onBack={() => setShowAcknowledgements(false)} />
  }

  setCurrentAppTheme(theme)

  return (
    <div className={`app theme-portal theme-${theme} ${securingMode ? 'securing-mode' : ''}`}>
      <header className="topbar">
        <div className="hero-title">
          <img src="/logo.png" alt="Rail LoadForge logo" width="44" height="44" style={{ width: 44, height: 44, objectFit: 'contain', flexShrink: 0 }} />
          <div className="hero-orbit" aria-hidden="true" />
          <div className="hero-rule" aria-hidden="true" />
          <div className="aperture-brand-copy">
            <div className="aperture-system-line"><span className="aperture-live-dot" /> APERTURE LAB / LOAD SYSTEM <span className="aperture-unit-code">LF—01</span></div>
            <h1>{tr.title} <span className="beta-badge">Beta</span></h1>
          </div>
        </div>

        <div className="top-actions">
          <div className="aperture-top-divider" aria-hidden="true" />
          <label>
            {tr.lang}

            <select
              value={lang}
              onChange={(e) =>
                setLang(
                  e.target.value as Lang,
                )
              }
            >
              <option value="zh">
                中文
              </option>

              <option value="en">
                English
              </option>
            </select>
          </label>

          <button
            type="button"
            className="theme-switch"
            aria-label={lang === 'zh' ? '切换界面主题' : 'Switch interface theme'}
            title={lang === 'zh' ? '切换深色 / 浅色主题' : 'Switch dark / light theme'}
            onClick={() => {
              const nextTheme = theme === 'dark' ? 'light' : 'dark'
              setTheme(nextTheme)
              window.localStorage.setItem('rail-loadforge-theme', nextTheme)
            }}
          >
            <span aria-hidden="true">{theme === 'dark' ? '☼' : '◐'}</span>
            {theme === 'dark'
              ? (lang === 'zh' ? '浅色' : 'Light')
              : (lang === 'zh' ? '深色' : 'Dark')}
          </button>

          <label>
            {lang === 'zh'
              ? '集装箱'
              : 'Container'}

            <select
              value={containerId}
              onChange={(e) => {
                const id =
                  e.target.value

                setContainerId(id)

                const nextContainer =
                  id === 'CUSTOM'
                    ? makeCustom(
                        base,
                        custom.length,
                        custom.width,
                        custom.height,
                      )
                    : containerTemplates.find(
                        (x) => x.id === id,
                      )!

                void runPacking(nextContainer)
              }}
            >
              {containerTemplates.map(
                (c) => (
                  <option
                    key={c.id}
                    value={c.id}
                  >
                    {c.name}
                  </option>
                ),
              )}

              <option value="CUSTOM">
                {tr.custom}
              </option>
            </select>
          </label>

          <button onClick={exportPlan}>{tr.exportPlan}</button>
          <button onClick={exportThree}>{tr.export}</button>
        </div>
      </header>

      {containerId === 'CUSTOM' && (
        <div className="custom-bar">
          <b>{tr.custom}</b>

          <label>
            L
            <input
              type="number"
              value={custom.length}
              onChange={(e) =>
                setCustom({
                  ...custom,
                  length: Math.max(
                    1,
                    Number(
                      e.target.value,
                    ),
                  ),
                })
              }
            />
            mm
          </label>

          <label>
            W
            <input
              type="number"
              value={custom.width}
              onChange={(e) =>
                setCustom({
                  ...custom,
                  width: Math.max(
                    1,
                    Number(
                      e.target.value,
                    ),
                  ),
                })
              }
            />
            mm
          </label>

          <label>
            H
            <input
              type="number"
              value={custom.height}
              onChange={(e) =>
                setCustom({
                  ...custom,
                  height: Math.max(
                    1,
                    Number(
                      e.target.value,
                    ),
                  ),
                })
              }
            />
            mm
          </label>

          <button
            onClick={() => void runPacking(container)}
          >
            {tr.customApply}
          </button>
        </div>
      )}

      {showCargoCatalog && <CargoCatalogModal lang={lang} onClose={() => setShowCargoCatalog(false)} onSelect={addPresetCargo} />}

      <main className="workspace aperture-workspace">
        <aside className="sidebar aperture-panel aperture-cargo-panel">
          <div className="aperture-panel-index"><span>01</span><i /> {lang === 'zh' ? '对象管理' : 'OBJECT MANAGEMENT'}</div>
          <div className="sidebar-head">
            <div>
              <h2>{tr.cargo}</h2>

              <span>
                {cargo.length} {tr.items}
              </span>
            </div>


          </div>

          <div className="tool-row">
            <button disabled={packingProgress !== null} onClick={() => void runPacking(container)}>
              {tr.auto}
            </button>

            <button
              onClick={() =>
                { setPlaced((items) => items.filter((p) => p.locked)); setOverflowItems([]) }
              }
            >
              {tr.clear}
            </button>
          </div>

          <div className="tool-row cargo-secondary-actions">
            <button type="button" onClick={() => setShowCargoCatalog(true)}>
              {lang === 'zh' ? '更多预设货物' : 'More preset cargo'}
            </button>
            <button type="button" onClick={add}>
              + {tr.add}
            </button>
          </div>

          <div className="cargo-list">
            {cargo.map((c) => {
              const volume = cbm(
                c.length,
                c.width,
                c.height,
                c.quantity,
              )

              return (
                <div
                  key={c.id}
                  className={`cargo-card ${
                    selectedCargo?.id === c.id
                      ? 'active'
                      : ''
                  }`}
                >
                  <div className="cargo-title">
                    <span
                      className="dot"
                      style={{
                        background:
                          c.color,
                      }}
                    />

                    <label className="name-field">
                      <span>
                        {tr.name}
                      </span>

                      <input
                        aria-label={tr.name}
                        value={c.name}
                        onChange={(e) =>
                          update(
                            c.id,
                            'name',
                            e.target.value,
                          )
                        }
                      />
                    </label>

                    <input
                      className="color-picker"
                      type="color"
                      value={c.color}
                      title={tr.color}
                      onChange={(e) =>
                        update(
                          c.id,
                          'color',
                          e.target.value,
                        )
                      }
                    />

                    <button
                      className="delete"
                      onClick={() =>
                        remove(c.id)
                      }
                    >
                      ×
                    </button>
                  </div>

                  {!c.isCatalogPreset && <div className="type-toggle">
                    <span>{tr.type}</span>

                    <label
                      className={
                        c.type ===
                        'carton'
                          ? 'selected'
                          : ''
                      }
                    >
                      <input
                        type="radio"
                        name={`type-${c.id}`}
                        checked={
                          c.type ===
                          'carton'
                        }
                        onChange={() =>
                          changeType(
                            c.id,
                            'carton',
                          )
                        }
                      />

                      {tr.carton}
                    </label>

                    <label
                      className={
                        c.type ===
                        'pallet'
                          ? 'selected'
                          : ''
                      }
                    >
                      <input
                        type="radio"
                        name={`type-${c.id}`}
                        checked={
                          c.type ===
                          'pallet'
                        }
                        onChange={() =>
                          changeType(
                            c.id,
                            'pallet',
                          )
                        }
                      />

                      {tr.pallet}
                    </label>

                    <label
                      className={
                        c.type ===
                        'woodCrate'
                          ? 'selected'
                          : ''
                      }
                    >
                      <input
                        type="radio"
                        name={`type-${c.id}`}
                        checked={
                          c.type ===
                          'woodCrate'
                        }
                        onChange={() =>
                          changeType(
                            c.id,
                            'woodCrate',
                          )
                        }
                      />

                      {tr.crate}
                    </label>
                    {['drum','pipe','ibc','vehicle','machinery'].includes(c.type) && <span className="special-type-tag">{({drum:'油桶',pipe:'钢管',ibc:'IBC 吨桶',vehicle:'汽车',machinery:'机械设备'} as Record<string,string>)[c.type]}</span>}

                  </div>}

                  <div className="fields">
                    <label>
                      {tr.quantity} <small className="field-unit">(件)</small>

                      <input
                        className={inputInvalid(c,'quantity')?'input-limit-error':''}
                        type="text"
                        inputMode="decimal"
                        min="1"
                        value={rawNumericInputs[c.id + ':quantity'] ?? c.quantity}
                        onChange={(e) =>
                          updateNumber(
                            c.id,
                            'quantity',
                            e.target.value,
                          )
                        }
                      />
                    </label>

                    <label>
                      {tr.unitWeight} <small className="field-unit">(KG)</small>

                      <input
                        className={inputInvalid(c,'weight')?'input-limit-error':''}
                        type="text"
                        inputMode="decimal"
                        min="0"
                        value={rawNumericInputs[c.id + ':weight'] ?? c.weight}
                        onChange={(e) =>
                          updateNumber(
                            c.id,
                            'weight',
                            e.target.value,
                          )
                        }
                      />
                    </label>
                  </div>

                  <div className="fields">
                    <label>
                      {tr.length} <small className="field-unit">(mm)</small>

                      <input
                        className={inputInvalid(c,'length')?'input-limit-error':''}
                        type="text"
                        inputMode="decimal"
                        min="1"
                        value={rawNumericInputs[c.id + ':length'] ?? c.length}
                        onChange={(e) =>
                          updateNumber(
                            c.id,
                            'length',
                            e.target.value,
                          )
                        }
                      />
                    </label>

                    <label>
                      {tr.width} <small className="field-unit">(mm)</small>

                      <input
                        className={inputInvalid(c,'width')?'input-limit-error':''}
                        type="text"
                        inputMode="decimal"
                        min="1"
                        value={rawNumericInputs[c.id + ':width'] ?? c.width}
                        onChange={(e) =>
                          updateNumber(
                            c.id,
                            'width',
                            e.target.value,
                          )
                        }
                      />
                    </label>

                    <label>
                      {tr.height} <small className="field-unit">(mm)</small>

                      <input
                        className={inputInvalid(c,'height')?'input-limit-error':''}
                        type="text"
                        inputMode="decimal"
                        min="1"
                        value={rawNumericInputs[c.id + ':height'] ?? c.height}
                        onChange={(e) =>
                          updateNumber(
                            c.id,
                            'height',
                            e.target.value,
                          )
                        }
                      />
                    </label>
                  </div>

                  <div className="checks">
                    <label>
                      <input
                        type="checkbox"
                        checked={
                          c.stackable
                        }
                        onChange={(e) =>
                          update(
                            c.id,
                            'stackable',
                            e.target.checked,
                          )
                        }
                      />

                      {tr.stack}
                    </label>

                    <label>
                      <input type="checkbox" checked={c.loadBearing} onChange={e=>update(c.id,'loadBearing',e.target.checked)} />
                      {tr.loadBearing}
                    </label>

                    <label>
                      <input
                        type="checkbox"
                        checked={
                          c.rotatable
                        }
                        onChange={(e) =>
                          update(
                            c.id,
                            'rotatable',
                            e.target.checked,
                          )
                        }
                      />

                      {tr.rotate}
                    </label>

                    <label>
                      <input
                        type="checkbox"
                        checked={
                          c.showName
                        }
                        onChange={(e) =>
                          update(
                            c.id,
                            'showName',
                            e.target.checked,
                          )
                        }
                      />

                      {tr.showName}
                    </label>

                    <label>
                      <input
                        type="checkbox"
                        checked={
                          !!c.locked
                        }
                        onChange={(e) =>
                          update(
                            c.id,
                            'locked',
                            e.target.checked,
                          )
                        }
                      />

                      {tr.lock}
                    </label>
                  </div>

                  <div className="fields stack-limit-fields">
                    <label>
                      {lang === 'zh' ? '最大堆叠层数' : 'Max Stack Layers'}
                      <input type="number" min="0" value={c.maxStackLayers || 0} onChange={(e) => update(c.id, 'maxStackLayers', Math.max(0, Math.floor(Number(e.target.value) || 0)))} />
                      <small>{lang === 'zh' ? '0 = 不限制，按集装箱实际内高' : '0 = unlimited; use actual internal height'}</small>
                    </label>
                    <label>
                      {lang === 'zh' ? '最大顶部承重 (kg)' : 'Max Top Load (kg)'}
                      <input type="number" min="0" disabled={!c.loadBearing} value={c.maxLoadOnTop || 0} onChange={(e) => update(c.id, 'maxLoadOnTop', Math.max(0, Number(e.target.value) || 0))} />
                      <small>{c.loadBearing ? (lang === 'zh' ? '仅对其他类型货物生效；0 = 不限制' : 'Applies to other cargo types; 0 = unlimited') : (lang === 'zh' ? '需勾选“可承重”后生效' : 'Enable Load-bearing to use this limit')}</small>
                    </label>
                  </div>

                  <div
                    className={`cargo-volume ${
                      volume >
                      MAX_CARGO_VOLUME_CBM
                        ? 'over'
                        : ''
                    }`}
                  >
                    {tr.volume}:{' '}
                    {volume.toFixed(2)} CBM
                  </div>

                  {(volume > MAX_CARGO_VOLUME_CBM || c.quantity > limitsFor(c).maxQuantity) && (
                    <div className="volume-error">
                      {c.quantity > limitsFor(c).maxQuantity ? (lang==='zh'?`件数超过 ${limitsFor(c).maxQuantity} 件限制`:`Quantity exceeds ${limitsFor(c).maxQuantity}`) : tr.volumeLimit}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </aside>

        <section className="viewer aperture-stage">
          <div className="aperture-stage-cap"><span>{lang === 'zh' ? '测试舱 / 实时装载模拟' : 'TEST CHAMBER / LIVE LOAD SIMULATION'}</span><span className="aperture-stage-code">CHAMBER 01 <i /> ONLINE</span></div>
          <div className="viewer-head">
            <div>
              <h2>
                {lang === 'zh'
                  ? '3D 装载视图'
                  : '3D Load View'}
              </h2>

              <span>
                {tr.dragHint}
              </span>
            </div>

            <div className="viewer-status">
              <div className="view-badge">
                {placed.length}/{totals.q} {tr.placed}
              </div>
              <div className="payload-badge">
                <span>{tr.payload}</span>
                <strong>{container.maxPayload.toLocaleString()} kg</strong>
              </div>
            </div>
          </div>

          <div className="view-toolbar">
            <div className="toolbar-group"><b>{tr.view}</b>
              {([['iso',tr.iso],['top',tr.top],['front',tr.front],['left',tr.left],['right',tr.right]] as [View,string][]).map(([value,label])=><button key={value} className={view===value?'active':''} onClick={()=>setView(value)}>{label}</button>)}
              <button className={securingMode?'active':''} onClick={()=>setSecuringMode(v=>!v)}>{tr.securingMode}</button>
              <label className="dimension-toggle"><input type="checkbox" checked={showDimensions} onChange={e=>setShowDimensions(e.target.checked)}/>{lang==='zh'?'容器尺寸标注':'Container Dimensions'}</label>
            </div>
            <div className="toolbar-group"><b>{lang==='zh'?'模式':'MODE'}</b>
              <button
                type="button"
                className={batchMode ? 'active' : ''}
                aria-pressed={batchMode}
                onClick={() => {
                  const next = !batchMode
                  setBatchMode(next)
                  if (next && batchCargoId) selectCargoBatch(batchCargoId)
                  if (!next) {
                    setSelectedIds([])
                    setSelectedId(null)
                    setFreePlacement(false)
                    setSelectionMode('single')
                  }
                }}
              >{lang === 'zh' ? (batchMode ? '整批移动：开启' : '整批移动：关闭') : (batchMode ? 'Batch move: ON' : 'Batch move: OFF')}</button>
              <label className="batch-select-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span>{lang === 'zh' ? '选择 SKU' : 'Select SKU'}</span>
                <select
                  aria-label={lang === 'zh' ? '选择需要整体移动的货物 SKU' : 'Select cargo SKU to move as a batch'}
                  value={batchCargoId}
                  onChange={(event) => {
                    const id = event.target.value
                    setBatchCargoId(id)
                    if (id) {
                      setBatchMode(true)
                      selectCargoBatch(id)
                    } else if (batchMode) {
                      setSelectedIds([])
                      setSelectedId(null)
                    }
                  }}
                  style={{ maxWidth: 190, minWidth: 120 }}
                >
                  <option value="">{lang === 'zh' ? '选择货物名称…' : 'Select cargo…'}</option>
                  {cargo.filter((item) => placed.some((unit) => unit.cargoId === item.id)).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} · {placed.filter((unit) => unit.cargoId === item.id).length}
                    </option>
                  ))}
                </select>
              </label>
              <button className={freePlacement?'active':''} onClick={()=>setFreePlacement(v=>!v)}>{tr.freePlacement}</button>
            </div>
          </div>

          <div className="canvas-wrap">
            {packingProgress !== null && (
              <div className="packing-overlay">
                <div className="packing-panel">
                  <div className="packing-kicker">{lang === 'zh' ? '装载计算中' : 'PACKING IN PROGRESS'}</div>
                  <strong>{packingProgress}%</strong>
                  <div className="packing-track"><i style={{ width: `${packingProgress}%` }} /></div>
                  <span>{lang === 'zh' ? '正在生成并优化装柜方案，请稍候…' : 'Generating and optimizing the loading plan…'}</span>
                  <button className="packing-cancel" onClick={cancelPacking}>{lang === 'zh' ? '取消计算' : 'Cancel'}</button>
                </div>
              </div>
            )}
            <ContainerScene
              container={container}
              items={placed}
              materials={materials}
              selectedId={selectedId}
              selectedIds={selectedIds}
              selectionMode={selectionMode}
              batchMode={batchMode}
              onSelectBatch={selectCargoBatch}
              onSelect={selectOne}
              onSelectMany={selectMany}
              onMove={move}
              onMoveMany={moveMany}
              onRotate={rotateCargo}
              onMaterialMove={
                moveMaterial
              }
              onRotateMaterial={(id, rotation) =>
                setMaterials((items) =>
                  items.map((m) =>
                    m.id === id
                      ? { ...m, rotation: ((Math.round(rotation / 90) * 90) % 360 + 360) % 360 }
                      : m,
                  ),
                )
              }
              view={view}
              dragging={dragging}
              onDragState={
                setDragging
              }
              onView={setView}
              cargo={cargo}
              lang={lang}
              freePlacement={
                freePlacement
              }
              overflowCount={overflowCount}
              overflowItems={overflowItems}
              securingMode={securingMode}
              showDimensions={showDimensions}
              airBagStretch={airBagStretch}
              onAddMaterial={addMaterial}
              onUpdateMaterialPath={updateMaterialPath}
              onMaterialScale={scaleMaterial}
              onDeleteMaterial={deleteMaterial}
            />
            {placementWarnings.length > 0 && (
              <div className="placement-warning" role="alert">
                {placementWarnings.join(' · ')}
              </div>
            )}
            <div className="cg-hud" aria-label={lang === 'zh' ? '装载重心摘要' : 'Loading center of gravity'}>
              <svg className="cg-hud-map" viewBox="0 0 96 58" role="img" aria-label={lang === 'zh' ? '重心相对集装箱中心的偏移' : 'Cargo center relative to container center'}>
                <rect x="9" y="5" width="78" height="48" rx="2" />
                <line className="cg-hud-door" x1="87" y1="5" x2="95" y2="0" />
                <line className="cg-hud-door" x1="87" y1="53" x2="95" y2="58" />
                <line x1="48" y1="5" x2="48" y2="53" />
                <line x1="9" y1="29" x2="87" y2="29" />
                <line className="cg-hud-vector" x1="48" y1="29"
                  x2={Math.max(13, Math.min(83, 48 + ((analysis.cg.y - container.width / 2) / Math.max(1, container.width)) * 68))}
                  y2={Math.max(9, Math.min(49, 29 - ((analysis.cg.x - container.length / 2) / Math.max(1, container.length)) * 38))} />
                <circle className="cg-hud-dot" cx={Math.max(13, Math.min(83, 48 + ((analysis.cg.y - container.width / 2) / Math.max(1, container.width)) * 68))}
                  cy={Math.max(9, Math.min(49, 29 - ((analysis.cg.x - container.length / 2) / Math.max(1, container.length)) * 38))} r="3.5" />
              </svg>
              <div className="cg-hud-values">
                <span>{lang === 'zh' ? '左右偏移' : 'L/R OFFSET'} <b>{analysis.transverseOffsetMm.toFixed(1)} mm</b></span>
                <span>{lang === 'zh' ? '前后偏重' : 'F/R IMBAL.'} <b>{(analysis.longitudinalOffset / 1000).toFixed(3)} t</b></span>
              </div>
            </div>
          </div>

          <div className="viewer-foot">
            <a href="https://trustrain-logistics.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 3 }}>{lang === 'zh' ? '友情链接：' : 'Partner Website: '}trustrain-logistics.com</a>
            <span className="planning-disclaimer">
              {lang === 'zh' ? '本站装柜工具仅供学习参考' : 'For educational reference only.'}
            </span>

            {unloadedCount > 0 && (
              <span className="overflow-badge">
                {lang === 'zh' ? `未装载 ${unloadedCount} 件` : `${unloadedCount} unplaced`}
              </span>
            )}
          </div>
        </section>

        <aside className="right-panel aperture-panel aperture-inspector-panel">
          <div className="aperture-panel-index"><span>02</span><i /> {lang === 'zh' ? '检测与控制' : 'INSPECTION & CONTROL'}</div>
          {message && (
            <div className="status-message">
              {message}
            </div>
          )}

          <div className="tabs">
            <button
              className={
                tab === 'cargo'
                  ? 'active'
                  : ''
              }
              onClick={() => {
                setTab('cargo')
                setSecuringMode(false)
              }}
            >
              {tr.properties}
            </button>

            <button
              className={
                tab === 'analysis'
                  ? 'active'
                  : ''
              }
              onClick={() =>
                setTab('analysis')
              }
            >
              {tr.weight}
            </button>

            <button
              className={
                tab === 'secure'
                  ? 'active'
                  : ''
              }
              onClick={() => {
                setTab('secure')
                setSecuringMode(true)
              }}
            >
              {tr.secure}
            </button>
          </div>

          {tab === 'cargo' && (
            <CargoProperties
              placed={selected}
              cargo={selectedCargo}
              onChange={(patch) => {
                if (selected) {
                  setP(
                    selected.id,
                    patch,
                  )
                }
              }}
              onDelete={() => {
                if (selected) {
                  setPlaced((items) =>
                    items.filter(
                      (p) =>
                        p.id !==
                        selected.id,
                    ),
                  )

                  setSelectedId(null)
                  setSelectedIds([])
                }
              }}
              lang={lang}
            />
          )}

          {tab === 'analysis' && (
            <div className="analysis">
              <h3>{tr.weight}</h3>
              <div className="bias-primary">
                <span>{lang === 'zh' ? '货物总重' : 'TOTAL CARGO WEIGHT'}</span>
                <b>{analysis.total.toLocaleString(undefined,{maximumFractionDigits:1})} kg</b>
                <strong>{lang === 'zh' ? '集装箱内全部已装货物的整体重心' : 'Overall CG of all cargo inside the container'}</strong>
                <span className="cg-height-value">{lang === 'zh' ? '重心高度' : 'CG HEIGHT'} <b>{analysis.cg.z.toLocaleString(undefined,{maximumFractionDigits:0})} mm</b></span>
              </div>
              <div className="bias-limits">
                <div className={`bias-limit ${analysis.transverseOffsetMm > 30 ? 'is-over-limit' : ''}`}>
                  <span>{lang === 'zh' ? '左右偏载参考值' : 'TRANSVERSE OFFSET · REFERENCE'}</span>
                  <b>{analysis.transverseOffsetMm.toFixed(1)} mm</b>
                </div>
                <div className={`bias-limit ${analysis.longitudinalOffset > 3000 ? 'is-over-limit' : ''}`}>
                  <span>{lang === 'zh' ? '前后偏重参考值（估算）' : 'LONGITUDINAL IMBALANCE · EST.'}</span>
                  <b>{(analysis.longitudinalOffset / 1000).toFixed(3)} t</b>
                </div>
              </div>
              <div className="bias-limits layer-bias-limits">
                <div className="bias-limit">
                  <span>{lang === 'zh' ? '单层最大左右偏移' : 'MAX LAYER L/R OFFSET'}</span>
                  <b>{analysis.maxLayerTransverseOffsetMm.toFixed(1)} mm</b>
                </div>
                <div className="bias-limit">
                  <span>{lang === 'zh' ? '单层最大前后偏重（估算）' : 'MAX LAYER F/R IMBALANCE'}</span>
                  <b>{(analysis.maxLayerLongitudinalOffset / 1000).toFixed(3)} t</b>
                </div>
              </div>
              <p className="analysis-note">{lang === 'zh' ? '整体重心可能因不同层相互抵消而居中；单层偏移单独列出。以上数据仅供参考' : 'Opposing layer offsets can cancel in the overall CG; per-layer offsets are shown separately. For reference only.'}</p>
              <CenterOfGravity analysis={analysis} container={container} lang={lang}/>
            </div>
          )}

          {tab === 'secure' && (
            <div className="analysis">
              <h3>{tr.secure}</h3>

              <p className="hint">{tr.securingHint}</p>

              <h4>{tr.materialCount}</h4>
              <div className="material-stats">
                {(
                  [
                    'triangleWood',
                    'lashingBelt',
                    'airBag',
                    'doorNet',
                  ] as SecuringMaterialType[]
                ).map((key) => (
                  <span key={key}>
                    {
                      materialNames[
                        key
                      ][lang]
                    }

                    <b>
                      {materialCounts[
                        key
                      ] || 0}
                    </b>
                  </span>
                ))}
              </div>

              {materials.length >
                0 && (
                <button
                  className="danger-btn"
                  onClick={() =>
                    setMaterials([])
                  }
                >
                  {lang === 'zh'
                    ? '清空材料'
                    : 'Clear Materials'}
                </button>
              )}

              <small>
                {tr.planningAid}
              </small>
            </div>
          )}
          <div className="sidebar-bottom-widgets">
            <section className="kfc-card" aria-label={lang === 'zh' ? '随机疯狂星期四文案' : 'Random Crazy Thursday copy'}>
              <div className="kfc-meme-frame">
                <img
                  className="kfc-meme-image"
                  src="https://r2.vme.im/memes/1769666983755-8bc2f86c1eed.png"
                  alt={lang === 'zh' ? '固定梗图' : 'Meme'}
                  loading="lazy"
                />
              </div>
              <button className="kfc-random-btn" type="button" onClick={() => void refreshKfcCopy()} disabled={kfcLoading} aria-label={lang === 'zh' ? '再来一条文案' : 'Get another copy'}>
                <span className="kfc-drumstick" aria-hidden="true">🍗</span>
                <span className="kfc-random-label">{kfcLoading ? (lang === 'zh' ? '获取中' : 'Loading') : (lang === 'zh' ? '再来一条' : 'Another one')}</span>
              </button>
              <p className="kfc-copy" aria-live="polite">{kfcCopy}</p>
            </section>
            <footer className="app-footer">
              <button type="button" onClick={() => setShowAcknowledgements(true)}>
                {lang === 'zh' ? '开源致谢与许可证' : 'Open-source acknowledgements & licenses'}
                <span aria-hidden="true"> ↗</span>
              </button>
            </footer>
          </div>
        </aside>
      </main>

      <section className="aperture-data-deck" aria-label={lang === 'zh' ? '实验数据总览' : 'Facility telemetry'}>
        <div className="deck-heading">
          <span className="deck-led" />
          <span>{lang === 'zh' ? '实验数据总线' : 'FACILITY TELEMETRY'}</span>
          <small>LF—01 / LIVE</small>
        </div>
        <div className="deck-metric">
          <span>{lang === 'zh' ? '货物总件数' : 'CARGO UNITS'}</span>
          <strong>{totals.q.toLocaleString()}</strong>
          <small>{lang === 'zh' ? '已配置货物' : 'CONFIGURED'}</small>
        </div>
        <div className="deck-metric">
          <span>{lang === 'zh' ? '总体积' : 'TOTAL VOLUME'}</span>
          <strong>{totals.v.toFixed(2)} <i>m³</i></strong>
          <small>{lang === 'zh' ? '输入货物体积' : 'INPUT VOLUME'}</small>
        </div>
        <div className="deck-metric">
          <span>{lang === 'zh' ? '已装载' : 'PLACED UNITS'}</span>
          <strong>{placed.length.toLocaleString()} <i>/ {totals.q.toLocaleString()}</i></strong>
          <small>{lang === 'zh' ? '当前测试舱' : 'TEST CHAMBER'}</small>
        </div>
        <div className="deck-metric">
          <span>{lang === 'zh' ? '已装载重量' : 'LOADED MASS'}</span>
          <strong>{analysis.total.toLocaleString(undefined, { maximumFractionDigits: 0 })} <i>kg</i></strong>
          <small>{lang === 'zh' ? '舱内货物合计' : 'IN CHAMBER'}</small>
        </div>
        <div className="deck-metric deck-status">
          <span>{lang === 'zh' ? '系统状态' : 'SYSTEM STATUS'}</span>
          <strong><b />{placementWarnings.length ? (lang === 'zh' ? '需检查' : 'REVIEW') : (lang === 'zh' ? '运行正常' : 'NOMINAL')}</strong>
          <small>{lang === 'zh' ? '仅供装载规划参考' : 'PLANNING REFERENCE'}</small>
        </div>
      </section>
    </div>
  )
}

export default App