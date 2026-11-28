import { Router } from "express";
import { getProfile, getUsers, searchUsers, updateProfile, getUserById } from "../controllers/userController.js";
import upload from "../middlewares/upload.js";
import { authMiddleware } from "../middlewares/auth.js";

const userRouter = Router();

userRouter.use(authMiddleware)

userRouter.get('/', getUsers);
userRouter.get('/search', searchUsers);
userRouter.get('/profile', getProfile);

// Get another user's public profile
userRouter.get('/:id', getUserById);

userRouter.put('/profile', upload.single('avatar'), updateProfile);

export default userRouter;