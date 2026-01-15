# Fix DATABASE_URL Connection String

## The Problem

The error "invalid domain character in database URL" means your password contains special characters that need to be URL-encoded.

## Solution

1. **Go to your Supabase Dashboard** → Settings → Database
2. **Copy the connection string** (use "Session pooler" method, port 6543)
3. **URL-encode special characters in the password**

### Common Special Characters That Need Encoding:

- `@` → `%40`
- `#` → `%23`
- `$` → `%24`
- `%` → `%25`
- `&` → `%26`
- `+` → `%2B`
- `=` → `%3D`
- `?` → `%3F`
- `/` → `%2F`
- `:` → `%3A`
- `;` → `%3B`
- ` ` (space) → `%20`

### Example:

If your password is `MyP@ss#123`, the URL-encoded version is `MyP%40ss%23123`

### Full Connection String Format:

```
postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-us-west-1.pooler.supabase.com:6543/postgres?pgbouncer=true
```

Replace `[PASSWORD]` with the URL-encoded version of your actual password.

### Quick Fix Script:

You can use this Node.js one-liner to URL-encode your password:

```bash
node -e "console.log(encodeURIComponent('YOUR_PASSWORD_HERE'))"
```

Then replace the password in your DATABASE_URL with the encoded version.

## Alternative: Use Connection Pooler with Different Format

If URL-encoding is too complex, you can also use the "Transaction pooler" method which uses a different connection string format that might handle special characters better.

