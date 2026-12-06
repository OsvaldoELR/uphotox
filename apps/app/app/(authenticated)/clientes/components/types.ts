import type { ClientStatus } from "@/lib/crm";

export interface ClientSession {
  readonly boardId: number;
  readonly boardName: string;
  readonly id: number;
  readonly sessionAt: string | null;
  readonly stageName: string;
  readonly title: string;
}

export interface ClientListItem {
  readonly createdAt: string;
  readonly email: string | null;
  readonly fullName: string;
  readonly id: number;
  readonly notes: string | null;
  /** Names of the client's family (searchable: «Mateo» finds his mother). */
  readonly peopleNames: string[];
  readonly phone: string | null;
  /** Cards of this client the member can see, newest first. */
  readonly sessions: ClientSession[];
  readonly status: ClientStatus;
  readonly tags: string[];
}

export interface ClientsAccess {
  readonly canImport: boolean;
  readonly canManage: boolean;
  /** Module «crm»: status and tag filters. */
  readonly crm: boolean;
}
