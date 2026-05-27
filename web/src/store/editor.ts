import { create } from 'zustand';
import type { CLIConfig, ImageNode } from '../../../src/shared/types.js';

export type LayerType = 'image' | 'text';

export interface BaseLayer {
  id: string;
  type: LayerType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  path: string; // relative to inputDir
  flipX: boolean;
  flipY: boolean;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  fill: string;
  fontWeight: string; // 'normal' | 'bold'
  fontStyle: string; // 'normal' | 'italic'
  textDecoration: string; // 'none' | 'underline'
  align: 'left' | 'center' | 'right';
  stroke: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  shadowOpacity: number;
  lineHeight: number;
  // Background Box properties
  backgroundEnabled?: boolean;
  backgroundColor?: string;
  borderRadius?: number;
  padding?: number;
  paddingX?: number;
  paddingY?: number;
}

export type Layer = ImageLayer | TextLayer;

interface EditorState {
  // Core configs
  config: CLIConfig | null;
  tree: ImageNode[];
  isEditingStarted: boolean;
  isDirty: boolean;

  // Canvas details
  canvasWidth: number;
  canvasHeight: number;
  aspectRatio: '1:1' | '9:16' | '16:9' | '3:4' | 'custom';

  // Active layers
  layers: Layer[];
  selectedLayerId: string | null;

  // History tracking
  history: Layer[][];
  historyIndex: number;

  // Actions
  setConfig: (config: CLIConfig) => void;
  setTree: (tree: ImageNode[]) => void;
  setCanvasSize: (width: number, height: number) => void;
  setAspectRatio: (ratio: '1:1' | '9:16' | '16:9' | '3:4' | 'custom') => void;
  
  // Layer CRUD
  addLayer: (layer: Omit<ImageLayer, 'id'> | Omit<TextLayer, 'id'>) => void;
  updateLayer: (id: string, updates: Partial<ImageLayer> & Partial<TextLayer>) => void;
  deleteLayer: (id: string) => void;
  selectLayer: (id: string | null) => void;
  moveLayerOrder: (id: string, direction: 'up' | 'down' | 'top' | 'bottom') => void;
  
  // History Actions
  saveHistory: () => void;
  undo: () => void;
  redo: () => void;

  // Clean trigger
  setEditingStarted: () => void;
  setDirty: (dirty: boolean) => void;
}

// Deep clone helper
const clone = <T>(obj: T): T => JSON.parse(JSON.stringify(obj));

export const useEditorStore = create<EditorState>((set, get) => ({
  config: null,
  tree: [],
  isEditingStarted: false,
  isDirty: false,

  canvasWidth: 1920,
  canvasHeight: 1080,
  aspectRatio: '16:9',

  layers: [],
  selectedLayerId: null,

  history: [[]],
  historyIndex: 0,

  setConfig: (config) => set({ config }),
  setTree: (tree) => set({ tree }),

  setCanvasSize: (width, height) => {
    set({ canvasWidth: width, canvasHeight: height, isDirty: true });
    get().saveHistory();
  },

  setAspectRatio: (ratio) => {
    let width = 1920;
    let height = 1080;

    switch (ratio) {
      case '1:1':
        width = 1080; height = 1080;
        break;
      case '9:16':
        width = 1080; height = 1920;
        break;
      case '16:9':
        width = 1920; height = 1080;
        break;
      case '3:4':
        width = 1080; height = 1440;
        break;
      case 'custom':
        // Keep existing dimensions
        width = get().canvasWidth;
        height = get().canvasHeight;
        break;
    }

    set({ aspectRatio: ratio, canvasWidth: width, canvasHeight: height, isDirty: true });
    get().saveHistory();
  },

  addLayer: (layerData) => {
    const id = `${layerData.type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const newLayer = { ...layerData, id } as Layer;

    set((state) => {
      const newLayers = [...state.layers, newLayer];
      return {
        layers: newLayers,
        selectedLayerId: id,
        isDirty: true,
      };
    });
    get().saveHistory();
    get().setEditingStarted();
  },

  updateLayer: (id, updates) => {
    set((state) => {
      const newLayers = state.layers.map((l) => {
        if (l.id === id) {
          return { ...l, ...updates } as Layer;
        }
        return l;
      });
      return {
        layers: newLayers,
        isDirty: true,
      };
    });
  },

  deleteLayer: (id) => {
    set((state) => {
      const newLayers = state.layers.filter((l) => l.id !== id);
      const nextSelected = state.selectedLayerId === id ? null : state.selectedLayerId;
      return {
        layers: newLayers,
        selectedLayerId: nextSelected,
        isDirty: true,
      };
    });
    get().saveHistory();
  },

  selectLayer: (id) => set({ selectedLayerId: id }),

  moveLayerOrder: (id, direction) => {
    set((state) => {
      const layers = [...state.layers];
      const index = layers.findIndex((l) => l.id === id);
      if (index === -1) return {};

      const layer = layers[index];
      layers.splice(index, 1); // remove from current position

      if (direction === 'up') {
        const targetIndex = Math.min(index + 1, layers.length);
        layers.splice(targetIndex, 0, layer);
      } else if (direction === 'down') {
        const targetIndex = Math.max(index - 1, 0);
        layers.splice(targetIndex, 0, layer);
      } else if (direction === 'top') {
        layers.push(layer);
      } else if (direction === 'bottom') {
        layers.unshift(layer);
      }

      return {
        layers,
        isDirty: true,
      };
    });
    get().saveHistory();
  },

  saveHistory: () => {
    const { layers, history, historyIndex } = get();
    // Slice off redone steps if any
    const activeHistory = history.slice(0, historyIndex + 1);
    
    // Check if the layer state actually changed
    const currentSnapshot = activeHistory[activeHistory.length - 1];
    if (JSON.stringify(currentSnapshot) === JSON.stringify(layers)) {
      return; // No actual change
    }

    set({
      history: [...activeHistory, clone(layers)],
      historyIndex: activeHistory.length,
    });
  },

  undo: () => {
    const { historyIndex, history } = get();
    if (historyIndex > 0) {
      const nextIndex = historyIndex - 1;
      set({
        layers: clone(history[nextIndex]),
        historyIndex: nextIndex,
        selectedLayerId: null, // clear selection during undo for safety
      });
    }
  },

  redo: () => {
    const { historyIndex, history } = get();
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      set({
        layers: clone(history[nextIndex]),
        historyIndex: nextIndex,
        selectedLayerId: null,
      });
    }
  },

  setEditingStarted: () => {
    if (!get().isEditingStarted) {
      set({ isEditingStarted: true });
      // Send initial edit flag to API
      fetch('/api/editing-started', { method: 'POST' }).catch(() => {});
    }
  },

  setDirty: (dirty) => set({ isDirty: dirty }),
}));
