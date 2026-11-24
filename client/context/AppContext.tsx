
import { AuthState, Conversation, Message, User, UserStory, WsEvent } from "@/types";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import axios from "axios";
import { API_BASE_URL, WS_URL } from "@/constants/config";
import { useAuth, useUser } from "@clerk/expo";

export const api = axios.create({ baseURL: API_BASE_URL });

const _tokenRef = { current: null as string | null };

interface AppContextType {
    auth: AuthState;
    logout: () => Promise<void>;
    updateUser: (user: User) => Promise<void>;

    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;

    userStories: UserStory[];
    setUserStories: React.Dispatch<React.SetStateAction<UserStory[]>>;

    conversations: Conversation[];
    setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>;

    selectedConversation: Conversation | null;
    setSelectedConversation: (c: Conversation | null) => void;

    // Identifies the conversation screen currently being viewed.
    setActiveConversation: (conversationId: string | null) => void;

    messages: Message[];
    setMessages: React.Dispatch<React.SetStateAction<Message[]>>;

    fetchStories: () => Promise<void>;
    typingUsers: Record<string, boolean>;
    sendWsEvent: (data: object) => void;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({
    children
}: {
    children: React.ReactNode
}) {

    const [auth, setAuth] = useState<AuthState>({
        token: null,
        user: null,
        loading: true
    });

    const [users, setUsers] = useState<User[]>([]);

    const {
        getToken,
        isLoaded: authLoaded,
        isSignedIn,
        signOut
    } = useAuth();

    const {
        user: clerkUser,
        isLoaded: userLoaded
    } = useUser();

    const [conversations, setConversations] = useState<Conversation[]>([]);

    const [selectedConversation, setSelectedConversation] =
        useState<Conversation | null>(null);

    // Keep the latest selected conversation available to WebSocket callbacks.
    const selectedConversationRef = useRef<Conversation | null>(null);

    // Tracks the conversation whose chat screen is actually focused.
    // This is different from selectedConversation because a selected
    // conversation does not necessarily mean its screen is open.
    const activeConversationRef = useRef<string | null>(null);

    // Update the active conversation when the chat screen opens or closes.
    const setActiveConversation = useCallback(
        (conversationId: string | null) => {
            // Keep track of the chat screen that is currently focused.
            activeConversationRef.current = conversationId;

            // Clear this conversation's unread badge immediately when it opens.
            // The backend also marks its unread messages as read when messages are fetched.
            if (conversationId) {
                setConversations((prev) =>
                    prev.map((conversation) =>
                        conversation._id === conversationId
                            ? { ...conversation, unreadCount: 0 }
                            : conversation
                    )
                );
            }
        },
        []
    );

    // Keep the selected conversation reference synchronized with React state.
    useEffect(() => {
        selectedConversationRef.current = selectedConversation;
    }, [selectedConversation]);

    const [messages, setMessages] = useState<Message[]>([]);
    const [userStories, setUserStories] = useState<UserStory[]>([]);
    const [typingUsers, setTypingUsers] = useState<Record<string, boolean>>({});

    const wsRef = useRef<WebSocket | null>(null);

    const getTokenRef = useRef(getToken);

    useEffect(() => {
        getTokenRef.current = getToken;
    }, [getToken]);

    // Attach the Clerk authentication token to every API request.
    useEffect(() => {
        const interceptor = api.interceptors.request.use(
            async (config) => {
                try {
                    if (isSignedIn) {
                        const token = await getTokenRef.current();

                        if (token) {
                            config.headers.Authorization = `Bearer ${token}`;
                            _tokenRef.current = token;
                        }
                    }
                } catch (err) {
                    console.error("Axios interceptor error:", err);
                }

                return config;
            }
        );

        return () => {
            api.interceptors.request.eject(interceptor);
        };
    }, [isSignedIn]);

    // Keep the local authentication state synchronized with Clerk.
    useEffect(() => {
        if (!authLoaded || !userLoaded) return;

        if (isSignedIn && clerkUser) {
            const mappedUser: User = {
                _id: clerkUser.id,
                name: clerkUser.fullName || "Anonymous",
                email: clerkUser.primaryEmailAddress?.emailAddress || "",
                handle:
                    clerkUser.username ||
                    clerkUser.primaryEmailAddress?.emailAddress.split("@")[0] ||
                    clerkUser.id,
                avatar: clerkUser.imageUrl || "",
                bio:
                    (clerkUser.publicMetadata?.bio as string) ||
                    "Hey there! I am using InstantChat.",
                isOnline: true,
                lastSeen: new Date().toISOString()
            };

            setAuth({
                token: _tokenRef.current,
                user: mappedUser,
                loading: false
            });
        } else {
            setAuth({
                token: null,
                user: null,
                loading: false
            });
        }
    }, [isSignedIn, authLoaded, userLoaded, clerkUser]);

    // Log out the user and clear their local application data.
    const logout = useCallback(async () => {
        _tokenRef.current = null;

        wsRef.current?.close();

        await signOut();

        setAuth({
            token: null,
            user: null,
            loading: false
        });

        setConversations([]);
        setMessages([]);
        setSelectedConversation(null);

        // Clear the active conversation when logging out.
        activeConversationRef.current = null;
    }, [signOut]);

    // Update the authenticated user's local profile.
    const updateUser = useCallback(async (user: User) => {
        setAuth((prev) => ({ ...prev, user }));
    }, []);

    // Fetch active stories from the backend.
    const fetchStories = useCallback(async () => {
        try {
            const { data } = await api.get<{
                success: boolean;
                stories: UserStory[];
            }>("/api/stories");

            if (data.success) {
                setUserStories(data.stories);
            }
        } catch (error: any) {
            console.error("FETCH STORIES ERROR:", {
                message: error.message,
                status: error.response?.status,
                response: error.response?.data
            });
        }
    }, []);

    // Send an event through the existing WebSocket connection.
    const sendWsEvent = useCallback((data: object) => {
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(data));
        }
    }, []);

    // Manage the authenticated WebSocket connection.
    useEffect(() => {
        if (!isSignedIn || !authLoaded || !userLoaded) {
            wsRef.current?.close();
            return;
        }

        let isMounted = true;
        let ws: WebSocket | null = null;

        const connectWs = async () => {
            try {
                const token = await getTokenRef.current();

                if (!token || !isMounted) return;

                ws = new WebSocket(`${WS_URL}/ws?token=${token}`);
                wsRef.current = ws;

                ws.onmessage = (e) => {
                    const event: WsEvent = JSON.parse(e.data);

                    // Refresh stories when another user creates,
                    // updates or deletes a story.
                    if (event.type === "stories_changed") {
                        void fetchStories();
                    }

                    // Handle incoming real-time messages.
                    if (event.type === "message") {
                        const incoming = event.payload as Message;

                        // Only treat a conversation as open when its
                        // actual chat screen is currently focused.
                        const isCurrentConversation =
                            activeConversationRef.current ===
                            incoming.conversationId;

                        // Add incoming messages only to the open chat.
                        if (isCurrentConversation) {
                            setMessages((prev) => {
                                // Prevent duplicate messages.
                                const alreadyExists = prev.some(
                                    (msg) => msg._id === incoming._id
                                );

                                if (alreadyExists) return prev;

                                return [...prev, incoming];
                            });

                            // Mark incoming messages as read only when
                            // the recipient is viewing this conversation.
                            if (
                                incoming.sender !== auth.user?._id &&
                                !incoming.read
                            ) {
                                sendWsEvent({
                                    type: "message_read",
                                    conversationId: incoming.conversationId
                                });
                            }
                        }

                        // Update the conversation preview, unread count
                        // and list position when a new message arrives.
                        setConversations((prev) => {
                            const exists = prev.some(
                                (c) => c._id === incoming.conversationId
                            );

                            // Fetch conversations if this is a new chat.
                            // The backend response includes its current unreadCount.
                            if (!exists) {
                                api.get("/api/messages/conversations")
                                    .then(({ data }) => {
                                        if (data.success) {
                                            setConversations(data.conversations);
                                        }
                                    })
                                    .catch(console.error);

                                return prev;
                            }

                            // Update only the conversation that received the message.
                            return prev.map((conversation) => {
                                if (conversation._id !== incoming.conversationId) {
                                    return conversation;
                                }

                                // Avoid increasing the badge if this same message
                                // is received again while it is still the last message.
                                const isDuplicateMessage =
                                    conversation.lastMessage?._id === incoming._id;

                                // Only count messages from another user when
                                // this conversation is not currently open.
                                const shouldIncreaseUnreadCount =
                                    incoming.sender !== auth.user?._id &&
                                    !isCurrentConversation &&
                                    !isDuplicateMessage;

                                return {
                                    ...conversation,
                                    lastMessage: incoming,
                                    updatedAt: incoming.createdAt,

                                    // Keep the badge at zero in an open conversation.
                                    // Otherwise, increase it for a newly received message.
                                    unreadCount: isCurrentConversation
                                        ? 0
                                        : shouldIncreaseUnreadCount
                                            ? (conversation.unreadCount || 0) + 1
                                            : conversation.unreadCount || 0
                                };
                            }).sort(
                                (a, b) =>
                                    new Date(b.updatedAt).getTime() -
                                    new Date(a.updatedAt).getTime()
                            );
                        });
                    }

                    // Update sent messages when the other participant reads them.
                    if (event.type === "message_read") {
                        const { conversationId, readerId } = event;

                        if (conversationId && readerId) {
                            // Mark this user's messages as read on the sender's device.
                            // Do not clear this device's unread badge here:
                            // that badge belongs to messages this user has received.
                            setMessages((prev) =>
                                prev.map((msg) =>
                                    msg.conversationId === conversationId &&
                                        msg.sender !== readerId
                                        ? { ...msg, read: true }
                                        : msg
                                )
                            );
                        }
                    }


                    // Update message reactions in real time.
                    if (event.type === "message_reaction") {
                        const { messageId, reactions } = event;

                        if (messageId && Array.isArray(reactions)) {
                            setMessages((prev) =>
                                prev.map((msg) =>
                                    msg._id === messageId
                                        ? { ...msg, reactions }
                                        : msg
                                )
                            );
                        }
                    }

                    // Update edited messages in real time.
                    if (event.type === "message_edited") {
                        const {
                            messageId,
                            text,
                            linkPreview,
                            isEdited,
                            editedAt
                        } = event as any;

                        if (messageId) {
                            setMessages((prev) =>
                                prev.map((msg) =>
                                    msg._id === messageId
                                        ? {
                                            ...msg,
                                            text,
                                            linkPreview,
                                            isEdited,
                                            editedAt
                                        }
                                        : msg
                                )
                            );
                        }
                    }

                    // Update typing indicators for other users.
                    if (event.type === "typing") {
                        const { senderId, isTyping } = event;

                        if (senderId && isTyping !== undefined) {
                            setTypingUsers((prev) => ({
                                ...prev,
                                [senderId]: isTyping
                            }));
                        }
                    }

                    // Update online status in user and conversation lists.
                    if (event.type === "online_status") {
                        const { userId, isOnline } = event;

                        if (userId && isOnline !== undefined) {
                            setUsers((prev) =>
                                prev.map((u) =>
                                    u._id === userId
                                        ? { ...u, isOnline }
                                        : u
                                )
                            );


                        }
                    }

                    // Update user profile information everywhere
                    // when another user changes their profile.
                    if (event.type === "user_update") {
                        const updated = event.user as User;

                        if (updated) {
                            setUsers((prev) =>
                                prev.map((u) =>
                                    u._id === updated._id ? updated : u
                                )
                            );

                            setConversations((prev) =>
                                prev.map((c) =>
                                    c.participant?._id === updated._id
                                        ? {
                                            ...c,
                                            participant: updated
                                        }
                                        : c
                                )
                            );

                            setSelectedConversation((prev) => {
                                if (
                                    prev &&
                                    prev.participant?._id === updated._id
                                ) {
                                    return {
                                        ...prev,
                                        participant: updated
                                    };
                                }

                                return prev;
                            });

                            setUserStories((prev) =>
                                prev.map((us) =>
                                    us.user._id === updated._id
                                        ? { ...us, user: updated }
                                        : us
                                )
                            );
                        }
                    }

                    // Remove deleted conversations from the local list.
                    if (event.type === "chat_deleted") {
                        const { conversationId } = event;

                        if (conversationId) {
                            setConversations((prev) =>
                                prev.filter((c) => c._id !== conversationId)
                            );

                            setSelectedConversation((prev) =>
                                prev?._id === conversationId ? null : prev
                            );

                            // Clear the active reference if that chat
                            // was deleted while it was being viewed.
                            if (
                                activeConversationRef.current === conversationId
                            ) {
                                activeConversationRef.current = null;
                            }
                        }
                    }
                };

                // Close the WebSocket if a connection error occurs.
                ws.onerror = () => ws?.close();

            } catch (err) {
                console.error("WS connect error:", err);
            }
        };

        connectWs();

        // Close the WebSocket when the provider unmounts or authentication changes.
        return () => {
            isMounted = false;
            ws?.close();

            if (wsRef.current === ws) {
                wsRef.current = null;
            }
        };

    }, [
        isSignedIn,
        authLoaded,
        userLoaded,
        fetchStories,
        auth.user?._id,
        sendWsEvent
    ]);

    return (
        <AppContext.Provider
            value={{
                auth,
                logout,
                updateUser,

                users,
                setUsers,

                conversations,
                setConversations,

                selectedConversation,
                setSelectedConversation,

                // Expose the active conversation setter to chat screens.
                setActiveConversation,

                messages,
                setMessages,

                userStories,
                setUserStories,

                fetchStories,
                typingUsers,
                sendWsEvent
            }}
        >
            {children}
        </AppContext.Provider>
    );
}

export function useApp() {
    const ctx = useContext(AppContext);

    if (!ctx) {
        throw new Error("useApp must be used within an AppProvider");
    }

    return ctx;
}
