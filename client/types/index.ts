export interface User {
    _id: string;
    name: string;
    email: string;
    handle: string;
    avatar?: string;
    bio?: string;
    isOnline: boolean;
    lastSeen: string;
}

export interface LinkPreview {
    url: string;
    title: string | null;
    description: string | null;
    image: string | null;
    siteName: string;
}

export interface MessageReaction {
    userId: string;
    emoji: string;
}
// Snapshot of the status being replied to.
// Keeping this separate from replyTo prevents conflicts
// with normal message replies.
export interface StatusReplyPreview {
    statusId: string;
    ownerId: string;
    mediaType: StoryMediaType;
    mediaUrl?: string;
    content?: string;
    caption?: string;
    createdAt: string;
}

export interface Message {
    _id: string;
    sender: string;
    receiver: string;
    text?: string;
    mediaUrl?: string;
    mediaType?: "image" | "video" | "audio";
    read: boolean;
    createdAt: string;
    conversationId: string;
    linkPreview?: LinkPreview;
    reactions?: MessageReaction[];

    replyTo?: {
        _id: string;
        sender: string;
        text?: string;
        mediaUrl?: string;
        mediaType?: "image" | "video" | "audio";
    } | null;

    isEdited?: boolean;
    editedAt?: string | null;
    // Status being replied to, if this message is a status reply.
    statusReply?: StatusReplyPreview | null;
}

export interface Conversation {
    _id: string;
    participant?: User; // For 1-on-1 chats
    lastMessage?: Message;
    updatedAt: string;
    // Number of messages the current user has not read.
    unreadCount?: number;
}


export type StoryMediaType = "text" | "image" | "video";

export interface Story {
    _id: string;
    user: User;
    mediaType: StoryMediaType;
    content?: string;
    caption?: string;
    backgroundColor?: string;
    mediaUrl?: string;
    createdAt: string;
}

export interface UserStory {
    user: User;
    stories: Story[];
}


export interface AuthState {
    user: User | null;
    token: string | null;
    loading: boolean;
}

export interface WsEvent {
    type: string;
    payload?: any;
    senderId?: string;
    isTyping?: boolean;
    userId?: string;
    isOnline?: boolean;
    user?: User;
    conversationId?: string;
    [key: string]: any;
}
export interface MessageSearchResult extends Message {
    participant: User;
}