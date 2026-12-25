'use client'

import { Button } from '@/components/ui/Button'
import { InspectIcon } from '@/components/ui/Icon'
import { useInspector, useInspectorController } from './InspectorProvider'
import styles from './Inspector.module.css'

/** Turns inspect mode on and off from anywhere on the site. */
export default function InspectorToggle() {
  const controller = useInspectorController()
  const inspecting = useInspector((state) => state.inspecting)
  const loadStatus = useInspector((state) => state.loadStatus)

  return (
    <Button
      variant='ghost'
      size='sm'
      className={styles.toggle}
      data-inspector-toggle=''
      aria-pressed={inspecting}
      aria-busy={loadStatus === 'loading' || undefined}
      aria-label={loadStatus === 'error' ? 'Retry Inspect' : undefined}
      title={loadStatus === 'error' ? 'The inspector could not load. Try again.' : undefined}
      onClick={(event) => {
        void controller.toggleInspecting(event.currentTarget)
      }}
      onPointerEnter={controller.warm}
      onFocus={controller.warm}
    >
      {loadStatus === 'error' ? <span className={styles.retryLabel}>Retry</span> : (
        <>
          <span className={styles.toggleIcon}><InspectIcon size={18} /></span>
          <span className={styles.toggleLabel}>Inspect</span>
        </>
      )}
    </Button>
  )
}
