import { Router } from "express";
import { deleteConversation, getConversations, getMessage, getOrCreateConversation, sendMessage, addReaction } from "../controllers/messageController.js";
import upload from "../middlewares/upload.js";
import { authMiddleware } from "../middlewares/auth.js";


const messageRouter = Router();

messageRouter.use(authMiddleware)

messageRouter.get('/conversations', getConversations);
messageRouter.get('/conversations/:conversationId/messages', getMessage);
messageRouter.get('/conversations/with/:targetUserId', getOrCreateConversation);
messageRouter.post('/send', upload.single('file'), sendMessage);
messageRouter.post('/:messageId/reaction', addReaction);

messageRouter.delete('/conversations/:conversationId', deleteConversation);

export default messageRouter;