
import { NextFunction, Response, Request } from 'express';
import { clerkClient, getAuth } from '@clerk/express';
import User from '../models/User.js';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        email: string;
        name: string;
    };
}

export const authMiddleware = async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const { userId } = getAuth(req);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized',
            });
        }

        // Check whether this Clerk user already exists locally.
        let localUser = await User.findById(userId);

        if (!localUser) {
            // Fetch user details from Clerk for initial synchronization.
            const clerkUser = await clerkClient.users.getUser(userId);

            const email = clerkUser.emailAddresses[0]?.emailAddress;

            if (!email) {
                return res.status(400).json({
                    success: false,
                    message: 'User account has no email address',
                });
            }

            const name =
                [clerkUser.firstName, clerkUser.lastName]
                    .filter(Boolean)
                    .join(' ') ||
                clerkUser.username ||
                'Anonymous';

            const handle =
                clerkUser.username ||
                email.split('@')[0] ||
                userId;

            // Generate a unique handle.
            let finalHandle = handle
                .toLowerCase()
                .replace(/[^a-z0-9]/g, '');

            if (!finalHandle) {
                finalHandle = `user${Date.now()}`;
            }

            let counter = 1;

            while (
                await User.findOne({ handle: finalHandle })
            ) {
                finalHandle = `${handle
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '')}${counter}`;

                counter++;
            }

            // Create the local profile.
            // If another simultaneous request creates it first,
            // retrieve the existing profile instead of failing.
            try {
                localUser = await User.create({
                    _id: userId,
                    name,
                    email: email.toLowerCase(),
                    handle: finalHandle,
                    avatar: clerkUser.imageUrl || '',
                    bio: 'Hey there! I am using InstantChat.',
                    isOnline: true,
                    lastSeen: new Date(),
                });
            } catch (createError: any) {
                // Handle simultaneous creation of the same Clerk user.
                if (createError.code === 11000) {
                    localUser = await User.findById(userId);

                    if (!localUser) {
                        throw createError;
                    }
                } else {
                    throw createError;
                }
            }
        }

        // Attach the local user to the request.
        req.user = {
            id: localUser._id,
            email: localUser.email,
            name: localUser.name,
        };

        next();

    } catch (error) {
        console.error('Auth Middleware Error:', error);

        return res.status(500).json({
            success: false,
            message: 'Authentication synchronization failed',
        });
    }
};
