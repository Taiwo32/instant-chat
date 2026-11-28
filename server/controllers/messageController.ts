import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import Conversation from "../models/Conversation.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";
import Message, { type ILinkPreview } from "../models/Message.js";
import { preview } from "linkpeek";
import { handleConversationEvent } from "../socket/socketManager.js";
import mongoose from "mongoose";
import Story from '../models/Story.js';

// helper: find convo between two user 
async function findConversation(userId: string, otherId: string) {
    return Conversation.findOne({
        $and: [
            { participants: { $elemMatch: { $eq: userId } } },
            { participants: { $elemMatch: { $eq: otherId } } },
            { $expr: { $eq: [{ $size: "$participants" }, 2] } }
        ]
    } as any);
}

//start or get a conversation with a user
export const getOrCreateConversation = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;
    const targetUserId = String(req.params.targetUserId);

    let conversation: any = await findConversation(userId, targetUserId);

    if (conversation) {
        await conversation.populate('participants', 'name email handle avatar  lastSeen isOnline ');
        await conversation.populate('lastMessage');
    } else {
        conversation = await Conversation.create({ participants: [userId, String(targetUserId)] });
        await conversation.populate('participants', 'name email handle avatar  lastSeen isOnline ');
    }

    const other = (conversation.participants as any[]).find(
        (p: any) => String(p._id) !== userId
    );

    res.status(200).json({
        success: true,
        conversation: { _id: conversation._id, participant: other, lastMessage: conversation.lastMessage }
    });
}

//get all conversation for the current user 
export const getConversations = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;

    const conversations = await Conversation.find({ participants: { $in: [userId] } })
        .populate('participants', 'name email handle avatar lastSeen isOnline')
        .populate('lastMessage')
        .sort({ updatedAt: -1 });

    // Add unread message counts for each conversation.
    const shaped = await Promise.all(
        conversations.map(async (c) => {
            const other = (c.participants as any[]).find(
                (p: any) => String(p._id) !== userId
            );

            // Count messages sent to the current user that haven't been read.
            const unreadCount = await Message.countDocuments({
                conversationId: c._id,
                receiver: userId,
                read: false,
            });

            return {
                _id: c._id,
                isGroup: false,
                participant: other,
                lastMessage: c.lastMessage,
                updatedAt: c.updatedAt,
                unreadCount,
            };
        })
    );

    res.status(200).json({
        success: true,
        conversations: shaped,
    });
};

// url extraction helper function
function extractFirstUrl(text?: string): string | null {
    const match = text?.match(/https?:\/\/[^\s<>"']+/i);

    if (!match) return null;

    const url = match[0].replace(/[),.!?;:]+$/g, '');

    try {
        const parsedUrl = new URL(url);

        if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
            return null;
        }

        return parsedUrl.toString();
    } catch {
        return null;
    }
}

//send a message 
export const sendMessage = async (req: AuthRequest, res: Response) => {
    const senderId = req.user!.id;
    // Extract normal message details and optional status reply.
    const { receiverId, conversationId, text, replyTo } = req.body;

    // Status reply may arrive as JSON because the client uses FormData.
    let statusReplyInput: { statusId?: string } | undefined;

    if (req.body.statusReply) {
        try {
            statusReplyInput =
                typeof req.body.statusReply === 'string'
                    ? JSON.parse(req.body.statusReply)
                    : req.body.statusReply;
        } catch {
            return res.status(400).json({
                success: false,
                message: 'Invalid status reply data',
            });
        }
    }
    const file = req.file;

    if ((!receiverId && !conversationId) || (!text?.trim() && !file)) {
        res.status(400).json({
            success: false,
            message: 'receiverId/conversationId and (text or file) are required'
        });
        return;
    }

    let mediaUrl = '';
    let mediaType: 'image' | 'video' | 'audio' | undefined;

    if (file) {
        try {
            const isAudio = file.mimetype.startsWith('audio');

            const resourceType =
                file.mimetype.startsWith('video') || isAudio
                    ? 'video'
                    : 'image';

            mediaType = isAudio ? 'audio' : resourceType;

            const uploadPromise = new Promise<{ secure_url: string }>((resolve, reject) => {
                const uploadStream = cloudinary.uploader.upload_stream(
                    { folder: 'instant_chat', resource_type: resourceType },
                    (error, result) => {
                        if (error) {
                            reject(error);
                        } else {
                            resolve(result as any);
                        }
                    }
                );

                const readableStream = new Readable();
                readableStream.push(file.buffer);
                readableStream.push(null);
                readableStream.pipe(uploadStream);
            });

            const result = await uploadPromise;
            mediaUrl = result.secure_url;

        } catch (err) {
            console.error('Cloudinary Upload Error:', err);
            return res.status(500).json({
                success: false,
                message: 'Failed to upload media'
            });
        }
    }

    let conversation;

    if (conversationId) {
        conversation = await Conversation.findOne({
            _id: conversationId,
            participants: { $in: [senderId] }
        });
    } else {
        conversation = await findConversation(senderId, receiverId);

        if (!conversation) {
            conversation = await Conversation.create({
                participants: [senderId, receiverId]
            });
        }
    }

    if (!conversation) {
        return res.status(404).json({
            success: false,
            message: 'Conversation not found'
        });
    }

    // Validate and retrieve the original status when this is a status reply.
    let statusReply;

    if (statusReplyInput) {
        const { statusId } = statusReplyInput;

        if (!statusId || !mongoose.isValidObjectId(statusId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status ID',
            });
        }

        const story = await Story.findById(statusId);

        if (!story) {
            return res.status(404).json({
                success: false,
                message: 'This status is no longer available',
            });
        }

        // A user cannot reply to their own status.
        if (story.user === senderId) {
            return res.status(403).json({
                success: false,
                message: 'You cannot reply to your own status',
            });
        }

        // Ensure the status owner belongs to this conversation.
        if (
            !conversation.participants.some(
                (participant) => String(participant) === story.user
            )
        ) {
            return res.status(403).json({
                success: false,
                message: 'You cannot reply to this status in this conversation',
            });
        }

        // A status reply must explicitly target the status owner.
        if (!receiverId || receiverId !== story.user) {
            return res.status(400).json({
                success: false,
                message: 'Status replies must be sent to the status owner',
            });
        }

        // Save a snapshot so the status preview survives expiration.
        statusReply = {
            statusId: String(story._id),
            ownerId: story.user,
            mediaType: story.mediaType,
            mediaUrl: story.mediaUrl,
            content: story.content,
            caption: story.caption,
            createdAt: story.createdAt,
        };
    }

    // Validate the message being replied to.
    let replyToMessage;

    if (replyTo) {
        if (
            typeof replyTo !== 'string' ||
            !mongoose.isValidObjectId(replyTo)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Invalid reply message ID'
            });
        }

        replyToMessage = await Message.findOne({
            _id: replyTo,
            conversationId: conversation._id
        });

        if (!replyToMessage) {
            return res.status(404).json({
                success: false,
                message: 'Original message not found in this conversation'
            });
        }
    }

    let linkPreview: ILinkPreview | undefined;

    const linkUrl = extractFirstUrl(text);

    if (linkUrl) {
        try {
            const metadata = await preview(linkUrl, {
                timeout: 5000,
                maxBytes: 30000,
            });

            if (
                metadata.statusCode >= 200 &&
                metadata.statusCode < 300 &&
                (metadata.title || metadata.description || metadata.image)
            ) {
                linkPreview = {
                    url: metadata.canonicalUrl || metadata.url || linkUrl,
                    title: metadata.title,
                    description: metadata.description,
                    image: metadata.image,
                    siteName: metadata.siteName || new URL(linkUrl).hostname,
                };
            }
        } catch (error) {
            console.warn('Link preview extraction failed:', error);
        }
    }

    const message = await Message.create({
        sender: senderId,
        // Always direct status replies to the status owner.
        receiver: statusReply?.ownerId || receiverId || conversation.participants.find(
            (p) => String(p) !== senderId
        ),
        conversationId: conversation._id,
        text: text?.trim(),
        mediaUrl: mediaUrl || undefined,
        mediaType,
        linkPreview,
        replyTo: replyToMessage?._id || undefined,

        // Attach status information when this is a status reply.
        statusReply,
    });

    conversation.lastMessage = message._id as any;
    conversation.updatedAt = new Date();

    await conversation.save();

    res.status(200).json({
        success: true,
        message
    });
};

// get all message in  conversation

export const getMessage = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;
    const { conversationId } = req.params;

    const conversation = await Conversation.findOne({
        _id: conversationId,
        participants: { $in: [userId] }
    });

    if (!conversation) {
        return res.status(404).json({
            success: false,
            message: 'Conversation not found'
        });
    }

    // Fetch messages without automatically marking them as read.
    // Read receipts are handled by the message_read WebSocket event.
    const messages = await Message.find({
        conversationId: conversation._id
    })
        .populate('replyTo', 'sender text mediaUrl mediaType createdAt')
        .sort({ createdAt: 1 });

    res.status(200).json({
        success: true,
        messages
    });
};


// add a reaction to a message
export const addReaction = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user!.id;
        const { messageId } = req.params;
        const { emoji } = req.body;

        const allowedEmojis = ['❤️', '😂', '👍', '😮', '😢', '🙏'];

        if (!allowedEmojis.includes(emoji)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid reaction emoji',
            });
        }

        const message = await Message.findById(messageId);

        if (!message) {
            return res.status(404).json({
                success: false,
                message: 'Message not found',
            });
        }

        // Confirm that the user belongs to this conversation.
        const conversation = await Conversation.findOne({
            _id: message.conversationId,
            participants: { $in: [userId] },
        });

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to react to this message',
            });
        }

        const existingReactionIndex = message.reactions.findIndex(
            (reaction) => reaction.userId === userId
        );

        if (existingReactionIndex !== -1) {
            const existingReaction = message.reactions[existingReactionIndex];

            if (existingReaction.emoji === emoji) {
                // Tapping the same emoji removes the reaction.
                message.reactions.splice(existingReactionIndex, 1);
            } else {
                // Selecting another emoji replaces the previous reaction.
                existingReaction.emoji = emoji;
            }
        } else {
            message.reactions.push({ userId, emoji });
        }

        await message.save();

        // Notify the other participant about the updated reaction.
        await handleConversationEvent(
            userId,
            String(message.conversationId),
            {
                type: 'message_reaction',
                messageId: String(message._id),
                conversationId: String(message.conversationId),
                reactions: message.reactions,
            }
        );

        return res.status(200).json({
            success: true,
            message,
        });

    } catch (error) {
        console.error('Add reaction error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to update reaction',
        });
    }
};


// edit a text message
export const editMessage = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user!.id;
        const { messageId } = req.params;
        const { text } = req.body;

        if (!mongoose.isValidObjectId(messageId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid message ID'
            });
        }

        if (typeof text !== 'string' || !text.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Message text cannot be empty'
            });
        }

        const message = await Message.findById(messageId);

        if (!message) {
            return res.status(404).json({
                success: false,
                message: 'Message not found'
            });
        }

        // Only the original sender can edit their message.
        if (message.sender !== userId) {
            return res.status(403).json({
                success: false,
                message: 'You can only edit your own messages'
            });
        }

        // Confirm the user still belongs to this conversation.
        const conversation = await Conversation.findOne({
            _id: message.conversationId,
            participants: { $in: [userId] }
        });

        if (!conversation) {
            return res.status(403).json({
                success: false,
                message: 'You are not authorized to edit this message'
            });
        }

        // This endpoint edits text messages, not media-only messages.
        if (!message.text) {
            return res.status(400).json({
                success: false,
                message: 'Only text messages can be edited'
            });
        }

        const updatedText = text.trim();

        // Rebuild the link preview so it matches the edited text.
        let updatedLinkPreview: ILinkPreview | undefined;
        const linkUrl = extractFirstUrl(updatedText);

        if (linkUrl) {
            try {
                const metadata = await preview(linkUrl, {
                    timeout: 5000,
                    maxBytes: 30000
                });

                if (
                    metadata.statusCode >= 200 &&
                    metadata.statusCode < 300 &&
                    (metadata.title || metadata.description || metadata.image)
                ) {
                    updatedLinkPreview = {
                        url: metadata.canonicalUrl || metadata.url || linkUrl,
                        title: metadata.title,
                        description: metadata.description,
                        image: metadata.image,
                        siteName: metadata.siteName || new URL(linkUrl).hostname
                    };
                }
            } catch (error) {
                console.warn('Edited message link preview extraction failed:', error);
            }
        }

        message.text = updatedText;
        message.linkPreview = updatedLinkPreview;
        message.isEdited = true;
        message.editedAt = new Date();

        await message.save();

        // Notify the other participant so their chat updates immediately.
        await handleConversationEvent(
            userId,
            String(message.conversationId),
            {
                type: 'message_edited',
                messageId: String(message._id),
                conversationId: String(message.conversationId),
                text: message.text,
                linkPreview: message.linkPreview,
                isEdited: message.isEdited,
                editedAt: message.editedAt
            }
        );

        return res.status(200).json({
            success: true,
            message
        });

    } catch (error) {
        console.error('Edit message error:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to edit message'
        });
    }
};

//delete a conversation 
export const deleteConversation = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;
    const { conversationId } = req.params;

    try {
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) {
            return res.status(404).json({ success: false, message: 'Conversation not found' });
        }
        // check if the user is a participant in the conversation
        const isParticipant = conversation.participants.some((p) => String(p) === userId);
        if (!isParticipant) {
            return res.status(403).json({ success: false, message: 'You are not authorized to delete this conversation' });
        }

        // notify the other participant before deleting
        await handleConversationEvent(userId, String(conversationId), { type: 'chat_deleted', conversationId });

        // delete all messages in the conversation
        await Message.deleteMany({ conversationId });
        // delete the conversation itself and all associated messages
        await Conversation.findByIdAndDelete(conversationId);

        res.status(200).json({ success: true, message: 'Conversation deleted successfully' });
    } catch (error) {
        console.error('Error deleting conversation:', error);
        res.status(500).json({ success: false, message: 'server error' });
    }
}


// Search messages across all conversations belonging to the current user.
export const searchMessages = async (req: AuthRequest, res: Response) => {
    try {
        const userId = req.user!.id;

        const query =
            typeof req.query.q === 'string'
                ? req.query.q.trim()
                : '';

        if (query.length < 2) {
            return res.status(400).json({
                success: false,
                message: 'Enter at least 2 characters to search',
            });
        }

        // Escape special regex characters supplied by the user.
        const escapedQuery = query.replace(
            /[.*+?^${}()|[\]\\]/g,
            '\\$&'
        );

        // Find only conversations that belong to this user.
        const conversations = await Conversation.find({
            participants: { $in: [userId] },
        }).populate('participants', 'name handle avatar');

        if (!conversations.length) {
            return res.status(200).json({
                success: true,
                results: [],
                total: 0,
            });
        }

        // Map each conversation to its other participant.
        const participantMap = new Map<string, any>();

        for (const conversation of conversations) {
            const participants = conversation.participants as any[];

            const otherParticipant = participants.find(
                (participant: any) =>
                    String(participant?._id ?? participant) !== userId
            );

            if (otherParticipant) {
                participantMap.set(
                    String(conversation._id),
                    otherParticipant
                );
            }
        }

        const conversationIds = conversations.map(
            (conversation) => conversation._id
        );

        // Search message text across the user's conversations.
        const messages = await Message.find({
            conversationId: { $in: conversationIds },
            text: {
                $regex: escapedQuery,
                $options: 'i',
            },
        })
            .sort({ createdAt: -1 })
            .limit(30)
            .lean();

        const results = messages.map((message) => ({
            ...message,
            participant: participantMap.get(
                String(message.conversationId)
            ),
        }));

        return res.status(200).json({
            success: true,
            results,
            total: results.length,
        });

    } catch (error) {
        console.error('SEARCH MESSAGES ERROR:', error);

        return res.status(500).json({
            success: false,
            message: 'Failed to search messages',
        });
    }
};
