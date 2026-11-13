const HOST = process.env.EXPO_PUBLIC_API_HOST || "localhost";

export const API_BASE_URL = `http://${HOST}:3000`;
export const WS_URL = `ws://${HOST}:3000`;