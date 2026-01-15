# MCP (Model Context Protocol) Setup for Supabase in Cursor

MCP allows the Cursor AI assistant to interact directly with your Supabase database (query, modify, etc.) through natural language commands.

## Important Note

**MCP is for the AI assistant only** - Your application code will continue using Prisma and Supabase client libraries as before. MCP gives the AI assistant additional database query capabilities but doesn't replace your application's database connection.

## Step 1: Get Your Supabase Connection Details

1. Log in to your Supabase account at [supabase.com](https://supabase.com)
2. Select your project in the dashboard
3. Navigate to **Project Settings** (gear icon) → **Database**
4. Under the "Connection Strings" section, find the URI connection string
5. Copy the connection string (this is for reference - you'll use the MCP server for authentication)

## Step 2: Install and Authenticate the Supabase MCP Server in Cursor

### Option A: Direct Installation (Recommended)

1. Open Cursor application
2. Go to the official Supabase MCP documentation and use the direct installation link
3. Your browser will prompt you to open it in Cursor
4. Click **Install** in the panel that appears in Cursor

### Option B: Manual Installation

1. Open Cursor
2. Navigate to **Settings** → **Tools & MCP** (or **Features** → **MCP**, depending on Cursor version)
3. Click **Add New MCP Server**
4. Search for "Supabase" or add the official Supabase MCP server

### Step 3: Authenticate

1. After installation, the server status will show **"Needs authentication"**
2. Click the **Connect** button next to the Supabase MCP server
3. Cursor will open a browser window to the Supabase login page
4. Log in to Supabase and grant access permission to your Supabase account and organization
5. Once authorized, the Supabase MCP server status in Cursor's settings should show:
   - Green toggle
   - "Tools enabled" status

## Step 4: Interact with the Database Using AI

You can now use natural language prompts in the Cursor chat interface to interact with your Supabase database without writing manual SQL.

### Example Prompts

In the Cursor chat input, you can type prompts like:

- "What tables are in the database?"
- "Create a new table called profiles with a user_id column"
- "Query all the data from the users table"
- "Show me the schema of the User table"
- "How many classes exist in the database?"

### Important Tips

- **You may need to explicitly mention "use the Supabase MCP tools"** in your prompts to ensure the AI utilizes the integration
- Cursor will ask for permission before running specific tools, allowing you to control the actions taken on your database
- Be cautious with write operations (CREATE, UPDATE, DELETE) - always review what the AI is proposing to do

## Security Considerations

⚠️ **Important Security Notes:**

- MCP gives the AI assistant access to your Supabase account
- Be cautious about connecting MCP to production databases with sensitive data
- Review what the AI assistant can access
- Cursor will ask for permission before running specific tools
- Consider using a dedicated Supabase project for development/testing if working with sensitive data

## Your Current Application Setup

Your application is already properly configured with:
- **Prisma ORM** - For type-safe database operations in your application code
- **Supabase Auth** - For authentication via `@supabase/ssr`
- **Supabase Client Libraries** - For real-time features and client-side operations

MCP does **not** replace these - it only gives the AI assistant additional capabilities to query and interact with your database.

## Troubleshooting

If the MCP server doesn't work:

1. **Make sure you've restarted Cursor** after installation and authentication
2. **Verify authentication** - Check that the server shows "Tools enabled" in settings
3. **Check Cursor version** - Make sure you have the latest version of Cursor
4. **Review permissions** - Ensure you granted the necessary permissions during authentication
5. **Check the console/logs** - Look for any error messages in Cursor's developer tools

## Next Steps

Once MCP is set up, you can:
- Ask the AI assistant to explore your database schema
- Get help with database queries
- Have the AI assistant generate SQL for you
- Review and optimize your database structure
