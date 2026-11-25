import mongoose, { Document, Model, Schema } from "mongoose";

export interface IMessage extends Document {
    sender: string;
    receiver?: string;
    conversationId: mongoose.Types.ObjectId;
    text?: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video' | 'audio';
    read: boolean;
    linkPreview?: ILinkPreview;
    reactions: IMessageReaction[];
    replyTo?: mongoose.Types.ObjectId | null;
    isEdited: boolean;
    editedAt?: Date | null;
    createdAt: Date;

    // Snapshot of the original status for status replies.
    statusReply?: {
        statusId: string;
        ownerId: string;
        mediaType: 'text' | 'image' | 'video';
        mediaUrl?: string;
        content?: string;
        caption?: string;
        createdAt: Date;
    } | null;
}
export interface ILinkPreview {
    url: string;
    title: string | null;
    description: string | null;
    image: string | null;
    siteName: string;
}

export interface IMessageReaction {
    userId: string;
    emoji: string;
}

const MessageSchema = new Schema<IMessage>({
    sender: { type: String, ref: 'User', required: true },
    receiver: { type: String, ref: 'User', },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    text: { type: String, trim: true },
    mediaUrl: { type: String },
    mediaType: { type: String, enum: ['image', 'video', 'audio'] },
    linkPreview: { url: String, title: { type: String, default: null }, description: { type: String, default: null }, image: { type: String, default: null }, siteName: { type: String, default: '' } },
    reactions: { type: [{ userId: { type: String, required: true }, emoji: { type: String, required: true }, }], default: [], },
    replyTo: { type: Schema.Types.ObjectId, ref: 'Message', default: null },
    statusReply: {statusId: { type: String },ownerId: { type: String },mediaType: {type: String,enum: ['text', 'image', 'video'],},mediaUrl: { type: String },content: { type: String },caption: { type: String },createdAt: { type: Date },},
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date, default: null },
    read: { type: Boolean, default: false },
}, { timestamps: true }
);

const Message: Model<IMessage> = mongoose.model('Message', MessageSchema);

export default Message;