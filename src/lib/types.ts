export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read';

export type Message = {
  id: string;
  chatId: string;
  senderId: string;
  text?: string;
  imageUri?: string;
  createdAt: number;
  status: MessageStatus;
  reactions?: Record<string, string>; // userId -> emoji
};

export type Person = {
  id: string;
  name: string;
  gradient: number;
  bio?: string;
  online?: boolean;
  lastSeen?: number;
};

export type Chat = {
  id: string;
  title: string;
  memberIds: string[];
  isGroup?: boolean;
  isLive?: boolean;
  gradient: number;
  unread: number;
  typing: string[]; // ids currently typing
  pinned?: boolean;
  muted?: boolean;
};

export type Profile = {
  id: string;
  name: string;
  gradient: number;
  bio: string;
};

export type Settings = {
  notifications: boolean;
  readReceipts: boolean;
  liveServerUrl: string;
};

/** Events every transport emits back into the app. */
export type NetEvent =
  | { type: 'message'; message: Message }
  | { type: 'status'; chatId: string; messageId: string; status: MessageStatus }
  | { type: 'typing'; chatId: string; userId: string; typing: boolean }
  | { type: 'presence'; userId: string; online: boolean; name?: string; gradient?: number }
  | { type: 'reaction'; chatId: string; messageId: string; userId: string; emoji: string | null };
