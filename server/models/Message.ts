import mongoose, { Document, Model, Schema } from "mongoose";

export interface IMessage extends Document {
    sender: string;
    receiver?: string;
    conversationId: mongoose.Types.ObjectId;
    text?: string;
    mediaUrl?: string;
    mediaType?: 'image' | 'video' | 'audio' ;
    read: boolean;
    linkPreview?: ILinkPreview;
    reactions: IMessageReaction[];
    createdAt: Date;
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
    sender: {type: String, ref: 'User',required: true },
    receiver: {type: String, ref: 'User',},
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    text: { type: String, trim: true },
    mediaUrl: { type: String },
    mediaType: { type: String, enum: ['image', 'video', 'audio'] },
    linkPreview: {url: String, title: { type: String, default: null }, description: { type: String, default: null }, image: { type: String, default: null }, siteName: { type: String, default: '' } },
    reactions: {type: [{userId: { type: String, required: true }, emoji: { type: String, required: true },}], default: [],},
    read: { type: Boolean, default: false },
}, { timestamps: true }
);

const Message: Model<IMessage> = mongoose.model('Message', MessageSchema);

export default Message;