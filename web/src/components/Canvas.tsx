import React, { useRef, useState, useEffect } from 'react';
import { Stage, Layer as KonvaLayer, Group, Rect, Image as KonvaImage, Text, Transformer, Line } from 'react-konva';
import { useEditorStore } from '../store/editor.js';
import type { ImageLayer, TextLayer } from '../store/editor.js';

const CanvasImage: React.FC<{
  layer: ImageLayer;
  onSelect: () => void;
  onDragMove: (e: any) => void;
  onDragEnd: (e: any) => void;
  onTransformEnd: (e: any) => void;
}> = ({ layer, onSelect, onDragMove, onDragEnd, onTransformEnd }) => {
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const shapeRef = useRef<any>(null);

  useEffect(() => {
    const img = new Image();
    img.src = `/api/image/${encodeURIComponent(layer.path)}`;
    img.onload = () => {
      setImage(img);
    };
  }, [layer.path]);

  const flipX = layer.flipX ?? false;
  const flipY = layer.flipY ?? false;

  return (
    <>
      <KonvaImage
        ref={shapeRef}
        image={image || undefined}
        x={layer.x}
        y={layer.y}
        width={layer.width}
        height={layer.height}
        rotation={layer.rotation}
        opacity={layer.opacity}
        scaleX={flipX ? -1 : 1}
        offsetX={flipX ? layer.width : 0}
        scaleY={flipY ? -1 : 1}
        offsetY={flipY ? layer.height : 0}
        draggable
        id={layer.id}
        onClick={onSelect}
        onTap={onSelect}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onTransformEnd={onTransformEnd}
      />
    </>
  );
};

const CanvasText: React.FC<{
  layer: TextLayer;
  onSelect: () => void;
  onDragMove: (e: any) => void;
  onDragEnd: (e: any) => void;
  onTransformEnd: (e: any) => void;
  onDblClick: () => void;
  isEditing: boolean;
}> = ({ layer, onSelect, onDragMove, onDragEnd, onTransformEnd, onDblClick, isEditing }) => {
  const shapeRef = useRef<any>(null);
  const textRef = useRef<any>(null);
  const { updateLayer } = useEditorStore();

  const paddingX = layer.backgroundEnabled
    ? (layer.paddingX !== undefined ? layer.paddingX : (layer.padding !== undefined ? layer.padding : 60))
    : 0;
  const paddingY = layer.backgroundEnabled
    ? (layer.paddingY !== undefined ? layer.paddingY : (layer.padding !== undefined ? layer.padding : 60))
    : 0;

  useEffect(() => {
    if (layer.backgroundEnabled && textRef.current) {
      // With padding={0} on Text node, width/height represents the exact text bounding box size
      const textWidth = textRef.current.width() + paddingX * 2;
      const textHeight = textRef.current.height() + paddingY * 2;

      if (Math.abs(layer.width - textWidth) > 1 || Math.abs(layer.height - textHeight) > 1) {
        const dx = (textWidth - layer.width) / 2;
        const dy = (textHeight - layer.height) / 2;

        // Use setTimeout to avoid updating state during rendering phase
        setTimeout(() => {
          updateLayer(layer.id, {
            width: textWidth,
            height: textHeight,
            x: layer.x - dx,
            y: layer.y - dy,
          });
        }, 0);
      }
    }
  }, [layer.text, layer.fontSize, layer.fontFamily, layer.lineHeight, paddingX, paddingY, layer.backgroundEnabled, layer.width, layer.height]);

  return (
    <Group
      ref={shapeRef}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation}
      draggable
      id={layer.id}
      onClick={onSelect}
      onTap={onSelect}
      onDblClick={onDblClick}
      onDblTap={onDblClick}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
      opacity={isEditing ? 0 : layer.opacity}
    >
      {layer.backgroundEnabled && (
        <Rect
          x={0}
          y={0}
          width={layer.width}
          height={layer.height}
          fill={layer.backgroundColor || '#fff353'}
          cornerRadius={layer.borderRadius !== undefined ? layer.borderRadius : 24}
          opacity={layer.opacity}
        />
      )}
      <Text
        ref={textRef}
        x={paddingX}
        y={paddingY}
        width={layer.backgroundEnabled ? undefined : layer.width}
        height={layer.backgroundEnabled ? undefined : layer.height}
        text={layer.text}
        opacity={layer.opacity}
        fontSize={layer.fontSize}
        fontFamily={`"${layer.fontFamily}"`}
        fill={layer.fill}
        fontStyle={`${layer.fontWeight === 'bold' ? 'bold ' : ''}${layer.fontStyle === 'italic' ? 'italic' : ''}`.trim() || 'normal'}
        textDecoration={layer.textDecoration}
        align={layer.align}
        verticalAlign="middle"
        stroke={layer.stroke}
        strokeWidth={layer.strokeWidth}
        shadowColor={layer.shadowColor}
        shadowBlur={layer.shadowBlur}
        shadowOffsetX={layer.shadowOffsetX}
        shadowOffsetY={layer.shadowOffsetY}
        shadowOpacity={layer.shadowOpacity}
        lineHeight={layer.lineHeight}
        padding={0} // Padding is handled via x/y offsets of Text and size calculation
      />
    </Group>
  );
};

interface CanvasProps {
  setStageRef: (ref: any) => void;
}

export const Canvas: React.FC<CanvasProps> = ({ setStageRef }) => {
  const {
    canvasWidth,
    canvasHeight,
    layers,
    selectedLayerId,
    selectLayer,
    updateLayer,
    addLayer,
    deleteLayer,
    saveHistory,
  } = useEditorStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<any>(null);
  const transformerRef = useRef<any>(null);

  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [isDragOver, setIsDragOver] = useState(false);

  // Text double click editing states
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [tempText, setTempText] = useState('');
  const [originalText, setOriginalText] = useState('');

  const handleStartEdit = (layer: TextLayer) => {
    setEditingLayerId(layer.id);
    setTempText(layer.text);
    setOriginalText(layer.text);
  };

  const handleCancelEdit = (id: string) => {
    updateLayer(id, { text: originalText });
    setEditingLayerId(null);
  };

  const handleFinishEdit = () => {
    saveHistory();
    setEditingLayerId(null);
  };

  // Snapping guidelines state
  const [guidelines, setGuidelines] = useState<{
    vLines: number[];
    hLines: number[];
  }>({ vLines: [], hLines: [] });

  // Listen for global delete/backspace keys to delete selected layer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable ||
        editingLayerId
      ) {
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerId) {
        e.preventDefault();
        deleteLayer(selectedLayerId);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedLayerId, deleteLayer, editingLayerId]);

  // Redraw canvas when layers change to pick up any font updates
  useEffect(() => {
    // Font is already loaded via FontFace API in main.tsx before React mounts.
    // We still call batchDraw on layer changes to ensure canvas stays in sync.
    if (stageRef.current) {
      stageRef.current.batchDraw();
    }
  }, [layers]);

  // Sync stage reference with parent (TopBar needs it to run stage.toDataURL)
  useEffect(() => {
    if (stageRef.current) {
      setStageRef(stageRef.current);
    }
  }, [stageRef.current]);

  // Adjust canvas scaling to fit inside container
  const updateContainerSize = () => {
    if (containerRef.current) {
      setContainerSize({
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight,
      });
    }
  };

  useEffect(() => {
    updateContainerSize();
    window.addEventListener('resize', updateContainerSize);
    return () => window.removeEventListener('resize', updateContainerSize);
  }, []);

  // Update Transformer nodes whenever selection changes
  useEffect(() => {
    if (transformerRef.current && stageRef.current) {
      if (selectedLayerId) {
        const selectedNode = stageRef.current.findOne(`#${selectedLayerId}`);
        if (selectedNode) {
          transformerRef.current.nodes([selectedNode]);
          transformerRef.current.getLayer().batchDraw();
          return;
        }
      }
      transformerRef.current.nodes([]);
    }
  }, [selectedLayerId, layers]);

  // Canvas scaling ratio
  const scale = Math.min(
    (containerSize.width - 40) / canvasWidth,
    (containerSize.height - 40) / canvasHeight
  );

  // Snapping and align logic on dragging
  const handleDragMove = (e: any) => {
    const node = e.target;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    const width = node.width() * scaleX;
    const height = node.height() * scaleY;
    
    const x = node.x();
    const y = node.y();

    const snapThreshold = 15;
    const vLines: number[] = [];
    const hLines: number[] = [];

    const objectLeft = x;
    const objectCenterX = x + width / 2;
    const objectRight = x + width;

    const objectTop = y;
    const objectCenterY = y + height / 2;
    const objectBottom = y + height;

    let newX = x;
    let newY = y;
    let snappedX = false;
    let snappedY = false;

    // Snap to Canvas Vertical Center
    if (Math.abs(objectCenterX - canvasWidth / 2) < snapThreshold) {
      newX = canvasWidth / 2 - width / 2;
      vLines.push(canvasWidth / 2);
      snappedX = true;
    }
    // Snap to Canvas Left Edge
    if (!snappedX && Math.abs(objectLeft - 0) < snapThreshold) {
      newX = 0;
      vLines.push(0);
      snappedX = true;
    }
    // Snap to Canvas Right Edge
    if (!snappedX && Math.abs(objectRight - canvasWidth) < snapThreshold) {
      newX = canvasWidth - width;
      vLines.push(canvasWidth);
      snappedX = true;
    }

    // Snap to Canvas Horizontal Center
    if (Math.abs(objectCenterY - canvasHeight / 2) < snapThreshold) {
      newY = canvasHeight / 2 - height / 2;
      hLines.push(canvasHeight / 2);
      snappedY = true;
    }
    // Snap to Canvas Top Edge
    if (!snappedY && Math.abs(objectTop - 0) < snapThreshold) {
      newY = 0;
      hLines.push(0);
      snappedY = true;
    }
    // Snap to Canvas Bottom Edge
    if (!snappedY && Math.abs(objectBottom - canvasHeight) < snapThreshold) {
      newY = canvasHeight - height;
      hLines.push(canvasHeight);
      snappedY = true;
    }

    node.x(newX);
    node.y(newY);

    setGuidelines({ vLines, hLines });
  };

  const handleDragEnd = (id: string, e: any) => {
    setGuidelines({ vLines: [], hLines: [] }); // Clear guides
    updateLayer(id, {
      x: e.target.x(),
      y: e.target.y(),
    });
    saveHistory();
  };

  const handleTransformEnd = (id: string, e: any) => {
    const node = e.target;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    // Reset scales on the node to 1, apply values to width/height instead
    node.scaleX(1);
    node.scaleY(1);

    updateLayer(id, {
      x: node.x(),
      y: node.y(),
      width: Math.max(10, node.width() * scaleX),
      height: Math.max(10, node.height() * scaleY),
      rotation: node.rotation(),
    });
    saveHistory();
  };

  // Drag and Drop files onto Canvas
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const relativePath = e.dataTransfer.getData('text/plain');
    if (!relativePath) return;

    if (stageRef.current && containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();
      
      // Calculate coordinates relative to container offset
      const clientX = e.clientX - containerRect.left;
      const clientY = e.clientY - containerRect.top;

      // Adjust coordinates according to active canvas scaling
      const centerX = containerSize.width / 2;
      const centerY = containerSize.height / 2;
      
      const canvasLeft = centerX - (canvasWidth * scale) / 2;
      const canvasTop = centerY - (canvasHeight * scale) / 2;

      const dropX = (clientX - canvasLeft) / scale;
      const dropY = (clientY - canvasTop) / scale;

      addLayer({
        type: 'image',
        path: relativePath,
        x: dropX - 150,
        y: dropY - 150,
        width: 300,
        height: 300,
        rotation: 0,
        opacity: 1,
        flipX: false,
        flipY: false,
      });
    }
  };

  // Deselect on clicking stage backdrop
  const handleStageClick = (e: any) => {
    if (e.target === e.target.getStage() || e.target.name() === 'background-rect') {
      selectLayer(null);
    }
  };

  // Background rendering details
  const backgroundProps = { fill: '#121212' };

  return (
    <div
      ref={containerRef}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex-1 relative flex items-center justify-center checkerboard-bg overflow-hidden p-6 transition-all ${
        isDragOver ? 'drag-over-canvas' : ''
      }`}
    >
      <div
        style={{
          width: canvasWidth,
          height: canvasHeight,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          transition: 'transform 0.1s ease-out',
        }}
        className="shadow-2xl relative select-none shrink-0"
      >
        <Stage
          ref={stageRef}
          width={canvasWidth}
          height={canvasHeight}
          onClick={handleStageClick}
          onTap={handleStageClick}
        >
          <KonvaLayer>
            {/* Design canvas background */}
            <Rect
              name="background-rect"
              x={0}
              y={0}
              width={canvasWidth}
              height={canvasHeight}
              {...backgroundProps}
            />

            {/* Design layers */}
            {layers.map((layer) => {
              if (layer.type === 'image') {
                return (
                  <CanvasImage
                    key={layer.id}
                    layer={layer as ImageLayer}
                    onSelect={() => selectLayer(layer.id)}
                    onDragMove={handleDragMove}
                    onDragEnd={(e) => handleDragEnd(layer.id, e)}
                    onTransformEnd={(e) => handleTransformEnd(layer.id, e)}
                  />
                );
              } else if (layer.type === 'text') {
                return (
                  <CanvasText
                    key={layer.id}
                    layer={layer as TextLayer}
                    onSelect={() => selectLayer(layer.id)}
                    onDragMove={handleDragMove}
                    onDragEnd={(e) => handleDragEnd(layer.id, e)}
                    onTransformEnd={(e) => handleTransformEnd(layer.id, e)}
                    onDblClick={() => handleStartEdit(layer as TextLayer)}
                    isEditing={layer.id === editingLayerId}
                  />
                );
              }
              return null;
            })}

            {/* Snap Guidelines */}
            {guidelines.vLines.map((x, i) => (
              <Line
                key={`v-${i}`}
                points={[x, 0, x, canvasHeight]}
                stroke="#ff4d4f"
                strokeWidth={1.5}
                dash={[6, 4]}
              />
            ))}
            {guidelines.hLines.map((y, i) => (
              <Line
                key={`h-${i}`}
                points={[0, y, canvasWidth, y]}
                stroke="#ff4d4f"
                strokeWidth={1.5}
                dash={[6, 4]}
              />
            ))}

            {/* Transformer Selection box */}
            <Transformer
              ref={transformerRef}
              boundBoxFunc={(oldBox, newBox) => {
                // Prevent scaling elements to dimensions smaller than 5x5
                if (newBox.width < 5 || newBox.height < 5) {
                  return oldBox;
                }
                return newBox;
              }}
              anchorCornerRadius={3}
              anchorSize={8}
              anchorFill="#6366f1"
              anchorStroke="#ffffff"
              borderStroke="#6366f1"
              borderStrokeWidth={1.5}
            />
          </KonvaLayer>
        </Stage>

        {/* Textarea In-place Editor */}
        {editingLayerId && (() => {
          const editingLayer = layers.find(l => l.id === editingLayerId) as TextLayer;
          if (!editingLayer) return null;

          const paddingX = editingLayer.backgroundEnabled
            ? (editingLayer.paddingX !== undefined ? editingLayer.paddingX : (editingLayer.padding !== undefined ? editingLayer.padding : 60))
            : 0;
          const paddingY = editingLayer.backgroundEnabled
            ? (editingLayer.paddingY !== undefined ? editingLayer.paddingY : (editingLayer.padding !== undefined ? editingLayer.padding : 60))
            : 0;

          return (
            <textarea
              autoFocus
              style={{
                position: 'absolute',
                left: editingLayer.x,
                top: editingLayer.y,
                width: editingLayer.width,
                height: editingLayer.height,
                fontSize: `${editingLayer.fontSize}px`,
                fontFamily: editingLayer.fontFamily,
                lineHeight: editingLayer.lineHeight,
                color: editingLayer.fill,
                textAlign: editingLayer.align,
                background: editingLayer.backgroundEnabled ? (editingLayer.backgroundColor || '#fff353') : 'transparent',
                border: 'none',
                outline: 'none',
                resize: 'none',
                overflow: 'hidden',
                paddingLeft: `${paddingX}px`,
                paddingRight: `${paddingX}px`,
                paddingTop: `${paddingY}px`,
                paddingBottom: `${paddingY}px`,
                borderRadius: editingLayer.backgroundEnabled ? `${editingLayer.borderRadius ?? 24}px` : '0',
                boxSizing: 'border-box',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                margin: 0,
                zIndex: 1000,
                fontStyle: editingLayer.fontStyle,
                fontWeight: editingLayer.fontWeight === 'bold' ? 'bold' : 'normal',
                textDecoration: editingLayer.textDecoration,
              }}
              value={tempText}
              onChange={(e) => {
                setTempText(e.target.value);
                updateLayer(editingLayer.id, { text: e.target.value });
              }}
              onBlur={() => handleFinishEdit()}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  handleCancelEdit(editingLayer.id);
                } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  handleFinishEdit();
                }
              }}
            />
          );
        })()}
      </div>
      
      {/* Top layer indicator overlay for drag states */}
      {isDragOver && (
        <div className="absolute inset-0 bg-indigo-600/10 pointer-events-none flex items-center justify-center border-4 border-dashed border-indigo-500 m-4 rounded-xl backdrop-blur-[2px]">
          <div className="px-6 py-3 bg-slate-900/90 border border-white/10 rounded-xl shadow-2xl flex flex-col items-center gap-2">
            <span className="text-xl">📥</span>
            <span className="text-xs font-bold text-white uppercase tracking-wider">Drop to add image here</span>
          </div>
        </div>
      )}
    </div>
  );
};
