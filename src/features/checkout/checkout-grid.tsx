import { useCallback, useId, useRef, useState, type ReactNode } from "react";
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors,
  type CollisionDetection, type DragEndEvent } from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { CheckoutBlock, CheckoutBlocks, CheckoutColumn, CheckoutDraft } from "./checkout-draft";
import styles from "./checkout-editor.module.css";

const columns = ["right", "left"] as const;
const labels: Record<CheckoutBlock, string> = { image: "Imagem", summary: "Resumo", payment: "Pagamento" };
type DropTarget = { column: CheckoutColumn; anchor?: CheckoutBlock; edge?: "before" | "after" };

const findDropTarget: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const edge = hits.find(({ id }) => id !== "left" && id !== "right");
  return edge ? [edge] : hits;
};

export function CheckoutGrid({ draft, elements, onReorder }: {
  draft: CheckoutDraft;
  elements: Record<CheckoutBlock, ReactNode>;
  onReorder?: (blocks: CheckoutBlocks) => void;
}) {
  if (onReorder) return <ReorderableGrid draft={draft} elements={elements} onReorder={onReorder} />;
  return (
    <div className={styles.previewColumns} data-layout={draft.layout}>
      {columns.map((column) => {
        const blocks = draft.blocks[column].filter((id) => elements[id]);
        return blocks.length > 0 && (
          <div key={column} className={styles.checkoutColumn} data-column={column}>
            {blocks.map((id) => <div key={id} className="min-w-0">{elements[id]}</div>)}
          </div>
        );
      })}
    </div>
  );
}

function ReorderableGrid({ draft, elements, onReorder }: {
  draft: CheckoutDraft;
  elements: Record<CheckoutBlock, ReactNode>;
  onReorder: (blocks: CheckoutBlocks) => void;
}) {
  const id = useId();
  const grid = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const [draggedBlock, setDraggedBlock] = useState<CheckoutBlock | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function move(block: CheckoutBlock, column: CheckoutColumn, position: number, refocus: boolean) {
    if (draft.blocks[column].indexOf(block) === position) return;
    const next = { left: draft.blocks.left.filter((item) => item !== block), right: draft.blocks.right.filter((item) => item !== block) };
    next[column].splice(position, 0, block);
    onReorder(next);
    setAnnouncement(labels[block] + " movido para a posição " + (position + 1) + " da coluna " +
      (column === "left" ? "esquerda" : "direita") + ".");
    if (refocus) requestAnimationFrame(() => grid.current?.querySelector<HTMLButtonElement>('[data-grip="' + block + '"]')?.focus());
  }

  function drop({ active, over }: DragEndEvent) {
    setDraggedBlock(null);
    const target = over?.data.current as DropTarget | undefined;
    const block = active.id as CheckoutBlock;
    if (!target || target.anchor === block) return;
    const { column, anchor, edge } = target;
    const siblings = draft.blocks[column].filter((item) => item !== block);
    const index = anchor ? siblings.indexOf(anchor) + (edge === "after" ? 1 : 0) : siblings.length;
    move(block, column, index, false);
  }

  return (
    <DndContext id={id} sensors={sensors} collisionDetection={findDropTarget}
      onDragStart={({ active }) => setDraggedBlock(active.id as CheckoutBlock)}
      onDragEnd={drop} onDragCancel={() => setDraggedBlock(null)}
      accessibility={{ screenReaderInstructions: { draggable: "Arraste o bloco, use as setas ou pressione Enter para abrir as opções de posição." },
        announcements: { onDragStart: () => undefined, onDragOver: () => undefined,
          onDragEnd: () => undefined, onDragCancel: () => "Movimentação cancelada." } }}>
      <div ref={grid} className={styles.previewColumns} data-layout={draft.layout} data-editable="true"
        data-drag-active={Boolean(draggedBlock) || undefined}>
        {columns.map((column) => (
          <DropColumn key={column} column={column} empty={draft.blocks[column].length === 0}>
            {draft.blocks[column].map((block, index, siblings) => {
              const other = column === "left" ? "right" : "left";
              return (
                <MovableBlock key={block} block={block} column={column}
                  up={index > 0 ? () => move(block, column, index - 1, true) : undefined}
                  down={index + 1 < siblings.length ? () => move(block, column, index + 1, true) : undefined}
                  across={() => move(block, other, draft.blocks[other].length, true)}>
                  {elements[block]}
                </MovableBlock>
              );
            })}
          </DropColumn>
        ))}
      </div>
      <DragOverlay dropAnimation={null} zIndex={30} style={{ pointerEvents: "none" }}>
        {draggedBlock && (
          <div aria-hidden="true" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-popover px-2 text-sm font-medium text-popover-foreground shadow-sm">
            <GripVertical className="size-4" /> {labels[draggedBlock]}
          </div>
        )}
      </DragOverlay>
      <p className="sr-only" role="status">{announcement}</p>
    </DndContext>
  );
}

function DropColumn({ column, empty, children }: { column: CheckoutColumn; empty: boolean; children: ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id: column, data: { column } satisfies DropTarget });
  return (
    <div ref={setNodeRef} className={styles.checkoutColumn} data-column={column}
      data-empty={empty || undefined} data-drop={isOver || undefined}>{children}</div>
  );
}

function BlockDropTarget({ column, anchor, edge }: {
  column: CheckoutColumn;
  anchor: CheckoutBlock;
  edge: "before" | "after";
}) {
  const { active, isOver, setNodeRef } = useDroppable({
    id: anchor + "-" + edge, data: { column, anchor, edge } satisfies DropTarget,
  });
  return (
    <div ref={setNodeRef} aria-hidden="true" className={styles.blockDropTarget} data-edge={edge}
      data-drop={(isOver && active?.id !== anchor) || undefined} />
  );
}

function MovableBlock({ block, column, children, up, down, across }: {
  block: CheckoutBlock;
  column: CheckoutColumn;
  children: ReactNode;
  up?: () => void;
  down?: () => void;
  across: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: block });
  const setGrip = useCallback((node: HTMLButtonElement | null) => {
    setNodeRef(node);
    setActivatorNodeRef(node);
  }, [setNodeRef, setActivatorNodeRef]);
  const side = column === "left" ? "direita" : "esquerda";
  return (
    <div className={styles.movableBlock} data-block={block} data-dragging={isDragging || undefined}>
      <BlockDropTarget column={column} anchor={block} edge="before" />
      <BlockDropTarget column={column} anchor={block} edge="after" />
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen} modal={false}>
        <DropdownMenuTrigger asChild onPointerDown={(event) => {
          if (event.button !== 0 || event.ctrlKey) return;
          listeners?.onPointerDown?.(event);
          // Open the position menu on click, after the sensor can distinguish a drag.
          event.preventDefault();
        }} onClick={() => setMenuOpen((current) => !current)}>
          <Button ref={setGrip} {...attributes} type="button" variant="outline" size="iconSm"
            className="absolute end-2 top-2 z-10 touch-none cursor-grab rounded-lg border-border bg-card text-foreground active:cursor-grabbing pointer-coarse:size-11"
            data-grip={block} aria-label={"Mover " + labels[block].toLowerCase()} title={"Arraste para mover " + labels[block].toLowerCase()}
            aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
            onKeyDown={(event) => {
              const actions = { ArrowUp: up, ArrowDown: down, [column === "left" ? "ArrowRight" : "ArrowLeft"]: across };
              const action = actions[event.key];
              if (action) { event.preventDefault(); action(); }
            }}>
            <GripVertical aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="motion-reduce:animate-none">
          <DropdownMenuItem disabled={!up} onSelect={up}>Mover para cima</DropdownMenuItem>
          <DropdownMenuItem disabled={!down} onSelect={down}>Mover para baixo</DropdownMenuItem>
          <DropdownMenuItem onSelect={across}>Mover para a {side}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {children}
    </div>
  );
}
