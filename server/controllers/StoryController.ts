
import { Response } from "express";
import { AuthRequest } from "../middlewares/auth.js";
import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";
import Story from "../models/Story.js";
import { broadcastStoriesChanged } from "../socket/socketManager.js";

// Create a new text, image or video story
export const createStory = async (req: AuthRequest, res: Response) => {
    const userId = req.user!.id;
    const file = req.file;

    try {
        const content = typeof req.body.content === "string"
            ? req.body.content.trim()
            : "";

        const caption = typeof req.body.caption === "string"
            ? req.body.caption.trim()
            : "";

        const backgroundColor =
            typeof req.body.backgroundColor === "string"
                ? req.body.backgroundColor
                : "#252525";

        // Text-only story
        if (!file) {
            if (!content) {
                return res.status(400).json({
                    success: false,
                    message: "Text content is required",
                });
            }

            const story = await Story.create({
                user: userId,
                mediaType: "text",
                content,
                backgroundColor,
            });

            await story.populate("user", "name avatar handle");

            broadcastStoriesChanged(
                "created",
                userId,
                String(story._id)
            );

            return res.status(201).json({
                success: true,
                story,
            });
        }

        // Image or video story
        const resourceType = file.mimetype.startsWith("video")
            ? "video"
            : file.mimetype.startsWith("image")
                ? "image"
                : null;

        if (!resourceType) {
            return res.status(400).json({
                success: false,
                message: "Only image and video files are supported",
            });
        }

        const uploadResult = await new Promise<{
            secure_url: string;
            public_id: string;
        }>((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    folder: "instant_chat_stories",
                    resource_type: resourceType,
                },
                (error, result) => {
                    if (error || !result) {
                        reject(error || new Error("Upload failed"));
                    } else {
                        resolve({
                            secure_url: result.secure_url,
                            public_id: result.public_id,
                        });
                    }
                }
            );

            Readable.from(file.buffer).pipe(uploadStream);
        });

        const story = await Story.create({
            user: userId,
            mediaType: resourceType,
            mediaUrl: uploadResult.secure_url,
            publicId: uploadResult.public_id,
            caption,
            backgroundColor,
        });

        await story.populate("user", "name avatar handle");

        broadcastStoriesChanged(
            "created",
            userId,
            String(story._id)
        );

        return res.status(201).json({
            success: true,
            story,
        });

    } catch (error) {
        console.error("Story creation error:", error);

        return res.status(500).json({
            success: false,
            message: "Story creation failed",
        });
    }
};


// Get active stories grouped by user
export const getStories = async (req: AuthRequest, res: Response) => {
    try {
        const stories = await Story.find({
            createdAt: {
                $gt: new Date(Date.now() - 24 * 60 * 60 * 1000)
            }
        })
            .sort({ createdAt: -1 })
            .populate("user", "name avatar handle");

        const grouped: Record<string, any> = {};

        stories.forEach((story: any) => {
            if (!story.user) return;

            const userId = String(story.user._id);

            if (!grouped[userId]) {
                grouped[userId] = {
                    user: story.user,
                    stories: [],
                };
            }

            grouped[userId].stories.push(story);
        });

        return res.status(200).json({
            success: true,
            stories: Object.values(grouped),
        });

    } catch (error) {
        console.error("Get stories error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch stories",
        });
    }
};


// Edit text status or image/video caption

export const updateStory = async (req: AuthRequest, res: Response) => {
    try {
        const story = await Story.findOne({
            _id: req.params.id,
            user: req.user!.id,
            createdAt: {
                $gt: new Date(Date.now() - 24 * 60 * 60 * 1000),
            },
        });

        if (!story) {
            return res.status(404).json({
                success: false,
                message: "Story not found or expired",
            });
        }

        if (story.mediaType === "text") {

            if (
                typeof req.body.content !== "string" ||
                !req.body.content.trim()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Valid text content is required",
                });
            }

            story.content = req.body.content.trim();

            // Allow text background colour to be edited
            if (req.body.backgroundColor !== undefined) {
                if (
                    typeof req.body.backgroundColor !== "string" ||
                    !/^#[0-9A-Fa-f]{6}$/.test(req.body.backgroundColor)
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid background colour",
                    });
                }

                story.backgroundColor = req.body.backgroundColor;
            }

        } else {

            if (typeof req.body.caption !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Caption is required",
                });
            }

            story.caption = req.body.caption.trim();
        }

        await story.save();

        broadcastStoriesChanged(
            "updated",
            req.user!.id,
            String(story._id)
        );

        return res.status(200).json({
            success: true,
            message: "Story updated successfully",
            story,
        });

    } catch (error) {
        console.error("Story update error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update story",
        });
    }
};



// Delete a story before its expiration
export const deleteStory = async (req: AuthRequest, res: Response) => {
    try {
        const story = await Story.findOneAndDelete({
            _id: req.params.id,
            user: req.user!.id,
        });

        if (!story) {
            return res.status(404).json({
                success: false,
                message: "Story not found",
            });
        }

        // Delete the associated Cloudinary asset
        if (story.publicId && story.mediaType !== "text") {
            try {
                await cloudinary.uploader.destroy(story.publicId, {
                    resource_type: story.mediaType === "video"
                        ? "video"
                        : "image",
                    invalidate: true,
                });
            } catch (cloudinaryError) {
                console.error(
                    "Cloudinary deletion error:",
                    cloudinaryError
                );
            }
        }

        broadcastStoriesChanged(
            "deleted",
            req.user!.id,
            String(story._id)
        );

        return res.status(200).json({
            success: true,
            message: "Story deleted successfully",
        });

    } catch (error) {
        console.error("Story deletion error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete story",
        });
    }
};
