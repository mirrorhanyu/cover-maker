import { useEffect } from 'react';
import { useEditorStore } from '../store/editor.js';
import { sendHeartbeat } from './api.js';

export function useHeartbeat() {
  const isEditingStarted = useEditorStore((state) => state.isEditingStarted);
  const isDirty = useEditorStore((state) => state.isDirty);

  useEffect(() => {
    // Send immediate heartbeat on load
    sendHeartbeat({ editing: isEditingStarted, dirty: isDirty }).catch(() => {});

    // Repeat every 10 seconds
    const interval = setInterval(() => {
      sendHeartbeat({ editing: isEditingStarted, dirty: isDirty }).catch(() => {});
    }, 10000);

    return () => clearInterval(interval);
  }, [isEditingStarted, isDirty]);
}
