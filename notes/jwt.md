# JSON Web Tokens (JWT): Beginner Notes

> **Core idea:** a signed JWT is **tamper-evident, not secret**. Protect the key, choose storage carefully, validate claims, and enforce permissions on the backend.

## Contents

1. [Mental model](#1-mental-model)
2. [Structure](#2-structure)
3. [How the signature is created](#3-how-the-signature-is-created)
4. [How server-side verification works](#4-how-server-side-verification-works)
5. [Common claims](#5-common-claims)
6. [Where to store the token](#6-where-to-store-the-token)
7. [XSS vs CSRF](#7-xss-vs-csrf)
8. [Access and refresh tokens](#8-access-and-refresh-tokens)
9. [Stateless authentication](#9-stateless-authentication)
10. [Security checklist](#10-security-checklist)
11. [Example flow: React + Node.js](#11-example-flow-react--nodejs)
12. [Code snippets (Node.js)](#12-code-snippets-nodejs)
13. [Topics to learn next](#13-topics-to-learn-next)
14. [Key terms](#14-key-terms)

---

## 1. Mental model

- **Create:** the server builds a header and payload, signs their encoded form with a key, and joins the three parts with dots.
- **Send:** the client sends the token with later requests, usually in an `Authorization` header or a cookie.
- **Verify:** the server recomputes the signature with its own key and validates `exp` and other required claims. It does **not** need a saved copy of the token.
- `jwt.sign()` and `jwt.verify()` are local cryptographic operations. No external service is needed.

## 2. Structure

A signed JWT looks like:

```
xxxxx.yyyyy.zzzzz
HEADER.PAYLOAD.SIGNATURE
```

Each part is **Base64URL-encoded**.

| Part | Contains | Secret? |
|---|---|---|
| Header | Token type and signing algorithm | No |
| Payload | Claims such as user ID, role, `iat`, `exp` | No, readable by anyone |
| Signature | Value computed from header + payload with a key | The *key* must stay secret |

Example header:

```json
{ "alg": "HS256", "typ": "JWT" }
```

> **Warning:** the payload is *encoded*, not *encrypted*. Anyone holding the token can decode it. Never put passwords, API keys, or sensitive private data in a normal signed JWT. (Encrypted JWTs exist as a separate format called JWE.)

## 3. How the signature is created

For HS256 the operation is conceptually:

```
data      = base64url(header) + "." + base64url(payload)
signature = HMAC-SHA256(secret_key, data)
token     = data + "." + base64url(signature)
```

HS256 is **HMAC-SHA-256**, a keyed message-authentication algorithm. It is not simply "hash the header and payload with a secret."

**Why the signature matters.** Suppose the payload says `{"userId": "user_123", "role": "user"}`. An attacker can decode it, change `role` to `admin`, and re-encode it. They cannot produce a valid signature for the modified content without the secret key, so verification fails.

The signature gives **integrity and authenticity**, not **confidentiality**.

## 4. How server-side verification works

The client typically sends:

```
Authorization: Bearer <JWT>
```

The server then:

1. Splits the token into its three parts.
2. Reads the header and payload.
3. Checks that the algorithm is one it **explicitly allows**.
4. Recomputes the expected signature from the received encoded header and payload using **its own** key.
5. Compares the expected signature with the one in the token.
6. Validates `exp` and any required claims such as `iss` (issuer) and `aud` (audience).
7. If everything passes, uses the verified claims to identify the user and continue with authorization checks.

**Common misconception:** the server does *not* check whether `header + payload + secret = previous token`. It recalculates the signature and compares it with the one attached to the incoming token. No stored copy is needed.

If even one character of the signed header or payload changes, verification fails.

## 5. Common claims

```json
{
  "sub": "user_123",
  "iat": 1796388254,
  "exp": 1796388314
}
```

| Claim | Meaning |
|---|---|
| `sub` | Subject, commonly the user ID |
| `iat` | Issued-at time (Unix timestamp, seconds) |
| `exp` | Expiry time (Unix timestamp, seconds) |
| `iss` | Issuer |
| `aud` | Intended audience |

A token is expired once the current time reaches or passes `exp`. A correct signature alone does not make an expired token acceptable.

Two tokens with the same user ID and role can still differ, because `iat`, `exp`, or other claims differ. Changing any payload field changes the signing input, so the signature changes too.

## 6. Where to store the token

Each option has different XSS and CSRF trade-offs.

### A. HttpOnly cookie

```
Set-Cookie: accessToken=<JWT>; HttpOnly; Secure; SameSite=Lax; Path=/
```

- **HttpOnly:** page JavaScript cannot read it via `document.cookie`, so XSS cannot directly steal the value.
- **Secure:** sent only over HTTPS.
- **SameSite:** controls cross-site sending (`Strict`, `Lax`, `None`). `None` generally requires `Secure`.
- **Path:** limits which URL paths receive the cookie.

The browser attaches matching cookies automatically. This is convenient but means you must consider **CSRF**. `SameSite` helps but may not be the only protection you need.

### B. Session cookie vs persistent cookie

These describe cookie *lifetime*, not different JWT types.

- **Session cookie:** no `Expires` or `Max-Age`. Usually removed when the browser session ends (browser session-restore can affect this).
- **Persistent cookie:** has `Expires` or `Max-Age` and survives until it expires or is removed.

`HttpOnly` (JavaScript access) and session/persistent (lifetime) are independent properties.

### C. localStorage

- Scoped to the site's origin; usually survives browser restarts.
- Readable by JavaScript, so an XSS bug can let an attacker steal the token.

### D. sessionStorage

- Scoped to the origin *within a tab's session*; usually cleared when the tab session ends.
- Readable by JavaScript, so XSS can steal it.
- Not the same thing as a server-side login session.

### E. In-memory (JavaScript variable)

- Lost on refresh or app close unless fetched again.
- Malicious JavaScript in the page may still access or use it.

### F. Native OS secure storage (mobile)

- iOS **Keychain**; Android **Keystore**-backed secure storage.
- Use a reputable platform library rather than inventing your own storage or encryption scheme.

### Comparison

| Storage | Survives browser restart? | Readable by page JS? | Main consideration |
|---|---|---|---|
| HttpOnly session cookie | Usually no | No | Sent automatically; consider CSRF |
| HttpOnly persistent cookie | Yes, until expiry or removal | No | Sent automatically; consider CSRF |
| localStorage | Yes | Yes | XSS can steal the token |
| sessionStorage | Usually no (after tab session ends) | Yes | XSS can steal the token |
| In-memory | No (normally) | Yes, by app code | Lost on reload; XSS can still act in the page |
| iOS Keychain / Android Keystore | Can persist | Not like web-page JS | Use platform secure-storage APIs |

## 7. XSS vs CSRF

- **XSS** = Cross-Site Scripting
- **CSRF** = Cross-Site Request Forgery

| | XSS | CSRF |
|---|---|---|
| Attacker's goal | Run malicious JavaScript on *your* site | Make the victim's browser send an unwanted authenticated request |
| Why it works | Untrusted content executes in your page | Browser auto-attaches cookies |
| Hurts most | Tokens in localStorage or JS-readable storage | Cookie-based authentication |

### Reducing XSS risk

- Avoid inserting untrusted content as raw HTML.
- Escape or sanitize untrusted content appropriately.
- Use a Content Security Policy (CSP).
- Keep dependencies updated.
- Consider HttpOnly cookies so scripts cannot read the token.

> `HttpOnly` does **not** fix XSS. Malicious script can still make authenticated requests from the victim's page even if it cannot read the cookie.

### Reducing CSRF risk

- Set an appropriate `SameSite` policy.
- Use CSRF tokens where appropriate.
- Validate `Origin` / `Referer` where appropriate.
- Use deliberate content-type and CORS policies.

> CORS is **not** a general replacement for CSRF protection.

## 8. Access and refresh tokens

| | Access token | Refresh token |
|---|---|---|
| Lifetime | Short (often minutes) | Longer |
| Purpose | Sent with API requests to reach protected resources | Obtain a new access token after the old one expires |
| Protection | Keep short-lived | Must be protected carefully |
| Server records | Usually none | Commonly kept (rotation, revocation) |

**Refresh token rotation with reuse detection:** every time a refresh token is used, issue a new one and invalidate the old one. If an *old* refresh token is presented again, assume theft and revoke the whole token family. This is the main reason refresh tokens need server-side records.

Do not make access tokens long-lived just to avoid implementing refresh. A stolen token may be usable until it expires or is otherwise rejected.

## 9. Stateless authentication

With a self-contained JWT access token, the server verifies it using its key, with no session lookup on every request. This is often called *stateless authentication*.

It does **not** mean the application has no state:

- User accounts and password hashes are still stored.
- The server may need to check whether a user is disabled or permissions changed.
- Refresh-token rotation, logout/revocation, and suspicious-token detection typically use server-side records.

### The logout limitation

Deleting a JWT from the browser does not invalidate a stolen copy. If it is still valid, it may work until it expires, unless you add a revocation strategy:

- Keep access tokens short-lived.
- Revoke or rotate refresh tokens.
- Maintain a denylist or a token-version/session record if immediate revocation is required.

## 10. Security checklist

1. Keep the signing secret on the server. Never ship it in frontend React code.
2. Use a long, random secret for HS256, stored in environment or secret-management configuration.
3. **Pin the allowed algorithm** during verification. Do not blindly trust the token's `alg` header.
4. Validate `exp` and any required `iss` / `aud` claims.
5. Do not put passwords, API keys, or sensitive data in the payload.
6. Use HTTPS in production.
7. Keep access tokens short-lived.
8. Protect refresh tokens and consider rotation.
9. Choose storage based on the XSS and CSRF trade-offs.
10. A valid JWT does not authorize every action. The backend must still check that the user may access the requested resource (**authentication is not authorization**).

## 11. Example flow: React + Node.js

```
1. User enters email and password in React
                 |
                 v
2. React sends credentials to the Node.js login endpoint (HTTPS)
                 |
                 v
3. Node.js finds the user and verifies the password hash
                 |
                 v
4. Node.js signs an access JWT with a server-side secret
                 |
                 v
5. Server returns the token, or sets it in a secure cookie
                 |
                 v
6. Browser stores/handles it per the chosen strategy
                 |
                 v
7. Browser sends a request to a protected API
                 |
                 v
8. Node.js verifies the token, checks expiry/claims,
   and checks whether the user may perform the action
                 |
          +------+------+
          |             |
        Valid         Invalid
          |             |
          v             v
   Continue request   Return 401
```

With an `Authorization` header:

```
GET /api/profile
Authorization: Bearer <access-token>
```

With an HttpOnly cookie, the browser sends the cookie automatically, and frontend JavaScript never reads it.

## 12. Code snippets (Node.js)

These use the `jsonwebtoken` package.

### Sign

```js
const jwt = require('jsonwebtoken');

const accessToken = jwt.sign(
  { sub: user.id, role: user.role },
  process.env.JWT_SECRET,        // long, random, server-side only
  { algorithm: 'HS256', expiresIn: '15m', issuer: 'my-app', audience: 'my-app-web' }
);
```

### Verify (pin the algorithm)

```js
try {
  const claims = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ['HS256'],       // never trust the token's own alg header
    issuer: 'my-app',
    audience: 'my-app-web',
  });
  // claims.sub, claims.role are now verified
} catch (err) {
  // invalid signature, expired, wrong issuer/audience, etc. -> respond 401
}
```

### Express middleware

```js
function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return res.sendStatus(401);

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'my-app',
      audience: 'my-app-web',
    });
    next();
  } catch {
    res.sendStatus(401);
  }
}
```

### Set the token as an HttpOnly cookie

```js
res.cookie('accessToken', accessToken, {
  httpOnly: true,
  secure: true,          // HTTPS only
  sameSite: 'lax',
  path: '/',
  maxAge: 15 * 60 * 1000 // 15 minutes (omit for a session cookie)
});
```

## 13. Topics to learn next

- **Asymmetric signing (RS256 / ES256) and JWKS:** the issuer signs with a private key; other services verify with a public key. Useful for multi-service setups.
- **The `alg: none` attack and algorithm confusion:** why pinning algorithms matters.
- **Clock skew:** allowing a small tolerance (e.g. a few seconds) when validating `exp` / `nbf`.
- **Token revocation patterns:** denylists, token versions, session records.
- **JWE (encrypted JWTs):** when the payload itself must be confidential.

## 14. Key terms

| Term | Meaning |
|---|---|
| JWT | JSON Web Token |
| JWS | JSON Web Signature, the signed representation |
| JWE | JSON Web Encryption, the encrypted representation |
| HS256 | HMAC using SHA-256 |
| Base64URL | URL-safe encoding used for JWT parts |
| Claim | A statement in the payload, such as `sub` or `exp` |
| `sub` | Subject, commonly the user ID |
| `iat` | Issued-at timestamp |
| `exp` | Expiry timestamp |
| Authentication | Establishing who the user is |
| Authorization | Deciding what the user is allowed to do |
| XSS | Cross-Site Scripting |
| CSRF | Cross-Site Request Forgery |
| HttpOnly | Cookie flag preventing page JavaScript from reading the cookie |
| SameSite | Cookie setting controlling cross-site sending behaviour |