'use client';

import { useState, useEffect } from 'react';
import {
  Plus,
  GripVertical,
  Trash2,
  ChevronUp,
  ChevronDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import TextBlockEditor from './TextBlockEditor';
import ImageBlockEditor from './ImageBlockEditor';
import CalloutBlockEditor from './CalloutBlockEditor';
import QuestionBlockEditor from './QuestionBlockEditor';
import LibraryDocumentBlockEditor from './LibraryDocumentBlockEditor';
import CalculatorBlockEditor from './CalculatorBlockEditor';
import SliderSimulatorBlockEditor from './SliderSimulatorBlockEditor';
import BudgetAllocatorBlockEditor from './BudgetAllocatorBlockEditor';
import BiasDetectorBlockEditor from './BiasDetectorBlockEditor';
import ImageBiasDetectorBlockEditor from './ImageBiasDetectorBlockEditor';
import BranchDiagnosisBlockEditor from './BranchDiagnosisBlockEditor';
import PerspectiveSwitchBlockEditor from './PerspectiveSwitchBlockEditor';
import HotColdGuessBlockEditor from './HotColdGuessBlockEditor';
import RuleDiscoveryBlockEditor from './RuleDiscoveryBlockEditor';
import BaseRateCrowdBlockEditor from './BaseRateCrowdBlockEditor';
import JsonBlockEditor from './JsonBlockEditor';
import PairMatchBlockEditor from './PairMatchBlockEditor';
import FlipCardBlockEditor from './FlipCardBlockEditor';
import SortBucketBlockEditor from './SortBucketBlockEditor';
import ListenBlockEditor from './ListenBlockEditor';
import CustomBlockEditor from './CustomBlockEditor';
import BlockPickerModal from './BlockPickerModal';
import BlockSeparator from './BlockSeparator';
import {
  getBlockColorClasses,
  getBlockIcon,
  getBlockLabel,
  getBlockPreview,
  createEmptyBlock,
  createCustomBlockInstance,
} from './block-utils';
import type { ContentBlock, CustomBlockTypeFull, BlockEditorProps } from './types';

// Re-export types for backward compatibility
export type {
  TextBlock,
  ImageBlock,
  CalloutBlock,
  QuestionBlock,
  LibraryDocumentBlock,
  CalculatorBlock,
  SliderSimulatorBlock,
  BudgetAllocatorBlock,
  BiasDetectorBlock,
  ImageBiasDetectorBlock,
  BranchDiagnosisBlock,
  PerspectiveSwitchBlock,
  HotColdGuessBlock,
  RuleDiscoveryBlock,
  BaseRateCrowdBlock,
  PairMatchBlock,
  FlipCardBlock,
  SortBucketBlock,
  ContentBlock,
} from './types';

/** Map block type to its editor component */
// Each editor takes its own block type; a string-keyed map can't tie the key to the prop type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous component map
const BLOCK_EDITOR_MAP: Record<string, React.ComponentType<{ block: any; onChange: (b: any) => void }>> = {
  'text': TextBlockEditor,
  'image': ImageBlockEditor,
  'callout': CalloutBlockEditor,
  'question': QuestionBlockEditor,
  'library-document': LibraryDocumentBlockEditor,
  'calculator': CalculatorBlockEditor,
  'slider-simulator': SliderSimulatorBlockEditor,
  'budget-allocator': BudgetAllocatorBlockEditor,
  'bias-detector': BiasDetectorBlockEditor,
  'image-bias-detector': ImageBiasDetectorBlockEditor,
  'branch-diagnosis': BranchDiagnosisBlockEditor,
  'perspective-switch': PerspectiveSwitchBlockEditor,
  'hot-cold-guess': HotColdGuessBlockEditor,
  'rule-discovery': RuleDiscoveryBlockEditor,
  'base-rate-crowd': BaseRateCrowdBlockEditor,
  chart: JsonBlockEditor,
  experiment: JsonBlockEditor,
  'pair-match': PairMatchBlockEditor,
  'flip-card': FlipCardBlockEditor,
  'sort-bucket': SortBucketBlockEditor,
  listen: ListenBlockEditor,
  'custom': CustomBlockEditor,
};

export default function BlockEditor({ blocks, onChange }: BlockEditorProps) {
  const [showAddMenu, setShowAddMenu] = useState<number | null>(null);
  const [collapsedBlocks, setCollapsedBlocks] = useState<Set<number>>(new Set());
  const [customBlockTypes, setCustomBlockTypes] = useState<CustomBlockTypeFull[]>([]);

  useEffect(() => {
    fetch('/api/admin/custom-block-types')
      .then((r) => r.json())
      .then((json) => { if (json.data) setCustomBlockTypes(json.data); })
      .catch(() => {});
  }, []);

  function toggleCollapse(index: number) {
    setCollapsedBlocks((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function addBlock(type: string, index: number) {
    const newBlocks = [...blocks];
    newBlocks.splice(index, 0, createEmptyBlock(type));
    onChange(newBlocks);
    setShowAddMenu(null);
  }

  function addCustomBlock(bt: CustomBlockTypeFull, index: number) {
    const newBlocks = [...blocks];
    newBlocks.splice(index, 0, createCustomBlockInstance(bt));
    onChange(newBlocks);
    setShowAddMenu(null);
  }

  function updateBlock(index: number, block: ContentBlock) {
    const newBlocks = [...blocks];
    newBlocks[index] = block;
    onChange(newBlocks);
  }

  function removeBlock(index: number) {
    onChange(blocks.filter((_, i) => i !== index));
    setCollapsedBlocks(new Set());
  }

  function moveBlock(index: number, direction: 'up' | 'down') {
    if ((direction === 'up' && index === 0) || (direction === 'down' && index === blocks.length - 1)) return;
    const newBlocks = [...blocks];
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    [newBlocks[index], newBlocks[newIndex]] = [newBlocks[newIndex], newBlocks[index]];
    onChange(newBlocks);
    setCollapsedBlocks(new Set());
  }

  function renderBlockEditor(block: ContentBlock, index: number) {
    const Editor = BLOCK_EDITOR_MAP[block.type];
    if (!Editor) return null;
    return <Editor block={block} onChange={(b) => updateBlock(index, b)} />;
  }

  return (
    <div>
      {blocks.length === 0 ? (
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowAddMenu(showAddMenu === 0 ? null : 0)}
            aria-expanded={showAddMenu === 0}
            className="w-full py-8 border-2 border-dashed border-gray-500 rounded-xl text-gray-600 hover:border-blue-600 hover:text-blue-700 transition-colors flex flex-col items-center justify-center gap-2"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
            <span className="text-sm font-medium">Thêm block mới</span>
            <span className="text-xs text-gray-500">Bài học chưa có nội dung</span>
          </button>
          {showAddMenu === 0 && (
            <BlockPickerModal
              insertIndex={0}
              customBlockTypes={customBlockTypes}
              onAddSystemBlock={addBlock}
              onAddCustomBlock={addCustomBlock}
              onClose={() => setShowAddMenu(null)}
            />
          )}
        </div>
      ) : (
        <>
          <BlockSeparator
            insertIndex={0}
            showAddMenu={showAddMenu}
            customBlockTypes={customBlockTypes}
            onToggleMenu={setShowAddMenu}
            onAddSystemBlock={addBlock}
            onAddCustomBlock={addCustomBlock}
          />
          {blocks.map((block, index) => {
            const isCollapsed = collapsedBlocks.has(index);
            const color = getBlockColorClasses(block.type);
            const BlockIcon = getBlockIcon(block.type);
            const preview = getBlockPreview(block);

            return (
              <div key={index}>
                <div
                  className={`bg-white border border-gray-200 border-l-4 shadow-sm rounded-xl overflow-hidden ${color.bar}`}
                >
                  {/* Block header */}
                  <div className="flex items-center justify-between px-3 py-2 bg-gray-50 border-b border-gray-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-4 h-4 text-gray-500 shrink-0" aria-hidden="true" />
                      <span className="text-xs font-mono text-gray-600 tabular-nums shrink-0 w-6">#{index + 1}</span>
                      <BlockIcon className={`w-4 h-4 shrink-0 ${color.icon}`} aria-hidden="true" />
                      <span className="text-sm font-medium text-gray-600 shrink-0">{getBlockLabel(block.type)}</span>
                      {isCollapsed && <span className="text-sm text-gray-600 truncate">— {preview}</span>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => toggleCollapse(index)} aria-expanded={!isCollapsed} aria-label={`${isCollapsed ? 'Mở rộng' : 'Thu gọn'} block ${index + 1}`} className="p-1 text-gray-500 hover:text-gray-700 transition-colors" title={isCollapsed ? 'Mở rộng' : 'Thu gọn'}>
                        {isCollapsed ? <ChevronDown className="w-4 h-4" aria-hidden="true" /> : <ChevronUp className="w-4 h-4" aria-hidden="true" />}
                      </button>
                      <div aria-hidden="true" className="w-px h-4 bg-gray-200 mx-0.5" />
                      <button type="button" onClick={() => moveBlock(index, 'up')} aria-disabled={index === 0} aria-label={`Di chuyển block ${index + 1} lên`} className="p-1 text-gray-500 hover:text-gray-700 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed transition-colors" title="Di chuyển lên">
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => moveBlock(index, 'down')} aria-disabled={index === blocks.length - 1} aria-label={`Di chuyển block ${index + 1} xuống`} className="p-1 text-gray-500 hover:text-gray-700 aria-disabled:opacity-30 aria-disabled:cursor-not-allowed transition-colors" title="Di chuyển xuống">
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button type="button" onClick={() => removeBlock(index)} aria-label={`Xóa block ${index + 1}`} className="p-1 text-gray-500 hover:text-red-600 transition-colors" title="Xóa block">
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {!isCollapsed && <div className="p-4">{renderBlockEditor(block, index)}</div>}
                </div>
                <BlockSeparator
                  insertIndex={index + 1}
                  showAddMenu={showAddMenu}
                  customBlockTypes={customBlockTypes}
                  onToggleMenu={setShowAddMenu}
                  onAddSystemBlock={addBlock}
                  onAddCustomBlock={addCustomBlock}
                />
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
