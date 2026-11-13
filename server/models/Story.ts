import mongoose, { Document, Model, Schema } from "mongoose";

export interface IStory extends Document {
    user: string;
    mediaUrl?: string;
    mediaType: 'text' | 'image' | 'video';
    content?: string;
    caption?: string;
    backgroundColor?: string;
    publicId?: string;
    createdAt: Date;
}

const StorySchema = new Schema<IStory>({
    user: {type: String, ref: 'User',required: true },
    mediaUrl: { type: String, required: false},
    mediaType: { type: String, enum: ['text','image', 'video'], required: true },
    content: { type: String, trim: true, maxLength: 500 },
    caption: { type: String, trim: true, maxLength: 500 },
    backgroundColor: { type: String, default: '#252525' },
    publicId: { type: String, required: false },
    createdAt: { type: Date, default: Date.now, expires: 86400 } // 24 hours in seconds,
},
);

const Story: Model<IStory> = mongoose.model('Story', StorySchema);

export default Story;