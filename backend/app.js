import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
// import courseRoutes from './routes/course.js';
// import topicRoutes from './routes/topic.js';
// import enrollmentRoutes from './routes/enrollment.js';
// import userRoutes from './routes/user.js';

import {loginroute,register} from './routes/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();


app.use(express.urlencoded({ extended: true })); 
app.use(express.json());  



// 6. API Health Check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    service: 'Pioneer API'
  });
});

app.post('/api/login',loginroute)
app.post('/api/register',register)


  // If frontend not yet built, show informative root endpoint
  app.get('/', (req, res) => {
    res.json({
      status: 'online',
      message: 'Pioneer Backend API is running.',
      note: 'Frontend dist not found. Run "npm run build" in the user directory to serve the frontend here.'
    });
  });


export default app;
