import React from 'react';
import { useEditorStore } from '../store/editor.js';
import type { TextLayer } from '../store/editor.js';
import { 
  Trash2, 
  ChevronUp, 
  ChevronDown, 
  ChevronsUp, 
  ChevronsDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Underline,
  FlipHorizontal,
  FlipVertical
} from 'lucide-react';

export const PropertyPanel: React.FC = () => {
  const {
    layers,
    selectedLayerId,
    updateLayer,
    deleteLayer,
    moveLayerOrder
  } = useEditorStore();

  const selectedLayer = layers.find(l => l.id === selectedLayerId);

  const handleNumericChange = (key: string, valStr: string) => {
    let val = parseFloat(valStr);
    if (!isNaN(val)) {
      if (key === 'padding') {
        updateLayer(selectedLayerId!, {
          padding: val,
          paddingX: val,
          paddingY: val,
        } as any);
      } else {
        updateLayer(selectedLayerId!, { [key]: val } as any);
      }
    }
  };

  const handleStringChange = (key: string, val: any) => {
    updateLayer(selectedLayerId!, { [key]: val } as any);
  };

  if (!selectedLayer) {
    return (
      <aside className="w-72 border-l border-white/5 bg-slate-900/40 backdrop-blur-md flex flex-col h-[calc(100vh-4rem)] p-6 select-none justify-center text-center text-gray-500">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border border-dashed border-gray-700 flex items-center justify-center text-gray-600 text-lg">
            ⚡
          </div>
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Inspector</h3>
            <p className="text-[11px] leading-relaxed max-w-[200px]">
              Select a text or image layer on the canvas to inspect and edit its properties.
            </p>
          </div>
        </div>
      </aside>
    );
  }

  const isText = selectedLayer.type === 'text';
  const textLayer = selectedLayer as TextLayer;

  return (
    <aside className="w-72 border-l border-white/5 bg-slate-900/40 backdrop-blur-md flex flex-col h-[calc(100vh-4rem)] select-none">
      {/* Panel Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">Properties</h2>
          <span className="text-[10px] text-indigo-400 font-semibold uppercase">{selectedLayer.type} Layer</span>
        </div>
        <button
          onClick={() => deleteLayer(selectedLayer.id)}
          className="p-1.5 rounded hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-all cursor-pointer"
          title="Delete layer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Settings inputs */}
      <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-5">
        
        {/* Layer Content if Text */}
        {isText && (
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Text Content</label>
            <textarea
              value={textLayer.text}
              onChange={(e) => handleStringChange('text', e.target.value)}
              className="glass-input text-xs font-medium resize-none w-full min-h-[60px]"
              style={{ fieldSizing: 'content' } as any} // Modern auto-grow textarea
              placeholder="Edit text..."
            />
          </div>
        )}

        {/* Geometry Details */}
        <div className="flex flex-col gap-2">
          <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Geometry</label>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-1.5 bg-black/20 border border-white/5 rounded px-2 py-1">
              <span className="text-[10px] text-gray-500 font-bold">X</span>
              <input
                type="text"
                value={Math.round(selectedLayer.x)}
                onChange={(e) => handleNumericChange('x', e.target.value)}
                className="w-full bg-transparent text-xs text-white text-right focus:outline-none font-semibold"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-black/20 border border-white/5 rounded px-2 py-1">
              <span className="text-[10px] text-gray-500 font-bold">Y</span>
              <input
                type="text"
                value={Math.round(selectedLayer.y)}
                onChange={(e) => handleNumericChange('y', e.target.value)}
                className="w-full bg-transparent text-xs text-white text-right focus:outline-none font-semibold"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-black/20 border border-white/5 rounded px-2 py-1">
              <span className="text-[10px] text-gray-500 font-bold">W</span>
              <input
                type="text"
                value={Math.round(selectedLayer.width)}
                onChange={(e) => handleNumericChange('width', e.target.value)}
                className="w-full bg-transparent text-xs text-white text-right focus:outline-none font-semibold"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-black/20 border border-white/5 rounded px-2 py-1">
              <span className="text-[10px] text-gray-500 font-bold">H</span>
              <input
                type="text"
                value={Math.round(selectedLayer.height)}
                onChange={(e) => handleNumericChange('height', e.target.value)}
                className="w-full bg-transparent text-xs text-white text-right focus:outline-none font-semibold"
              />
            </div>
          </div>
          
          {/* Rotation scale */}
          <div className="flex items-center justify-between gap-4 mt-1">
            <span className="text-[10px] text-gray-400 font-bold uppercase">Rotation</span>
            <div className="flex items-center gap-2 flex-1">
              <input
                type="range"
                min="0"
                max="360"
                value={Math.round(selectedLayer.rotation)}
                onChange={(e) => handleNumericChange('rotation', e.target.value)}
                className="flex-grow accent-indigo-500 cursor-pointer"
              />
              <span className="text-xs text-gray-300 font-semibold w-8 text-right">{Math.round(selectedLayer.rotation)}°</span>
            </div>
          </div>
        </div>

        <div className="h-[1px] bg-white/5" />

        {/* Text styling specific controls */}
        {isText && (
          <div className="flex flex-col gap-4">
            <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block -mb-2">Typography</label>
            
            {/* Font Family selector */}
            <div className="flex flex-col gap-1">
              <span className="text-[9px] text-gray-500 font-bold uppercase">Font Family</span>
              <select
                value={textLayer.fontFamily}
                onChange={(e) => handleStringChange('fontFamily', e.target.value)}
                className="glass-input text-xs font-semibold bg-slate-950"
              >
                {[
                  { value: 'AlibabaPuHuiTi3Black', label: '阿里巴巴普惠体 Black' },
                  { value: 'Impact', label: 'Impact' },
                  { value: 'Arial', label: 'Arial' },
                  { value: 'Times New Roman', label: 'Times New Roman' },
                  { value: 'Georgia', label: 'Georgia' },
                  { value: 'Courier New', label: 'Courier New' },
                  { value: 'Trebuchet MS', label: 'Trebuchet MS' },
                  { value: 'Verdana', label: 'Verdana' },
                  { value: 'Outfit', label: 'Outfit' },
                  { value: 'Inter', label: 'Inter' },
                ].map(f => (
                  <option key={f.value} value={f.value} style={{ fontFamily: f.value }}>{f.label}</option>
                ))}
              </select>
            </div>



            {/* Font Size slider */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] text-gray-500 font-bold uppercase">Font Size</span>
              <div className="flex items-center gap-2 flex-1 max-w-[150px]">
                <input
                  type="range"
                  min="12"
                  max="200"
                  value={textLayer.fontSize}
                  onChange={(e) => handleNumericChange('fontSize', e.target.value)}
                  className="flex-grow accent-indigo-500 cursor-pointer"
                />
                <span className="text-xs text-gray-300 font-semibold w-8 text-right">{textLayer.fontSize}px</span>
              </div>
            </div>

            {/* Formatting row */}
            <div className="flex gap-1 bg-black/30 border border-white/5 rounded-lg p-0.5 self-start">
              <button
                onClick={() => handleStringChange('fontWeight', textLayer.fontWeight === 'bold' ? 'normal' : 'bold')}
                className={`p-1.5 rounded transition-all cursor-pointer ${
                  textLayer.fontWeight === 'bold' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-white'
                }`}
                title="Bold"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleStringChange('fontStyle', textLayer.fontStyle === 'italic' ? 'normal' : 'italic')}
                className={`p-1.5 rounded transition-all cursor-pointer ${
                  textLayer.fontStyle === 'italic' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-white'
                }`}
                title="Italic"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleStringChange('textDecoration', textLayer.textDecoration === 'underline' ? 'none' : 'underline')}
                className={`p-1.5 rounded transition-all cursor-pointer ${
                  textLayer.textDecoration === 'underline' ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-white'
                }`}
                title="Underline"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Horizontal Alignment */}
            <div className="flex items-center justify-between">
              <span className="text-[9px] text-gray-500 font-bold uppercase">Alignment</span>
              <div className="flex bg-black/30 border border-white/5 rounded-lg p-0.5">
                {(['left', 'center', 'right'] as const).map(align => (
                  <button
                    key={align}
                    onClick={() => handleStringChange('align', align)}
                    className={`p-1.5 rounded transition-all cursor-pointer ${
                      textLayer.align === align ? 'bg-indigo-600 text-white shadow' : 'text-gray-400 hover:text-white'
                    }`}
                  >
                    {align === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
                    {align === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
                    {align === 'right' && <AlignRight className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Colors (Fill and Outline) */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <span className="text-[9px] text-gray-500 font-bold uppercase">Text Color</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={textLayer.fill}
                    onChange={(e) => handleStringChange('fill', e.target.value)}
                    className="w-7 h-7 rounded border border-white/10 cursor-pointer bg-transparent shrink-0"
                  />
                  <input
                    type="text"
                    value={textLayer.fill}
                    onChange={(e) => handleStringChange('fill', e.target.value)}
                    className="w-full bg-black/20 border border-white/5 rounded px-1.5 py-0.5 text-[10px] text-white focus:outline-none font-mono"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[9px] text-gray-500 font-bold uppercase">Stroke Outline</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={textLayer.stroke}
                    onChange={(e) => handleStringChange('stroke', e.target.value)}
                    className="w-7 h-7 rounded border border-white/10 cursor-pointer bg-transparent shrink-0"
                  />
                  <input
                    type="text"
                    value={textLayer.stroke}
                    onChange={(e) => handleStringChange('stroke', e.target.value)}
                    className="w-full bg-black/20 border border-white/5 rounded px-1.5 py-0.5 text-[10px] text-white focus:outline-none font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Stroke Thickness outline */}
            <div className="flex items-center justify-between gap-4">
              <span className="text-[9px] text-gray-500 font-bold uppercase">Outline Thickness</span>
              <div className="flex items-center gap-2 flex-1 max-w-[130px]">
                <input
                  type="range"
                  min="0"
                  max="15"
                  value={textLayer.strokeWidth}
                  onChange={(e) => handleNumericChange('strokeWidth', e.target.value)}
                  className="flex-grow accent-indigo-500 cursor-pointer"
                />
                <span className="text-xs text-gray-300 font-semibold w-6 text-right">{textLayer.strokeWidth}px</span>
              </div>
            </div>

            {/* Shadow Controllers */}
            <div className="flex flex-col gap-2 bg-black/10 border border-white/5 rounded-lg p-2.5">
              <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-1">Text Shadow Glow</span>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] text-gray-500">Blur Radius</span>
                <input
                  type="range"
                  min="0"
                  max="30"
                  value={textLayer.shadowBlur}
                  onChange={(e) => handleNumericChange('shadowBlur', e.target.value)}
                  className="w-24 accent-indigo-500 cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] text-gray-500">Offset X</span>
                <input
                  type="range"
                  min="-20"
                  max="20"
                  value={textLayer.shadowOffsetX}
                  onChange={(e) => handleNumericChange('shadowOffsetX', e.target.value)}
                  className="w-24 accent-indigo-500 cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] text-gray-500">Offset Y</span>
                <input
                  type="range"
                  min="-20"
                  max="20"
                  value={textLayer.shadowOffsetY}
                  onChange={(e) => handleNumericChange('shadowOffsetY', e.target.value)}
                  className="w-24 accent-indigo-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="h-[1px] bg-white/5" />

            {/* Background Badge Settings */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Background Badge</span>
                <label className="relative inline-flex items-center cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={textLayer.backgroundEnabled ?? false}
                    onChange={(e) => handleStringChange('backgroundEnabled', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4 bg-gray-800 rounded-full peer peer-focus:ring-0 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-gray-400 after:border-gray-600 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-600 peer-checked:after:bg-white peer-checked:after:border-white relative"></div>
                </label>
              </div>

              {textLayer.backgroundEnabled && (
                <div className="flex flex-col gap-3 animate-in fade-in slide-in-from-top-1 duration-150">
                  {/* Background Color */}
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Badge Color</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={textLayer.backgroundColor || '#FFE033'}
                        onChange={(e) => handleStringChange('backgroundColor', e.target.value)}
                        className="w-7 h-7 rounded border border-white/10 cursor-pointer bg-transparent shrink-0"
                      />
                      <input
                        type="text"
                        value={textLayer.backgroundColor || '#FFE033'}
                        onChange={(e) => handleStringChange('backgroundColor', e.target.value)}
                        className="w-full bg-black/20 border border-white/5 rounded px-1.5 py-0.5 text-[10px] text-white focus:outline-none font-mono"
                      />
                    </div>
                  </div>

                  {/* Border Radius */}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Corner Radius</span>
                    <div className="flex items-center gap-2 flex-1 max-w-[130px]">
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={textLayer.borderRadius ?? 24}
                        onChange={(e) => handleNumericChange('borderRadius', e.target.value)}
                        className="flex-grow accent-indigo-500 cursor-pointer"
                      />
                      <span className="text-xs text-gray-300 font-semibold w-8 text-right">{textLayer.borderRadius ?? 24}px</span>
                    </div>
                  </div>

                  {/* Padding */}
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-[9px] text-gray-500 font-bold uppercase">Padding</span>
                    <div className="flex items-center gap-2 flex-1 max-w-[130px]">
                      <input
                        type="range"
                        min="0"
                        max="120"
                        value={textLayer.padding ?? 32}
                        onChange={(e) => handleNumericChange('padding', e.target.value)}
                        className="flex-grow accent-indigo-500 cursor-pointer"
                      />
                      <span className="text-xs text-gray-300 font-semibold w-8 text-right">{textLayer.padding ?? 32}px</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

        {/* Image layer specific controls */}
        {!isText && (
          <div className="flex flex-col gap-4">
            <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block -mb-2">Image Style</label>
            
            {/* Flip actions */}
            <div className="flex items-center justify-between">
              <span className="text-[9px] text-gray-500 font-bold uppercase">Transform</span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleStringChange('flipX', !(selectedLayer as any).flipX)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 bg-white/5 border border-white/5 text-gray-300 hover:text-white rounded-lg text-xs font-semibold cursor-pointer hover:bg-white/10 ${
                    (selectedLayer as any).flipX ? 'bg-indigo-600 border-indigo-500 text-white' : ''
                  }`}
                >
                  <FlipHorizontal className="w-3.5 h-3.5" />
                  <span>Flip X</span>
                </button>
                <button
                  onClick={() => handleStringChange('flipY', !(selectedLayer as any).flipY)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 bg-white/5 border border-white/5 text-gray-300 hover:text-white rounded-lg text-xs font-semibold cursor-pointer hover:bg-white/10 ${
                    (selectedLayer as any).flipY ? 'bg-indigo-600 border-indigo-500 text-white' : ''
                  }`}
                >
                  <FlipVertical className="w-3.5 h-3.5" />
                  <span>Flip Y</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="h-[1px] bg-white/5" />

        {/* Opacity slider */}
        <div className="flex items-center justify-between gap-4">
          <span className="text-[10px] text-gray-400 font-bold uppercase">Opacity</span>
          <div className="flex items-center gap-2 flex-1">
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={selectedLayer.opacity}
              onChange={(e) => handleNumericChange('opacity', e.target.value)}
              className="flex-grow accent-indigo-500 cursor-pointer"
            />
            <span className="text-xs text-gray-300 font-semibold w-8 text-right">{Math.round(selectedLayer.opacity * 100)}%</span>
          </div>
        </div>

        <div className="h-[1px] bg-white/5" />

        {/* Layer Depth Z-indexing controls */}
        <div className="flex flex-col gap-2.5">
          <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Depth Order</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => moveLayerOrder(selectedLayer.id, 'up')}
              className="flex items-center justify-center gap-1 px-2 py-1.5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold rounded-lg border border-white/5 cursor-pointer transition-all"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Bring Forward</span>
            </button>
            <button
              onClick={() => moveLayerOrder(selectedLayer.id, 'down')}
              className="flex items-center justify-center gap-1 px-2 py-1.5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold rounded-lg border border-white/5 cursor-pointer transition-all"
            >
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Send Backward</span>
            </button>
            <button
              onClick={() => moveLayerOrder(selectedLayer.id, 'top')}
              className="flex items-center justify-center gap-1 px-2 py-1.5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold rounded-lg border border-white/5 cursor-pointer transition-all"
            >
              <ChevronsUp className="w-3.5 h-3.5" />
              <span>Bring to Front</span>
            </button>
            <button
              onClick={() => moveLayerOrder(selectedLayer.id, 'bottom')}
              className="flex items-center justify-center gap-1 px-2 py-1.5 bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white text-xs font-bold rounded-lg border border-white/5 cursor-pointer transition-all"
            >
              <ChevronsDown className="w-3.5 h-3.5" />
              <span>Send to Back</span>
            </button>
          </div>
        </div>

      </div>
    </aside>
  );
};
