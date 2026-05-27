import React, { useState } from 'react';
import { useEditorStore } from '../store/editor.js';
import { exportDesign } from '../lib/api.js';
import { applyAutoLayout } from '../presets/layouts.js';
import type { LayoutPresetName } from '../presets/layouts.js';
import { 
  Undo2, 
  Redo2, 
  Download, 
  Type, 
  LayoutGrid, 
  Settings2,
  Sparkles,
  Maximize
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface TopBarProps {
  getCanvasStage: () => any; // Reference callback to get Konva Stage instance
}

export const TopBar: React.FC<TopBarProps> = ({ getCanvasStage }) => {
  const {
    canvasWidth,
    canvasHeight,
    aspectRatio,
    historyIndex,
    history,
    layers,
    selectedLayerId,
    setAspectRatio,
    setCanvasSize,
    addLayer,
    undo,
    redo,
    setDirty,
  } = useEditorStore();

  const [isExporting, setIsExporting] = useState(false);
  const [exportFilename, setExportFilename] = useState('cover-design');
  const [customW, setCustomW] = useState(canvasWidth.toString());
  const [customH, setCustomH] = useState(canvasHeight.toString());
  const [showAutoLayoutMenu, setShowAutoLayoutMenu] = useState(false);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleAddText = () => {
    addLayer({
      type: 'text',
      x: canvasWidth / 2 - 250,
      y: canvasHeight / 2 - 50,
      width: 500,
      height: 100,
      rotation: 0,
      opacity: 1,
      text: 'Double Click to Edit',
      fontSize: 64,
      fontFamily: 'Outfit',
      fill: '#ffffff',
      fontWeight: 'bold',
      fontStyle: 'normal',
      textDecoration: 'none',
      align: 'center' as const,
      stroke: '#000000',
      strokeWidth: 4,
      shadowColor: '#000000',
      shadowBlur: 10,
      shadowOffsetX: 4,
      shadowOffsetY: 4,
      shadowOpacity: 0.8,
      lineHeight: 1.2,
    });
  };

  const handleAddBadgeText = () => {
    const text = "这是默认的字体\n这是默认的第二行！";
    const fontSize = 131;
    const fontFamily = 'AlibabaPuHuiTi3Black';
    const lineHeight = 1.3;
    const paddingX = 150;
    const paddingY = 60;

    // Proactively measure the text size using a temporary 2D canvas context!
    let maxLineWidth = 0;
    try {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.font = `normal ${fontSize}px "${fontFamily}"`;
        const lines = text.split('\n');
        for (const line of lines) {
          const metrics = ctx.measureText(line);
          if (metrics.width > maxLineWidth) {
            maxLineWidth = metrics.width;
          }
        }
      }
    } catch (e) {
      console.error('Failed to measure text', e);
    }

    // Fallback if canvas measurement is 0 or fails
    const estimatedWidth = maxLineWidth || (8 * fontSize); // 8 characters
    const estimatedHeight = (2 * fontSize * lineHeight); // 2 lines

    const finalWidth = estimatedWidth + paddingX * 2;
    const finalHeight = estimatedHeight + paddingY * 2;

    addLayer({
      type: 'text',
      x: canvasWidth / 2 - finalWidth / 2,
      y: canvasHeight / 2 - finalHeight / 2,
      width: finalWidth,
      height: finalHeight,
      rotation: 0,
      opacity: 1,
      text,
      fontSize,
      fontFamily,
      fill: '#000000',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textDecoration: 'none',
      align: 'center' as const,
      stroke: '#000000',
      strokeWidth: 0,
      shadowColor: '#000000',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      shadowOpacity: 0,
      lineHeight,
      backgroundEnabled: true,
      backgroundColor: '#fff353', // bright yellow badge background
      borderRadius: 100,
      paddingX,
      paddingY
    });
  };

  const handleApplyLayout = (layoutType: LayoutPresetName) => {
    // Gather all image paths currently on canvas to re-arrange
    const imageLayers = layers.filter(l => l.type === 'image').map(l => (l as any).path);
    if (imageLayers.length === 0) {
      alert('Please add at least one image to the canvas from the file explorer first!');
      return;
    }

    const arrangedLayers = applyAutoLayout(layoutType, imageLayers, canvasWidth, canvasHeight);
    
    // Replace current image layers with new arranged ones, retaining text layers
    const textLayers = layers.filter(l => l.type === 'text');
    
    // Re-map arrangedLayers into active Layers with new IDs
    const newImageLayers = arrangedLayers.map((l, i) => ({
      ...l,
      id: `image_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 5)}`
    }));
    
    useEditorStore.setState({
      layers: [...newImageLayers, ...textLayers],
      isDirty: true
    });
    
    useEditorStore.getState().saveHistory();
    setShowAutoLayoutMenu(false);
  };

  // Modern horizontal tiling auto-flow layout (Fill Mode)
  const handleApplyFillLayout = () => {
    let targetPath = '';

    // 1. Try currently selected image layer
    const selectedLayer = layers.find(l => l.id === selectedLayerId);
    if (selectedLayer && selectedLayer.type === 'image') {
      targetPath = (selectedLayer as any).path;
    }

    // 2. Try first image layer on canvas
    if (!targetPath) {
      const firstImgLayer = layers.find(l => l.type === 'image');
      if (firstImgLayer) {
        targetPath = (firstImgLayer as any).path;
      }
    }

    // 3. Try recursively searching file tree explorer
    if (!targetPath) {
      const { tree } = useEditorStore.getState();
      const findFirstFile = (nodes: any[]): string => {
        for (const n of nodes) {
          if (n.type === 'file') return n.path;
          if (n.type === 'dir' && n.children) {
            const res = findFirstFile(n.children);
            if (res) return res;
          }
        }
        return '';
      };
      targetPath = findFirstFile(tree);
    }

    if (!targetPath) {
      alert('Please add an image to the canvas or explorer first to apply Fill Mode!');
      return;
    }

    // Load image natural dimensions asynchronously
    const img = new Image();
    img.src = `/api/image/${encodeURIComponent(targetPath)}`;
    img.onload = () => {
      const aspect = img.naturalWidth / img.naturalHeight;
      const w = canvasHeight * aspect;
      const h = canvasHeight;

      const tiledLayers: any[] = [];
      let x = 0;
      let counter = 0;

      // Tile from left to right until covering canvas width
      while (x < canvasWidth) {
        tiledLayers.push({
          type: 'image',
          path: targetPath,
          x,
          y: 0,
          width: w,
          height: h,
          rotation: 0,
          opacity: 1,
          flipX: false,
          flipY: false,
          id: `image_fill_${Date.now()}_${counter}`
        });
        x += w;
        counter++;
      }

      // Retain text layers
      const textLayers = layers.filter(l => l.type === 'text');
      
      useEditorStore.setState({
        layers: [...tiledLayers, ...textLayers],
        isDirty: true
      });

      useEditorStore.getState().saveHistory();
      setShowAutoLayoutMenu(false);

      confilesGlowEffect();
    };
  };

  const confilesGlowEffect = () => {
    confetti({
      particleCount: 50,
      angle: 60,
      spread: 55,
      origin: { x: 0 }
    });
    confetti({
      particleCount: 50,
      angle: 120,
      spread: 55,
      origin: { x: 1 }
    });
  };

  const handleExport = async () => {
    const stage = getCanvasStage();
    if (!stage) {
      alert('Editor canvas is not initialized yet.');
      return;
    }

    setIsExporting(true);

    try {
      // Deselect elements to prevent transformation handles in final export
      useEditorStore.getState().selectLayer(null);
      
      // Wait for React to render change
      await new Promise(resolve => setTimeout(resolve, 100));

      const dataUrl = stage.toDataURL({ pixelRatio: 2 }); // High-quality 2x output

      const metadata = {
        width: canvasWidth,
        height: canvasHeight,
        layers: layers.map(l => ({
          type: l.type,
          x: l.x,
          y: l.y,
          width: l.width,
          height: l.height,
          rotation: l.rotation,
          opacity: l.opacity,
          ...(l.type === 'image' 
            ? { path: (l as any).path, flipX: (l as any).flipX, flipY: (l as any).flipY }
            : { 
                text: (l as any).text, 
                fontSize: (l as any).fontSize,
                fontFamily: (l as any).fontFamily,
                fill: (l as any).fill,
                fontWeight: (l as any).fontWeight,
                fontStyle: (l as any).fontStyle,
                textDecoration: (l as any).textDecoration,
                align: (l as any).align,
                stroke: (l as any).stroke,
                strokeWidth: (l as any).strokeWidth,
                shadowColor: (l as any).shadowColor,
                shadowBlur: (l as any).shadowBlur,
                shadowOffsetX: (l as any).shadowOffsetX,
                shadowOffsetY: (l as any).shadowOffsetY,
                shadowOpacity: (l as any).shadowOpacity,
                lineHeight: (l as any).lineHeight,
                backgroundEnabled: (l as any).backgroundEnabled,
                backgroundColor: (l as any).backgroundColor,
                borderRadius: (l as any).borderRadius,
                padding: (l as any).padding
              }
          )
        }))
      };

      const cleanFilename = exportFilename.trim().replace(/\.[^/.]+$/, "") || 'cover';
      const result = await exportDesign({
        image: dataUrl,
        filename: cleanFilename,
        metadata
      });

      if (result.ok) {
        confetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.6 }
        });
        
        setDirty(false);
        alert(`🎉 Export completed successfully!\nSaved:\n${result.outputs.join('\n')}\n\nYou can now close this tab, the CLI process is exiting.`);
      }

    } catch (e: any) {
      alert(`Export Failed: ${e.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleCustomSizeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseInt(customW, 10);
    const h = parseInt(customH, 10);
    if (!isNaN(w) && !isNaN(h) && w > 0 && h > 0) {
      setCanvasSize(w, h);
    }
  };

  return (
    <header className="h-16 border-b border-white/5 bg-[#1a1a1a] px-6 flex items-center justify-between gap-4 select-none z-50">
      {/* Title logo block */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg bg-[#0C8CE9] flex items-center justify-center shadow-lg shadow-[#0C8CE9]/20">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1 className="font-bold text-xs leading-tight text-white tracking-wider uppercase">Cover Maker</h1>
          <span className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">DESIGN STUDIO CLI</span>
        </div>
      </div>

      {/* Center configurations toolbar */}
      <div className="flex items-center gap-3">
        {/* Dimension Aspect ratios */}
        <div className="flex items-center bg-black/40 border border-white/5 rounded-lg p-0.5 shadow-inner">
          {(['1:1', '16:9', '9:16', '3:4', 'custom'] as const).map((ratio) => (
            <button
              key={ratio}
              onClick={() => setAspectRatio(ratio)}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                aspectRatio === ratio
                  ? 'bg-[#282828] text-white shadow border border-white/5'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {ratio}
            </button>
          ))}
        </div>

        {/* Custom dimensions if custom ratio is enabled */}
        {aspectRatio === 'custom' && (
          <form onSubmit={handleCustomSizeSubmit} className="flex items-center gap-1 bg-black/40 border border-white/5 rounded-lg px-2.5 py-1">
            <input
              type="text"
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              className="w-12 bg-transparent text-[10px] text-center focus:outline-none font-bold text-gray-300"
              placeholder="W"
            />
            <span className="text-[9px] text-gray-600 font-bold">×</span>
            <input
              type="text"
              value={customH}
              onChange={(e) => setCustomH(e.target.value)}
              className="w-12 bg-transparent text-[10px] text-center focus:outline-none font-bold text-gray-300"
              placeholder="H"
            />
            <button type="submit" className="p-0.5 rounded hover:bg-white/5 text-gray-400 hover:text-white transition-all cursor-pointer">
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        <div className="h-5 w-[1px] bg-white/5" />

        {/* Text addition */}
        <button
          onClick={handleAddText}
          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#282828] hover:bg-[#333333] border border-white/5 text-gray-300 hover:text-white text-[10px] font-bold uppercase tracking-wider rounded-lg cursor-pointer transition-all shadow"
        >
          <Type className="w-3.5 h-3.5 text-[#0C8CE9]" />
          <span>Add Text</span>
        </button>

        {/* Preset Badge Text addition */}
        <button
          onClick={handleAddBadgeText}
          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#282828] hover:bg-[#333333] border border-white/5 text-gray-300 hover:text-white text-[10px] font-bold uppercase tracking-wider rounded-lg cursor-pointer transition-all shadow"
        >
          <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
          <span>Add Preset Badge</span>
        </button>

        {/* Auto Arrangement Menu */}
        <div className="relative">
          <button
            onClick={() => setShowAutoLayoutMenu(!showAutoLayoutMenu)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#282828] hover:bg-[#333333] border border-white/5 text-gray-300 hover:text-white text-[10px] font-bold uppercase tracking-wider rounded-lg cursor-pointer transition-all shadow"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-emerald-400" />
            <span>Auto Layout</span>
          </button>
          {showAutoLayoutMenu && (
            <div className="absolute top-9 left-0 w-44 rounded-lg bg-[#1a1a1a] border border-white/10 shadow-2xl p-1 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
              <button
                onClick={() => handleApplyLayout('3x1')}
                className="w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-gray-300 hover:bg-white/5 rounded-md flex items-center gap-2"
              >
                <div className="w-4 h-4 grid grid-cols-3 gap-[1px] border border-gray-500 p-[1px]">
                  <div className="bg-gray-500"></div>
                  <div className="bg-gray-500"></div>
                  <div className="bg-gray-500"></div>
                </div>
                3×1 Split Equal
              </button>
              <button
                onClick={handleApplyFillLayout}
                className="w-full text-left px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-gray-300 hover:bg-white/5 rounded-md flex items-center gap-2"
              >
                <Maximize className="w-3.5 h-3.5 text-emerald-400" />
                Fill Mode (Tile)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right side history control and exports */}
      <div className="flex items-center gap-3">
        {/* Undo Redo controls */}
        <div className="flex bg-black/40 border border-white/5 rounded-lg p-0.5">
          <button
            onClick={undo}
            disabled={!canUndo}
            className={`p-1.5 rounded-md transition-all ${
              canUndo ? 'text-gray-300 hover:text-white hover:bg-white/5 cursor-pointer' : 'text-gray-600 cursor-not-allowed'
            }`}
            title="Undo"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            className={`p-1.5 rounded-md transition-all ${
              canRedo ? 'text-gray-300 hover:text-white hover:bg-white/5 cursor-pointer' : 'text-gray-600 cursor-not-allowed'
            }`}
            title="Redo"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="h-5 w-[1px] bg-white/5" />

        {/* Input naming */}
        <input
          type="text"
          value={exportFilename}
          onChange={(e) => setExportFilename(e.target.value)}
          className="w-36 bg-black/40 border border-white/5 rounded-lg px-3 py-1.5 text-xs text-white placeholder-gray-500 font-bold focus:outline-none focus:border-[#0C8CE9]/60 font-mono shadow-inner"
          placeholder="Filename"
        />

        {/* Glowing Export trigger */}
        <button
          onClick={handleExport}
          disabled={isExporting}
          className={`flex items-center gap-1.5 px-4.5 py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg shadow-lg border border-[#0C8CE9] bg-[#0C8CE9] text-white cursor-pointer transition-all hover:bg-[#0070c0] hover:shadow-[#0C8CE9]/20 shrink-0 ${
            isExporting ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isExporting ? 'Exporting...' : 'Export & Complete'}</span>
        </button>
      </div>
    </header>
  );
};
