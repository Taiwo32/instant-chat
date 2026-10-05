import { NextFunction, Request, Response } from 'express';
import { clerkMiddleware, clerkClient, getAuth, } from '@clerk/express'
import User from '../models/User.js';

export interface AuthRequest extends Request {
    user?: {
        id: string,
        email: string,
        name: string
    };
}

export const authMiddleware = async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
        const { userId } = getAuth(req);
        if (!userId) {
            return res.status(401).json({success: false, message: 'Unauthorized' });
        }

        // check if user exist in the database 
        let localUser = await User.findById(userId);

        if (!localUser) {
            // Lazy sync: fetch details from Clerk api
            const clerkUser = await clerkClient.users.getUser(userId);
            const email = clerkUser.emailAddresses[0]?.emailAddress;
            const name = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') || clerkUser.username || 'Anonymous';;

            const handle = clerkUser.username || clerkUser.emailAddresses[0]?.emailAddress.split('@')[0] || userId;

            // ensure unique handle by appending a random number if necessary
            let finalHandle = handle.toLocaleLowerCase().replace(/[^a-z0-9]/g, '');
            let handleExists = await User.findOne({ handle: finalHandle });
            let counter = 1;
            while (handleExists) {
                const testHandle = `${finalHandle}${counter}`;
                handleExists = await User.findOne({ handle: testHandle });
                if (!handleExists) {
                    finalHandle = testHandle;
                    break;
                }
                counter++;
            }
            localUser = await User.create({
                _id: userId,
                name,
                email: email.toLocaleLowerCase(),
                handle: finalHandle,
                avatar: clerkUser.imageUrl || '',
                bio: 'Hey there! I am using InstantChat.',
                isOnline: true,
                lastSeen: new Date()
            });
        }

        // Attach user info to the request for compatibility
        req.user = {
            id: localUser._id,
            email: localUser.email,
            name: localUser.name,
        };
        next();
        
    } catch (error) {
        console.error('Auth Middleware Error:', error);
        return res.status(500).json({success: false, message: 'Invalid or expired token' });
    }
}
    