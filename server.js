const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { StreamChat } = require('stream-chat');
const admin = require('firebase-admin');

// Load environment variables
dotenv.config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Firebase Admin SDK
admin.initializeApp({
  credential: admin.credential.cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
  }),
});

// Initialize Stream Chat Server Client
const serverClient = StreamChat.getInstance(
  process.env.STREAM_API_KEY,
  process.env.STREAM_API_SECRET
);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Generate Stream Chat token endpoint
app.post('/api/stream/token', async (req, res) => {
  try {
    const { firebaseToken, userId } = req.body;

    if (!firebaseToken || !userId) {
      return res.status(400).json({
        error: 'Missing required fields: firebaseToken and userId',
      });
    }

    // Verify Firebase token
    const decodedToken = await admin.auth().verifyIdToken(firebaseToken);
    
    // Check if the userId matches the Firebase UID
    if (decodedToken.uid !== userId) {
      return res.status(403).json({
        error: 'User ID does not match Firebase token',
      });
    }

    // Generate Stream Chat token
    const streamToken = serverClient.createToken(userId);

    res.json({
      success: true,
      token: streamToken,
      userId: userId,
    });
  } catch (error) {
    console.error('Error generating Stream token:', error);
    res.status(500).json({
      error: 'Failed to generate Stream token',
      message: error.message,
    });
  }
});

// Create or update Stream user endpoint
app.post('/api/stream/user', async (req, res) => {
  try {
    const { firebaseToken, userId, name, image, extraData } = req.body;

    if (!firebaseToken || !userId) {
      return res.status(400).json({
        error: 'Missing required fields: firebaseToken and userId',
      });
    }

    // Verify Firebase token
    const decodedToken = await admin.auth().verifyIdToken(firebaseToken);
    
    if (decodedToken.uid !== userId) {
      return res.status(403).json({
        error: 'User ID does not match Firebase token',
      });
    }

    // Upsert user in Stream Chat
    const userData = {
      id: userId,
      name: name || decodedToken.name || 'User',
      image: image || decodedToken.picture || '',
      ...extraData,
    };

    await serverClient.upsertUser(userData);

    res.json({
      success: true,
      message: 'User created/updated successfully',
      user: userData,
    });
  } catch (error) {
    console.error('Error creating/updating Stream user:', error);
    res.status(500).json({
      error: 'Failed to create/update Stream user',
      message: error.message,
    });
  }
});

// Check username availability endpoint
app.post('/api/stream/check-username', async (req, res) => {
  try {
    const { firebaseToken, username, currentUserId } = req.body;

    if (!firebaseToken || !username) {
      return res.status(400).json({
        error: 'Missing required fields: firebaseToken and username',
      });
    }

    // Verify Firebase token
    await admin.auth().verifyIdToken(firebaseToken);

    // Query users with the same username
    const filter = {
      'extraData.username': username,
      id: { $ne: currentUserId },
    };

    const users = await serverClient.queryUsers(filter, {}, { limit: 1 });

    res.json({
      success: true,
      available: users.users.length === 0,
    });
  } catch (error) {
    console.error('Error checking username availability:', error);
    res.status(500).json({
      error: 'Failed to check username availability',
      message: error.message,
    });
  }
});

// Upload image endpoint (optional - you can use Firebase Storage or AWS S3)
app.post('/api/upload/image', async (req, res) => {
  try {
    const { firebaseToken, imageBase64 } = req.body;

    if (!firebaseToken || !imageBase64) {
      return res.status(400).json({
        error: 'Missing required fields: firebaseToken and imageBase64',
      });
    }

    // Verify Firebase token
    await admin.auth().verifyIdToken(firebaseToken);

    // Here you would upload to your CDN (Firebase Storage, AWS S3, Cloudinary, etc.)
    // For now, return a placeholder
    
    res.json({
      success: true,
      message: 'Image upload endpoint - implement your CDN upload here',
      imageUrl: 'https://placeholder.com/image.jpg',
    });
  } catch (error) {
    console.error('Error uploading image:', error);
    res.status(500).json({
      error: 'Failed to upload image',
      message: error.message,
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
