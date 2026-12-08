import dbconn from '../conndb.js';

const insertinto = async ({ Username, Email, Password }) => {
  const q = await dbconn`
    INSERT INTO users (username, email, password_hash)
    VALUES (${Username}, ${Email}, ${Password})
    RETURNING id, username, email, created_at
  `;
  return q[0];
};

const findUserByEmail = async (email) => {
  const rows = await dbconn`
    SELECT id, username, email, password_hash, role, created_at
    FROM users
    WHERE email = ${email}
    LIMIT 1
  `;
  return rows[0] || null;
};

export { insertinto, findUserByEmail };

