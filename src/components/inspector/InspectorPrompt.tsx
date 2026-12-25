'use client'

import { inspectInput, inspectPrompt } from '@/lib/inspector/inspect-copy'
import { CloseIcon } from '@/components/ui/Icon'
import { useInspector, useInspectorController } from './InspectorProvider'
import InspectorGuide from './InspectorGuide'
import styles from './InspectorTrace.module.css'

/** The resting card after Inspect turns on, before anything has been picked. */
export default function InspectorPrompt() {
  const controller = useInspectorController()
  const keyboard = useInspector((state) => state.keyboard)
  const touch = useInspector((state) => state.touch)
  const prompt = inspectPrompt(inspectInput(keyboard, touch))

  return (
    <aside className={`${styles.reader} ${styles.prompt}`} data-inspector-ui='' data-inspector-dock='trace' data-prompt='' aria-label='Inspect'>
      <div className={styles.promptRow}>
        <p>{prompt}</p>
        <button type='button' aria-label='Stop inspecting' onClick={() => void controller.setInspecting(false)}>
          <CloseIcon size={16} />
        </button>
      </div>
      <InspectorGuide />
    </aside>
  )
}
