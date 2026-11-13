import { Router } from "express";
import upload from "../middlewares/upload.js";
import { createStory, getStories, updateStory, deleteStory, } from "../controllers/StoryController.js";
import { authMiddleware } from "../middlewares/auth.js";

const storyRouter = Router();


storyRouter.use(authMiddleware);

storyRouter.post('/', upload.single('file'), createStory);
storyRouter.get('/', getStories);

storyRouter.patch("/:id", updateStory);

storyRouter.delete("/:id", deleteStory);

export default storyRouter;