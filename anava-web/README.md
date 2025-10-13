# Anava Web Dashboard

A modern React application for visualizing and managing audio recordings with comprehensive analytics.

## 🎨 Features

- **Recordings List View**: Browse all recordings grouped by day
- **Analytics Dashboard**: View daily, weekly, and monthly statistics
- **Interactive Charts**: Visualize data with line charts, bar charts, and pie charts
- **User Selection**: Switch between different users
- **Responsive Design**: Works seamlessly on desktop and mobile devices
- **Real-time Updates**: Live data from the Anava API

## 🛠️ Tech Stack

- **React 18** with TypeScript
- **Vite** for fast development and building
- **TailwindCSS** for styling
- **Shadcn/ui** for UI components
- **Recharts** for data visualization
- **Lucide React** for icons
- **Axios** for API calls
- **date-fns** for date formatting

## 📦 Installation

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env

# Edit .env with your API URL
```

## 🚀 Development

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run linting
npm run lint
```

## 🌐 Environment Variables

Create a `.env` file with:

```env
VITE_API_URL=http://localhost:54321/functions/v1  # For local development
```

For production:
```env
VITE_API_URL=https://your-project.supabase.co/functions/v1
```

## 📱 Features Overview

### Recordings List
- View all recordings grouped by date
- Expandable/collapsible date sections
- Display recording details (duration, location, activity type)
- Show thumbnails when available
- Real-time duration calculations

### Analytics Dashboard
- **Summary Cards**: Today, Last 7 Days, Last 30 Days statistics
- **Daily Activity Chart**: Line chart showing recordings and duration trends
- **Activity Type Distribution**: Pie chart of recording types
- **Time Slot Distribution**: Bar chart showing recordings by time slot
- **Detailed Statistics**: Average daily recordings, duration, and most active periods

## 🎯 Deployment to Netlify

### Option 1: CLI Deployment

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Build the app
npm run build

# Deploy to Netlify
netlify deploy --prod --dir=dist
```

### Option 2: Continuous Deployment

1. Push your code to GitHub
2. Connect your GitHub repository to Netlify
3. Configure build settings:
   - Build command: `npm run build`
   - Publish directory: `dist`
4. Set environment variables in Netlify dashboard

## 📁 Project Structure

```
src/
├── components/
│   ├── RecordingsList.tsx    # Recordings list component
│   ├── AnalyticsDashboard.tsx # Analytics charts and stats
│   └── ui/                    # Reusable UI components
│       ├── button.tsx
│       ├── card.tsx
│       ├── select.tsx
│       └── tabs.tsx
├── lib/
│   ├── api.ts                # API client configuration
│   └── utils.ts              # Utility functions
├── types/
│   └── index.ts              # TypeScript type definitions
├── App.tsx                   # Main application component
├── main.tsx                  # Application entry point
└── index.css                 # Global styles
```

## 🔧 Configuration Files

- `vite.config.ts` - Vite configuration
- `tailwind.config.js` - TailwindCSS configuration
- `postcss.config.js` - PostCSS configuration
- `tsconfig.json` - TypeScript configuration
- `netlify.toml` - Netlify deployment configuration

## 🐛 Troubleshooting

### API Connection Issues
- Verify the `VITE_API_URL` in your `.env` file
- Check if the Supabase function is running
- Ensure CORS is properly configured in the API

### Build Errors
- Clear node_modules and reinstall: `rm -rf node_modules && npm install`
- Check Node.js version (should be 18+)
- Verify all environment variables are set

## 📄 License

MIT License
