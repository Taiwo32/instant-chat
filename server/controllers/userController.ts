import { Response } from "express";
import User from "../models/User.js";
import { AuthRequest } from "../middlewares/auth.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";
import { broadcastUserUpdate } from "../socket/socketManager.js";


//get all users
export const getUsers = async (req: AuthRequest, res: Response) => {
    try {
        const users = await User.find({ _id: { $ne: req.user!.id } }).select('name email handle avatar bio lastSeen isOnline createdAt updatedAt');
        res.status(200).json({ success: true, data: users });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
}

// search users by name or handle 
export const searchUsers = async (req: AuthRequest, res: Response) => {
    try {
        const { query } = req.query;
        if (!query || typeof query !== 'string') {
            return res.status(200).json({ success: true, users: [] });
        }
        const regex = new RegExp(query, 'i'); // case-insensitive search
        const users = await User.find({
            _id: { $ne: req.user!.id },
            $or: [{ name: regex }, { email: regex }, { handle: regex }]
        }).select('name email handle avatar bio lastSeen isOnline createdAt updatedAt').limit(20);
        res.status(200).json({ success: true, users });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
}

// get current user profile
export const getProfile = async (req: AuthRequest, res: Response) => {
    try {
        const user = await User.findById(req.user!.id);
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }
        res.status(200).json({ success: true, user });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
}


// Get another user's public profile by ID
export const getUserById = async (
    req: AuthRequest,
    res: Response
) => {
    try {
        const id = Array.isArray(req.params.id)
            ? req.params.id[0]
            : req.params.id;

        console.log('[PUBLIC PROFILE REQUEST]', {
            params: req.params,
            requestedId: id,
            authenticatedUser: req.user?.id,
        });

        // Find user using their Clerk ID.
        const user = await User.findOne({ _id: id }).select(
            'name handle avatar bio isOnline lastSeen'
        );

        console.log('[PUBLIC PROFILE RESULT]', {
            found: !!user,
            userId: user?._id,
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found',
            });
        }

        // Return only public profile information.
        return res.status(200).json({
            success: true,
            user,
        });

    } catch (error) {
        console.error('Get public profile error:', error);

        return res.status(500).json({
            success: false,
            message: 'Server Error',
        });
    }
};


// update profile (name, bio, handle, avatar)

export const updateProfile = async (req: AuthRequest, res: Response) => {
    try {

        console.log('REQ FILE:', req.file);
        console.log('REQ BODY:', req.body);
        const { name, handle, avatar, bio } = req.body;
        const file = req.file; // Assuming you're using multer for file uploads

        if (handle) {
            const handleExists = await User.findOne({ handle, _id: { $ne: req.user!.id } });
            if (handleExists) {
                return res.status(400).json({ success: false, message: 'Handle already in use' });
            }
        }

        let avatarUrl = '';
        if (file) {
            try {
                const uploadPromise = new Promise<{ secure_url: string }>((resolve, reject) => {
                    const uploadStream = cloudinary.uploader.upload_stream({ folder: 'avatars' }, (error, result) => {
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
                avatarUrl = result.secure_url;
            } catch (err) {
                console.error('Avatar Upload Error:', err);
                return res.status(500).json({ success: false, message: 'Failed to upload avatar' });
            }
        }
        const updateData: any = {
            ...(name && { name }),
            ...(bio !== undefined && { bio }),
            ...(handle && { handle: handle.toLowerCase() }),
        }

        if (avatarUrl) {
            updateData.avatar = avatarUrl;
        }

        const updated = await User.findByIdAndUpdate(req.user!.id, updateData, { returnDocument: 'after', });

        if (updated) {
            broadcastUserUpdate(updated);
        }

        res.status(200).json({ success: true, user: updated });

    } catch (error) {
        res.status(500).json({ success: false, message: 'Server Error' });
    }
}