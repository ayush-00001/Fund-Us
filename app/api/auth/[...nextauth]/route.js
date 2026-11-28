import NextAuth from 'next-auth'
import GitHubProvider from 'next-auth/providers/github'
import CredentialsProvider from 'next-auth/providers/credentials'
import connectDB from '@/app/db/connectdb'
import User from '@/app/models/user'

const providers = []

// GitHub login: only enabled once both keys are in .env.local.
if (process.env.GITHUB_ID && process.env.GITHUB_SECRET) {
  providers.push(
    GitHubProvider({
      clientId: process.env.GITHUB_ID,
      clientSecret: process.env.GITHUB_SECRET,
    })
  )
}

// Local email login for development: no password, no external keys.
// Disabled in production because anyone could sign in as any email.
if (process.env.NODE_ENV !== 'production') {
  providers.push(
    CredentialsProvider({
      id: 'email-dev',
      name: 'Email (local dev)',
      credentials: { email: { label: 'Email', type: 'email' } },
      async authorize(credentials) {
        const email = credentials?.email?.trim().toLowerCase()
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
        return { id: email, email, name: email.split('@')[0] }
      },
    })
  )
}

export const authoptions = NextAuth({
  secret: process.env.NEXTAUTH_SECRET,
  providers,
  callbacks: {
    // Create the user in MongoDB on first login.
    async signIn({ user, account, profile }) {
      const isGithub = account?.provider === 'github'
      const email = user.email || (isGithub ? `${profile?.login}@users.noreply.github.com` : null)
      if (!email) return false
      await connectDB()
      const existing = await User.findOne({ email })
      if (!existing) {
        let username = (isGithub ? profile?.login : email.split('@')[0]) || email.split('@')[0]
        username = username.replace(/[^a-zA-Z0-9_-]/g, '') || 'user'
        if (await User.findOne({ username })) username = `${username}${Date.now().toString().slice(-4)}`
        await User.create({
          email,
          name: user.name || username,
          username,
          profilepic: user.image,
        })
      }
      return true
    },
    // Expose the app username as session.user.name (the rest of the app relies on this).
    async session({ session }) {
      try {
        await connectDB()
        const dbUser = await User.findOne({ email: session.user.email })
        if (dbUser) session.user.name = dbUser.username
      } catch (e) {
        console.error(e.message)
      }
      return session
    },
  },
})

export { authoptions as GET, authoptions as POST }
