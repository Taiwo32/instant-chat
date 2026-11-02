import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import Conversation from "../models/Conversation.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";
import Message, { type ILinkPreview } from "../models/Message.js";
import { preview } from "linkpeek";
import { handleConversationEvent } from "../socket/socketManager.js";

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

    const other = (conversation.participants as any[]).find((p: any) => String(p._id !== userId));

    res.status(200).json({
        success: true,
        conversation: { _id: conversation._id, participant: other, lastMessage: conversation.lastMessage }
    });
}

//get all conversation for the current user 
export const getConversations = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;
    const conversations = await Conversation.find({ participants: { $in: [userId] } })
        .populate('participants', 'name email handle avatar  lastSeen isOnline ')
        .populate('lastMessage')
        .sort({ updatedAt: -1 })

    const shaped = conversations.map((c) => {
        const other = (c.participants as any[]).find((p: any) => String(p._id) !== userId);
        return { _id: c._id, isGroup: false, participant: other, lastMessage: c.lastMessage, updatedAt: c.updatedAt };
    });
    res.status(200).json({ success: true, conversations: shaped });
}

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
    const { receiverId, conversationId, text, } = req.body;
    const file = req.file; // Assuming you're using multer for file uploads

    if ((!receiverId && !conversationId) || (!text?.trim() && !file)) {
        res.status(400).json({ success: false, message: 'receiverId/conversationId and (text or file) are required' });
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
                const uploadStream = cloudinary.uploader.upload_stream({ folder: 'instant_chat', resource_type: resourceType }, (error, result) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve(result as any);
                    }
                });
                const readableStream = new Readable()
                readableStream.push(file.buffer);
                readableStream.push(null); // Signal the end of the stream
                readableStream.pipe(uploadStream);

            });
            const result = await uploadPromise;
            mediaUrl = result.secure_url;
        } catch (err) {
            console.error('Cloudinary Upload Error:', err);
            return res.status(500).json({ success: false, message: 'Failed to upload media' });
        }
    }

    let conversation;
    if (conversationId) {
        conversation = await Conversation.findOne({ _id: conversationId, participants: { $in: [senderId] } });
    } else {
        conversation = await findConversation(senderId, receiverId);
        if (!conversation) {
            conversation = await Conversation.create({ participants: [senderId, receiverId] });
        }
    }

    if (!conversation) {
        return res.status(404).json({ success: false, message: 'Conversation not found' });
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
        receiver: receiverId || conversation.participants.find((p) => String(p) !== senderId),
        conversationId: conversation._id,
        text: text?.trim(),
        mediaUrl: mediaUrl || undefined,
        mediaType,
        linkPreview,
    });

    conversation.lastMessage = message._id as any;
    conversation.updatedAt = new Date();
    await conversation.save();

    res.status(200).json({ success: true, message });


}
// get all message in  conversation
export const getMessage = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;
    const { conversationId } = req.params;

    const conversation = await Conversation.findOne({ _id: conversationId, participants: { $in: [userId] } });
    if (!conversation) {
        return res.status(404).json({ success: false, message: 'Conversation not found' });
    }

    const messages = await Message.find({ conversationId: conversation._id }).sort({ createdAt: 1 });
    await Message.updateMany({ conversationId, receiver: userId, read: false }, { read: true });

    res.status(200).json({ success: true, messages });
}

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
        await Conversation.findByIdAndDelete( conversationId );

        res.status(200).json({ success: true, message: 'Conversation deleted successfully' });
    } catch (error) {
        console.error('Error deleting conversation:', error);
        res.status(500).json({ success: false, message: 'server error' });
    }
}
