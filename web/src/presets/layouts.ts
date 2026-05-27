import type { ImageLayer } from '../store/editor.js';

export type LayoutPresetName = '3x1';

export function applyAutoLayout(
  preset: LayoutPresetName,
  imagePaths: string[],
  canvasWidth: number,
  canvasHeight: number
): Omit<ImageLayer, 'id'>[] {
  const result: Omit<ImageLayer, 'id'>[] = [];
  if (imagePaths.length === 0) return [];

  switch (preset) {
    case '3x1': {
      const cols = 3;
      const w = canvasWidth / cols;
      const h = canvasHeight;
      
      for (let i = 0; i < Math.min(imagePaths.length, 3); i++) {
        result.push({
          type: 'image',
          path: imagePaths[i],
          x: i * w,
          y: 0,
          width: w,
          height: h,
          rotation: 0,
          opacity: 1,
          flipX: false,
          flipY: false,
        });
      }
      break;
    }
  }

  return result;
}
