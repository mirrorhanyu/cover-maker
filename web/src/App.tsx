import { useEffect, useState } from 'react';
import { useEditorStore } from './store/editor';
import { fetchConfig } from './lib/api';
import { useHeartbeat } from './lib/heartbeat';
import { TopBar } from './components/TopBar';
import { FileTree } from './components/FileTree';
import { Canvas } from './components/Canvas';
import { PropertyPanel } from './components/PropertyPanel';

function App() {
  const { setConfig } = useEditorStore();
  const [stageRef, setStageRef] = useState<any>(null);

  // Activate background heartbeat sync loop
  useHeartbeat();

  useEffect(() => {
    async function loadConfig() {
      try {
        const config = await fetchConfig();
        setConfig(config);
      } catch (err) {
        console.error('Failed to load server config:', err);
      }
    }
    loadConfig();
  }, [setConfig]);

  return (
    <div className="flex flex-col h-screen overflow-hidden text-gray-100 bg-[#0B0F19]">
      <TopBar getCanvasStage={() => stageRef} />
      <div className="flex flex-1 overflow-hidden relative">
        <FileTree />
        <Canvas setStageRef={setStageRef} />
        <PropertyPanel />
      </div>
    </div>
  );
}

export default App;
