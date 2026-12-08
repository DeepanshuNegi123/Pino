import dotenv from 'dotenv';
dotenv.config({ path: new URL('./.env', import.meta.url) });

import app from './app.js';
import dbconn from './conndb.js'

const PORT = process.env.PORT || 5000;

app.listen(PORT, async () => {
  console.log(`Pioneer Server running on port ${PORT}`);
  console.log(`Access in browser: http://localhost:${PORT}`);

 try {
  const result = await dbconn`SELECT * FROM users`;
  console.log("db connection has been established");
  console.log("Query result:", result);
  
} catch (error) {
  console.error("Database connection failed:", error.message);
}

});

