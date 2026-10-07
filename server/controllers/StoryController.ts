import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";
import Story from "../models/Story.js";


// create a new story 
export const createStory = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;
    const file = req.file;

    if (!file) {
        return res.status(400).json({ success: false, message: 'media file is required' });
    }
    
    try {
                const resourceType = file.mimetype.startsWith('video') ? 'video' : 'image';
    
    
                const uploadPromise = new Promise<{ secure_url: string }>((resolve, reject) => {
                    const uploadStream = cloudinary.uploader.upload_stream({ folder: 'instant_chat_stories', resource_type: resourceType }, (error, result) => {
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
                
                const story = await Story.create({
                    user: userId,
                    mediaUrl: result.secure_url,
                    mediaType: resourceType
                });

                await story.populate('user', 'name avatar handle');
                res.status(201).json({ success: true, story });
    } catch (err) {
        console.error('Story upload error:', err);
        return res.status(500).json({ success: false, message: 'Story upload failed' });
    }
}
// get all stories for the current user
export const getStories = async (req: AuthRequest, res: Response) => {
    const stories = await Story.find().sort({ createdAt: -1 }).populate('user', 'name avatar handle');

    // group stories by user
    const grouped: any = {};
    stories.forEach((s: any) => {
        const uid = String(s.user._id);
        if (!grouped[uid]) {
            grouped[uid] = {
                user: s.user,
                stories: []
            };
        }
        grouped[uid].stories.push(s);
    });

    res.status(200).json({ success: true, stories: Object.values(grouped) });
}
