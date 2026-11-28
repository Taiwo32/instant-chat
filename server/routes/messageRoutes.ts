import { Router } from "express";
import { deleteConversation, getConversations, getMessage, getOrCreateConversation, sendMessage, addReaction, editMessage, searchMessages } from "../controllers/messageController.js";
import upload from "../middlewares/upload.js";
import { authMiddleware } from "../middlewares/auth.js";


const messageRouter = Router();

messageRouter.use(authMiddleware)
messageRouter.get('/search', searchMessages);
messageRouter.get('/conversations', getConversations);
messageRouter.get('/conversations/:conversationId/messages', getMessage);
messageRouter.get('/conversations/with/:targetUserId', getOrCreateConversation);
messageRouter.post('/send', upload.single('file'), sendMessage);
messageRouter.post('/:messageId/reaction', addReaction);
messageRouter.put('/:messageId/edit', editMessage);
messageRouter.delete('/conversations/:conversationId', deleteConversation);

export default messageRouter;