import { useAuth } from '@/hooks/AuthContext';
import { useLocation, Link } from 'react-router-dom';

const NAV_ITEMS = [
  { path: '/', label: 'Opportunities', icon: '🌟' },
  { path: '/analytics', label: 'Analytics', icon: '📊' },
  { path: '/admin', label: 'Admin', icon: '⚙️' },
];

export function NavBar() {
  const { signOut, user } = useAuth();
  const location = useLocation();

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 text-lg shadow-sm group-hover:shadow-md transition-shadow">
            🤝
          </span>
          <span className="text-lg font-bold text-gray-800 hidden sm:inline">
            Volunteer Tracker
          </span>
        </Link>

        {/* Nav links */}
        <nav className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-800'
                }`}
              >
                <span className="text-base">{item.icon}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User info + sign out */}
        <div className="flex items-center gap-3">
          {user?.email && (
            <span className="hidden md:inline text-xs text-gray-500 max-w-[160px] truncate">
              {user.email}
            </span>
          )}
          <button
            onClick={() => void signOut()}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
