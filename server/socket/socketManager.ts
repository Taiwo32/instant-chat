import { verifyToken } from "@clerk/express";
import { IncomingMessage } from "http";
import { WebSocket, WebSocketServer } from "ws";
import User from "../models/User.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";


// map userId to websocket

const onlineUsers = new Map<string, WebSocket>();

// initialize socket serve
export function initSocketServer(server: any) {
    const wss = new WebSocketServer({ server, path: "/ws" });

    wss.on("connection", async (ws: WebSocket, req: IncomingMessage) => {
        console.log('Client connected');

        //extract token from query strings: ws?token
        const url = new URL(req.url || "", `http://${req.headers.host}`);
        const token = url.searchParams.get("token");

        if (!token) {
            ws.close(1008, 'no token provided');
            return;
        }

        let userId: string;
        try {
            const decoded = await verifyToken(token, {
                secretKey: process.env.CLERK_SECRET_KEY
            });
            userId = decoded.sub;
        } catch (error) {
            console.log('ws verification error:', error);
            ws.close(1008, 'invalid token');
            return;
        }

        // register userId as online 
        onlineUsers.set(userId, ws);
        await User.findByIdAndUpdate(userId, { isOnline: true });

        // broadcast user is online
        broadcastOnlineStatus(userId, true);

        ws.on('message', async (data: Buffer) => {
            try {
                const msg = JSON.parse(data.toString());
                // forward message to receiver
                if (msg.type === 'message') {
                    const { receiverId, conversationId, payload } = msg;
                    if (conversationId) {
                        // direct message with conversationId
                        handleConversationEvent(userId, conversationId, { type: 'message', payload });
                    } else if (receiverId) {
                        // Legacy direct message
                        const receiverWs = onlineUsers.get(receiverId);
                        if (receiverWs?.readyState === WebSocket.OPEN) {
                            receiverWs.send(JSON.stringify({ type: 'message', payload }));
                        }
                    }
                }


                //forward typing indicator to receiver

                if (msg.type === 'typing') {
                    const { receiverId, conversationId, isTyping } = msg;
                    if (conversationId) {
                        // updated typing status in conversation

                        handleConversationEvent(userId, conversationId, { type: 'typing', senderId: userId, isTyping });
                    } else if (receiverId) {
                        // Legacy direct message
                        const receiverWs = onlineUsers.get(receiverId);
                        if (receiverWs?.readyState === WebSocket.OPEN) {
                            receiverWs.send(JSON.stringify({ type: 'typing', senderId: userId, isTyping }));
                        }
                    }
                }


                // Handle read receipts when a user is viewing a conversation
                if (msg.type === 'message_read') {
                    const { conversationId } = msg;

                    if (conversationId) {
                        // Confirm that the connected user belongs to this conversation
                        const conversation = await Conversation.findOne({
                            _id: conversationId,
                            participants: { $in: [userId] },
                        });

                        if (conversation) {
                            // Mark all unread messages received by this user as read
                            await Message.updateMany(
                                {
                                    conversationId,
                                    receiver: userId,
                                    read: false,
                                },
                                {
                                    $set: { read: true },
                                }
                            );

                            // Notify the other participant that their messages have been read
                            await handleConversationEvent(
                                userId,
                                conversationId,
                                {
                                    type: 'message_read',
                                    conversationId,
                                    readerId: userId,
                                }
                            );
                        }
                    }
                }

            } catch (error: any) {
                console.error('Error parsing message:', error);
            }
        })

        ws.on('close', async () => {
            onlineUsers.delete(userId);
            await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() });
            // broadcast user is offline
            broadcastOnlineStatus(userId, false);
        })
    })

    return wss;
}

function broadcastOnlineStatus(userId: string, isOnline: boolean) {
    const payload = JSON.stringify({ type: 'online_status', userId, isOnline });
    onlineUsers.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(payload);
        }

    })
}

export async function handleConversationEvent(senderId: string, conversationId: string, event: any) {
    try {
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) return;

        const payload = JSON.stringify(event);

        conversation.participants.forEach((pId) => {
            const participantId = String(pId);
            if (participantId === senderId) return; // don't send back to sender;

            const ws = onlineUsers.get(participantId);
            if (ws?.readyState === WebSocket.OPEN) {
                ws.send(payload);
            }
        });
    } catch (error) {
        console.log('conversation event error');

    }

}

export function broadcastUserUpdate(user: any) {
    const payload = JSON.stringify({ type: 'user_update', user });
    onlineUsers.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(payload);
        }

    })
}


// Broadcast story changes to all connected users
export function broadcastStoriesChanged(
    action: "created" | "updated" | "deleted",
    userId: string,
    storyId: string
) {
    const payload = JSON.stringify({
        type: "stories_changed",
        action,
        userId,
        storyId,
    });

    onlineUsers.forEach((ws) => {
        if (ws.readyState === WebSocket.OPEN) {
            ws.send(payload);
        }
    });
}


export { onlineUsers }