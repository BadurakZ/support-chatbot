import { ChatController } from './chat.js';

const controller = new ChatController();

controller.init().catch((error) => {
  console.error(error);
});
