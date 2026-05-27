import React, { useState, useEffect } from 'react';
import { fetchTree } from '../lib/api.js';
import type { ImageNode } from '../../../src/shared/types.js';
import { useEditorStore } from '../store/editor.js';
import { 
  Folder, 
  FolderOpen, 
  ChevronRight, 
  ChevronDown,
  RefreshCw,
  Search,
  Image as ImageIcon
} from 'lucide-react';

interface FileNodeProps {
  node: ImageNode;
  depth: number;
}

const FileImageCard: React.FC<{ node: ImageNode }> = ({ node }) => {
  const { addLayer, canvasWidth, canvasHeight } = useEditorStore();
  const thumbUrl = `/api/thumbnail/${encodeURIComponent(node.path)}?w=160`;

  const handleDoubleClick = () => {
    addLayer({
      type: 'image',
      path: node.path,
      x: canvasWidth / 2 - 200,
      y: canvasHeight / 2 - 200,
      width: 400,
      height: 400,
      rotation: 0,
      opacity: 1,
      flipX: false,
      flipY: false,
    });
  };

  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', node.path);
    e.dataTransfer.effectAllowed = 'copy';
    
    const dragPreview = document.createElement('div');
    dragPreview.className = 'px-3 py-1.5 bg-indigo-600 text-white font-bold text-xs rounded-lg border border-indigo-400 absolute -top-10 left-0 shadow-lg';
    dragPreview.innerText = node.name;
    document.body.appendChild(dragPreview);
    e.dataTransfer.setDragImage(dragPreview, 0, 0);
    setTimeout(() => document.body.removeChild(dragPreview), 0);
  };

  return (
    <div 
      onDoubleClick={handleDoubleClick}
      onDragStart={handleDragStart}
      draggable
      className="group relative aspect-square rounded-lg border border-white/5 bg-black/40 overflow-hidden hover:border-indigo-500/50 cursor-grab active:cursor-grabbing transition-all duration-200 shadow-md flex items-center justify-center"
      title="Double click or drag to add"
    >
      <img 
        src={thumbUrl} 
        alt="" 
        className="object-cover w-full h-full transition-transform duration-300 group-hover:scale-105" 
        loading="lazy" 
      />
      
      {/* Visual name overlay at bottom on hover */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-1.5 pt-4 opacity-0 group-hover:opacity-100 transition-opacity duration-250 pointer-events-none">
        <span className="text-[9px] text-gray-200 font-bold block truncate text-center select-none">
          {node.name}
        </span>
      </div>
    </div>
  );
};

const FileNode: React.FC<FileNodeProps> = ({ node, depth }) => {
  const [isOpen, setIsOpen] = useState(depth === 0); // Keep root open by default

  if (node.type === 'dir') {
    const directories = node.children?.filter(c => c.type === 'dir') || [];
    const files = node.children?.filter(c => c.type === 'file') || [];

    return (
      <div className="flex flex-col">
        <div 
          onClick={() => setIsOpen(!isOpen)}
          style={{ paddingLeft: `${depth * 8 + 4}px` }}
          className="flex items-center gap-1.5 py-2 px-2 hover:bg-white/5 rounded-md cursor-pointer transition-all text-gray-300 hover:text-white"
        >
          {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
          {isOpen ? <FolderOpen className="w-4 h-4 text-indigo-400 fill-indigo-400/10" /> : <Folder className="w-4 h-4 text-indigo-400 fill-indigo-400/10" />}
          <span className="text-xs font-bold select-none truncate tracking-wide">{node.name}</span>
        </div>
        
        {isOpen && (
          <div className="flex flex-col mt-0.5">
            {/* Child Directories */}
            {directories.map(child => (
              <FileNode key={child.path} node={child} depth={depth + 1} />
            ))}
            
            {/* Visual grid of files in this directory */}
            {files.length > 0 && (
              <div 
                style={{ paddingLeft: `${(depth + 1) * 8 + 4}px` }}
                className="grid grid-cols-2 gap-2 mt-1.5 mb-3 pr-2"
              >
                {files.map(child => (
                  <FileImageCard key={child.path} node={child} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // Fallback for single files at root
  return (
    <div className="w-1/2 p-1">
      <FileImageCard node={node} />
    </div>
  );
};

export const FileTree: React.FC = () => {
  const { tree, setTree } = useEditorStore();
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const refreshTree = async () => {
    setLoading(true);
    try {
      const data = await fetchTree();
      setTree(data.tree);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshTree();
  }, []);

  // Filter matching file nodes recursively
  const filterTree = (nodes: ImageNode[], query: string): ImageNode[] => {
    if (!query) return nodes;
    
    return nodes
      .map(node => {
        if (node.type === 'dir') {
          const children = filterTree(node.children || [], query);
          if (children.length > 0 || node.name.toLowerCase().includes(query.toLowerCase())) {
            return { ...node, children };
          }
        } else {
          if (node.name.toLowerCase().includes(query.toLowerCase())) {
            return node;
          }
        }
        return null;
      })
      .filter((n): n is ImageNode => n !== null);
  };

  const filteredTree = filterTree(tree, searchQuery);

  return (
    <aside className="w-64 border-r border-white/5 bg-slate-900/40 backdrop-blur-md flex flex-col h-[calc(100vh-4rem)] select-none shrink-0">
      {/* Header controls */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-3.5 h-3.5 text-indigo-400" />
          <h2 className="text-xs font-bold text-white uppercase tracking-wider">Photo Explorer</h2>
        </div>
        <button 
          onClick={refreshTree}
          disabled={loading}
          className="p-1.5 rounded hover:bg-white/5 text-gray-400 hover:text-white transition-all cursor-pointer"
          title="Refresh files"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Search Input bar */}
      <div className="px-3 pt-3 shrink-0">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 absolute left-2.5 text-gray-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-black/40 border border-white/5 rounded-lg py-1.5 pl-8 pr-3 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500/60"
            placeholder="Search images..."
          />
        </div>
      </div>

      {/* Collapsible directories and visual file grids */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-0.5">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-gray-500">
            <RefreshCw className="w-5 h-5 animate-spin text-indigo-500/60" />
            <span className="text-xs font-semibold">Reading input dir...</span>
          </div>
        ) : filteredTree.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 gap-1.5">
            <span className="text-sm">📁</span>
            <span className="text-[11px] font-semibold">No supported images found. Make sure your folder holds JPG, PNG, WEBP, or GIF.</span>
          </div>
        ) : (
          filteredTree.map(node => (
            <FileNode key={node.path} node={node} depth={0} />
          ))
        )}
      </div>
    </aside>
  );
};
