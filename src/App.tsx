import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  INDIAN_GOVT_SCHEMES,
  type IndianApplicantCategory,
  type IndianGovtScheme,
} from './shared/schemes';
import {
  auth,
  fetchUserPackets,
  getApplicantProfile,
  signInWithGoogle,
  signOutUser,
  type ApplicantProfileDoc,
  type StoredPacket,
} from './lib/firebase';
import { Navbar, type AppView } from './components/Navbar';
import { LandingView } from './components/LandingView';
import { AssemblyStudio } from './components/AssemblyStudio';
import { DossiersVault } from './components/DossiersVault';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState<ApplicantProfileDoc | null>(null);
  const [packets, setPackets] = useState<StoredPacket[]>([]);
  const [loadingData, setLoadingData] = useState(false);

  const [selectedScheme, setSelectedScheme] = useState<IndianGovtScheme>(INDIAN_GOVT_SCHEMES[0]);
  const [customSchemeName, setCustomSchemeName] = useState<string | undefined>(undefined);
  const [initialStateUt, setInitialStateUt] = useState<string | undefined>(undefined);
  const [initialCategory, setInitialCategory] = useState<IndianApplicantCategory | undefined>(
    undefined
  );
  const [activePacket, setActivePacket] = useState<StoredPacket | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const loadAccountData = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const [userProfile, userPackets] = await Promise.all([
        getApplicantProfile(uid),
        fetchUserPackets(uid),
      ]);
      setProfile(userProfile);
      setPackets(userPackets);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      setPackets([]);
      return;
    }
    void loadAccountData(user.uid);
  }, [authReady, user, loadAccountData]);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setBannerNotice(`Sign-in error: ${msg}`);
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setActivePacket(null);
    setActiveView('home');
  };

  const handleNavigate = (view: AppView, anchorId?: string) => {
    setActiveView(view);
    if (anchorId) {
      setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSelectScheme = (
    scheme: IndianGovtScheme,
    options?: { customName?: string; stateUt?: string; category?: IndianApplicantCategory }
  ) => {
    setSelectedScheme(scheme);
    setCustomSchemeName(options?.customName);
    setInitialStateUt(options?.stateUt);
    setInitialCategory(options?.category);
    setActivePacket(null);
    setActiveView('organizer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        activeView={activeView}
        user={user}
        onNavigate={handleNavigate}
        onPrimaryAction={() => {
          if (!user) {
            void handleSignIn();
          } else {
            setActivePacket(null);
            setActiveView('organizer');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
      />

      {bannerNotice && (
        <div className="bg-[#1D4ED8] text-white text-xs px-6 py-2.5 no-print">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span>{bannerNotice}</span>
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="underline underline-offset-2 shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main>
        {activeView === 'home' && (
          <LandingView
            onSelectScheme={handleSelectScheme}
            onStartOrganizer={() => {
              setActivePacket(null);
              setActiveView('organizer');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeView === 'organizer' && (
          <AssemblyStudio
            user={user}
            profile={profile}
            selectedScheme={selectedScheme}
            initialCustomName={customSchemeName}
            initialStateUt={initialStateUt}
            initialCategory={initialCategory}
            activePacket={activePacket}
            onSchemeChange={setSelectedScheme}
            onPacketCreated={(created) => {
              setPackets((prev) => [created, ...prev]);
              setActivePacket(created);
            }}
            onPacketUpdated={(updated) => {
              setPackets((prev) =>
                prev.map((p) => (p.packetId === updated.packetId ? updated : p))
              );
              setActivePacket(updated);
            }}
            onProfileSaved={setProfile}
            onStartNewPacket={() => setActivePacket(null)}
          />
        )}

        {activeView === 'vault' && (
          <DossiersVault
            user={user}
            authReady={authReady}
            loadingData={loadingData}
            profile={profile}
            packets={packets}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onOpenPacket={(pkt) => {
              const matched =
                INDIAN_GOVT_SCHEMES.find((s) => s.id === pkt.schemeId) ||
                INDIAN_GOVT_SCHEMES[INDIAN_GOVT_SCHEMES.length - 1];
              setSelectedScheme(matched);
              setActivePacket(pkt);
              setActiveView('organizer');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onStartNewPacket={() => {
              setActivePacket(null);
              setActiveView('organizer');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onPacketDeleted={(id) => {
              setPackets((prev) => prev.filter((p) => p.packetId !== id));
              if (activePacket?.packetId === id) {
                setActivePacket(null);
              }
            }}
            onProfileSaved={setProfile}
          />
        )}
      </main>
    </div>
  );
}
