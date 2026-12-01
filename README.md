# InstantChat 💬

**InstantChat** is a cross-platform real-time messaging application built with React Native, Expo, TypeScript, Node.js, Express, and MongoDB.

The application brings modern messaging and social communication together in one place, allowing users to connect, communicate, share media, discover people, and interact through temporary status updates.

InstantChat is designed with a focus on real-time communication, intuitive user experience, and a clean, modern interface.

---
## 📱 Application Screenshots

Here is a look at the InstantChat mobile application and its user interface.

### Conversations

![InstantChat Conversations](screenshots/conversations.png)

### Real-Time Messaging

![InstantChat Chat Screen](screenshots/chat-screen.png)

### Stories and Status Updates

![InstantChat Stories](screenshots/stories.png)

### Create Status

![InstantChat Create Status](screenshots/create-status.png)

### User Profile

![InstantChat Profile](screenshots/profile.png)

### Discover and Search

![InstantChat Search](screenshots/search.png)

### Settings

![InstantChat Settings](screenshots/settings.png)
## ✨ Features

### 💬 Messaging & Conversations

- Real-time one-to-one messaging.
- Instant message delivery using WebSockets.
- Message delivery and read receipts.
- Unread message counters.
- Online and offline presence indicators.
- Last seen information.
- Typing indicators.
- Reply to messages.
- Edit sent messages.
- Emoji reactions.
- Conversation previews.
- Search messages within conversations.
- Search users by name, email, or username.
- Persistent chat scroll position.
- New message indicators when reading older messages.

### 📎 Rich Media Messaging

- Image messaging.
- Video messaging and playback.
- Voice message playback interface.
- Audio waveform and playback progress.
- Website link previews.
- Link preview cards displaying available metadata, including title, description, image, and source.

### 📸 Stories & Status Updates

- Create text-based status updates.
- Select background colours for text statuses.
- Share image and video statuses.
- Add captions to media statuses.
- View other users' statuses.
- Story progress indicators.
- Reply to statuses directly through conversations.
- Edit and delete status updates.
- Automatic status expiration after 24 hours.

### 🎉 Interactive Chat Effects

InstantChat includes keyword-triggered festive message effects.

Examples include:

- Christmas greetings with animated snowflake effects.
- Special effects for New Year greetings.

These effects add a more engaging experience to conversations.

### 👤 User Profiles

- User profile pages.
- Profile pictures and avatars.
- Display names.
- Unique usernames/handles.
- Email information.
- Profile biography.
- Edit profile information.
- Update profile pictures.

### 🔐 Authentication & Security

- Clerk authentication integration.
- Secure session management.
- Backend authentication middleware.
- Protected API endpoints.
- User synchronization between Clerk and MongoDB.

### ⚙️ Settings & Account Management

- Application settings navigation.
- Notifications settings navigation.
- Privacy and security navigation.
- Help and support navigation.
- Sign-out functionality.

### 📞 Voice & Video Calling

The chat interface includes voice and video call controls.

**Status:** Calling functionality is under development. Full provider integration and end-to-end calling functionality are not yet verified.

---

## 🛠️ Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React Native | Cross-platform mobile application |
| Expo SDK ~58.1.0 | Development and native tooling |
| React 19.3.0 | UI library |
| TypeScript ~6.0.3 | Type safety |
| Expo Router ~58.0.33 | File-based navigation |
| React Native Web | Web support |
| Tailwind CSS / styling utilities | UI styling where configured |
| React Native Reanimated | Animations |
| Lottie React Native | Animated effects |
| Axios | API requests |
| Clerk Expo | Authentication |
| Expo Secure Store | Secure local storage |
| Expo Image Picker | Media selection |
| Expo Image | Image rendering |
| Expo Audio | Audio functionality |
| Expo Video | Video playback |
| React Native SVG | SVG graphics |
| Expo Linear Gradient | Gradient backgrounds |
| Expo Clipboard | Clipboard functionality |
| Expo Haptics | Haptic feedback |

### Backend

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express 5 | Backend framework |
| TypeScript | Backend type safety |
| MongoDB | Database |
| Mongoose 9 | Database modelling |
| Clerk Express | Server authentication |
| WebSocket (ws) | Real-time communication |
| Cloudinary | Media storage |
| Multer | File uploads |
| LinkPeek | Website metadata and previews |
| CORS | Cross-origin configuration |
| dotenv | Environment configuration |
| tsx | TypeScript execution |
| Nodemon | Development server |

---

## 📁 Project Structure

The project is organized into two main applications: the frontend client and the backend server.

```text
instantchat/
│
├── server/
│   ├── config/
│   ├── middlewares/
│   ├── models/
│   ├── controllers/
│   ├── routes/
│   ├── socket/
│   ├── server.ts
│   └── package.json
│
├── client/
│   ├── app/
│   ├── assets/
│   ├── components/
│   ├── constants/
│   ├── context/
│   ├── types/
│   ├── utils/
│   └── package.json
│
└── README.md
```

### Main Application Responsibilities

**Client**
- `app/` – Application screens and navigation.
- `components/` – Reusable UI components.
- `context/` – Global application state and communication logic.
- `constants/` – Application constants.
- `types/` – TypeScript interfaces and types.
- `utils/` – Utility functions.

**Server**
- `config/` – Database and service configuration.
- `middlewares/` – Authentication and request middleware.
- `models/` – MongoDB/Mongoose schemas.
- `controllers/` – Application business logic.
- `routes/` – API route definitions.
- `socket/` – WebSocket communication and real-time events.
- `server.ts` – Backend entry point.

---

## 🚀 Getting Started

### Prerequisites

Before running InstantChat, ensure you have:

- Node.js installed.
- npm installed.
- MongoDB database (local or MongoDB Atlas).
- Clerk account and application.
- Cloudinary account.
- Git installed.
- Expo Go compatible with the project's Expo SDK, or an appropriate development build.

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd instantchat
```

### 2. Install Backend Dependencies

Open a terminal:

```bash
cd server
npm install
```

### 3. Configure Backend Environment Variables

Create a `.env` file inside the `server` directory.

Example configuration:

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string

CLERK_SECRET_KEY=your_clerk_secret_key

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret
```

**Important:** These are example variable names. Confirm the exact names against your backend configuration files before using them.

### 4. Start the Backend

For development:

```bash
npm run server
```

For the regular start command:

```bash
npm start
```

### 5. Install Frontend Dependencies

Open another terminal:

```bash
cd instantchat/client
npm install
```

### 6. Configure Frontend Environment Variables

Create a `.env` file inside the `client` directory.

```env
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key

EXPO_PUBLIC_API_HOST=your_backend_host_or_local_ip
```

**Important:** Never expose your Clerk secret key or other backend credentials in frontend environment variables.

When testing on a physical iPhone, use your computer's reachable local-network IP address instead of `localhost`.

### 7. Start the Frontend

```bash
npm start
```

Run on the supported platforms:

```bash
npm run ios
```

```bash
npm run android
```

```bash
npm run web
```

---

## 📜 Available Scripts

### Client Scripts

| Command | Description |
|---|---|
| `npm start` | Starts Expo development server |
| `npm run ios` | Starts Expo for iOS |
| `npm run android` | Starts Expo for Android |
| `npm run web` | Starts Expo for web |
| `npm run lint` | Runs Expo lint |
| `npm run reset-project` | Runs project reset script |

### Server Scripts

| Command | Description |
|---|---|
| `npm start` | Starts backend using tsx |
| `npm run server` | Starts development server with Nodemon |
| `npm run build` | Compiles TypeScript |

---

## 🏗️ Architecture Overview

InstantChat follows a client-server architecture.

### Frontend

The frontend is built with React Native and Expo Router.

It handles:
- Application navigation.
- Authentication interface.
- Conversation management.
- Message rendering.
- Media selection and presentation.
- Profile management.
- Status updates.
- Real-time UI updates.

### Backend

The backend uses Node.js, Express, and MongoDB.

It handles:
- User management.
- Authentication middleware.
- Message operations.
- Conversation operations.
- Media upload processing.
- Status management.
- Database operations.
- WebSocket communication.

### Real-Time Communication

InstantChat uses WebSockets through the `ws` package for real-time communication.

This supports the application's real-time messaging functionality, including message events, delivery/read updates, and presence-related communication.

### Database

MongoDB is used for persistent application data, with Mongoose providing schema definitions and database operations.

### Authentication

Clerk provides authentication and session management, with Clerk Express middleware used on the backend to protect relevant endpoints.

### Media Storage

Cloudinary is integrated for cloud-based media storage and delivery, while Multer handles incoming multipart uploads.

---

## 🔒 Security Considerations

- Keep environment files out of version control.
- Never expose secret keys in frontend code.
- Protect private API endpoints with backend authentication.
- Validate incoming requests.
- Validate uploaded file types and sizes.
- Use secure HTTPS connections in production.
- Use secure WebSocket connections (`wss://`) in production.
- Avoid logging authentication tokens and sensitive information.
- Configure CORS appropriately for production environments.

---

## 🧪 Testing & Development

InstantChat has been developed and tested incrementally.

Development and testing have included:

- iPhone testing through Expo Go.
- Real-time messaging between multiple devices.
- Authentication and account registration.
- Message delivery and read receipts.
- Media and status interfaces.
- Profile editing.
- WebSocket communication.
- Backend API integration.

Further cross-platform testing and production validation are ongoing.

---

## 🗺️ Future Improvements

Planned improvements include:

- Complete voice and video calling integration.
- Additional messaging interactions.
- Further performance optimizations.
- Enhanced notification functionality.
- Improved production deployment and monitoring.
- Additional privacy and security controls.
- Expanded cross-platform testing.

---

## 📚 Documentation & References

- [Expo Documentation](https://docs.expo.dev/)
- [React Native Documentation](https://reactnative.dev/docs/getting-started)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Node.js Documentation](https://nodejs.org/docs/latest/api/)
- [Express Documentation](https://expressjs.com/)
- [MongoDB Documentation](https://www.mongodb.com/docs/)
- [Mongoose Documentation](https://mongoosejs.com/docs/)
- [Clerk Documentation](https://clerk.com/docs)
- [Cloudinary Documentation](https://cloudinary.com/documentation)

---

## 👨‍💻 Author

**Taiwo Alli**

Full-Stack Developer

GitHub: [Taiwo32](https://github.com/Taiwo32)

LinkedIn: [Taiwo Alli](https://www.linkedin.com/in/taiwo-alli-000018299/)

---

## 📄 License

No license has currently been specified.

If you intend to make this project open source, consider adding an appropriate license file.

---

**InstantChat — Bringing people closer, one message at a time.** 💬
