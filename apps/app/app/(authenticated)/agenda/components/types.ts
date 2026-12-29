export interface AgendaAccess {
  /** cards.create with a board: «Nueva sesión» creates a card. */
  readonly createSessions: boolean;
  /** cards.edit: may confirm a date a client proposed. */
  readonly editCards: boolean;
  /** calendar.manage: blocks and events for anyone. */
  readonly manage: boolean;
  /** «Solo datos asignados»: sees and makes only their own. */
  readonly onlyAssigned: boolean;
  /** settings.manage: may change the hours in Ajustes → Agenda. */
  readonly settings: boolean;
  /** team.manage: may add people in Equipo. */
  readonly team: boolean;
}

export interface TeamMember {
  readonly id: string;
  readonly name: string;
  readonly role: string;
}
