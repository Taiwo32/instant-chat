import mongoose, { Document, Model, Schema } from "mongoose";
import { IMessage } from "./Message.js";

export interface IConversation extends Document {
   participants: string[]; // Array of user IDs
   lastMessage?: mongoose.Types.ObjectId; // Reference to the last message
   updatedAt: Date;
}

const ConversationSchema = new Schema<IConversation>({
    participants: [{ type: String, ref: 'User', required: true }],
    lastMessage: { type: Schema.Types.ObjectId, ref: 'Message' },
}, { timestamps: true }
);

ConversationSchema.index({ participants: 1 }) // Ensure unique combination of participants

const Conversation: Model<IConversation> = mongoose.model('Conversation', ConversationSchema);

export default Conversation;