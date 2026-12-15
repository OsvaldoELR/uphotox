"use client";

import { Droppable } from "@hello-pangea/dnd";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { MailIcon, PlusIcon, Settings2Icon } from "lucide-react";
import { useState } from "react";
import { BoardCard } from "./board-card";
import { QuickAdd, QuickAddForm } from "./quick-add";
import { StageDialog } from "./stage-dialog";
import type {
  BoardAccess,
  BoardCard as BoardCardData,
  BoardMember,
  BoardStage,
} from "./types";

interface StageColumnProperties {
  readonly access: BoardAccess;
  readonly boardId: number;
  readonly cards: BoardCardData[];
  /** Phones show a single stage; the others are hidden below md. */
  readonly hiddenOnMobile: boolean;
  readonly index: number;
  readonly members: Map<string, BoardMember>;
  readonly onMoveCard: (cardId: number, stageId: number) => void;
  readonly onOpenCard: (cardId: number) => void;
  readonly stage: BoardStage;
  readonly stages: BoardStage[];
  readonly studioName: string;
}

export const StageColumn = ({
  access,
  boardId,
  cards,
  hiddenOnMobile,
  index,
  members,
  onMoveCard,
  onOpenCard,
  stage,
  stages,
  studioName,
}: StageColumnProperties) => {
  const [configOpen, setConfigOpen] = useState(false);
  // Header «+»: adds on top, so long stages do not need scrolling down.
  const [addingOnTop, setAddingOnTop] = useState(false);

  return (
    <section
      aria-label={stage.name}
      className={cn(
        "w-full shrink-0 flex-col border bg-secondary/90 md:flex md:w-72",
        hiddenOnMobile ? "hidden" : "flex"
      )}
    >
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b bg-secondary px-3 py-2.5">
        <span className="tabular font-mono text-[10px] text-signal-ink">
          {String(index + 1).padStart(2, "0")}
        </span>
        <h2 className="flex-1 truncate font-bold font-mono text-[11px] uppercase tracking-[0.14em]">
          {stage.name}
        </h2>
        {stage.notify_client && (
          <MailIcon
            aria-label="El cliente recibe un correo en esta etapa"
            className="size-3.5 text-signal-ink/70"
          />
        )}
        <span className="tabular font-mono text-[11px] text-muted-foreground">
          {cards.length}
        </span>
        {access.canCreate && (
          <Button
            aria-label={`Añadir cliente arriba en ${stage.name}`}
            aria-pressed={addingOnTop}
            className="size-7"
            onClick={() => setAddingOnTop((open) => !open)}
            size="icon"
            title="Añadir cliente arriba"
            variant="ghost"
          >
            <PlusIcon className="size-3.5" />
          </Button>
        )}
        {access.canManage && (
          <Button
            aria-label={`Configurar ${stage.name}`}
            className="-mr-1.5 size-7"
            data-tour="stage-settings"
            onClick={() => setConfigOpen(true)}
            size="icon"
            variant="ghost"
          >
            <Settings2Icon className="size-3.5" />
          </Button>
        )}
      </header>

      {access.canCreate && addingOnTop && (
        <div className="px-2 pt-2">
          <QuickAddForm
            boardId={boardId}
            onClose={() => setAddingOnTop(false)}
            placement="start"
            stageId={stage.id}
          />
        </div>
      )}

      <Droppable droppableId={String(stage.id)}>
        {(provided, snapshot) => (
          <div
            className={cn(
              "flex min-h-20 flex-col gap-2 p-2 transition-colors",
              snapshot.isDraggingOver && "bg-signal/10"
            )}
            ref={provided.innerRef}
            {...provided.droppableProps}
          >
            {cards.map((card, cardIndex) => (
              <BoardCard
                assignee={
                  card.assigned_to ? members.get(card.assigned_to) : undefined
                }
                canMove={access.canMove}
                card={card}
                index={cardIndex}
                key={card.id}
                onMove={onMoveCard}
                onOpen={onOpenCard}
                stages={stages}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>

      {access.canCreate && (
        <div className="px-2 pb-2">
          <QuickAdd boardId={boardId} stageId={stage.id} />
        </div>
      )}

      {/* Mounted only while open so it always starts from fresh data. */}
      {access.canManage && configOpen && (
        <StageDialog
          cardCount={cards.length}
          onOpenChange={setConfigOpen}
          open={configOpen}
          stage={stage}
          studioName={studioName}
        />
      )}
    </section>
  );
};
