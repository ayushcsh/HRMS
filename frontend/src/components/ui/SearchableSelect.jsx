import { useEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'

function SearchableSelect({
  label,
  value,
  onChange,
  onQueryChange,
  options = [],
  frequentOptions = [],
  placeholder = 'Select option',
  searchPlaceholder = 'Search...',
  emptyText = 'No matches found',
  disabled = false
}) {
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selected = useMemo(() => options.find((option) => String(option.value) === String(value)) || null, [options, value])

  const filteredOptions = useMemo(() => {
    const term = String(query || '').trim().toLowerCase()
    if (!term) return options
    return options.filter((option) => {
      const bag = `${option.label || ''} ${option.meta || ''} ${option.value || ''} ${option.searchText || ''}`.toLowerCase()
      return bag.includes(term)
    })
  }, [options, query])

  const hasQuery = Boolean(String(query || '').trim())

  const frequent = useMemo(() => {
    const frequentValues = new Set()
    const items = []
    for (const option of frequentOptions) {
      const key = String(option?.value ?? '')
      if (!key || frequentValues.has(key)) continue
      frequentValues.add(key)
      items.push(option)
    }
    return items
  }, [frequentOptions])

  const remainingOptions = useMemo(() => {
    if (hasQuery || frequent.length === 0) return filteredOptions
    const frequentValues = new Set(frequent.map((option) => String(option.value)))
    return filteredOptions.filter((option) => !frequentValues.has(String(option.value)))
  }, [filteredOptions, frequent, hasQuery])

  useEffect(() => {
    const onClickOutside = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0)
    } else {
      setQuery('')
    }
  }, [open])

  useEffect(() => {
    if (!open || typeof onQueryChange !== 'function') return undefined

    const timer = setTimeout(() => {
      onQueryChange(query)
    }, 220)

    return () => clearTimeout(timer)
  }, [open, query, onQueryChange])

  return (
    <label className="form-input-wrap" ref={rootRef} style={{ position: 'relative' }}>
      <span>{label}</span>
      <button
        type="button"
        onClick={() => !disabled && setOpen((prev) => !prev)}
        disabled={disabled}
        style={{
          width: '100%',
          minHeight: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '0 14px',
          borderRadius: 14,
          border: '1px solid rgba(148,163,184,0.45)',
          background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
          boxShadow: open ? '0 0 0 4px rgba(99,102,241,0.08)' : 'none',
          cursor: disabled ? 'not-allowed' : 'pointer',
          textAlign: 'left'
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, color: selected ? '#0f172a' : '#64748b', fontWeight: 600 }}>
          <Search size={16} />
          {selected?.label || placeholder}
        </span>
        <span style={{ color: '#64748b', fontSize: 12 }}>{open ? 'Close' : 'Search'}</span>
      </button>
      {open && !disabled ? (
        <div
          className="panel"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            right: 0,
            zIndex: 80,
            marginTop: 0,
            padding: 12,
            background: '#fff',
            boxShadow: '0 20px 50px rgba(15, 23, 42, 0.16)'
          }}
        >
          {!hasQuery && frequent.length > 0 ? (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#64748b', marginBottom: 8 }}>
                Frequent
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {frequent.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onChange(option.value)
                      setOpen(false)
                    }}
                    style={{
                      border: String(option.value) === String(value) ? '1px solid rgba(99,102,241,0.6)' : '1px solid rgba(148,163,184,0.25)',
                      background: String(option.value) === String(value) ? 'rgba(99,102,241,0.12)' : '#fff',
                      color: '#0f172a',
                      borderRadius: 999,
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      gap: 2,
                      minWidth: 130,
                      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)'
                    }}
                  >
                    <strong style={{ fontSize: 13, lineHeight: 1.2 }}>{option.label}</strong>
                    {option.meta ? <span style={{ fontSize: 11, color: '#64748b' }}>{option.meta}</span> : null}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <input
            ref={inputRef}
            className="form-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            style={{ marginBottom: 10, background: '#fff' }}
          />
          <div style={{ maxHeight: 260, overflowY: 'auto', border: '1px solid rgba(148,163,184,0.22)', borderRadius: 14, background: '#fff' }}>
            {remainingOptions.length === 0 ? (
              <div style={{ padding: '14px', color: 'var(--text-muted, #64748b)' }}>{emptyText}</div>
            ) : remainingOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
                className={`form-input ${String(option.value) === String(value) ? 'active' : ''}`}
                style={{
                  width: '100%',
                  border: 'none',
                  borderBottom: '1px solid rgba(148,163,184,0.12)',
                  borderRadius: 0,
                  background: String(option.value) === String(value) ? 'rgba(99,102,241,0.12)' : 'white',
                  padding: '12px 14px',
                  textAlign: 'left'
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                  <strong style={{ fontSize: 14 }}>{option.label}</strong>
                  {option.meta ? <span style={{ fontSize: 12, color: 'var(--text-muted, #64748b)' }}>{option.meta}</span> : null}
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </label>
  )
}

export default SearchableSelect
