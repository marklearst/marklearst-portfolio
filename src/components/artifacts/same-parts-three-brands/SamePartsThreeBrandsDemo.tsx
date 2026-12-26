'use client'

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@/components/ui/Button'
import { CheckIcon, CopyIcon } from '@/components/ui/Icon'
import { Segmented, SegmentedOption } from '@/components/ui/Segmented'
import { normalizeHex } from '@/lib/brand-themes/contrast'
import {
  BOOKING_STATES,
  BOOKING_STATE_LABELS,
  clampPartySize,
  DEFAULT_BRAND_THEME_SETTINGS,
  nextBookingState,
  parseBrandThemeSearch,
  serializeBrandThemeSearch,
  validateGuestName,
  type BookingState,
} from '@/lib/brand-themes/demo'
import {
  BRAND_COPY,
  BRAND_IDS,
  BRAND_TOKENS,
  buildDemoStyle,
  COLOR_SWATCHES,
  type BrandId,
} from '@/lib/brand-themes/tokens'
import type { CodeLines } from './highlight'
import { useSamePartsThreeBrandsBoot } from './SamePartsThreeBrandsBoot'
import bookingStyles from './BookingScreen.module.css'
import styles from './SamePartsThreeBrandsDemo.module.css'
import { IconSwap } from '@/components/ui/IconSwap'

type CodeTab = 'tokens' | 'css'

interface SamePartsThreeBrandsDemoProps {
  tokenRaw: Record<BrandId, string>
  tokenHighlighted: Record<BrandId, CodeLines>
  tokenDiffLines: Record<BrandId, number[]>
  cssRaw: string
  cssHighlighted: CodeLines
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  if (document.documentElement.getAttribute('data-motion') === 'reduced') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default function SamePartsThreeBrandsDemo({
  tokenRaw,
  tokenHighlighted,
  tokenDiffLines,
  cssRaw,
  cssHighlighted,
}: SamePartsThreeBrandsDemoProps) {
  const boot = useSamePartsThreeBrandsBoot()
  const id = useId()

  const [brand, setBrand] = useState<BrandId>(boot.brand)
  const [bookingState, setBookingState] = useState<BookingState>(boot.state)
  const [accentOverride, setAccentOverride] = useState<string | null>(boot.color)
  const [lastSafeAccent, setLastSafeAccent] = useState<string | null>(boot.color)
  const [hexDraft, setHexDraft] = useState<string>(
    boot.color ?? BRAND_TOKENS[boot.brand].accent.fill.$value,
  )

  // Form state lives here, so it stays put when the brand changes.
  const [selectedSlotId, setSelectedSlotId] = useState<string>('slot-1')
  const [timeOpen, setTimeOpen] = useState<boolean>(false)
  const [partySize, setPartySize] = useState<number>(2)
  const [guestName, setGuestName] = useState<string>('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [includeExtra, setIncludeExtra] = useState<boolean>(false)

  // Code viewer & live announcement
  const [codeOpen, setCodeOpen] = useState<boolean>(false)
  const [codeTab, setCodeTab] = useState<CodeTab>('tokens')
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [announcement, setAnnouncement] = useState<string>('')
  const [announceSeq, setAnnounceSeq] = useState<number>(0)

  const nameInputRef = useRef<HTMLInputElement>(null)
  const timeTriggerRef = useRef<HTMLButtonElement>(null)
  const asyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const suppressHistoryPushRef = useRef<boolean>(false)
  const isFirstUrlSyncRef = useRef<boolean>(true)

  const copy = BRAND_COPY[brand]
  const activeSlot = copy.slots.find((slot) => slot.id === selectedSlotId) ?? copy.slots[0]
  const totalCost = copy.basePrice * partySize + (includeExtra ? copy.extraPrice : 0)

  const { vars, accent } = useMemo(
    () => buildDemoStyle(brand, accentOverride, lastSafeAccent),
    [brand, accentOverride, lastSafeAccent],
  )

  const diffSet = useMemo(() => new Set(tokenDiffLines[brand]), [tokenDiffLines, brand])

  function announce(message: string) {
    setAnnouncement(message)
    setAnnounceSeq((prev) => prev + 1)
  }

  function clearAsyncTimer() {
    if (asyncTimerRef.current) {
      clearTimeout(asyncTimerRef.current)
      asyncTimerRef.current = null
    }
  }

  // Sync URL with pushState on user changes and restore on Back/Forward
  useEffect(() => {
    const urlColor = accent.rejected ? lastSafeAccent : accentOverride
    const search = serializeBrandThemeSearch({
      brand,
      state: bookingState,
      color: urlColor,
    })
    const url = new URL(window.location.href)
    url.search = search
    const nextHref = `${url.pathname}${url.search}${url.hash}`
    const currentHref = `${window.location.pathname}${window.location.search}${window.location.hash}`

    if (isFirstUrlSyncRef.current) {
      isFirstUrlSyncRef.current = false
      if (nextHref !== currentHref) {
        window.history.replaceState(window.history.state, '', nextHref)
      }
      return
    }

    if (suppressHistoryPushRef.current) {
      suppressHistoryPushRef.current = false
      return
    }

    if (nextHref !== currentHref) {
      window.history.pushState(window.history.state, '', nextHref)
    }
  }, [brand, bookingState, accentOverride, accent.rejected, lastSafeAccent])

  useEffect(() => {
    const onPopState = () => {
      suppressHistoryPushRef.current = true
      clearAsyncTimer()
      const parsed = parseBrandThemeSearch(new URLSearchParams(window.location.search))
      setBrand(parsed.brand)
      setBookingState(parsed.state)
      setAccentOverride(parsed.color)
      setLastSafeAccent(parsed.color)
      setHexDraft(parsed.color ?? BRAND_TOKENS[parsed.brand].accent.fill.$value)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => () => {
    clearAsyncTimer()
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
  }, [])

  function handleBrandChange(nextBrand: BrandId) {
    setBrand(nextBrand)
    if (!accentOverride) {
      setHexDraft(BRAND_TOKENS[nextBrand].accent.fill.$value)
    }
    announce(`Switched to ${BRAND_COPY[nextBrand].name}.`)
  }

  function handleStateChange(nextState: BookingState) {
    clearAsyncTimer()
    setBookingState(nextState)
    if (nextState !== 'ready') setTimeOpen(false)
    if (nextState === 'loading') announce('Loading available times.')
    else if (nextState === 'empty') announce('No times left for today.')
    else if (nextState === 'error') announce("Couldn't load times right now.")
    else if (nextState === 'sending') announce('Sending reservation.')
    else if (nextState === 'reserved') announce('Reservation confirmed.')
    else announce('Booking form ready.')
  }

  function applyRequestedColor(rawHex: string) {
    const normalized = normalizeHex(rawHex)
    if (!normalized) return
    setHexDraft(normalized)
    setAccentOverride(normalized)
    const test = buildDemoStyle(brand, normalized, lastSafeAccent)
    if (!test.accent.rejected) {
      setLastSafeAccent(test.accent.fill)
    }
    announce(test.accent.message)
  }

  function handleHexInputChange(value: string) {
    setHexDraft(value)
    const normalized = normalizeHex(value)
    if (normalized) {
      setAccentOverride(normalized)
      const test = buildDemoStyle(brand, normalized, lastSafeAccent)
      if (!test.accent.rejected) {
        setLastSafeAccent(test.accent.fill)
      }
      announce(test.accent.message)
    }
  }

  function handleReset() {
    clearAsyncTimer()
    setBrand(DEFAULT_BRAND_THEME_SETTINGS.brand)
    setBookingState(DEFAULT_BRAND_THEME_SETTINGS.state)
    setAccentOverride(null)
    setLastSafeAccent(null)
    setHexDraft(BRAND_TOKENS[DEFAULT_BRAND_THEME_SETTINGS.brand].accent.fill.$value)
    setSelectedSlotId('slot-1')
    setTimeOpen(false)
    setPartySize(2)
    setGuestName('')
    setNameError(null)
    setIncludeExtra(false)
    announce('Reset demo to Northbound Ferry, Ready state, default color.')
  }

  function handleRetry() {
    clearAsyncTimer()
    setBookingState(nextBookingState(bookingState, { type: 'retry' }))
    const delay = prefersReducedMotion() ? 180 : 650
    asyncTimerRef.current = setTimeout(() => {
      setBookingState((prev) => nextBookingState(prev, { type: 'retry-complete' }))
      announce(`Times loaded for ${copy.name}.`)
    }, delay)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (bookingState !== 'ready') return
    const err = validateGuestName(guestName)
    if (err) {
      setNameError(err)
      nameInputRef.current?.focus()
      return
    }
    setNameError(null)
    setTimeOpen(false)
    clearAsyncTimer()
    setBookingState(nextBookingState(bookingState, { type: 'submit', hasName: true }))
    const delay = prefersReducedMotion() ? 220 : 900
    asyncTimerRef.current = setTimeout(() => {
      setBookingState((prev) => nextBookingState(prev, { type: 'submit-complete' }))
      announce(`Reservation confirmed for ${guestName.trim()} at ${activeSlot.time}.`)
    }, delay)
  }

  // Escape closes the open time list from anywhere, including after a brand switch moved focus.
  useEffect(() => {
    if (!timeOpen) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setTimeOpen(false)
      timeTriggerRef.current?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [timeOpen])

  function handleTimeKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!timeOpen) return
    const index = copy.slots.findIndex((s) => s.id === selectedSlotId)
    if (event.key === 'Escape') {
      event.preventDefault()
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      const next = copy.slots[(index + 1) % copy.slots.length]
      setSelectedSlotId(next.id)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      const prev = copy.slots[(index - 1 + copy.slots.length) % copy.slots.length]
      setSelectedSlotId(prev.id)
    }
  }

  async function handleCopyCode() {
    const text = codeTab === 'tokens' ? tokenRaw[brand] : cssRaw
    try {
      await navigator.clipboard.writeText(text)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
    // raw: brief confirmation reset for clipboard copy feedback
    copyTimerRef.current = setTimeout(() => setCopyState('idle'), 1800)
  }

  const nameInputId = `${id}-guest-name`
  const nameErrorId = `${id}-guest-name-error`
  const timeListId = `${id}-time-list`
  const hexInputId = `${id}-hex-input`
  const colorPickerId = `${id}-color-picker`

  const isFormBusy = bookingState === 'sending'
  const canReserve = bookingState === 'ready'
  const guestUnit = partySize === 1 ? copy.guestSingular : copy.guestPlural

  const activeCodeLines = codeTab === 'tokens' ? tokenHighlighted[brand] : cssHighlighted
  const activeFileName =
    codeTab === 'tokens' ? `src/lib/brand-themes/tokens/${brand}.tokens.json` : 'src/components/artifacts/same-parts-three-brands/BookingScreen.module.css'

  const [wordmarkFirst, ...wordmarkRestParts] = copy.name.split(' ')
  const wordmarkRest = wordmarkRestParts.join(' ')
  const shortNames: Record<BrandId, string> = { sparside: 'Ferry', briarpan: 'Botanical', nightband: 'Broadcast' }
  const activePreset = accentOverride
    ? (COLOR_SWATCHES.find((swatch) => swatch.hex === accentOverride)?.hex ?? '')
    : 'default'

  return (
    <section className={styles.demo} aria-labelledby={`${id}-title`} data-inspect='Same parts, three brands demo'>
      <div className={styles.header}>
        <div className={styles.headerCopy}>
          <h2 id={`${id}-title`} className={styles.title}>
            One booking screen, three token sets
          </h2>
          <p className={styles.lede}>
            Start typing, open the time menu, or press Reserve, then switch brands. Focus, input, and request state stay put.
          </p>
        </div>
      </div>

      {/* The brand switch sits directly on the booking screen, so both stay in view together. */}
      <div className={styles.switchBar}>
        <span className={styles.controlLabel} id={`${id}-brand-label`}>
          Brand
        </span>
        <Segmented
          aria-labelledby={`${id}-brand-label`}
          value={brand}
          onValueChange={(next) => handleBrandChange(next as BrandId)}
          className={styles.brandSwitch}
        >
          {BRAND_IDS.map((brandId) => (
            <SegmentedOption key={brandId} value={brandId} aria-label={BRAND_COPY[brandId].name}>
              <span className={styles.fullName} aria-hidden='true'>{BRAND_COPY[brandId].name}</span>
              <span className={styles.shortName} aria-hidden='true'>{shortNames[brandId]}</span>
            </SegmentedOption>
          ))}
        </Segmented>
      </div>

      {/* The single shared booking component tree. Only CSS custom properties change per brand. */}
      <div
        className={bookingStyles.screen}
        style={vars as CSSProperties}
        data-brand={brand}
        data-state={bookingState}
        data-inspect='Shared booking screen'
      >
        <header className={bookingStyles.brandHead}>
          <div className={bookingStyles.wordmarkRow}>
            <div className={bookingStyles.wordmarkLockup}>
              <svg className={bookingStyles.markFerry} viewBox='0 0 24 18' aria-hidden='true' focusable='false'>
                <path d='M2 9h20l-3.5 6h-13z' fill='currentColor' />
                <path d='M12 1v7M12 2l6 5h-6z' fill='none' stroke='currentColor' strokeWidth='1.6' strokeLinejoin='round' />
              </svg>
              <svg className={bookingStyles.markLeaf} viewBox='0 0 20 20' aria-hidden='true' focusable='false'>
                <path d='M17 3C9 3 3 8 3 15v2c0-6 4-10 10-11-5 2-8 6-8 11 7 0 12-5 12-14z' fill='currentColor' />
              </svg>
              <span className={bookingStyles.markSignal} aria-hidden='true'>
                <span />
                <span />
                <span />
              </span>
              <p className={bookingStyles.wordmark}>
                {wordmarkFirst} <span className={bookingStyles.wordmarkRest}>{wordmarkRest}</span>
              </p>
            </div>
            <p className={bookingStyles.brandKind}>{copy.kind}</p>
          </div>
          <h3 className={bookingStyles.bookingTitle}>{copy.bookingTitle}</h3>
          <p className={bookingStyles.subtitle}>{copy.subtitle}</p>
          <p className={bookingStyles.metaRow}>
            <span>{copy.location}</span>
            <span aria-hidden='true'>·</span>
            <span>${copy.basePrice} per {copy.guestSingular}</span>
          </p>
        </header>

          {bookingState === 'reserved' ? (
            <div className={bookingStyles.statusBox}>
              <p className={`${bookingStyles.statusTitle} ${bookingStyles.statusSuccess}`}>
                Reservation confirmed
              </p>
              <ul className={bookingStyles.summaryList}>
                <li className={bookingStyles.summaryRow}>
                  <span>Guest</span>
                  <strong>{guestName.trim() || 'Sample Guest'}</strong>
                </li>
                <li className={bookingStyles.summaryRow}>
                  <span>Time</span>
                  <strong>{activeSlot.time} · {activeSlot.detail}</strong>
                </li>
                <li className={bookingStyles.summaryRow}>
                  <span>Party</span>
                  <strong>{partySize} {guestUnit}</strong>
                </li>
                <li className={bookingStyles.summaryRow}>
                  <span>Extra</span>
                  <strong>{includeExtra ? copy.extraLabel : 'None'}</strong>
                </li>
                <li className={bookingStyles.summaryRow}>
                  <span>Total</span>
                  <strong>${totalCost}</strong>
                </li>
              </ul>
              <div>
                <button
                  type='button'
                  className={bookingStyles.secondaryBtn}
                  onClick={() => {
                    setBookingState(nextBookingState(bookingState, { type: 'book-another' }))
                    announce('Booking form ready.')
                  }}
                >
                  Make another reservation
                </button>
              </div>
            </div>
          ) : (
            <form className={bookingStyles.form} onSubmit={handleSubmit} noValidate>
              <div className={bookingStyles.fieldRow}>
                <div className={bookingStyles.field}>
                  <span className={bookingStyles.label} id={`${id}-time-label`}>
                    Time
                  </span>

                  {bookingState === 'loading' ? (
                    <div className={bookingStyles.statusBox} aria-busy='true'>
                      <p className={bookingStyles.statusTitle}>Loading available times…</p>
                      <p className={bookingStyles.statusNote}>Checking remaining spots for today.</p>
                    </div>
                  ) : bookingState === 'empty' ? (
                    <div className={bookingStyles.statusBox}>
                      <p className={bookingStyles.statusTitle}>No times left for today</p>
                      <p className={bookingStyles.statusNote}>
                        Every slot is booked. Check back tomorrow morning for new openings.
                      </p>
                    </div>
                  ) : bookingState === 'error' ? (
                    <div className={bookingStyles.statusBox} role='alert'>
                      <p className={`${bookingStyles.statusTitle} ${bookingStyles.statusError}`}>
                        Couldn&apos;t load times right now
                      </p>
                      <p className={bookingStyles.statusNote}>
                        The schedule did not respond. Your name and party size are still here.
                      </p>
                      <div>
                        <button
                          type='button'
                          className={bookingStyles.secondaryBtn}
                          onClick={handleRetry}
                        >
                          Try again
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className={bookingStyles.pickerWrap} onKeyDown={handleTimeKeyDown}>
                      <button
                        ref={timeTriggerRef}
                        type='button'
                        className={bookingStyles.timeTrigger}
                        aria-labelledby={`${id}-time-label`}
                        aria-haspopup='listbox'
                        aria-expanded={timeOpen}
                        aria-controls={timeListId}
                        disabled={isFormBusy}
                        onClick={() => setTimeOpen((open) => !open)}
                      >
                        <span className={bookingStyles.timeValue}>
                          <span>{activeSlot.time}</span>
                          <span className={bookingStyles.timeDetail}>{activeSlot.detail}</span>
                        </span>
                        <svg className={bookingStyles.chevron} data-open={timeOpen || undefined} width='14' height='14' viewBox='0 0 14 14' fill='none' aria-hidden='true' focusable='false'><path d='M3.25 5.25L7 9L10.75 5.25' stroke='currentColor' strokeWidth='1.6' strokeLinecap='round' strokeLinejoin='round' /></svg>
                      </button>

                      {timeOpen && (
                        <ul
                          id={timeListId}
                          role='listbox'
                          aria-labelledby={`${id}-time-label`}
                          className={bookingStyles.timeList}
                        >
                          {copy.slots.map((slot) => (
                            <li key={slot.id} role='presentation'>
                              <button
                                type='button'
                                role='option'
                                aria-selected={slot.id === selectedSlotId}
                                className={bookingStyles.timeOption}
                                onClick={() => {
                                  setSelectedSlotId(slot.id)
                                  setTimeOpen(false)
                                  timeTriggerRef.current?.focus()
                                }}
                              >
                                <span>
                                  {slot.time} · <span className={bookingStyles.timeDetail}>{slot.detail}</span>
                                </span>
                                <span className={bookingStyles.timeDetail}>{slot.seatsLeft} left</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                <div className={bookingStyles.field}>
                  <span className={bookingStyles.label} id={`${id}-party-label`}>
                    Party size
                  </span>
                  <div className={bookingStyles.stepper} role='group' aria-labelledby={`${id}-party-label`}>
                    <button
                      type='button'
                      className={bookingStyles.stepperBtn}
                      aria-label='Decrease party size'
                      disabled={partySize <= 1 || isFormBusy}
                      onClick={() => setPartySize((n) => clampPartySize(n - 1))}
                    >
                      −
                    </button>
                    <span className={bookingStyles.stepperValue}>
                      {partySize} {guestUnit}
                    </span>
                    <button
                      type='button'
                      className={bookingStyles.stepperBtn}
                      aria-label='Increase party size'
                      disabled={partySize >= 6 || isFormBusy}
                      onClick={() => setPartySize((n) => clampPartySize(n + 1))}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <div className={bookingStyles.field}>
                <label className={bookingStyles.label} htmlFor={nameInputId}>
                  Name for the reservation
                </label>
                <input
                  ref={nameInputRef}
                  id={nameInputId}
                  type='text'
                  className={bookingStyles.textInput}
                  placeholder='Enter your name'
                  value={guestName}
                  disabled={isFormBusy}
                  aria-invalid={nameError ? 'true' : undefined}
                  aria-describedby={nameError ? nameErrorId : undefined}
                  onChange={(e) => {
                    setGuestName(e.target.value)
                    if (nameError && e.target.value.trim()) setNameError(null)
                  }}
                />
                {nameError && (
                  <p id={nameErrorId} className={bookingStyles.fieldError} role='alert'>
                    {nameError}
                  </p>
                )}
              </div>

              <label className={bookingStyles.extraRow}>
                <input
                  type='checkbox'
                  className={bookingStyles.extraInput}
                  checked={includeExtra}
                  disabled={isFormBusy}
                  onChange={(e) => setIncludeExtra(e.target.checked)}
                />
                <span>{copy.extraLabel}</span>
              </label>

              <div className={bookingStyles.footerRow}>
                <div className={bookingStyles.totalBlock}>
                  <span className={bookingStyles.totalLabel}>Total</span>
                  <span className={bookingStyles.totalAmount}>${totalCost}</span>
                </div>
                <button
                  type='submit'
                  className={bookingStyles.submitBtn}
                  disabled={!canReserve}
                  aria-busy={isFormBusy ? 'true' : undefined}
                >
                  {isFormBusy ? 'Reserving…' : copy.actionLabel}
                </button>
              </div>
            </form>
          )}
      </div>

      <div className={styles.secondary}>
        <div className={styles.secondaryHead}>
          <div className={styles.controlGroup}>
            <span className={styles.controlLabel} id={`${id}-state-label`}>
              State
            </span>
            <Segmented
              aria-labelledby={`${id}-state-label`}
              value={bookingState}
              onValueChange={(next) => handleStateChange(next as BookingState)}
              className={styles.wrapSeg}
            >
              {BOOKING_STATES.map((stateKey) => (
                <SegmentedOption key={stateKey} value={stateKey}>
                  {BOOKING_STATE_LABELS[stateKey]}
                </SegmentedOption>
              ))}
            </Segmented>
          </div>
          <Button variant='secondary' size='sm' onClick={handleReset} className={styles.resetBtn}>
            Reset
          </Button>
        </div>

        <div className={styles.controlGroup}>
          <label className={styles.controlLabel} htmlFor={hexInputId}>
            Brand color
          </label>
          <div className={styles.colorRow}>
            <div className={styles.colorInputWrap}>
              <input
                id={colorPickerId}
                type='color'
                className={styles.colorPicker}
                aria-label='Pick a brand color'
                value={accent.fill}
                onChange={(e) => applyRequestedColor(e.target.value)}
              />
              <input
                id={hexInputId}
                type='text'
                className={styles.hexInput}
                value={hexDraft}
                onChange={(e) => handleHexInputChange(e.target.value)}
                spellCheck={false}
                inputMode='text'
                aria-label='Brand color hex value'
              />
            </div>
            <Segmented
              aria-label='Brand color presets'
              value={activePreset}
              onValueChange={(next) => {
                if (next === 'default') {
                  setAccentOverride(null)
                  setLastSafeAccent(null)
                  setHexDraft(BRAND_TOKENS[brand].accent.fill.$value)
                  announce(`Restored ${copy.name} default color.`)
                } else {
                  applyRequestedColor(next)
                }
              }}
              className={styles.wrapSeg}
            >
              <SegmentedOption value='default'>Brand default</SegmentedOption>
              {COLOR_SWATCHES.map((swatch) => (
                <SegmentedOption key={swatch.hex} value={swatch.hex}>
                  <span className={styles.presetLabel}>
                    <span
                      className={styles.swatchDot}
                      style={{ backgroundColor: swatch.hex }}
                      aria-hidden='true'
                    />
                    {swatch.label}
                  </span>
                </SegmentedOption>
              ))}
            </Segmented>
          </div>
          <div className={styles.contrastReport} data-rejected={accent.rejected ? 'true' : undefined}>
            <p className={styles.contrastLine}>{accent.message}</p>
            <p className={styles.contrastLine}>{accent.ringMessage}</p>
          </div>
        </div>
      </div>

      {/* Live code panel pulled from the actual running token JSON and shared CSS files */}
      <div className={styles.codeSection}>
        <div className={styles.codeHead}>
          <Button
            variant='secondary'
            size='sm'
            aria-expanded={codeOpen}
            onClick={() => setCodeOpen((open) => !open)}
          >
            {codeOpen ? 'Hide the code' : 'Show the code'}
          </Button>

          {codeOpen && (
            <Segmented aria-label='Source file' value={codeTab} onValueChange={setCodeTab}>
              <SegmentedOption value='tokens'>Brand tokens</SegmentedOption>
              <SegmentedOption value='css'>Shared CSS</SegmentedOption>
            </Segmented>
          )}
        </div>

        {codeOpen && (
          <div className={styles.codePanel}>
            <div className={styles.codeMeta}>
              <p className={styles.codeMetaText}>
                <strong>{activeFileName}</strong>
                {codeTab === 'tokens'
                  ? `. Marked lines differ from the other brands. control.minHeight stays 44px across all three.${
                      accentOverride && !accent.rejected ? ` Runtime accent override: ${accent.fill}.` : ''
                    }`
                  : '. One stylesheet for all three brands. No brand selectors.'}
              </p>
              <Button variant='ghost' size='sm' onClick={handleCopyCode}>
                <IconSwap swapped={copyState === 'copied'} from={<CopyIcon />} to={<CheckIcon />} />
                {copyState === 'copied' ? 'Copied' : 'Copy'}
              </Button>
            </div>

            <div className={styles.codeScroll}>
              <pre className={styles.codePre}>
                <code>
                  {activeCodeLines.map((tokens, index) => {
                    const isDiff = codeTab === 'tokens' && diffSet.has(index)
                    return (
                      <span key={index} className={styles.codeLine} data-diff={isDiff ? 'true' : undefined}>
                        <span className={styles.codeGutter} aria-hidden='true'>
                          {isDiff ? '●' : index + 1}
                        </span>
                        <span>
                          {tokens.length === 0
                            ? ' '
                            : tokens.map((tok, tokIndex) => (
                                <span key={tokIndex} style={tok.style}>
                                  {tok.text}
                                </span>
                              ))}
                        </span>
                      </span>
                    )
                  })}
                </code>
              </pre>
            </div>
          </div>
        )}
      </div>

      <p key={announceSeq} className={styles.live} role='status' aria-live='polite'>
        {announcement}
      </p>
    </section>
  )
}
