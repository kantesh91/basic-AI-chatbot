import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import AuthScreen from '@/components/AuthScreen';
import ChatScreen from '@/components/ChatScreen';

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent">
        <div className="flex flex-col items-center gap-3 text-violet-200">
          <Loader2 className="w-8 h-8 animate-spin text-violet-300" />
          <span className="text-sm">Loading...</span>
        </div>
      </div>
    );
  }

  return user ? <ChatScreen /> : <AuthScreen />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
